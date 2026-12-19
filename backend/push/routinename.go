package push

import "strings"

// Anzeigename einer Routine (Muster M-13, wie routineLabel in web/src/lib/routineName.js): Die Vorlagen-Endung
// „· Krafttag“/„· Ausdauertag“ heißt „· Kraft“/„· Ausdauer“. Gespeichert wird nichts; dieselben Fälle prüfen
// routinename_test.go und muster.test.js über testdata/routine_labels.json.

var templateShort = map[string]string{"Krafttag": "Kraft", "Ausdauertag": "Ausdauer"}

const routineSep = " · "

// RoutineLabelOpts entspricht den Optionen von routineLabel: Kind false lässt die Art weg (sie steht schon im
// Satz), Day streicht einen Namensteil, der genau dieser Wochentag ist.
type RoutineLabelOpts struct {
	NoKind bool
	Day    string
}

// RoutineLabel: „Ganzkörper · Krafttag“ → „Ganzkörper · Kraft“, „Krafttag“ → „Kraft“, sonst unverändert (getrimmt).
func RoutineLabel(name string, o RoutineLabelOpts) string {
	s := strings.TrimSpace(name)
	i := strings.LastIndex(s, routineSep)
	tail := s
	if i >= 0 {
		tail = strings.TrimSpace(s[i+len(routineSep):])
	}
	out := s
	if short, ok := templateShort[tail]; ok {
		switch {
		case i < 0:
			out = short
		case !o.NoKind:
			out = s[:i] + routineSep + short
		default:
			out = s[:i]
		}
	} else if o.NoKind && i >= 0 && (tail == "Kraft" || tail == "Ausdauer") {
		out = s[:i]
	}
	if o.Day == "" {
		return out
	}
	parts := strings.Split(out, routineSep)
	kept := parts[:0]
	for _, p := range parts {
		if strings.TrimSpace(p) != o.Day {
			kept = append(kept, p)
		}
	}
	return strings.Join(kept, routineSep)
}
