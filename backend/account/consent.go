package account

import (
	"net/http"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Einwilligungen (docs/konzepte/freunde.md 3.6, D6–D9): A = Trainings-, Körper- und Pulsdaten (Pflicht für neue
// Konten, ab F6 durchgesetzt), B = Einschränkungen und ärztliche Klärung (freiwillig). Das Protokoll wird nur
// angehängt; der Stand ist je Art der jüngste Eintrag.

const consentLimit = 20 // Einträge je Konto und Stunde (G)

// consentTexts: Kennung des Wortlauts → Art. Gleiche Liste wie CONSENT_TEXTS in web/src/lib/consent.js (Test).
var consentTexts = map[string]string{"a1": "a", "a2": "a", "b1": "b"}

// clientSources: Quellen, die die App über die Route schreibt. „register“ schreibt nur die Registrierung (F8).
var clientSources = map[string]bool{"onboarding": true, "settings": true, "policy": true}

type ConsentEntry struct {
	Given  bool   `json:"given"`
	Text   string `json:"text"`
	Policy int    `json:"policy"`
	Source string `json:"source"`
	At     string `json:"at"`
}

type ConsentState struct {
	Policy int           `json:"policy"` // aktuelle Fassung der Datenschutzerklärung
	A      *ConsentEntry `json:"a"`
	B      *ConsentEntry `json:"b"`
}

func (s *Service) ConsentState(userID string) (ConsentState, error) {
	st := ConsentState{Policy: PolicyVersion}
	for _, kind := range []string{"a", "b"} {
		list, err := s.app.FindRecordsByFilter("consent_log", "user = {:u} && kind = {:k}", "-at,-created", 1, 0,
			dbx.Params{"u": userID, "k": kind})
		if err != nil {
			return st, err
		}
		if len(list) == 0 {
			continue
		}
		r := list[0]
		entry := &ConsentEntry{
			Given:  r.GetBool("given"),
			Text:   r.GetString("text"),
			Policy: r.GetInt("policy"),
			Source: r.GetString("source"),
			At:     r.GetDateTime("at").Time().UTC().Format(time.RFC3339),
		}
		if kind == "a" {
			st.A = entry
		} else {
			st.B = entry
		}
	}
	return st, nil
}

// AppendConsent hängt einen Eintrag mit Serverzeit an (app = Transaktion der Registrierung bzw. die App).
func AppendConsent(app core.App, userID, kind string, given bool, text string, policy int, source string, at time.Time) error {
	c, err := app.FindCachedCollectionByNameOrId("consent_log")
	if err != nil {
		return err
	}
	r := core.NewRecord(c)
	r.Set("user", userID)
	r.Set("kind", kind)
	r.Set("given", given)
	r.Set("text", text)
	r.Set("policy", policy)
	r.Set("source", source)
	dt, err := types.ParseDateTime(at.UTC())
	if err != nil {
		return err
	}
	r.Set("at", dt)
	return app.Save(r)
}

func (s *Service) handleConsentGet(e *core.RequestEvent) error {
	st, err := s.ConsentState(e.Auth.Id)
	if err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, st)
}

// policyCode prüft die Fassung einer Einwilligung: nur die aktuelle wird angenommen. Eine ältere (z. B. von einer
// noch nicht aktualisierten iPhone-App) würde sonst als jüngster Eintrag eine schon erteilte neuere Fassung
// überdecken und den Stand auf „outdated“ zurückwerfen (D9). "" = gültig.
func policyCode(policy, current int) string {
	switch {
	case policy < 1 || policy > current:
		return "consent_policy"
	case policy < current:
		return "consent_policy_outdated"
	}
	return ""
}

type consentInput struct {
	Kind   string `json:"kind"`
	Given  *bool  `json:"given"`
	Text   string `json:"text"`
	Policy int    `json:"policy"`
	Source string `json:"source"`
}

func (s *Service) handleConsentPost(e *core.RequestEvent) error {
	if !s.consentHits.Allow(e.Auth.Id, s.Now()) {
		return e.TooManyRequestsError("Zu viele Anfragen – in ein paar Minuten noch einmal versuchen.", nil)
	}
	var in consentInput
	if err := e.BindBody(&in); err != nil {
		return e.BadRequestError("Anfrage unlesbar", nil)
	}
	switch {
	case in.Kind != "a" && in.Kind != "b":
		return badField(e, "kind", "consent_kind", "Unbekannte Einwilligung.")
	case in.Given == nil:
		return badField(e, "given", "consent_given", "Angabe fehlt, ob eingewilligt wird.")
	case consentTexts[in.Text] != in.Kind:
		return badField(e, "text", "consent_text", "Unbekannter Wortlaut der Einwilligung.")
	case policyCode(in.Policy, PolicyVersion) != "":
		code := policyCode(in.Policy, PolicyVersion)
		msg := "Unbekannte Fassung der Datenschutzerklärung."
		if code == "consent_policy_outdated" {
			msg = "Die Datenschutzerklärung ist inzwischen neu – bitte die App aktualisieren."
		}
		return badField(e, "policy", code, msg)
	case !clientSources[in.Source]:
		return badField(e, "source", "consent_source", "Unbekannte Herkunft der Einwilligung.")
	case in.Kind == "a" && !*in.Given:
		// Widerruf von A = Konto löschen (Art. 7 Abs. 3; 3.2): ohne A speichert die App nichts.
		return badField(e, "given", "consent_a_revoke", "Diese Einwilligung widerrufst du, indem du dein Konto löschst.")
	}

	st, err := s.ConsentState(e.Auth.Id)
	if err != nil {
		return e.InternalServerError("", err)
	}
	last := st.A
	if in.Kind == "b" {
		last = st.B
	}
	// Gleicher Stand wie zuletzt: nichts anhängen (der erste Eintrag ist der Nachweis, G).
	if last == nil || last.Given != *in.Given || last.Text != in.Text || last.Policy != in.Policy {
		if err := AppendConsent(s.app, e.Auth.Id, in.Kind, *in.Given, in.Text, in.Policy, in.Source, s.Now()); err != nil {
			return e.InternalServerError("", err)
		}
		if st, err = s.ConsentState(e.Auth.Id); err != nil {
			return e.InternalServerError("", err)
		}
	}
	return e.JSON(http.StatusOK, st)
}
