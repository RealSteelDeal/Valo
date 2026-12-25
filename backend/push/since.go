package push

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// MaxMissed: so viele verpasste Minuten holt der Zeitplan nach einem Neustart höchstens nach (G): kurz genug,
// dass eine nachgeholte Erinnerung noch zur Uhrzeit passt, lang genug für einen Neustart beim Ausrollen.
const MaxMissed = 9 * time.Minute

// lastRunFile hält die Minute des letzten Zeitplan-Laufs (nur ein Zeitstempel, keine Kontodaten). Steht sie in
// einer zurückgespielten Sicherung, begrenzt MaxMissed das Nachholen.
const lastRunFile = "push_last_run"

// RunScheduledSince ruft RunScheduled für jede Minute seit dem letzten Lauf auf (Prüfung Server 23. 12. 2026, N7):
// Erinnerungen hängen an der exakten Minute; fiel sie in einen Neustart (Ausrollen), entfiel sie. Doppelte
// verhindert die Kennung `ref` je Erinnerung. Ohne lesbaren Stand läuft nur die aktuelle Minute.
func (s *Service) RunScheduledSince(now time.Time) error {
	now = now.Truncate(time.Minute)
	from := now
	if last, ok := s.lastRun(); ok && last.Before(now) {
		from = last.Add(time.Minute)
		if now.Sub(from) > MaxMissed {
			from = now.Add(-MaxMissed)
		}
	}
	var errs []error
	for t := from; !t.After(now); t = t.Add(time.Minute) {
		errs = append(errs, s.RunScheduled(t))
	}
	errs = append(errs, s.saveLastRun(now))
	return errors.Join(errs...)
}

func (s *Service) lastRunPath() string { return filepath.Join(s.app.DataDir(), lastRunFile) }

func (s *Service) lastRun() (time.Time, bool) {
	b, err := os.ReadFile(s.lastRunPath())
	if err != nil {
		return time.Time{}, false
	}
	t, err := time.Parse(time.RFC3339, strings.TrimSpace(string(b)))
	return t, err == nil
}

func (s *Service) saveLastRun(t time.Time) error {
	return os.WriteFile(s.lastRunPath(), []byte(t.UTC().Format(time.RFC3339)+"\n"), 0o600)
}
