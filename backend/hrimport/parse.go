package hrimport

import (
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Wie die Kurzbefehle-App Datum und Wert in Text verwandelt, ist am Gerät noch nicht geprüft (Glied 3 der
// Spezifikation). Deshalb liest der Server großzügig: ISO 8601 mit und ohne Zeitzone, Unix-Sekunden bzw.
// -Millisekunden, deutsche und englische Datumsformate der Kurzbefehle-App („4. Dez. 2026 um 16:00:03“,
// „04.12.26, 16:00“, „Dec 4, 2026 at 4:00:03 PM“, „12/4/26, 4:00 PM“), Werte als Zahl oder Text
// („72“, „72 count/min“, „72 Schläge/min“, „72,5 BPM“). Ohne Zeitzone gilt die Zone des Kontos.

// Sample ist eine Messung: Zeitpunkt und Schläge pro Minute.
type Sample struct {
	T   time.Time
	BPM float64
}

var (
	numPrefix = regexp.MustCompile(`^[+]?(\d+(?:[.,]\d+)?)`)
	digitsRe  = regexp.MustCompile(`^\d{9,13}(?:[.,]\d+)?$`)
	timeRe    = `(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(?:\s*(am|pm|a\.m\.|p\.m\.|vorm\.?|nachm\.?))?`
	zoneRe    = `(?:\s*(z|utc|gmt|mez|mesz|cet|cest|(?:utc|gmt)?\s*[+-]\d{1,2}(?::?\d{2})?))?`
	tailRe    = `(?:\s+[a-zäöü/_]+)*\s*$`
	deNumRe   = regexp.MustCompile(`^(\d{1,2})\.(\d{1,2})\.(\d{2,4})\s+` + timeRe + zoneRe + tailRe)
	deNameRe  = regexp.MustCompile(`^(\d{1,2})\.?\s+([a-zäöü]+)\.?\s+(\d{4})\s+` + timeRe + zoneRe + tailRe)
	enNameRe  = regexp.MustCompile(`^([a-z]+)\.?\s+(\d{1,2})\s+(\d{4})\s+` + timeRe + zoneRe + tailRe)
	usNumRe   = regexp.MustCompile(`^(\d{1,2})/(\d{1,2})/(\d{2,4})\s+` + timeRe + zoneRe + tailRe)
	offsetRe  = regexp.MustCompile(`^[+-]?\d{1,2}(?::?\d{2})?$`)
	isoRe     = regexp.MustCompile(`^(\d{4})-(\d{2})-(\d{2})[t ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?` + zoneRe + `$`)
)

var months = map[string]time.Month{
	"jan": 1, "jän": 1, "feb": 2, "mär": 3, "mrz": 3, "mar": 3, "apr": 4, "mai": 5, "may": 5, "jun": 6,
	"jul": 7, "aug": 8, "sep": 9, "okt": 10, "oct": 10, "nov": 11, "dez": 12, "dec": 12,
}

func monthOf(s string) (time.Month, bool) {
	s = strings.ReplaceAll(s, "ae", "ä")
	r := []rune(s)
	if len(r) < 3 {
		return 0, false
	}
	m, ok := months[string(r[:3])]
	return m, ok
}

// ParseBPM liest den ersten Zahlenwert („72“, „72,5 count/min“, „72 BPM“). ok = false ohne Zahl.
func ParseBPM(s string) (float64, bool) {
	s = strings.TrimSpace(normSpace(s))
	m := numPrefix.FindStringSubmatch(s)
	if m == nil {
		return 0, false
	}
	v, err := strconv.ParseFloat(strings.Replace(m[1], ",", ".", 1), 64)
	if err != nil || math.IsNaN(v) {
		return 0, false
	}
	// HealthKit kennt auch Schläge je Sekunde; der Kurzbefehl nennt die Einheit dann im Text.
	unit := strings.ToLower(strings.ReplaceAll(s[len(m[0]):], " ", ""))
	if strings.HasPrefix(unit, "count/s") || strings.HasPrefix(unit, "/s") || strings.HasPrefix(unit, "hz") {
		v *= 60
	}
	return v, true
}

func normSpace(s string) string {
	return strings.Map(func(r rune) rune {
		switch r {
		case ' ', ' ', ' ', ' ', '\t':
			return ' '
		case '‎', '‏':
			return -1
		}
		return r
	}, s)
}

func atoi(s string) int {
	n, _ := strconv.Atoi(s)
	return n
}

func nanos(frac string) int {
	if frac == "" {
		return 0
	}
	for len(frac) < 9 {
		frac += "0"
	}
	return atoi(frac[:9])
}

// zoneOf: Zeitzone aus dem Text, sonst loc.
func zoneOf(z string, loc *time.Location) *time.Location {
	z = strings.ReplaceAll(strings.TrimSpace(z), " ", "")
	switch z {
	case "":
		return loc
	case "z", "utc", "gmt":
		return time.UTC
	case "mez", "cet":
		return time.FixedZone("MEZ", 3600)
	case "mesz", "cest":
		return time.FixedZone("MESZ", 7200)
	}
	z = strings.TrimPrefix(strings.TrimPrefix(z, "utc"), "gmt")
	if !offsetRe.MatchString(z) {
		return loc
	}
	sign := 1
	if strings.HasPrefix(z, "-") {
		sign = -1
	}
	z = strings.TrimLeft(z, "+-")
	h, m := 0, 0
	switch {
	case strings.Contains(z, ":"):
		p := strings.SplitN(z, ":", 2)
		h, m = atoi(p[0]), atoi(p[1])
	case len(z) == 4:
		h, m = atoi(z[:2]), atoi(z[2:])
	default:
		h = atoi(z)
	}
	if h > 14 || m > 59 {
		return loc
	}
	return time.FixedZone("", sign*(h*3600+m*60))
}

func clock(h, min, sec, frac, ampm string) (int, int, int, int, bool) {
	hh, mm, ss := atoi(h), atoi(min), atoi(sec)
	switch strings.TrimSuffix(strings.ReplaceAll(ampm, ".", ""), "m") {
	case "p", "nach":
		if hh < 12 {
			hh += 12
		}
	case "a", "vor":
		if hh == 12 {
			hh = 0
		}
	}
	if hh > 23 || mm > 59 || ss > 60 {
		return 0, 0, 0, 0, false
	}
	return hh, mm, ss, nanos(frac), true
}

func year(s string) int {
	y := atoi(s)
	if len(s) == 2 {
		y += 2000
	}
	return y
}

func build(y int, mon time.Month, d int, m []string, loc *time.Location) (time.Time, bool) {
	// m: Stunde, Minute, Sekunde, Bruchteil, am/pm, Zone
	hh, mm, ss, ns, ok := clock(m[0], m[1], m[2], m[3], m[4])
	if !ok || mon < 1 || mon > 12 || d < 1 || d > 31 {
		return time.Time{}, false
	}
	t := time.Date(y, mon, d, hh, mm, ss, ns, zoneOf(m[5], loc))
	if t.Day() != d { // 31. 2. usw.
		return time.Time{}, false
	}
	return t, true
}

// ParseTime liest einen Zeitpunkt; ohne Zeitzone im Text gilt loc.
func ParseTime(s string, loc *time.Location) (time.Time, bool) {
	s = strings.ToLower(strings.TrimSpace(normSpace(s)))
	s = strings.Trim(s, `"'`)
	if s == "" {
		return time.Time{}, false
	}
	if digitsRe.MatchString(s) {
		f, err := strconv.ParseFloat(strings.Replace(s, ",", ".", 1), 64)
		if err != nil {
			return time.Time{}, false
		}
		if f >= 1e12 { // Millisekunden
			f /= 1000
		}
		sec := math.Floor(f)
		return time.Unix(int64(sec), int64((f-sec)*1e9)), true
	}
	if t, err := time.Parse(time.RFC3339Nano, strings.ToUpper(s)); err == nil {
		return t, true
	}
	if m := isoRe.FindStringSubmatch(s); m != nil {
		return build(atoi(m[1]), time.Month(atoi(m[2])), atoi(m[3]), []string{m[4], m[5], m[6], m[7], "", m[8]}, loc)
	}
	// Kurzbefehle schreiben „um“ bzw. „at“ zwischen Datum und Uhrzeit, oft auch ein Komma.
	s = strings.NewReplacer(",", " ", " um ", " ", " at ", " ").Replace(s)
	s = strings.Join(strings.Fields(s), " ")
	if m := deNumRe.FindStringSubmatch(s); m != nil {
		return build(year(m[3]), time.Month(atoi(m[2])), atoi(m[1]), m[4:10], loc)
	}
	if m := deNameRe.FindStringSubmatch(s); m != nil {
		if mon, ok := monthOf(m[2]); ok {
			return build(atoi(m[3]), mon, atoi(m[1]), m[4:10], loc)
		}
	}
	if m := enNameRe.FindStringSubmatch(s); m != nil {
		if mon, ok := monthOf(m[1]); ok {
			return build(atoi(m[3]), mon, atoi(m[2]), m[4:10], loc)
		}
	}
	if m := usNumRe.FindStringSubmatch(s); m != nil {
		return build(year(m[3]), time.Month(atoi(m[1])), atoi(m[2]), m[4:10], loc)
	}
	return time.Time{}, false
}

// splitFields trennt eine Zeile an „;“, Tabulator oder „|“.
func splitFields(line string) []string {
	parts := strings.FieldsFunc(line, func(r rune) bool { return r == ';' || r == '\t' || r == '|' })
	out := parts[:0]
	for _, p := range parts {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// ParseLine liest „Zeit;Wert“ oder „Start;Ende;Wert“ (Serien-Messung: der Wert gilt in der Mitte, (G)).
// Auch „Wert;Zeit“ wird erkannt. ok = false bei unlesbarer Zeile.
func ParseLine(line string, loc *time.Location) (Sample, bool) {
	f := splitFields(line)
	switch len(f) {
	case 2:
		if t, ok := ParseTime(f[0], loc); ok {
			if v, ok := ParseBPM(f[1]); ok {
				return Sample{t, v}, true
			}
		}
		if t, ok := ParseTime(f[1], loc); ok {
			if v, ok := ParseBPM(f[0]); ok {
				return Sample{t, v}, true
			}
		}
	case 3:
		a, ok1 := ParseTime(f[0], loc)
		b, ok2 := ParseTime(f[1], loc)
		v, ok3 := ParseBPM(f[2])
		if ok1 && ok2 && ok3 {
			if b.Before(a) {
				a, b = b, a
			}
			return Sample{a.Add(b.Sub(a) / 2), v}, true
		}
	}
	return Sample{}, false
}

// ParseItem liest einen Listeneintrag, falls der Kurzbefehl eine Liste statt Text schickt:
// Text wie eine Zeile oder ein Wörterbuch mit Zeit (t, time, date, start, startDate, Startdatum) und
// Wert (bpm, value, Wert), optional Ende (end, endDate, Enddatum).
func ParseItem(v any, loc *time.Location) (Sample, bool) {
	switch x := v.(type) {
	case string:
		return ParseLine(x, loc)
	case map[string]any:
		get := func(keys ...string) (string, bool) {
			for k, val := range x {
				for _, want := range keys {
					if strings.EqualFold(k, want) {
						switch y := val.(type) {
						case string:
							return y, true
						case float64:
							return strconv.FormatFloat(y, 'f', -1, 64), true
						}
					}
				}
			}
			return "", false
		}
		ts, ok1 := get("t", "time", "date", "start", "startDate", "start_date", "Startdatum", "Datum")
		vs, ok2 := get("bpm", "value", "wert", "hr", "heartRate")
		if !ok1 || !ok2 {
			return Sample{}, false
		}
		if te, ok := get("end", "endDate", "end_date", "Enddatum"); ok {
			return ParseLine(ts+";"+te+";"+vs, loc)
		}
		return ParseLine(ts+";"+vs, loc)
	}
	return Sample{}, false
}

// Lines teilt den Text an Zeilenumbrüchen (\n, \r\n, \r, U+2028).
func Lines(s string) []string {
	s = strings.NewReplacer("\r\n", "\n", "\r", "\n", " ", "\n", " ", "\n").Replace(s)
	out := []string{}
	for _, l := range strings.Split(s, "\n") {
		if strings.TrimSpace(l) != "" {
			out = append(out, l)
		}
	}
	return out
}
