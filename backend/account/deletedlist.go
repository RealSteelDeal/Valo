package account

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"time"

	"github.com/pocketbase/pocketbase/core"

	"valo/offsite"
)

// Lösch-Liste (3.9, 7.4): Nach dem Löschen steht { id, at } (keine E-Mail) in pb_data/tl_private/deleted_accounts.jsonl.
// Der Ordner ist von PocketBase-Sicherungen ausgenommen und bleibt beim Zurückspielen stehen (RegisterHooks).
// Beim Start löscht der Server Konten aus der Liste, die wieder existieren (nach einem Restore), mit derselben
// Routine. Eine Log-Zeile taugt dafür nicht: _logs hält nur 5 Tage und steckt selbst in jeder Sicherung.
//
// Ein Eintrag fällt weg, sobald jede Sicherung, die ihn noch brauchen könnte, mindestens 7 Tage jünger ist als das
// Löschen (G): die älteste PocketBase-Sicherung (Stand laut Dateiname, lokal und verschlüsselt im S3-Speicher, offsite.BackupTime) und die älteste mögliche Sicherung
// beim Hoster (jetzt − TL_HOST_BACKUP_DAYS). Ist die Aufbewahrung beim Hoster unbekannt, bleibt der Eintrag (G):
// Sonst brächte ein Restore aus einer unbekannt alten VM-Sicherung gelöschte Konten zurück. Die Liste enthält nur
// Zufalls-IDs und Zeitpunkte.

const (
	deletedListName = "deleted_accounts.jsonl"
	deletedMargin   = 7 * 24 * time.Hour
)

type deletedEntry struct {
	ID string    `json:"id"`
	At time.Time `json:"at"`
}

func (s *Service) deletedListPath() (string, error) {
	dir, err := PrivateDir(s.app)
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, deletedListName), nil
}

// readDeletedList liest die Liste; unlesbare Zeilen bleiben unberührt erhalten (nichts still verwerfen).
func readDeletedList(path string) (list []deletedEntry, broken [][]byte, err error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	sc := bufio.NewScanner(bytes.NewReader(raw))
	for sc.Scan() {
		line := bytes.TrimSpace(sc.Bytes())
		if len(line) == 0 {
			continue
		}
		var d deletedEntry
		if json.Unmarshal(line, &d) != nil || !idPattern.MatchString(d.ID) || d.At.IsZero() {
			broken = append(broken, append([]byte(nil), line...))
			continue
		}
		list = append(list, d)
	}
	return list, broken, sc.Err()
}

// writeDeletedList schreibt atomar (temporäre Datei + Umbenennen), nur für den Server lesbar.
func writeDeletedList(path string, list []deletedEntry, broken [][]byte) error {
	var buf bytes.Buffer
	for _, line := range broken {
		buf.Write(line)
		buf.WriteByte('\n')
	}
	for _, d := range list {
		line, err := json.Marshal(deletedEntry{ID: d.ID, At: d.At.UTC()})
		if err != nil {
			return err
		}
		buf.Write(line)
		buf.WriteByte('\n')
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, buf.Bytes(), 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

// oldestBackup: Zeitpunkt der ältesten Sicherung, die noch einen gelöschten Eintrag enthalten kann; nil = keine
// bekannte Grenze (Aufbewahrung beim Hoster unbekannt oder eine Sicherung mit unbekanntem Stand im Speicher, G:
// lieber eine längere Liste als ein wiederkehrendes Konto). Nur `.zip` zählt, nur das spielt PocketBase zurück.
func (s *Service) oldestBackup(now time.Time) (*time.Time, error) {
	days := s.About().HostBackupDays
	if days == nil {
		return nil, nil
	}
	oldest := now.Add(-time.Duration(*days) * 24 * time.Hour)
	files, err := storedBackups(s.app)
	if err != nil {
		return nil, err
	}
	for _, f := range files {
		if !offsite.IsBackup(f.Name) {
			continue
		}
		t, ok := offsite.BackupTime(f.Name, f.Mod)
		if !ok {
			return nil, nil
		}
		if t.Before(oldest) {
			oldest = t
		}
	}
	// verschlüsselte Sicherungen außerhalb des VPS lassen sich ebenso zurückspielen
	remote, ok, err := offsite.Times(s.app)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, nil
	}
	for _, t := range remote {
		if t.Before(oldest) {
			oldest = t
		}
	}
	return &oldest, nil
}

// pruneDeleted behält nur Einträge, die eine vorhandene Sicherung noch brauchen könnte.
func pruneDeleted(list []deletedEntry, oldest *time.Time) []deletedEntry {
	if oldest == nil {
		return list
	}
	keep := list[:0:0]
	for _, d := range list {
		if !d.At.Add(deletedMargin).Before(*oldest) {
			keep = append(keep, d)
		}
	}
	return keep
}

// recordDeletion hängt ein gelöschtes Konto an die Liste und räumt dabei abgelaufene Einträge weg.
func (s *Service) recordDeletion(id string, at time.Time) error {
	s.listMu.Lock()
	defer s.listMu.Unlock()
	path, err := s.deletedListPath()
	if err != nil {
		return err
	}
	list, broken, err := readDeletedList(path)
	if err != nil {
		return err
	}
	if oldest, err := s.oldestBackup(at); err == nil {
		list = pruneDeleted(list, oldest)
	} else {
		s.app.Logger().Warn("account: Sicherungen nicht lesbar, Lösch-Liste ungekürzt", "error", err)
	}
	list = append(list, deletedEntry{ID: id, At: at})
	return writeDeletedList(path, list, broken)
}

// PurgeDeleted: Konten aus der Lösch-Liste, die wieder existieren (Restore einer älteren Sicherung), werden erneut
// gelöscht; abgelaufene Einträge fallen weg. Das Log nennt nur Anzahlen.
func (s *Service) PurgeDeleted() (int, error) {
	n, err := s.deleteAgain()
	if perr := s.pruneDeletedList(); err == nil {
		err = perr
	}
	return n, err
}

// deleteAgain löscht wieder aufgetauchte Konten der Lösch-Liste; ohne Abfrage außerhalb des Servers.
func (s *Service) deleteAgain() (int, error) {
	s.listMu.Lock()
	defer s.listMu.Unlock()
	path, err := s.deletedListPath()
	if err != nil {
		return 0, err
	}
	list, broken, err := readDeletedList(path)
	if err != nil || (len(list) == 0 && len(broken) == 0) {
		return 0, err
	}
	n := 0
	var firstErr error
	for _, d := range list {
		if _, err := s.app.FindRecordById("users", d.ID); err != nil {
			continue
		}
		if _, err := DeleteAccount(s.app, d.ID); err != nil {
			if firstErr == nil {
				firstErr = err
			}
			continue
		}
		n++
	}
	if n > 0 || len(broken) > 0 {
		s.app.Logger().Info("account: Lösch-Liste geprüft", "deleted_again", n, "entries", len(list), "unreadable", len(broken))
	}
	return n, firstErr
}

// pruneDeletedList entfernt abgelaufene Einträge. Die älteste Sicherung fragt auch den S3-Speicher ab; das geschieht
// vor der Sperre, damit ein langsamer Speicher weder den Start noch ein gleichzeitiges Löschen aufhält (N12).
func (s *Service) pruneDeletedList() error {
	oldest, err := s.oldestBackup(s.Now())
	if err != nil {
		s.app.Logger().Warn("account: Sicherungen nicht lesbar, Lösch-Liste ungekürzt", "error", err)
		return nil
	}
	if oldest == nil {
		return nil
	}
	s.listMu.Lock()
	defer s.listMu.Unlock()
	path, err := s.deletedListPath()
	if err != nil {
		return err
	}
	list, broken, err := readDeletedList(path)
	if err != nil {
		return err
	}
	pruned := pruneDeleted(list, oldest)
	if len(pruned) == len(list) {
		return nil
	}
	if err := writeDeletedList(path, pruned, broken); err != nil {
		return err
	}
	s.app.Logger().Info("account: Lösch-Liste gekürzt", "expired", len(list)-len(pruned), "entries", len(pruned))
	return nil
}

// registerPurge: nach den Migrationen, vor dem ersten Request (OnServe läuft nach dem Migrieren) die wieder
// aufgetauchten Konten löschen; das Kürzen der Liste läuft daneben.
func (s *Service) registerPurge(app core.App) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		if _, err := s.deleteAgain(); err != nil {
			app.Logger().Error("account: Lösch-Liste beim Start", "error", err)
		}
		go func() {
			if err := s.pruneDeletedList(); err != nil {
				app.Logger().Error("account: Lösch-Liste kürzen", "error", err)
			}
		}()
		return e.Next()
	})
}
