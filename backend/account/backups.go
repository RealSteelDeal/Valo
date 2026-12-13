package account

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase/core"

	"valo/offsite"
)

// Stand der lokalen Sicherungen (docs/sicherung.md): /api/about nennt unter `backups` die jüngste (`last`) und die
// zuletzt geprüfte (`verified`: aus dem Backup-Speicher gelesen, Archiv ganz gelesen, Datenbank geöffnet, Konten
// gezählt). Die verschlüsselte Ablage außerhalb des VPS meldet sich unter `offsite`, `offsite_last`,
// `offsite_verified` (Paket offsite).

type backupState struct {
	mu       sync.Mutex
	last     time.Time
	verified time.Time
}

type backupFile struct {
	Name string
	Mod  time.Time
}

// storedBackups: Sicherungen im Backup-Speicher von PocketBase (lokal; die eingebaute S3-Ablage ist gesperrt).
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

func newestOf(files []backupFile) (backupFile, time.Time) {
	var newest backupFile
	var at time.Time
	for _, f := range files {
		if !offsite.IsBackup(f.Name) {
			continue
		}
		if t, ok := offsite.BackupTime(f.Name, f.Mod); ok && t.After(at) {
			newest, at = f, t
		}
	}
	return newest, at
}

// refreshBackups merkt den Stand der jüngsten Sicherung und prüft sie. Das Log nennt keine Inhalte.
func (s *Service) refreshBackups() {
	stored, err := storedBackups(s.app)
	if err != nil {
		s.app.Logger().Warn("account: Sicherungen nicht lesbar", "error", err)
		return
	}
	newest, at := newestOf(stored)
	s.backups.mu.Lock()
	s.backups.last = at
	s.backups.mu.Unlock()
	if at.IsZero() {
		return
	}
	if err := s.checkLocal(newest.Name); err != nil {
		s.app.Logger().Error("account: jüngste Sicherung nicht lesbar", "error", err)
		return
	}
	s.backups.mu.Lock()
	s.backups.verified = at
	s.backups.mu.Unlock()
}

func (s *Service) checkLocal(name string) error {
	work, err := offsite.WorkDir(s.app)
	if err != nil {
		return err
	}
	defer os.RemoveAll(work)
	users, err := offsite.CheckZip(filepath.Join(s.app.DataDir(), core.LocalBackupsDirName, name), work)
	if err != nil {
		return fmt.Errorf("%s: %w", name, err)
	}
	if live, err := s.app.CountRecords("users"); err == nil && live > 0 && users == 0 {
		return errors.New("Sicherung enthält keine Konten")
	}
	return nil
}

func rfc(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	return t.UTC().Format(time.RFC3339)
}

func (s *Service) backupTimes() (last, verified string) {
	s.backups.mu.Lock()
	defer s.backups.mu.Unlock()
	return rfc(s.backups.last), rfc(s.backups.verified)
}

// registerBackups: Stand beim Start (im Hintergrund) und nach jeder Sicherung. Schlägt eine Sicherung fehl, steht
// es im Log; `backups.last` und `backups.verified` in /api/about bleiben dann stehen.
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
