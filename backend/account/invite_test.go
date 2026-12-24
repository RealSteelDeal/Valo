package account

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Einladungs- und Reset-Codes für Einladende (Freunde F7, freunde.md 3.1, 3.5, 5.2–5.4): Kontingent, Sperren, Pepper,
// Liste, Widerrufen, Reset-Code nur für eigene Eingeladene.

var codePattern = regexp.MustCompile(`^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}$`)

// openInvites: Registrierung offen und Betreiberangaben gesetzt (beides Voraussetzung für Einladungen).
func (e *env) openInvites() {
	e.s.Open = true
	e.vars[EnvOperatorName] = "Betreiber"
	e.vars[EnvOperatorContact] = "kontakt@example.com"
	e.vars[EnvOperatorPlace] = "Ort"
}

func (e *env) create(u *core.Record) resp {
	e.t.Helper()
	return e.do("POST", "/api/invite", "{}", u)
}

func errCode(t *testing.T, r resp, field string) string {
	t.Helper()
	data, _ := r.json(t)["data"].(map[string]any)
	f, _ := data[field].(map[string]any)
	c, _ := f["code"].(string)
	return c
}

func listOf(t *testing.T, e *env, u *core.Record) map[string]any {
	t.Helper()
	r := e.do("GET", "/api/invite/list", "", u)
	if r.code != http.StatusOK {
		t.Fatalf("Liste: %d %s", r.code, r.body)
	}
	return r.json(t)
}

// invited legt ein von `by` eingeladenes Konto an (wie später die Registrierung, F8).
func invited(t *testing.T, e *env, by *core.Record) *core.Record {
	t.Helper()
	u := newUser(t)
	u.Set("name", "Freundin")
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	mk(t, testApp, "invites", map[string]any{
		"kind": "invite", "code_hash": codeHash([]byte("test"), u.Id), "created_by": by.Id,
		"expires": pbTime(now.Add(inviteTTL)), "used_at": pbTime(now.Add(-time.Hour)), "used_by": u.Id,
	})
	return u
}

func TestInviteRightsDefaults(t *testing.T) {
	e := setup(t)
	legacy := legacyUser(t)
	fresh := userA(t)
	r, err := e.s.rightsOf(legacy)
	if err != nil || r.Quota != 5 || !r.CanReset {
		t.Fatalf("Bestandskonto: %+v %v", r, err)
	}
	if r, _ := e.s.rightsOf(fresh); r.Quota != 0 || r.CanReset {
		t.Fatalf("neues Konto: %+v", r)
	}
	mk(t, testApp, "inviters", map[string]any{"user": fresh.Id, "quota": 2, "can_reset": true})
	mk(t, testApp, "inviters", map[string]any{"user": legacy.Id, "quota": 0, "can_reset": false})
	if r, _ := e.s.rightsOf(fresh); r.Quota != 2 || !r.CanReset {
		t.Fatalf("Eintrag gewinnt nicht (neu): %+v", r)
	}
	if r, _ := e.s.rightsOf(legacy); r.Quota != 0 || r.CanReset {
		t.Fatalf("Eintrag gewinnt nicht (Bestand): %+v", r)
	}
}

func TestInviteCreateLocks(t *testing.T) {
	e := setup(t)
	u := legacyUser(t)
	if !RegistrationOpen {
		t.Fatal("seit F8 ist die Registrierung offen (gesperrt bleibt sie ohne Betreiberangaben)")
	}
	e.s.Open = false // Schalter zu: Einladen gesperrt
	if r := e.do("POST", "/api/invite", "{}", nil); r.code != http.StatusUnauthorized {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	r := e.create(u)
	if r.code != http.StatusConflict || errCode(t, r, "invite") != "invite_closed" {
		t.Fatalf("Registrierung zu: %d %s", r.code, r.body)
	}
	e.s.Open = true
	r = e.create(u)
	if r.code != http.StatusConflict || errCode(t, r, "invite") != "invite_operator" {
		t.Fatalf("ohne Betreiberangaben: %d %s", r.code, r.body)
	}
	e.openInvites()
	if r := e.create(userA(t)); r.code != http.StatusForbidden || errCode(t, r, "invite") != "invite_forbidden" {
		t.Fatalf("neues Konto ohne Kontingent: %d %s", r.code, r.body)
	}
	if n, _ := testApp.CountRecords("invites"); n != 0 {
		t.Fatalf("%d Codes trotz Sperre angelegt", n)
	}
	l := listOf(t, e, u)
	if l["open"] != true || l["operator_ok"] != true || l["quota"].(float64) != 5 || l["free"].(float64) != 5 || l["can_reset"] != true {
		t.Fatalf("Liste: %v", l)
	}
}

func TestInviteCodeStoredAsHMAC(t *testing.T) {
	e := setup(t)
	dir, _ := PrivateDir(testApp)
	os.Remove(filepath.Join(dir, pepperName))
	e.openInvites()
	u := legacyUser(t)
	r := e.create(u)
	if r.code != http.StatusOK {
		t.Fatalf("anlegen: %d %s", r.code, r.body)
	}
	m := r.json(t)
	code, _ := m["code"].(string)
	if !codePattern.MatchString(code) || m["free"].(float64) != 4 {
		t.Fatalf("Antwort: %v", m)
	}
	exp, _ := time.Parse(time.RFC3339, m["expires"].(string))
	if !exp.Equal(now.Add(14 * 24 * time.Hour)) {
		t.Fatalf("gültig bis %v", exp)
	}
	rec, err := testApp.FindRecordById("invites", m["id"].(string))
	if err != nil {
		t.Fatal(err)
	}
	plain := strings.ReplaceAll(code, "-", "")
	sum := sha256.Sum256([]byte(plain))
	h := rec.GetString("code_hash")
	if h == hex.EncodeToString(sum[:]) || strings.Contains(h, plain) {
		t.Fatal("Code ohne Pepper gespeichert")
	}
	raw, err := os.ReadFile(filepath.Join(dir, pepperName))
	if err != nil {
		t.Fatalf("Pepper-Datei fehlt: %v", err)
	}
	st, _ := os.Stat(filepath.Join(dir, pepperName))
	if st.Mode().Perm() != 0o600 {
		t.Fatalf("Rechte der Pepper-Datei: %v", st.Mode().Perm())
	}
	key, _ := hex.DecodeString(strings.TrimSpace(string(raw)))
	if h != codeHash(key, plain) {
		t.Fatal("Hash ist nicht HMAC mit dem Pepper aus der Datei")
	}
	// Ein neuer Prozess nimmt dieselbe Datei (offene Codes bleiben gültig) …
	s2 := New(testApp, Config{})
	s2.Getenv = func(string) string { return "" }
	if p, _ := s2.codePepper(); string(p) != string(key) {
		t.Fatal("Pepper-Datei nicht wiederverwendet")
	}
	// … ein gesetzter Umgebungswert geht vor.
	s3 := New(testApp, Config{})
	s3.Getenv = func(k string) string {
		if k == EnvCodePepper {
			return "eigenes-geheimnis-aus-der-umgebung"
		}
		return ""
	}
	if p, _ := s3.codePepper(); string(p) != "eigenes-geheimnis-aus-der-umgebung" {
		t.Fatal("TL_CODE_PEPPER nicht genutzt")
	}
	// Eine kaputte Datei wird nie überschrieben.
	os.WriteFile(filepath.Join(dir, pepperName), []byte("kaputt"), 0o600)
	s4 := New(testApp, Config{})
	s4.Getenv = func(string) string { return "" }
	if _, err := s4.codePepper(); err == nil {
		t.Fatal("kaputte Pepper-Datei angenommen")
	}
	if b, _ := os.ReadFile(filepath.Join(dir, pepperName)); string(b) != "kaputt" {
		t.Fatal("kaputte Pepper-Datei überschrieben")
	}
	os.Remove(filepath.Join(dir, pepperName))
}

func TestNewCodeAndNormalize(t *testing.T) {
	seen := map[string]bool{}
	for i := 0; i < 2000; i++ {
		c, err := newCode()
		if err != nil || !codePattern.MatchString(formatCode(c)) {
			t.Fatalf("Code %q %v", c, err)
		}
		seen[c] = true
	}
	if len(seen) < 1990 {
		t.Fatalf("nur %d verschiedene Codes", len(seen))
	}
	for in, want := range map[string]string{"abcd-efgh": "ABCDEFGH", " 2345 6789 ": "23456789", "ab–cd—ef gh": "ABCDEFGH"} {
		if got, ok := normalizeCode(in); !ok || got != want {
			t.Fatalf("%q → %q %v", in, got, ok)
		}
	}
	for _, in := range []string{"ABCDEFG", "ABCDEFGHJ", "ABCDEFG0", "ABCDEFGI", "ABCDEFGU", ""} {
		if _, ok := normalizeCode(in); ok {
			t.Fatalf("%q angenommen", in)
		}
	}
}

func TestInviteQuota(t *testing.T) {
	e := setup(t)
	e.openInvites()
	u := userA(t)
	mk(t, testApp, "inviters", map[string]any{"user": u.Id, "quota": 3, "can_reset": true})
	// angenommen (zählt), abgelaufen (zählt nicht), widerrufen (zählt nicht), offener Reset-Code (zählt nie)
	base := map[string]any{"kind": "invite", "created_by": u.Id}
	with := func(h string, extra map[string]any) {
		d := map[string]any{"code_hash": strings.Repeat(h, 64)}
		for k, v := range base {
			d[k] = v
		}
		for k, v := range extra {
			d[k] = v
		}
		mk(t, testApp, "invites", d)
	}
	friend := userA(t)
	with("a", map[string]any{"expires": pbTime(now.Add(-time.Hour)), "used_at": pbTime(now.Add(-48 * time.Hour)), "used_by": friend.Id})
	with("b", map[string]any{"expires": pbTime(now.Add(-time.Minute))})
	with("c", map[string]any{"expires": pbTime(now.Add(time.Hour)), "revoked": true})
	with("d", map[string]any{"kind": "reset", "target": friend.Id, "expires": pbTime(now.Add(time.Minute))})
	if l := listOf(t, e, u); l["free"].(float64) != 2 {
		t.Fatalf("frei: %v", l["free"])
	}
	for i := 0; i < 2; i++ {
		if r := e.create(u); r.code != http.StatusOK {
			t.Fatalf("Einladung %d: %d %s", i+1, r.code, r.body)
		}
	}
	r := e.create(u)
	if r.code != http.StatusConflict || errCode(t, r, "invite") != "invite_quota" {
		t.Fatalf("Kontingent erschöpft: %d %s", r.code, r.body)
	}
	// Widerrufen gibt den Platz zurück
	l := listOf(t, e, u)
	var openID string
	for _, x := range l["invites"].([]any) {
		if m := x.(map[string]any); m["state"] == "open" {
			openID = m["id"].(string)
		}
	}
	if rv := e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, openID), u); rv.code != http.StatusOK {
		t.Fatalf("widerrufen: %d %s", rv.code, rv.body)
	}
	if r := e.create(u); r.code != http.StatusOK {
		t.Fatalf("nach dem Widerrufen: %d %s", r.code, r.body)
	}
}

func TestInviteCreateLimit(t *testing.T) {
	e := setup(t)
	e.openInvites()
	u := userA(t)
	mk(t, testApp, "inviters", map[string]any{"user": u.Id, "quota": 20})
	for i := 0; i < 10; i++ {
		r := e.create(u)
		if r.code != http.StatusOK {
			t.Fatalf("Code %d: %d", i+1, r.code)
		}
		id := r.json(t)["id"].(string)
		e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, id), u)
	}
	if r := e.create(u); r.code != http.StatusTooManyRequests {
		t.Fatalf("11. Code in einer Stunde: %d", r.code)
	}
}

func TestInviteListAndRevoke(t *testing.T) {
	e := setup(t)
	e.openInvites()
	u := legacyUser(t)
	other := legacyUser(t)
	friend := invited(t, e, u)
	created := e.create(u).json(t)
	e.s.Now = func() time.Time { return now.Add(time.Minute) }
	gone := e.create(u).json(t)
	if r := e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, gone["id"]), u); r.code != http.StatusOK {
		t.Fatalf("widerrufen: %d", r.code)
	}
	if r := e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, gone["id"]), u); r.code != http.StatusBadRequest || errCode(t, r, "id") != "invite_state" {
		t.Fatalf("zweimal widerrufen: %d %s", r.code, r.body)
	}
	if r := e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, created["id"]), other); r.code != http.StatusNotFound {
		t.Fatalf("fremden Code widerrufen: %d", r.code)
	}
	l := listOf(t, e, u)
	rows := l["invites"].([]any)
	if len(rows) != 2 {
		t.Fatalf("Einladungen: %v", rows)
	}
	states := map[string]map[string]any{}
	for _, x := range rows {
		m := x.(map[string]any)
		states[m["state"].(string)] = m
		if _, ok := m["code"]; ok {
			t.Fatal("Code in der Liste")
		}
		if _, ok := m["code_hash"]; ok {
			t.Fatal("Hash in der Liste")
		}
	}
	used := states["used"]
	usr, _ := used["user"].(map[string]any)
	if usr == nil || usr["id"] != friend.Id || usr["name"] != "Freundin" || usr["email"] != friend.Email() || used["used_at"] == "" {
		t.Fatalf("angenommene Einladung: %v", used)
	}
	if len(usr) != 3 {
		t.Fatalf("mehr als Name/E-Mail des Eingeladenen: %v", usr)
	}
	if states["open"]["id"] != created["id"] {
		t.Fatalf("offene Einladung: %v", states["open"])
	}
	// Abgelaufen nach 14 Tagen
	e.s.Now = func() time.Time { return now.Add(15 * 24 * time.Hour) }
	for _, x := range listOf(t, e, u)["invites"].([]any) {
		m := x.(map[string]any)
		if m["id"] == created["id"] && m["state"] != "expired" {
			t.Fatalf("nach 15 Tagen: %v", m)
		}
	}
	if r := e.do("POST", "/api/invite/revoke", fmt.Sprintf(`{"id":%q}`, created["id"]), u); r.code != http.StatusBadRequest {
		t.Fatalf("abgelaufenen Code widerrufen: %d", r.code)
	}
	if l := listOf(t, e, other); len(l["invites"].([]any)) != 0 {
		t.Fatal("fremde Einladungen in der Liste")
	}
}

func TestResetCodeCreate(t *testing.T) {
	e := setup(t)
	u := legacyUser(t)
	friend := invited(t, e, u)
	stranger := userA(t)
	body := func(id string) string { return fmt.Sprintf(`{"user":%q}`, id) }
	if r := e.do("POST", "/api/invite/reset", body(friend.Id), nil); r.code != http.StatusUnauthorized {
		t.Fatalf("ohne Anmeldung: %d", r.code)
	}
	// Reset-Codes brauchen keine offene Registrierung, aber das Recht und ein eigenes eingeladenes Konto
	if r := e.do("POST", "/api/invite/reset", body(stranger.Id), u); r.code != http.StatusNotFound || errCode(t, r, "user") != "reset_target" {
		t.Fatalf("nicht eingeladenes Konto: %d %s", r.code, r.body)
	}
	if r := e.do("POST", "/api/invite/reset", body(u.Id), u); r.code != http.StatusNotFound {
		t.Fatalf("eigenes Konto: %d", r.code)
	}
	other := legacyUser(t)
	if r := e.do("POST", "/api/invite/reset", body(friend.Id), other); r.code != http.StatusNotFound {
		t.Fatalf("Eingeladene eines anderen: %d", r.code)
	}
	noReset := userA(t)
	mk(t, testApp, "inviters", map[string]any{"user": noReset.Id, "quota": 2, "can_reset": false})
	f2 := invited(t, e, noReset)
	if r := e.do("POST", "/api/invite/reset", body(f2.Id), noReset); r.code != http.StatusForbidden || errCode(t, r, "user") != "reset_forbidden" {
		t.Fatalf("ohne can_reset: %d %s", r.code, r.body)
	}
	r1 := e.do("POST", "/api/invite/reset", body(friend.Id), u)
	if r1.code != http.StatusOK {
		t.Fatalf("Reset-Code: %d %s", r1.code, r1.body)
	}
	m1 := r1.json(t)
	exp, _ := time.Parse(time.RFC3339, m1["expires"].(string))
	if !codePattern.MatchString(m1["code"].(string)) || !exp.Equal(now.Add(30*time.Minute)) {
		t.Fatalf("Antwort: %v", m1)
	}
	e.s.Now = func() time.Time { return now.Add(time.Minute) }
	m2 := e.do("POST", "/api/invite/reset", body(friend.Id), u).json(t)
	first, _ := testApp.FindRecordById("invites", m1["id"].(string))
	if !first.GetBool("revoked") {
		t.Fatal("neuer Reset-Code widerruft den vorigen nicht")
	}
	l := listOf(t, e, u)
	resets := l["resets"].([]any)
	if len(resets) != 1 || resets[0].(map[string]any)["id"] != m2["id"] || resets[0].(map[string]any)["target"] != friend.Id || resets[0].(map[string]any)["state"] != "open" {
		t.Fatalf("Reset-Codes in der Liste: %v", resets)
	}
	// Reset-Codes zählen nicht zum Kontingent
	if l["free"].(float64) != 4 {
		t.Fatalf("frei: %v (nur die angenommene Einladung zählt)", l["free"])
	}
	if n, _ := testApp.CountRecords("invites", dbx.HashExp{"kind": "reset", "revoked": false}); n != 1 {
		t.Fatalf("%d offene Reset-Codes", n)
	}
}

// userA: Konto ab dem Stichtag mit erteilter Einwilligung A (wie nach der Registrierung).
func userA(t *testing.T) *core.Record {
	t.Helper()
	u := newUser(t)
	if err := AppendConsent(testApp, u.Id, "a", true, "a1", PolicyVersion, "register", time.Now()); err != nil {
		t.Fatal(err)
	}
	return u
}

// Ohne Einwilligung A entstehen auch keine Einladungs- und Reset-Codes (Gegenprüfung 24. 12. 2026, Prüfkatalog K11).
func TestInviteNeedsConsent(t *testing.T) {
	e := setup(t)
	e.openInvites()
	u := newUser(t)
	mk(t, testApp, "inviters", map[string]any{"user": u.Id, "quota": 2, "can_reset": true})
	if r := e.create(u); r.code != http.StatusForbidden || errCode(t, r, "consent") != "consent_required" {
		t.Fatalf("Einladen ohne A: %d %s", r.code, r.body)
	}
	if r := e.do("POST", "/api/invite/reset", `{"user":"abcdefghijklmno"}`, u); r.code != http.StatusForbidden || errCode(t, r, "consent") != "consent_required" {
		t.Fatalf("Reset-Code ohne A: %d %s", r.code, r.body)
	}
	if n, _ := testApp.CountRecords("invites"); n != 0 {
		t.Fatalf("%d Codes trotz Sperre", n)
	}
}
