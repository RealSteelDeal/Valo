package account

import (
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Sicherung außerhalb des VPS (docs/sicherung.md): PocketBase legt die tägliche Sicherung in einem S3-Speicher ab,
// sobald er im Dashboard unter Settings → Backups eingetragen ist. Dann liegen neue Sicherungen nur noch dort.
// Dieser Teil ergänzt drei Dinge: /api/about nennt das Ziel (nur den Rechnernamen), den Stand der jüngsten
// Sicherung und der zuletzt bestandenen Prüfung (backupcheck.go), damit sich der Lauf ohne Dashboard prüfen lässt; Sicherungen, die vor dem Umschalten lokal lagen,
// fallen weg, sobald eine jüngere, geprüfte im S3-Speicher liegt (sonst blieben sie über die genannte Frist hinaus liegen);
// bis dahin zählen sie für die Lösch-Liste mit.

type backupState struct {
	mu       sync.Mutex
	last     time.Time
	verified time.Time
}

type backupFile struct {
	Name string
	Mod  time.Time
}

// offsiteHost: Rechnername des S3-Ziels der Sicherungen, leer ohne S3. Zugangsdaten und Bucket bleiben am Server.
func offsiteHost(b core.BackupsConfig) string {
	if !b.S3.Enabled || b.S3.Bucket == "" {
		return ""
	}
	raw := strings.TrimSpace(b.S3.Endpoint)
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	return strings.ToLower(u.Hostname())
}

// newestBackup: jüngster bekannter Stand unter den Sicherungen (nur `.zip` mit PocketBase-Namen).
func newestBackup(files []backupFile) time.Time {
	var newest time.Time
	for _, f := range files {
		if t, ok := zipTime(f); ok && t.After(newest) {
			newest = t
		}
	}
	return newest
}

func zipTime(f backupFile) (time.Time, bool) {
	if !strings.HasSuffix(strings.ToLower(f.Name), ".zip") {
		return time.Time{}, false
	}
	return backupTime(path.Base(f.Name), f.Mod)
}

// superseded: lokale Sicherungen, die älter sind als die jüngste im S3-Speicher. Ein unbekannter Name bleibt liegen.
func superseded(local []backupFile, remoteNewest time.Time) []string {
	var out []string
	if remoteNewest.IsZero() {
		return out
	}
	for _, f := range local {
		if t, ok := zipTime(f); ok && t.Before(remoteNewest) {
			out = append(out, f.Name)
		}
	}
	return out
}

// localBackups: `.zip`-Dateien in pb_data/backups.
func localBackups(app core.App) ([]backupFile, error) {
	entries, err := os.ReadDir(filepath.Join(app.DataDir(), core.LocalBackupsDirName))
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var out []backupFile
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(strings.ToLower(e.Name()), ".zip") {
			continue
		}
		f := backupFile{Name: e.Name()}
		if fi, err := e.Info(); err == nil {
			f.Mod = fi.ModTime()
		}
		out = append(out, f)
	}
	return out, nil
}

// storedBackups: Sicherungen im Backup-Speicher von PocketBase (lokal oder S3).
func storedBackups(app core.App) ([]backupFile, error) {
	fsys, err := app.NewBackupsFilesystem()
	if err != nil {
		return nil, err
	}
	defer fsys.Close()
	objs, err := fsys.List("")
	if err != nil {
		return nil, err
	}
	out := make([]backupFile, 0, len(objs))
	for _, o := range objs {
		out = append(out, backupFile{Name: o.Key, Mod: o.ModTime})
	}
	return out, nil
}

// orphanBackups: lokale Sicherungen, solange PocketBase in S3 sichert und sie deshalb nicht mehr verwaltet.
func orphanBackups(app core.App) ([]backupFile, error) {
	if offsiteHost(app.Settings().Backups) == "" {
		return nil, nil
	}
	return localBackups(app)
}

// refreshBackups merkt den Stand der jüngsten Sicherung und räumt überholte lokale weg. Das Log nennt nur Anzahlen.
func (s *Service) refreshBackups() {
	stored, err := storedBackups(s.app)
	if err != nil {
		s.app.Logger().Warn("account: Sicherungen nicht lesbar", "error", err)
		return
	}
	newest := newestBackup(stored)
	s.backups.mu.Lock()
	s.backups.last = newest
	s.backups.mu.Unlock()

	// erst prüfen, dann aufräumen: Lokale Sicherungen fallen nur weg, wenn die jüngste im Speicher lesbar ist.
	at, err := s.verifyNewest(stored)
	if err != nil {
		s.app.Logger().Error("account: jüngste Sicherung nicht lesbar", "error", err)
		return
	}
	s.backups.mu.Lock()
	s.backups.verified = at
	s.backups.mu.Unlock()

	local, err := orphanBackups(s.app)
	if err != nil {
		s.app.Logger().Warn("account: lokale Sicherungen nicht lesbar", "error", err)
		return
	}
	dir := filepath.Join(s.app.DataDir(), core.LocalBackupsDirName)
	n := 0
	for _, name := range superseded(local, newest) {
		if err := os.Remove(filepath.Join(dir, name)); err == nil {
			n++
		}
	}
	if n > 0 {
		s.app.Logger().Info("account: lokale Sicherungen entfernt, jüngere liegt im S3-Speicher", "removed", n)
	}
}

func (s *Service) backupTimes() (last, verified string) {
	s.backups.mu.Lock()
	defer s.backups.mu.Unlock()
	f := func(t time.Time) string {
		if t.IsZero() {
			return ""
		}
		return t.UTC().Format(time.RFC3339)
	}
	return f(s.backups.last), f(s.backups.verified)
}

// registerBackups: Stand beim Start (im Hintergrund, ein S3-Aufruf soll den Start nicht bremsen) und nach jeder
// Sicherung. Schlägt eine Sicherung fehl, steht es im Log; `backups.last` und `backups.verified` in /api/about bleiben dann stehen.
func (s *Service) registerBackups(app core.App) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		go s.refreshBackups()
		return e.Next()
	})
	app.OnBackupCreate().BindFunc(func(e *core.BackupEvent) error {
		if err := e.Next(); err != nil {
			app.Logger().Error("account: Sicherung fehlgeschlagen", "error", err)
			return err
		}
		s.refreshBackups()
		return nil
	})
}
