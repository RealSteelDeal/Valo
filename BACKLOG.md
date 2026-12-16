# Backlog

Offene Arbeit und Ideen, Stand 9. 12. 2026. Erledigtes steht im [Changelog](CHANGELOG.md), Hintergründe in den [Konzepten](docs/konzepte/README.md). Reihenfolge innerhalb eines Abschnitts = Vorschlag zur Priorität. Ideen sind noch nicht entschieden.

## Braucht dich (Nutzerhandlung)

- [x] **Betreiberangaben** als Umgebungswerte auf dem VPS gesetzt (11. 12. 2026: `TL_OPERATOR_NAME`, `_CONTACT`, `_PLACE`, `TL_SERVER_LOCATION`; `/api/about` meldet `operator_ok: true`). Einladen und Registrieren (F8) sind damit frei; die Datenschutzerklärung hat der Nutzer vorher geprüft.
- [x] **Sicherung außerhalb des VPS eingerichtet** (13. 12. 2026): Cloudflare R2, Bucket `valo-backup` (EU), `tl_offsite` eingetragen; `/api/about` meldet die jüngste Sicherung als hochgeladen und geprüft, Probe mit `offsite pull` am VPS bestanden ([`docs/sicherung.md`](docs/sicherung.md) Abschnitt 5).
- [ ] **`TL_HOST_BACKUP_DAYS`** setzen, sobald die Aufbewahrung der VM-Sicherungen beim Hoster belegt ist (11. 12. 2026 gesehen: zwei Sicherungen, 28. 11. und 6. 12.; Dauer unbelegt). Bis dahin nennt `/datenschutz` bei den Sicherungen „Angaben folgen“.
- [x] **SMTP fürs Dashboard eintragen** (erledigt 14. 12. 2026: Port 587 mit StartTLS, 465 lief in ein Zeitlimit; Name „Valo“, Absender eigene Adresse) (Prüfung A2, 13. 12. 2026): `https://training.schuetters.at/_/` → Settings → Mail settings: SMTP an, Server `smtp.hostinger.com`, Port 465, TLS an, Benutzer und Passwort des Postfachs, Absender (z. B. die Betreiber-Adresse). Unter Settings → Application die URL auf `https://training.schuetters.at` und den Namen auf „Valo“ prüfen. Mit „Send test email“ prüfen, dann speichern: Valo schaltet danach den E-Mail-Code und den Login-Alarm für Superuser selbst ein (`/api/about` → `admin_mfa: true`). Kommt keine Mail mehr an: `docker exec trainingslog /pb/pocketbase admin mfa off --dir=/pb/pb_data`.
- [ ] **Dependabot-Warnungen einschalten:** GitHub → Repo `Valo` → Settings → Advanced Security → „Dependabot alerts“ und „Dependabot security updates“ auf Enable (die Versions-Updates laufen schon über `.github/dependabot.yml`).
- [ ] **Datenschutzerklärung** von einer Fachperson prüfen lassen (derzeit Entwurf, `privacy.js`).
- [ ] **Kurzbefehl umbenennen:** Falls am iPhone schon angelegt, „Trainingslog Puls“ in „Valo Puls“ umbenennen (seit 9. 12. 2026 ruft der Knopf den neuen Namen auf).
- [ ] **Gerätetest iPad + iPhone:** Einheit am iPad starten, am iPhone über „Einheit fortsetzen“ weiter eintragen, am iPad zurück in den Vordergrund (Sätze vom iPhone da?), an einem Gerät speichern (das andere meldet „Einheit schon gespeichert“).
- [ ] **Gerätetests am iPhone:** Puls-Import per Kurzbefehl, Pulsgurt nach dem Umbau, Mitteilungen „Woche umplanen“, Fotos, Offline-Start; W1: Tick beim Abhaken in Safari, Ansage mit Kopfhörer und Stummschalter, Zahl am App-Symbol (Flugmodus), Bildschirm bleibt nach Entsperren an; W2: Passkey anlegen (Safari und Home-Bildschirm), damit anmelden, iCloud-Schlüsselbund am Mac, entfernter Passkey meldet „kennt Valo nicht (mehr)“.

## Geplant

- [x] **Bedienung B3 „Verlauf und Körper“** (15. 12. 2026, Protokoll `docs/protokoll/2026-12-15-bedienung-b3.md`): 42 von 43 Einträgen. Offen: L-W04 Erinnerung zum Wiegen (Migration `users.weigh_remind`, Push-Planung, Schalter in den Einstellungen), Ziel-Karte auf Körper aus L-V09 (mit L-S23), Filter nach Routine in der Einheiten-Liste (GP-30), Löschen mit Rückgängig auch für Fotos.
- [ ] **Bedienungsprüfung umsetzen** (Mängelliste 14. 12. 2026, Projektdateien `bedienung-2026-12-14/maengelliste.md`): P1 B1–B9 zuerst (Puls je Cardio-Teil an der Timer-Karte, Gewichtsbezug je Übung – Entscheidung offen, deutliches Pausen- und Timer-Ende, Fehltipp auf späteren Satz, Übung in der Einheit hinzufügen, Picker-Filter, Scheiben in den Einstellungen). Stand 15. 12. 2026: Paket B0 „Fundament“ gebaut (gemeinsame Muster M-01, M-03, M-05–M-09, M-11–M-14 als Bausteine, 24 Texteinträge; Mock lädt jetzt `1798473600_texts_wortliste.js`, Protokoll `docs/protokoll/2026-12-15-bedienung-b0.md`); offen B1 Einheit (M-02, M-04, Satz-Frist 30 s, verdächtiger Satz, `s.touched`), B2 Start/Plan (Vorrang, laufende Einheit sperrt, Routinennamen, „Kürzer“), B3 Verlauf/Körper (Einheiten, Feldprüfung), B4 Einstellungen (übrige Fuß-„Abbrechen“, Rückfragen mit `dirty`, „Info:“/„Warum:“ je Stelle). Wortliste in `CLAUDE.md` um M-08/M-09/M-14 ergänzen (steht in `fachliches.md`).
- [ ] **Prüfung „KI-Slop“ (14. 12. 2026), Mängelliste mit 196 Funden** (Protokolle `docs/protokoll/2026-12-14-ux-pruefung.md`, `2026-12-14-u4-lebendigkeit.md`, `2026-12-14-u5-u7.md`; Katalog `docs/pruefkatalog.md`). Erledigt: U1–U7 und Datenschutz Fassung 15 (K4, K9, K36). Offen: E31/E39 (brauchen eine Antwort), Titel 22 px ohne passendes Token (Start-Karte `.tpl h3`, Bestwert-Karten der Zusammenfassung, „Dein Jahr“), leerer Wochenring im dunklen Theme (V31, Vermutung), Einzelwahl per `aria-pressed` statt Radiogruppe bei Filter-Chips (ExercisePicker, /plan/uebungen), Rolle in `CardioBlockSheet`, Pause in `ItemSheet`; 144 Platzhalter vor Einheiten ohne geschütztes Leerzeichen (`EXPR_LEGACY` in `regeln.test.js`, `notifyText.js` nur zusammen mit Go und Testdaten); TODO-Einträge der Allowlists in `regeln.test.js`. Reste der Gegenprüfungen (P3) in den Protokollen unter „Bewusst später“.
- [x] **Cardio „Von Anfang bis heute“** (gebaut 9. 12. 2026, Protokoll `docs/protokoll/2026-12-09-cardio-anfang-bis-heute.md`): geschätzter Start, letzter Wert, Ziel in 12 Wochen je Gerät. Offen (Idee): Startwert von Hand korrigieren und ein eigenes Ziel festlegen (bräuchte ein Kontofeld und eine neue Datenschutz-Fassung).
- [x] **Cardio-Werte und Cardio-Auswertung** (entschieden und gebaut 9. 12. 2026, Protokoll `docs/protokoll/2026-12-09-cardio-werte.md`). Offen: Skala des Crosstrainers (Anzahl Stufen) – bis dahin entscheidet nur „ab 150 Schritten/min“ über anstrengend (G), die Stufe geht nicht in die Kalorien ein.
- [x] **Cardio: Lob und Anstoß** (vom Nutzer freigegeben und gebaut 9. 12. 2026, Protokoll `docs/protokoll/2026-12-09-cardio-lob.md`). Nachgezogen 9. 12. 2026: Fehlt der Auswertungsstand beim Start der Einheit, lädt sie ihn einmal nach.
- [x] **Melden (Bug/Idee)** (entschieden und gebaut 9. 12. 2026, Protokoll `docs/protokoll/2026-12-09-melden.md`): Sprechblasen-Knopf rechts oben auf jeder Seite inkl. Einheit, Sheet „Bug | Idee“, ein Textfeld, optional Bild; automatisch Technik, letzte Fehler (ohne Inhalte), Zustand der App ohne Gesundheits-/Körperdaten, vor dem Senden aufklappbar; Ablage nur am eigenen Server (Collection ohne API-Regeln, Go-Route, Export JSON), Datenschutz Fassung 11. Offen (Ideen): Meldungen in der App für den Betreiber anzeigen und als erledigt markieren; Entwurf über einen Neustart hinweg halten; offline in eine Warteschlange legen.
- [x] **Einheit auf einem anderen Gerät fortsetzen** (entschieden „Fließend mitnehmen“ und gebaut 14. 12. 2026, Konzept `docs/konzepte/einheit-geraete.md`, Protokoll `docs/protokoll/2026-12-14-einheit-geraete.md`, Datenschutz Fassung 14). Offen (Idee): Pulsgurt-Aufzeichnung beim Gerätewechsel mitnehmen.
- [x] **CI-Härtung** (freigegeben und gebaut 13. 12. 2026, Protokoll `docs/protokoll/2026-12-13-ci-haertung.md`): Dependabot, govulncheck, npm audit, gitleaks, Trivy, ESLint, svelte-check, Lighthouse CI, Bundle-Budget.

- [x] **Freunde F8:** Registrierung über Einladung (`/registrieren`); bleibt gesperrt bis zu den Betreiberangaben. Konzept [`freunde.md`](docs/konzepte/freunde.md).
- [ ] **iOS-Phase:** Anzeigename „Valo“ und neues App-Icon (`a-app-icon-1024.png`), danach PR C: Studio-Erkennung im Vordergrund und Live-Aktivität auf dem Sperrbildschirm. Konzept [`studio-ios-p17.md`](docs/konzepte/studio-ios-p17.md).
- [ ] **Paket 3 Auswertung (Rest):** Zeiträume Monat/Jahr, Kalender und Jahres-Heatmap, Trainingslast-Kurve, „Zuletzt belastet“ mit Körperkarte. Konzept [`auswertung-p3.md`](docs/konzepte/auswertung-p3.md).
- [x] **Paket 5+6, P56-1:** „Energie und Eiweiß“, Schlaf-Satz im „Warum?“.
- [x] **Paket 5+6, P56-2:** Teilkarte nach der Einheit (Web; in der iPhone-App erst mit einem nativen Teilen-Weg in der iOS-Phase). Konzept [`extras-p56.md`](docs/konzepte/extras-p56.md).
- [x] **Web-Plattform W1** (13. 12. 2026, Protokoll `docs/protokoll/2026-12-13-web-plattform.md`): Ansage, Haptik in iOS-Safari, Zahl am App-Symbol, dauerhafter Speicher, Wake Lock hält.
- [x] **Web-Plattform W2: Passkeys** (13. 12. 2026, gleiches Protokoll): Anmelden mit Face ID über WebAuthn, eigene Go-Routen `backend/passkey`, Verwaltung in Einstellungen → Konto → Anmeldung, Datenschutz Fassung 13.
- [ ] **Passkeys in der iPhone-App** (iOS-Phase): Associated Domains + `apple-app-site-association`; danach optional Autofill-Passkey im E-Mail-Feld (Conditional Mediation).
- [ ] **Datei-Ausgabe vereinheitlichen:** Fotos „Sichern“ und Datenexport auf `fileOut.js` umstellen (P56-2 hat es angelegt).
- [x] **Erfolge EF-5:** selbst gewählte Monatsaufgaben. Konzept [`erfolge.md`](docs/konzepte/erfolge.md).

## Später bzw. optional

- [ ] Freunde F9: Mail-Abläufe (E-Mail ändern, Passwort per Mail), braucht SMTP Dabei eigene deutsche Bestätigungsseiten in der App statt der Dashboard-Seiten `/_/#/auth/…` (englisch), auf die die Mail-Knöpfe heute zeigen.
- [ ] Verschlüsselung Stufe 2 (F-E6): weitere Felder wie Trainings und Notizen.
- [ ] Pulsbasierte kcal und Körperfett in der Rechnung (nur mit am Original geprüfter Quelle).
- [ ] Eigene Piktogramme für die Übungshilfe (Stufe 2 der Übungsmedien).
- [ ] „Konto & Daten“ als eigene Unterseite der Einstellungen.
- [ ] **SvelteKit 3 und Capacitor 9:** bis 31. 3. 2027 (Ablauf der Ausnahmen in `web/audit-allow.json`) umsteigen oder die Ausnahmen neu bewerten; Capacitor 9 mit der iOS-Phase.
- [ ] **Erstaufruf verkleinern:** Die Startseite lädt 354 kB gzip vor (102 Module, Budget 390 in `web/bundle-budget.json`).

## Ideen

- [ ] **Nächste Woche planen:** Sonntags ein Sheet „Nächste Woche“, Tage nur für eine Woche verschieben (gleiche Technik wie `once` bei „Woche umplanen“).
- [ ] **Wochenrückblick mit Ausblick:** Am Sonntag zusätzlich „Nächste Woche: Mo Beine, Fr Rücken“, bei einem ausgefallenen Tag mit Link zum Umplanen.
- [ ] **Tagesform vor dem Start:** Frage „Wie fühlst du dich?“ (1–5); bei schlechtem Wert „Wenig Zeit?“ oder eine leichtere Variante anbieten. Braucht eine Quelle für die Regel oder wird als (G) gekennzeichnet.
- [ ] **Was liegt nur auf dem Gerät:** Unter Einstellungen → Daten wartende Einheiten, Fotos und Kontofelder samt letztem Abgleich anzeigen.
- [ ] **Checkliste für den Gerätetest:** Feste Liste für den Test am iPhone (Mitteilungen, Pulsgurt, Fotos, offline), weil die E2E-Tests das nicht abdecken.
