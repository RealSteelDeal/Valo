# Changelog

Was sich in Valo geändert hat, je Pull Request. Neueste zuerst. Gründe, Entscheidungen und Prüfungen stehen im jeweiligen Eintrag unter [`docs/protokoll/`](docs/protokoll/), Offenes im [Backlog](BACKLOG.md). Ältere Änderungen (vor #100) siehe Protokoll und Git-Verlauf.

## 14. 12. 2026

- **Prüfung „KI-Slop“, U5-Rest (Gestaltung und Fehlertexte):** Fehler im Plan heißen nur noch „Kein Netz“, wenn wirklich das Netz fehlt; sonst steht der Grund da, der Knopf heißt „Erneut versuchen“. Fehlermeldungen sagen, was zu tun ist (Fotos, Teilen, Hochladen, Melden, Passkey, Einladungen, Pulsgurt ohne englische Browsermeldung), Speicherleisten nennen die Felder („Bitte prüfen: Beinpresse Satz 1.“), eine gelöschte Einheit bietet „Zur Liste“, ohne Netz „Erneut versuchen“. Eine Routine im Wochenplan löscht erst nach Rückfrage; der Routineneditor kann starten, Knöpfe heißen „Block hinzufügen“/„Übung hinzufügen“, Supersatz-Leisten haben die Gruppenfarbe. Körper blendet Felder erst über „Felder anpassen“ aus, der letzte Wert steht als „zuletzt 81,3“ im Feld. Start zeigt wartende Einheiten nur noch in der Kopfzeile, „Dein Plan steht“ sagt, wozu die Uhrzeiten da sind, Listenzeilen haben das Datum immer rechts, das gewählte Segment im Verlauf ist auch dunkel erkennbar, Bildnachweise gegliedert. Tipps „Sitzen“ und „Ab 65“ konkreter bzw. ohne Dublette zum Plan-Check, lange Sätze geteilt.
- **Prüfung „KI-Slop“, Teil 2 (Lebendigkeit):** Das Onboarding zählt nur noch Etappen („Etappe 2 von 4 · Training“, Balken je Etappe), die Schritte gleiten sanft herein, ein Rückgängig-Hinweis bleibt nicht im nächsten Schritt liegen, und „Dein Plan steht“ sagt, was drin ist („2× Kraft pro Woche, dazu 1× Ausdauer als Bonus. Heute ist … dran.“). Die Wochenkarte nach dem Speichern sieht aus wie auf Start (Datum, geplante Tage, Ruhetage). Start zeigt abends nach der Planzeit „Heute · geplant 16:00“ und einen Satz, was noch geht. Legende und leerer Ring auf Start nur, solange sie etwas erklären. Ein erreichtes Zwischenziel wird gefeiert und nennt den nächsten Schritt. Ohne Serie steht im Verlauf „Diese Woche“ zuerst. Eine alte Einheit öffnet erst zum Ansehen; „Bearbeiten“ zeigt das Formular.
- **Einheit auf einem anderen Gerät fortsetzen:** Eine am iPad begonnene Einheit sieht jetzt auch das iPhone (und umgekehrt): Start zeigt „Einheit fortsetzen“, eingetragene Sätze kommen auf dem anderen Gerät an, sobald es wieder im Vordergrund ist. Haben beide ohne Netz an verschiedenen Übungen eingetragen, führt die App das still zusammen; nur bei derselben Übung fragt sie, welcher Stand gilt. Gespeichert oder verworfen gilt für alle Geräte. Dafür liegt die laufende Einheit auch am Server; Datenschutzerklärung Fassung 14. Konzept `docs/konzepte/einheit-geraete.md`, Protokoll `docs/protokoll/2026-12-14-einheit-geraete.md`.
- **Ladeschritte der Startanimation sichtbar:** Am iPhone stand beim Start nur „Bereit“, weil die App aus dem Speicher so schnell geladen hat, dass alle Schritte vorbei waren, bevor die Ladezeile lesbar war. Jetzt steht jeder Schritt der Reihe nach mindestens eine halbe Sekunde da („Anmeldung prüfen“, „Daten abgleichen“, „Plan für heute laden“, dann „Bereit“), jeder Wechsel steigt kurz von unten auf, der Balken wächst mit; höchstens 4 s wie bisher. Protokoll `docs/protokoll/2026-12-13-startanimation.md` (Nachtrag 14. 12., dritter).

- **Prüfung „KI-Slop“, Teil 1 (Zahlen, Einheit, Texte):** Soll, „Woche geschafft“, Tipps und Plan-Check zeigen überall dieselben Zahlen; „Woche geschafft“ heißt jetzt Kraft und Ausdauer. Der Schulterwert im Abschluss ist leer, bis du ihn wählst; Altersgrenze 14; eine Einheit ohne Satz zählt nicht als Kraft. Start sagt, wo du in der Woche stehst, und bietet einen ausgefallenen Tag direkt zum Nachholen an. In der Einheit vergleicht die Meldung nach jedem Satz mit dem letzten Mal, die pausierte Uhr ist farbig, die Hilfe bietet „Übung tauschen“, neue Übungen heißen „Neu für dich“. Texte nach Wortliste: „Einheit“ statt „Training“, „Kein Netz“, „Hochladen“, „Fehler oder Idee melden“, leere Zustände mit einem Satz und einer Aktion. Neuer Prüfkatalog `docs/pruefkatalog.md`, Inventar-Werkzeug `npm run inventar`. Protokoll `docs/protokoll/2026-12-14-ux-pruefung.md`.
- **Startanimation statt langem Startbild:** Beim Öffnen vom Home-Bildschirm wartete die App bei schwachem Empfang bis zu 4 s auf die Startseite aus dem Netz, solange stand das statische Startbild; die Animation lief danach nur 1,7 s. Jetzt kommt die Startseite sofort aus dem Speicher des Geräts (neue Versionen kommen wie bisher über das Update im Hintergrund), und die Animation bleibt stehen, bis die App wirklich bereit ist (mindestens 1,7 s, höchstens 4 s); jeder Ladeschritt bleibt lesbar stehen, der Balken wächst mit den erledigten Schritten. Protokoll `docs/protokoll/2026-12-13-startanimation.md` (Nachtrag 14. 12., zweiter).
- **Mails von Valo auf Deutsch und im Stil der App:** Anmeldecode, Login-Alarm, Passwort, E-Mail bestätigen und E-Mail ändern kommen jetzt deutsch, mit Emoji im Betreff, Logo, orangem Knopf und dem Absender „Valo“ von einer eigenen Adresse. Im Dashboard selbst geänderte Vorlagen bleiben unverändert. Protokoll `docs/protokoll/2026-12-14-mails.md`.
- **Startanimation schließt nahtlos ans Startbild an:** Beim Öffnen vom Home-Bildschirm stand die Marke der Animation um die halbe Statusleiste tiefer als im Startbild, und die Statusleiste wechselte kurz die Farbe; das sah wie ein Ruckler aus. Jetzt steht die Animation genau dort, wo das Startbild aufhört, und die Statusleiste bleibt dunkel, bis die Animation ausgeblendet ist. Protokoll `docs/protokoll/2026-12-13-startanimation.md` (Nachtrag 14. 12.).

## 13. 12. 2026

- **Projektdoku aufgeteilt (Prüfung B1, nur Doku):** `CLAUDE.md` enthält nur noch den Kern (rund 36 KB statt 435 KB); Struktur, Datenmodell, Fachliches und der lange Stack stehen unverändert unter `docs/referenz/`.
- **Einheit-Seite aufgeteilt (Prüfung B4, nur Technik, nichts Sichtbares):** Übersicht, Steuerung, „Mehr zu …“ und das „+“-Sheet der Einheit stehen in eigenen Dateien; die Seite ist rund 100 Zeilen kürzer.
- **Prüfdurchgang umgesetzt:** Die App schickt jetzt eine Content-Security-Policy und weitere Sicherheits-Header; das Dashboard bekommt einen E-Mail-Code, sobald SMTP eingetragen ist. Fehlermeldungen sind immer deutsch und sagen, was du tun kannst. Auswahlgruppen gehen per Pfeiltaste, Knopfnamen passen zum sichtbaren Text, keine Schrift unter 12 px. Melden steht in der Einheit im Menü hinter der Uhr, die Wochenkreise auf Start haben eine Legende. Protokoll: [`2026-12-13-pruefung.md`](docs/protokoll/2026-12-13-pruefung.md).
- **Startanimation „Glut“:** Die Startanimation ist aufwendiger geworden: Die Bildmarke bekommt Tiefe, Schatten und einen warmen Schein, ein glühender Puls läuft durch die Linie, die Scheiben leuchten auf; darunter erscheinen der Name VALO und eine Ladezeile, die zeigt, was die App gerade tut (Anmeldung prüfen, Daten abgleichen, Plan für heute laden, Bereit). Die Pulslinie ragt in der ganzen Bildmarke nicht mehr mit runden Enden in die inneren Scheiben, sondern endet gerade mit einem kleinen Abstand wie die Fuge zwischen den Scheiben (App-Icon, Startbilder, Favicon, Login); ein schon installiertes Home-Bildschirm-Symbol zeigt iOS erst nach neuem Hinzufügen neu. Dauer 1,7 s, Antippen überspringt. Protokoll `docs/protokoll/2026-12-13-startanimation.md`.
- **CI mit Sicherheits- und Qualitätschecks (#153, nur Technik, nichts Sichtbares):** Jede PR prüft jetzt zusätzlich Lücken in Go-Code (govulncheck) und npm-Paketen (Ausnahmen begründet und befristet), Secrets in der ganzen Historie (gitleaks), das fertige Image (Trivy), ESLint und svelte-check ohne Warnungen, Bundle-Größe und Lighthouse gegen feste Budgets; Dependabot hält npm, Go, Actions und Basis-Images aktuell. Gefunden und behoben: Lücken in `golang.org/x/net` und der Go-Standardbibliothek (jetzt Go 1.27.5), Typfehler und tote CSS-Regeln, `aria-pressed` an Radio-Knöpfen, ungenutzter Code.
- **Sicherung bei Cloudflare läuft (nur Betrieb, kein Code):** R2-Bucket `valo-backup` in der EU eingerichtet; die Sicherung von heute liegt verschlüsselt dort, der Server hat sie zurückgeholt und geprüft, und das Zurückholen per Befehl am VPS ist geübt. Protokoll `docs/protokoll/2026-12-13-sicherung.md`.
- **Startanimation „Puls“:** Beim Öffnen der Web-App vom Home-Bildschirm schließt an das Startbild eine kurze Animation an: Ein oranger Puls läuft durch die Linie der Bildmarke, die Marke schlägt einmal, dann blendet alles aus (1,1 s, Antippen überspringt). Nur einmal je Start, nicht im Browser-Tab; mit „Bewegung reduzieren“ blendet das Bild nur aus. Protokoll `docs/protokoll/2026-12-13-startanimation.md`.
- **Tests auch in Safari (nur Tests/CI):** Die CI prüft Einheit (auch die Offline-Warteschlange), Sheets und Bewegung zusätzlich in WebKit mit iPhone-Profil, dem Browser-Kern von Safari am iPhone. Die übrigen Specs laufen weiter nur in Chromium. Protokoll `docs/protokoll/2026-12-13-webkit-tests.md`.
- **Anmelden mit Passkey (W2):** Unter Einstellungen → Konto → Anmeldung legst du einen Passkey an; danach meldest du dich mit „Mit Passkey anmelden“ per Face ID oder Touch ID an, ohne Passwort. Das Passwort gilt weiter. Neue Fassung 13 der Datenschutzerklärung (Passkeys am Konto). Nicht in der iPhone-App.
- **Mehr aus der Web-App (W1):** Schalter „Ansage am Pausenende“ (Einstellungen → Im Studio, Vorgabe aus) sagt die nächste Übung an, z. B. über Kopfhörer, nur mit Stimmen des Geräts. Abhaken gibt auch in Safari am iPhone (ab iOS 18) einen spürbaren Tick. Das App-Symbol zeigt, wie viele Einträge noch nicht hochgeladen sind. Die App bittet den Browser, ihre Daten dauerhaft zu behalten. Korrektur: Der Bildschirm bleibt in der Einheit auch nach Sperren und Entsperren an. Protokoll [`2026-12-13-web-plattform.md`](docs/protokoll/2026-12-13-web-plattform.md).
- **Sicherung außerhalb des Servers, verschlüsselt:** Nach jeder täglichen Sicherung verschlüsselt der Server sie mit einer Passphrase und legt sie bei Cloudflare R2 (EU) ab; Cloudflare sieht nur verschlüsselte Dateien. Der Server holt die jüngste danach zurück und prüft sie; `/api/about` zeigt `offsite`, `offsite_last` und `offsite_verified`. Zurückholen über `pocketbase offsite pull`, Entschlüsseln einer heruntergeladenen Datei über `pocketbase offsite decrypt`. Datenschutz Fassung 12: Cloudflare als Empfänger. Einrichten und Wiederherstellung in [`docs/sicherung.md`](docs/sicherung.md).
- **Sicherungen prüfen sich selbst (nur Server):** Nach jeder Sicherung und bei jedem Start holt der Server die jüngste zurück, liest sie ganz und öffnet die Datenbank darin. `/api/about` nennt unter `backups` den Stand der jüngsten Sicherung (`last`), der zuletzt bestandenen Prüfung (`verified`) und, sobald eingerichtet, das Ziel außerhalb des VPS (`offsite`). Vorbereitung für die Sicherung in einem S3-Speicher; Ablauf und Wiederherstellung in [`docs/sicherung.md`](docs/sicherung.md).

## 11. 12. 2026

- **Mitteilungen mit neuem Ton:** Erinnerungen, Wochenrückblick, „Woche umplanen“, Pause, Timer, Upload-Hinweis und Testmitteilung sind locker formuliert und tragen ein Emoji im Titel. Erinnerungen wechseln zwischen mehreren Fassungen (je Datum, in Web und App gleich), der Wochenrückblick lobt je nach Stand der Wochenziele. Konzept [`docs/konzepte/benachrichtigungen.md`](docs/konzepte/benachrichtigungen.md).
- **Einladen freigeschaltet (nur Server, kein Code):** Betreiberangaben und Server-Standort als Umgebungswerte am VPS gesetzt; `/datenschutz` nennt sie, „Freund einladen“ und `/registrieren` sind frei. Die Aufbewahrung der Hoster-Sicherungen ist noch offen.

## 9. 12. 2026

- **Einheit ohne geladenen Auswertungsstand:** Fehlt er (frisches Gerät, Cache geleert), holt die Einheit ihn einmal nach; „Zuletzt …“, „Ziel heute“ und Bestwerte erscheinen dann auch ohne vorherigen Besuch der Startseite.
- **Melden (Bug/Idee):** Sprechblase rechts oben auf jeder Seite, auch in der Einheit (dort und im Routineneditor klein in der zweiten Zeile des Kopfs, damit der Routinenname nicht umbricht). Das Sheet „Melden“ nimmt „Bug“ oder „Idee“, einen Text und optional ein Bild; Technik, letzte Fehler (ohne Inhalte) und der Zustand der App gehen automatisch mit und lassen sich vor dem Senden aufklappen, Trainings-, Körper- und Gesundheitsdaten nicht. Meldungen liegen nur am eigenen Server (für den Betreiber im Dashboard bzw. als JSON über `/api/report/export`). Datenschutzerklärung Fassung 11: Die App fragt beim nächsten Start einmal nach. Protokoll `docs/protokoll/2026-12-09-melden.md`.
- **Cardio: Lob und Anstoß:** Zusammenfassung mit Karte „Ausdauer“ je Gerät des Hauptteils – „Wieder geschafft“ bzw. „Besser als zuletzt“ gegen das letzte Mal, bei weniger eine neutrale Gegenüberstellung – und „Nächstes Mal: …“ mit einer Stellschraube; beim nächsten Mal steht sie als „Ziel heute“ auf der Timer-Karte. U/min ist Bestwert am Rad. Protokoll `docs/protokoll/2026-12-09-cardio-lob.md`.
- **Cardio „Von Anfang bis heute“:** Verlauf → Ausdauer zeigt je Gerät Anfang, letzten Wert und ein Ziel in 12 Wochen. Wurde das Gerät schon vor dem ersten eingetragenen Wert genutzt, ist der Anfang zurückgerechnet und als „geschätzt“ markiert (mit Herleitung am Info-Knopf); Schätzwerte werden nicht gespeichert und zählen nie zu Bestwerten oder Summen.
- **Cardio-Werte und Cardio-Auswertung:** je Gerät eigene Werte (Distanz überall, Rad U/min, Crosstrainer Stufe, Steigung, Schritte/min, Schritte), Vorschlag „Zuletzt …“ mit „Übernehmen“ auf der Timer-Karte und im Abschluss; Verlauf mit neuem Segment „Ausdauer“ (Geräte, Zeitraum, Diagramm, Bestwerte mit Pokal, Puls bei gleicher Leistung); Kalorien Crosstrainer ab 150 Schritten/min als anstrengend; Tipp „Werte eintragen“; CSV mit den neuen Spalten.
- **Cardio über die Sollzeit:** Der Timer zählt nach dem Ende der eingestellten Dauer weiter („+5:12“), die ganze Zeit zählt zur Ausdauer. Im Abschluss fragt die App „20 statt 15 min?“ (gemessen oder geplant).
- **Name „Valo“ auch technisch:** Repository `RealSteelDeal/Valo`, Go-Modul `valo`, npm-Paket `valo-web`, Kurzbefehl „Valo Puls“ (ein schon angelegter „Trainingslog Puls“ muss am iPhone umbenannt werden), Änderungsvermerk der Übungsbilder. Bundle-ID, Export-Format, Image, Container und VPS-Projekt bleiben `trainingslog`.

## 8. 12. 2026

- **Einheit, iOS:** die Schrittleiste rutscht nach einer Höhenänderung der Seite nicht mehr in die Bildmitte (neu anordnen nach jeder Größenänderung).
- **Einheit, Knöpfe nach Funktion:** unten rechts „Überspringen“ (Text) → „Vorschau“ (Rahmen, mit Zeile zurück zum laufenden Schritt) → „Weiter“ (gefüllt, erst wenn fertig); Timer „Fortsetzen“ bzw. „Verlängern“ statt „Weiter“; Ring-Ende ab 10 s hervorgehoben, letzte 5 s pulsiert er.
- **„Danach“ als Karte:** unter dem Schritt eine flache Vorschau-Karte (Icon, Titel, Pause und Dauer), Antippen springt hin.
- **Timer-Karte:** unter der Restzeit „von X min“ als Text, darunter „Anpassen“ für die Dauer-Knöpfe (statt „von X min“ als Knopf).
- **Erfolge EF-5 Monatsaufgabe:** eine Aufgabe je Monat aus dem eigenen Plan wählen (Verlauf → Überblick), geschafft einmal gefeiert, nicht geschafft endet still; Datenschutzerklärung Fassung 10.
- **P56-2 Teilen:** Einheit oder Bestwert als Bild teilen bzw. sichern (Zusammenfassung und Bearbeiten), ohne Puls, Körper- oder Profildaten; das Bild entsteht auf dem Gerät.
- **Freunde F8 Registrierung:** Konto anlegen nur mit Einladungscode (`/registrieren`, Einwilligung A beim Anlegen), Login-Zeile „Einladungscode? Konto anlegen“; Datenschutzerklärung Fassung 9. Bleibt gesperrt, bis die Betreiberangaben gesetzt sind.
- **P56-1 Energie und Eiweiß:** Körper-Tab zeigt Tagesbedarf, aktive kcal der letzten 7 Tage und Eiweiß als Referenzwert; Schlaf-Satz im „Warum?“ zweier Tipps.
- **#135 Doku:** README-Stand, Changelog, Backlog, Konzept-Übersicht mit Stand.
- **#134 Woche umplanen per Mitteilung (Variante C):** Schalter „Woche umplanen“ unter Mitteilungen (Vorgabe aus). Am Morgen nach einem ausgefallenen Krafttag kommt um 07:30 „<Routine> von Montag nachholen?“; Antippen öffnet das Sheet. Web Push und lokal in der App mit gleichem Text.
- **#133 Woche umplanen:** Ein ausgefallener Krafttag erscheint in der Wochenkarte mit einem Vorschlag. Das Sheet verschiebt ihn nur für diese Woche oder lässt ihn aus; Plan, Soll und Serie bleiben.
- **#132 Desktop-Fassungen:** Ab 1024 px Navigation links, Inhalt in zwei Spalten.
- **#131 Umbau nach den Mockups:** Verlauf mit Serienpfad und Medaillen, Plan als Wochenleiste, Körper mit Zwischenziel-Ring, Zusammenfassung mit „Diese Woche“, Einstellungen mit Profil-Karte.

## 7. 12. 2026

- **#130 Start Variante C:** Woche mit zwei Ringen (Kraft, Ausdauer) und Serie in der Mitte; Schnellzugriff (bis zu drei Zeilen, wählbar).
- **#129 Kraft und Ausdauer als ein Topf:** Alle Cardio-Minuten und zählende sonstige Aktivitäten zählen als „Ausdauer“ gegen das Soll; neue Wörter, Datenschutz Fassung 8.
- **#128 CI:** iPhone-Build nur noch auf main, überholte PR-Läufe brechen ab.
- **#127 Startseite:** Kopf „Ruhetag“ mit Satz aus dem Wochenplan, Karte „Als Nächstes“, Routinen im Tab „Plan“.
- **#126 Test:** Typografie-Test am Wochenanfang stabil.

## 6. 12. 2026

- **#125 Tests:** Datumsabhängige E2E-Tests stabil.
- **#124 Ganzkörper A/B:** Tage heißen „Beine“ und „Rücken“.
- **#122, #123 Korrektur B1/B2:** Design-Befunde der Komplettprüfung.
- **#120, #121 Korrektur A1/A2:** Befunde der Komplettprüfung (Outbox, Konto, Verschlüsselung, Texte).
- **#119 Redesign R5:** Eigene Farben mit Kontrastprüfung.
- **#118 Redesign R4:** Themes „Puls“ und „Klar“.
- **#117 Test:** Erster Blick wartet auf den Leerzustand der Fotos.
- **#116 Redesign R7:** Rückfragen, Ladegerüst, Leerzustände, Hinweisleiste, Fehlerseite.
- **#115 Redesign R6:** Neuer Name Valo, Logo, Icons, Startbilder.
- **#114 Verschlanken N:** Tab-Leiste mit „Plan“ und „Verlauf“.
- **#113 Animationen M2:** Bewegung in Einheit und Abschluss.
- **#112 Freunde F7:** Einladungs- und Reset-Codes (Einladen bis F8 gesperrt), „Passwort vergessen?“.
- **#111 Einfach E9:** Plan und Picker, Tauschen mit drei Vorschlägen.
- **#110 Erfolge EF-4:** „Dein Jahr“.
- **#109 Freunde F6:** Einwilligungen, neue Fassung der Datenschutzerklärung.
- **#108 Erfolge EF-3:** „Woche geschafft“, Momente auf Start, Schalter „Erfolge zeigen“.
- **#107 Einfach E8:** Kompakte Übungskarte und Abschluss.
- **#106 Freunde F-E5:** Passphrase, Code und Schlüssel verwalten, Zurücksetzen.
- **#105 Erfolge EF-2:** Meilensteine.
- **#104 Erfolge EF-1:** Serie pausieren.
- **#103 Einfach E7:** Onboarding mit Plan-Vorschlag.
- **#102 Freunde F-E4:** Verschlüsselung einrichten und entsperren.
- **#101 Einfach E3:** Start, Routinen, Körper, Auswertung neu geordnet.
- **#100 Freunde F4:** Kontobereich (Passwort, Export, Konto löschen).
