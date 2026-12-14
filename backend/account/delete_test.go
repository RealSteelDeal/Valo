package account

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"image"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"

	"github.com/pocketbase/pocketbase/tools/filesystem"
	"valo/offsite"
)

// ---------- Testdaten ----------

func mk(t *testing.T, app core.App, collection string, data map[string]any) *core.Record {
	t.Helper()
	c, err := app.FindCachedCollectionByNameOrId(collection)
	if err != nil {
		t.Fatal(err)
	}
	r := core.NewRecord(c)
	for k, v := range data {
		r.Set(k, v)
	}
	if err := app.Save(r); err != nil {
		t.Fatalf("%s anlegen: %v", collection, err)
	}
	return r
}

// testJPEG: kleines erzeugtes JPEG (keine echten Fotos), als Datei zum Speichern.
func testJPEG(t *testing.T) *filesystem.File {
	t.Helper()
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, image.NewGray(image.Rect(0, 0, 8, 8)), nil); err != nil {
		t.Fatal(err)
	}
	f, err := filesystem.NewFileFromBytes(buf.Bytes(), "foto.jpg")
	if err != nil {
		t.Fatal(err)
	}
	return f
}

func globalExercise(t *testing.T) *core.Record {
	t.Helper()
	r, err := testApp.FindFirstRecordByFilter("exercises", "user = '' && key = 'bp'")
	if err != nil {
		t.Fatal(err)
	}
	return r
}

// fixture: Ein Konto mit Daten in jeder Kategorie, die am Konto hängt. secrets = Werte, die der Export nie zeigt.
type fixture struct {
	user                        *core.Record
	session, exercise, template *core.Record
	ownInvite, foreignInvite    *core.Record
	secrets                     []string
	endpoint                    string
}

var fixtureN int

func fillAccount(t *testing.T, u *core.Record, inviter *core.Record) fixture {
	t.Helper()
	fixtureN++
	n := fixtureN
	hex := func(c byte, l int) string { return strings.Repeat(string(c), l-2) + fmt.Sprintf("%02x", n%256) }
	f := fixture{user: u}
	u.Set("name", "Testkonto")
	u.Set("profile", map[string]any{"sex": "m", "birth_year": 1990, "weight_kg": 80})
	u.Set("body_log", []map[string]any{{"date": "2026-12-01", "kg": 80.5}})
	u.Set("body_more", map[string]any{"v": 1,
		"defs": []any{map[string]any{"key": "uwade01", "label": "Wade", "unit": "cm", "min": 20, "max": 60}},
		"hide": []any{"chest"}, "log": []any{map[string]any{"date": "2026-12-01", "v": map[string]any{"uwade01": 38.5}}},
		"goal": map[string]any{"kg": 76, "start": 82.4, "from": "2026-11-02", "seen": []any{80}}})
	u.Set("ex_notes", map[string]string{"bp": "Sitz 4"})
	u.Set("coach", map[string]any{"v": 1, "restrictions": []any{}})
	u.Set("tips", map[string]any{"v": 1, "on": true})
	u.Set("progress", map[string]any{"v": 1, "pauses": []any{map[string]any{"from": "2026-11-30", "to": "2026-12-06", "at": "2026-12-01T10:00:00.000Z"}}})
	u.Set("notify", map[string]any{"tz": "Europe/Vienna", "plan": []any{}})
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	f.exercise = mk(t, testApp, "exercises", map[string]any{
		"key": fmt.Sprintf("x%07d.u.%s", n, u.Id), "name": "Eigene Übung", "kind": "kraft", "user": u.Id,
		"muscles": []string{"brust"}, "tracking": "weight_reps",
	})
	f.template = mk(t, testApp, "templates", map[string]any{
		"key": fmt.Sprintf("r%07d.u.%s", n, u.Id), "name": "Eigene Routine", "kind": "kraft", "user": u.Id, "format": 2,
		"blocks": []map[string]any{{"id": "kraft", "type": "sets", "items": []any{}}},
	})
	f.session = mk(t, testApp, "sessions", map[string]any{
		"user": u.Id, "template": f.template.Id, "title": "Eigene Routine", "kind": "kraft",
		"started": "2026-12-01 16:00:00.000Z", "ended": "2026-12-01 17:00:00.000Z", "duration_min": 60,
		"shoulder": 2, "note": "gut", "client_id": fmt.Sprintf("c%d", n),
	})
	mk(t, testApp, "set_logs", map[string]any{"session": f.session.Id, "exercise": f.exercise.Id, "set_no": 1, "kg": 40, "reps": 12})
	mk(t, testApp, "set_logs", map[string]any{"session": f.session.Id, "exercise": globalExercise(t).Id, "set_no": 1, "kg": 60, "reps": 10, "type": "warmup"})
	mk(t, testApp, "cardio_logs", map[string]any{"session": f.session.Id, "phase": "ausdauer", "role": "main", "device": "rad", "minutes": 20})
	mk(t, testApp, "activities", map[string]any{"user": u.Id, "started": "2026-12-02 08:00:00.000Z", "duration_min": 30, "type": "rad", "intensity": "mittel"})
	photo := mk(t, testApp, "body_photos", map[string]any{"user": u.Id, "client_id": fmt.Sprintf("p%d", n), "date": "2026-12-01",
		"pose": "vorne", "width": 8, "height": 8, "file": testJPEG(t), "thumb": testJPEG(t)})
	f.secrets = append(f.secrets, photo.GetString("file"), photo.GetString("thumb"), fmt.Sprintf(`"p%d"`, n))
	rep := mk(t, testApp, "reports", map[string]any{"user": u.Id, "kind": "bug", "text": "Knopf reagiert nicht",
		"context": map[string]any{"tech": map[string]any{"path": "/plan"}}, "image": testJPEG(t)})
	f.secrets = append(f.secrets, rep.GetString("image"))
	mk(t, testApp, "hr_imports", map[string]any{"user": u.Id, "from": "2026-12-01 16:00:00.000Z", "to": "2026-12-01 16:01:00.000Z", "n": 2,
		"samples": map[string]any{"t": []int{0, 1}, "bpm": []int{90, 91}}})
	pkID, pkKey := fmt.Sprintf("pk-geheim-%d", n), fmt.Sprintf("oeffentlicher-schluessel-%d", n)
	mk(t, testApp, "passkeys", map[string]any{"user": u.Id, "cred_id": pkID, "name": "iPhone", "data": map[string]any{"publicKey": pkKey}})
	f.secrets = append(f.secrets, pkID, pkKey)
	wid := fmt.Sprintf("wgeheim%d", n)
	mk(t, testApp, "live_sessions", map[string]any{"user": u.Id, "sid": "20261201160000-abcd", "rev": 3, "device": "iPad", "wid": wid,
		"state": map[string]any{"startedAt": "2026-12-01T16:00:00.000Z"}, "ended": []string{}})
	f.secrets = append(f.secrets, wid)
	keyHash := hex('d', 64)
	mk(t, testApp, "hr_keys", map[string]any{"user": u.Id, "key_id": hex('e', 16), "hash": keyHash})
	f.endpoint = fmt.Sprintf("https://push.example.com/geheimer-pfad-%d", n)
	p256, auth := fmt.Sprintf("p256dh-geheim-%d", n), fmt.Sprintf("auth-geheim-%d", n)
	mk(t, testApp, "push_subscriptions", map[string]any{"user": u.Id, "endpoint": f.endpoint, "p256dh": p256, "auth": auth, "ua": "Test"})
	mk(t, testApp, "push_jobs", map[string]any{"user": u.Id, "kind": "rest", "fire_at": "2026-12-01 16:05:00.000Z", "title": "Pause vorbei"})
	if err := AppendConsent(testApp, u.Id, "a", true, "a1", 1, "register", now); err != nil {
		t.Fatal(err)
	}
	mk(t, testApp, "inviters", map[string]any{"user": u.Id, "quota": 5, "can_reset": true})
	ownHash := hex('a', 64)
	f.ownInvite = mk(t, testApp, "invites", map[string]any{"kind": "invite", "code_hash": ownHash, "created_by": u.Id,
		"expires": "2026-12-19 10:00:00.000Z"})
	f.secrets = append(f.secrets, keyHash, ownHash, p256, auth, "geheimer-pfad", u.TokenKey())
	if inviter != nil {
		// Einladung eines anderen Kontos, mit der dieses Konto entstand; dazu ein Reset-Code für dieses Konto.
		fh := hex('b', 64)
		f.foreignInvite = mk(t, testApp, "invites", map[string]any{"kind": "invite", "code_hash": fh, "created_by": inviter.Id,
			"expires": "2026-12-19 10:00:00.000Z", "used_at": "2026-12-04 10:00:00.000Z", "used_by": u.Id})
		rh := hex('c', 64)
		mk(t, testApp, "invites", map[string]any{"kind": "reset", "code_hash": rh, "created_by": inviter.Id, "target": u.Id,
			"expires": "2026-12-05 10:30:00.000Z"})
		f.secrets = append(f.secrets, fh, rh)
	}
	return f
}

// owned zählt alle Datensätze, die am Konto hängen (direkt oder über die Einheit).
func owned(t *testing.T, uid string) map[string]int64 {
	t.Helper()
	out := map[string]int64{}
	for c, field := range map[string]string{
		"sessions": "user", "templates": "user", "exercises": "user", "activities": "user", "body_photos": "user", "hr_imports": "user",
		"reports": "user", "hr_keys": "user", "push_subscriptions": "user", "push_jobs": "user", "consent_log": "user", "inviters": "user",
		"invites": "created_by", "passkeys": "user", "live_sessions": "user",
	} {
		n, err := testApp.CountRecords(c, dbx.HashExp{field: uid})
		if err != nil {
			t.Fatal(err)
		}
		out[c] = n
	}
	for _, c := range []string{"set_logs", "cardio_logs"} {
		var n int64
		err := testApp.DB().Select("count(*)").From(c).
			InnerJoin("sessions", dbx.NewExp("sessions.id = "+c+".session")).
			Where(dbx.HashExp{"sessions.user": uid}).Row(&n)
		if err != nil {
			t.Fatal(err)
		}
		out[c] = n
	}
	return out
}

func (e *env) deleteWith(u *core.Record, password string, header ...string) resp {
	return e.do("POST", "/api/account/delete", fmt.Sprintf(`{"password":%q}`, password), u, header...)
}

func deletedList(t *testing.T) []deletedEntry {
	t.Helper()
	dir, _ := PrivateDir(testApp)
	list, broken, err := readDeletedList(filepath.Join(dir, deletedListName))
	if err != nil || len(broken) > 0 {
		t.Fatalf("Lösch-Liste: %v %d unlesbar", err, len(broken))
	}
	return list
}

// ---------- Konto löschen ----------

// Regressionsfall: Ein Konto mit eigener Übung samt Sätzen ließ sich nicht löschen (PocketBase kaskadiert
// exercises vor sessions, set_logs.exercise ist Pflicht ohne Kaskade). Über die Route geht es, und danach hängt
// nichts mehr am Konto.
func TestDeleteAccountWithOwnExerciseAndSets(t *testing.T) {
	e := setup(t)
	inviter := newUser(t)
	u := newUser(t)
	f := fillAccount(t, u, inviter)
	other := newUser(t)
	g := fillAccount(t, other, nil)
	before := owned(t, other.Id)

	if err := testApp.Delete(u); err == nil || !strings.Contains(err.Error(), "required reference") {
		t.Fatalf("direktes Löschen sollte am Pflichtverweis scheitern (Grund für die Route): %v", err)
	}
	for c, n := range owned(t, u.Id) {
		if n == 0 {
			t.Fatalf("fehlgeschlagenes direktes Löschen hat %s angefasst", c)
		}
	}

	r := e.deleteWith(u, "geheim-12345")
	if r.code != http.StatusOK || r.json(t)["deleted"] != true {
		t.Fatalf("Löschen: %d %s", r.code, r.body)
	}
	if _, err := testApp.FindRecordById("users", u.Id); err == nil {
		t.Fatal("Konto besteht noch")
	}
	for c, n := range owned(t, u.Id) {
		if n != 0 {
			t.Errorf("%s: %d Datensätze nach dem Löschen", c, n)
		}
	}
	// Fremde Einladungen bleiben gültig, Verweise auf das gelöschte Konto sind geleert.
	fi, err := testApp.FindRecordById("invites", f.foreignInvite.Id)
	if err != nil || fi.GetString("used_by") != "" {
		t.Fatalf("fremde Einladung: %v used_by=%q", err, fi.GetString("used_by"))
	}
	if n, _ := testApp.CountRecords("invites", dbx.HashExp{"target": u.Id}); n != 0 {
		t.Fatal("Reset-Code verweist noch auf das gelöschte Konto")
	}
	if n, _ := testApp.CountRecords("invites", dbx.HashExp{"created_by": inviter.Id}); n != 2 {
		t.Fatalf("Einladungen des Einladenden: %d, erwartet 2", n)
	}
	// Das andere Konto und die globalen Daten sind unberührt.
	if got := owned(t, other.Id); fmt.Sprint(got) != fmt.Sprint(before) {
		t.Fatalf("anderes Konto verändert: %v → %v", before, got)
	}
	if _, err := testApp.FindRecordById("sessions", g.session.Id); err != nil {
		t.Fatal("Einheit des anderen Kontos fehlt")
	}
	if _, err := testApp.FindRecordById("exercises", globalExercise(t).Id); err != nil {
		t.Fatal("globale Übung fehlt")
	}
	// Das Token des gelöschten Kontos gilt nicht mehr.
	if r := e.do("GET", "/api/account/consent", "", u); r.code != http.StatusUnauthorized {
		t.Fatalf("Token nach dem Löschen: %d, erwartet 401", r.code)
	}
}

func TestDeletePasswordAndLimit(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	fillAccount(t, u, nil)
	other := newUser(t)

	if r := e.do("POST", "/api/account/delete", `{"password":"geheim-12345"}`, nil); r.code != http.StatusUnauthorized {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	for _, body := range []string{`{}`, `{"password":""}`, `kein json`} {
		if r := e.do("POST", "/api/account/delete", body, u); r.code != http.StatusBadRequest {
			t.Fatalf("%s: %d, erwartet 400", body, r.code)
		}
	}
	// Bis hierher 2 Fehlversuche (leeres Passwort zählt, unlesbar nicht).
	for i := 0; i < 3; i++ {
		r := e.deleteWith(u, "falsch-falsch")
		data, _ := r.json(t)["data"].(map[string]any)
		if f, _ := data["password"].(map[string]any); r.code != http.StatusBadRequest || f["code"] != "account_password" {
			t.Fatalf("falsches Passwort %d: %d %s", i+1, r.code, r.body)
		}
	}
	// Gesperrt: auch das richtige Passwort wird nicht mehr geprüft.
	if r := e.deleteWith(u, "geheim-12345"); r.code != http.StatusTooManyRequests {
		t.Fatalf("nach 5 Fehlversuchen: %d, erwartet 429", r.code)
	}
	if _, err := testApp.FindRecordById("users", u.Id); err != nil {
		t.Fatal("Konto trotz Sperre gelöscht")
	}
	for c, n := range owned(t, u.Id) {
		if n == 0 {
			t.Errorf("%s nach Fehlversuchen leer", c)
		}
	}
	// Die Sperre gilt je Konto; nach 10 Minuten wieder frei.
	if r := e.deleteWith(other, "geheim-12345"); r.code != http.StatusOK {
		t.Fatalf("anderes Konto: %d", r.code)
	}
	e.s.Now = func() time.Time { return now.Add(deleteWindow) }
	if r := e.deleteWith(u, "geheim-12345"); r.code != http.StatusOK {
		t.Fatalf("nach dem Fenster: %d %s", r.code, r.body)
	}
}

// Gleichzeitige Versuche: Das Limit wird vor der Passwortprüfung belegt, also prüfen auch 20 parallele Anfragen
// höchstens 5 Passwörter; der Rest bekommt 429.
func TestDeleteLimitConcurrent(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	tok, err := u.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	const n = 20
	codes := make(chan int, n)
	var wg sync.WaitGroup
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			body := fmt.Sprintf(`{"password":"falsch-%02d"}`, i)
			req := httptest.NewRequest("POST", "/api/account/delete", strings.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("Authorization", tok)
			rec := httptest.NewRecorder()
			e.mux.ServeHTTP(rec, req)
			codes <- rec.Code
		}(i)
	}
	wg.Wait()
	close(codes)
	count := map[int]int{}
	for c := range codes {
		count[c]++
	}
	if count[http.StatusBadRequest] != deleteFailLimit || count[http.StatusTooManyRequests] != n-deleteFailLimit {
		t.Fatalf("Antworten %v, erwartet %d × 400 und %d × 429", count, deleteFailLimit, n-deleteFailLimit)
	}
	if r := e.deleteWith(u, "geheim-12345"); r.code != http.StatusTooManyRequests {
		t.Fatalf("richtiges Passwort nach der Welle: %d, erwartet 429", r.code)
	}
	if _, err := testApp.FindRecordById("users", u.Id); err != nil {
		t.Fatal("Konto trotz Sperre gelöscht")
	}
}

// Die Route löscht immer das angemeldete Konto; eine mitgeschickte ID ändert daran nichts.
func TestDeleteOnlyOwnAccount(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	victim := newUser(t)
	body := fmt.Sprintf(`{"password":"geheim-12345","id":%q,"user":%q}`, victim.Id, victim.Id)
	if r := e.do("POST", "/api/account/delete", body, u); r.code != http.StatusOK {
		t.Fatalf("%d %s", r.code, r.body)
	}
	if _, err := testApp.FindRecordById("users", victim.Id); err != nil {
		t.Fatal("fremdes Konto gelöscht")
	}
	if _, err := testApp.FindRecordById("users", u.Id); err == nil {
		t.Fatal("eigenes Konto besteht noch")
	}
	if r := e.do("DELETE", "/api/collections/users/records/"+victim.Id, "", victim); r.code != http.StatusForbidden {
		t.Fatalf("Records-API: %d, erwartet 403", r.code)
	}
}

func TestExistsRoute(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	exists := func(id, ip string) resp {
		return e.do("GET", "/api/account/exists?id="+id, "", nil, "X-Forwarded-For", ip)
	}
	if r := exists(u.Id, "203.0.113.30"); r.code != http.StatusOK || r.body != `{"exists":true}` {
		t.Fatalf("vorher: %d %s", r.code, r.body)
	}
	e.deleteWith(u, "geheim-12345")
	if r := exists(u.Id, "203.0.113.30"); r.code != http.StatusOK || r.body != `{"exists":false}` {
		t.Fatalf("nachher: %d %s", r.code, r.body)
	}
	for _, bad := range []string{"", "kurz", "GROSSBUCHSTABEN", "abc%27%20OR%201=1"} {
		if r := exists(bad, "203.0.113.31"); r.code != http.StatusBadRequest {
			t.Errorf("id=%q: %d, erwartet 400", bad, r.code)
		}
	}
	// Superuser-Konten sind keine Konten im Sinn der Route.
	if r := exists(superuser(t).Id, "203.0.113.31"); r.body != `{"exists":false}` {
		t.Errorf("Superuser: %s", r.body)
	}
	// 30 je IP in 10 min, ein anderer Absender hinter demselben Proxy zählt getrennt.
	for i := 0; i < existsLimit; i++ {
		if r := exists(u.Id, "198.51.100.40"); r.code != http.StatusOK {
			t.Fatalf("Anfrage %d: %d", i+1, r.code)
		}
	}
	if r := exists(u.Id, "198.51.100.40"); r.code != http.StatusTooManyRequests {
		t.Fatalf("über dem Limit: %d", r.code)
	}
	if r := exists(u.Id, "198.51.100.41"); r.code != http.StatusOK {
		t.Fatalf("anderer Absender: %d", r.code)
	}
}

// ---------- Lösch-Liste ----------

func TestDeletedListAndRestore(t *testing.T) {
	e := setup(t)
	u := newUser(t)
	fillAccount(t, u, nil)
	email, id := u.Email(), u.Id
	if r := e.deleteWith(u, "geheim-12345"); r.code != http.StatusOK {
		t.Fatal(r.body)
	}
	list := deletedList(t)
	if len(list) != 1 || list[0].ID != id || !list[0].At.Equal(now) {
		t.Fatalf("Lösch-Liste: %+v", list)
	}
	dir, _ := PrivateDir(testApp)
	path := filepath.Join(dir, deletedListName)
	raw, _ := os.ReadFile(path)
	if strings.Contains(string(raw), email) || strings.Contains(string(raw), "@") {
		t.Fatalf("Lösch-Liste enthält eine E-Mail: %s", raw)
	}
	if fi, _ := os.Stat(path); fi.Mode().Perm() != 0o600 {
		t.Fatalf("Rechte %v", fi.Mode().Perm())
	}

	// Die Liste liegt in tl_private und damit nicht in einer PocketBase-Sicherung (Hooks aus F1).
	name := "probe_deleted_list.zip"
	if err := testApp.CreateBackup(context.Background(), name); err != nil {
		t.Fatal(err)
	}
	backupPath := filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name)
	t.Cleanup(func() { os.Remove(backupPath) })
	if b, _ := os.ReadFile(backupPath); strings.Contains(string(b), deletedListName) {
		t.Fatal("Lösch-Liste steht in der Sicherung")
	}

	// Restore eines älteren Stands bringt das Konto zurück (hier nachgestellt); der Start löscht es erneut.
	c, _ := testApp.FindCollectionByNameOrId("users")
	back := core.NewRecord(c)
	back.Id = id
	back.SetEmail(email)
	back.SetPassword("geheim-12345")
	if err := testApp.Save(back); err != nil {
		t.Fatal(err)
	}
	fillAccount(t, back, nil)
	keep := newUser(t)
	n, err := e.s.PurgeDeleted()
	if err != nil || n != 1 {
		t.Fatalf("PurgeDeleted: %d %v", n, err)
	}
	if _, err := testApp.FindRecordById("users", id); err == nil {
		t.Fatal("wiederhergestelltes Konto nicht erneut gelöscht")
	}
	for c, n := range owned(t, id) {
		if n != 0 {
			t.Errorf("%s: %d nach erneutem Löschen", c, n)
		}
	}
	if _, err := testApp.FindRecordById("users", keep.Id); err != nil {
		t.Fatal("Konto außerhalb der Liste gelöscht")
	}
	if n, err := e.s.PurgeDeleted(); err != nil || n != 0 {
		t.Fatalf("zweiter Lauf: %d %v", n, err)
	}
	if got := deletedList(t); len(got) != 1 {
		t.Fatalf("Eintrag verschwunden, obwohl die Aufbewahrung beim Hoster unbekannt ist: %+v", got)
	}
}

// Ein Eintrag fällt erst weg, wenn jede Sicherung mindestens 7 Tage jünger ist als das Löschen; ohne bekannte
// Aufbewahrung beim Hoster nie. Unlesbare Zeilen bleiben stehen.
func TestDeletedListExpiry(t *testing.T) {
	e := setup(t)
	real := time.Now().UTC().Truncate(time.Second)
	e.s.Now = func() time.Time { return real }
	day := 24 * time.Hour
	list := []deletedEntry{{"aaaaaaaaaaaaaa1", real.Add(-40 * day)}, {"aaaaaaaaaaaaaa2", real.Add(-20 * day)}, {"aaaaaaaaaaaaaa3", real.Add(-day)}}
	if got := pruneDeleted(list, nil); len(got) != 3 {
		t.Fatalf("ohne Grenze gekürzt: %+v", got)
	}
	oldest := real.Add(-14 * day)
	got := pruneDeleted(list, &oldest)
	if len(got) != 2 || got[0].ID != "aaaaaaaaaaaaaa2" {
		t.Fatalf("Grenze 14 Tage: %+v, erwartet die Einträge von vor 20 und vor 1 Tag", got)
	}

	if o, err := e.s.oldestBackup(real); err != nil || o != nil {
		t.Fatalf("ohne TL_HOST_BACKUP_DAYS: %v %v", o, err)
	}
	e.vars[EnvHostBackupDays] = "14"
	o, err := e.s.oldestBackup(real)
	if err != nil || o == nil || !o.Equal(real.Add(-14*day)) {
		t.Fatalf("Hoster 14 Tage: %v %v", o, err)
	}
	// Eine ältere PocketBase-Sicherung verschiebt die Grenze nach hinten. Maßgeblich ist der Stand im Namen, nicht
	// die Datei-Zeit: Eine alte Sicherung, die eben hochgeladen wurde (Datei-Zeit jetzt), zählt mit ihrem Stand.
	old := real.Add(-30 * day)
	backup := func(name string, mod time.Time) string {
		t.Helper()
		if err := testApp.CreateBackup(context.Background(), name); err != nil {
			t.Fatal(err)
		}
		p := filepath.Join(testApp.DataDir(), core.LocalBackupsDirName, name)
		t.Cleanup(func() { os.Remove(p) })
		if err := os.Chtimes(p, mod, mod); err != nil {
			t.Fatal(err)
		}
		return p
	}
	p := backup("pb_backup_valo_"+old.Format("20060102150405")+".zip", real)
	if o, _ := e.s.oldestBackup(real); o == nil || !o.Equal(old) {
		t.Fatalf("alte Sicherung, neu hochgeladen: %v, erwartet %v", o, old)
	}
	// Ist die Datei älter als ihr Name, gilt die Datei-Zeit (frühere von beiden).
	older := real.Add(-35 * day)
	if err := os.Chtimes(p, older, older); err != nil {
		t.Fatal(err)
	}
	if o, _ := e.s.oldestBackup(real); o == nil || !o.Equal(older) {
		t.Fatalf("Datei älter als der Name: %v, erwartet %v", o, older)
	}
	os.Remove(p)
	// Automatische Sicherung mit leerem App-Namen.
	p = backup("@auto_pb_backup__"+old.Format("20060102150405")+".zip", real)
	if o, _ := e.s.oldestBackup(real); o == nil || !o.Equal(old) {
		t.Fatalf("automatische Sicherung: %v, erwartet %v", o, old)
	}
	os.Remove(p)
	// Unbekannter Name = unbekannter Stand: keine Grenze, nichts läuft ab, auch wenn die Datei neu aussieht.
	p = backup("probe_eigener_name.zip", real)
	if o, err := e.s.oldestBackup(real); err != nil || o != nil {
		t.Fatalf("Sicherung mit unbekanntem Stand: %v %v, erwartet keine Grenze", o, err)
	}

	// Ende zu Ende über die Datei: der abgelaufene Eintrag fällt beim Start weg, kaputte Zeilen bleiben.
	os.Remove(p)
	dir, _ := PrivateDir(testApp)
	path := filepath.Join(dir, deletedListName)
	if err := writeDeletedList(path, list, [][]byte{[]byte("kaputt")}); err != nil {
		t.Fatal(err)
	}
	if _, err := e.s.PurgeDeleted(); err != nil {
		t.Fatal(err)
	}
	got, broken, _ := readDeletedList(path)
	if len(got) != 2 || len(broken) != 1 || string(broken[0]) != "kaputt" {
		t.Fatalf("nach dem Start: %+v %q", got, broken)
	}
}

// Messung (Konzept 10, unbelegt Nr. 9): Löschen eines großen Kontos in einer Transaktion.
func TestDeleteLargeAccount(t *testing.T) {
	if testing.Short() {
		t.Skip("Messung")
	}
	e := setup(t)
	u := newUser(t)
	sessions, sets := 300, 20
	fillLarge(t, u, sessions, sets)
	start := time.Now()
	if r := e.deleteWith(u, "geheim-12345"); r.code != http.StatusOK {
		t.Fatal(r.body)
	}
	took := time.Since(start)
	t.Logf("Löschen: %d Einheiten, %d Sätze in %v", sessions, sessions*sets, took)
	for c, n := range owned(t, u.Id) {
		if n != 0 {
			t.Errorf("%s: %d", c, n)
		}
	}
}

func fillLarge(t *testing.T, u *core.Record, sessions, sets int) {
	t.Helper()
	ex := globalExercise(t)
	err := testApp.RunInTransaction(func(tx core.App) error {
		own := mk(t, tx, "exercises", map[string]any{"key": "xgross00.u." + u.Id, "name": "Groß", "kind": "kraft", "user": u.Id, "muscles": []string{"brust"}})
		for i := 0; i < sessions; i++ {
			s := mk(t, tx, "sessions", map[string]any{"user": u.Id, "kind": "kraft", "duration_min": 60,
				"started": time.Date(2025, 1, 1, 16, 0, 0, 0, time.UTC).Add(time.Duration(i) * 24 * time.Hour).Format("2006-01-02 15:04:05.000Z")})
			for j := 0; j < sets; j++ {
				exID := ex.Id
				if j%2 == 0 {
					exID = own.Id
				}
				mk(t, tx, "set_logs", map[string]any{"session": s.Id, "exercise": exID, "set_no": j + 1, "kg": 40, "reps": 12})
			}
			mk(t, tx, "cardio_logs", map[string]any{"session": s.Id, "phase": "ausdauer", "role": "main", "device": "rad", "minutes": 20})
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

// Feldfehler lassen sich als JSON schreiben (Request-Log von PocketBase), mit Code und Text.
func TestFieldErrJSON(t *testing.T) {
	b, err := json.Marshal(map[string]any{"password": fieldErr{"account_password", "Das Passwort stimmt nicht."}})
	if err != nil || string(b) != `{"password":{"code":"account_password","message":"Das Passwort stimmt nicht."}}` {
		t.Fatalf("%s %v", b, err)
	}
}

func TestBackupTime(t *testing.T) {
	want := time.Date(2026, 11, 20, 3, 0, 0, 0, time.UTC)
	later := want.Add(48 * time.Hour)
	for name, ok := range map[string]bool{
		"pb_backup_valo_20261120030000.zip":           true,
		"@auto_pb_backup_valo_20261120030000.zip":     true,
		"pb_backup__20261120030000.zip":               true,
		"pb_backup_valo_20261340030000.zip":           false, // Monat 13
		"pb_backup_valo.zip":                          false,
		"eigene_sicherung_20261120030000.zip":         false,
		"pb_backup_valo_20261120030000.zip.bak":       false,
		"@auto_pb_backup_valo_20261120030000.zip.age": true, // verschlüsselt im S3-Speicher
	} {
		got, gotOK := offsite.BackupTime(name, later)
		if gotOK != ok || (ok && !got.Equal(want)) {
			t.Errorf("%s: %v %v", name, got, gotOK)
		}
	}
}
