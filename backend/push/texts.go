package push

import (
	"fmt"
	"math"
	"strings"
	"time"
)

// Texte der Mitteilungen (Konzept „Benachrichtigungen“, 11. 12. 2026): locker, ein Emoji am Anfang des Titels, mehrere
// Varianten je Art. Die Variante folgt aus dem Datum (dayIndex), nie aus dem Zufall: Server und iPhone-App (plant
// 14 Tage im Voraus) wählen so denselben Text. Gleiche Tabellen in web/src/lib/notifyText.js; beide Seiten prüfen
// gegen testdata/messages.json. Platzhalter: {name} Routine bzw. „Kraft“/„Ausdauer“, {label} ausgefallener Tag,
// {when} Vorschlag, {kw} Kalenderwoche, {z} Zahlen der Woche.
type text struct{ Title, Body string }

var (
	kraftTexts = []text{
		{"🏋️ {name} steht an", "Die Hanteln warten schon. Tippen und los."},
		{"🏋️ Zeit für {name}", "Die Zeit gehört jetzt dir. Tippen, um zu starten."},
		{"🏋️ {name} ruft", "Alles vorbereitet, du musst nur anfangen. Tippen, um zu starten."},
		{"🏋️ {name} wartet", "Einmal anfangen, dein Plan führt dich durch."},
		{"🏋️ {name}? Läuft bei dir.", "Der Plan steht, du musst nur noch auftauchen."},
		{"🏋️ Bereit für {name}?", "Heute legst du wieder einen Stein auf dein Fundament. Tippen und los."},
	}
	ausdauerTexts = []text{
		{"🏃 {name} steht an", "Locker im Sprechtempo, Kopf frei kriegen. Tippen und los."},
		{"🏃 Herz-Zeit: {name}", "Gemütlich reicht völlig. Hauptsache, du bewegst dich."},
		{"🏃 Kopfhörer rein, {name} los", "Sprechtempo, kein Stress. Tippen, um zu starten."},
		{"🏃 Runde drehen? {name}", "Locker bleiben, im Sprechtempo. Tippen, um zu starten."},
	}
	bonusTexts = []text{
		{"✨ Bonus heute: {name}", "Kein Muss, aber ein Plus. Locker im Sprechtempo."},
		{"✨ Extra-Runde gefällig?", "{name} zählt heute als Bonus. Nur wenn du Lust hast."},
	}
	catchUpTexts = []text{
		{"🗓️ {name} nachholen?", "{label} hat nicht geklappt, kein Drama. Vorschlag: {when}. Tippen zum Verschieben."},
		{"🗓️ Plan B für {name}", "{label} ist geplatzt, {when} wäre frei. Tippen, um den Termin zu verschieben."},
		{"🗓️ Neuer Termin für {name}?", "Kein Problem. Wie wär’s {when}? Tippen zum Verschieben."},
	}
	weeklyEmptyTexts = []text{
		{"📊 Neue Woche, neuer Anlauf", "Diese Woche keine Einheit. Die nächste Woche beginnt am Montag neu."},
		{"📊 Frischer Start", "KW {kw} blieb ohne Einheit. Die nächste gehört wieder dir."},
	}
	// Wochenrückblick mit Einheiten, je Stand: alle gesetzten Ziele erreicht, eines von zweien, keines, neutral
	// (kein Ziel gesetzt bzw. bei Bestandskonten Schulter Ø ab 4: kein Lob, Prinzip 12).
	weeklyAll     = text{"📊 Volle Woche! KW {kw}", "Alles abgeliefert: {z}."}
	weeklySome    = text{"📊 Starke Woche, KW {kw}", "{z}. Da geht noch was."}
	weeklyNone    = text{"📊 Dran geblieben, KW {kw}", "{z}. Jede Einheit zählt."}
	weeklyNeutral = text{"📊 Deine Woche, KW {kw}", "{z}."}
	testText      = text{"👋 Valo meldet sich", "Läuft! So klingt es, wenn deine Einheit ruft."}
	// Erinnerung ans Wiegen (L-W04): ohne Zahl, ohne Ziel, ohne Namen eines Werts.
	weighText = text{"⚖️ Kurz auf die Waage?", "Eintragen dauert ein paar Sekunden."}
	// Wochenplanung neu (20. 12. 2026): ganz pausierte Woche ohne Einheit, Erinnerung „Woche planen“ ({tage} nur Tag
	// und Art, {termine} „3 Termine stehen“, Emoji 🗓️ wie „Ausgefallenes nachholen“), Satz am Wochenrückblick und „Pause endet morgen“
	// (W4: gehört zur Trainingserinnerung, deren Schalter und Emoji; {name} Routine, {time} Planzeit).
	weeklyPaused = text{"📊 Pause-Woche, KW {kw}", "Diese Woche war pausiert, deine Serie bleibt."}
	planTexts    = []text{
		{"🗓️ Deine Woche planen?", "{tage}. Passt das? Tippen zum Planen."},
		{"🗓️ Neue Woche, KW {kw}", "{termine} bereit. Kurz prüfen, dann läuft die Woche."},
		{"🗓️ Dein Plan für KW {kw}", "{tage}. Tippen, um die Woche festzulegen."},
	}
	weekAhead        = " Nächste Woche: {tage}."
	planAppend       = " Tippen, um KW {kw} zu planen."
	pauseEndKraft    = text{"🏋️ Morgen geht’s weiter", "{name} um {time}. Die Pause ist vorbei, dein Plan läuft wieder."}
	pauseEndAusdauer = text{"🏃 Morgen geht’s weiter", "{name} um {time}. Die Pause ist vorbei, dein Plan läuft wieder."}
)

// WeeklyCalmShoulder: ab diesem Schulter-Durchschnitt lobt der Wochenrückblick nicht (Prinzip 12). Nur für Konten, deren
// Rückblick den Schulterwert ohnehin nennt: Bei Konten ab LegacyBefore hängt kein Wort der Mitteilung an einer
// Gesundheitsangabe (Datenschutzseite, Freunde-Paket 5.5).
const WeeklyCalmShoulder = 4

// dayIndex zählt die Kalendertage des lokalen Datums; gleiche Rechnung wie dayIndex in notifyText.js.
func dayIndex(t time.Time) int {
	y, m, d := t.Date()
	return int(time.Date(y, m, d, 0, 0, 0, 0, time.UTC).Unix() / 86400)
}

func pick(list []text, i int) text {
	n := len(list)
	return list[((i%n)+n)%n]
}

func (t text) message(url string, pairs ...string) Message {
	r := strings.NewReplacer(pairs...)
	return Message{Title: r.Replace(t.Title), Body: r.Replace(t.Body), URL: url}
}

// ReminderMessage ist der Text der Trainingserinnerung für den Tag `day`; Routinenname als Anzeigename (M-13),
// ohne Namen „Kraft“ bzw. „Ausdauer“.
// Die Bonus-Fassung nur an einem Ausdauertag, der nicht zum Soll zählt (Korrektur A30).
func ReminderMessage(kind, name string, optional bool, day time.Time) Message {
	list, fallback := kraftTexts, "Kraft"
	if kind == "ausdauer" {
		list, fallback = ausdauerTexts, "Ausdauer"
		if optional {
			list = bonusTexts
		}
	}
	name = RoutineLabel(name, RoutineLabelOpts{})
	if name == "" {
		name = fallback
	}
	return pick(list, dayIndex(day)).message("/", "{name}", name)
}

// WeighMessage ist der Text der Erinnerung ans Wiegen; der Tipp öffnet Körper mit dem Gewichtsfeld.
func WeighMessage() Message {
	return weighText.message("/koerper?wiegen")
}

// WithPlanTime stellt der Erinnerung mit Vorlauf die Uhrzeit voran (L-N04), damit klar ist, dass es noch nicht so
// weit ist: „Heute um 16:00. Die Hanteln warten schon. …“ (wie withPlanTime in notifyText.js).
func WithPlanTime(m Message, hm string) Message {
	// die Aufforderung zum Starten käme zu früh (wie START_CALLS in notifyText.js)
	for _, c := range []string{" Tippen und los.", " Tippen, um zu starten."} {
		m.Body = strings.TrimSuffix(m.Body, c)
	}
	m.Body = "Heute um " + hm + ". " + m.Body
	return m
}

// CatchUpMessage ist der Text der Mitteilung „Ausgefallenes nachholen“ am Morgen `day`.
func CatchUpMessage(c CatchUp, day time.Time) Message {
	return pick(catchUpTexts, dayIndex(day)).message("/?umplanen", "{name}", RoutineLabel(c.Name, RoutineLabelOpts{}), "{label}", c.Label, "{when}", c.When)
}

// WeeklyMessage ist der Text des Wochenrückblicks: die Zahlen der Woche mit einem Satz je nach Stand.
func WeeklyMessage(w Week) Message {
	kw := fmt.Sprint(w.Number)
	if w.Sessions == 0 && w.Paused {
		return weeklyPaused.message("/auswertung", "{kw}", kw)
	}
	if w.Sessions == 0 {
		return pick(weeklyEmptyTexts, w.Number).message("/auswertung", "{kw}", kw)
	}
	kraft := fmt.Sprintf("Kraft %d/%d", w.Kraft, w.KraftSoll)
	if w.KraftSoll == 0 {
		kraft = fmt.Sprintf("Kraft %d", w.Kraft)
	}
	aus := fmt.Sprintf("Ausdauer %s/%d\u00a0min", fmtNum(w.Zone2, 0), w.Soll)
	if w.Soll == 0 {
		aus = fmt.Sprintf("Ausdauer %s\u00a0min", fmtNum(w.Zone2, 0))
	}
	z := kraft + " · " + aus
	if !w.NoShoulder {
		z += " · Schulter Ø " + fmtNum(w.Shoulder, 1)
	}
	goals, reached := 0, 0
	if w.KraftSoll > 0 {
		goals++
		if w.Kraft >= w.KraftSoll {
			reached++
		}
	}
	if w.Soll > 0 {
		goals++
		if math.Round(w.Zone2) >= float64(w.Soll) {
			reached++
		}
	}
	t := weeklyNone
	switch {
	case goals == 0 || (!w.NoShoulder && w.Shoulder >= WeeklyCalmShoulder):
		t = weeklyNeutral
	case reached == goals:
		t = weeklyAll
	case reached > 0:
		t = weeklySome
	}
	return t.message("/auswertung", "{kw}", kw, "{z}", z)
}
