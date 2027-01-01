# Freunde-Paket – Konzept

Stand 4. 12. 2026. Paketreihenfolge: #29 Plan aktualisieren → Redesign R1–R8 → Übungsmedien → Einfach & Onboarding → **Freunde**.

**Grundlagen**
- Code im Repo (Stand `a49727a` bzw. `0e0c376`, nur gelesen), Faktenliste der Code-Erkundung (lokal mit PocketBase 0.40.6 nachgeprüft).
- Rechtsrahmen (nicht im Repo; Q-, G-Nummern und Abschnitte beziehen sich darauf).
- `freunde-e2e.md` (Verschlüsselung, hier nur zusammengefasst und eingeordnet).
- `einfach-onboarding.md` Abschnitt 4 (Onboarding), Musterbuch „Seiten: Konto & Freunde“ (`design/musterbuch.html` (Abschnitt `p-konto`), `docs/konzepte/design.md` 12.2).

**Spielregeln dieses Dokuments**
- **Keine Rechtsberatung.** Rechtliches stammt nur aus dem Rechtsrahmen, mit dessen Belegen. Was dort offen ist, steht hier als **„mit Fachperson klären“**.
- Technisches ohne Beleg ist **unbelegt** markiert. (G) = Gestaltungsentscheidung, (F) = Faustregel.
- **Der Nutzer entscheidet nichts mehr.** Jede offene Frage ist mit der Empfehlung entschieden (Abschnitt 8). Nutzerhandlungen gibt es nur, wo sie technisch zwingend sind. Sie sind optional/später, und das Paket funktioniert ohne sie (Abschnitt 10).
- Keine Personendaten des Nutzers im Repo, in Texten oder Anfragen. Betreiberangaben kommen zur Laufzeit aus Umgebungswerten des Containers.

---

## 1 Kurzfazit

1. **Annahme: Die DSGVO gilt.** Die Haushaltsausnahme greift nicht sicher. ErwGr 18 Satz 3 erfasst, wer „die Instrumente … bereitstellen“ ist [Q2]. Die Ausnahme ist „restriktiv auszulegen“ [Q3 Rn 124]. Ob ein privater Betreiber für Freunde darunter fällt, ist unbelegt → mit Fachperson klären.
2. **Konten nur auf Einladung.** Ein Code gilt einmal, 14 Tage lang, und zählt gegen ein Kontingent. `users.createRule` bleibt `null`, `signup_test.go` und die Signup-Prüfung im Smoke-Test bleiben unverändert. Ein Konto entsteht nur über eine eigene Go-Route, die den Code einlöst. Begründung: Nach Q3 Rn 124 zählt, ob der Kreis „von Vornherein absehbar ist und nicht etwa durch Teilen exponentiell vergrößert werden könnte“.
3. **Zwei Einwilligungen nach Art. 9 Abs. 2 lit. a [Q16]**, jede mit eigenem, leerem Häkchen:
   - **A** ist Pflicht für das Konto und wird bei der Registrierung erteilt. Sie deckt Trainings-, Körper- und Pulsdaten.
   - **B** ist freiwillig und wird direkt vor dem Onboarding-Schritt „Gesundheit“ erteilt. Sie deckt Einschränkungen und ärztliche Klärung.
   - Beide werden serverseitig als nicht änderbares Protokoll geführt (Nachweis nach Art. 7 Abs. 1 [Q18]).
4. **Rechte der Betroffenen in der App:**
   - Datenschutzseite (Art. 12/13), öffentlich erreichbar
   - JSON-Export (Art. 20 [Q21])
   - Konto löschen in einer Transaktion (Art. 17 [Q17]); behebt nebenbei den nachgeprüften Fehler, dass Konten mit eigenen Übungen samt Sätzen nicht löschbar sind
   - Widerruf von B mit einem Schalter
5. **Ohne SMTP voll funktionsfähig:**
   - „Passwort ändern“ mit dem alten Passwort.
   - „Passwort vergessen“ über einen **Reset-Code**, den der Betreiber in der App erzeugt (kein Dashboard nötig).
   - Mail-Reset und E-Mail-Wechsel kommen später, sobald SMTP gesetzt ist (optional).
6. **E2E Stufe 1 muss vor der ersten Einladung fertig sein** (`freunde-e2e.md`): `coach`, `profile`, `body_log`, `ex_notes` und `tips` werden nur verschlüsselt am Server gespeichert. Für neue Konten gilt das zwingend, für das Bestandskonto ist es optional. Stufe 2 (Einheiten-Puls, Schulterwert, Notiz) folgt später.
7. **Einladen bleibt gesperrt, bis die Betreiberangaben gesetzt sind** (Name, Kontakt, Ort als Umgebungswerte). Alles andere läuft sofort. Die Werte setzt der ausrollende Agent über den Hostinger-Connector, wenn er sie dort findet; sonst ist es eine optionale Nutzerhandlung.
8. **Umfang:** PR-Schnitte F0–F8 (F5 entfällt als Nummer, dort liegen die E2E-Schnitte F-E0–F-E5 aus `freunde-e2e.md`). F9 Mail kam am 1. 1. 2027 dazu, F-E6 später optional. Die Einladung (F8) wird als letzter Schnitt freigeschaltet.

---

## 2 Umfang und Nicht-Umfang

**Im Paket**
- Einladung per Code durch Konten mit Kontingent; Betreiber standardmäßig mit 5 (G), Freunde mit 0
- Registrierung nur mit gültigem Code (Go-Route), danach direkt angemeldet und ins Onboarding (`/willkommen`, Einfach E7)
- Login mit „Einladungscode? Konto anlegen“ und „Passwort vergessen?“
- Passwort ändern; Passwort vergessen per Reset-Code
- Einwilligung A/B mit Protokoll; Widerruf B; erneut fragen bei geänderter Erklärung
- Seiten `/datenschutz` und `/ueber` (öffentlich, vorgerendert) samt Liste der Gerätespeicher (`storageInfo.js`)
- JSON-Export „alles von mir“
- Konto löschen (Go-Route mit Passwort, Transaktion, Gerät danach leer)
- E2E Stufe 1 (eigene Schnitte F-E0–F-E5, Inhalt in `freunde-e2e.md`)
- Härtung:
  - echte Client-IP hinter Caddy (`trustedProxy`), Voraussetzung für jedes Limit je IP
  - Rate-Limit beim Login
  - `authAlert` aus
  - `users.deleteRule = null` (Löschen nur über die eigene Route)
  - Passwort mindestens 10 Zeichen
  - Codes als HMAC mit Server-Geheimnis
  - Backups mit fester Aufbewahrung, Lösch-Liste außerhalb der Sicherungen
  - Schutz vor Datenverlust beim Kontowechsel am selben Gerät
  - „Schulter Ø“ nicht mehr in Mitteilungen neuer Konten
- Nicht öffentliche Vorlagen in `docs/datenschutz/`: Verarbeitungsverzeichnis, Ablauf bei Datenpannen, Checkliste Art. 32 lit. d, Wiederherstellungstest

**Nicht im Paket**
- Etwas teilen oder sehen zwischen Freunden: Freunde sehen nichts voneinander (G, Art. 25 [Q23])
- Offene Selbstregistrierung
- OAuth, OTP, MFA
- Avatar-Upload (`avatar` bleibt ungenutzt)
- QR-Code für Einladungen (später, eigene gepinnte Abhängigkeit, G)
- E2E Stufe 2 (F-E6, später)
- TestFlight für Freunde (optional später; Freunde nutzen die Web-App bzw. PWA)
- Rechtstexte als geprüfte Endfassung: Hier stehen technisch richtige Entwürfe, die Prüfung durch eine Fachperson empfiehlt Abschnitt 10

---

## 3 Abläufe

### 3.1 Einladung

**Wer darf einladen** (G)
- Das Kontingent liegt in der neuen Collection `inviters` (`user`, `quota` 0–20, `can_reset`). Sie hat keine API-Regeln; der Superuser pflegt sie im Dashboard.
- Fehlt der Eintrag, gelten Vorgaben:
  - Bestandskonto (`created` vor 2026-12-04T00:00:00Z, gleiche Grenze wie `LEGACY_BEFORE`): `quota 5`, `can_reset true`.
  - Neue Konten: `quota 0`, `can_reset false`.
- Dadurch braucht es weder eine Datenmigration noch eine Handlung des Nutzers. Das Einladungsrecht setzt nach Q3 Rn 124 der Superuser bzw. die Vorgabe, nie das Konto selbst.
- Gezählt werden angenommene **und** offene Codes, nur mit `kind = invite`. Reset-Codes (3.5) liegen in derselben Collection und zählen nie. Abgelaufene oder widerrufene, nicht eingelöste Codes geben das Kontingent zurück.

**Sperre:** „Freunde einladen“ ist gesperrt, solange `GET /api/about` meldet, dass `operator_ok = false` ist. Grund in der Zeile: „Erst wenn die Betreiberangaben für die Datenschutzerklärung hinterlegt sind.“

**Ablauf** (Einstellungen → Konto → Freunde → „Freund einladen“, nur online)
1. `POST /api/invite` (angemeldet) prüft Kontingent und `operator_ok` und erzeugt einen Code:
   - 8 Zeichen aus `23456789ABCDEFGHJKMNPQRSTVWXYZ` (30 Zeichen, ohne 0/O, 1/I/L, U; etwa 39 bit, G)
   - Anzeige `XXXX-XXXX`
   - gespeichert nur als HMAC-SHA-256 mit Server-Geheimnis („Pepper“, 5.2), dazu `expires` = jetzt + 14 Tage. Ein ungesalzenes SHA-256 wie bei `hr_keys` reicht hier nicht: Bei rund 39 bit rechnet, wer eine Datenbankkopie oder Sicherung hat, alle Kandidaten nach und löst offene Einladungen bzw. Reset-Codes ein. `hr_keys` haben genug Zufall.
2. Die Antwort enthält den Code im Klartext genau **einmal**. Musterbuch-Screen: Code groß in Zahlenschrift, `aria-label` Zeichen für Zeichen, „Gültig bis … · einmal verwendbar“, „Kopieren“ (Toast 2 s), „Teilen“ (Web Share API, ohne Abhängigkeit), Zähler „n Einladungen frei“, Satz „Ihr seht gegenseitig nichts“.
3. Geteilt wird Text plus Link `https://<host>/registrieren#code=XXXX-XXXX`.
   - Der Code steht im **Fragment**. Er erreicht so weder Server-Logs noch Caddy (G).
   - Im Browserverlauf, in der Verlaufs-/Tab-Synchronisation und in Lesezeichen bliebe er aber stehen. Deshalb liest `/registrieren` ihn beim Laden und entfernt ihn sofort mit `history.replaceState` (3.2).
   - Ein QR-Code entfällt vorerst; das weicht vom Musterbuch ab (siehe 8).
4. Liste „Deine Einladungen“ (`GET /api/invite/list`, Einladungen und Reset-Codes getrennt ausgewiesen): offen (bis …, „Widerrufen“), angenommen (Name bzw. E-Mail des Kontos, Datum), abgelaufen.
   - Der Code selbst ist nicht mehr abrufbar (nur Hash). Wer ihn verloren hat, widerruft und erzeugt einen neuen.
   - Von angenommenen Konten sieht der Einladende **nur** Name/E-Mail und Datum, keine Trainingsdaten (G).

### 3.2 Registrierung (nur mit Code)

Einstieg: Link aus der Einladung, oder Login → „Einladungscode? Konto anlegen“ → `/registrieren`.

0. **Vorher (D24):** Hat `tl-owner` auf diesem Gerät noch Wartendes (3.3), zeigt `/registrieren` zuerst das Sheet aus 3.3, **bevor** `redeem` gesendet wird. Das neue Konto ist immer ein anderes Konto.
1. **Code**
   - Kommt der Code aus dem Fragment `#code=`, übernimmt die Seite ihn ins Feld und entfernt ihn sofort mit `history.replaceState` aus der Adresse.
   - Feld mit automatischen Großbuchstaben; Leerzeichen und Bindestriche werden ignoriert.
   - `POST /api/invite/check` → `{ ok, inviter, expires }` bzw. Feldfehler „Code nicht gefunden oder schon verwendet“ oder „Code ist abgelaufen“.
   - Rate-Limit je IP, siehe 5.3.
2. **Formular** „Einladung von <Name> · gültig bis …“
   - Name optional („Für die Begrüßung. Wer dich eingeladen hat und wen du einlädst, sieht ihn.“, Prüfung 23. 12. 2026 U-001, vorher „Nur für die Begrüßung“; Datenminimierung, Art. 25 [Q23])
   - E-Mail (`autocomplete="email"`)
   - Passwort mindestens 10 Zeichen (`new-password`, mit Anzeigen-Knopf)
   - Kurzinfo in drei Punkten mit Icon und Link „Datenschutzerklärung“ (öffnet `/datenschutz` im selben Tab, Formular bleibt über `sessionStorage` erhalten, G)
   - Entwurf `tl-reg-draft` (`sessionStorage`): Code, Name, E-Mail, nie das Passwort. Gelöscht nach erfolgreichem `redeem` und bei „Abbrechen“; sonst endet er mit dem Tab.
   - **Häkchen A** (leer): „Ich willige ein, dass meine Trainingsdaten (Einheiten, Sätze, Ausdauer, Schulterwert), Körperdaten (Gewicht, Maße, Körperprofil) und Pulswerte in dieser App gespeichert und für Trainingslog, Auswertung, Planvorschläge und Tipps verarbeitet werden. Diese Angaben können Gesundheitsdaten sein.“
   - Darunter, vor dem Absenden (Art. 7 Abs. 3 [Q18]): „Du kannst diese Einwilligung jederzeit widerrufen, indem du dein Konto löschst. Was bis dahin verarbeitet wurde, bleibt rechtmäßig. Konto ab 14 Jahren.“
     - Die Altersangabe ist (G). DSG § 4 Abs. 4 [G1] nennt 14 Jahre nur für Einwilligungen nach Art. 6 Abs. 1 lit. a bei einem „Angebot von Diensten der Informationsgesellschaft, das einem Kind direkt gemacht wird“. A stützt sich auf Art. 9 Abs. 2 lit. a, und ob die App ein solcher Dienst ist, ist offen (Rechtsrahmen 1 d, 3 unbelegt Nr. 7). Ob die Grenze für A und diese App gilt → mit Fachperson klären.
   - „Konto anlegen“ ist gesperrt, solange A fehlt, mit Grund „Ohne Einwilligung kann die App nichts speichern“.
3. **Absenden:** `POST /api/invite/redeem { code, email, password, name?, consent: { a: true, text: 'a1', policy: <POLICY_VERSION> } }`. Eine Transaktion:
   - Code prüfen (Hash, nicht verwendet, nicht abgelaufen, Einladender existiert)
   - Konto als Superuser anlegen
   - Eintrag A in `consent_log` mit Serverzeit
   - Code als verwendet markieren (`used_by`, `used_at`)
   - Antwort wie `authWithPassword` (`apis.RecordAuthResponse`): Die App ist sofort angemeldet.
4. **Fehler:**
   - E-Mail vergeben → Feldfehler mit Knopf „Stattdessen anmelden“
   - Passwort zu kurz
   - Code inzwischen verwendet → zurück zu Schritt 1
   - offline → „Zum Anlegen brauchst du Netz“
5. **Danach:** Token wie in 3.3 erst nach der Prüfung in `pb.authStore` übernehmen, `claimDevice`, dann `/willkommen`. Das neue Konto erfüllt die Auslöser aus Einfach 4.6.

### 3.3 Login

- Wie heute `authWithPassword`, Musterbuch-Zustände (busy, falsches Passwort, offline, Sitzung abgelaufen).
- Neu sind zwei Zeilen: „Einladungscode? Konto anlegen“ und „Passwort vergessen?“, dazu der Satz „Zugang bekommst du von der Person, die dich eingeladen hat“ (Einfach 3.1).
- Links „Datenschutz“ und „Über die App“ unten.
- **Schutz vor Datenverlust auf geteilten Geräten (G):** Heute löscht `claimDevice` bei einem anderen Konto alle `tl-*`-Daten, auch eine nicht hochgeladene Outbox.
  - Problem beim bloßen „Unterbrechen“: `claimDevice` läuft heute erst nach `authWithPassword` (`+page.svelte:143-146`). Dann steht das neue Konto schon in `pb.authStore`, und während ein Sheet wartet, laufen `hrStart` → `syncHrImports` (`+layout.svelte:30-33`), beim Ereignis „online“ `flush()` und `syncUserFields()` (`+layout.svelte:51`). `flush` nimmt die uid aus `pb.authStore` (`outbox.js:70`). Einheiten und Kontofelder des vorigen Kontos landeten so beim neuen Konto.
  - Neu: Anmelden zuerst mit einer eigenen PocketBase-Instanz mit Speicher-AuthStore (`new PocketBase(url, new BaseAuthStore())`, SDK 0.29.0). Dann die uid mit `tl-owner` vergleichen.
  - Gleiches Konto oder nichts Wartendes: Token per `pb.authStore.save(token, record)` übernehmen, weiter wie heute.
  - Anderes Konto mit Wartendem (Outbox, laufende Einheit oder geänderte Kontofelder): Zuerst `GET /api/account/exists?id=<tl-owner>` (3.9). Gibt es das Konto nicht mehr, werden dessen Gerätedaten ohne Rückfrage verworfen (hochladen geht nicht mehr). Sonst Sheet: „Auf diesem Gerät warten noch Daten eines anderen Kontos. Erst mit diesem Konto anmelden, damit sie hochgeladen werden.“ Knöpfe „Abbrechen“ und „Trotzdem verwerfen“ (Sicherheitsfrage).
  - „Abbrechen“ lässt `pb.authStore` leer; der Token der Hilfsinstanz wird verworfen. Erst „Trotzdem verwerfen“ löscht und übernimmt den Token.
  - Die E-Mail des anderen Kontos wird nicht angezeigt.
- **Rate-Limit Login:** PocketBase-Regel `*:auth`, 5 Anfragen je 60 s und IP (G), per Migration (5.3). Wirkt nur je Person, wenn PocketBase die echte Client-IP kennt (`trustedProxy`, 5.3); sonst wäre es ein gemeinsames Limit, und ein Fremder sperrte mit 5 Anfragen je Minute alle Logins.

### 3.4 Passwort ändern

Einstellungen → Konto → Anmeldung → „Passwort ändern“ (Unterseite, nur online):
1. Felder: aktuelles Passwort, neues Passwort (mindestens 10 Zeichen).
   - Zeile: „Deine Passphrase für verschlüsselte Angaben bleibt gleich.“ (`freunde-e2e.md` 7.6)
2. `update(id, { oldPassword, password, passwordConfirm })` → danach sofort `authWithPassword` mit dem neuen Passwort, damit dieses Gerät angemeldet bleibt.
   - PocketBase macht alle anderen Tokens ungültig (nachgeprüft). Andere Geräte bekommen 401 und werden abgemeldet (`+layout.svelte:41`).
3. Erfolg: „Passwort geändert. Andere Geräte werden abgemeldet.“
   - Vorher wird die Outbox hochgeladen (`flush`), damit ein anderes Gerät nichts verliert, das hier wartet. Auf anderen Geräten bleibt Wartendes in deren Outbox und geht nach der neuen Anmeldung hoch: Bei 401 behält das Gerät `tl-*`, solange das Konto noch existiert (3.9 „Andere Geräte“).
4. Fehler: altes Passwort falsch (Feldfehler), zu kurz.

### 3.5 Passwort vergessen

**Weg ohne Mail** (Vorgabe, G)
1. Login → „Passwort vergessen?“ → „Ich habe schon einen Code“ (die einladende Person erzeugt ihn). Felder: E-Mail, Reset-Code, neues Passwort.
2. **Der Betreiber erzeugt den Code** in Konto → Freunde → angenommene Einladung → „Code zum Zurücksetzen“.
   - Erlaubt nur bei `can_reset` und nur für Konten, die er selbst eingeladen hat.
   - Der Code hat dasselbe Format wie der Einladungscode, gilt **30 min** und einmal. Gespeichert wird er in `invites` mit `kind = reset` und `target`.
3. `POST /api/account/reset { email, code, password }`:
   - prüft Hash, Ziel-E-Mail, Ablauf und Verwendung
   - setzt das Passwort (`SetPassword`, `RefreshTokenKey`: alle Geräte abgemeldet) und markiert den Code als verwendet
   - entfernt die Passkeys des Kontos (seit 24. 12. 2026, Prüfung Server N5; die Antwort nennt die Anzahl in `meta.passkeys_removed`, das Sheet sagt es vorher)
   - antwortet mit Token (direkt angemeldet)
   - Rate-Limit wie bei 3.2; zusätzlich je Ziel: Nach 5 Fehlversuchen für eine gefundene E-Mail verfallen deren offene Reset-Codes (5.2)
4. **Grenze:** Der Betreiber kann damit fremde Konten übernehmen. Das kann er heute schon über das Dashboard. Gesundheitsangaben bleiben durch E2E geschützt (Passphrase ≠ Passwort, `freunde-e2e.md` 5.4). Die Datenschutzseite sagt es offen.
5. **Rückfall:** Der Superuser setzt im Dashboard `/_/` ein Passwort. Die Passkeys des Kontos fallen dabei weg (seit 29. 12. 2026).

**Mit Mail (F9, gebaut am 1. 1. 2027):**
- Das Sheet beginnt mit der E-Mail und „Code schicken“; der Code hat dasselbe Format wie oben, gilt 30 min und geht über dieselbe Route `/api/account/reset`. „Ich habe schon einen Code“ führt direkt zur Eingabe (Code der einladenden Person oder App nach dem Blick ins Postfach neu geladen), „Kein Zugriff auf diese E-Mail?“ nennt die einladende Person und den Betreiber.
- `POST /api/account/reset/mail { email }` verrät nie, ob es das Konto gibt: gleiche Antwort, gleiche Grenzen (5 je Adresse, 10 je IP, 100 insgesamt je Stunde, G), Suche und Versand erst nach der Antwort.
- Code statt Link (G): Ein Link aus der Mail öffnet am iPhone Safari statt der installierten App. Eine Seite `/passwort-neu` entfällt; die Link-Routen von PocketBase (Passwort zurücksetzen, Adresse bestätigen) gibt es nur noch für Superuser.
- Protokoll `../protokoll/2027-01-01-passwort-per-mail.md`. E-Mail ändern ebenfalls mit Code (`/api/account/email`), Protokoll `../protokoll/2027-01-01-email-aendern.md`.

### 3.6 Einwilligung und Information im Onboarding

Zusammenspiel mit Einfach 4.3:

| Konto | Ort von A | Ort von B | Sperren |
|---|---|---|---|
| eingeladen (neu) | Registrierung (3.2) | eigener Bildschirm **„5b Gesundheitsangaben“** direkt vor Schritt 6 „Gesundheit“ | ohne B entfällt Schritt 6; Trainingsprofil → Einschränkungen und „Ärztlich klären“ gesperrt mit Grund und „Einwilligen“ |
| Bestandskonto (Betreiber) | einmal Bildschirm „Deine Daten“ (A und B, beide freiwillig, „Nicht jetzt“) beim ersten Start nach dem Release | dort | keine Sperren (G: Die alte App des Betreibers darf nicht stillstehen) |
| neu, im Dashboard angelegt (nach dem Stichtag, ohne A) | Pflichtbildschirm „Deine Daten“ beim ersten Start, A **ohne** „Nicht jetzt“, dazu „Abmelden“ | wie eingeladen (5b) | bis zur Einwilligung keine Uploads: Outbox und `userField` halten an (statt endlos 403), Eingaben bleiben auf dem Gerät |

- **Einfach-Schritt 2 „Deine Daten“** bleibt nur für Konten ohne A: das Bestandskonto im Neustart (freiwillig) und im Dashboard angelegte neue Konten (Pflicht). Eingeladene Konten überspringen ihn, weil A schon vorliegt.
  - Damit entfällt der Konflikt mit Design 12.2 („Zustimmung“ nach „Über dich“): Für Freunde liegt A vor jeder Eingabe.
- **Kurztexte auf „Deine Daten“** je nach Stand von E2E: Beim Bestandskonto ohne `e2e_on` liegen auch Trainingsprofil, Einschränkungen und Körperdaten unverschlüsselt am Server; der zweite Kernpunkt sagt das (Variante in 6.3), statt Verschlüsselung zu versprechen.
- **Bildschirm 5b (B):**
  - Kurzfassung: was (Einschränkungen nach Bereich und Belastung, ärztliche Klärung), wofür (Übungen meiden bzw. Hinweis im Vorschlag und Plan-Check), wo (verschlüsselt am Konto, siehe 3.10)
  - Link zum Langtext
  - **Häkchen B** leer, die ganze Zeile 44 px hoch: „Ich willige ein, dass meine Angaben zu Einschränkungen und Verletzungen sowie zur ärztlichen Klärung gespeichert und für Planvorschläge, Plan-Check und Hinweise verarbeitet werden.“
  - Satz zum Widerruf: „Widerruf jederzeit unter Einstellungen → Konto → Datenschutz; die Angaben werden dann gelöscht. Was bis dahin verarbeitet wurde, bleibt rechtmäßig.“
  - Knöpfe: „Weiter“ (gesperrt ohne Häkchen, Grund „Ohne Einwilligung überspringen wir die Gesundheitsfragen“) und „Ohne Gesundheitsangaben weiter“
  - Die App funktioniert ohne B (Art. 7 Abs. 4 [Q18]).
- **E2E-Bildschirm 2b „Schutz für deine Angaben“** (`freunde-e2e.md` 7.2) steht bei eingeladenen Konten **vor „Über dich“**, weil schon `profile`/`body_log` verschlüsselt werden. Mit „Später“ bleiben die Angaben nur auf dem Gerät.
- **Speichern:** `POST /api/account/consent { kind: 'a'|'b', given, text, policy }` mit Serverzeit. Das Ergebnis wird lokal in `tl-consent` gespiegelt (Kontodaten).
  - Offline: Die Einwilligung wird nicht vorgemerkt. Bildschirm 5b zeigt „Braucht Netz – du kannst die Gesundheitsfragen später im Trainingsprofil beantworten“ (G).
  - Begründung: Ein Nachweis mit Clientzeit wäre schwach.
- **Ablösung von `onboarding.consent` (Einfach E7):** Ab F6 schreibt die App es nicht mehr. Es bleibt im Schema für alte Clients. Liegt nur `onboarding.consent` vor und kein Protokoll, fragt die App einmal neu.
- **Geänderte Erklärung:** `POLICY_VERSION` (Ganzzahl, Go und Client). Ist der letzte erteilte Eintrag älter, zeigt die App beim nächsten Start einen Bildschirm „Die Datenschutzerklärung hat sich geändert“ mit Liste der Änderungen und Häkchen A (und B, falls erteilt). Kein Server-Block (G), damit alte Clients und die Outbox weiterlaufen.
- **Widerruf B:** Konto → Datenschutz → Schalter „Gesundheitsangaben“ aus.
  1. Sofort lokal am `coach`: `restrictions: []` (entschieden, über `setRestrictions([])`), `medical_clearance` und `legacy_open` löschen, über `saveCoach` (verschlüsselt) hoch. Den Schlüssel `restrictions` **nicht** entfernen: Er gälte dann als „nicht entschieden“ (`restrictionsDecided`, `coach.js:176`), und beim Bestandskonto kämen Rückfall `LEGACY_AVOID` und Vorschlagskarte zurück.
  2. Abgeleitete Spuren in `tips.seen` entfernen, Liste `B_DERIVED_KEYS` in `consent.js` (mit Unit-Test): `clearance` (der Tipp erscheint nur bei `medical_clearance === 'ja'`, `tips.js:341ff`, verrät also die Angabe) und `plan:ask_tag*`. `avoid_tag` ist nicht ausblendbar (`plancheck.js` ohne `hideable`), hat also keinen Eintrag.
  3. Protokolleintrag `b: false`, 5 s Rückgängig (bestehendes Muster).
  4. Ist das Gerät für E2E gesperrt: Sheet mit „Entsperren“ oder „Trainingsprofil komplett zurücksetzen“ (G).
  - Widerruf A = Konto löschen (3.9). Ob der Passwort-Schritt dabei „so einfach wie die Erteilung“ ist (Art. 7 Abs. 3 [Q18]) → mit Fachperson klären.
- **Schutz vor alten Kopien (Strip vor Upload):** Ein zweites Gerät mit veraltetem Stand könnte die Einschränkungen nach einem Widerruf wieder hochladen; der Server kann das bei E2E nicht prüfen.
  - Vor jedem Hochladen von `coach` holt der Client den Einwilligungsstand frisch vom Server (`GET /api/account/consent`; Hochladen braucht ohnehin Netz). Der Spiegel `tl-consent` reicht dafür nicht.
  - Strip gilt nur, wenn der Server-Stand „B nicht erteilt“ belegt: letzter B-Eintrag `given: false`, oder ein Nicht-Bestandskonto ohne erteiltes B. Dann wie Widerruf Schritt 1: `restrictions: []`, `medical_clearance` und `legacy_open` löschen (nur, wenn etwas davon gesetzt ist).
  - **Bestandskonto ohne B-Eintrag** („Nicht jetzt“, alte iPhone-App): `coach` bleibt unverändert, samt Einschränkungen, Entscheidung und `legacy_open` (keine Sperren, D10).
  - Ist der Stand unbekannt (Anfrage scheitert), wird `coach` in diesem Durchgang gar nicht hochgeladen und bleibt wartend. `coach` wird als Ganzes ersetzt; ein Upload „ohne die Felder“ würde sie am Server löschen.
  - Tests in `consent.test.js`: veralteter `tl-consent` mit „B erteilt“, Server sagt `b: false` → keine Einschränkungen hoch; Bestandskonto mit „Nicht jetzt“ behält Einschränkungen und Entscheidung; Stand unbekannt → kein Upload. E2E-Fall in `coach.spec.js`.
- **Server-Sperre ohne A (G, Sicherheitsnetz, erst mit F6):** Ein Go-Hook weist für Nicht-Bestandskonten ohne erteilte A jedes Anlegen und Ändern in `sessions`, `set_logs`, `cardio_logs`, `templates`, `exercises` und an den JSON-Feldern von `users` mit 403 ab. Seit 24. 12. 2026 gilt die Sperre an `users` für jedes Feld außer den Anmeldefeldern (Passwort, E-Mail), und auch ein neues Push-Abo, eine geplante Mitteilung und ein neuer Passkey brauchen A (Abgleich Code und Doku).
  - Mit Registrierung über die Route tritt der Fall nie ein. Ein im Dashboard angelegtes Konto trifft er; deshalb kommt der Hook erst zusammen mit dem Pflichtbildschirm A (Tabelle oben) in F6, nicht in F1.
  - Der Client sendet ohne A nichts (Outbox und `userField` halten an) und zeigt den Pflichtbildschirm; die 403 des Hooks ist nur das Netz darunter.
  - B ist am Server nicht prüfbar, weil `coach` verschlüsselt ist. Die Sperre für B liegt im Client (siehe oben).

### 3.7 Datenschutzseite und „Über die App“

- **Routen** `/datenschutz` und `/ueber`: vorgerendert, ohne Login, ohne TabBar (`nav.js`), im Service-Worker-Cache.
  - Layout laut Musterbuch: höchstens 65 ch, 17 px / 1,6, eine Zusammenfassung in einem Satz, h1 → h2.
  - Verlinkt von Login, Registrierung, 2/5b, Konto und Einstellungen → „Über die App“.
- **Betreiberangaben zur Laufzeit:** `GET /api/about` (öffentlich) liefert:
  - `operator { name, contact, place }` aus `TL_OPERATOR_NAME`, `TL_OPERATOR_CONTACT`, `TL_OPERATOR_PLACE`
  - `server_location` aus `TL_SERVER_LOCATION`
  - `operator_ok` (alle drei Betreiberwerte gesetzt)
  - `policy` (`POLICY_VERSION`)
  - Backup-Aufbewahrung aus den Einstellungen: Zeitplan und `cronMaxKeep`
  - `host_backup_days` aus `TL_HOST_BACKUP_DAYS`: Aufbewahrung der VM-Sicherungen bzw. Snapshots beim Hoster. Die PB-Sicherungen liegen in `pb_data/backups`, also im selben Volume und damit auch in jeder VM-Sicherung. Ob es solche Sicherungen gibt und wie lange sie bleiben, ist **unbelegt** (10).
  - `ip_header` (true, wenn `trustedProxy.headers` gesetzt ist; für die Prüfung nach dem Deploy, 9)
  - `version` (Commit)

  Fehlen Werte, steht dort „Angaben folgen“; die Seite bleibt erreichbar. Begründung: Art. 13 Abs. 1 lit. a verlangt Name und Kontakt [Q15]; MedienG § 25 Abs. 5 genügen Name und Wohnort bzw. Sitz, falls die Pflicht besteht [G4]. Für die Speicherdauer der Sicherungen gilt die längere der beiden Fristen; fehlt `TL_HOST_BACKUP_DAYS`, steht dort „Angaben folgen“ statt einer zu kurzen Zahl (Art. 13 Abs. 2 lit. a [Q15]).
- **Wo die Umgebungswerte liegen:** `docker-compose.yml` bekommt `environment:` mit `TL_OPERATOR_NAME: ${TL_OPERATOR_NAME:-}` usw. (auch `TL_SERVER_LOCATION`, `TL_HOST_BACKUP_DAYS`, `TL_CODE_PEPPER`). Die Werte selbst stehen in einer `.env` neben der Compose-Datei auf dem VPS, nie im Repo. Ob eine solche `.env` bzw. eine über den Hostinger-Connector gesetzte Umgebung das automatische `docker/trainingslog/update` übersteht, ist **unbelegt**; geprüft wird es nach jedem Deploy über `operator_ok` in `/api/about` (9). Fehlen die Werte, ist nur „Freund einladen“ wieder gesperrt.
- **Inhalt `/datenschutz`** (Entwurf als Svelte-Seite mit Platzhaltern, Text in 6.3):
  1. Wer verantwortlich ist (lit. a)
  2. Was gespeichert wird und wofür: Kategorien A/B, Zwecke einzeln (lit. c); Rechtsgrundlage Art. 9 Abs. 2 lit. a und Art. 6 Abs. 1 lit. a
  3. Verschlüsselung: was nur verschlüsselt am Server liegt und was im Klartext (`freunde-e2e.md` 8, wörtlich übernommen)
  4. Empfänger (lit. e, f):
     - Hoster als Auftragsverarbeiter
     - Push-Dienste der Browserhersteller (stellen Meldungen zu, möglicherweise außerhalb der EU, Auslegung)
     - Apple Health nur bei eigener Aktivierung
     - Kurzbefehl-Import (ob Art. 14 gilt, ist Auslegung [§2.4])
     - keine Weitergabe sonst, keine Analyse, kein Tracking, keine externen Schriften
  5. Speicherdauer (Abs. 2 lit. a):
     - bis zur Löschung durch dich
     - Puls-Rohdaten 14 Tage nach der letzten Änderung
     - Server-Protokolle 5 Tage mit IP (PB-Standard `logs.maxDays 5`, nachgeprüft; die echte IP erst mit `trustedProxy`, 5.3)
     - Sicherungen laut `/api/about` (PocketBase und Hoster, die längere Frist), mit Satz zur Einschränkung bis zum Überschreiben (DSG § 4 Abs. 2 [G1], Auslegung)
     - Liste gelöschter Konto-IDs (ohne E-Mail) so lange wie die älteste Sicherung plus 7 Tage (3.9)
  6. Deine Rechte (Abs. 2 lit. b–d): Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch, Übertragbarkeit, Widerruf, Beschwerde bei der Datenschutzbehörde; je Recht der Weg in der App (Export, Bearbeiten, Konto löschen, Schalter B)
  7. Auf deinem Gerät (TKG § 165 Abs. 3 Satz 1 [G5]): Tabelle aus `storageInfo.js` (Schlüssel bzw. Präfix, Zweck, Konto- oder Gerätedaten, wann gelöscht). Kein Cookie-Banner, weil nur unbedingt Erforderliches gespeichert wird (Auslegung, Q22).
     - Neben den `tl-*`-Schlüsseln eine feste Liste weiterer Speicher: `pocketbase_auth` (localStorage des SDK: Token und ganzer Kontodatensatz mit E-Mail, bei Konten ohne E2E auch `coach`/`profile`/`body_log` im Klartext), Cache des Service Workers (App-Shell), in der App die Datei `hr-recording.json` (`HeartRatePlugin.swift`) und, falls F-E0 das Plugin `Vault` nötig macht, dessen Eintrag im iOS-Schlüsselbund (kann das Löschen der App überdauern, **unbelegt**).
  8. Mitteilungen: Texte enthalten keine Angaben aus Trainingsprofil oder Körperdaten; für neue Konten auch keinen Schulterwert (siehe 5.5)
  9. Der Betreiber kann Passwörter zurücksetzen, aber verschlüsselte Angaben nicht lesen
  10. Stand und Version
- **Korrekturen am Musterbuch-Text:**
  - „Passwort verschlüsselt“ → „als Hash gespeichert“
  - „Server in der EU“ nur mit `TL_SERVER_LOCATION`
  - „Sicherungen nach 30 Tagen überschrieben“ → Wert aus `/api/about` (längere Frist aus PocketBase und Hoster)
  - „Ich habe die Datenschutzerklärung gelesen“ → Einwilligungstext A/B
- **`/ueber`:**
  - Version (Commit)
  - Betreiberangaben
  - Lizenzen: Schriften OFL, Lucide ISC, die Bildlizenzen des Pakets Übungsmedien mit Namensnennung, Lizenzlink und Änderungsvermerk (Rechtsrahmen 3 Nr. 7; ein Login davor ist unschädlich)
  - Quellen der Rechnungen
  - Link Datenschutz

### 3.8 Datenexport (JSON)

Einstellungen → Konto → Deine Daten → „Daten exportieren“, nur online.

1. Vorher `flush()` der Outbox. Was danach noch wartet, kommt aus dem Gerät mit `"pending": true` in den Export.
2. `GET /api/account/export` (angemeldet, Rate-Limit 3 je Stunde, G) liefert als Stream:
   ```
   { format: "trainingslog-export", v: 1, exported_at, policy,
     account: { id, email, name, created, notify, goal_log, phase_log, plates, load_steps, lift_goals, onboarding,
                profile, body_log, coach, tips, ex_notes,            // Klartext, falls nicht E2E
                crypt?, enc_*? },                                     // Bestandskonto mit E2E bzw. neue Konten
     consent_log: [...], sessions: [{ ..., set_logs: [...], cardio_logs: [...] }],
     templates: [eigene], exercises: [eigene], hr_imports: [...],
     push_subscriptions: [{ endpoint-Host, ua, created }], push_jobs: [...],
     hr_key: { key_id, last_used } | null, invites: [{ kind, created, expires, used_at }] }
   ```
   - Ausgelassen werden: Passwort-Hash, `tokenKey`, `hr_keys.hash`, Code-Hashes, Push-Schlüssel `p256dh`/`auth` (Zugangsdaten, nicht „bereitgestellt“; G).
3. **E2E:**
   - Ist das Gerät entsperrt, entschlüsselt der Client `enc_*` und setzt den Klartext ein (`"decrypted": true`).
   - Ist es gesperrt: „Entsperren“ oder „Ohne verschlüsselte Angaben exportieren“ (Chiffretext bleibt mit Hinweis).
   - Ob das Art. 15/20 erfüllt → mit Fachperson klären (Rechtsrahmen 3 Nr. 3).
4. **Zustände** (Musterbuch): bereit, läuft („Einheiten x von y“, Abbrechen), fertig (Dateiname `trainingslog-export-YYYY-MM-DD.json`, Größe, „Herunterladen“/„Teilen“), Fehler offline mit „Erneut versuchen“.
   - Der Fortschritt kommt aus einer vorab gelieferten Zahl (`GET /api/account/export?count=1`) und den gelesenen Bytes (G).
5. **iPhone-App:** Ob `<a download>` mit Blob in WKWebView funktioniert, ist **unbelegt** und wird in F0 geprüft. Fehlt es, kommt ein kleines eigenes Plugin `ShareFile` (Swift, `UIActivityViewController`, wie `HeartRatePlugin`, ohne neue Abhängigkeit). Das gilt dann auch für CSV.
6. Der CSV-Export bleibt unverändert: ohne Profil, Tipps und Pulsquelle (CLAUDE.md).

### 3.9 Konto löschen

Einstellungen → Konto → Gefahrenzone → „Konto löschen“, nur online.

1. **Sheet mit Sicherheitsfrage**, konkret mit Zahlen: „x Einheiten, y Routinen, z eigene Übungen, Körperdaten (n Einträge), Trainingsprofil“.
   - Hinweis: „Apple Health behält bereits eingetragene Workouts.“ (nur App bzw. wenn verbunden)
   - Knöpfe: „Erst exportieren“ (3.8), „Weiter“. Der Fokus steht nie auf „Löschen“.
2. **Unterseite „Passwort zur Bestätigung“**, „Endgültig löschen“ als einziger roter Vollknopf der App.
3. `POST /api/account/delete { password }` (angemeldet; `ValidatePassword`; Rate-Limit). Eine Transaktion in fester Reihenfolge:
   1. eigene `sessions` (Kaskade auf `set_logs`/`cardio_logs`). Das behebt den nachgeprüften Fehler „part of a required relation reference“: PocketBase kaskadiert alphabetisch, `exercises` vor `sessions`, und `set_logs.exercise` ist Pflicht ohne Kaskade.
   2. `invites` mit `created_by` = Konto (offene verfallen; schon angelegte Konten bleiben bestehen)
   3. den `users`-Datensatz: Kaskade auf `exercises`, `templates`, `push_subscriptions`, `push_jobs`, `hr_keys`, `hr_imports`, `consent_log`, `inviters`; `invites.used_by`/`target` werden geleert
   - Die CLAUDE.md-Regel „nie hart löschen“ schützt Verweise alter Clients. Für das ganze Konto gilt sie nicht (G).
   - Nur diese Route löscht Konten: `users.deleteRule` wird `null` (4). Heute gilt die PB-Vorgabe `id = @request.auth.id` (`migrations/1640988000_init.go:323`, keine Repo-Migration ändert sie), und ein direktes `DELETE /api/collections/users/records/<id>` umginge Passwortprüfung, Reihenfolge und Lösch-Liste.
   - **Lösch-Liste statt Log-Zeile:** Nach dem Commit hängt der Server `{ id, at }` (keine E-Mail) an eine Datei in einem eigenen Ordner `pb_data/tl_private/` an. Eine Log-Zeile taugt nicht: `_logs` hält nur 5 Tage (`logs.maxDays 5`), also kürzer als die Sicherungen, und die Log-Datenbank ist Teil jeder PB-Sicherung (`core/backup_create.go`), wird beim Zurückspielen also durch den alten Stand ersetzt. Der Ordner wird in `OnBackupCreate` und `OnBackupRestore` zu `e.Exclude` hinzugefügt: nicht in PB-Sicherungen, beim Restore stehen gelassen (gleicher Mechanismus wie `backups`, `core/backup_restore.go:63`).
   - Beim Start löscht der Server Konten aus der Liste, die wieder existieren (nach einem Restore), über dieselbe Routine; Log nur mit Anzahl. Einträge werden nach der ältesten Sicherung plus 7 Tagen entfernt (max. aus `cronMaxKeep`-Tagen und `TL_HOST_BACKUP_DAYS`, G).
   - Grenze: Wird die ganze VM aus einem Hoster-Snapshot zurückgespielt, ist auch die Liste alt. Das steht in `wiederherstellung.md` (7.4).
4. **Gerät:** wie Abmelden ohne Hochladen.
   - Puls-Aufzeichnung beenden: `stopRecording`, damit `hr-recording.json` verschwindet
   - `disablePush` bzw. `disableLocal`, `releaseDevice`
   - `clearAccountData`, zusätzlich `tl-vault` (IndexedDB), `tl-consent` und, falls gebaut, der Schlüsselbund-Eintrag des Plugins `Vault` (`clear(uid)`), dann `authStore.clear` (`pocketbase_auth`)
   - Bildschirm „Konto gelöscht“ → Login. Dieses Gerät ist danach leer.
   - Im Löschdialog steht: „Auf anderen Geräten werden die Daten beim nächsten Öffnen mit Netz entfernt.“
5. **Andere Geräte desselben Kontos** (z. B. iPhone-App und Browser): Dort bleiben zunächst `tl-*` (Trainingsprofil, `body_log`, Outbox, `tl-stats`), `pocketbase_auth` und die für 14 Tage geplanten lokalen Mitteilungen. Neu beim 401 aus `authRefresh` (`+layout.svelte:41`, heute nur `authStore.clear`):
   - Geplante lokale Mitteilungen dieses Geräts stornieren (sie werden nach der nächsten Anmeldung neu geplant, G). Das Web-Push-Abo am Server entfernt beim gelöschten Konto die Kaskade; im Browser wird es dann lokal gekündigt (`pushManager`-Abo `unsubscribe`, ohne Server-Aufruf, der Token gilt ja nicht mehr).
   - `GET /api/account/exists?id=<uid>` (öffentlich, Antwort nur `{ exists }`, Rate-Limit je IP wie 5.3; verrät nur, ob ein Konto mit dieser 15-stelligen Zufalls-ID besteht, G).
   - Konto gibt es nicht mehr: Kontodaten dieses Geräts ohne Rückfrage löschen (wie Schritt 4; hochladen geht nicht mehr), Hinweis „Dieses Konto wurde gelöscht. Die Daten auf diesem Gerät wurden entfernt.“ So blockiert auch D24 später nicht mit Daten eines Kontos, das es nicht mehr gibt.
   - Konto gibt es noch (Token abgelaufen, Passwort anderswo geändert): Daten bleiben für den Upload nach der nächsten Anmeldung (3.4).
   - E2E-Test mit zwei Browser-Kontexten: Löschen in A, A′ wird beim nächsten Laden geleert.
6. **Danach bleibt übrig:**
   - Server-Protokolle bis 5 Tage
   - Sicherungen bis zum Überschreiben, PB-Sicherungen und gegebenenfalls Sicherungen beim Hoster (Art. 17 [Q17] „unverzüglich“; DSG § 4 Abs. 2 [G1], Auslegung)
   - die Konto-ID in der Lösch-Liste (siehe oben)
   - Workouts in Apple Health
   - Alles steht in der Datenschutzseite.
7. **Apple-Richtlinie 5.1.1(v)** (Löschen in der App) wird damit erfüllt, falls sie gilt. Am Original nicht geprüft, **unbelegt**.

### 3.10 Ende-zu-Ende-Verschlüsselung (empfohlene Stufe)

Vollständig in `freunde-e2e.md`. Hier nur, was das Freunde-Paket bindet:
- **Stufe 1, Voraussetzung für die Freischaltung der Einladung** (Reihenfolge in 9):
  - Felder: `coach`, `profile`, `body_log`, `ex_notes` und `tips` werden als Ganzes nur als `enc_*` gespeichert.
  - Ein Go-Hook weist Klartext bei neuen Konten und bei `e2e_on` ab.
  - Schlüssel: AES-GCM 256, eingepackt mit Passphrase (PBKDF2-HMAC-SHA256, 600 000 Iterationen nach OWASP; die Übertragung auf Schlüsselableitung ist (F)) und mit Wiederherstellungscode (120 bit, 6 × 4 Zeichen).
  - Passphrase ≠ Login-Passwort. Ein Reset-Code (3.5) öffnet deshalb nie die Gesundheitsangaben.
- **Gesperrt ≠ leer:** Auf einem nicht entsperrten Gerät sind Planvorschlag, Plan-Check-Regeln und Tipps gesperrt, Speichern in diese Felder ist blockiert.
- **Bestandskonto:** E2E bleibt aus, bis der Betreiber es selbst einschaltet. Es ist optional und sinnvoll erst nach dem TestFlight-Build mit E2E.
- **F-E0 Gerätetest:** `crypto.subtle` unter `capacitor://localhost` ist **unbelegt**. Fehlt es, kommt ein natives Plugin `Vault`. Freunde nutzen die Web-App, das blockiert sie nicht.
- **Rechtlich:** E2E senkt das Risiko (Art. 32 Abs. 1 lit. a [Q16]; Art. 34 Abs. 3 lit. a [Q20]), ersetzt aber die Einwilligung nicht. Ob verschlüsselte Inhalte für den Betreiber personenbezogen bleiben → mit Fachperson klären (Rechtsrahmen 1 b, 3 Nr. 3).

---

## 4 Datenmodell und Migrationen

Nur neue Dateien, je mit `up`/`down`, additiv. Alte Clients sehen nichts Neues und schreiben nichts Neues.

| Migration (Arbeitsname) | Inhalt | `down` |
|---|---|---|
| `<ts>_invites.js` | Collection `invites`, **ohne API-Regeln**: `kind` (Select `invite`/`reset`), `code_hash` (Text 64, eindeutig; HMAC-SHA-256 mit Pepper, 5.2), `created_by` (Relation users, Pflicht, cascadeDelete), `target` (Relation users, optional; nur `reset`), `expires` (Datum), `used_at`, `used_by` (Relation users, optional), `revoked` (Bool). Index `(created_by, kind)` | Collection löschen |
| `<ts>_inviters.js` | Collection `inviters`, ohne API-Regeln: `user` (Relation, eindeutig, cascadeDelete), `quota` (Zahl 0–20), `can_reset` (Bool). Keine Datensätze (Vorgaben im Code, 3.1) | löschen |
| `<ts>_consent_log.js` | Collection `consent_log`, ohne API-Regeln, nur anhängen: `user` (Relation, cascadeDelete), `kind` (`a`/`b`), `given` (Bool), `text` (Kennung des Wortlauts, z. B. `a1`), `policy` (Zahl), `source` (`register`/`onboarding`/`settings`/`policy`), `at` (Datum, Serverzeit; `created` reicht nicht, weil der Superuser es setzen könnte – G). Kein User-Agent, keine IP (Datenminimierung, G) | löschen |
| `<ts>_users_auth_hardening.js` | an `users`: `authAlert.enabled = false` (sonst englische „Acme“-Mails, sobald SMTP gesetzt ist); Passwortfeld `min = 10` (gilt nur beim Setzen, bestehende Passwörter bleiben gültig); `deleteRule = null` (3.9). Einstellungen: `trustedProxy.headers = ["X-Forwarded-For"]`, `useLeftmostIP = false`, **nur wenn** `headers` leer ist (5.3); Rate-Limits ein mit **nur** der Regel `*:auth` 5/60 s (die PB-Standardregeln `*:create` 20/5 s und `/api/batch` 3/1 s würden Outbox-Uploads bremsen; PB-Quelltext `settings_model.go:180-183`); Backups `cron "17 2 * * *"`, `cronMaxKeep 7`, **nur wenn** `cron` leer ist (Live-Stand unbekannt, nichts überschreiben) | fest definiert, keine Kopie aus dem `up` (`migrate down` läuft in einem späteren Prozess): `authAlert` an, `min` 8, `deleteRule = "id = @request.auth.id"`, Rate-Limits auf PB-Vorgabe (aus, Standardregeln); `trustedProxy` und Backups nur zurück auf leer, wenn noch unser Wert gilt |
| `user_vault` (aus `freunde-e2e.md` 6.1) | `crypt`, `e2e_on`, `enc_coach/profile/body_log/ex_notes/tips` | Felder entfernen |

Hinweise:
- `users.createRule` bleibt `null`. `users.deleteRule` wird `null` (Löschen nur über `/api/account/delete`; kein Client ruft `collection('users').delete` auf, grep, alte Clients brechen also nicht). `updateRule` bleibt; die neuen Collections sind nur über Routen erreichbar.
- Außerhalb der Datenbank, nicht in PB-Sicherungen (Ordner `pb_data/tl_private/`, über `OnBackupCreate`/`OnBackupRestore` ausgenommen): Lösch-Liste (3.9) und, falls `TL_CODE_PEPPER` fehlt, das erzeugte Pepper (5.2).
- Ein `users.consent`-Feld gibt es **nicht**. Das Protokoll in `consent_log` ist für den Nutzer nicht änderbar, das spricht für Art. 7 Abs. 1 [Q18]. Ob es genügt → mit Fachperson klären. Mit dem Konto wird es gelöscht.
- `onboarding.consent` (Einfach) bleibt als Feld; ab F6 wird es nicht mehr geschrieben.
- Lokale Schlüssel:
  - `tl-consent` (Spiegel `{ a: { policy, at }, b: { given, at } }`, Kontodaten)
  - `tl-vault` (IndexedDB, Kontodaten)
  - `tl-reg-draft` (`sessionStorage`, Formular der Registrierung mit Code, ohne Passwort; gelöscht nach `redeem` bzw. „Abbrechen“)
  - Alle stehen in `storageInfo.js`, dazu die festen Einträge aus 3.7 Punkt 7 (`pocketbase_auth`, Service-Worker-Cache, `hr-recording.json`, ggf. Schlüsselbund).
- `TestUsersPrivate` prüft künftig `DeleteRule == nil`: Kein Konto kann sich oder ein anderes über die Records-API löschen.

---

## 5 Server

### 5.1 Neues Go-Paket `backend/account`

Es wird wie `hrimport` in `main.go` registriert. Alle Routen sind JSON, die Fehlertexte deutsch, mit Codes für den Client.

| Route | Auth | Zweck |
|---|---|---|
| `GET /api/about` | öffentlich | Betreiber, Standort, Policy-Version, Backup-Aufbewahrung (PB und `host_backup_days`), `operator_ok`, `ip_header`, Version (3.7) |
| `POST /api/invite` | angemeldet | Code erzeugen (Kontingent, `operator_ok`) |
| `GET /api/invite/list` | angemeldet | eigene Einladungen und Reset-Codes |
| `POST /api/invite/revoke` | angemeldet | offenen eigenen Code widerrufen |
| `POST /api/invite/check` | öffentlich | Code prüfen, nennt Einladenden (Name, sonst „ein Konto“) |
| `POST /api/invite/redeem` | öffentlich | Konto anlegen + Einwilligung A + Code verbrauchen, Token zurück |
| `POST /api/invite/reset` | angemeldet, `can_reset`, Einladender des Ziels | Reset-Code erzeugen |
| `POST /api/account/reset` | öffentlich | Passwort mit Reset-Code setzen |
| `GET/POST /api/account/consent` | angemeldet | Stand lesen bzw. Eintrag anhängen |
| `GET /api/account/export` | angemeldet | JSON-Export (Stream) |
| `POST /api/account/delete` | angemeldet + Passwort | Konto löschen (3.9) |
| `GET /api/account/exists?id=` | öffentlich, Rate-Limit je IP | `{ exists }`, damit ein Gerät nach 401 „gelöscht“ von „abgelaufen“ unterscheidet (3.9) |

Hooks:
- `OnRecordCreateRequest`/`OnRecordUpdateRequest` für `sessions`, `set_logs`, `cardio_logs`, `templates`, `exercises`, `users`: Sperre ohne A (3.6), **erst ab F6**. Superuser sind ausgenommen.
- `OnBackupCreate`/`OnBackupRestore`: `tl_private` zu `e.Exclude` (3.9, 5.2).
- Beim Start: Konten aus der Lösch-Liste, die wieder existieren, erneut löschen; abgelaufene Einträge entfernen (3.9).
- Der E2E-Hook steht in `backend/vault` (`freunde-e2e.md` 6.2).

### 5.2 Regeln in den Routen

- **Codes:** normalisieren (Großbuchstaben, ohne Leerzeichen und Bindestriche), Vergleich nur über Hash. Bei unbekannt und verwendet derselbe Fehler (keine Unterscheidung, G); abgelaufen bekommt einen eigenen Text (Musterbuch).
- **Hash mit Pepper:** `code_hash = HMAC-SHA-256(pepper, code)`. Pepper aus `TL_CODE_PEPPER`; fehlt der Wert, erzeugt der Server beim ersten Start 32 Zufallsbytes in `pb_data/tl_private/code_pepper` (Rechte 0600). Der Ordner liegt im Volume (übersteht Container-Updates), aber nicht in PB-Sicherungen; eine Kopie der Datenbank oder einer PB-Sicherung reicht dann nicht zum Nachrechnen. VM-Sicherungen des Hosters enthalten ihn (Restgrenze, G). Geht das Pepper verloren, gelten offene Codes nicht mehr („Code nicht gefunden“, neuer Code nötig). Ohne Pepper funktioniert alles, nur ohne diesen Zusatzschutz.
- **`redeem`** in **einer** `RunInTransaction`: Code sperren und prüfen, `users` anlegen (`SetEmail`, `SetPassword`, `verified = false`, `emailVisibility = false`), `consent_log` A, `invites.used_*`.
  - Antwort `apis.RecordAuthResponse`.
  - Die Felder `notify` usw. bleiben leer. Einfach E7 übernimmt.
  - E-Mail vergeben → 400 `email_taken`. Das verrät die Existenz nur Personen mit gültigem Code, und das Rate-Limit greift.
- **`check`/`redeem`/`account/reset`:** abgewiesene Anfragen zählen je IP; Mechanik wie `hrimport` (nur abgewiesene Anfragen, gleitendes Fenster), Wert 10 je 10 min (G; `hrimport` nutzt 30, `hrimport.go:49`).
  - Ein Zähler „je Code“ geht beim Raten nicht: Ein falscher Code findet keinen Datensatz. Er gilt nur, wo die Anfrage einen Datensatz findet: bei `account/reset` über die E-Mail (5 Fehlversuche → offene Reset-Codes dieses Kontos verfallen) und bei `account/delete` je Konto.
  - Gegen verteiltes Raten über viele IPs zusätzlich ein globaler Deckel: 100 abgewiesene `check`/`redeem`/`account/reset` je Stunde, danach 429 für diese drei Routen bis zum Fensterende (G). Das kann bei einem Angriff Registrierung und Reset für alle kurz sperren, nie den Login; Registrierungen sind selten, der Rückfall Dashboard bleibt.
- **`delete`:** Passwort prüfen, Fehlversuche je Konto 5 je 10 min. Löschen in einer Transaktion (3.9); bei Fehler bleibt alles bestehen.
- **`export`:** liest mit Superuser-Rechten nur Datensätze mit `user = auth.id` bzw. über `session.user`. Feldliste fest im Code (Allowlist, damit neue Felder bewusst aufgenommen werden; ein Go-Test vergleicht sie mit dem Schema und schlägt bei einem neuen, nicht eingeordneten Feld fehl, G).
- **Logs:** nur Anzahlen und IDs, keine E-Mail, kein Code, kein Inhalt (wie `hrimport`).

### 5.3 Rate-Limits

| Was | Wie | Wert |
|---|---|---|
| Login (`authWithPassword`) | PocketBase-Einstellung, Regel `*:auth` | 5 je 60 s und IP (G) |
| `invite/check`, `invite/redeem`, `account/reset` | eigener Limiter im Speicher (Mechanik wie `hrimport.go:612ff`) | abgewiesene 10 je 10 min und IP; global 100 abgewiesene je Stunde; `account/reset` zusätzlich 5 Fehlversuche je gefundener E-Mail |
| `account/exists` | eigener Limiter | 30 je 10 min und IP (G) |
| `account/delete` | eigener Limiter | 5 Fehlversuche je Konto und 10 min, gemeinsam mit `account/email` |
| `account/email` | eigener Limiter | 5 Codes je Konto und Stunde, 5 Versuche je Code |
| `invite` (erzeugen) | eigener Limiter | 10 je Stunde und Konto |
| `account/export` | eigener Limiter | 3 je Stunde und Konto |

Ein Neustart setzt die Limiter im Speicher zurück. Das ist hinnehmbar, weil Codes einmalig und kurzlebig sind (G).

**Echte Client-IP (Voraussetzung für alles „je IP“):** PocketBase liest Proxy-Header in `RequestEvent.RealIP()` nur, wenn `settings.TrustedProxy.Headers` gesetzt ist (`core/event_request.go:40ff`). Im Repo setzt das nichts; der Kommentar in `hrimport.go:339-341` sagt ausdrücklich, dass sich hinter dem Proxy alle eine IP teilen. Ohne Änderung wären `*:auth` und die Limiter oben gemeinsame Zähler für alle: Ein Fremder sperrte mit wenigen Anfragen jede Anmeldung, Registrierung und jeden Reset, und die Protokolle zeigten nur die IP von Caddy.
- Deshalb setzt `users_auth_hardening` `trustedProxy.headers = ["X-Forwarded-For"]` mit `useLeftmostIP = false` (nur wenn leer). PocketBase nimmt dann den letzten, vom Proxy angehängten Wert.
- Fälschbar wäre der Header nur bei direktem Zugriff auf den Container; der hat keinen Port nach außen (`docker-compose.yml`), erreichbar ist er nur im Netzwerk `web` (Caddy und weitere Container des Betreibers, G). Dass Caddy (`reverse_proxy`, `caddy-snippet.txt`) den Header standardmäßig setzt, ist am Original nicht geprüft (**unbelegt**); die Prüfung nach dem Deploy deckt es ab.
- Davon profitiert auch `hrimport` (Limit je IP wird wirklich je IP).
- Tests: Go-Test, dass `RealIP` den Header liest und der Limiter zwei `X-Forwarded-For`-Werte getrennt zählt; Smoke-Test im Container mit zwei Header-Werten. Nach dem Deploy: `/api/about` meldet `ip_header: true` (9).

### 5.4 Tests (Go, gegen echte DB mit allen Migrationen)

- `account/invite_test.go`:
  - Bestandskonto hat die Vorgabe 5, neues Konto 0, ein `inviters`-Eintrag gewinnt
  - Kontingent zählt offene und angenommene Codes mit `kind = invite`, abgelaufene nicht; ein offener Reset-Code zählt nicht
  - `operator_ok` false → 409
  - Code nur einmal im Klartext; gespeichert ist HMAC, nicht `sha256(code)`; Pepper-Datei wird ohne `TL_CODE_PEPPER` angelegt und wiederverwendet
  - globaler Deckel und Limit je IP mit zwei `X-Forwarded-For`-Werten getrennt
  - `check` mit unbekanntem bzw. verwendetem Code → gleicher Fehler; abgelaufen eigener Fehler
  - `redeem` legt Konto, A-Eintrag und `used_by` atomar an; bricht ein Teil ab (z. B. E-Mail vergeben), ist nichts angelegt und der Code weiter offen
  - Rate-Limit greift
  - widerrufener Code → Fehler
- `account/reset_test.go`:
  - nur `can_reset` und nur eigene Eingeladene
  - 30 min Gültigkeit; falsche E-Mail → Fehler
  - 5 Fehlversuche für eine E-Mail → deren offene Reset-Codes verfallen
  - nach Reset ist ein altes Token 401
- `account/consent_test.go`:
  - anhängen mit Serverzeit
  - der Client kann `consent_log` über die Records-API weder lesen noch schreiben (keine API-Regeln)
  - Sperre ohne A (ab F6): ein per Dashboard angelegtes neues Konto bekommt 403, nach Eintrag A nicht mehr; Bestandskonto frei, Superuser frei
  - `RealIP` liest `X-Forwarded-For` (Einstellung aus der Migration)
- `account/delete_test.go`:
  - **Konto mit eigener Übung plus Sätzen ist löschbar** (Regressionstest zum nachgeprüften Fehler)
  - danach keine Datensätze mehr in allen Collections mit Bezug
  - falsches Passwort → 400 und nichts gelöscht
  - fremdes Konto nicht löschbar; `DELETE` über die Records-API für das eigene Konto verweigert
  - Einladungen anderer bleiben gültig, `used_by` geleert
  - Lösch-Liste bekommt `{ id, at }`; `tl_private` fehlt in einer erzeugten PB-Sicherung und übersteht einen Restore; nach Restore eines älteren Stands löscht der Start das Konto erneut
  - `account/exists` liefert nach dem Löschen `false`
- `account/export_test.go`:
  - enthält alle Kategorien, keine Hashes und keine Push-Schlüssel
  - fremde Daten fehlen
  - Allowlist gegen Schema vollständig
- `signup_test.go` unverändert grün. `TestUsersPrivate` zusätzlich mit `DeleteRule == nil` und den neuen Collections.
- `push_test.go`: `scheduled.go` liest `consent_log`, `invites` und `inviters` nicht; Text ohne „Schulter Ø“ für neue Konten (5.5).
- **Smoke-Test** (`image.yml`) zusätzlich:
  - `GET /api/about` 200
  - `POST /api/invite/redeem` mit falschem Code 400 (nicht 500)
  - `/api/account/export`, `/api/account/delete`, `/api/invite` ohne Login 401
  - `invites`, `inviters`, `consent_log` vorhanden ohne API-Regeln (Superuser-Token)
  - anonymes `POST users` weiter 403; ein Konto kann sich nicht per Records-API löschen
  - `users.authAlert.enabled = false`
  - zwei verschiedene `X-Forwarded-For`-Werte werden getrennt gezählt (schon ab F1 über die bestehende Route `/api/hr/import` mit falschem Schlüssel: 31 × mit Wert 1 → 429, danach Wert 2 → 401); `/api/about` meldet `ip_header: true`

### 5.5 Mitteilungen ohne Schulterwert für neue Konten

- `push/scheduled.go` (`WeeklyMessage`) und `localNotify.js` lassen „ · Schulter Ø x“ weg, wenn das Konto kein Bestandskonto ist (gleiche Grenze `LEGACY_BEFORE`).
- Das Bestandskonto behält den Text (vom Nutzer festgelegt, CLAUDE.md „Benachrichtigungen“, G).
- Damit stimmt die Aussage der Datenschutzseite für Freunde.
- Tests: `push_test.go`, `localNotify.test.js`.

---

## 6 Oberfläche

### 6.1 Bildschirme

| Bildschirm | Ort | Inhalt |
|---|---|---|
| Konto (Unterseite, mit TabBar, Anker `#konto`) | Einstellungen → Konto | **Anmeldung:** E-Mail (seit 1. 1. 2027 selbst ändern, F9), Passwort ändern · **Freunde:** „Freund einladen“ mit „n Einladungen frei“, Liste „Deine Einladungen“ (nur mit Kontingent > 0 sichtbar) · **Sicherheit:** Ende-zu-Ende-Verschlüsselung (`freunde-e2e.md` 7) · **Datenschutz:** Schalter „Gesundheitsangaben (Einwilligung)“, Link Datenschutzerklärung, „Daten exportieren“ · **Abmelden** · **Gefahrenzone:** Konto löschen |
| Freund einladen | Unterseite | 3.1 |
| Registrieren | `/registrieren` (öffentlich, ohne TabBar) | 3.2, zwei Schritte (Code, Formular) |
| Passwort ändern | Unterseite | 3.4 |
| Passwort vergessen | Sheet am Login | 3.5 |
| Einwilligung B (5b), „Deine Daten“ (2), Policy-Änderung | `/willkommen` bzw. einmaliger Bildschirm | 3.6 |
| Datenschutz, Über die App | `/datenschutz`, `/ueber` | 3.7 |
| Datenexport | Unterseite | 3.8 |
| Konto löschen | Sheet → Unterseite → „Konto gelöscht“ | 3.9 |

Abweichungen vom Musterbuch (G):
- „Code eingeben“ steht am **Login**, nicht im Konto: Für ein angemeldetes Konto hat ein Einladungscode keine Wirkung.
- Kein QR-Code (2).
- Wiederherstellungscode als 6 × 4 Zeichen statt 8 Wörtern (`freunde-e2e.md` 5.3).
- Zustimmung aufgeteilt in A (Registrierung) und B (vor „Gesundheit“).

### 6.2 Regeln

- **Nur online:** Der ganze Kontobereich außer Abmelden, Datenschutz und Über. Offline erscheint ein Banner, die Zeilen sind gesperrt mit Grund („Braucht Netz“).
- Leitlinien aus Einfach 2:
  - eine Primäraktion je Ansicht
  - Fehler erst nach dem Versuch, Feldfehler mit Icon und Vorschlag
  - 44 px, Eingaben 16 px
  - ab 360 px ohne horizontalen Scroll
  - hell und dunkel prüfen
  - `ersterblick.spec.js` für die neuen Seiten
- CLAUDE.md-Regeln:
  - Lucide statt Glyphen (`user-plus`, `key-round`, `shield-check`, `download`, `trash-2`, `lock`, `copy`, `share`)
  - Erfolg über `OkText`
  - Farben nur über Tokens; `--destructive` nur in der Gefahrenzone
  - Bottom-Sheets ohne Stapeln; kein Autofokus
  - Leerraum mit `{' '}`
  - `$state.snapshot` vor `saveCoach`
  - kein `markShown` und kein Schreiben in `$state` beim Rendern
- Texte deutsch, Code-Namen englisch: `lib/invite.js`, `lib/consent.js`, `lib/accountApi.js`, `lib/storageInfo.js`, `lib/exportData.js`, Komponenten `InviteCode.svelte`, `ConsentCheck.svelte`, `DangerZone.svelte`.
- `nav.js`:
  - `/registrieren`, `/datenschutz` und `/ueber` ohne TabBar
  - Konto-Unterseiten mit TabBar, aktiver Tab „Einstellungen“
  - `/registrieren` ist auch ohne Anmeldung erreichbar: Das Layout leitet dort nicht zum Login.

### 6.3 Textentwürfe (Kurzfassung, keine Rechtsberatung)

- **Grundsatz:** Kein Kurztext verspricht mehr, als verschlüsselt ist. In Stufe 1 liegen Puls (`hr_*`, `cardio_logs.avg_hr`), Schulterwert, Notiz je Einheit und die Rohpulse aus `hr_imports` im Klartext; laut `freunde-e2e.md` 2 sind das wahrscheinlich Gesundheitsdaten, und 7.2 listet sie als für den Betreiber lesbar. Die Einwilligung muss „in informierter Weise“ abgegeben werden (Art. 4 Z 11 [Q19]); ihre Gültigkeit hängt davon ab, ob die Information alle Umstände umfasst (C-413/23 P Rz 106, wiedergegeben in [Q10]). Ob die Texte so ausreichen → mit Fachperson klären.
- **Drei Kernpunkte** (Registrierung, 2 bei eingeladenen bzw. verschlüsselten Konten): „Deine Trainings, Körper- und Pulsdaten liegen an deinem Konto – nur du siehst sie, andere Konten nicht.“ · „Trainingsprofil, Einschränkungen, Körperdaten und Notizen zu Übungen sind auf deinem Gerät verschlüsselt; den Schlüssel hast nur du. Trainings, Puls, Schulterwert und Notiz je Einheit liegen unverschlüsselt am Server.“ · „Keine Werbung, keine Analyse, keine Weitergabe. Export und Löschen jederzeit in der App.“
- **Kurzfassung oben auf `/datenschutz`:** „Diese App speichert deine Trainings- und Körperdaten nur, damit du sie auswerten kannst. Trainingsprofil, Einschränkungen, Körperdaten und Notizen zu Übungen liegen verschlüsselt am Server; Trainings, Puls, Schulterwert und Notiz je Einheit unverschlüsselt. Du kannst alles jederzeit exportieren oder löschen.“
- Ausführlich auf `/datenschutz` und im E2E-Bildschirm 2b gilt der Wortlaut aus `freunde-e2e.md` 8 (zwei Sätze: was verschlüsselt ist, was nicht). Der Entwurf auf 2b in `freunde-e2e.md` 7.2 wird darauf angepasst.
- Beim Bestandskonto ohne `e2e_on` lautet der zweite Kernpunkt: „Deine Angaben liegen derzeit unverschlüsselt am Server. Verschlüsseln kannst du sie unter Einstellungen → Konto → Sicherheit.“ (3.6)
- Unit-Test (`consentText.test.js`): Kurzfassung und Kernpunkte enthalten keine Aussage „Gesundheitsangaben … verschlüsselt“ ohne die Einschränkung auf die genannten Felder. Mit Stufe 2 (F-E6) werden die Texte angepasst.
- **Einwilligungen:** wörtlich wie in 3.2 und 3.6 (Kennungen `a1`, `b1`).
- **Konto löschen:** „Das löscht dein Konto mit x Einheiten, y Routinen und allen Angaben endgültig. Sicherungen werden nach spätestens n Tagen überschrieben. Auf anderen Geräten werden die Daten beim nächsten Öffnen mit Netz entfernt. In Apple Health eingetragene Workouts bleiben dort.“ n = die längere Frist aus PB-Sicherungen und `TL_HOST_BACKUP_DAYS`; fehlt diese, „Sicherungen werden später überschrieben (Angaben folgen)“.

---

## 7 Datenschutz und Sicherheit

### 7.1 Bedrohungsmodell

| Wer | kann | kann nicht | Schutz |
|---|---|---|---|
| anderes Konto (Freund) | eigene Daten | fremde Datensätze lesen, ändern oder löschen; Codes anderer einlösen | API-Regeln (Besitz), `TestUsersPrivate`, neue Collections ohne Regeln |
| Fremder mit Link | Login- und Registrierungsseite sehen | ohne Code ein Konto anlegen; Codes raten; durch viele Fehlversuche andere aussperren | `createRule null`, Rate-Limits je echter IP (`trustedProxy`) plus globaler Deckel, 39-bit-Codes, 14 Tage, einmalig |
| jemand mit Kopie der Datenbank oder einer PB-Sicherung | Inhalte wie der Betreiber | offene Einladungs- oder Reset-Codes nachrechnen | HMAC mit Pepper außerhalb der Sicherung (5.2) |
| Betreiber (Superuser, Server, Backups) | Trainingsdaten, Zeiten, Schulterwert, Puls der Einheiten, Wochenplan, Einwilligungsprotokoll im Klartext; Passwörter zurücksetzen; Metadaten der verschlüsselten Felder (dass, wann, Größe) | Inhalte von `coach`/`profile`/`body_log`/`ex_notes`/`tips` neuer Konten ohne Passphrase lesen | E2E Stufe 1; offen gesagt in der Datenschutzseite |
| Angreifer auf dem VPS | wie Betreiber | wie Betreiber | wie oben, dazu TLS (Caddy), Passwort-Hash (PocketBase), kein Passwort im Log |
| manipulierte Web-App | Passphrase abgreifen | – | Restrisiko (`freunde-e2e.md` 11), Version in `/ueber` |
| Gerät in fremder Hand (entsperrt) | Klartext-Cache `tl-*`, Auth-Datensatz `pocketbase_auth` im localStorage | – | Gerätesperre, Abmelden, Leeren nach Kontolöschung beim nächsten Öffnen (3.9), Hinweis „Auf deinem Gerät“ |
| Hoster | Daten auf der VM | – | Auftragsverarbeitung (Art. 28 [Q19]), siehe 10 |

### 7.2 Was der Betreiber sehen kann (Klartext)

Diese Liste steht in der Datenschutzseite:
- E-Mail, Name, Erstellungsdatum
- Einheiten (Zeit, Art, Dauer, Sätze, Gewichte, Schulterwert, Notiz, Puls), Routinen, eigene Übungen, Wochenplan mit Uhrzeiten und Zeitzone, Wochen-Soll
- Puls-Rohdaten aus dem Kurzbefehl (höchstens 14 Tage)
- Push-Abos (Endpunkt, Browser) und geplante Meldungstexte
- Einwilligungsprotokoll, Einladungen
- Server-Protokolle 5 Tage mit IP und URL
- Liste gelöschter Konto-IDs (ohne E-Mail)
- bei Konten ohne Verschlüsselung (Bestandskonto, bis E2E eingeschaltet ist) zusätzlich Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten, Notizen zu Übungen und Tipp-Stand

Stufe 2 der Verschlüsselung (später) nimmt Notiz, Schulterwert und Puls der Einheiten heraus.

### 7.3 Art. 32 und Art. 25 als Checkliste

Die Checkliste liegt als `docs/datenschutz/checkliste.md` (Vorlage, ohne Personendaten). Prüfung halbjährlich nach Art. 32 lit. d [Q16] (G):
- TLS, Passwort-Hash, Rate-Limits mit echter IP (`ip_header` in `/api/about`), Codes nur als HMAC, `authAlert` aus, `users.deleteRule` null
- Backups täglich, 7 behalten; Wiederherstellungstest halbjährlich mit Ablauf in `docs/datenschutz/wiederherstellung.md`
- VM-Sicherungen und Snapshots beim Hoster: gibt es sie, wie lange bleiben sie, stimmt `TL_HOST_BACKUP_DAYS`?
- Umgebungswerte nach dem letzten Deploy noch gesetzt (`operator_ok`)?
- Datenschutz durch Voreinstellung [Q23]: nichts sichtbar zwischen Konten, Gesundheitsangaben optional, Name optional, E2E für neue Konten
- keine externen Anfragen, kein Tracking (bestehende Regel)

### 7.4 Datenpannen und Wiederherstellung

- `docs/datenschutz/datenpanne.md` beschreibt den Ablauf (Vorlage):
  - erkennen, eindämmen, bewerten
  - Meldung an die Datenschutzbehörde „möglichst binnen 72 Stunden“ (Art. 33 Abs. 1 [Q1])
  - Benachrichtigung der Betroffenen bei hohem Risiko (Art. 34 Abs. 1 [Q20]); kann bei verschlüsselten Daten entfallen (Abs. 3 lit. a [Q20])
  - dokumentieren
- **Nach einer Wiederherstellung aus einer Sicherung:** Konten, die nach dem Sicherungszeitpunkt gelöscht wurden, müssen wieder weg. Bei einem PB-Restore erledigt das der Server beim Start aus der Lösch-Liste in `pb_data/tl_private/` (3.9), die PB weder sichert noch beim Restore ersetzt. `wiederherstellung.md` sagt: vor dem Restore die Liste ansehen bzw. kopieren; nach einem Restore der ganzen VM aus einem Hoster-Snapshot ist auch die Liste alt, dann die aktuelle Kopie zurücklegen und neu starten.
- `docs/datenschutz/verzeichnis.md`: Vorlage Verarbeitungsverzeichnis (Art. 30; die Ausnahme in Abs. 5 entfällt wegen Art.-9-Daten [Q18]), Platzhalter für den Betreiber.

---

## 8 Entscheidungen (alle entschieden, Grund in Klammern)

| Nr. | Frage | Entschieden | Grund |
|---|---|---|---|
| D1 | Anwendbarkeit DSGVO | so bauen, als gälte sie | Haushaltsausnahme nicht sicher (Rechtsrahmen 1 a); mit Fachperson klären |
| D2 | Selbstregistrierung | nein, nur Einladung | Q3 Rn 124 (absehbarer Kreis); bestehende Tests bleiben |
| D3 | Einladungsrecht | `inviters`, ohne Eintrag Bestandskonto 5 / neu 0 | keine Nutzerhandlung nötig; Freunde laden nicht weiter ein (G) |
| D4 | Code | 8 Zeichen aus 30, 14 Tage, einmalig, HMAC mit Pepper, Fragment sofort aus der Adresse | Musterbuch (ohne 0/O, 1/I), Rate-Limit; 39 bit sind ohne Pepper nachrechenbar (G) |
| D5 | QR-Code | vorerst nicht | bräuchte eine neue Abhängigkeit; Link mit Fragment reicht (G) |
| D6 | Einwilligung | A Pflicht bei Registrierung, B freiwillig vor „Gesundheit“ | Art. 9 Abs. 2 lit. a [Q16], Art. 7 Abs. 4 [Q18]; Design 12.2 verschiebt sich dadurch |
| D7 | Nachweis | `consent_log` ohne API-Regeln, Serverzeit, nur anhängen | Art. 7 Abs. 1 [Q18]; `onboarding.consent` ist vom Nutzer änderbar |
| D8 | Server-Sperre | ohne A keine Schreibzugriffe (neue Konten), erst ab F6 mit Pflichtbildschirm A; B nur im Client (Strip vor Upload nur bei belegtem „B nicht erteilt“, Bestandskonto ohne B-Eintrag unverändert) | `coach` ist verschlüsselt, B am Server nicht prüfbar; Dashboard-Konten dürfen nicht hängen bleiben |
| D9 | Policy-Änderung | erneut fragen, kein Server-Block | alte Clients und Outbox laufen weiter (G) |
| D10 | Bestandskonto | einmal fragen, nichts sperren | alte App des Betreibers (CLAUDE.md „Alte Clients“) |
| D11 | Passwort vergessen ohne SMTP | Reset-Code vom Betreiber in der App, sonst Dashboard | ohne Secret funktionsfähig; E2E schützt Gesundheitsangaben (G) |
| D12 | Mail-Abläufe | F9, gebaut am 1. 1. 2027 | SMTP ist seit 14. 12. 2026 eingetragen |
| D13 | Passwortlänge | mindestens 10 | Musterbuch; per Migration im Schema (G) |
| D14 | `authAlert` | aus | englische „Acme“-Mails, sobald SMTP aktiv wird |
| D15 | Login-Rate-Limit | PB-Regel `*:auth` 5/60 s, keine weiteren PB-Standardregeln; `trustedProxy` X-Forwarded-For (rechter Wert) | Standardregeln würden Outbox bremsen; ohne echte IP wäre jedes Limit global (G) |
| D16 | Backups | täglich 02:17, 7 behalten, nur wenn noch nicht eingestellt; Hoster-Aufbewahrung als `TL_HOST_BACKUP_DAYS`; Lösch-Liste außerhalb der Sicherung | Art. 32 lit. c [Q16]; Live-Stand unbekannt, nichts überschreiben (G) |
| D17 | Export | JSON über Go-Route, Allowlist, E2E im Client entschlüsselt | Art. 20 [Q21]; `push_*`/`hr_keys` ohne API-Regeln |
| D18 | Konto löschen | nur Go-Route mit Passwort (`users.deleteRule = null`), `sessions` zuerst; andere Geräte leeren sich nach 401 über `account/exists` | behebt nachgeprüften Fehler; keine Kaskade auf `set_logs.exercise` (würde Übungsschutz aufheben) |
| D19 | Betreiberangaben | Umgebungswerte, `/api/about`, Einladen gesperrt bis gesetzt | keine Personendaten im Repo; Art. 13 Abs. 1 lit. a [Q15] |
| D20 | Datenschutzseite öffentlich | ja, mit `/ueber` | Art. 12 Abs. 1 „leicht zugänglich“; MedienG § 25 vorsorglich [G4] |
| D21 | Cookie-Banner | nein, Information auf `/datenschutz` aus `storageInfo.js` | TKG § 165 Abs. 3 [G5], Q22 (Auslegung) |
| D22 | „Schulter Ø“ in Mitteilungen | neue Konten ohne, Bestandskonto unverändert | Aussage „keine Gesundheitsdaten in Mitteilungen“ (G) |
| D23 | E2E | Stufe 1 vor der ersten Einladung, Stufe 2 später | `freunde-e2e.md` 0 |
| D24 | Kontowechsel am selben Gerät | Anmelden über Hilfsinstanz mit Speicher-AuthStore; Token erst nach der Entscheidung in `pb.authStore`; gelöschtes Vorgängerkonto ohne Rückfrage verwerfen | Datenverlust heute möglich (Faktenliste A4); sonst Upload ins falsche Konto (G) |
| D25 | Freunde und iPhone-App | Web-App/PWA; TestFlight optional später | Beta-Prüfung bei externen Testern unbelegt |
| D26 | Name bei Registrierung | optional | Datenminimierung, Art. 25 [Q23] |
| D27 | Mindestalter | Text „ab 14 Jahren“, keine Abfrage (G) | DSG § 4 Abs. 4 [G1] nennt 14 nur für Art. 6 Abs. 1 lit. a bei Diensten der Informationsgesellschaft; für Art. 9 und diese App → mit Fachperson klären |
| D28 | Einladender sieht | nur Name/E-Mail und Datum seiner Eingeladenen | nötig für Reset-Codes; keine Trainingsdaten (G) |
| D29 | Server-Logs | PB-Standard 5 Tage mit IP (echte IP erst mit `trustedProxy`), angegeben in der Erklärung | Sicherheit (Art. 32) gegen Minimierung abgewogen (G) |
| D30 | Widerruf B | `restrictions: []`, `medical_clearance`/`legacy_open` löschen, `B_DERIVED_KEYS` aus `tips.seen` (`clearance`, `plan:ask_tag:…`, seit Korrektur A2 auch abgelehnte Vorschläge `upd:S1:…` der gemiedenen Belastung) | Schlüssel entfernen hieße „nicht entschieden“ und brächte `LEGACY_AVOID` zurück; abgeleitete Tipps verraten die Angabe (G) |
| D31 | Kurztexte zur Verschlüsselung | nur die verschlüsselten Felder nennen, Klartext-Felder ausdrücklich | informierte Einwilligung (Art. 4 Z 11 [Q19], [Q10]); Wortlaut → mit Fachperson klären |

---

## 9 PR-Schnitte

Jeder Schnitt wird vor dem Commit geprüft mit `go test ./...` (bei Backend), `npm run test:unit`, `npm run build` und `npm run test:e2e`. Jeder hat einen eigenen Branch und PR. Ausgerollt wird nach CLAUDE.md (CI, Hostinger, `version.json`). Neue Funktionen bekommen Tests im selben Commit. CLAUDE.md (Struktur, Datenmodell, Regeln) wird je Schnitt nachgezogen.

**Testgrundlage (F1):**
- `mock-api.js` bekommt ein zweites Konto `u2` (`created` nach dem Stichtag, mit A) und ab F6 ein drittes `u3` (nach dem Stichtag, ohne A, wie im Dashboard angelegt).
- Neue Routen werden nachgebaut: `about`, `invite/*`, `account/*`.
- `consent_log` ohne Records-Zugriff wird nachgebildet; die Sperre ohne A ab F6, der E2E-Hook mit F-E1–F-E5.
- Das Testkonto `u1` bleibt Bestandskonto.

| PR | Inhalt | Tests | Risiken |
|---|---|---|---|
| **F0 Gerätetest** (mit F-E0) | `?dev`-Seite (Build-Flag): Blob-Download und Web Share in WKWebView, dazu `crypto.subtle` (F-E0) | Ergebnis als Kommentar; entscheidet über `ShareFile` und `Vault` | nur über CI-Simulator und TestFlight prüfbar; Simulator ≠ Gerät |
| **F1 Server-Grundlage** | Migrationen `invites`, `inviters`, `consent_log`, `users_auth_hardening` (inkl. `trustedProxy`, `deleteRule null`); Paket `backend/account` mit `about` (inkl. `ip_header`, `host_backup_days`), `consent` (ohne Sperre ohne A, die kommt mit F6), Backup-Hooks für `tl_private`; `docker-compose.yml` mit `environment:`-Platzhaltern, Werte nur in `.env` auf dem VPS; Mock-Erweiterung | Go `consent_test.go`, `TestUsersPrivate` (`DeleteRule == nil`, neue Collections), `signup_test.go` unverändert, RealIP-/Limiter-Test mit zwei `X-Forwarded-For`; Smoke-Test (about, neue Collections ohne Regeln, `authAlert`, kein Selbstlöschen per Records-API, zwei IPs getrennt); Unit `consent.js` | Settings-Migration gegen unbekannten Live-Stand (nur setzen, wenn leer); Rate-Limit `*:auth` darf E2E-Tests nicht bremsen (Mock unberührt, Go-Test mit eigenem Limit) |
| **F2 Konto löschen + Export (Server)** | Routen `account/delete`, `account/exists`, `account/export` mit Allowlist, Lösch-Liste in `tl_private` mit erneutem Löschen beim Start | Go `delete_test.go` (Regressionsfall eigene Übung + Sätze; Lösch-Liste; Restore-Fall), `export_test.go` (Allowlist gegen Schema); Smoke 401 | Export großer Konten (Stream, `body_log` ≤ 1 MB); Transaktion bei vielen Einheiten (SQLite, unkritisch – unbelegt, messen) |
| **F3 Datenschutz und Über** | `/datenschutz`, `/ueber`, `storageInfo.js` (inkl. fester Einträge `pocketbase_auth`, Service-Worker-Cache, `hr-recording.json`, ggf. Schlüsselbund), Lizenzseite, `POLICY_VERSION`, Kurztexte nach 6.3; „Schulter Ø“ für neue Konten weg (Go + `localNotify.js`) | Unit `storageInfo.test.js` (jeder `tl-*`-Schlüssel und jedes Präfix im Code steht in der Liste, `DEVICE_KEYS` stimmen überein, feste Einträge vorhanden), `consentText.test.js` (6.3); `push_test.go`, `localNotify.test.js`; E2E `datenschutz.spec.js` (ohne Login erreichbar, Platzhalter ohne Umgebungswerte, Werte aus `/api/about`, Sicherungsfrist = längere Frist); `ui.spec.js` (360 px, Touch-Ziele) | Rechtstext ist Entwurf (10); Lizenzangaben hängen am Paket Übungsmedien |
| **F4 Kontobereich** | Konto-Unterseite, Passwort ändern (Re-Auth), Export-UI (Fortschritt, Abbrechen, Download/`ShareFile`), Konto löschen (Sheet, Passwort, „Konto gelöscht“, Gerät leer inkl. `tl-vault`), 401-Behandlung mit `account/exists` (andere Geräte leeren), Schutz beim Kontowechsel (Hilfsinstanz mit Speicher-AuthStore, `claimDevice` erst danach), Abmelden umgezogen | Unit `account.test.js` (Kontowechsel mit Outbox blockiert, ohne löscht, gelöschtes Vorgängerkonto verwirft ohne Rückfrage), `exportData.test.js` (pending markiert, E2E-Einsetzen); E2E `konto.spec.js`: Passwort ändern (anderer Kontext 401 → Login, Daten bleiben), Konto löschen in Kontext A → Kontext A′ beim nächsten Laden leer und ohne geplante Mitteilungen, Kontowechsel mit Ereignis „online“ während des Sheets (nichts landet beim neuen Konto), Export-Datei enthält Kategorien, Löschen fragt zweimal und leert `localStorage`, offline gesperrt; `ersterblick.spec.js` | Re-Auth-Wettlauf mit laufendem `authRefresh`; Abmelden-Logik nicht doppelt bauen (gemeinsame Funktion) |
| **F-E0–F-E5 E2E Stufe 1** | laut `freunde-e2e.md` 12; bei Plugin `Vault` auch `clear(uid)` für Abmelden, Kontowechsel und Konto löschen | dort; dazu Test, dass `clear(uid)` aufgerufen wird | dort; Freunde-Hook „Klartext bei neuem Konto → 400“ muss vor F8 live sein |
| **F6 Einwilligung im Onboarding** | Bildschirm 5b (B), „Deine Daten“ nur ohne A (Bestandskonto freiwillig, Dashboard-Konto Pflicht), Policy-Änderung, Widerruf B (Schalter, `B_DERIVED_KEYS`, Rückgängig), Strip vor Upload mit frischem Server-Stand, Sperre der Einschränkungs-Karte ohne B, Outbox/`userField` halten ohne A an, **Server-Sperre ohne A**, `onboarding.consent` nicht mehr schreiben | Unit `consent.test.js` (Zustände, Policy-Vergleich, Strip vor Upload, veralteter `tl-consent`, Bestandskonto „Nicht jetzt“ behält Einschränkungen, Stand unbekannt → kein Upload, `B_DERIVED_KEYS`); Go `consent_test.go` (Dashboard-Konto ohne A → 403, mit A frei); E2E `willkommen.spec.js` erweitert (neues Konto ohne B überspringt „Gesundheit“, mit B zeigt sie; Bestandskonto einmal, ohne Sperre; `u3` sieht Pflichtbildschirm, Outbox wartet), `coach.spec.js` (Karte gesperrt mit Grund, Widerruf setzt `restrictions: []` und Rückgängig, Bestandskonto mit „Nicht jetzt“ unverändert) | hängt an Einfach E7; Wechselwirkung mit `legacy_open` beim Bestandskonto (dort keine Sperre) |
| **F7 Reset-Code** | Route `invite/reset`, `account/reset`; Sheet „Passwort vergessen?“ am Login; Liste der Eingeladenen mit „Code zum Zurücksetzen“ | Go `reset_test.go`; E2E `passwort.spec.js` (Code erzeugen als `u1`, als `u2` zurücksetzen, altes Token ungültig, falscher Code, abgelaufen) | Missbrauch durch Einladende → nur `can_reset` (Vorgabe nur Bestandskonto) |
| **F8 Einladung und Registrierung (Freischaltung)** | Routen `invite`, `invite/list`, `revoke`, `check`, `redeem` (globaler Deckel); Seiten „Freund einladen“, `/registrieren` (Fragment-Code sofort per `replaceState` entfernt, Entwurf in `sessionStorage` ohne Passwort, D24-Prüfung vor `redeem`), Login-Zeilen; Sperre bis `operator_ok` | Go `invite_test.go`; E2E `einladung.spec.js` (Code erzeugen, kopieren; `/registrieren#code=` vorbelegt, danach enthält `location.hash` keinen Code; Fehlerfälle; Registrierung → angemeldet → `/willkommen`; Kontingent erschöpft; `operator_ok` false → Zeile gesperrt mit Grund); `ui.spec.js` | Wettlauf zweier gleichzeitiger `redeem` mit demselben Code (Transaktion, Go-Test); Fragment geht bei manchen Messengern verloren (dann Code abtippen) |
| F9 Mail (gebaut am 1. 1. 2027) | Passwort per Mail und E-Mail ändern, beide mit Code statt Link | Go mit Test-Mailer, E2E mit Mock | Nutzerhandlung; Zustellbarkeit |
| F-E6 Stufe 2 (später) | `freunde-e2e.md` 10 | dort | dort |

**Reihenfolge:** F0 und F1 parallel → F2 → F3 → F4 → F-E1–F-E5 (F-E0 mit F0) → F6 → F7 → **F8 zuletzt**. Erst F8 öffnet die Tür. Bis dahin ändert sich für das Bestandskonto nur Sichtbares: Konto-Bereich, Datenschutzseite, einmal Einwilligung, Export, Löschen.

**Nach dem Ausrollen von F1 (Agent, ohne Nutzer):**
- `/api/about` meldet `ip_header: true` (sonst war `trustedProxy` live schon anders gesetzt: Wert ansehen, nicht überschreiben, im PR vermerken).
- Über den Hostinger-Connector VM-Sicherungen und Snapshots der VM 1972658 samt Aufbewahrung ermitteln und als `TL_HOST_BACKUP_DAYS` setzen; nicht ermittelbar → leer lassen („Angaben folgen“).

**Nach jedem Deploy ab F1:** zusätzlich zu `version.json` prüfen, dass `/api/about` `operator_ok` und `ip_header` unverändert meldet (Umgebungswerte überstehen das Update?).

**Revision 8. 12. 2026 (Nutzer):** Die Betreiberangaben setzt der Agent nach F8 nicht; sie kommen erst, wenn die Datenschutzerklärung geprüft ist. Bis dahin bleiben Einladen und Registrieren über `operator_ok` gesperrt (Protokoll `2026-12-08-extras-f8-ef5.md`).

**Nach dem Ausrollen von F8 (Agent, ohne Nutzer):**
- Über den Hostinger-Connector die Umgebungswerte prüfen bzw. setzen (3.7, 10)
- Standort der VM prüfen und `TL_SERVER_LOCATION` setzen
- Backup-Einstellung und `authAlert` im Live-Stand prüfen
- `/api/about` ansehen
- Es wird keine Einladung erzeugt. Das ist eine Handlung des Betreibers.

---

## 10 Offen und Nutzerhandlungen

**Nutzerhandlungen (nur zwingende, alle optional bzw. später; das Paket läuft ohne sie)**
1. **Betreiberangaben** (`TL_OPERATOR_NAME`, `TL_OPERATOR_CONTACT`, `TL_OPERATOR_PLACE`):
   - Der ausrollende Agent setzt sie über den Hostinger-Connector, wenn sie dort eindeutig als Kontaktdaten des Kontoinhabers vorliegen.
   - Sonst trägt sie der Betreiber in die `.env` neben der `docker-compose.yml` auf dem VPS ein (3.7).
   - Ohne sie bleibt nur „Freund einladen“ gesperrt.
   - `TL_HOST_BACKUP_DAYS` und `TL_CODE_PEPPER` brauchen keine Nutzerhandlung: Ersteres ermittelt der Agent, sonst „Angaben folgen“; Letzteres erzeugt der Server selbst.
   - Das Veröffentlichen von Name und Ort ist eine Folge der Empfehlung D20.
2. **SMTP-Secret** (F9): nur für Mail-Reset und E-Mail-Wechsel. Seit 14. 12. 2026 eingetragen. Ohne SMTP: Reset-Code bzw. Dashboard.
3. **AV-Vertrag mit dem Hoster** annehmen bzw. ablegen (Art. 28 [Q19]). Ob der Standardvertrag reicht → mit Fachperson klären.
4. **Einladung erzeugen und weitergeben:** gewollte Handlung des Betreibers, kein Bauschritt.
5. **TestFlight für Freunde** (App Store Connect): optional; ob externe Tester eine Beta-Prüfung brauchen, ist unbelegt.
6. **E2E für das eigene Konto einschalten:** optional, nach dem TestFlight-Build (`freunde-e2e.md` 9).

**Mit Fachperson klären** (empfohlen vor der ersten Einladung, keine technische Voraussetzung; Nummern aus Rechtsrahmen 3)
1. Haushaltsausnahme und ErwGr 18 Satz 3; spielt „nur auf Einladung“ eine Rolle? (Nr. 1)
2. Verantwortlichkeit allein oder gemeinsam mit den Freunden (Nr. 2)
3. Personenbezug verschlüsselter Inhalte; Folgen für Art. 15, 17, 20 und für den Export mit Chiffretext (Nr. 3)
4. AV-Vertrag des Hosters (Nr. 4)
5. Datenschutz-Folgenabschätzung nach Art. 35 (Nr. 5)
6. Form der „ausdrücklichen“ Einwilligung je Kategorie; Wortlaut A/B (Nr. 6)
7. Widerruf A über „Konto löschen“ mit Passwort „so einfach wie die Erteilung“? (Art. 7 Abs. 3 [Q18])
8. Genügt `consent_log` als Nachweis, auch nach dem Löschen des Kontos? (Art. 7 Abs. 1 [Q18])
9. Mindestalter: DSG § 4 Abs. 4 [G1] nennt 14 Jahre für Einwilligungen nach Art. 6 Abs. 1 lit. a bei Diensten der Informationsgesellschaft; gilt das für die Einwilligung nach Art. 9 und für diese App, und genügt der Hinweis „ab 14“? (Rechtsrahmen 1 d, unbelegt Nr. 7)
10. Reichen die Kurztexte zur Verschlüsselung für eine informierte Einwilligung (6.3; Art. 4 Z 11 [Q19], [Q10])?
11. Impressum/Offenlegung (ECG § 5, MedienG § 25) und Anwendbarkeit TKG § 165 bei fehlendem Entgelt (Rechtsrahmen 1 d/e, unbelegt Nr. 7/8)
12. Backups und Löschung (DSG § 4 Abs. 2, Auslegung), auch Sicherungen beim Hoster und die Lösch-Liste mit Konto-IDs
13. Endfassung der Datenschutzerklärung; der DSGVO-Wortlaut stammt aus RIS-Wiedergaben, EUR-Lex war gesperrt (Rechtsrahmen 3 unbelegt Nr. 1)

**Unbelegt (technisch)**
1. Blob-Download und Web Share in WKWebView (F0)
2. `crypto.subtle` und IndexedDB-`CryptoKey` unter `capacitor://localhost` (F-E0)
3. Live-Stand der PB-Einstellungen (SMTP, `appURL`, Backups, Rate-Limits, `trustedProxy`) – erst nach dem Deploy sichtbar
4. Standort der VM
5. Ob Hostinger VM-Sicherungen bzw. Snapshots anlegt und wie lange sie bleiben (`TL_HOST_BACKUP_DAYS`, 3.7)
6. Ob eine `.env` bzw. über den Connector gesetzte Umgebungswerte das automatische `docker/trainingslog/update` überstehen (geprüft nach jedem Deploy über `operator_ok`)
7. Ob Caddy `X-Forwarded-For` standardmäßig setzt (geprüft nach F1 über `ip_header` und getrennte Zählung)
8. Ob ein Schlüsselbund-Eintrag des Plugins `Vault` das Löschen der App überdauert
9. Laufzeit von Export und Löschen bei großen Konten (messen in F2)
10. Ob Messenger das URL-Fragment `#code=` erhalten
11. Apple-Richtlinie 5.1.1(v) am Original

**CLAUDE.md-Ergänzungen bei der Umsetzung**
- Struktur: `backend/account`, `lib/invite.js`, `lib/consent.js`, `lib/storageInfo.js`, `lib/exportData.js`, Routen `/registrieren`, `/datenschutz`, `/ueber`, Konto-Unterseiten
- Datenmodell: `invites`, `inviters`, `consent_log`, Einstellungen aus `users_auth_hardening`
- Regeln:
  - „Konten nur über `/api/invite/redeem`; `createRule` bleibt `null`“
  - „Einwilligung nur über `/api/account/consent`, nie per Migration oder nebenbei“
  - „neuer `tl-*`-Schlüssel → `storageInfo.js`“
  - „neues Feld an einer Collection mit Nutzerbezug → Export-Allowlist“
  - „Konto löschen: `sessions` vor `users`; nur über `/api/account/delete` (`users.deleteRule` null), Lösch-Liste in `pb_data/tl_private/`“
  - „Limits je IP brauchen `trustedProxy`; nach jedem Deploy `/api/about` (`operator_ok`, `ip_header`) prüfen“
  - „Kurztexte zur Verschlüsselung nennen nur verschlüsselte Felder (`consentText.test.js`)“
