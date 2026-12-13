package account

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Lösch-Liste (3.9, 7.4): Nach dem Löschen steht { id, at } (keine E-Mail) in pb_data/tl_private/deleted_accounts.jsonl.
// Der Ordner ist von PocketBase-Sicherungen ausgenommen und bleibt beim Zurückspielen stehen (RegisterHooks).
// Beim Start löscht der Server Konten aus der Liste, die wieder existieren (nach einem Restore), mit derselben
// Routine. Eine Log-Zeile taugt dafür nicht: _logs hält nur 5 Tage und steckt selbst in jeder Sicherung.
//
// Ein Eintrag fällt weg, sobald jede Sicherung, die ihn noch brauchen könnte, mindestens 7 Tage jünger ist als das
// Löschen (G): die älteste PocketBase-Sicherung (Stand laut Dateiname im Backup-Speicher, backupTime) und die älteste mögliche Sicherung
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

// backupName: Name einer PocketBase-Sicherung (`pb_backup_<app>_<YYYYMMDDHHMMSS>.zip`, automatisch mit `@auto_`
// davor; generateBackupName in PocketBase, Zeit in UTC). Ein heruntergeladener und wieder hochgeladener Stand
// behält den Namen.
var backupName = regexp.MustCompile(`^(?:@auto_)?pb_backup_.*_(\d{14})\.zip$`)

// backupTime: Stand der Daten einer Sicherung. Die Datei-Zeit taugt dafür allein nicht: Beim Hochladen im
// Dashboard bzw. beim Hineinkopieren ist sie der Zeitpunkt des Hochladens, nicht der des Stands. Maßgeblich ist
// die Zeit im Namen (bzw. die frühere von beiden); bei einem anderen Namen ist der Stand unbekannt (ok = false).
func backupTime(name string, mod time.Time) (time.Time, bool) {
	m := backupName.FindStringSubmatch(name)
	if m == nil {
		return time.Time{}, false
	}
	t, err := time.Parse("20060102150405", m[1])
	if err != nil {
		return time.Time{}, false
	}
	if !mod.IsZero() && mod.Before(t) {
		t = mod
	}
	return t, true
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
	// vor dem Umschalten auf S3 lokal abgelegte Sicherungen zählen mit, bis refreshBackups sie entfernt
	local, err := orphanBackups(s.app)
	if err != nil {
		return nil, err
	}
	for _, f := range append(files, local...) {
		if !strings.HasSuffix(strings.ToLower(f.Name), ".zip") {
			continue
		}
		t, ok := backupTime(path.Base(f.Name), f.Mod)
		if !ok {
			return nil, nil
		}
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

// PurgeDeleted läuft beim Start: Konten aus der Lösch-Liste, die wieder existieren (Restore einer älteren
// Sicherung), werden erneut gelöscht; abgelaufene Einträge fallen weg. Das Log nennt nur Anzahlen.
func (s *Service) PurgeDeleted() (int, error) {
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
	oldest, err := s.oldestBackup(s.Now())
	if err != nil {
		oldest = nil
		s.app.Logger().Warn("account: Sicherungen nicht lesbar, Lösch-Liste ungekürzt", "error", err)
	}
	pruned := pruneDeleted(list, oldest)
	if len(pruned) != len(list) {
		if err := writeDeletedList(path, pruned, broken); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	if n > 0 || len(pruned) != len(list) || len(broken) > 0 {
		s.app.Logger().Info("account: Lösch-Liste geprüft", "deleted_again", n, "expired", len(list)-len(pruned),
			"entries", len(pruned), "unreadable", len(broken))
	}
	return n, firstErr
}

// registerPurge: nach den Migrationen, vor dem ersten Request (OnServe läuft nach dem Migrieren).
func (s *Service) registerPurge(app core.App) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		if _, err := s.PurgeDeleted(); err != nil {
			app.Logger().Error("account: Lösch-Liste beim Start", "error", err)
		}
		return e.Next()
	})
}
