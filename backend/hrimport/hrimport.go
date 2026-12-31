// Package hrimport nimmt Herzfrequenz-Messungen aus Apple Health an, die ein iOS-Kurzbefehl schickt
// (Polar Flow → Apple Health → Kurzbefehl → POST /api/hr/import). Angemeldet wird mit einem eigenen,
// widerrufbaren Import-Schlüssel im JSON-Body; am Server liegt nur der SHA-256-Hash seines Geheimteils.
// Die Rohwerte landen in hr_imports, bis die App sie einer Einheit zuordnet (höchstens 14 Tage nach dem letzten
// Import in den Datensatz).
// Zugeordnet wird im Client: wartende Einheiten gibt es am Server noch nicht, und ob ein vorhandener
// Gurt-Puls ersetzt wird, entscheidet der Nutzer.
//
// Datenschutz: Antworten, Fehlertexte und Logs enthalten nie Pulswerte, nur Anzahlen. Das Paket liest
// am Konto nur die Zeitzone (users.notify.tz), nie Trainingsprofil, Körperprofil oder Tipps.
package hrimport

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"
	"github.com/pocketbase/pocketbase/tools/types"

	"valo/limit"
)

// Grenzen. Alle (G) = Gestaltungsentscheidung ohne Beleg, siehe docs/kurzbefehl-puls.md.
const (
	MaxBody     = 1 << 20             // 1 MB je Anfrage
	MaxLines    = 20000               // Messungen je Anfrage und je Datensatz (gut 5,5 h bei 1 s) (G)
	MaxSpan     = 6 * time.Hour       // größtes Fenster je Lauf (G)
	MaxAge      = 14 * 24 * time.Hour // ältere Messungen verworfen, Importe 14 Tage nach der letzten Änderung gelöscht (G)
	MaxAhead    = 5 * time.Minute     // Uhr des iPhones darf etwas vorgehen (G)
	MergeGap    = 10 * time.Minute    // Läufe näher als 10 min werden zusammengeführt, größere Lücken trennen (G)
	MinBPM      = 25                  // Plausibilität wie im Gurt-Plugin
	MaxBPM      = 240
	ipLimit     = 30 // abgewiesene Anfragen (400/401/413) je IP in 10 min (G)
	keyLimit    = 10 // Importe je Schlüssel in 10 min (G)
	limitWindow = 10 * time.Minute
	keyPrefix   = "tlhr_"
)

type Service struct {
	app core.App
	Now func() time.Time
	// ConsentOK (Freunde F6, Review): darf das Konto Pulsdaten am Server ablegen (Bestandskonto bzw. Einwilligung A)?
	// main.go setzt account.ConsentOK; nil = keine Prüfung (Tests dieses Pakets).
	ConsentOK func(app core.App, user *core.Record) (bool, error)

	ips  *limiter
	keys *limiter
}

func New(app core.App) *Service {
	return &Service{app: app, Now: time.Now, ips: newLimiter(ipLimit, limitWindow), keys: newLimiter(keyLimit, limitWindow)}
}

// Register hängt die Routen unter /api/hr und das tägliche Aufräumen an die App. `consent` prüft die Einwilligung A
// vor dem Anlegen eines Schlüssels und jedem Import (Sicherheitsnetz wie der Hook in backend/account).
func Register(app core.App, consent func(core.App, *core.Record) (bool, error)) *Service {
	s := New(app)
	s.ConsentOK = consent
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.Bind(e.Router)
		return e.Next()
	})
	app.Cron().MustAdd("hr_import_cleanup", "17 3 * * *", func() {
		if n, err := s.Cleanup(s.Now()); err != nil {
			app.Logger().Error("hr-import: Aufräumen", "error", err)
		} else if n > 0 {
			app.Logger().Info("hr-import: alte Importe gelöscht", "count", n)
		}
	})
	return s
}

func (s *Service) Bind(r *router.Router[*core.RequestEvent]) {
	g := r.Group("/api/hr")
	g.POST("/import", s.handleImport).Bind(apis.BodyLimit(MaxBody))
	g.GET("/key", s.handleKeyInfo).Bind(apis.RequireAuth("users"))
	g.POST("/key", s.handleKeyCreate).Bind(apis.RequireAuth("users"))
	g.DELETE("/key", s.handleKeyDelete).Bind(apis.RequireAuth("users"))
}

// ---------- Schlüssel ----------

func hashSecret(secret string) string {
	h := sha256.Sum256([]byte(secret))
	return hex.EncodeToString(h[:])
}

// splitKey: „tlhr_<16 hex>_<Geheimteil>“; Leerraum und Anführungszeichen vom Kopieren werden entfernt.
func splitKey(raw string) (id, secret string, ok bool) {
	k := strings.Trim(strings.TrimSpace(raw), "\"'“”„")
	if !strings.HasPrefix(k, keyPrefix) || len(k) < len(keyPrefix)+16+2 {
		return "", "", false
	}
	k = k[len(keyPrefix):]
	id, rest := k[:16], k[16:]
	if !strings.HasPrefix(rest, "_") {
		return "", "", false
	}
	if _, err := hex.DecodeString(id); err != nil || strings.ToLower(id) != id {
		return "", "", false
	}
	return id, rest[1:], len(rest) > 1
}

var dummyHash = hashSecret("kein-schlüssel")

// checkKey liefert den Schlüssel-Datensatz; falsche ID und falscher Geheimteil sind von außen nicht unterscheidbar.
// Ein Datenbankfehler (z. B. fehlende Collection) ist kein „Schlüssel ungültig“, sondern ein Fehler (err).
func (s *Service) checkKey(raw string) (*core.Record, bool, error) {
	id, secret, ok := splitKey(raw)
	var rec *core.Record
	stored := dummyHash
	if ok {
		r, err := s.app.FindFirstRecordByFilter("hr_keys", "key_id = {:id}", dbx.Params{"id": id})
		if err == nil {
			rec = r
			stored = r.GetString("hash")
		} else if !errors.Is(err, sql.ErrNoRows) {
			return nil, false, err
		}
	}
	match := subtle.ConstantTimeCompare([]byte(hashSecret(secret)), []byte(stored)) == 1
	return rec, ok && rec != nil && match, nil
}

func randomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// CreateKey ersetzt den Schlüssel des Kontos (höchstens einer je Konto, (G)) und liefert ihn einmalig.
func (s *Service) CreateKey(userID string) (string, error) {
	id, err := randomHex(8)
	if err != nil {
		return "", err
	}
	sec := make([]byte, 32)
	if _, err := rand.Read(sec); err != nil {
		return "", err
	}
	secret := base64.RawURLEncoding.EncodeToString(sec)
	col, err := s.app.FindCollectionByNameOrId("hr_keys")
	if err != nil {
		return "", err
	}
	err = s.app.RunInTransaction(func(tx core.App) error {
		old, err := tx.FindAllRecords("hr_keys", dbx.HashExp{"user": userID})
		if err != nil {
			return err
		}
		for _, r := range old {
			if err := tx.Delete(r); err != nil {
				return err
			}
		}
		rec := core.NewRecord(col)
		rec.Set("user", userID)
		rec.Set("key_id", id)
		rec.Set("hash", hashSecret(secret))
		return tx.Save(rec)
	})
	if err != nil {
		return "", err
	}
	return keyPrefix + id + "_" + secret, nil
}

func (s *Service) DeleteKey(userID string) error {
	old, err := s.app.FindAllRecords("hr_keys", dbx.HashExp{"user": userID})
	if err != nil {
		return err
	}
	for _, r := range old {
		if err := s.app.Delete(r); err != nil {
			return err
		}
	}
	return nil
}

func noStore(e *core.RequestEvent) {
	e.Response.Header().Set("Cache-Control", "no-store")
}

func dateOrEmpty(r *core.Record, field string) string {
	d := r.GetDateTime(field)
	if d.IsZero() {
		return ""
	}
	return d.Time().UTC().Format(time.RFC3339)
}

func (s *Service) handleKeyInfo(e *core.RequestEvent) error {
	noStore(e)
	rec, err := s.app.FindFirstRecordByFilter("hr_keys", "user = {:u}", dbx.Params{"u": e.Auth.Id})
	if errors.Is(err, sql.ErrNoRows) {
		return e.JSON(http.StatusOK, map[string]any{"exists": false})
	} else if err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"exists": true, "created": dateOrEmpty(rec, "created"), "last_used": dateOrEmpty(rec, "last_used")})
}

const msgConsentA = "Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen."

// consentDenied: Konto ohne Einwilligung A (ab dem Stichtag) → 403 `consent_required` wie die Records-API; Text ohne Inhalte.
func (s *Service) consentDenied(e *core.RequestEvent, user *core.Record) error {
	if s.ConsentOK == nil || user == nil {
		return nil
	}
	ok, err := s.ConsentOK(s.app, user)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if ok {
		return nil
	}
	return e.ForbiddenError(msgConsentA, map[string]router.SafeErrorItem{"consent": consentErr{}})
}

type consentErr struct{}

func (consentErr) Code() string  { return "consent_required" }
func (consentErr) Error() string { return msgConsentA }

// MarshalJSON für das Request-Log von PocketBase (wie fieldErr in backend/account).
func (consentErr) MarshalJSON() ([]byte, error) {
	return json.Marshal(map[string]string{"code": "consent_required", "message": msgConsentA})
}

func (s *Service) handleKeyCreate(e *core.RequestEvent) error {
	noStore(e)
	if err := s.consentDenied(e, e.Auth); err != nil {
		return err
	}
	key, err := s.CreateKey(e.Auth.Id)
	if err != nil {
		return e.InternalServerError("Schlüssel konnte nicht erzeugt werden", err)
	}
	return e.JSON(http.StatusOK, map[string]string{"key": key})
}

func (s *Service) handleKeyDelete(e *core.RequestEvent) error {
	if err := s.DeleteKey(e.Auth.Id); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, map[string]bool{"ok": true})
}

// ---------- Import ----------

// Result ist die Antwort an den Kurzbefehl: nur Anzahlen und der typische Abstand, nie Pulswerte.
type Result struct {
	N          int    `json:"n"`          // Messungen in den gespeicherten Datensätzen dieser Anfrage (nach dem Zusammenführen)
	Runs       int    `json:"runs"`       // gespeicherte Datensätze (Läufe); eine Lücke über 10 min trennt
	Status     string `json:"status"`     // gespeichert | leer
	Received   int    `json:"received"`   // gültige Messungen dieser Anfrage (je Sekunde eine)
	Unreadable int    `json:"unreadable"` // Zeilen, die sich nicht lesen ließen
	Skipped    int    `json:"skipped"`    // lesbar, aber unplausibel oder außerhalb des Zeitraums
	Step       int    `json:"step"`       // typischer Abstand der Messungen in Sekunden (Median), 0 = unbekannt
}

// Input ist der gelesene Body.
type Input struct {
	V      any
	Key    string
	From   string
	To     string
	TZ     string
	Source string
	Data   any
}

func str(v any) string {
	switch x := v.(type) {
	case string:
		return x
	case float64:
		return strconv.FormatFloat(x, 'f', -1, 64)
	}
	return ""
}

// readInput nimmt JSON (Vorgabe der Anleitung) und zur Not ein Formular an.
func readInput(raw []byte) Input {
	m := map[string]any{}
	if err := json.Unmarshal(raw, &m); err != nil {
		q, _ := url.ParseQuery(string(raw)) // Fehler einzelner Paare überspringen, der Rest gilt
		for k, v := range q {
			if len(v) > 0 {
				m[k] = v[0]
			}
		}
	}
	get := func(k string) any {
		for key, v := range m {
			if strings.EqualFold(key, k) {
				return v
			}
		}
		return nil
	}
	return Input{V: get("v"), Key: str(get("key")), From: str(get("from")), To: str(get("to")), TZ: str(get("tz")), Source: str(get("source")), Data: get("data")}
}

func versionOK(v any) bool {
	switch x := v.(type) {
	case float64:
		return x == 1
	case string:
		return strings.TrimSpace(x) == "1"
	}
	return false
}

// location: tz aus dem Body (IANA-Name oder Versatz), sonst users.notify.tz, sonst die Vorgabe der App.
func (s *Service) location(tz string, user *core.Record) *time.Location {
	if tz = strings.TrimSpace(tz); tz != "" {
		if loc, err := time.LoadLocation(tz); err == nil {
			return loc
		}
		if loc := zoneOf(strings.ToLower(tz), nil); loc != nil {
			return loc
		}
	}
	if user != nil {
		var n struct {
			TZ string `json:"tz"`
		}
		if json.Unmarshal([]byte(user.GetString("notify")), &n) == nil && n.TZ != "" {
			if loc, err := time.LoadLocation(n.TZ); err == nil {
				return loc
			}
		}
	}
	loc, err := time.LoadLocation(DefaultTZ)
	if err != nil {
		return time.UTC
	}
	return loc
}

// DefaultTZ entspricht der Vorgabe von users.notify.tz (backend/push/settings.go).
const DefaultTZ = "Europe/Vienna"

func tooLarge(err error) bool {
	var apiErr *router.ApiError
	if errors.As(err, &apiErr) && apiErr.Status == http.StatusRequestEntityTooLarge {
		return true
	}
	var mbe *http.MaxBytesError
	return errors.As(err, &mbe)
}

// handleImport: Das Limit je IP zählt nur abgewiesene Anfragen (400/401/413), damit niemand ohne Schlüssel den
// Import für den Besitzer sperren kann (etwa aus demselben Netz). Ein gültiger Schlüssel unterliegt nur dem Limit
// je Schlüssel. Die IP ist die echte Client-IP aus `X-Forwarded-For` (Migration `*_trusted_proxy.js`).
func (s *Service) handleImport(e *core.RequestEvent) error {
	now := s.Now()
	ip := limitKey(e.RealIP())
	reject := func(err error) error {
		if !s.ips.Allow(ip, now) {
			return e.TooManyRequestsError("Zu viele Anfragen – in 10 Minuten noch einmal versuchen.", nil)
		}
		return err
	}
	raw, err := io.ReadAll(e.Request.Body)
	if err != nil {
		if tooLarge(err) {
			return reject(e.Error(http.StatusRequestEntityTooLarge, "Zu viele Daten (höchstens 1 MB).", nil))
		}
		return reject(e.BadRequestError("Anfrage unlesbar", nil))
	}
	in := readInput(raw)
	if !versionOK(in.V) {
		return reject(e.BadRequestError("Version fehlt oder ist unbekannt (\"v\": 1).", nil))
	}
	key, ok, err := s.checkKey(in.Key)
	if err != nil {
		return e.InternalServerError("", err)
	}
	if !ok {
		return reject(e.UnauthorizedError("Import-Schlüssel ungültig.", nil))
	}
	if !s.keys.Allow(key.GetString("key_id"), now) {
		return e.TooManyRequestsError("Zu viele Importe – in 10 Minuten noch einmal versuchen.", nil)
	}
	user, _ := s.app.FindRecordById("users", key.GetString("user"))
	if err := s.consentDenied(e, user); err != nil {
		return err
	}
	loc := s.location(in.TZ, user)

	items, ok := itemsOf(in.Data)
	if !ok {
		return e.BadRequestError("\"data\" fehlt oder hat ein unbekanntes Format.", nil)
	}
	if len(items) > MaxLines {
		return e.Error(http.StatusRequestEntityTooLarge, "Zu viele Werte (höchstens 20 000).", nil)
	}
	from, hasFrom := ParseTime(in.From, loc)
	to, hasTo := ParseTime(in.To, loc)
	if hasFrom && hasTo && to.Before(from) {
		from, to = to, from
	}

	res := Result{Status: "leer"}
	bins := map[int64][2]float64{} // Unix-Sekunde → Summe, Anzahl
	for _, it := range items {
		smp, ok := ParseItem(it, loc)
		if !ok {
			res.Unreadable++
			continue
		}
		bpm := math.Round(smp.BPM)
		t := smp.T
		if bpm < MinBPM || bpm > MaxBPM || t.Before(now.Add(-MaxAge)) || t.After(now.Add(MaxAhead)) ||
			hasFrom && t.Before(from) || hasTo && t.After(to) {
			res.Skipped++
			continue
		}
		sec := t.Unix()
		b := bins[sec]
		bins[sec] = [2]float64{b[0] + bpm, b[1] + 1}
	}
	secs := make([]int64, 0, len(bins))
	for k := range bins {
		secs = append(secs, k)
	}
	sort.Slice(secs, func(i, j int) bool { return secs[i] < secs[j] })
	res.Received = len(secs)
	res.Step = medianStep(secs)
	if len(secs) == 0 {
		return e.JSON(http.StatusOK, res)
	}
	if time.Duration(secs[len(secs)-1]-secs[0])*time.Second > MaxSpan {
		return e.BadRequestError("Zeitraum zu lang (höchstens 6\u00a0h).", nil)
	}
	vals := make(map[int64]int, len(secs))
	for _, k := range secs {
		b := bins[k]
		vals[k] = int(math.Round(b[0] / b[1]))
	}
	source := strings.TrimSpace(in.Source)
	if r := []rune(source); len(r) > 100 {
		source = string(r[:100])
	}
	n, runs, err := s.store(key.GetString("user"), vals, source)
	if err != nil {
		return e.InternalServerError("Import konnte nicht gespeichert werden", nil)
	}
	key.Set("last_used", now)
	_ = s.app.Save(key)
	res.N = n
	res.Runs = runs
	res.Status = "gespeichert"
	return e.JSON(http.StatusOK, res)
}

// itemsOf: Text mit einer Messung je Zeile oder eine Liste (Text oder Wörterbücher).
func itemsOf(data any) ([]any, bool) {
	switch x := data.(type) {
	case string:
		t := strings.TrimSpace(x)
		if strings.HasPrefix(t, "[") {
			var list []any
			if json.Unmarshal([]byte(t), &list) == nil {
				return list, true
			}
		}
		lines := Lines(x)
		out := make([]any, len(lines))
		for i, l := range lines {
			out[i] = l
		}
		return out, true
	case []any:
		// Eine Liste aus einer einzigen Textzeile mit Zeilenumbrüchen (Kurzbefehl kombiniert anders als gedacht).
		if len(x) == 1 {
			if s, ok := x[0].(string); ok && len(Lines(s)) > 1 {
				return itemsOf(s)
			}
		}
		return x, true
	}
	return nil, false
}

func medianStep(secs []int64) int {
	if len(secs) < 2 {
		return 0
	}
	d := make([]int64, len(secs)-1)
	for i := 1; i < len(secs); i++ {
		d[i-1] = secs[i] - secs[i-1]
	}
	sort.Slice(d, func(i, j int) bool { return d[i] < d[j] })
	return int(d[len(d)/2])
}

type samplesJSON struct {
	T   []int64 `json:"t"`
	BPM []int   `json:"bpm"`
}

func recordSamples(r *core.Record) map[int64]int {
	out := map[int64]int{}
	var s samplesJSON
	if raw, ok := r.Get("samples").(types.JSONRaw); ok {
		_ = json.Unmarshal(raw, &s)
	}
	base := r.GetDateTime("from").Time().Unix()
	for i, t := range s.T {
		if i < len(s.BPM) {
			out[base+t] = s.BPM[i]
		}
	}
	return out
}

// chunks teilt sortierte Sekunden in Läufe: neuer Lauf bei einer Lücke über MergeGap, wenn die Spanne MaxSpan
// überschreiten würde oder der Lauf MaxLines Werte hat. So bleibt jeder Datensatz in den Grenzen, und zwei
// Einheiten mit Pause dazwischen landen in getrennten Datensätzen (der Client ordnet je Datensatz zu).
func chunks(secs []int64) [][]int64 {
	var out [][]int64
	start := 0
	for i := 1; i <= len(secs); i++ {
		if i == len(secs) || time.Duration(secs[i]-secs[i-1])*time.Second > MergeGap ||
			time.Duration(secs[i]-secs[start])*time.Second > MaxSpan || i-start >= MaxLines {
			out = append(out, secs[start:i])
			start = i
		}
	}
	return out
}

// store führt die neuen Werte mit überlappenden oder nahen Importen desselben Kontos zusammen (gleiche Sekunde:
// der neue Wert gewinnt), teilt das Ganze in Läufe (chunks) und schreibt je Lauf einen Datensatz. Kein Wert geht
// verloren. Liefert die Anzahl der Werte und der Datensätze.
func (s *Service) store(userID string, vals map[int64]int, source string) (int, int, error) {
	lo, hi := int64(math.MaxInt64), int64(math.MinInt64)
	for k := range vals {
		lo, hi = min(lo, k), max(hi, k)
	}
	layout := types.DefaultDateLayout
	n, runs := 0, 0
	err := s.app.RunInTransaction(func(tx core.App) error {
		near, err := tx.FindRecordsByFilter("hr_imports", "user = {:u} && from <= {:to} && to >= {:from}", "from", 0, 0, dbx.Params{
			"u":    userID,
			"from": time.Unix(lo, 0).Add(-MergeGap).UTC().Format(layout),
			"to":   time.Unix(hi, 0).Add(MergeGap).UTC().Format(layout),
		})
		if err != nil {
			return err
		}
		all := map[int64]int{}
		for _, r := range near {
			for k, v := range recordSamples(r) {
				all[k] = v
			}
			if source == "" {
				source = r.GetString("source")
			}
		}
		for k, v := range vals {
			all[k] = v
		}
		secs := make([]int64, 0, len(all))
		for k := range all {
			secs = append(secs, k)
		}
		sort.Slice(secs, func(i, j int) bool { return secs[i] < secs[j] })
		var col *core.Collection
		for i, run := range chunks(secs) {
			var rec *core.Record
			if i < len(near) {
				rec = near[i]
			} else {
				if col == nil {
					if col, err = tx.FindCollectionByNameOrId("hr_imports"); err != nil {
						return err
					}
				}
				rec = core.NewRecord(col)
				rec.Set("user", userID)
			}
			base := run[0]
			out := samplesJSON{T: make([]int64, len(run)), BPM: make([]int, len(run))}
			for j, k := range run {
				out.T[j] = k - base
				out.BPM[j] = all[k]
			}
			rec.Set("from", time.Unix(base, 0).UTC())
			rec.Set("to", time.Unix(run[len(run)-1], 0).UTC())
			rec.Set("n", len(run))
			rec.Set("source", source)
			rec.Set("samples", out)
			if err := tx.Save(rec); err != nil {
				return err
			}
			n += len(run)
			runs = i + 1
		}
		for _, r := range near[min(runs, len(near)):] {
			if err := tx.Delete(r); err != nil {
				return err
			}
		}
		return nil
	})
	return n, runs, err
}

// Cleanup löscht Importe, die seit 14 Tagen nicht mehr geändert wurden (nach updated: Ein Lauf, der in einen
// alten Datensatz zusammengeführt wird, gilt ab dann wieder 14 Tage). Liefert die Anzahl.
func (s *Service) Cleanup(now time.Time) (int, error) {
	old, err := s.app.FindRecordsByFilter("hr_imports", "updated < {:t}", "", 0, 0, dbx.Params{"t": now.Add(-MaxAge).UTC().Format(types.DefaultDateLayout)})
	if err != nil {
		return 0, err
	}
	for _, r := range old {
		if err := s.app.Delete(r); err != nil {
			return 0, err
		}
	}
	return len(old), nil
}

// ---------- Rate-Limit ----------

// Mechanik in backend/limit (geteilt mit backend/account).
type limiter = limit.Limiter

var (
	newLimiter = limit.New
	limitKey   = limit.IPKey
)
