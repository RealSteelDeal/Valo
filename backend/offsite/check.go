package offsite

import (
	"archive/zip"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"

	"github.com/pocketbase/pocketbase/core"
)

// ErrNoDB: Archiv ohne data.db, also keine PocketBase-Sicherung.
var ErrNoDB = errors.New("Sicherung ohne data.db")

// CheckZip prüft ein Sicherungsarchiv und gibt die Zahl der Konten darin zurück: jede Datei ganz lesen (CRC),
// data.db in workDir entpacken, öffnen, `PRAGMA integrity_check`, Konten zählen.
func CheckZip(zipPath, workDir string) (int, error) {
	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return 0, err
	}
	defer zr.Close()
	var dbFile *zip.File
	for _, f := range zr.File {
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
		return 0, ErrNoDB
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
	return writeFile(dst, rc)
}

func writeFile(dst string, r io.Reader) error {
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, r); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// WorkDir: Zwischenordner in pb_data (gleiches Laufwerk, nie im Backup), vom Aufrufer zu löschen.
func WorkDir(app core.App) (string, error) {
	tmp := filepath.Join(app.DataDir(), core.LocalTempDirName)
	if err := os.MkdirAll(tmp, os.ModePerm); err != nil {
		return "", err
	}
	return os.MkdirTemp(tmp, "tl_check_")
}
