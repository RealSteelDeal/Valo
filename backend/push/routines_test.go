package push

import (
	"encoding/json"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// Schema, API-Regeln und Daten-Migration der Routinen (1796745600–1796745800) gegen die echte Datenbank.

func TestMigrationSchema(t *testing.T) {
	has := func(col string, fields ...string) {
		t.Helper()
		c, err := testApp.FindCollectionByNameOrId(col)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range fields {
			if c.Fields.GetByName(f) == nil {
				t.Fatalf("%s.%s fehlt", col, f)
			}
		}
	}
	has("templates", "format", "archived", "legacy")
	has("exercises", "muscles", "tracking", "archived", "pattern", "primary", "stress", "gear")
	has("set_logs", "seconds", "type", "failure")
	has("cardio_logs", "role")
	has("sessions", "title", "hr_source", "plan_trace")
	has("users", "goal_log", "phase_log", "plates", "coach", "tips", "load_steps", "lift_goals", "body_more", "progress", "onboarding")
	// body_more trägt später auch eigene Messwerte je Tag (P4-3): 1 MB wie body_log.
	users, _ := testApp.FindCollectionByNameOrId("users")
	if f, ok := users.Fields.GetByName("body_more").(*core.JSONField); !ok || f.MaxSize != 1000000 {
		t.Fatalf("users.body_more: JSON mit maxSize 1000000 erwartet, ist %#v", users.Fields.GetByName("body_more"))
	}
	// progress (Erfolge EF-1): Pausen der Serie, Meilensteine; seit der Wochenplanung (20. 12. 2026) Pausen auf den Tag
	// genau mit Abzügen, 40 000 Byte
	if f, ok := users.Fields.GetByName("progress").(*core.JSONField); !ok || f.MaxSize != 40000 {
		t.Fatalf("users.progress: JSON mit maxSize 40000 erwartet, ist %#v", users.Fields.GetByName("progress"))
	}
	// plan_remind: Erinnerung „Woche planen“ (an, Art, Tag, Uhrzeit, festgelegte Woche), 2 kB
	if f, ok := users.Fields.GetByName("plan_remind").(*core.JSONField); !ok || f.MaxSize != 2000 {
		t.Fatalf("users.plan_remind: JSON mit maxSize 2000 erwartet, ist %#v", users.Fields.GetByName("plan_remind"))
	}
	// onboarding (Einfach E7): nur der Stand des Ablaufs, 2 kB.
	if f, ok := users.Fields.GetByName("onboarding").(*core.JSONField); !ok || f.MaxSize != 2000 {
		t.Fatalf("users.onboarding: JSON mit maxSize 2000 erwartet, ist %#v", users.Fields.GetByName("onboarding"))
	}

	values := func(col, field string) []string {
		c, _ := testApp.FindCollectionByNameOrId(col)
		return c.Fields.GetByName(field).(*core.SelectField).Values
	}
	if v := values("cardio_logs", "phase"); !reflect.DeepEqual(v, []string{"aufwaermen", "ausdauer"}) {
		t.Fatalf("cardio_logs.phase muss für alte Clients bei 2 Werten bleiben: %v", v)
	}
	if v := values("cardio_logs", "role"); !reflect.DeepEqual(v, []string{"warm", "main", "cool"}) {
		t.Fatalf("cardio_logs.role: %v", v)
	}
	if v := values("set_logs", "type"); !reflect.DeepEqual(v, []string{"warmup", "drop"}) {
		t.Fatalf("set_logs.type: %v", v)
	}
	if v := values("exercises", "kind"); !slices.Contains(v, "dehnen") || len(v) != 4 {
		t.Fatalf("exercises.kind: %v", v)
	}
	if v := values("exercises", "tracking"); !reflect.DeepEqual(v, []string{"weight_reps", "assisted", "bodyweight", "time"}) {
		t.Fatalf("exercises.tracking: %v", v)
	}
	if v := values("exercises", "pattern"); !reflect.DeepEqual(v, []string{"knie", "huefte", "druck_h", "druck_v", "zug_h", "zug_v", "rumpf", "arm", "schulterpflege", "bein_iso", "cardio", "dehnen"}) {
		t.Fatalf("exercises.pattern: %v", v)
	}
	if v := values("exercises", "primary"); len(v) != 15 || !slices.Contains(v, "ganzkoerper") {
		t.Fatalf("exercises.primary: %v", v)
	}

	global, err := testApp.FindRecordsByFilter("exercises", "user = ''", "", 0, 0)
	if err != nil || len(global) != 132 {
		t.Fatalf("132 globale Übungen erwartet: %d %v", len(global), err)
	}
	by := map[string]*core.Record{}
	for _, e := range global {
		by[e.GetString("key")] = e
	}
	if by["plk"].GetString("tracking") != "time" || by["plk"].GetString("kind") != "kraft" || by["dh_hb"].GetString("kind") != "dehnen" || by["kz"].GetString("tracking") != "assisted" {
		t.Fatal("neue Übungen bzw. Erfassungsart falsch")
	}
	var muscles []string
	if json.Unmarshal([]byte(by["fp"].GetString("muscles")), &muscles) != nil || !reflect.DeepEqual(muscles, []string{"ruecken_oben", "rotatoren", "schultern"}) {
		t.Fatalf("fp.muscles: %v", muscles)
	}
	if by["lz"].GetString("pattern") != "zug_v" || by["hy"].GetString("primary") != "gesaess" {
		t.Fatalf("Traits: lz.pattern %q, hy.primary %q", by["lz"].GetString("pattern"), by["hy"].GetString("primary"))
	}
	var stress []string
	if json.Unmarshal([]byte(by["fp"].GetString("stress")), &stress) != nil || !reflect.DeepEqual(stress, []string{"abd_er"}) {
		t.Fatalf("fp.stress: %v", stress)
	}
	if by["bbm"] == nil || by["bbm"].GetString("pattern") != "bein_iso" || by["bbm"].GetString("primary") != "beinbeuger" {
		t.Fatal("bbm fehlt oder ohne Muster")
	}
	for _, e := range global {
		key := e.GetString("key")
		if e.GetString("primary") == "" {
			t.Fatalf("%s ohne primary", key)
		}
		// Kondition ohne Muster (Katalog 3): kein Vorschlagsplatz, kein unbekannter Select-Wert für alte Clients.
		if noPattern := key == "eg_burpee" || key == "eg_hampelmann"; (e.GetString("pattern") == "") != noPattern {
			t.Fatalf("%s: pattern %q", key, e.GetString("pattern"))
		}
	}
	gear := func(key string) string {
		t.Helper()
		var v any
		raw := by[key].GetString("gear")
		if json.Unmarshal([]byte(raw), &v) != nil {
			t.Fatalf("%s.gear: %q", key, raw)
		}
		out, _ := json.Marshal(v)
		return string(out)
	}
	for key, want := range map[string]string{
		"bp": `["maschine"]`, "gs": `[["kurzhantel","kettlebell"]]`, "lse": `[]`,
		"lh_bank": `["langhantel","bank","rack"]`, "eg_kniebeuge": `[]`, "kh_rdl": `[["kurzhantel","kettlebell"]]`,
	} {
		if got := gear(key); got != want {
			t.Fatalf("%s.gear = %s, erwartet %s", key, got, want)
		}
	}
	if raw := by["warm"].GetString("gear"); raw != "" && raw != "null" {
		t.Fatalf("warm ohne gear erwartet: %q", raw)
	}
	tags := func(key string) []string {
		var v []string
		json.Unmarshal([]byte(by[key].GetString("stress")), &v)
		return v
	}
	if !reflect.DeepEqual(tags("lh_bank"), []string{"wide_press"}) || !slices.Contains(tags("eg_dips"), "dips") || !slices.Contains(tags("eg_pike"), "overhead_press") {
		t.Fatalf("Katalog 3: Belastungen lh_bank %v, eg_dips %v, eg_pike %v", tags("lh_bank"), tags("eg_dips"), tags("eg_pike"))
	}
	if by["kh_farmer"].GetString("tracking") != "time" || by["ba_rudern"].GetString("tracking") != "bodyweight" || by["ba_ar"].GetString("kind") != "schulter" {
		t.Fatal("Katalog 3: Erfassungsart bzw. Art falsch")
	}
	if v := values("cardio_logs", "device"); !slices.Contains(v, "gehen") || !slices.Contains(v, "laufen") || !slices.Contains(v, "laufband") {
		t.Fatalf("cardio_logs.device: %v", v)
	}
	tpls, _ := testApp.FindRecordsByFilter("templates", "user = ''", "sort", 0, 0)
	if len(tpls) != 2 || tpls[0].GetInt("format") != 0 || tpls[1].GetInt("format") != 0 {
		t.Fatal("globale Vorlagen bleiben im Format 1")
	}
}

// plan_trace (Abweichungen vom Plan) ist optional und begrenzt; alte Clients schicken es nicht.
func TestSessionPlanTrace(t *testing.T) {
	setup(t, time.Now())
	me := newUser(t, nil)
	c, _ := testApp.FindCollectionByNameOrId("sessions")
	if f, ok := c.Fields.GetByName("plan_trace").(*core.JSONField); !ok || f.MaxSize != 10000 {
		t.Fatalf("sessions.plan_trace: JSON mit maxSize 10000 erwartet: %#v", c.Fields.GetByName("plan_trace"))
	}
	old := save(t, "sessions", map[string]any{"user": me.Id, "kind": "kraft", "started": time.Now()})
	if raw := old.GetString("plan_trace"); raw != "" && raw != "null" {
		t.Fatalf("ohne Angabe leer: %q", raw)
	}
	trace := map[string]any{"v": 1, "rv": "2026-11-30 10:00:00.000Z", "skip": []string{"prep"}, "swaps": []any{map[string]any{"item": "kraft-bp-0", "from": "bp", "to": "gs"}}}
	s := save(t, "sessions", map[string]any{"user": me.Id, "kind": "kraft", "started": time.Now(), "plan_trace": trace})
	var got map[string]any
	if json.Unmarshal([]byte(s.GetString("plan_trace")), &got) != nil || got["rv"] != "2026-11-30 10:00:00.000Z" {
		t.Fatalf("plan_trace: %s", s.GetString("plan_trace"))
	}
	// Ein Update ohne das Feld (Bearbeiten, Puls-Import) lässt es stehen.
	s.Set("shoulder", 3)
	if err := testApp.Save(s); err != nil {
		t.Fatal(err)
	}
	again, _ := testApp.FindRecordById("sessions", s.Id)
	if again.GetString("plan_trace") != s.GetString("plan_trace") {
		t.Fatal("plan_trace beim Update verloren")
	}
	big := core.NewRecord(c)
	big.Load(map[string]any{"user": me.Id, "kind": "kraft", "started": time.Now(), "plan_trace": map[string]any{"v": 1, "rv": strings.Repeat("x", 10001)}})
	if testApp.Save(big) == nil {
		t.Fatal("plan_trace über maxSize muss abgelehnt werden")
	}
}

// Satztypen sind optional (alte Clients schicken sie nicht), unbekannte Werte lehnt PocketBase ab.
func TestSetLogTypes(t *testing.T) {
	setup(t, time.Now())
	me := newUser(t, nil)
	ex, err := testApp.FindFirstRecordByData("exercises", "key", "bp")
	if err != nil {
		t.Fatal(err)
	}
	s := save(t, "sessions", map[string]any{"user": me.Id, "kind": "kraft", "started": time.Now()})
	old := save(t, "set_logs", map[string]any{"session": s.Id, "exercise": ex.Id, "set_no": 1, "kg": 60, "reps": 12})
	if old.GetString("type") != "" || old.GetBool("failure") {
		t.Fatal("ohne Angabe: Arbeitssatz ohne Versagen")
	}
	save(t, "set_logs", map[string]any{"session": s.Id, "exercise": ex.Id, "set_no": 2, "kg": 45, "reps": 8, "type": "drop", "failure": true, "rpe": 10})
	c, _ := testApp.FindCollectionByNameOrId("set_logs")
	bad := core.NewRecord(c)
	bad.Load(map[string]any{"session": s.Id, "exercise": ex.Id, "set_no": 3, "kg": 20, "reps": 10, "type": "cooldown"})
	if testApp.Save(bad) == nil {
		t.Fatal("unbekannter Satztyp muss abgelehnt werden")
	}
}

func TestRoutineRules(t *testing.T) {
	setup(t, time.Now())
	me := newUser(t, nil)
	other := newUser(t, nil)
	blocks := []map[string]any{{"id": "kraft", "items": []any{}}}
	routine := save(t, "templates", map[string]any{"key": "rtest0001.u." + me.Id, "name": "Kraft A", "kind": "kraft", "user": me.Id, "format": 2, "blocks": blocks})
	oldCopy := save(t, "templates", map[string]any{"key": "gk.u." + me.Id, "name": "Alt", "kind": "kraft", "user": me.Id, "blocks": blocks})
	t.Cleanup(func() { testApp.Delete(routine); testApp.Delete(oldCopy) })

	rule := func(col, which string) *string {
		c, _ := testApp.FindCollectionByNameOrId(col)
		return map[string]*string{"create": c.CreateRule, "update": c.UpdateRule, "delete": c.DeleteRule}[which]
	}
	can := func(r *core.Record, col, which string, auth *core.Record, body map[string]any) bool {
		t.Helper()
		ok, err := testApp.CanAccessRecord(r, &core.RequestInfo{Auth: auth, Body: body}, rule(col, which))
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	check := func(name string, got, want bool) {
		t.Helper()
		if got != want {
			t.Fatalf("%s: %v, erwartet %v", name, got, want)
		}
	}

	check("Routine ohne format ändern (alter Editor)", can(routine, "templates", "update", me, map[string]any{"name": "x"}), false)
	check("Routine mit format 2 ändern", can(routine, "templates", "update", me, map[string]any{"name": "x", "format": 2}), true)
	check("Routine archivieren", can(routine, "templates", "update", me, map[string]any{"archived": true, "format": 2}), true)
	check("Routine einem anderen Konto geben", can(routine, "templates", "update", me, map[string]any{"format": 2, "user": other.Id}), false)
	check("user unverändert mitsenden", can(routine, "templates", "update", me, map[string]any{"format": 2, "user": me.Id}), true)
	check("fremde Routine ändern", can(routine, "templates", "update", other, map[string]any{"format": 2}), false)
	check("Format-1-Kopie mit altem Editor ändern", can(oldCopy, "templates", "update", me, map[string]any{"name": "x"}), true)
	check("Routine löschen", can(routine, "templates", "delete", me, nil), false)
	check("Format-1-Kopie löschen (alter Zurücksetzen-Knopf)", can(oldCopy, "templates", "delete", me, nil), true)

	bp, err := testApp.FindFirstRecordByData("exercises", "key", "bp")
	if err != nil {
		t.Fatal(err)
	}
	mine := save(t, "exercises", map[string]any{"key": "xtest0001.u." + me.Id, "name": "Eigene", "kind": "kraft", "user": me.Id})
	foreign := save(t, "exercises", map[string]any{"key": "xtest0002.u." + other.Id, "name": "Fremde", "kind": "kraft", "user": other.Id})
	check("eigene Übung einem anderen Konto geben", can(mine, "exercises", "update", me, map[string]any{"user": other.Id}), false)
	check("eigene Übung archivieren", can(mine, "exercises", "update", me, map[string]any{"archived": true}), true)

	sess := save(t, "sessions", map[string]any{"user": me.Id, "kind": "kraft", "started": time.Now().UTC()})
	used := save(t, "set_logs", map[string]any{"session": sess.Id, "exercise": mine.Id, "set_no": 1, "kg": 10, "reps": 12})
	t.Cleanup(func() { testApp.Delete(used); testApp.Delete(mine); testApp.Delete(foreign) })
	body := func(ex string) map[string]any { return map[string]any{"session": sess.Id, "exercise": ex} }
	check("Satz an globaler Übung", can(used, "set_logs", "create", me, body(bp.Id)), true)
	check("Satz an eigener Übung", can(used, "set_logs", "create", me, body(mine.Id)), true)
	check("Satz an fremder eigener Übung", can(used, "set_logs", "create", me, body(foreign.Id)), false)
	check("Satz ändern ohne Übung", can(used, "set_logs", "update", me, map[string]any{"kg": 20}), true)
	check("Satz auf globale Übung ändern", can(used, "set_logs", "update", me, map[string]any{"exercise": bp.Id}), true)
	check("Satz auf fremde Übung ändern", can(used, "set_logs", "update", me, map[string]any{"exercise": foreign.Id}), false)
	check("Satz in fremde Einheit verschieben (bestehende Regel)", can(used, "set_logs", "update", me, map[string]any{"session": save(t, "sessions", map[string]any{"user": other.Id, "kind": "kraft", "started": time.Now().UTC()}).Id}), false)

	if err := testApp.Delete(mine); err == nil {
		t.Fatal("Löschen einer benutzten Übung muss scheitern (Pflicht-Relation)")
	}

	// PocketBase leert beim Löschen einer Vorlage die optionale Relation sessions.template.
	gone := save(t, "templates", map[string]any{"key": "rtest0002.u." + me.Id, "name": "Weg", "kind": "kraft", "user": me.Id, "blocks": blocks})
	withTpl := save(t, "sessions", map[string]any{"user": me.Id, "kind": "kraft", "template": gone.Id, "title": "Weg", "started": time.Now().UTC()})
	if err := testApp.Delete(gone); err != nil {
		t.Fatal(err)
	}
	if r, err := testApp.FindRecordById("sessions", withTpl.Id); err != nil || r.GetString("template") != "" || r.GetString("title") != "Weg" {
		t.Fatalf("Einheit nach dem Löschen der Vorlage: %v %v", r, err)
	}
}

// Gesundheitsdaten (users.coach) erst, wenn feststeht: Konten liest und ändert nur ihr Besitzer.
func TestUsersPrivate(t *testing.T) {
	setup(t, time.Now())
	a := newUser(t, nil)
	b := newUser(t, nil)
	c, _ := testApp.FindCollectionByNameOrId("users")
	can := func(auth *core.Record, rule *string, body map[string]any) bool {
		t.Helper()
		ok, err := testApp.CanAccessRecord(a, &core.RequestInfo{Auth: auth, Body: body}, rule)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	for name, rule := range map[string]*string{"list": c.ListRule, "view": c.ViewRule, "update": c.UpdateRule} {
		if rule == nil {
			t.Fatalf("%s: Regel fehlt (nur Superuser), erwartet Besitzer-Regel", name)
		}
		if !can(a, rule, nil) {
			t.Fatalf("%s: Besitzer muss dürfen", name)
		}
		if can(b, rule, nil) {
			t.Fatalf("%s: anderes Konto darf nicht", name)
		}
		if can(nil, rule, nil) {
			t.Fatalf("%s: ohne Anmeldung darf niemand", name)
		}
	}
	if can(b, c.UpdateRule, map[string]any{"coach": map[string]any{"v": 1, "restrictions": []any{}}}) {
		t.Fatal("anderes Konto darf coach nicht ändern")
	}
	// Erfolge (EF-1): Pausen der Serie gehören wie das übrige Konto nur dem Besitzer
	pause := map[string]any{"progress": map[string]any{"v": 1, "pauses": []any{map[string]any{"from": "2026-11-30", "to": "2026-12-06", "at": "2026-12-04T10:00:00.000Z"}}}}
	if can(b, c.UpdateRule, pause) || can(nil, c.UpdateRule, pause) {
		t.Fatal("anderes Konto bzw. ohne Anmeldung darf progress nicht ändern")
	}
	if !can(a, c.UpdateRule, pause) {
		t.Fatal("Besitzer muss progress ändern dürfen")
	}
	if can(b, c.UpdateRule, map[string]any{"body_more": map[string]any{"v": 1, "goal": map[string]any{"kg": 76, "start": 82, "from": "2026-12-05", "seen": []any{}}}}) {
		t.Fatal("anderes Konto darf body_more nicht ändern")
	}
	// eigene Messwerte (P4-3) liegen im selben Feld: Definitionen und Tageswerte ändert nur der Besitzer
	moreDefs := map[string]any{"body_more": map[string]any{"v": 1,
		"defs": []any{map[string]any{"key": "uwade01", "label": "Wade", "unit": "cm", "min": 20, "max": 60}},
		"log":  []any{map[string]any{"date": "2026-12-05", "v": map[string]any{"uwade01": 38}}}}}
	if can(b, c.UpdateRule, moreDefs) || can(nil, c.UpdateRule, moreDefs) {
		t.Fatal("anderes Konto bzw. ohne Anmeldung darf eigene Messwerte nicht ändern")
	}
	if !can(a, c.UpdateRule, moreDefs) {
		t.Fatal("Besitzer muss eigene Messwerte ändern dürfen")
	}
	// Stand des Onboardings (Einfach E7) ändert nur der Besitzer; lesen deckt die list/view-Regel oben ab.
	onb := map[string]any{"onboarding": map[string]any{"v": 1, "state": "started", "step": "training", "at": "2026-12-06T10:00:00Z"}}
	if can(b, c.UpdateRule, onb) || can(nil, c.UpdateRule, onb) {
		t.Fatal("anderes Konto bzw. ohne Anmeldung darf onboarding nicht ändern")
	}
	if !can(a, c.UpdateRule, onb) {
		t.Fatal("Besitzer muss onboarding ändern dürfen")
	}
	if f := c.Fields.GetByName("onboarding"); f == nil || f.GetHidden() {
		t.Fatal("users.onboarding fehlt oder ist versteckt")
	}
	// Ende-zu-Ende-Verschlüsselung (1797436800_user_vault.js): Schlüsseldaten, Schalter und verschlüsselte Felder
	// gehören wie das übrige Konto nur dem Besitzer; lesen deckt die list/view-Regel oben für den ganzen Datensatz ab.
	for _, f := range []string{"crypt", "e2e_on", "enc_coach", "enc_profile", "enc_body_log", "enc_body_more", "enc_ex_notes", "enc_tips", "enc_break_notes"} {
		if c.Fields.GetByName(f) == nil {
			t.Fatalf("users.%s fehlt", f)
		}
		if c.Fields.GetByName(f).GetHidden() {
			t.Fatalf("users.%s ist versteckt, der Besitzer muss es lesen", f)
		}
		var v any = map[string]any{"v": 1, "kid": "0123456789abcdef", "iv": "AAAAAAAAAAAAAAAA", "ct": "AAAAAAAAAAAAAAAAAAAAAA"}
		if f == "e2e_on" {
			v = false
		}
		if can(b, c.UpdateRule, map[string]any{f: v}) {
			t.Fatalf("anderes Konto darf %s nicht ändern", f)
		}
		if !can(a, c.UpdateRule, map[string]any{f: v}) {
			t.Fatalf("Besitzer muss %s ändern dürfen (Form prüft der Hook in backend/vault)", f)
		}
	}
	// Anlegen und Löschen nur als Superuser bzw. über eigene Routen (Freunde-Paket, users_auth_hardening).
	if c.CreateRule != nil || c.DeleteRule != nil {
		t.Fatalf("users.createRule/deleteRule = %v/%v, erwartet null", c.CreateRule, c.DeleteRule)
	}
	// Einladungen, Einladungsrecht und Einwilligungsprotokoll: keine API-Regeln, nur Go-Routen.
	for _, name := range []string{"invites", "inviters", "consent_log"} {
		col, err := testApp.FindCollectionByNameOrId(name)
		if err != nil {
			t.Fatalf("%s fehlt", name)
		}
		for _, rule := range []*string{col.ListRule, col.ViewRule, col.CreateRule, col.UpdateRule, col.DeleteRule} {
			if rule != nil {
				t.Fatalf("%s: Regel %q, erwartet null", name, *rule)
			}
		}
	}
}

func TestRoutinesDataMigration(t *testing.T) {
	setup(t, time.Now())
	var m *core.Migration
	for _, x := range core.AppMigrations.Items() {
		if x.File == "1796745800_routines_data.js" {
			m = x
		}
	}
	if m == nil {
		t.Fatal("Migration nicht registriert")
	}
	plan := []map[string]any{{"day": 1, "time": "16:00", "kind": "kraft"}, {"day": 3, "time": "08:00", "kind": "ausdauer"}, {"day": 5, "time": "17:30", "kind": "kraft"}}
	u := newUser(t, map[string]any{"tz": "Europe/Vienna", "rest": false, "plan": plan})
	u.Set("phase_log", []map[string]string{{"phase": "b", "from": "2020-01-06"}})
	if err := testApp.Save(u); err != nil {
		t.Fatal(err)
	}
	plain := newUser(t, nil)
	gk, _ := testApp.FindFirstRecordByData("templates", "key", "gk")
	sess := save(t, "sessions", map[string]any{"user": u.Id, "template": gk.Id, "kind": "kraft", "started": time.Now().UTC()})
	t.Cleanup(func() {
		for _, r := range must(testApp.FindRecordsByFilter("templates", "user = {:a} || user = {:b}", "", 0, 0, dbx.Params{"a": u.Id, "b": plain.Id})) {
			testApp.Delete(r)
		}
	})

	if err := m.Up(testApp); err != nil {
		t.Fatal(err)
	}
	own := func(uid string) map[string]*core.Record {
		out := map[string]*core.Record{}
		for _, r := range must(testApp.FindRecordsByFilter("templates", "user = {:u}", "", 0, 0, dbx.Params{"u": uid})) {
			out[r.GetString("key")] = r
		}
		return out
	}
	mine := own(u.Id)
	kraft, ausdauer := mine["gk.u."+u.Id], mine["mi.u."+u.Id]
	if len(mine) != 2 || kraft == nil || ausdauer == nil || kraft.GetInt("format") != 2 || kraft.GetString("legacy") != `{"created":true}` {
		t.Fatalf("Routinen: %v", mine)
	}
	var blocks []struct {
		ID       string `json:"id"`
		Type     string `json:"type"`
		Optional bool   `json:"optional"`
		Items    []struct {
			ID      string  `json:"id"`
			Sets    float64 `json:"sets"`
			Seconds float64 `json:"seconds"`
		} `json:"items"`
	}
	if err := json.Unmarshal([]byte(kraft.GetString("blocks")), &blocks); err != nil || len(blocks) != 4 {
		t.Fatalf("Blöcke: %v %s", err, kraft.GetString("blocks"))
	}
	if blocks[2].Type != "sets" || blocks[2].Items[0].ID != "kraft-bp-0" || blocks[2].Items[0].Sets != 3 || blocks[3].Items[0].Seconds != 1200 {
		t.Fatalf("Phase b nicht aufgelöst: %+v", blocks)
	}

	fresh := must(testApp.FindRecordById("users", u.Id))
	// zone2 60 = 2 × cardio_min der Phase a; seit 1798819901_cardio_five.js 30 statt 28 (der Test spielt die Migration mit
	// den heutigen Vorlagen nach, live lief sie vorher mit 28)
	if got := fresh.GetString("goal_log"); got != `[{"from":"2000-01-03","kraft":2,"zone2":60},{"from":"2020-01-06","kraft":2,"zone2":40}]` {
		t.Fatalf("goal_log: %s", got)
	}
	set := userSettings(fresh)
	if set.Rest || len(set.Plan) != 3 || set.Plan[0].Routine != kraft.Id || set.Plan[0].Optional || set.Plan[1].Routine != ausdauer.Id || !set.Plan[1].Optional || set.Plan[2].Time != "17:30" {
		t.Fatalf("notify nach der Migration: %+v", set)
	}
	if s := userSettings(must(testApp.FindRecordById("users", plain.Id))); len(s.Plan) != 3 || s.Plan[2].Routine != own(plain.Id)["gk.u."+plain.Id].Id {
		t.Fatalf("Standardplan mit Routine: %+v", s.Plan)
	}
	// Titel = Name der Vorlage; seit 1798819801_routine_names.js heißt sie „Ganzkörper · Kraft“ (vorher „· Krafttag“)
	if title := must(testApp.FindRecordById("sessions", sess.Id)).GetString("title"); title != gk.GetString("name") {
		t.Fatalf("Titel: %q", title)
	}

	if err := m.Down(testApp); err != nil {
		t.Fatal(err)
	}
	if n := len(own(u.Id)) + len(own(plain.Id)); n != 0 {
		t.Fatalf("angelegte Routinen müssen weg sein: %d", n)
	}
	back := must(testApp.FindRecordById("users", u.Id))
	var notify struct {
		Plan []map[string]any `json:"plan"`
	}
	_ = json.Unmarshal([]byte(back.GetString("notify")), &notify)
	if !reflect.DeepEqual(notify.Plan, []map[string]any{{"day": 1.0, "time": "16:00", "kind": "kraft"}, {"day": 3.0, "time": "08:00", "kind": "ausdauer"}, {"day": 5.0, "time": "17:30", "kind": "kraft"}}) {
		t.Fatalf("notify nach down: %v", notify.Plan)
	}
	if g := back.GetString("goal_log"); g != "null" && g != "" {
		t.Fatalf("goal_log nach down: %s", g)
	}
	if n := must(testApp.FindRecordById("users", plain.Id)).GetString("notify"); n != "null" && n != "" {
		t.Fatalf("ergänzter Standardplan nach down: %s", n)
	}
	if title := must(testApp.FindRecordById("sessions", sess.Id)).GetString("title"); title != "" {
		t.Fatalf("Titel nach down: %q", title)
	}
}

func must[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}
