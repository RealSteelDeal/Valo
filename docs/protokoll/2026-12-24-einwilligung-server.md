# Einwilligung und Konto am Server (24. 12. 2026)

Auftrag: Lukas hat am 24. 12. 2026 die Reihenfolge der nächsten Pakete freigegeben („in der Reihenfolge und alle umsetzen“). Paket 1 schließt drei Punkte aus dem [Abgleich Code und Doku](2026-12-23-doku-abgleich.md) und einen aus der [Prüfung Server](2026-12-23-pruefung-server.md) (N5).

## Inventar

Alle Wege, auf denen ein angemeldetes Konto am Server etwas anlegt oder ändert (jeder gegen „prüft Einwilligung A“ gehalten):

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
| `/api/invite`, `/api/invite/reset` | **frei** | gesperrt (aus der Gegenprüfung) |
| `/api/account/consent`, `/delete`, `/reset`, `/api/invite/revoke` | frei | frei (Einwilligung selbst, Löschen, Anmeldung, Widerrufen) |
| PocketBase-Routen für `users` (`request-password-reset`, `confirm-*`, `request-verification`, `request-email-change`) | frei | frei (Anmeldung; legen keine Kontodaten an) |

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

Dasselbe gilt für den Link aus einer Mail (PocketBase `confirm-password-reset`, möglich seit SMTP eingetragen ist): ein Hook entfernt die Passkeys, nachdem das neue Passwort gespeichert ist (aus der Gegenprüfung).

Nicht geändert: „Passwort ändern“ in den Einstellungen (mit altem Passwort) lässt Passkeys stehen. Setzt der Betreiber im Dashboard ein Passwort, bleiben sie ebenfalls (Backlog). Die Zeile im Sheet steht auch bei Konten ohne Passkey; der Browser kann einen entfernten Passkey weiter anbieten, die Anmeldung damit meldet dann den bekannten Text für einen unbekannten Passkey.

## 3 „Was gespeichert wird“, Fassung 21

Ergänzt nach dem Export (`exportFields` in `backend/account/export.go`), je Angabe eine Kategorie. Der Text nennt damit die Angaben aus dem Abgleich und die größeren Lücken aus der Gegenprüfung, nicht jedes Feld; die Feinheiten stehen im Backlog.

| Angabe | Kategorie |
| --- | --- |
| `users.onboarding` | Konto |
| `inviters`, `invites` | Konto |
| `users.goal_log` | Trainings |
| `users.plates`, `users.load_steps` | Trainings |
| `hr_keys`, `hr_imports` (Zeitraum, Anzahl, Quelle) | Körper und Puls |
| `push_subscriptions.origin`, `failures` | Mitteilungen |
| `users.notify` (Schalter, Zeitzone), `users.remind_lead` | Mitteilungen |
| `users.crypt` (verpackter Schlüssel), `inviters.can_reset`, `invites.target` | Konto |
| Beginn und Ende der Einheit, Gerätewerte in `cardio_logs` | Trainings |
| `users.ex_notes`, `users.tips` | Trainingsprofil |

Dazu der Mailversand: Der Server kann seit dem 14. 12. 2026 Mails schicken (Passwort zurücksetzen, Adresse bestätigen oder ändern über die PocketBase-Routen); der Mail-Dienst des Betreibers steht jetzt bei den Empfängern. Keine neuen Daten, die Einwilligungstexte a1, a2 und b1 bleiben wortgleich. Die App fragt wegen der neuen Fassung einmal neu.

## Gegenprüfung (unabhängig, Subagent)

9 Funde, keiner hoch. Behoben: Zurücksetzen per Mail ließ Passkeys stehen (Hook); „jede gespeicherte Angabe“ stimmte nicht (größere Lücken ergänzt, Aussage zurückgenommen, Rest im Backlog); Einladungs- und Reset-Codes entstanden ohne Prüfung von A; „Prüfwert“ war ein zweites Wort für „Hash“; Mail-Dienst ohne „als Auftragsverarbeiter“; veraltete Kommentare (`jsonChanged`, `ConsentOK`, Mock), K11 vor K10. Bewusst gelassen: Der Mock kennt die Push- und Passkey-Routen nicht (Backlog, Paket G); `meta.passkeys_removed` liest die App noch nicht.

## Prüfungen

- `go vet ./...`, `go test ./...` grün (neu: `TestSubscribeAndScheduleNeedConsent`, `TestRegisterNeedsConsent`, Erweiterungen in `TestConsentGuardDashboardAccount` und `TestAccountResetFlow`).
- Unit-Tests der Web-App grün (neu: „Fassung 21“ in `consentText.test.js`, prüft jede Ergänzung am Wortlaut und dass `reset.go` die Passkeys löscht).
- `npm run lint`, `npm run check`, `npm run build` grün; E2E in Chromium für die berührten Specs (Freunde, Datenschutz, Willkommen, Trainingsprofil, Pausengrund, Konto, Passkey, Verschlüsselung, Registrieren, Katalog, Fotos: 127 Tests grün); den vollen Lauf mit WebKit macht die CI.
- Smoke-Schritt „Grenzen“: ohne A Push-Abo, Passkey und Name je 403 (die drei Zeilen liefen in der Gegenprüfung gegen den lokal gebauten Server).
- Neu aus der Gegenprüfung: `TestMailResetRemovesPasskeys`, `TestInviteNeedsConsent`.

iOS: nichts Natives nötig. Die iPhone-App nutzt weder Web Push noch Passkeys; die Sperre am Konto trifft nur Konten ab dem Stichtag ohne A, die die App ohnehin vor dem Pflichtbildschirm hält. Die alte App des Betreibers ist ein Bestandskonto und bleibt frei.
