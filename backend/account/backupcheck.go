package account

import (
	"archive/zip"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Prüfung der jüngsten Sicherung (docs/sicherung.md): Eine Sicherung zählt erst, wenn sie sich zurücklesen lässt.
// Nach jeder Sicherung und beim Start holt der Server die jüngste aus dem Backup-Speicher (bei S3 also über das
// Netz zurück), öffnet das Archiv und die Datenbank darin (`PRAGMA integrity_check`) und zählt die Konten.
// /api/about nennt unter `backups.verified` den Stand der zuletzt bestandenen Prüfung. Gelesen wird nur in einem
// Zwischenordner in pb_data, der danach gelöscht wird; das Log nennt keine Inhalte.

var errNoDB = errors.New("Sicherung ohne data.db")

// checkBackupZip prüft ein Sicherungsarchiv und gibt die Zahl der Konten darin zurück.
func checkBackupZip(zipPath, workDir string) (int, error) {
	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return 0, err
	}
	defer zr.Close()
	var dbFile *zip.File
	for _, f := range zr.File {
		// jede Datei ganz lesen: deckt beschädigte Einträge über die CRC-Prüfung auf
		rc, err := f.Open()
		if err != nil {
			return 0, fmt.Errorf("%s: %w", f.Name, err)
		}
		_, err = io.Copy(io.Discard, rc)
		rc.Close()
		if err != nil {
			return 0, fmt.Errorf("%s: %w", f.Name, err)
		}
		if f.Name == "data.db" {
			dbFile = f
		}
	}
	if dbFile == nil {
		return 0, errNoDB
	}
	dbPath := filepath.Join(workDir, "data.db")
	if err := extract(dbFile, dbPath); err != nil {
		return 0, err
	}
	db, err := core.DefaultDBConnect(dbPath)
	if err != nil {
		return 0, err
	}
	defer db.Close()
	var state string
	if err := db.NewQuery("PRAGMA integrity_check").Row(&state); err != nil {
		return 0, err
	}
	if state != "ok" {
		return 0, errors.New("Datenbank der Sicherung beschädigt")
	}
	var users int
	if err := db.NewQuery("SELECT count(*) FROM users").Row(&users); err != nil {
		return 0, err
	}
	return users, nil
}

func extract(f *zip.File, dst string) error {
	rc, err := f.Open()
	if err != nil {
		return err
	}
	defer rc.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, rc); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// verifyNewest holt die jüngste Sicherung aus dem Backup-Speicher zurück und prüft sie.
func (s *Service) verifyNewest(stored []backupFile) (time.Time, error) {
	var newest backupFile
	var at time.Time
	for _, f := range stored {
		if t, ok := zipTime(f); ok && t.After(at) {
			newest, at = f, t
		}
	}
	if at.IsZero() {
		return at, nil
	}
	tmp := filepath.Join(s.app.DataDir(), core.LocalTempDirName)
	if err := os.MkdirAll(tmp, os.ModePerm); err != nil {
		return at, err
	}
	work, err := os.MkdirTemp(tmp, "tl_check_")
	if err != nil {
		return at, err
	}
	defer os.RemoveAll(work)

	fsys, err := s.app.NewBackupsFilesystem()
	if err != nil {
		return at, err
	}
	defer fsys.Close()
	r, err := fsys.GetReader(newest.Name)
	if err != nil {
		return at, err
	}
	zipPath := filepath.Join(work, path.Base(newest.Name))
	out, err := os.OpenFile(zipPath, os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		r.Close()
		return at, err
	}
	_, err = io.Copy(out, r)
	r.Close()
	if cerr := out.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return at, err
	}
	users, err := checkBackupZip(zipPath, work)
	if err != nil {
		return at, err
	}
	if live, err := s.app.CountRecords("users"); err == nil && live > 0 && users == 0 {
		return at, errors.New("Sicherung enthält keine Konten")
	}
	return at, nil
}
