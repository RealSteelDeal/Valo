package account

import (
	"bufio"
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Datenexport „alles von mir“ (docs/konzepte/freunde.md 3.8, D17; Art. 20 DSGVO): GET /api/account/export liefert
// alle Datensätze des angemeldeten Kontos als JSON-Strom. Gelesen wird mit Server-Rechten, aber nur, was dem
// Konto gehört (`user` bzw. über `session.user`, Einladungen über `created_by`).
//
// Feldliste fest im Code (Allowlist): Ein neues Feld kommt nicht still in den Export und fehlt nicht still –
// `TestExportAllowlistMatchesSchema` schlägt fehl, bis es hier eingeordnet ist (exportFields oder exportOmitted).
// Ausgelassen werden nur Zugangsdaten (nicht „bereitgestellt“, G), der implizite Besitzer und Verweise auf andere
// Konten.

const (
	ExportFormat  = "trainingslog-export"
	ExportVersion = 1
	exportLimit   = 3  // Exporte je Konto und Stunde (G, Konzept 5.3)
	countLimit    = 30 // Zählabfragen je Konto und Stunde (G)
	exportPage    = 200
)

// exportFields: je Collection die Felder im Export (Reihenfolge = Ausgabe). Bei Ende-zu-Ende-Verschlüsselung
// (backend/vault) stehen `crypt` und `enc_*` unverändert drin (freunde.md 3.8); der Server kann sie nicht lesen,
// entschlüsselt wird im Client. `crypt` enthält nur den eingepackten Schlüssel, nie die Passphrase.
var exportFields = map[string][]string{
	"users": {"id", "email", "name", "emailVisibility", "verified", "created", "updated",
		"notify", "goal_log", "phase_log", "plates", "load_steps", "lift_goals", "profile", "body_log", "body_more", "coach", "tips", "ex_notes", "break_notes", "progress", "onboarding", "remind_lead", "weigh_remind", "plan_remind",
		"e2e_on", "crypt", "enc_coach", "enc_profile", "enc_body_log", "enc_body_more", "enc_ex_notes", "enc_tips", "enc_break_notes"},
	"sessions": {"id", "template", "title", "kind", "phase", "started", "ended", "duration_min", "volume_kg",
		"shoulder", "shoulder_none", "rpe", "sets_planned", "note", "prep_done", "client_id", "hr_avg", "hr_max", "hr_series",
		"hr_source", "plan_trace", "created", "updated"},
	"set_logs": {"id", "exercise", "set_no", "kg", "reps", "seconds", "rpe", "type", "failure", "unsure", "created", "updated"},
	"cardio_logs": {"id", "phase", "role", "device", "minutes", "speed_kmh", "incline_pct", "watts", "distance_km",
		"level", "rpm", "spm", "steps", "kcal", "elev_m", "floors", "avg_hr", "created", "updated"},
	"templates": {"id", "key", "name", "kind", "sort", "format", "archived", "blocks", "phases", "legacy",
		"created", "updated"},
	"exercises": {"id", "key", "name", "kind", "hint", "muscles", "primary", "pattern", "stress", "tracking", "gear",
		"archived", "help", "alternatives", "load_ref", "created", "updated"},
	"activities":         {"id", "client_id", "started", "duration_min", "type", "intensity", "km", "avg_hr", "note", "created", "updated"},
	"body_photos":        {"id", "date", "pose", "width", "height", "created", "updated"},
	"hr_imports":         {"id", "from", "to", "n", "source", "samples", "created", "updated"},
	"push_subscriptions": {"id", "origin", "ua", "failures", "created", "updated"},
	"push_jobs": {"id", "kind", "ref", "fire_at", "title", "body", "url", "sent", "cancelled", "error",
		"created", "updated"},
	"hr_keys":       {"key_id", "last_used", "created", "updated"},
	"invites":       {"id", "kind", "expires", "used_at", "revoked", "created", "updated"},
	"inviters":      {"quota", "can_reset", "created", "updated"},
	"consent_log":   {"id", "kind", "given", "text", "policy", "source", "at", "created"},
	"reports":       {"id", "kind", "text", "context", "created"},
	"passkeys":      {"id", "name", "last_used", "created", "updated"},
	"live_sessions": {"id", "sid", "rev", "state", "ended", "stale", "device", "last_end", "created", "updated"},
}

// exportOmitted: bewusst nicht im Export, mit Grund.
var exportOmitted = map[string]map[string]string{
	"users":       {"password": "Zugangsdaten", "tokenKey": "Zugangsdaten"},
	"sessions":    {"user": "Besitzer"},
	"set_logs":    {"session": "steht unter der Einheit"},
	"cardio_logs": {"session": "steht unter der Einheit"},
	"templates":   {"user": "Besitzer"},
	"exercises":   {"user": "Besitzer"},
	"activities":  {"user": "Besitzer"},
	"body_photos": {"user": "Besitzer", "file": "Bilddatei (sichern über „Alle Fotos sichern“, koerper-p4.md F9)",
		"thumb": "Vorschaubild", "enc": "Schlüssel des Fotos (ohne Datei nutzlos); im Export nur `encrypted`",
		"client_id": "interne Kennung des Uploads"},
	"hr_imports":         {"user": "Besitzer"},
	"push_subscriptions": {"user": "Besitzer", "endpoint": "Zugangsdaten (nur der Host)", "p256dh": "Zugangsdaten", "auth": "Zugangsdaten"},
	"push_jobs":          {"user": "Besitzer"},
	"hr_keys":            {"id": "interne ID", "user": "Besitzer", "hash": "Zugangsdaten"},
	"invites":            {"created_by": "Besitzer", "code_hash": "Zugangsdaten", "target": "anderes Konto", "used_by": "anderes Konto"},
	"inviters":           {"id": "interne ID", "user": "Besitzer"},
	"consent_log":        {"user": "Besitzer"},
	"reports":            {"user": "Besitzer", "image": "Bilddatei einer Meldung; im Export nur `has_image`"},
	"passkeys":           {"user": "Besitzer", "cred_id": "Zugangsdaten", "data": "Zugangsdaten (öffentlicher Schlüssel)"},
	"live_sessions":      {"user": "Besitzer", "wid": "interne Kennung des letzten Abgleichs"},
}

// exportSkipped: Collections ohne Bezug zu einem Konto (System-Collections von PocketBase prüft der Test nicht).
var exportSkipped = map[string]string{
	"push_keys":  "VAPID-Schlüssel des Servers",
	"tl_offsite": "Ziel und Passphrase der Sicherung außerhalb des Servers",
}

func recordMap(r *core.Record, fields []string) map[string]any {
	m := make(map[string]any, len(fields))
	for _, f := range fields {
		m[f] = r.Get(f)
	}
	return m
}

type exportWriter struct {
	w     *bufio.Writer
	e     *core.RequestEvent
	err   error
	first bool
}

func (x *exportWriter) raw(s string) {
	if x.err == nil {
		_, x.err = x.w.WriteString(s)
	}
}

func (x *exportWriter) value(v any) {
	if x.err != nil {
		return
	}
	b, err := json.Marshal(v)
	if err != nil {
		x.err = err
		return
	}
	_, x.err = x.w.Write(b)
}

// key schreibt `"name":` mit Komma davor ab dem zweiten Schlüssel des Wurzelobjekts.
func (x *exportWriter) key(name string) {
	if !x.first {
		x.raw(",")
	}
	x.first = false
	x.value(name)
	x.raw(":")
}

func (x *exportWriter) flush() {
	if x.err == nil {
		x.err = x.w.Flush()
	}
	if x.err == nil {
		x.e.Flush()
	}
}

func (s *Service) ownRecords(collection, field, uid, sort string) ([]map[string]any, error) {
	list, err := s.app.FindRecordsByFilter(collection, field+" = {:u}", sort, 0, 0, dbx.Params{"u": uid})
	if err != nil {
		return nil, err
	}
	out := make([]map[string]any, 0, len(list))
	for _, r := range list {
		m := recordMap(r, exportFields[collection])
		switch collection {
		case "push_subscriptions":
			m["endpoint_host"] = endpointHost(r.GetString("endpoint"))
		case "body_photos":
			m["encrypted"] = !emptyJSON(r.GetString("enc"))
		case "reports":
			m["has_image"] = r.GetString("image") != ""
		}
		out = append(out, m)
	}
	return out, nil
}

func endpointHost(endpoint string) string {
	u, err := url.Parse(endpoint)
	if err != nil {
		return ""
	}
	return u.Host
}

func (s *Service) ownOne(collection, uid string) (map[string]any, error) {
	list, err := s.ownRecords(collection, "user", uid, "created")
	if err != nil || len(list) == 0 {
		return nil, err
	}
	return list[0], nil
}

// exerciseKeys: ID → Schlüssel aller Übungen, die das Konto nutzen darf (global und eigene), damit die Sätze im
// Export ohne Katalog lesbar sind.
func (s *Service) exerciseKeys(uid string) (map[string]string, error) {
	list, err := s.app.FindRecordsByFilter("exercises", "user = '' || user = {:u}", "", 0, 0, dbx.Params{"u": uid})
	if err != nil {
		return nil, err
	}
	keys := make(map[string]string, len(list))
	for _, r := range list {
		keys[r.Id] = r.GetString("key")
	}
	return keys, nil
}

func (s *Service) handleExport(e *core.RequestEvent) error {
	noStore(e)
	uid := e.Auth.Id
	now := s.Now()
	if e.Request.URL.Query().Get("count") == "1" {
		if !s.countHits.Allow(uid, now) {
			return e.TooManyRequestsError("Zu viele Anfragen – in ein paar Minuten noch einmal versuchen.", nil)
		}
		n, err := s.app.CountRecords("sessions", dbx.HashExp{"user": uid})
		if err != nil {
			return e.InternalServerError("", err)
		}
		return e.JSON(http.StatusOK, map[string]int64{"sessions": n})
	}
	if !s.exportHits.Allow(uid, now) {
		return e.TooManyRequestsError("Höchstens 3 Exporte je Stunde – in einer Stunde noch einmal versuchen.", nil)
	}

	// Alles außer den Einheiten vorab lesen: Ein Fehler hier ergibt noch eine richtige Fehlerantwort.
	user, err := s.app.FindRecordById("users", uid)
	if err != nil {
		return e.InternalServerError("", err)
	}
	type part struct {
		name string
		val  any
	}
	parts := []part{}
	add := func(name string, val any, err error) error {
		parts = append(parts, part{name, val})
		return err
	}
	inviter, err := s.ownOne("inviters", uid)
	if err := add("inviter", inviter, err); err != nil {
		return e.InternalServerError("", err)
	}
	hrKey, err := s.ownOne("hr_keys", uid)
	if err := add("hr_key", hrKey, err); err != nil {
		return e.InternalServerError("", err)
	}
	for _, c := range []struct{ name, field, sort string }{
		{"consent_log", "user", "at,created"},
		{"templates", "user", "sort,created"},
		{"exercises", "user", "created"},
		{"activities", "user", "started"},
		{"body_photos", "user", "date,created"},
		{"hr_imports", "user", "from"},
		{"push_subscriptions", "user", "created"},
		{"push_jobs", "user", "fire_at"},
		{"invites", "created_by", "created"},
		{"reports", "user", "created"},
		{"passkeys", "user", "created"},
		{"live_sessions", "user", "created"},
	} {
		list, err := s.ownRecords(c.name, c.field, uid, c.sort)
		if err := add(c.name, list, err); err != nil {
			return e.InternalServerError("", err)
		}
	}
	exKeys, err := s.exerciseKeys(uid)
	if err != nil {
		return e.InternalServerError("", err)
	}

	h := e.Response.Header()
	h.Set("Content-Type", "application/json; charset=utf-8")
	h.Set("Content-Disposition", `attachment; filename="valo-export-`+now.UTC().Format("2006-01-02")+`.json"`)
	e.Response.WriteHeader(http.StatusOK)

	x := &exportWriter{w: bufio.NewWriterSize(e.Response, 64<<10), e: e, first: true}
	x.raw("{")
	x.key("format")
	x.value(ExportFormat)
	x.key("v")
	x.value(ExportVersion)
	x.key("exported_at")
	x.value(now.UTC().Format(time.RFC3339))
	x.key("policy")
	x.value(PolicyVersion)
	x.key("account")
	x.value(recordMap(user, exportFields["users"]))
	for _, p := range parts {
		x.key(p.name)
		x.value(p.val)
	}
	x.key("sessions")
	x.raw("[")
	n, err := s.streamSessions(x, uid, exKeys)
	if err == nil {
		x.raw("]}")
		x.flush()
		err = x.err
	}
	if err != nil {
		// Antwort schon begonnen: ohne schließende Klammern enden lassen, damit der Client das unvollständige
		// JSON als Fehler erkennt (es lässt sich nicht lesen) statt einen halben Export zu speichern.
		x.err = nil
		x.flush()
		s.app.Logger().Error("account: Export abgebrochen", "id", uid, "sessions", n, "error", err)
		return nil
	}
	s.app.Logger().Info("account: Export", "id", uid, "sessions", n)
	return nil
}

// streamSessions schreibt die Einheiten seitenweise mit ihren Sätzen und Cardio-Teilen.
func (s *Service) streamSessions(x *exportWriter, uid string, exKeys map[string]string) (int, error) {
	n := 0
	for offset := 0; ; offset += exportPage {
		page, err := s.app.FindRecordsByFilter("sessions", "user = {:u}", "started,id", exportPage, offset, dbx.Params{"u": uid})
		if err != nil {
			return n, err
		}
		if len(page) == 0 {
			return n, nil
		}
		ids := make([]any, len(page))
		for i, r := range page {
			ids[i] = r.Id
		}
		var sets, cardio []*core.Record
		err = s.app.RecordQuery("set_logs").AndWhere(dbx.In("session", ids...)).
			OrderBy("session ASC", "set_no ASC", "created ASC", "id ASC").All(&sets)
		if err != nil {
			return n, err
		}
		err = s.app.RecordQuery("cardio_logs").AndWhere(dbx.In("session", ids...)).
			OrderBy("session ASC", "created ASC", "id ASC").All(&cardio)
		if err != nil {
			return n, err
		}
		setsOf := map[string][]map[string]any{}
		for _, r := range sets {
			m := recordMap(r, exportFields["set_logs"])
			m["exercise_key"] = exKeys[r.GetString("exercise")]
			setsOf[r.GetString("session")] = append(setsOf[r.GetString("session")], m)
		}
		cardioOf := map[string][]map[string]any{}
		for _, r := range cardio {
			cardioOf[r.GetString("session")] = append(cardioOf[r.GetString("session")], recordMap(r, exportFields["cardio_logs"]))
		}
		for _, r := range page {
			if n > 0 {
				x.raw(",")
			}
			m := recordMap(r, exportFields["sessions"])
			m["set_logs"] = orEmpty(setsOf[r.Id])
			m["cardio_logs"] = orEmpty(cardioOf[r.Id])
			x.value(m)
			n++
		}
		x.flush()
		if x.err != nil {
			return n, x.err
		}
		if len(page) < exportPage {
			return n, nil
		}
	}
}

// emptyJSON: JSON-Feld ohne Inhalt (wie vault.Empty; hier ohne Abhängigkeit vom Tresor-Paket).
func emptyJSON(s string) bool {
	switch strings.TrimSpace(s) {
	case "", "null", `""`, "{}", "[]":
		return true
	}
	return false
}

func orEmpty(l []map[string]any) []map[string]any {
	if l == nil {
		return []map[string]any{}
	}
	return l
}
