package offsite

import (
	"path"
	"regexp"
	"strings"
	"time"
)

// Suffix der verschlüsselten Sicherungen im S3-Speicher (age-Format, entschlüsselbar auch mit dem `age`-Werkzeug).
const Suffix = ".age"

// backupName: Name einer PocketBase-Sicherung (`pb_backup_<app>_<YYYYMMDDHHMMSS>.zip`, automatisch mit `@auto_`
// davor; generateBackupName in PocketBase, Zeit in UTC), im S3-Speicher mit `.age` dahinter.
var backupName = regexp.MustCompile(`^(?:@auto_)?pb_backup_.*_(\d{14})\.zip$`)

// IsBackup: `.zip` bzw. `.zip.age`, nur das lässt sich zurückspielen.
func IsBackup(name string) bool {
	n := strings.ToLower(strings.TrimSuffix(path.Base(name), Suffix))
	return strings.HasSuffix(n, ".zip")
}

// BackupTime: Stand der Daten einer Sicherung. Die Datei-Zeit taugt dafür allein nicht: Beim Hochladen im
// Dashboard bzw. beim Hineinkopieren ist sie der Zeitpunkt des Hochladens, nicht der des Stands. Maßgeblich ist
// die Zeit im Namen (bzw. die frühere von beiden); bei einem anderen Namen ist der Stand unbekannt (ok = false).
func BackupTime(name string, mod time.Time) (time.Time, bool) {
	m := backupName.FindStringSubmatch(strings.TrimSuffix(path.Base(name), Suffix))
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
