# Einwilligung und Konto am Server (24. 12. 2026)

Auftrag: Lukas hat am 24. 12. 2026 die Reihenfolge der nächsten Pakete freigegeben („in der Reihenfolge und alle umsetzen“). Paket 1 schließt drei Punkte aus dem [Abgleich Code und Doku](2026-12-23-doku-abgleich.md) und einen aus der [Prüfung Server](2026-12-23-pruefung-server.md) (N5).

## Inventar

Alle Wege, auf denen ein angemeldetes Konto am Server etwas anlegt oder ändert (16 Wege, jeder gegen „prüft Einwilligung A“ gehalten):

| Weg | vorher | jetzt |
| --- | --- | --- |
| Records-API `sessions`, `set_logs`, `cardio_logs`, `templates`, `exercises`, `activities`, `body_photos` (auch Batch) | gesperrt | unverändert |
| Records-API `users`, JSON-Felder | gesperrt | unverändert |
| Records-API `users`, Name, `remind_lead`, `e2e_on` | **frei** | gesperrt |
| Records-API `users`, Passwort, E-Mail, `emailVisibility` | frei | frei (Anmeldung) |
| `/api/push/subscribe`, `/api/push/schedule` | **frei** | gesperrt |
| `/api/push/unsubscribe`, `/cancel`, `/test` | frei | frei (legt nichts Neues an) |
| `/api/passkey/register/begin`, `/finish` | **frei** | gesperrt |
| `/api/passkey/login/*` | frei | frei (Anmelden) |
| `/api/hr/key`, `/api/hr/import` | gesperrt | unverändert |
| `/api/live`, `/api/report` | gesperrt | unverändert |
| `/api/account/consent`, `/delete`, `/reset`, `/api/invite*` | frei | frei (Einwilligung selbst, Löschen, Anmeldung; Einladen braucht ohnehin ein Bestandskonto bzw. `inviters`) |

Bestandskonten (vor dem 4. 12. 2026) und Superuser bleiben überall frei (D10).

## 1 Sperre ohne Einwilligung A

- `backend/account/guard.go`: `accountDataChanged` ersetzt `jsonChanged`. Gesperrt ist jede Änderung am Konto außer an den Anmeldefeldern (`authFields`). Ein neues Feld am Konto ist damit von selbst gesperrt, es braucht keine Liste.
- `backend/push`: `Service.ConsentOK` vor `subscribe` und `schedule`. Das Paket liest die Einwilligungen weiter nie selbst (`TestPushIgnoresConsentAndInvites`), `main.go` reicht `account.ConsentOK` hinein.
- `backend/passkey`: `Service.ConsentOK` vor `register/begin` und `register/finish`.
- Antwort überall 403 mit `data.consent.code = consent_required`, wie die Records-API.
- Mock (`web/tests/helpers/mock-api.js`): `USER_PLAIN` lässt ohne A nur noch Passwort- und E-Mail-Felder durch, wie der Server.

Folgenprüfung: Der Client schickt ohne A keinen dieser Aufrufe (Pflichtbildschirm vor der App; `userField` hält `remind_lead` über `uploadsHeld` zurück; den Namen setzt nur die Registrierung, die A mitbringt; Push und Passkeys liegen in den Einstellungen hinter dem Pflichtbildschirm). Keine weiteren Fundstellen im Client.

## 2 Passkeys nach dem Zurücksetzen

Entscheidung (von der App festgelegt, Empfehlung aus N5): `/api/account/reset` löscht in derselben Transaktion die Passkeys des Kontos. Wer das Passwort zurücksetzen muss, hat die Kontrolle über die Anmeldung womöglich verloren; ein fremder Passkey bliebe sonst gültig. Die Antwort nennt die Anzahl (`meta.passkeys_removed`), das Sheet „Passwort vergessen?“ sagt es vorher: „Andere Geräte werden abgemeldet, Passkeys entfernt.“

Nicht geändert: „Passwort ändern“ in den Einstellungen (mit altem Passwort) lässt Passkeys stehen. Setzt der Betreiber im Dashboard ein Passwort, bleiben sie ebenfalls (Backlog).

## 3 „Was gespeichert wird“, Fassung 21

Ergänzt nach dem Export (`exportFields` in `backend/account/export.go`), je Angabe eine Kategorie:

| Angabe | Kategorie |
| --- | --- |
| `users.onboarding` | Konto |
| `inviters`, `invites` | Konto |
| `users.goal_log` | Trainings |
| `users.plates`, `users.load_steps` | Trainings |
| `hr_keys`, `hr_imports` (Zeitraum, Anzahl, Quelle) | Körper und Puls |
| `push_subscriptions.origin`, `failures` | Mitteilungen |
| `users.notify` (Schalter, Zeitzone), `users.remind_lead` | Mitteilungen |

Dazu der Mailversand: Der Server kann seit dem 14. 12. 2026 Mails schicken (Passwort zurücksetzen, Adresse bestätigen oder ändern über die PocketBase-Routen); der Mail-Dienst des Betreibers steht jetzt bei den Empfängern. Keine neuen Daten, die Einwilligungstexte a1, a2 und b1 bleiben wortgleich. Die App fragt wegen der neuen Fassung einmal neu.

## Prüfungen

- `go vet ./...`, `go test ./...` grün (neu: `TestSubscribeAndScheduleNeedConsent`, `TestRegisterNeedsConsent`, Erweiterungen in `TestConsentGuardDashboardAccount` und `TestAccountResetFlow`).
- Unit-Tests der Web-App grün (neu: „Fassung 21“ in `consentText.test.js`, prüft jede Ergänzung am Wortlaut und dass `reset.go` die Passkeys löscht).
- Smoke-Schritt „Grenzen“: ohne A Push-Abo, Passkey und Name je 403.

iOS: nichts Natives nötig. Die iPhone-App nutzt weder Web Push noch Passkeys; die Sperre am Konto trifft nur Konten ab dem Stichtag ohne A, die die App ohnehin vor dem Pflichtbildschirm hält. Die alte App des Betreibers ist ein Bestandskonto und bleibt frei.
