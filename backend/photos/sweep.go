package photos

import (
	"database/sql"
	"errors"
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

var errSweep = errors.New("Dateien ließen sich nicht löschen")

// SweepOrphans löscht Dateiordner von Fortschrittsfotos, zu denen es keinen Datensatz mehr gibt, und liefert ihre
// Anzahl. PocketBase löscht die Dateien eines gelöschten Datensatzes erst nach dem Commit im Hintergrund; endet der
// Server genau dann (z. B. Neustart beim Ausrollen), blieben Fotos eines gelöschten Kontos im Speicher liegen
// (koerper-p4.md 3.4.2 „Konto löschen“). Läuft beim Start vor dem ersten Request (G).
func SweepOrphans(app core.App) (int, error) { return SweepOrphansOf(app, Collection) }

// SweepOrphansOf räumt genauso die Dateiordner einer anderen Collection mit Dateien auf (Bilder aus „Melden“,
// Prüfung Server 23. 12. 2026, N12).
func SweepOrphansOf(app core.App, collection string) (int, error) {
	col, err := app.FindCollectionByNameOrId(collection)
	if err != nil {
		return 0, err
	}
	fsys, err := app.NewFilesystem()
	if err != nil {
		return 0, err
	}
	defer fsys.Close()
	prefix := col.Id + "/"
	objs, err := fsys.List(prefix)
	if err != nil {
		return 0, err
	}
	ids := map[string]bool{}
	for _, o := range objs {
		if id, _, ok := strings.Cut(strings.TrimPrefix(o.Key, prefix), "/"); ok && id != "" {
			ids[id] = true
		}
	}
	n := 0
	for id := range ids {
		_, err := app.FindRecordById(col, id)
		if err == nil {
			continue
		}
		if !errors.Is(err, sql.ErrNoRows) {
			return n, err
		}
		if errs := fsys.DeletePrefix(prefix + id + "/"); len(errs) > 0 {
			return n, errSweep // ohne Pfad im Log
		}
		n++
	}
	return n, nil
}
