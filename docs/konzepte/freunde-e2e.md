# Ende-zu-Ende-Verschlüsselung der Gesundheitsangaben – Konzept

Stand 4. 12. 2026. Teil des Freunde-Pakets. Grundlage: Code im Repo (Stand `a49727a` plus laufende Arbeit an #29), Rechtsrahmen (nicht im Repo), `einfach-onboarding.md` Abschnitt 4, Musterbuch-Abschnitt „Seiten: Konto & Freunde“ (`design/musterbuch.html` (Abschnitt `p-konto`), `docs/konzepte/design.md` 12.2).
**Keine Rechtsberatung.** Rechtliche Aussagen stammen nur aus dem Rechtsrahmen (Q-Nummern dort). Was dort offen ist, steht hier als „mit Fachperson klären“. Technische Aussagen ohne Beleg sind als **unbelegt** markiert. Markierungen: (G) Gestaltungsentscheidung, (F) Faustregel.

Der Nutzer entscheidet nichts mehr. Es gilt jeweils die Empfehlung. Eine Handlung des Nutzers ist für dieses Konzept nicht nötig. Optional bleibt nur, dass er selbst die Verschlüsselung für sein eigenes Konto einschaltet (siehe 9).

---

## 0 Empfehlung kurz

1. **Stufe 1 gehört ins Freunde-Paket und muss vor der ersten Einladung fertig sein.** Verschlüsselt werden die fünf Kontofelder `coach`, `profile`, `body_log`, `ex_notes` und `tips` als Ganzes. Alle Funktionen, die sie lesen, laufen schon heute nur im Client. Der Go-Server liest keines davon (Nachweis in 3). Damit bricht serverseitig nichts.
2. **Neue Konten (Freunde):**
   - Gesundheitsangaben gehen **nur verschlüsselt** an den Server.
   - Eingerichtet wird direkt nach „Einverstanden“ im Onboarding.
   - Mit „Später“ bleiben die Angaben **nur auf dem Gerät**. Am Server liegt dann nie Klartext.
   - Ein Go-Hook weist Klartext in diesen Feldern ab.
3. **Bestandskonto (Betreiber):** Die Verschlüsselung ist ein Angebot in Einstellungen → Konto → Sicherheit, Vorgabe aus. Er sollte sie erst einschalten, wenn die iPhone-App mit E2E per TestFlight installiert ist (siehe 9).
4. **Schlüssel:**
   - Zufälliger Datenschlüssel (AES-GCM 256).
   - Er ist zweimal eingepackt: mit der Passphrase (PBKDF2-HMAC-SHA256, 600 000 Iterationen, 16 Byte Salt) und mit einem Wiederherstellungscode (120 bit, Crockford-Base32, 6 × 4 Zeichen).
   - Die Passphrase ist **nicht** das Login-Passwort. Der Server sieht das Login-Passwort bei jeder Anmeldung, siehe 5.4.
5. **Stufe 2 als eigener späterer Schnitt, nicht blockierend:** `sessions.note`, `shoulder`, `hr_avg`/`hr_max`/`hr_series`/`hr_source` und `cardio_logs.avg_hr`. Das ist deutlich aufwendiger (Outbox, Bearbeiten, Auswertung, Puls-Import, Go-Wochenrückblick, Regeln für alte Clients).
6. **Nicht verschlüsselt (Stufe 3 wird nicht empfohlen):**
   - Sätze, kg, Wdh, Dauer, Art, Cardio-Minuten, `goal_log`, `notify`, `plates`, `load_steps`, `lift_goals`, `onboarding`.
   - Grund: Wochenrückblick, Erinnerungen und Upload-Hinweis brauchen sie am Server.
   - Dass sie keine Gesundheitsdaten sind, ist eine **Auslegung, unbelegt**.
7. **Passphrase und Code beide vergessen:** Die verschlüsselten Angaben sind verloren, auch für den Betreiber. Trainings, Routinen und Wochenplan bleiben erhalten. „Verschlüsselte Angaben zurücksetzen“ startet neu.
8. **Erster Umsetzungsschritt ist ein Gerätetest:** Ob `crypto.subtle` in der App unter `capacitor://localhost` verfügbar ist, ist **unbelegt**. Fehlt es, gibt es ein natives Fallback ohne neue Abhängigkeit (5.6).

---

## 1 Ziel und Grenzen

**Schützt gegen:**
- Lesen am Server durch Betreiber, Hoster, Angreifer auf dem VPS und PocketBase-Backups
- Admin-Dashboard `/_/`
- Datenbankkopien

**Schützt nicht gegen:**
- **Das entsperrte Gerät.** Der lokale Cache `tl-*` bleibt im Klartext, siehe 7.9.
- **Manipulierten App-Code.** Wer die Web-App ausliefert, also der Betreiber, könnte Code einschleusen, der die Passphrase abgreift. Das ist bei jeder Web-App so. Die iPhone-App ist über TestFlight gebaut, das Risiko gilt dort für den Build.
- **Metadaten.** Sichtbar bleiben: *dass* und *wann* jemand Angaben gespeichert hat, deren ungefähre Größe und die Zahl der Körpereinträge über die Größe der Blobs.
- **Daten, die über Stufe 1 hinaus im Klartext bleiben** (siehe 2).

**Rechtliche Einordnung** (nur aus `rechtsrahmen.md`):
- Verschlüsselung ist eine Maßnahme nach Art. 32 Abs. 1 lit. a („die Pseudonymisierung und Verschlüsselung personenbezogener Daten“) [Q16].
- Bei einer Verletzung kann die Benachrichtigung der Betroffenen entfallen, wenn die Daten „etwa durch Verschlüsselung“ unzugänglich sind (Art. 34 Abs. 3 lit. a) [Q20].
- Für den Betreiber bleiben die verschlüsselten Daten **wahrscheinlich personenbezogen**: Sie hängen an einem identifizierten Konto, und Art. 34 Abs. 3 lit. a setzt das voraus (Rechtsrahmen 1 b, 2.3).
- Daraus folgt: **E2E ersetzt die Einwilligung nach Art. 9 Abs. 2 lit. a nicht** (Rechtsrahmen 1 c). Die Zustimmung im Onboarding bleibt nötig.
- Ob nur noch Metadaten unter Art. 9 fallen und was das für Auskunft (Art. 15), Export (Art. 20) und Löschung bedeutet → **mit Fachperson klären** (Rechtsrahmen 3, Punkt 3).

---

## 2 Felder: Einordnung und Stufe

„Gesundheitsdatum?“ folgt dem Rechtsrahmen 2.4: Verletzungen und Einschränkungen sind es nach dem Wortlaut von Art. 4 Z 15 eindeutig [Q15]. Für Puls, Gewicht und Umfänge ist es wahrscheinlich, aber **unbelegt**. Der Gedanke „Rückschlüsse auf den Gesundheitsstatus“ stammt aus einer im Urteil zitierten Kommentarstelle [Q24].

| Feld | Inhalt | Gesundheitsdatum? | Server (Go) liest? | Leser im Client | Stufe |
|---|---|---|---|---|---|
| `users.coach` | Einschränkungen, ärztliche Klärung, Ziele, Tage, Geräte, Vorlieben, `plan_applied`, Grabstein | Einschränkungen und Klärung: ja (Wortlaut). Rest: Auslegung | nein (`push_test.go` prüft `scheduled.go`) | `coach.js`, `plancheck.js`, `suggest.js`, `tips.js`, `exercises.js`, Picker, ExerciseForm/Info, RestrictionSheet, Einstellungen, Trainingsprofil, künftig Onboarding und `planupdate.js` (#29) | **1**, ganzes Feld |
| `users.profile` | Geschlecht, Geburtsjahr, Gewicht, Körperfett, Ruhepuls, HFmax, Größe, Zielgewicht | wahrscheinlich (unbelegt) | nein | `profile.js`, `energy.js` (kcal), `hr.js` (Zonen), `body.js` (BMI), `tips.js`/`plancheck.js`/`suggest.js` (ab 65), `health.js` (kcal ins Workout) | **1** |
| `users.body_log` | Gewicht, Körperfett, Umfänge je Tag | wahrscheinlich (unbelegt) | nein | `body.js` (Körper-Tab, Start, `profileFromLog`), künftig B5/Z1 im Vorschlag | **1** |
| `users.ex_notes` | Freitext je Übung | möglich (Freitext, z. B. Beschwerden) | nein | `exNotes.js`, Einheit, Verlauf-Sheet | **1** |
| `users.tips` | gesehene/ausgeblendete Tipps | indirekt: `seen.clearance`, `seen.shoulder_rise`, `seen.age65` verraten Profil- und Gesundheitsangaben (`lib/tips.js:317-352`) | nein (`push_test.go`) | `tips.js`, TipCard/TipLine, Plan-Check-Ausblenden | **1** |
| `users.onboarding` (neu, Einfach-Paket) | Status, `consent { v, at }` | nein | – | Onboarding | **bleibt Klartext**: Der Betreiber muss die Einwilligung nachweisen können (Art. 7 Abs. 1) [Q18] |
| `users.goal_log`, `phase_log`, `notify` | Wochen-Soll, Wochenplan, Uhrzeiten, Zeitzone | nein (Auslegung) | **ja**: Wochenrückblick, Erinnerungen, Zeitzone im Puls-Import (`scheduled.go:230-233`, `settings.go:104`, `hrimport.go:314`) | – | bleibt Klartext |
| `users.plates`, `load_steps`, `lift_goals` | Scheiben, Gewichtsschritte, Kraftziele | nein | nein | Einheit | bleibt Klartext (G, kein Nutzen) |
| `users.progress` (neu, Erfolge EF-1) | Pausen der Wochenserie (nur Datum, kein Grund); später gefeierte Meilensteine, Schalter „Erfolge zeigen“ | nein | nein | Auswertung, Startseite | bleibt Klartext (G): nur Datumswerte und Kennungen, kein Gesundheitsdatum ([`erfolge.md`](erfolge.md) 7) |
| `users.break_notes` (neu, 22. 12. 2026) | Grund einer Pause (Krank, Urlaub, Viel los, Anderes) | ja bei „Krank“ | nein (`push_test.go`) | Pausen-Sheet, Start, Verlauf | **1**, nie Klartext am Server (`encryptedOnly`), ohne Verschlüsselung nur auf dem Gerät |
| `sessions.note` | Freitext (max. 1000) | möglich | nein | Bearbeiten, Liste | **2** |
| `sessions.shoulder` | Beschwerden 0–10 | wahrscheinlich: Skala „0 keine Beschwerden … 10 stark“ (Auslegung, unbelegt) | **ja**: „Schulter Ø“ im Wochenrückblick (`scheduled.go:246`, Text `:147`) | `stats.js`, Liste, Auswertung „Schulter“, Tipp `shoulder_rise`, CSV, `localNotify.js:119` | **2** |
| `sessions.hr_avg`/`hr_max`/`hr_series`/`hr_source`, `cardio_logs.avg_hr` | Puls | wahrscheinlich (unbelegt) | nein | Bearbeiten, Zusammenfassung, Liste, Health, CSV (Ø/max), `hrImport.js` | **2** |
| `hr_imports.samples` | Rohpuls aus Apple Health (≤ 14 Tage) | wahrscheinlich | **ja**: parsen, mitteln, zusammenführen (`hrimport.go`) | `hrImport.js` | **Ausnahme**: bleibt Klartext (siehe 10.3) |
| `sessions.rpe`, Sätze, kg, Wdh, Dauer, `kind`, `cardio_logs.minutes/phase`, `plan_trace` | Training | Auslegung: eher nein (unbelegt) | `kind`, `started`, `cardio_logs.phase/minutes` ja | Auswertung, Rekorde, Plan-Check, Tipps | bleibt Klartext |
| künftig Fortschrittsfotos (Paket 4) | Bilder | wahrscheinlich | – | – | gleicher Datenschlüssel, vor dem Upload verschlüsselt (Ausblick) |

**Ergebnis der Code-Prüfung:**
- In `backend/` (ohne Tests) kommt keiner der Namen `"coach"`, `"profile"`, `"body_log"`, `"ex_notes"`, `"tips"`, `"note"`, `hr_series` oder `hr_avg` vor (grep am 4. 12.).
- Der Go-Server liest von `users` nur `notify`, `goal_log` und `phase_log`.
- Von `sessions` liest er nur `kind`, `started` und `shoulder`, von `cardio_logs` nur `phase` und `minutes`.

---

## 3 Was der Server braucht

| Funktion | liest | Auswirkung von E2E |
|---|---|---|
| Wochenrückblick So 19:00 (`push/scheduled.go:SummarizeWeek`) | `goal_log`, `phase_log`, Vorlagen-`phases`, `sessions.kind/started/shoulder`, `cardio_logs.phase/minutes` | Stufe 1: keine. Stufe 2: „Schulter Ø“ entfällt bei E2E-Konten (10.2) |
| Erinnerung „Heute: <Routine>“ | `notify`, `templates.name`, Einheiten am Tag | keine |
| Upload-Hinweis | `push_jobs`, `sessions.client_id` | keine |
| Pausen-/Timer-Meldungen | Titel und Text kommen vom Client (`push_jobs.title/body`) | keine; Texte enthalten schon heute keine Profildaten (`push.test.js`) |
| Puls-Import (`hrimport`) | Schlüssel-Hash, `notify.tz`, Rohwerte | Rohwerte müssen am Server lesbar sein (10.3) |
| Kein Konto selbst anlegen (`signup_test.go`), `TestUsersPrivate` | Regeln | Neue Felder unterliegen derselben Regel `users` = nur Besitzer |

---

## 4 Funktionen, die Klartext brauchen (alle im Client)

| Funktion | Felder | wo | gesperrt (7.8) |
|---|---|---|---|
| Plan-Check (Karte /plan, Editor, Soll-Spalte) | `coach.restrictions` (Meiden/Klären), `coach.work`, `profile.birth_year` (ab 65), Routinen/Plan (Klartext) | `lib/plancheck.js` (rein, bekommt `ctx`) | Regeln aus Einschränkungen nicht berechenbar → Karte zeigt „Einschränkungen verschlüsselt – entsperren“ statt eines unvollständigen Checks |
| Planvorschlag / Onboarding „Dein Plan“ / Ganzkörper A/B | `coach` (Tage, Minuten, Ziele, Schwerpunkt, `missing`, `prefs`, Einschränkungen), `profile` (Alter, Gewicht, Größe, `goal_kg`), `body_log` (Taille, aktuelles Gewicht: B5/Z1) | `lib/suggest.js`, `routine.js:starterOptions` | **nicht anbieten**: Ohne Einschränkungen würde ein gemiedener Platz vorgeschlagen. Knopf gesperrt mit Grund |
| Tipps | `tips` (Zustand), `coach` (Ziele, Klärung, Arbeit), `profile` (Alter), Sitzungen (Klartext; `shoulder` ab Stufe 2 entschlüsselt) | `lib/tips.js` | keine Tipps, bis entsperrt; sonst würde ein Tipp mit „Verstanden“ wieder erscheinen |
| Auswertung | Sitzungen (Klartext), `goal_log` (Klartext), Volumen; Schulter-Tab ab Stufe 2 entschlüsselt | `lib/stats.js`, `volume.js` | Stufe 1: nichts gesperrt |
| Picker / Übungs-Infos | `exerciseFlags` aus `coach` | `ExercisePicker.svelte`, `coach.js:193` | Zeile „Markierungen für Einschränkungen fehlen – entsperren“ |
| Kalorien, Pulszonen, BMI | `profile`, `body_log` | `energy.js`, `hr.js`, `body.js` | wie fehlendes Profil, mit `lock` und „verschlüsselt“ (Musterbuch) |
| Apple Health (Workout-kcal) | `profile` | `health.js:workoutPayload` | ohne Profil keine kcal (wie heute) |
| Onboarding-Auslöser (Einfach 4.6 Bedingung 5) | `coach.cleared`, `coach.plan_applied` | Start | gesperrt = unbekannt → **nicht** automatisch starten (G) |
| Bestandskonto-Rückfall | `coach.restrictions` fehlt → `LEGACY_AVOID` | `coach.js:178-186` | gesperrt bei Bestandskonto → Rückfall gilt weiter (sicher, meidet mehr) |

**Sicherheitsregel (G):** Gesperrt ist nicht dasselbe wie leer. `coach.get()` darf im gesperrten Zustand nicht `{}` liefern, als wäre nichts entschieden. `userField` bekommt dafür den Zustand `locked` (7.1). Alles, was aus Einschränkungen etwas vorschlägt, fragt ihn ab.

---

## 5 Kryptografie

### 5.1 Schlüssel

```
DEK  = AES-GCM 256, zufällig (crypto.subtle.generateKey), je Konto, Kennung kid (8 Byte zufällig, hex)
KEKp = PBKDF2-HMAC-SHA256(Passphrase NFC, saltP 16 Byte, 600 000) → AES-GCM 256 (nur wrapKey/unwrapKey)
KEKr = HKDF-SHA256(Code-Bytes 15 Byte, saltR 16 Byte, info "tl-recovery-v1") → AES-GCM 256
wp   = AES-GCM(KEKp, iv 12 Byte, AAD "tl|<uid>|dek|<kid>").wrapKey("raw", DEK)
wr   = AES-GCM(KEKr, iv 12 Byte, AAD "tl|<uid>|dek|<kid>").wrapKey("raw", DEK)
Feld = AES-GCM(DEK, iv 12 Byte zufällig je Schreiben, AAD "tl|<uid>|<feld>|1").encrypt(UTF-8 JSON)
```

- **PBKDF2-HMAC-SHA256 mit 600 000 Iterationen.**
  - Quelle: OWASP Password Storage Cheat Sheet: „PBKDF2-HMAC-SHA256: 600,000 iterations (recommended)“; außerdem „If FIPS-140 compliance is required, use PBKDF2 with a work factor of 600,000 or more and set with an internal hash function of HMAC-SHA-256“ (abgerufen 4. 12. 2026 als Markdown aus dem GitHub-Repository `OWASP/CheatSheetSeries`, Datei `cheatsheets/Password_Storage_Cheat_Sheet.md`; lokale Kopie, nicht im Repo; die Website cheatsheetseries.owasp.org war hier nicht erreichbar).
  - Die Empfehlung gilt dort für das **Speichern von Passwörtern**. Die Übertragung auf die Ableitung eines Schlüssels ist eine (F).
  - Argon2id steht bei OWASP an erster Stelle, ist in WebCrypto aber nicht verfügbar. Ohne neue Abhängigkeit bleibt PBKDF2 (MDN `SubtleCrypto.deriveKey`: „For that, use PBKDF2“).
- **Salt 16 Byte.** OWASP verlangt einen eindeutigen, zufälligen Salt je Passwort. 128 bit ist (F); die NIST-Fundstelle SP 800-132 war nicht abrufbar (**unbelegt**).
- **Parameter am Datensatz** (`crypt.kdf`). Damit lassen sich die Iterationen später erhöhen: Beim nächsten Entsperren wird mit dem neuen Wert neu eingepackt (G).
- **Dauer auf dem iPhone 12 ungemessen (unbelegt).** Ziel unter 1,5 s (G), messen im Gerätetest F-E0. Ist es deutlich langsamer, bleibt der Wert trotzdem bei 600 000 (OWASP), und es gibt eine Fortschrittsanzeige.
- **HKDF für den Code** statt PBKDF2: Der Code hat 120 bit Zufall und braucht keine Streckung (G).
- **AAD bindet jeden Blob an Konto und Feld.** Der Server kann Blobs nicht zwischen Feldern oder Konten vertauschen, ohne dass die Prüfung scheitert (G).
- **Falsche Passphrase** = `unwrapKey` scheitert am GCM-Tag (`OperationError`). Einen eigenen Prüfwert braucht es nicht.

### 5.2 Passphrase

- Mindestens **12 Zeichen** (G). Beim Prüfen wird NFC normalisiert, sonst nicht verändert.
- Stärkeanzeige ohne Bibliothek (keine neue Abhängigkeit), als Heuristik aus Länge, Zeichenklassen und Wiederholungen (G):
  - 4 Balken plus Wort, `aria-live="polite"` (Musterbuch)
  - „schwach“ unter 12 Zeichen oder bei nur einer Zeichenklasse unter 16
  - „stark“ ab 20 Zeichen oder ab 16 mit drei Klassen
  - schwach wird nicht gesperrt, solange es mindestens 12 Zeichen sind
- Hinweistext: „Am besten vier zufällige Wörter oder vom Passwort-Manager erzeugt. Nicht dein Login-Passwort.“
- `autocomplete="new-password"` (Musterbuch). iOS kann eine erzeugte Passphrase im Schlüsselbund ablegen; ob das für ein zweites Passwortfeld derselben Domain gut funktioniert, ist **unbelegt** (Gerätetest).
- Der Schutz gegen den Betreiber hängt allein an der Passphrase: Er hat Salt und `wp` und könnte offline raten. Deshalb die Mindestlänge.

### 5.3 Wiederherstellungscode

- 15 Byte Zufall → **24 Zeichen Crockford-Base32**, angezeigt als 6 Blöcke à 4 Zeichen in Zahlenschrift (`K7M2-9QXD-…`). Das Alphabet hat keine verwechselbaren Zeichen; die Eingabe akzeptiert Kleinbuchstaben, O→0, I/L→1 und Leerzeichen bzw. Bindestriche.
- **Abweichung vom Musterbuch** (8 Wörter, G):
  - Es entfällt eine selbst zu prüfende deutsche Wortliste mit 2048 Wörtern. Umlaute und Schreibvarianten machen sie fehleranfällig.
  - 8 Wörter aus 2048 ergäben nur 88 bit.
  - Der Stil passt zum Einladungscode („ohne verwechselbare Zeichen“).
  - Der Musterbuch-Frame wird angepasst: „Schreib diesen Code auf“, 6 nummerierte Blöcke.
- **Bestätigen:** Häkchen „Ich habe den Code sicher notiert“ **und** einen zufällig gewählten Block abtippen (G, über das Musterbuch hinaus). Ein verlorener Code ist nicht ersetzbar, deshalb der zusätzliche Schritt.
- Angeboten werden „Kopieren“ und „Als Datei sichern“ (Textdatei `trainingslog-wiederherstellung.txt`, ohne E-Mail). „Teilen“ gibt es nicht, damit der Code nicht in Chats landet (G).

### 5.4 Warum nicht das Login-Passwort

- PocketBase bekommt das Passwort bei jeder Anmeldung im Klartext über TLS (`authWithPassword`). Ein daraus abgeleiteter Schlüssel wäre für den Betreiber berechenbar, also kein E2E.
- „Passwort vergessen“ setzt das Passwort über einen Mail-Link zurück (Musterbuch; braucht SMTP). Hinge der Schlüssel daran, wären die Daten nach jedem Zurücksetzen verloren.
- Daher: **Passwortwechsel und Passwort-Reset ändern nichts an der Verschlüsselung, die Passphrase ändert nichts am Login** (7.6).

### 5.5 Speichern am Gerät

- Der DEK wird nach dem Entsperren **nicht extrahierbar** (`unwrapKey(..., extractable: false)`) in IndexedDB abgelegt: DB `tl-vault`, Store `keys`, Schlüssel = uid, Wert `{ kid, key: CryptoKey }`.
- Einmal je Gerät entsperren, nicht bei jedem Start.
- Ob Safari bzw. WKWebView einen `CryptoKey` in IndexedDB speichern können, ist **unbelegt** (Gerätetest F-E0).
- Rückfall: Der Schlüssel hält nur im Speicher, und die App fragt bei jedem Kaltstart nach der Passphrase (G).
- Nicht extrahierbar heißt: Ein Script auf dem Gerät kann entschlüsseln, solange es läuft, den Schlüssel aber nicht mitnehmen. Gegen XSS hilft das nur begrenzt.
- **Kontodaten:** Abmelden und Kontowechsel löschen die DB `tl-vault`. `account.js` löscht heute nur `localStorage`-Schlüssel und muss um IndexedDB erweitert werden. Kein Eintrag in `DEVICE_KEYS`.

### 5.6 Verfügbarkeit von WebCrypto

- **Browser/PWA:**
  - Safari unterstützt `SubtleCrypto.deriveKey` (PBKDF2) ab Safari 11, `wrapKey`/`unwrapKey`/`encrypt` ab 7.
  - Ab Safari 15 braucht `crypto.subtle` einen sicheren Kontext.
  - Quelle: MDN browser-compat-data `api/SubtleCrypto.json` und `api/Crypto.json`, abgerufen 4. 12. 2026.
  - <live-url> ist sicher. Die Vite-Vorschau der E2E-Tests unter `localhost` ebenso (Chromium).
- **iPhone-App (WKWebView, `capacitor://localhost`):**
  - Ob die Seite dort `isSecureContext` ist und `crypto.subtle` hat, ist **unbelegt**.
  - Es gibt widersprüchliche Forenberichte: ein Ionic-Forum-Thread „crypto.subtle“ meldet Fehlschläge, ein WebKit-Bug zur Kamera nennt `isSecureContext` = true. Laut WebKit-Bug 271345 werden Schemes mit Handler bei Mixed Content als sicher behandelt; das ist nicht dasselbe.
  - Die App nutzt heute nirgends `crypto.*` (grep in `web/src`).
  - → **Schnitt F-E0** prüft im Simulator-Build (CI `ios.yml`) und per TestFlight: `isSecureContext`, `crypto.subtle`, PBKDF2-Dauer und `CryptoKey` in IndexedDB.
  - **Fallback ohne neue Abhängigkeit:** natives Plugin `Vault` (Swift, wie `HeartRatePlugin`).
    - CryptoKit `AES.GCM` und CommonCrypto `CCKeyDerivationPBKDF` (beides Systembibliotheken), Schlüssel im iOS-Schlüsselbund.
    - `vault.js` wählt WebCrypto oder Plugin mit gleichen Formaten. Unit-Tests prüfen, dass beide Pfade dieselben Testvektoren erzeugen; für Swift laufen sie in CI auf macOS.
- **Node (Unit-Tests):** `globalThis.crypto.subtle` ist vorhanden; `vault.js` bleibt testbar wie die übrigen reinen Module.

---

## 6 Datenmodell und Server

### 6.1 Migration (nur additiv)

`<ts>_user_vault.js`, mit `up`/`down`:

| neues Feld | Typ | maxSize | Inhalt |
|---|---|---|---|
| `crypt` | JSON | 4 000 | `{ v: 1, kid, alg: "A256GCM", kdf: { name: "PBKDF2", hash: "SHA-256", iter: 600000, salt }, wp: { iv, ct }, wr: { salt, iv, ct }, created, changed }` (Base64url) |
| `e2e_on` | Bool | – | E2E ist aktiv (für Server-Hook und Wochenrückblick) |
| `enc_coach` | JSON | 30 000 | `{ v: 1, kid, iv, ct }` |
| `enc_profile` | JSON | 4 000 | dto. |
| `enc_body_log` | JSON | 1 500 000 | dto. (Klartext ≤ 1 MB, `1796659200_body_log_size.js`; Base64 plus GCM ≈ × 1,34) |
| `enc_ex_notes` | JSON | 30 000 | dto. |
| `enc_tips` | JSON | 30 000 | dto. |
| `enc_break_notes` | JSON | 8 000 | dto. (seit 22. 12. 2026, Grund einer Pause; `break_notes` geht nie als Klartext hoch, auch ohne `e2e_on`) |

- **Ein Feld je Wert**, nicht ein gemeinsames `vault`-Feld. Jedes `userField` schreibt sein Feld einzeln (`userField.js:52`). Bei einem gemeinsamen Feld würden zwei gleichzeitige Abgleiche sich gegenseitig überschreiben.
- **Keine Datenmigration.** Der Server hat keinen Schlüssel. Verschlüsselt wird nur im Client, durch eine Handlung des Kontoinhabers.
- Die Klartextfelder bleiben im Schema (alte Clients) und werden beim Einschalten auf `null` gesetzt.
- **Ganzes Konto am Stück:** Der Auth-Datensatz enthält alle Felder. `body_log` wird schon heute bei jedem `authRefresh` mitgeladen; das gilt dann für `enc_body_log` genauso (keine neue Last).

### 6.2 Server-Schutz gegen Klartext (Go-Hook)

Neues Paket `backend/vault` (wie `hrimport`). Es hängt an `OnRecordUpdateRequest("users")` und `OnRecordCreateRequest("users")`:

- Gilt für den Endzustand des Datensatzes, wenn `e2e_on = true` **oder** das Konto kein Bestandskonto ist (`created` ab 2026-12-04T00:00:00Z, gleiche Grenze wie `LEGACY_BEFORE` in `coach.js`):
  - `coach`, `profile`, `body_log`, `ex_notes` und `tips` müssen leer bzw. `null` sein, sonst 400 „Gesundheitsangaben nur verschlüsselt“.
- `e2e_on` darf nicht von `true` auf `false` (G: kein Ausschalten, siehe 7.7). Ausnahme ist „Zurücksetzen“: Dann sind gleichzeitig `crypt` und alle `enc_*` leer.
- `enc_*` brauchen einen gültigen Aufbau (`v`, `kid` = `crypt.kid`, `iv` 16 Zeichen Base64url, `ct`). Das ist eine reine Formprüfung, den Inhalt kennt der Server nicht.
- Superuser im Dashboard sind ausgenommen (Pflege).
- Warum ein Hook statt einer API-Regel: Ob `@request.body.coach:isset` zusammen mit `null` in der Regelsprache sicher prüfbar ist, ist **unbelegt**. Der Hook prüft den Endzustand eindeutig und ist mit Go-Tests gegen die echte DB abgedeckt.
  - Nachteil: Mit dem offiziellen Binary ohne Go-Teil (lokale Entwicklung) fehlt der Schutz. Das ist unkritisch, weil dort nur Testdaten liegen.
- Wirkung auf alte Clients: Ein alter Client, der Klartext schreibt, bekommt 400. Sein `userField` fängt den Fehler ab und hält die Änderung lokal als „dirty“ (`userField.js:65`). Am Server landet nichts.

### 6.3 Tests Server

- Go `vault_test.go` gegen die echte DB mit allen Migrationen:
  - Klartext bei E2E bzw. neuem Konto → 400
  - Einschalten in einem Update (enc + null + `e2e_on`) → ok
  - Ausschalten → 400
  - Zurücksetzen → ok
  - Formfehler → 400
  - Superuser → ok
- `TestUsersPrivate` um `crypt`, `e2e_on` und `enc_*` erweitern (fremdes Konto liest nichts).
- `push_test.go`: `scheduled.go` liest keine `enc_*` und kein `crypt`.
- Smoke-Test im Container: Migration läuft durch, Feld `crypt` vorhanden.

---

## 7 Abläufe

### 7.1 `userField` mit `secret`

`userField(field, fallback, normalize, { merge, secret: true })` für die fünf Felder.

**Lesen (`read`):**
- Wie heute aus `tl-<field>` (Klartext-Cache).
- Ohne Cache: Ist `record.e2e_on` gesetzt, ist das Ergebnis `{ value: fallback, locked: true }`, solange kein Schlüssel da ist. Sonst wie heute aus `record[field]`.

**Abgleich (`doSync`)** bei E2E:
- Herunter: `getOne(uid, { fields: 'enc_'+field })` → entschlüsseln (AAD) → `normalize` → Cache.
- Hoch: bei `merge` erst Server-Blob holen und entschlüsseln, dann wie heute zusammenführen, verschlüsseln und `update({ ['enc_'+field]: blob })`.
- Ohne Schlüssel: nichts hoch, nichts herunter; geänderte Werte bleiben „dirty“.

**Neue API:**
- `locked()`, Zustand über `.on()` mit `{ value, locked }`.
- `set()` im gesperrten Zustand **wirft** (G). Sonst würde ein leeres Formular den Serverstand ersetzen; `coach` hat kein `merge`.
- Die Oberfläche sperrt Speichern vorher mit Grund und „Entsperren“.

**Neue Konten ohne eingerichtete Verschlüsselung** (Pflicht, aber „Später“):
- Werte bleiben lokal „dirty“ und werden nie im Klartext hochgeladen.
- `pendingUserFields()` zählt sie, damit das Abmelden warnt (7.10).
- Nach dem Einrichten gehen sie verschlüsselt hoch.

`body_log` (`mergeLog`) und `tips` (`mergeTips`) führen weiterhin auf Klartext zusammen; die Entschlüsselung liegt davor. Damit überschreibt ein zweites Gerät nichts.

### 7.2 Einrichten

Einstiege:
- Onboarding direkt nach „Einverstanden“ (neuer Bildschirm **2b „Schutz für deine Angaben“**, vor „Über dich“; ergänzt Einfach 4.3)
- Einstellungen → Konto → Sicherheit
- Karte „Gesundheitsangaben sichern“ auf der Startseite, solange ein neues Konto lokale Angaben ohne Schlüssel hat (G, höchstens eine schließbare Karte)

Ablauf (nur online):
1. Passphrase zweimal (5.2).
2. Code anzeigen und bestätigen (5.3).
3. Im Client:
   - `generateKey` (DEK, vorübergehend extrahierbar), KEKp und KEKr erzeugen, einpacken.
   - Server-Stand aller fünf Felder holen und mit dem lokalen Stand zusammenführen (bei `body_log`/`tips` über `merge`).
   - Verschlüsseln.
4. **Ein** Update:
   ```
   { crypt, e2e_on: true, enc_coach, enc_profile, enc_body_log, enc_ex_notes, enc_tips, coach: null, profile: null, body_log: null, ex_notes: null, tips: null }
   ```
   Atomar am Datensatz. Der Hook lässt es zu, weil der Endzustand stimmt.
5. Den DEK nicht extrahierbar in `tl-vault` ablegen, die extrahierbare Kopie verwerfen.
6. Erfolg: „Verschlüsselt. Auf weiteren Geräten fragt die App einmal nach der Passphrase.“

Bricht der Ablauf vor Schritt 4 ab, ist nichts am Server. Scheitert Schritt 4, bleibt der alte Stand. Scheitert danach nur Schritt 5, entsperrt man mit der gerade gesetzten Passphrase.

Onboarding-Text auf 2b (Entwurf):
> „Trainingsprofil, Einschränkungen, Körperprofil, Körperdaten und Notizen zu Übungen werden auf diesem Gerät verschlüsselt, bevor sie gespeichert werden. Den Schlüssel kennst nur du – auch der Betreiber der App kann sie nicht lesen. Trainings, Puls, Schulterwert und Notiz je Einheit liegen unverschlüsselt am Server. Vergisst du Passphrase **und** Code, sind die verschlüsselten Angaben weg; deine Trainings bleiben.“
> (Angepasst nach Befund aus dem Freunde-Konzept 6.3: kein Versprechen über die verschlüsselten Felder hinaus.)

Knöpfe:
- „Einrichten“
- „Später“ → „Deine Angaben bleiben vorerst nur auf diesem Gerät.“

Ohne Zustimmung („Ohne Angaben zu Körper und Gesundheit weiter“) entfällt 2b.

### 7.3 Zweites Gerät / Neuinstallation

- Nach dem Login sieht das Gerät `e2e_on` und hat keinen Schlüssel. Der Zustand ist „gesperrt“, die Felder zeigen `lock` und „verschlüsselt“ (Musterbuch).
- Entsperren mit Passphrase oder „Mit Wiederherstellungscode“.
- Fehlversuche: Hinweis „Passphrase stimmt nicht“. Nach 5 Fehlern 5 min Pause (Musterbuch). Das ist nur Bedienung: Die echte Bremse ist PBKDF2, der Server sieht keine Versuche (G).
- Nach dem Entsperren `syncUserFields()`.

### 7.4 Mehrere Geräte gleichzeitig

- Jedes Gerät hat eine eigene Kopie des DEK.
- Ändert sich nur die Passphrase, ändert sich nur `crypt.wp`; die Geräte bleiben entsperrt.
- Wird der Schlüssel neu erzeugt (7.7 b), ändert sich `kid`. Geräte mit altem `kid` können neue Blobs nicht lesen, sind wieder gesperrt und fragen einmal nach der neuen Passphrase.

### 7.5 Offline

- Lesen und Ändern gehen offline wie heute über den Klartext-Cache. Hochgeladen wird beim nächsten `syncUserFields()`, verschlüsselt.
- Einrichten, Entsperren auf neuem Gerät, Passphrase ändern und Zurücksetzen gehen nur online (Musterbuch: „Alles hier nur online“).
- **Outbox:** In Stufe 1 unberührt, Einheiten bleiben Klartext. Stufe 2 siehe 10.1.

### 7.6 Login-Passwort ändern oder zurücksetzen

Keine Wirkung auf die Verschlüsselung. Der Text in „Passwort ändern“ bekommt eine Zeile:
> „Deine Passphrase für verschlüsselte Angaben bleibt gleich.“

### 7.7 Passphrase ändern, vergessen, Code neu

| Fall | Ablauf |
|---|---|
| Passphrase ändern | alte Passphrase **oder** Code → DEK entpacken (vorübergehend extrahierbar) → neuer Salt → `wp` neu. Daten unverändert |
| Neuen Code erzeugen | Passphrase → `wr` neu; der alte Code gilt nicht mehr |
| **(a)** Passphrase vergessen, Code vorhanden | „Mit Wiederherstellungscode“ → entsperren → neue Passphrase setzen → **neuer Code** (der alte war sichtbar im Spiel, G) |
| **(b)** beides vergessen, aber ein Gerät ist noch entsperrt | Das Gerät kann den nicht extrahierbaren DEK nicht neu einpacken. Deshalb **Schlüssel neu erzeugen** (G): alle fünf Felder mit dem alten DEK entschlüsseln, neuen DEK, neue Passphrase und neuen Code erzeugen, ein Update wie in 7.2 Schritt 4. Andere Geräte entsperren neu |
| **(c)** beides vergessen, kein entsperrtes Gerät | Die verschlüsselten Angaben sind verloren. **„Verschlüsselte Angaben zurücksetzen“** (Gefahrenzone, zweistufig wie „Konto löschen“, mit Login-Passwort): setzt `crypt` und alle `enc_*` auf `null`. Danach ist das Konto ohne diese Angaben; bei neuen Konten folgt sofort „Einrichten“. Trainings, Routinen, Wochenplan und Soll bleiben |
| Ausschalten | Gibt es nicht (G). Der Nutzen ist klein, und es entstünde wieder Klartext am Server samt Backups. „Zurücksetzen“ deckt den Notfall ab |

**Grenze von „ändern“ (Code-Review 23. 12. 2026, KRYPT-05):** „Passphrase ändern“ und „Neuen Code erzeugen“ packen denselben Datenschlüssel (DEK) nur neu ein. Wer die alte Passphrase bzw. den alten Code kennt **und** einen alten Stand von `crypt` hat (z. B. aus einer Sicherung), öffnet damit weiter alle Angaben, auch später geschriebene. Ist Passphrase oder Code jemand anderem bekannt geworden, hilft nur **Schlüssel neu erzeugen** (Fall b, neuer DEK). Die Oberfläche sagt das in beiden Abläufen mit einem Satz und nennt den Weg („Passphrase und Code vergessen?“).

Der Betreiber kann in keinem Fall helfen. Text wie im Musterbuch:
> „Ohne Passphrase und Code sind verschlüsselte Daten verloren – auch für den Betreiber.“

### 7.8 Gesperrter Zustand in der Oberfläche

- Kopfzeile in Einstellungen → Sicherheit: „Gesperrt auf diesem Gerät – Entsperren“.
- Jede betroffene Stelle zeigt `lock` und „verschlüsselt“ mit „Entsperren“, und zwar Trainingsprofil, Körperprofil, Körper-Tab, Notiz und Tipps.
- Planvorschlag, Onboarding-Neustart und Plan-Check-Regeln sind gesperrt (4).
- Kein Schreiben in `$state` beim Rendern. Der Spiegel über `.on()` trägt `locked`.

### 7.9 Lokaler Cache

- Der Klartext-Cache `tl-coach` usw. bleibt wie heute im Klartext auf dem Gerät (G).
- Verschlüsselt würde er bei jedem Start eine Passphrase verlangen. Das Gerät schützt sich über Sperrcode und Abmelden.
- Die Datenschutzseite nennt das in einem Satz.

### 7.10 Abmelden, Kontowechsel, Konto löschen, Export

- **Abmelden:** wie heute (lädt hoch und fragt bei offenen Daten nach), zusätzlich wird `tl-vault` gelöscht.
  - Hat ein neues Konto Angaben ohne Verschlüsselung (nur lokal), lautet die Frage: „Deine Angaben zu Körper und Gesundheit sind nur auf diesem Gerät gespeichert und gehen beim Abmelden verloren. Erst sichern (Verschlüsselung einrichten)?“
- **Kontowechsel:** `tl-vault` des alten Kontos löschen (`account.js`).
- **Konto löschen:** löscht den Datensatz samt `crypt`/`enc_*`. Nichts Besonderes.
- **JSON-Export (Art. 20 [Q21]):**
  - Entschlüsselt auf dem Gerät und enthält die Angaben im Klartext.
  - Ist das Gerät gesperrt, erst „Entsperren“; Alternative „Ohne verschlüsselte Angaben exportieren“ (G).
  - Der Datenexport ist die einzige Sicherung gegen Fall (c). Der Einrichten-Abschluss erwähnt ihn.

---

## 8 Datenschutz-Texte (Ergänzungen, keine Rechtsberatung)

Für die Datenschutzseite und die Zustimmung (verbindlicher Text im Freunde-Paket). Nur Tatsachen der Technik:
- „Angaben zu Körper und Gesundheit (Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten, Notizen zu Übungen, Tipp-Einstellungen) werden auf deinem Gerät verschlüsselt. Am Server liegen sie nur verschlüsselt; den Schlüssel hast nur du.“
- „Trainings (Sätze, Gewichte, Dauer, Ausdauer-Minuten) sowie Puls, Schulterwert und Notiz je Einheit liegen am Server unverschlüsselt, weil der Server daraus den Wochenrückblick berechnet.“ Ab Stufe 2: „… Puls, Schulterwert und Notiz je Einheit werden ebenfalls verschlüsselt.“
- „Puls aus Apple Health über den Kurzbefehl liegt bis zur Zuordnung zu einer Einheit, höchstens 14 Tage, unverschlüsselt am Server.“
- „Der Server sieht, dass und wann du verschlüsselte Angaben speicherst.“
- **Mit Fachperson klären** (Rechtsrahmen 3, Punkt 3): ob der Betreiber bei einer Auskunft nach Art. 15 auf den Export verweisen darf, weil er den Inhalt nicht lesen kann, und ob die Einwilligung nach Art. 9 dann noch für alle Kategorien nötig ist (Annahme hier: ja, Rechtsrahmen 1 b).

---

## 9 Bestandskonto und alte Clients

| Lage | Verhalten |
|---|---|
| Bestandskonto, E2E aus (Vorgabe) | alles wie heute; der Hook greift nicht (`created` vor dem Stichtag, `e2e_on` false) |
| Bestandskonto schaltet ein | 7.2. Alte Klartextwerte in **PocketBase-Backups** und in freien Seiten der SQLite-Datei bleiben, bis die Backups überschrieben sind bzw. die Datei verdichtet ist (G-Hinweis im Ablauf; `VACUUM` nach dem Einschalten ist **unbelegt**, ob PocketBase es anbietet → nicht zusagen) |
| alte iPhone-App (vor dem TestFlight-Update) mit E2E-Konto | liest `coach`/`profile`/`body_log`/`ex_notes`/`tips` als `null`: leeres Profil, keine kcal, keine Notizen. Beim Bestandskonto gilt ohne `restrictions` der Rückfall `LEGACY_AVOID` (sicher). Schreiben dieser Felder → 400 (Hook), bleibt lokal „dirty“. Einheiten, Routinen, Wochenplan unverändert |
| alte App, neues Konto (Freund) | Freunde nutzen die Web-App bzw. die aktuelle App (Einfach 4.7). Klartext-Schreiben scheitert am Hook, es entsteht kein Leck |
| Empfehlung | Der Betreiber schaltet E2E erst nach dem TestFlight-Build mit `vault.js` ein. Die App zeigt das Angebot nur, wenn `vault.available()` true ist (WebCrypto oder Plugin) |

**Kompatibilitätsregeln** (Ergänzung für CLAUDE.md „Alte Clients mitdenken“):
- Verschlüsselte Werte nur in **neuen** Feldern `enc_*`, nie im Format der Klartextfelder. Ein alter Client sieht `null`, nie einen fremden Aufbau, den `validCoach` halb übernehmen würde. `validCoach` behält unbekannte Schlüssel (`coach.js:107-110`): Ein Umschlag im selben Feld würde mitgeschleppt und beim Speichern mit Klartext gemischt.
- Klartextfelder bleiben im Schema; `down` der Migration entfernt nur die neuen Felder.

---

## 10 Stufe 2: Einheiten (eigener Schnitt nach Stufe 1)

### 10.1 Umfang und Weg
- `sessions.enc = { v, kid, iv, ct }` mit `{ note, shoulder, hr_avg, hr_max, hr_series, hr_source, cardio: { <cardio_logs-Reihenfolge>: avg_hr } }`. Die Klartextfelder bleiben `''`/`0`/`null`.
- **Verschlüsselt beim Upload** in `outbox.js`, weil der Schlüssel am erfassenden Gerät liegt. Ist das Gerät gesperrt, wartet der Upload mit Grund im Sync-Badge „Entsperren nötig“ (G). Kein Teil-Upload ohne diese Felder, damit der Fortschrittszähler einfach bleibt.
- Weitere Stellen:
  - **Bearbeiten** (`edit.js`, Batch): `enc` neu schreiben.
  - **Puls-Import** (`hrImport.js`, Batch): Server-Einheit entschlüsseln, ergänzen, verschlüsseln.
  - **Auswertung** (`stats.js`): entschlüsselt je Einheit (AES-GCM, Hunderte Datensätze, unkritisch – **unbelegt**, messen).
  - **CSV und Health:** aus dem Klartext im Client, unverändert.
- Server-Hook für `sessions`/`cardio_logs`: Bei `user.e2e_on` müssen `note` leer, `shoulder` 0, `hr_*` 0/leer und `avg_hr` 0 sein. Alte Clients schreiben beim Bearbeiten `shoulder` mit dem gelesenen Wert 0 und lassen `hr_*` stehen (CLAUDE.md), das passt.

### 10.2 Wochenrückblick
- Go: Bei `e2e_on` entfällt „ · Schulter Ø x“ (`WeeklyMessage`, neue Variante; der Text bleibt sonst gleich).
- `localNotify.js` folgt derselben Regel, damit beide Wege gleich sind. Die lokale Mitteilung könnte den Wert zwar rechnen, sie steht aber auf dem Sperrbildschirm (G).
- Tests: `push_test.go` (Text ohne Schulter bei E2E), `localNotify.test.js`.

### 10.3 Puls-Import bleibt Klartext
- Der Kurzbefehl schickt Rohwerte an `/api/hr/import`. Der Server mittelt und teilt sie (`hrimport.go`).
- Ob Kurzbefehle AES-GCM ohne Zusatz-App kann, ist **unbelegt**. Eine Verschlüsselung im Kurzbefehl wäre zudem nicht testbar ohne Gerät.
- Empfehlung:
  - Funktion bleibt, mit Hinweis im Einstellungs-Abschnitt (8).
  - Die Rohdaten löscht der Client nach der Zuordnung wie heute; der Server löscht sie nach 14 Tagen.
  - Gurt-Puls (App) ist davon nicht betroffen.

### 10.4 Warum nicht sofort
- Berührt Outbox, Bearbeiten, Auswertung, Puls-Import, Go und `kompatibel.spec.js`, ist also deutlich mehr Arbeit als Stufe 1.
- Die Einwilligung deckt diese Daten ohnehin ab (Rechtsrahmen 1 c). E2E senkt hier das Risiko, ist aber keine Voraussetzung für das Einladen.
- Freunde nutzen Gurt und Kurzbefehl wahrscheinlich selten (Annahme, unbelegt).

---

## 11 Restrisiken

- **Schwache Passphrase** → offline ratbar durch den Betreiber. Mindestlänge und Hinweis helfen; Zwang zu mehr wäre unfreundlich (G).
- **Ausgelieferter Code** ist Vertrauenssache (1). Ein Fortschritt wäre, die PWA-Version mit dem Commit in `version.json` vergleichbar zu machen; das ist kein Ersatz.
- **Datenverlust** in Fall (c), deshalb Code-Bestätigung (5.3) und Export (7.10).
- **Lokales Ablaufen von Speicher:** Safari kann Website-Daten ohne Installation nach einer Zeit ohne Nutzung löschen (**unbelegt** für den aktuellen Stand). Dann muss man neu entsperren. Bei „Später“ ohne Einrichtung gehen nur lokal gespeicherte Angaben verloren → Karte „Gesundheitsangaben sichern“ (7.2).
- **Neue Konten ohne Einrichtung:** Auch die nicht gesundheitlichen Teile von `coach` (Tage, Minuten, Ziele) und `tips` bleiben dann nur lokal, weil die Felder als Ganzes verschlüsselt werden. Ein zweites Gerät sieht sie nicht. Das ist eine bewusste Vereinfachung (G); die Karte „Gesundheitsangaben sichern“ nennt es.
- **Metadaten** (1).
- **Künftige Funktionen:**
  - Der geplante Chat (Paket 5+6, Anfrage an eine externe API) würde entschlüsselte Profildaten nach außen geben. Das widerspricht schon heute CLAUDE.md („keine externen Anfragen mit Profildaten“) und braucht eine eigene Entscheidung.
  - Fortschrittsfotos (Paket 4) sollten von Anfang an mit dem DEK verschlüsselt werden.

---

## 12 Umsetzungsschnitte und Tests

| Schnitt | Inhalt | Tests |
|---|---|---|
| **F-E0 Gerätetest** | Testseite hinter `?dev` (nur Build-Flag, nicht in Produktion): `isSecureContext`, `crypto.subtle`, PBKDF2-Dauer bei 600 000, `CryptoKey` in IndexedDB; im Simulator (CI) und per TestFlight. Entscheidet über das Plugin | Ergebnis als Kommentar in `vault.js`; ohne WebCrypto in der App folgt F-E1b |
| **F-E1 `vault.js`** (rein + WebCrypto) | Erzeugen, Ableiten, Einpacken, Entpacken, Verschlüsseln mit AAD, Code-Format (Crockford, tolerante Eingabe), Stärkeheuristik, IndexedDB-Ablage mit Speicher-Rückfall | Unit `vault.test.js`: Rundlauf; falsche Passphrase → Fehler; falscher Code; vertauschte Felder bzw. Konto (AAD) → Fehler; `kid`-Wechsel; Parameter am Datensatz; Code-Eingabe O/0, I/1, Bindestriche; feste Testvektoren |
| F-E1b (nur falls nötig) | Swift-Plugin `Vault` (CryptoKit, CommonCrypto, Schlüsselbund), im pbxproj eingetragen | gleiche Testvektoren; Build in `ios.yml` |
| **F-E2 Server** | Migration `user_vault`, Go-Paket `vault` (Hook) | `vault_test.go`, `TestUsersPrivate`, `push_test.go`, Smoke-Test |
| **F-E3 `userField` secret** | Zustand `locked`, `set` wirft, Abgleich ver-/entschlüsselt, `merge` auf Klartext, lokal bei Pflicht ohne Schlüssel; `account.js` löscht `tl-vault` | Unit `userField`-Tests mit Fake-`pb`: dirty bleibt ohne Schlüssel; `mergeLog`/`mergeTips` über verschlüsselte Stände; Abmelden zählt; Kontowechsel leert |
| **F-E4 Oberfläche** | Einstellungen → Konto → Sicherheit (Einrichten, Entsperren, Passphrase ändern, Code neu, Schlüssel neu, Zurücksetzen), Onboarding 2b, Karte „sichern“, gesperrte Zustände (4, 7.8), Texte (8) | E2E `vault.spec.js` gegen mock-api (Felder und Hook nachgebaut): Einrichten → Server hat nur `enc_*`; zweiter Kontext entsperrt; falsche Passphrase; Code-Weg; gesperrt → Planvorschlag gesperrt, Picker-Hinweis, keine Tipps; Zurücksetzen; offline ändern → online verschlüsselt hoch; Abmelden-Frage. `coach.spec.js`, `suggest.spec.js`, `tips.spec.js` laufen unverändert ohne E2E. `ui.spec.js` (Touch-Ziele, 360 px) für die neuen Bildschirme |
| **F-E5 Datenschutz-Tests** | `push.test.js`, `localNotify.test.js`, `stats.test.js`, `health.test.js`: lesen weder `enc_*` noch `crypt`; CSV ohne `enc` | Unit |
| F-E6 Stufe 2 (später) | 10 | Outbox mit Abbruch (keine Duplikate), `kompatibel.spec.js`, Bearbeiten, Puls-Import, Go-Wochenrückblick ohne Schulter |

Stand 5. 12. 2026: F-E1 gebaut (`web/src/lib/vault.js`, Protokoll `docs/protokoll/2026-12-05-freunde-fe1.md`); F-E0 und F-E1b entfallen vorerst (Web zuerst), eine Browser-Spec (`vault-crypto.spec.js`) prüft WebCrypto und IndexedDB in Chromium. F-E2 gebaut (Migration `1797436800_user_vault.js` mit `enc_body_more` als sechstem Feld, Hook `backend/vault`, Protokoll `docs/protokoll/2026-12-05-freunde-fe2.md`); die Sperre für neue Konten ohne `e2e_on` (6.2) ist vorbereitet, aber aus (`guardNewAccounts`), bis F-E4 sie mit dem Client einschaltet. F-E3 gebaut (`userField` mit `secret` für sechs Felder samt `body_more`, `vaultKey.js`, `account.js` löscht `tl-vault`, Protokoll `docs/protokoll/2026-12-05-freunde-fe3.md`); die Pflicht für neue Konten ohne Einrichtung (7.1) steht im Client ebenso aus (`vaultPolicy.requireNewAccounts`), bis F-E4; `tl-vault` bleibt auf /datenschutz ausgeblendet (`planned`), bis F-E4 einen Schlüssel anlegen kann. Stand 6. 12. 2026: F-E4 gebaut, Teil 1 (Seite /einstellungen/sicherheit mit Einrichten und Entsperren per Passphrase bzw. Code, `vaultSetup.js`, gesperrte Zustände über `LockedNote.svelte`, `guardNewAccounts` und `vaultPolicy.requireNewAccounts` an, `VAULT_READY` an, `E2E_STAGE` 1, Datenschutz Fassung 3, `tl-vault` auf /datenschutz; Spec `sicherheit.spec.js` statt `vault.spec.js`; Protokoll `docs/protokoll/2026-12-06-freunde-fe4.md`). Passphrase ändern, Code neu, Schlüssel neu und Zurücksetzen (7.6, 7.7) wandern zu F-E5 (zusammen mit den Foto-Hilfen `preparePhotoKeyChange` u. a.); Onboarding 2b und die Startkarte „Gesundheitsangaben sichern“ kommen mit dem Onboarding (E7), bis dahin führen die Zeile „Verschlüsselung“ in den Einstellungen und die Abmelde-Frage hin. Stand 6. 12. 2026 (F-E5): Passphrase ändern (mit bisheriger Passphrase oder dem Code), neuer Code, nach dem Entsperren mit dem Code gleich neue Passphrase und Code (7.7 a), Schlüssel neu erzeugen samt Fotos (`preparePhotoKeyChange` vor, `finishPhotoKeyChange` nach dem Update) und Zurücksetzen mit zwei Fragen und Login-Passwort samt Fotos (`countSealedPhotos`, `resetPhotosLine`, `deleteSealedPhotos`) gebaut, dazu die Datenschutz-Tests der Tabelle; Protokoll `docs/protokoll/2026-12-06-freunde-fe5.md`.

Je Schnitt vor dem Commit: `go test ./...` (F-E2, F-E6), `npm run test:unit`, `npm run build`, `npm run test:e2e`.

**CLAUDE.md-Ergänzungen bei der Umsetzung:**
- `lib/vault.js` und `backend/vault` in „Struktur“.
- Felder in „Datenmodell“.
- Regel „Gesundheitsangaben (coach, profile, body_log, ex_notes, tips) bei E2E bzw. neuen Konten nur verschlüsselt in `enc_*`; gesperrt ≠ leer“.
- Kompatibilitätsregel aus 9.

---

## 13 Offen

**Unbelegt (technisch):**
1. `crypto.subtle` und `isSecureContext` in WKWebView unter `capacitor://localhost` → F-E0.
2. `CryptoKey` in IndexedDB unter Safari/WKWebView → F-E0.
3. PBKDF2-Dauer bei 600 000 auf dem iPhone 12 → F-E0.
4. NIST SP 800-132 zur Salt-Länge (nicht abrufbar; 16 Byte ist (F)).
5. Ob iOS die Passphrase als zweites Passwort derselben Domain sauber im Schlüsselbund ablegt.
6. Ob Kurzbefehle ohne Zusatz-App verschlüsseln können (10.3).
7. Ob und wie PocketBase die SQLite-Datei nach dem Leeren der Klartextfelder verdichtet (9).
8. Safari-Speicherfristen für nicht installierte Web-Apps (11).

**Mit Fachperson klären (aus dem Rechtsrahmen):**
1. Personenbezug verschlüsselter Inhalte ohne Schlüssel beim Betreiber; Folgen für Art. 9, 15, 17 und 20 (Rechtsrahmen 3, Punkt 3; C-413/23 P im Original).
2. Ob Puls, Gewicht, Umfänge und Schulterwert Gesundheitsdaten sind (Rechtsrahmen 3, unbelegt Punkt 6). Hier vorsichtig als „wahrscheinlich“ behandelt.
3. Form der ausdrücklichen Einwilligung je Kategorie (Rechtsrahmen 3, Punkt 6). Das Konzept setzt die Zustimmung des Einfach-Pakets voraus.

---

## Quellen

**Technik (abgerufen 4. 12. 2026):**
- OWASP Password Storage Cheat Sheet, Markdown-Quelle: https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/Password_Storage_Cheat_Sheet.md (lokale Kopie, nicht im Repo, Zeilen 14, 51–53, 161–171). Die Website https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html war aus dieser Sitzung nicht erreichbar.
- MDN `SubtleCrypto.deriveKey`: https://raw.githubusercontent.com/mdn/content/main/files/en-us/web/api/subtlecrypto/derivekey/index.md (lokale Kopie, nicht im Repo)
- MDN browser-compat-data: https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/SubtleCrypto.json, https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/Crypto.json (lokale Kopien, nicht im Repo)
- Hinweise ohne Beweiskraft (Foren, Bugtracker; nur als Anlass für F-E0):
  - https://forum.ionicframework.com/t/crypto-subtle/206836
  - https://bugs.webkit.org/show_bug.cgi?id=271345
  - https://bugs.webkit.org/show_bug.cgi?id=223423
  - https://onbugs.webkit.org/show_bug.cgi?id=259304
  - https://caniuse.com/mdn-api_crypto_subtle_secure_context_required

**Recht:** nur über den Rechtsrahmen (nicht im Repo; Q15, Q16, Q18, Q20, Q21, Q24; Abschnitte 1 b/c, 2.3, 2.4, 3).

**Code (Repo, Stand 4. 12. 2026):**
- `web/src/lib/userField.js`, `coach.js:107-193`, `tips.js:317-352`, `account.js:6`, `profile.js:6`, `body.js:72`
- `backend/push/scheduled.go:133-262`, `backend/hrimport/hrimport.go`
- Migrationen `1796400000_user_profile.js`, `1796572800_user_notes_body.js`, `1796659200_body_log_size.js`, `1796918600_user_coach_tips.js`, `1764230400_init_schema.js` (`note` max. 1000)
