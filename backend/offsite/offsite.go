// Package offsite: verschlüsselte Sicherung außerhalb des VPS (docs/sicherung.md, entschieden 13. 12. 2026).
//
// PocketBase legt seine tägliche Sicherung wie bisher lokal in pb_data/backups ab. Danach verschlüsselt dieser Teil
// sie mit einer Passphrase im age-Format und lädt sie in einen S3-Speicher (Cloudflare R2, Bucket in der EU-
// Jurisdiktion). Der Speicher sieht nur Chiffrat; die Passphrase hat der Betreiber zusätzlich außerhalb des Servers.
// Im S3-Speicher bleiben so viele Sicherungen wie lokal (Settings → Backups → Max keep), damit die Speicherdauer
// auf /datenschutz für beide gilt. Nach jedem Upload holt der Server die jüngste zurück, entschlüsselt sie und
// prüft sie (CheckZip). Die eingebaute S3-Ablage von PocketBase lädt unverschlüsselt hoch und ist deshalb gesperrt.
//
// Zugangsdaten und Passphrase stehen in der Collection `tl_offsite` (ein Eintrag, nur Superuser; Migration
// 1798128000_offsite.js), eingetragen im Dashboard – nie im Repo, nie als Umgebungswert.
package offsite

import (
	"errors"
	"fmt"
	"io"
	"net"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"filippo.io/age"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

const (
	Collection    = "tl_offsite"
	MinPassphrase = 24 // (G) lange Zufalls-Passphrase aus dem Passwortmanager
	workFactor    = 15 // scrypt 2^15 (32 MiB): reicht bei einer langen Zufalls-Passphrase, schont den Speicher des VPS
)

var ErrS3Builtin = errors.New("Die eingebaute S3-Ablage lädt Sicherungen unverschlüsselt hoch. Sicherungen außerhalb des Servers laufen verschlüsselt über tl_offsite (docs/sicherung.md).")

// Config: der eine Eintrag aus tl_offsite.
type Config struct {
	Endpoint   string
	Bucket     string
	Region     string
	AccessKey  string
	Secret     string
	Passphrase string
}

// PublicHost: Ziel für /api/about ohne Konto-Kennung im Rechnernamen (Prüfung C2, 13. 12. 2026): Cloudflare R2
// als „Cloudflare R2“ bzw. „Cloudflare R2 (EU)“, sonst nur die letzten zwei Teile des Namens (z. B. „amazonaws.com“).
func PublicHost(host string) string {
	if host == "" || net.ParseIP(host) != nil {
		return host
	}
	if strings.HasSuffix(host, ".r2.cloudflarestorage.com") {
		if strings.HasSuffix(host, ".eu.r2.cloudflarestorage.com") {
			return "Cloudflare R2 (EU)"
		}
		return "Cloudflare R2"
	}
	parts := strings.Split(host, ".")
	if len(parts) <= 2 {
		return host
	}
	return strings.Join(parts[len(parts)-2:], ".")
}

// Host: Rechnername des Ziels (nie Bucket oder Zugangsdaten); öffentlich nur über PublicHost.
func (c *Config) Host() string {
	raw := strings.TrimSpace(c.Endpoint)
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	return strings.ToLower(u.Hostname())
}

// Load: Einstellungen aus tl_offsite; nil ohne eingeschalteten, vollständigen Eintrag.
func Load(app core.App) (*Config, error) {
	recs, err := app.FindRecordsByFilter(Collection, "enabled = true", "-updated", 1, 0)
	if err != nil {
		return nil, err
	}
	if len(recs) == 0 {
		return nil, nil
	}
	r := recs[0]
	c := &Config{
		Endpoint:   strings.TrimSpace(r.GetString("endpoint")),
		Bucket:     strings.TrimSpace(r.GetString("bucket")),
		Region:     strings.TrimSpace(r.GetString("region")),
		AccessKey:  strings.TrimSpace(r.GetString("access_key")),
		Secret:     strings.TrimSpace(r.GetString("secret")),
		Passphrase: r.GetString("passphrase"),
	}
	if c.Region == "" {
		c.Region = "auto" // Cloudflare R2
	}
	if c.Endpoint == "" || c.Bucket == "" || c.AccessKey == "" || c.Secret == "" || len(c.Passphrase) < MinPassphrase {
		return nil, errors.New("tl_offsite unvollständig")
	}
	return c, nil
}

func (c *Config) fs() (*filesystem.System, error) {
	ep := c.Endpoint
	if !strings.Contains(ep, "://") {
		ep = "https://" + ep
	}
	return filesystem.NewS3(c.Bucket, c.Region, ep, c.AccessKey, c.Secret, true)
}

// Encrypt verschlüsselt src nach dst (age, Passphrase).
func Encrypt(src, dst, passphrase string) error {
	rcp, err := age.NewScryptRecipient(passphrase)
	if err != nil {
		return err
	}
	rcp.SetWorkFactor(workFactor)
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	w, err := age.Encrypt(out, rcp)
	if err == nil {
		_, err = io.Copy(w, in)
		if cerr := w.Close(); err == nil {
			err = cerr
		}
	}
	if cerr := out.Close(); err == nil {
		err = cerr
	}
	return err
}

// Decrypt entschlüsselt r nach dst.
func Decrypt(r io.Reader, dst, passphrase string) error {
	id, err := age.NewScryptIdentity(passphrase)
	if err != nil {
		return err
	}
	dr, err := age.Decrypt(r, id)
	if err != nil {
		return err
	}
	return writeFile(dst, dr)
}

// Remote: eine Sicherung im S3-Speicher.
type Remote struct {
	Key string
	At  time.Time
	Ok  bool // Stand aus dem Namen bekannt
}

// List: Sicherungen im S3-Speicher, jüngste zuerst; unbekannte Namen am Ende.
func (c *Config) List() ([]Remote, error) {
	fsys, err := c.fs()
	if err != nil {
		return nil, err
	}
	defer fsys.Close()
	objs, err := fsys.List("")
	if err != nil {
		return nil, err
	}
	var out []Remote
	for _, o := range objs {
		if !IsBackup(o.Key) {
			continue
		}
		t, ok := BackupTime(o.Key, o.ModTime)
		out = append(out, Remote{Key: o.Key, At: t, Ok: ok})
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Ok != out[j].Ok {
			return out[i].Ok
		}
		return out[i].At.After(out[j].At)
	})
	return out, nil
}

// Fetch lädt key herunter und entschlüsselt ihn nach dst.
func (c *Config) Fetch(key, dst string) error {
	fsys, err := c.fs()
	if err != nil {
		return err
	}
	defer fsys.Close()
	r, err := fsys.GetReader(key)
	if err != nil {
		return err
	}
	defer r.Close()
	return Decrypt(r, dst, c.Passphrase)
}

// Status für /api/about.
type Status struct {
	Host     string
	Last     time.Time // Stand der jüngsten Sicherung im S3-Speicher
	Verified time.Time // Stand der jüngsten, die sich zurückholen und entschlüsseln ließ
}

type Service struct {
	app core.App
	mu  sync.Mutex // ein Lauf zur Zeit
	st  sync.Mutex
	s   Status
	// Alert meldet einen gescheiterten Upload dem Betreiber (Mail, main.go); nil = nur Log.
	Alert func(error)
}

func New(app core.App) *Service { return &Service{app: app} }

func (s *Service) Status() Status {
	s.st.Lock()
	defer s.st.Unlock()
	return s.s
}

func (s *Service) set(fn func(*Status)) {
	s.st.Lock()
	fn(&s.s)
	s.st.Unlock()
}

// Register: Upload nach jeder Sicherung, Stand beim Start und nach dem Speichern der Einstellungen, Sperre der
// eingebauten S3-Ablage.
func Register(app core.App) *Service {
	s := New(app)
	app.OnBackupCreate().BindFunc(func(e *core.BackupEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		// Ein Fehler hier lässt die lokale Sicherung stehen; das Log meldet ihn, /api/about zeigt den alten Stand,
		// und der Betreiber bekommt eine Mail (N11: vorher erfuhr es niemand).
		if err := s.Push(e.Name); err != nil {
			app.Logger().Error("offsite: Upload fehlgeschlagen", "error", err)
			if s.Alert != nil {
				s.Alert(err)
			}
		}
		return nil
	})
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		go s.logged(s.Refresh)
		return e.Next()
	})
	app.OnRecordAfterCreateSuccess(Collection).BindFunc(func(e *core.RecordEvent) error {
		go s.logged(s.Catchup)
		return e.Next()
	})
	app.OnRecordAfterUpdateSuccess(Collection).BindFunc(func(e *core.RecordEvent) error {
		go s.logged(s.Catchup)
		return e.Next()
	})
	app.OnSettingsUpdateRequest().BindFunc(func(e *core.SettingsUpdateRequestEvent) error {
		if e.NewSettings.Backups.S3.Enabled {
			return e.BadRequestError(ErrS3Builtin.Error(), nil)
		}
		return e.Next()
	})
	return s
}

func (s *Service) logged(fn func() error) {
	if err := fn(); err != nil {
		s.app.Logger().Error("offsite: Prüfung fehlgeschlagen", "error", err)
	}
}

func localDir(app core.App) string { return filepath.Join(app.DataDir(), core.LocalBackupsDirName) }

// Push verschlüsselt die lokale Sicherung name, lädt sie hoch, prüft die jüngste und räumt erst danach alte weg
// (N12: scheitert die Prüfung der neuen, bleiben die alten liegen).
func (s *Service) Push(name string) error {
	c, err := Load(s.app)
	if err != nil || c == nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.upload(c, name); err != nil {
		return err
	}
	if err := s.verify(c); err != nil {
		return err
	}
	if err := s.prune(c); err != nil {
		s.app.Logger().Warn("offsite: alte Sicherungen nicht entfernt", "error", err)
	}
	return nil
}

// Catchup: nach dem Einrichten bzw. Ändern die jüngste lokale Sicherung hochladen, falls sie fehlt, dann prüfen.
func (s *Service) Catchup() error {
	c, err := Load(s.app)
	if err != nil || c == nil {
		s.set(func(st *Status) { *st = Status{} })
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	newest, err := newestLocal(s.app)
	if err != nil {
		return err
	}
	remote, err := c.List()
	if err != nil {
		return err
	}
	if newest != "" && !hasKey(remote, newest+Suffix) {
		if err := s.upload(c, newest); err != nil {
			return err
		}
	}
	return s.verify(c)
}

// Refresh: Stand beim Start, ohne hochzuladen.
func (s *Service) Refresh() error {
	c, err := Load(s.app)
	if err != nil || c == nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.verify(c)
}

func hasKey(list []Remote, key string) bool {
	for _, r := range list {
		if r.Key == key {
			return true
		}
	}
	return false
}

// newestLocal: jüngste lokale Sicherung mit bekanntem Stand.
func newestLocal(app core.App) (string, error) {
	entries, err := os.ReadDir(localDir(app))
	if os.IsNotExist(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	var name string
	var at time.Time
	for _, e := range entries {
		if e.IsDir() || !IsBackup(e.Name()) {
			continue
		}
		if t, ok := BackupTime(e.Name(), time.Time{}); ok && t.After(at) {
			name, at = e.Name(), t
		}
	}
	return name, nil
}

func (s *Service) upload(c *Config, name string) error {
	name = path.Base(name)
	if !IsBackup(name) || strings.HasSuffix(name, Suffix) {
		return fmt.Errorf("kein Sicherungsname: %q", name)
	}
	work, err := WorkDir(s.app)
	if err != nil {
		return err
	}
	defer os.RemoveAll(work)
	enc := filepath.Join(work, name+Suffix)
	if err := Encrypt(filepath.Join(localDir(s.app), name), enc, c.Passphrase); err != nil {
		return err
	}
	f, err := filesystem.NewFileFromPath(enc)
	if err != nil {
		return err
	}
	f.OriginalName = name + Suffix
	f.Name = f.OriginalName
	fsys, err := c.fs()
	if err != nil {
		return err
	}
	defer fsys.Close()
	return fsys.UploadFile(f, f.Name)
}

// prune: im S3-Speicher so viele behalten wie lokal (Max keep); Namen ohne bekannten Stand bleiben liegen.
func (s *Service) prune(c *Config) error {
	keep := s.app.Settings().Backups.CronMaxKeep
	if keep < 1 {
		return nil
	}
	list, err := c.List()
	if err != nil {
		return err
	}
	fsys, err := c.fs()
	if err != nil {
		return err
	}
	defer fsys.Close()
	n := 0
	for _, r := range list {
		if !r.Ok {
			continue
		}
		if n++; n > keep {
			if err := fsys.Delete(r.Key); err != nil {
				return err
			}
		}
	}
	return nil
}

// verify holt die jüngste Sicherung zurück, entschlüsselt und prüft sie.
func (s *Service) verify(c *Config) error {
	list, err := c.List()
	if err != nil {
		return err
	}
	s.set(func(st *Status) { st.Host = PublicHost(c.Host()) })
	if len(list) == 0 || !list[0].Ok {
		s.set(func(st *Status) { st.Last, st.Verified = time.Time{}, time.Time{} })
		return nil
	}
	newest := list[0]
	s.set(func(st *Status) { st.Last = newest.At })
	work, err := WorkDir(s.app)
	if err != nil {
		return err
	}
	defer os.RemoveAll(work)
	zipPath := filepath.Join(work, "check.zip")
	if err := c.Fetch(newest.Key, zipPath); err != nil {
		return fmt.Errorf("%s: %w", newest.Key, err)
	}
	users, err := CheckZip(zipPath, work)
	if err != nil {
		return fmt.Errorf("%s: %w", newest.Key, err)
	}
	if live, err := s.app.CountRecords("users"); err == nil && live > 0 && users == 0 {
		return fmt.Errorf("%s: keine Konten", newest.Key)
	}
	s.set(func(st *Status) { st.Verified = newest.At })
	return nil
}

// Times: Zeitpunkte aller Sicherungen im S3-Speicher für die Lösch-Liste; ok = false, wenn eine einen
// unbekannten Stand hat. Ohne Einrichtung keine.
func Times(app core.App) (times []time.Time, ok bool, err error) {
	c, err := Load(app)
	if err != nil || c == nil {
		return nil, true, err
	}
	list, err := c.List()
	if err != nil {
		return nil, false, err
	}
	for _, r := range list {
		if !r.Ok {
			return nil, false, nil
		}
		times = append(times, r.At)
	}
	return times, true, nil
}
