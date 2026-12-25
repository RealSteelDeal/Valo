package offsite

import (
	"bytes"
	"context"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/johannesboyne/gofakes3"
	"github.com/johannesboyne/gofakes3/backend/s3mem"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
)

const pass = "test-passphrase-lang-genug-1234"

var testApp core.App

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "pboffsite")
	if err != nil {
		panic(err)
	}
	app := pocketbase.NewWithConfig(pocketbase.Config{DefaultDataDir: dir})
	jsvm.MustRegister(app, jsvm.Config{MigrationsDir: "../pb_migrations"})
	if err := app.Bootstrap(); err != nil {
		panic(err)
	}
	if err := app.RunAllMigrations(); err != nil {
		panic(err)
	}
	testApp = app
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

// fakeS3: S3-Speicher im Speicher, wie R2 mit Pfad-Adressierung.
func fakeS3(t *testing.T) (*s3mem.Backend, string) {
	be := s3mem.New()
	if err := be.CreateBucket("valo-backup"); err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(gofakes3.New(be).Server())
	t.Cleanup(srv.Close)
	return be, srv.URL
}

func configure(t *testing.T, endpoint string) *core.Record {
	t.Helper()
	c, err := testApp.FindCollectionByNameOrId(Collection)
	if err != nil {
		t.Fatal(err)
	}
	r := core.NewRecord(c)
	r.Load(map[string]any{"enabled": true, "endpoint": endpoint, "bucket": "valo-backup", "access_key": "k", "secret": "s", "passphrase": pass})
	if err := testApp.Save(r); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { testApp.Delete(r) })
	return r
}

func backup(t *testing.T, name string) {
	t.Helper()
	if err := testApp.CreateBackup(context.Background(), name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Remove(filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name)) })
}

func newUser(t *testing.T) {
	c, _ := testApp.FindCollectionByNameOrId("users")
	u := core.NewRecord(c)
	u.SetEmail("probe@example.com")
	u.SetPassword("geheim-12345")
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { testApp.Delete(u) })
}

// Ohne Eintrag passiert nichts; die Collection ist nur für Superuser.
func TestNotConfigured(t *testing.T) {
	if c, err := Load(testApp); c != nil || err != nil {
		t.Fatalf("%v %v", c, err)
	}
	col, _ := testApp.FindCollectionByNameOrId(Collection)
	for _, r := range []*string{col.ListRule, col.ViewRule, col.CreateRule, col.UpdateRule, col.DeleteRule} {
		if r != nil {
			t.Fatal("tl_offsite hat eine API-Regel")
		}
	}
	s := New(testApp)
	if err := s.Push("pb_backup_valo_20261213021700.zip"); err != nil {
		t.Fatal(err)
	}
	if st := s.Status(); st.Host != "" || !st.Last.IsZero() {
		t.Fatalf("Stand ohne Einrichtung: %+v", st)
	}
}

// Hochladen nur verschlüsselt, Prüfung über Zurückholen und Entschlüsseln, alte fallen nach Max keep weg.
func TestPushVerifyPrune(t *testing.T) {
	newUser(t)
	be, ep := fakeS3(t)
	configure(t, ep)
	s := New(testApp)
	keep := testApp.Settings().Backups.CronMaxKeep
	if keep < 2 {
		t.Fatalf("Max keep %d", keep)
	}
	day := time.Date(2026, 12, 1, 2, 17, 0, 0, time.UTC)
	var last string
	for i := 0; i <= keep; i++ {
		last = "@auto_pb_backup_valo_" + day.AddDate(0, 0, i).Format("20060102150405") + ".zip"
		backup(t, last)
		if err := s.Push(last); err != nil {
			t.Fatal(err)
		}
	}
	objs, err := be.ListBucket("valo-backup", nil, gofakes3.ListBucketPage{})
	if err != nil {
		t.Fatal(err)
	}
	if len(objs.Contents) != keep {
		t.Fatalf("%d im Speicher, erwartet %d", len(objs.Contents), keep)
	}
	for _, o := range objs.Contents {
		if !strings.HasSuffix(o.Key, ".zip"+Suffix) || strings.Contains(o.Key, "20261201") {
			t.Fatalf("Schlüssel %s", o.Key)
		}
		obj, err := be.GetObject("valo-backup", o.Key, nil)
		if err != nil {
			t.Fatal(err)
		}
		head := make([]byte, 40)
		obj.Contents.Read(head)
		obj.Contents.Close()
		if !bytes.HasPrefix(head, []byte("age-encryption.org/v1")) {
			t.Fatalf("%s ist nicht verschlüsselt: %q", o.Key, head)
		}
	}
	st := s.Status()
	want := day.AddDate(0, 0, keep)
	if st.Host != "127.0.0.1" || !st.Last.Equal(want) || !st.Verified.Equal(want) {
		t.Fatalf("Stand %+v", st)
	}
	times, ok, err := Times(testApp)
	if err != nil || !ok || len(times) != keep {
		t.Fatalf("Times %v %v %v", times, ok, err)
	}

	// kaputte jüngste: Last rückt vor, Verified bleibt stehen
	broken := "@auto_pb_backup_valo_20261231021700.zip" + Suffix
	if _, err := be.PutObject("valo-backup", broken, map[string]string{}, strings.NewReader("kaputt"), 6, nil); err != nil {
		t.Fatal(err)
	}
	if err := s.Refresh(); err == nil {
		t.Fatal("kaputte Sicherung gilt als lesbar")
	}
	if st := s.Status(); !st.Verified.Equal(want) || st.Last.Equal(want) {
		t.Fatalf("nach kaputter: %+v", st)
	}

	// N12: Scheitert die Prüfung der jüngsten, räumt der Upload keine alten weg
	extra := "@auto_pb_backup_valo_" + day.AddDate(0, 0, keep+1).Format("20060102150405") + ".zip"
	backup(t, extra)
	if err := s.Push(extra); err == nil {
		t.Fatal("Upload meldet keinen Fehler, obwohl die jüngste Sicherung unlesbar ist")
	}
	after, err := be.ListBucket("valo-backup", nil, gofakes3.ListBucketPage{})
	if err != nil || len(after.Contents) != keep+2 {
		t.Fatalf("ohne Prüfung aufgeräumt: %d im Speicher, erwartet %d (%v)", len(after.Contents), keep+2, err)
	}

	// falsche Passphrase entschlüsselt nicht
	c, _ := Load(testApp)
	c.Passphrase = "eine-ganz-andere-passphrase-xyz"
	if err := c.Fetch(objs.Contents[0].Key, filepath.Join(t.TempDir(), "x.zip")); err == nil {
		t.Fatal("falsche Passphrase entschlüsselt")
	}
}

// Nach dem Einrichten lädt Catchup die jüngste lokale Sicherung hoch, falls sie fehlt.
func TestCatchup(t *testing.T) {
	newUser(t)
	_, ep := fakeS3(t)
	backup(t, "@auto_pb_backup_valo_20261212021700.zip")
	configure(t, ep)
	s := New(testApp)
	if err := s.Catchup(); err != nil {
		t.Fatal(err)
	}
	if st := s.Status(); st.Verified.IsZero() || !st.Verified.Equal(st.Last) {
		t.Fatalf("%+v", st)
	}
}

func TestEncryptDecryptRoundtrip(t *testing.T) {
	dir := t.TempDir()
	src := filepath.Join(dir, "a.zip")
	os.WriteFile(src, []byte("inhalt"), 0o600)
	if err := Encrypt(src, src+Suffix, pass); err != nil {
		t.Fatal(err)
	}
	f, _ := os.Open(src + Suffix)
	defer f.Close()
	if err := Decrypt(f, filepath.Join(dir, "b.zip"), pass); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(filepath.Join(dir, "b.zip")); string(b) != "inhalt" {
		t.Fatalf("%q", b)
	}
}

// Die eingebaute S3-Ablage lädt unverschlüsselt hoch: über die Einstellungen-API abgewiesen.
func TestBuiltinS3Refused(t *testing.T) {
	s, _ := testApp.Settings().Clone()
	s.Backups.S3.Enabled = true
	ev := &core.SettingsUpdateRequestEvent{RequestEvent: &core.RequestEvent{App: testApp}, OldSettings: testApp.Settings(), NewSettings: s}
	app := testApp
	Register(app)
	err := app.OnSettingsUpdateRequest().Trigger(ev, func(*core.SettingsUpdateRequestEvent) error { return nil })
	if err == nil || !strings.Contains(err.Error(), "unverschlüsselt") {
		t.Fatalf("%v", err)
	}
}

func TestPublicHost(t *testing.T) {
	for in, want := range map[string]string{
		"":          "",
		"127.0.0.1": "127.0.0.1",
		"2319bcf5a25a2df971422e6292c7e97b.eu.r2.cloudflarestorage.com": "Cloudflare R2 (EU)",
		"abc.r2.cloudflarestorage.com":                                 "Cloudflare R2",
		"s3.eu-central-1.amazonaws.com":                                "amazonaws.com",
		"minio":                                                        "minio",
	} {
		if got := PublicHost(in); got != want {
			t.Errorf("PublicHost(%q) = %q, want %q", in, got, want)
		}
	}
}
