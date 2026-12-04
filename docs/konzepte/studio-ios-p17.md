# PR C (#17) Studio-Erkennung, Live-Aktivität und Kleinkram – Konzept

Stand 4. 12. 2026 (adversarial geprüft). Code-Stand: Branch `claude/dreamy-brown-9juy5t` (HEAD `3175572`, enthält #29-U1 `0e0c376` und zwei Folgecommits; `main` = `a49727a`). Pfade beziehen sich auf `web/src/`, sofern nicht anders angegeben; iOS-Pfade auf `web/ios/App/`.

Grundlagen: Designkonzept `docs/konzepte/design.md` (9 Icons: `map-pin` Studio-Erkennung; 11.7 Im Studio; 12.2 „Studio-Erkennung (geplant)“ und „Live-Aktivität (geplant)“; 16 Reihenfolge R1–R8), Musterbuch `design/musterbuch.html` (Abschnitt `plattform`) (iOS-Systemdialoge mit Erklärkarte, Studio-Erkennung, Live-Aktivität/Dynamic Island), `feedback.html` (Hinweiszeile Steigerung/Rückstufung), `p-training.html` (Icons der Karten), `studio.html` (Einheit-Kopfleiste), `p-einstellungen.html` (Gurt-Zustände); laufende Pakete: #29 Plan aktualisieren (`plan-aktualisieren.md`), Redesign R1–R7, Einfach & Onboarding (`einfach-onboarding.md`, E2 Einstellungen, E3 Startseite, E8 Im Studio), Freunde (`freunde.md`, F1 Härtung, F3 `storageInfo.js`); Prüfbericht Pulsgurt vom 4. 12. 2026 (nicht im Repo); offener PR #21 (`claude/gym-geofence`, Stand 1. 12. 2026).

Belege für Technik (Apple, Caddy, PocketBase) wurden am Original abgerufen und liegen als lokale Kopie vor (nicht im Repo; Apple-Doku als JSON aus `developer.apple.com/tutorials/data/documentation/…`, Caddy-Doku aus dem Quell-Repository der Website, PocketBase-Quelltext 0.40.6 aus dem Go-Modul-Cache); die PocketBase-Seite *Going to production* liegt als lokale Kopie vor (nicht im Repo; Quelltext der Website, Zeilen 142–144). Zitate stehen wörtlich auf Englisch.

Kennzeichnung: **(G)** Gestaltungsentscheidung, **(F)** Faustregel, **(UX)** allgemeines UX-Wissen, **unbelegt** = nicht am Original geprüft. „entschieden (Empfehlung)“ = offene Frage, hier nach der begründeten Empfehlung entschieden; der Nutzer wird nicht mehr gefragt. Trainingsfachliche Regeln kommen in diesem Paket nicht vor; die beiden Zahlen der Drop-Vorbelegung (−20 %/+20 %) bleiben „allgemeines Trainingswissen, nicht fachlich geprüft“ wie heute.

---

## 1 Kurzfazit

Das Paket bündelt die zurückgestellte iPhone-Arbeit aus #17 und die Kleinkram-Punkte des Backlogs. Alles lässt sich ohne Nutzerhandlung bauen, per CI testen und ausrollen. Die nativen Teile (C1 in der App, C2, K3) erreichen das iPhone aber erst über TestFlight, und das braucht eine Nutzerhandlung (Apple Developer Program und vier GitHub-Secrets, 8.1; laut Prüfbericht Pulsgurt fehlen beide heute). Bis dahin nutzt die App den Web-Pfad; nichts davon ist Voraussetzung für die Web-App.

**Studio-Erkennung (C1)** wird **nur im Vordergrund** gebaut: Beim Öffnen der App vergleicht sie einen einmaligen Standort mit dem lokal gemerkten Studio-Ort. In der iPhone-App über ein kleines eigenes Plugin `Place` (Core Location, „Beim Verwenden“, `requestLocation()`), in der Web-App über die Geolocation-API, aber nur, wenn die Freigabe schon erteilt ist (nie ein Rechte-Dialog beim Laden; Abweichung vom Musterbuch, Entscheidung 19). Mit Plan heute bekommt die Heute-Karte (nach Einfach E3 ohnehin oben) die Zeile „Studio erkannt“; ohne Plan erscheint an ihrer Stelle die Karte „Im Studio?“ mit „Routine wählen“. Öffnet man die App während einer laufenden Einheit weit weg vom Studio, fragt ein Hinweis einmal „Nicht mehr im Studio? Training beenden“. Standort und Studio-Ort verlassen das Gerät nie.

**Verworfen** ist der Ansatz aus PR #21: Region-Monitoring im Hintergrund mit der Freigabe „Immer“, Mitteilung beim Ankommen und automatisches Beenden der Einheit beim Verlassen (Gründe in 2 und 6). PR #21 wird geschlossen; er ist veraltet, nicht mehr mergebar und enthält den Namen des Studios fest im Code.

**Live-Aktivität (C2)**: eine Widget-Extension `WorkoutWidget` im Xcode-Projekt (gebaut nur in `ios.yml`) zeigt Routine, Schritt, Pause- bzw. Timer-Countdown, Laufzeit und – mit Gurt – Puls mit Zone als Text auf Sperrbildschirm und in der Dynamic Island. Countdowns zeichnet das System selbst (`Text(timerInterval:…)`), die App aktualisiert nur bei Ereignissen. Puls kommt nativ vom Gurt-Recorder, auch bei gesperrtem Bildschirm. Ohne Server, ohne APNs.

**Kleinkram:** Drop-Satz-Vorbelegung im kleinsten Gewichtsschritt der Übung (K1), Steigerungshinweis zweizeilig statt Umbruch mitten im Wert (K1), Icons an den 10 Karten des Trainingsprofils (K1), echte Client-IP hinter Caddy per Migration `trustedProxy` (K2, einziger Ort dieser Einstellung, auch für Freunde F1), die Fehler K3a–K3f im Pulsgurt-Plugin und seiner Anbindung samt README-Voraussetzungen (K3). **Keytel** bleibt **nicht eingebaut** (verworfen: Formel am Original nicht prüfbar).

Umsetzung in **5 PR-Schnitten**: K1, K2, K3 sofort und unabhängig; C1 nach K3 (Plugin `System`), Einfach E2 (Einstellungen gegliedert), E3 (Startseite) und R2 (Grundbausteine); C2 nach K3 und C1.

---

## 2 Bestandteile mit Status

| # | Bestandteil | Status | Begründung |
|---|---|---|---|
| **S1** | Studio-Ort merken (Einstellungen → Im Studio), nur lokal | **bauen** (C1) | Grundlage der Erkennung; Musterbuch „Ortsfreigabe-Erklärung“ |
| **S2** | Prüfung beim Öffnen im Vordergrund (App: Plugin `Place`, Web: Geolocation nur bei erteilter Freigabe) | **bauen** (C1) | Musterbuch: „Nur … bei geöffneter App, bleibt auf dem Gerät“; Apple: „When in Use … is the preferred choice, because it has better privacy and battery life implications“ |
| **S3** | Hinweis „Im Studio? Einheit starten“ auf der Startseite | **bauen** (C1) | Kern von #17; Musterbuch `plattform` (Hinweis, kompakt, ohne Freigabe) |
| **S4** | Hinweis „Nicht mehr im Studio? Training beenden“ beim Öffnen während einer laufenden Einheit | **bauen** (C1) | ersetzt das automatische Beenden aus #21 (S6) durch eine Frage |
| **S5** | Region-Monitoring im Hintergrund mit Freigabe „Immer“, Mitteilung beim Ankommen | **verworfen**, Grund: braucht „Immer“ (Apple: „Request this access level only when necessary on other platforms“ – gemeint: außer visionOS, wo es „Immer“ nicht gibt); der Nutzen ist klein, weil man im Studio die App ohnehin öffnet; dauerhafte Ortung für eine Trainings-App widerspricht Datenminimierung; Musterbuch und Designkonzept 12.2 legen „nur bei geöffneter App“ fest | – |
| **S6** | Einheit endet automatisch beim Verlassen der Region (PR #21 `exitEnd`) | **verworfen**, Grund: Projektgrundsatz „nichts automatisch“ (Steigerung, Rückstufung, Kürzen, Plan); eine Fehlauslösung (Apple: Region-Ereignisse „within 3 to 5 minutes on average, if not sooner“ und „requires network connectivity“; wie genau iOS im Gebäude ortet, ist **unbelegt**) würde Uhr, Timer und Pulsreihe abschneiden; ohne Hintergrund-Ortung (S5) ist der Zeitpunkt des Verlassens ohnehin nicht bekannt | – |
| **S7** | PR #21 `claude/gym-geofence` | **erledigt durch** C1 (PR wird geschlossen, Branch gelöscht) | 3 Tage alt, `mergeable: false`, vor Plan-Umbau-Folgen, Trainer-Paket und Redesign; Studioname fest in `gym.js` und im PR-Text (Repo öffentlich) |
| **S8** | Radius wählbar 100/150/250 m (PR #21) | **verworfen**, Grund: eine Wahl ohne belegten Nutzen (G); Einfach-Grundsatz „nicht alles gleichrangig“, Ebene 3 klein halten; feste 150 m (G) plus Messgenauigkeit (3.1.4) | – |
| **S9** | Mehrere Studios | **verworfen**, Grund: Einfachheit (G); „Neu merken“ ersetzt den Ort | – |
| **S10** | Studio-Erkennung auch in der Web-App (Musterbuch `plattform`: „Ortsfreigabe nur in der iPhone-App“) | **bauen** (C1), Abweichung entschieden (Empfehlung, Entscheidung 19) | Die iPhone-App ist ohne Developer Program nicht auf dem Gerät (Prüfbericht Pulsgurt); Web-App ist der genutzte Weg (Puls-Import nur Web, Freunde nutzen laut Einfach die Web-App). Automatisch nur bei schon erteilter Freigabe, sonst aus |
| **S11** | Erklärkarte `PermissionCard` vor jedem Rechte-Dialog (Ort, Pulsgurt, Apple Health, Mitteilungen) | **bauen** (C1) | Musterbuch `plattform` „iOS-Systemdialoge“: „Erst die eigene Erklärkarte mit ‚Weiter‘, dann der Systemdialog – nie unangekündigt“, vier Orte genannt; kein anderes Paket baut sie (Entscheidung 20) |
| **L1** | Widget-Extension `WorkoutWidget` mit `ActivityConfiguration` (Sperrbildschirm, Dynamic Island kompakt/minimal/erweitert), Bau nur in `ios.yml` | **bauen** (C2) | Kern von #17; Apple: „you must support all presentations“ |
| **L2** | Inhalt: Routine, Schritt, Pause-/Timer-Countdown, Laufzeit, Puls mit Zone als Text | **bauen** (C2) | Musterbuch `plattform` „Live-Aktivität“ |
| **L3** | Puls-Aktualisierung nativ im Hintergrund (Gurt-Recorder → Live-Aktivität) | **bauen** (C2) | Apple: „You can update or end a Live Activity from your app while it runs in the background“; die App läuft bei laufender Gurt-Aufzeichnung über `bluetooth-central` |
| **L4** | Einstellungen: „Live-Aktivität“ und „Puls in der Live-Aktivität“ (Gerätedaten) | **bauen** (C2) | Sperrbildschirm ist für andere sichtbar → abschaltbar |
| **L5** | Interaktive Knöpfe in der Live-Aktivität (+15 s, Pause überspringen) | **verworfen**, Grund: Zustand der Einheit liegt in `tl-live` (WebView, localStorage); eine native Änderung bei gesperrtem Bildschirm liefe mit ihm auseinander (Offline-zuerst, eine Wahrheit) | – |
| **L6** | Aktualisierung per ActivityKit-Push | **verworfen**, Grund: Projektregel „iPhone-App nur lokal, kein Server/APNs“; die Countdowns brauchen keine Aktualisierung | – |
| **L7** | Deep-Link beim Antippen (`widgetURL`) | **verworfen**, Grund: braucht URL-Schema und ein weiteres Capacitor-Plugin; Antippen öffnet die App ohnehin auf der zuletzt offenen Seite, und die Startseite zeigt die laufende Einheit (G) | – |
| **L8** | Live-Aktivität in der Web-App | **erledigt durch** bestehende Web-Push-Mitteilungen bei Pausen- und Timer-Ende | Web kennt keine Live-Aktivitäten |
| **L9** | Akzent des Themes inkl. eigener Farben (R5) | **bauen** (C2) | Musterbuch: „Akzent = --primary des Themes“; Hex wird zur Laufzeit aus dem berechneten `--primary` gewonnen (3.2.3) |
| **K1a** | Drop-Satz-Vorbelegung rundet auf 2,5 kg statt im Schritt der Übung | **bauen** (K1) | Fehler: `round25` in `routes/einheit/+page.svelte:627`, Stepper fest `step={2.5}` in `lib/DropSheet.svelte:38` |
| **K1b** | „Erst mehr Wdh: Ziel 17“ bricht bei 390 px um („17“ allein in Zeile 2) | **bauen** (K1) | nachgemessen (3.4); betrifft auch „Weniger Unterstützung: 27,5 kg“ |
| **K1c** | Icons der Trainingsprofil-Karten fehlen | **bauen** (K1) | CLAUDE.md: „Abschnittsüberschriften der Einstellungen … tragen ein Icon“; 10 Karten ohne Icon (`einstellungen/training/+page.svelte:157-292`) |
| **K2** | `trustedProxy` hinter Caddy | **bauen** (K2) | heute sieht PocketBase nur die IP des Caddy-Containers; das Limit je IP in `hrimport` ist damit ein gemeinsames Limit für alle (3.6); Voraussetzung für Freunde F1 (Login-Limit). Das Freunde-Konzept setzt `trustedProxy` noch selbst in `users_auth_hardening` – dieser Teil wird dort „erledigt durch P17-K2“ (3.6, sonst leert F1-`down` den Wert aus K2) |
| **K3a** | Gurt-Status in der Einheit fehlt, Fehler von `startRecording` verschluckt | **bauen** (K3) | Prüfbericht Pulsgurt; `einheit/+page.svelte:906, 909` |
| **K3b** | Keine Wiederherstellung, wenn iOS die App bei laufender Aufzeichnung beendet | **bauen** (K3) | `HeartRatePlugin.swift:180-185` ohne `CBCentralManagerOptionRestoreIdentifierKey` |
| **K3c** | Nach erfolgloser 30-s-Suche kein neuer Versuch | **bauen** (K3) | `HeartRatePlugin.swift:201-213` |
| **K3d** | Warteliste `onPoweredOn` bei „aus“/„nicht erlaubt“ nicht geleert; „resetting“ meldet „Bluetooth ist aus“; kein Weg in die iOS-Einstellungen | **bauen** (K3) | `HeartRatePlugin.swift:180-185, 267-274` |
| **K3e** | Status „connected“ schon vor dem Einschalten der Messwerte; Fehler bei Dienst-/Merkmalsuche und `setNotifyValue` werden ignoriert | **bauen** (K3) | eigener Fund: `HeartRatePlugin.swift:286-289, 316-324` – der Gurt gilt als verbunden, auch wenn nie Werte kommen |
| **K3f** | Ruhepuls-Messung ohne Status; Kontowechsel stoppt die Aufzeichnung nicht; `hr.connect()` wartet nicht | **bauen** (K3) | Prüfbericht Pulsgurt; `einstellungen/+page.svelte:137-160`, `lib/account.js:30-38`, `lib/hr.js:53` |
| **K3g** | RR-Intervalle speichern | **verworfen**, Grund: keine Funktion nutzt sie (keine HRV-Auswertung geplant), Datenminimierung | – |
| **K3h** | Test für `parse` | **bauen** (K3) | als `swiftc`-Prüfprogramm im macOS-Runner (3.7.5) |
| **K3i** | README: Apple Developer Program als Voraussetzung für TestFlight, „Request Access“ für die App-Store-Connect-API, Weg „Xcode Personal Team“, „Admin empfohlen“ statt „nötig“ | **bauen** (K3) | Prüfbericht Pulsgurt Abschnitt 4, Punkt 5 der Code-Schritte; heute nennt die README die Mitgliedschaft nicht |
| **K3j** | Xcode-Version in `ios.yml` fest wählen | **verworfen**, Grund: ein fester Pfad bricht bei jedem Update des Runner-Images `macos-26`; stattdessen schreibt ein Schritt `xcodebuild -version` ins Protokoll (Nachvollziehbarkeit ohne Bruchrisiko) | – |
| **K4** | Keytel-Kalorienformel (Puls → kcal) | **verworfen** (bleibt nicht eingebaut), Grund: Formel nur aus Zweitquellen, zwei davon mit fehlerhaften Klammern; Original gesperrt (Abruf 403, Europe PMC ohne Volltext: `isOpenAccess N`, `inPMC N`); Abstract nennt keine Gleichung und gilt nur für gleichmäßiges Rad/Laufband (3.8) | – |

---

## 3 Zu bauende Teile

### 3.1 Studio-Erkennung (C1: S1–S4)

#### 3.1.1 Verhalten

**Einrichten** (Einstellungen → Im Studio → Zeile „Studio-Erkennung“, nach Einfach E2 auf der Unterseite „Im Studio“):
1. Schalter „Studio-Erkennung“ (Vorgabe aus). Einschalten zeigt zuerst die Erklärkarte (Musterbuch `plattform`, „iOS-Systemdialoge“: erst eigene Karte mit „Weiter“, dann der Systemdialog, „Später“ fragt im selben Ablauf nicht erneut).
2. „Weiter“ → Systemdialog (App: „Beim Verwenden der App“; Web: Browser-Dialog). Abgelehnt → Zeile „Ortsfreigabe aus – Studio-Erkennung pausiert“ mit „Ändern“ (App: öffnet die iOS-Einstellungen der App über `System.openSettings` aus K3; Web: kein Knopf, nur der Satz „Standort in den Browser-Einstellungen für diese Seite erlauben.“ – ein konkreter Menüpfad wäre **unbelegt** und gilt in der installierten Web-App ohne Safari-Leiste ohnehin nicht).
3. Danach „Ich bin im Studio – Ort merken“. Die App holt nacheinander bis zu 3 Standorte, insgesamt höchstens 20 s (ein Versuch bricht früher ab, wenn die Gesamtzeit erreicht ist), und nimmt den ersten mit Genauigkeit ≤ 100 m (G; PR #21 nahm 150 m, strenger ist besser für den Mittelpunkt). Web: `getCurrentPosition({ enableHighAccuracy: true, maximumAge: 0, timeout: 10000 })` nur für diesen Tipp. In der App mit „genauer Standort aus“ fragt sie vorher einmalig die vorübergehende volle Genauigkeit an (`requestTemporaryFullAccuracyAuthorization`, Zweckschlüssel `StudioOrt`; Apple: schlägt fehl, wenn „The app is in the background“ – deshalb nur aus diesem Tipp heraus).
4. Erfolg: „Studio gemerkt (± 35 m)“ über `OkText`, Zeile zeigt „Gemerkt am 4. 12. · Neu merken · Vergessen“. Zu ungenau: „Standort zu ungenau (± 480 m). Im Studio kurz warten und erneut versuchen.“ (kein Speichern).
5. „Vergessen“ löscht den Ort sofort mit 5 s Rückgängig (UndoToast wie überall); Schalter bleibt an, Zeile zeigt wieder „Ort merken“.

**Prüfung beim Öffnen** (`lib/studio.js`, aufgerufen von Startseite und Einheit):
- Nur wenn: Schalter an, Ort gemerkt, Freigabe erteilt (App: `whenInUse`/`always`; Web: `navigator.permissions.query({ name: 'geolocation' })` liefert `granted` – bei `prompt`, `denied`, fehlender Permissions-API oder Fehler gar keine Abfrage, damit nie beim Laden ein Rechte-Dialog erscheint), Seite sichtbar. Ob Safari bzw. die installierte Web-App eine erteilte Freigabe dauerhaft als `granted` meldet, ist **unbelegt**; meldet sie es nicht, bleibt die Erkennung im Web still (Zeile in den Einstellungen, 3.1.3) – es gibt keinen manuellen Ersatzknopf, weil man in den Einstellungen nicht erfahren muss, dass man im Studio ist.
- Auslöser: Seitenaufbau und `visibilitychange` → sichtbar; höchstens alle 5 min (G), Ergebnis nur im Speicher.
- Ein Standort: App `requestLocation()` mit `desiredAccuracy = kCLLocationAccuracyHundredMeters` (Apple: „Only one location fix is reported to the delegate, after which location services are stopped“); Web `getCurrentPosition({ enableHighAccuracy: false, maximumAge: 120000, timeout: 10000 })`.
- Entscheidung `placeState(place, fix)` (rein): `unknown`, wenn kein Wert, Fehler oder Genauigkeit > 200 m (G); `inside`, wenn Abstand − Genauigkeit ≤ 150 m (G); `away`, wenn Abstand − Genauigkeit > 450 m (150 + 300 m Abstand gegen Flattern, G); dazwischen `unknown`. Abstand nach Haversine (Kugel, Erdradius 6 371 km – reine Geometrie).
- Der Standort selbst wird nach der Entscheidung verworfen: nicht gespeichert, nicht geloggt, nicht an andere Module weitergereicht (nur `inside|away|unknown`).

**Hinweis auf der Startseite** (S3), nur bei `inside` und wenn alles zutrifft: keine laufende Einheit (`live.s`), keine Einheit, die in den letzten 2 h endete (Auswertungs-Cache + Outbox, G), Heute-Karte nicht im Zustand „Heute erledigt“ aus Einfach E3 (dort steht schon „Nochmal starten“), keine Karte „Plan einrichten“ aus E3 (die Einrichtung geht vor, G):
- **Mit Plan heute:** keine zweite Karte (Einfach-Leitlinien 1 „genau eine Hauptaktion“ und 3 „höchstens 3 Karten“). Die Heute-Karte steht nach E3 ohnehin direkt unter dem Kopf; sie bekommt oben nur die Zeile „Studio erkannt“ mit `map-pin` (Musterbuch „Kompakt · als Banner“). „Starten“ und „Wenig Zeit?“ bleiben; kein „Nicht jetzt“, weil sich nichts verschiebt und nichts zu verwerfen ist.
- **Ohne Plan heute** und heute noch nicht „Nicht jetzt“ gewählt (`tl-studio-later` = Datum, lokal): Karte „Im Studio?“ (Musterbuch „Hinweis“) an der Stelle der Heute-Karte, die es ohne Plan nicht gibt (die Kartenzahl im ersten Bildschirm bleibt gleich), mit Text „Heute ist kein Training geplant.“, Hauptknopf „Routine wählen“ (springt zu „Weitere Routinen“ und hebt den Abschnitt 1 s hervor, Musterbuch `nav` „Anker-Sprung“) und Ghost „Nicht jetzt“. Abweichung vom Musterbuch-Beispiel („Heute geplant: … · Einheit starten“): Mit Plan übernimmt die Heute-Karte diese Rolle (Entscheidung 7).
- Ohne Netz: Der Start einer Einheit ist offline-fähig; ob iOS ohne Netz in der Zeit einen Standort ≤ 200 m Genauigkeit liefert, ist **unbelegt** – sonst ergibt die Prüfung `unknown` und es erscheint nichts.

**Hinweis in der Einheit** (S4): bei `away`, laufender (nicht beendeter) Einheit, Laufzeit ≥ 20 min (G) und noch nicht gefragt: Meldung oben in der Fokus-Ansicht „Nicht mehr im Studio? · Training beenden | Weiter trainieren“. „Training beenden“ öffnet die bestehende Sicherheitsfrage aus dem Uhr-Menü; danach der Satz „Die Dauer kannst du später beim Bearbeiten korrigieren.“ im Abschluss. Beide Knöpfe setzen `s.studioAsked = true` (additiv in `tl-live`), danach fragt die Einheit nicht mehr. Nichts endet automatisch.

#### 3.1.2 Datenmodell und Migration

- **Keine Migration, kein Server, kein Kontofeld.** Der Studio-Ort ist kein `userField`.
- `localStorage['tl-studio']` = `{ v: 1, lat, lon, acc, at, on }`: Koordinaten auf 4 Nachkommastellen gerundet (≈ 11 m, reicht bei 150 m Radius; Datenminimierung, G), `acc` = Genauigkeit beim Merken, `at` = ISO-Datum, `on` = Schalter. **Kontodaten** (nicht in `DEVICE_KEYS`): Kontowechsel und Abmelden löschen ihn mit (`account.js` `clearAccountData`), weil der Ort zu einer Person gehört, nicht zum Gerät.
- `localStorage['tl-studio-later']` = `YYYY-MM-DD` (Kontodaten).
- `tl-live.studioAsked` (Bool, additiv).
- Natives Plugin `Place` speichert nichts (kein UserDefaults, keine Datei).

**Plugin `Place`** (`PlacePlugin.swift`, registriert in `MainViewController.swift`, Test-Hook `window.__tlPlace`):

| Methode | Ergebnis |
|---|---|
| `status()` | `{ auth: 'notDetermined'|'denied'|'restricted'|'whenInUse'|'always', precise: bool }` |
| `request()` | `requestWhenInUseAuthorization()`, löst nach `locationManagerDidChangeAuthorization` mit dem neuen `status` auf |
| `locate({ precise })` | ein Wert `{ lat, lon, accuracy }` über `requestLocation()`; `precise` → `kCLLocationAccuracyBest` (nur beim Merken), sonst Hundert-Meter-Genauigkeit; 15 s Zeitlimit, dann `stopUpdatingLocation()` und Fehler |
| `fullAccuracy()` | `requestTemporaryFullAccuracyAuthorization(withPurposeKey: "StudioOrt")`, nur aus dem Merken-Tipp |


`Place` hat **kein** `openSettings`: Den Weg in die iOS-Einstellungen bietet das kleine gemeinsame Plugin `System.openSettings()` (`UIApplication.openSettingsURLString`), das K3 baut (3.7.3) und C1 mitnutzt.

**Info.plist** (App): neu nur
- `NSLocationWhenInUseUsageDescription` = „Trainingslog vergleicht beim Öffnen deinen Standort mit deinem Studio, um dir den Start der Einheit anzubieten. Der Standort bleibt auf dem iPhone.“
- `NSLocationTemporaryUsageDescriptionDictionary` mit `StudioOrt` = „Für den Mittelpunkt deines Studios braucht Trainingslog einmal den genauen Standort.“
- **Kein** `NSLocationAlwaysAndWhenInUseUsageDescription`, **kein** `location` in `UIBackgroundModes` (Test, 7).

#### 3.1.3 Oberfläche (Musterbuch `plattform` „Studio-Erkennung“, „iOS-Systemdialoge“)

- Erklärkarte `PermissionCard.svelte` (Musterbuch: „neu PermissionCard.svelte“; kein anderes Paket nennt sie als Bauumfang – R7 nicht, Einfach nicht –, deshalb baut C1 sie und setzt sie auch vor die Systemdialoge von „Pulsgurt koppeln“, „Apple Health verbinden“ und „Mitteilungen aktivieren“, jeweils mit dem Musterbuch-Text; Entscheidung 20): Icon `map-pin` in `--icon` (vor R1 `--sup`), Titel „Im Studio erkennen“, Text „Nur beim Öffnen der App. Der Standort bleibt auf diesem Gerät und wird nie gesendet.“, Knöpfe „Weiter“ (primär) / „Später“. **Entschieden (Empfehlung):** Der Musterbuch-Text „Nur ungefährer Ort“ wird ersetzt, weil die Erkennung einen ungefähren Ort nicht auswertet (wie grob er ist, ist **unbelegt**; Werte über 200 m Genauigkeit gelten als `unknown`, 3.1.4) – der Satz wäre also irreführend; die Aussage „nur bei geöffneter App, bleibt auf dem Gerät“ bleibt.
- Einstellungszeile: `SettingRow` mit Schalter, darunter Status: „Ort gemerkt am …“ / „Noch kein Ort gemerkt“ / „Ortsfreigabe aus – Studio-Erkennung pausiert · Ändern“ / „Genauer Standort aus – die Erkennung braucht ihn · Ändern“ (`System.openSettings`; beim Merken fragt die App ihn zusätzlich einmal vorübergehend an) / Web, wenn die Freigabe nicht als `granted` gemeldet wird: „In diesem Browser nicht automatisch möglich“ (Schalter bleibt bedienbar, es passiert nichts automatisch).
- Startseite: Heute-Karte mit Zeile `map-pin` „Studio erkannt“ (Text in `--foreground`, Icon in `--icon` bzw. vor R1 `--sup`, keine Ampelfarbe) bzw. Karte „Im Studio?“ (Musterbuch „Hinweis · nur ohne laufende Einheit“) mit Ghost „Nicht jetzt“. Knöpfe ≥ 44 px.
- Einheit: `Message` (Hinweis-Variante, `--info-soft`/`--info-ink` nach R1; vorher `--sup`-Ton), Icon `map-pin`, zwei Knöpfe nebeneinander, ab 360 px untereinander, wenn sie nicht passen.
- Texte deutsch, keine Glyphen als Icons, keine Hex-Farben.

#### 3.1.4 Regeln mit Beleg

- Vordergrund statt Hintergrund: Apple, *Requesting authorization to use location services*: „When in Use authorization makes location updates available only when someone uses your app. This authorization is the preferred choice, because it has better privacy and battery life implications.“ und zu „Always“: „Request this access level only when necessary on other platforms“. Ohne „Immer“ startet iOS die App nicht für Ortsereignisse: „If the system terminates the app or the app isn’t running, the system doesn’t launch an app with When in Use authorization to deliver new updates“ – deshalb gibt es keine Mitteilung beim Ankommen (S5).
- Akku: `requestLocation()` „starts location services long enough to return a result or report an error and then stops them again“ (Apple, `requestLocation()`); keine Dauerortung, kein Hintergrundmodus. Zum Zeitpunkt der Rechte-Abfrage: Apple, *Requesting authorization*: „make authorization requests only when someone engages a part of your app that requires that data“ – deshalb nur aus dem Einschalten heraus, nie beim Start.
- Radius 150 m, Grenze 200 m, Abstand 300 m, 5 min, 20 min, 2 h: Gestaltungsentscheidungen (G). Wie genau iOS in einem Studio-Gebäude ortet, ist **unbelegt** (Gerätetest, 8).
- Ungefährer Standort: Wie grob der „ungefähre“ Ort ist, nennt die abgerufene Apple-Seite nicht (**unbelegt**); deshalb wird er nicht ausgewertet, sondern über die Genauigkeitsgrenze 200 m als `unknown` behandelt.

### 3.2 Live-Aktivität (C2: L1–L4, L9)

#### 3.2.1 Verhalten

- **Start:** beim Öffnen der Einheit-Seite mit laufender, nicht beendeter Einheit in der iPhone-App, wenn „Live-Aktivität“ an ist und iOS sie erlaubt (`ActivityAuthorizationInfo().areActivitiesEnabled`). Apple: „In general, your app needs to be in the foreground to start a Live Activity.“ – die Seite ist in dem Moment im Vordergrund. Gibt es schon eine Aktivität (Neuladen, App neu gestartet), übernimmt das Plugin sie statt eine zweite zu starten.
- **Aktualisieren aus der Einheit:** nur bei Ereignissen (Schrittwechsel, Satz erfasst, Pause beginnt/±15 s/endet, Timer startet/hält an, Einheit pausiert/läuft weiter), nicht im Sekundentakt. Die Seite berechnet den Zustand rein (`liveState(s, steps, now)`, `lib/liveActivity.js`) und sendet nur, wenn er sich geändert hat.
- **Countdowns ohne Aktualisierung:** Pause und Timer als `Text(timerInterval: start...end, countsDown: true)`, Laufzeit als `Text(timerInterval: since..., countsDown: false)`; gehaltener Timer bzw. pausierte Einheit mit `pauseTime`. Das System zeichnet sie auch bei gesperrtem Bildschirm, während die WebView schläft.
- **Ende einer Pause bei gesperrtem Bildschirm:** `staleDate` = Ende + 2 s. Apple: „At the specified date, the activityState changes to stale and isStale changes to true.“ Die Ansicht zeigt dann „Pause vorbei“ bzw. „Timer abgelaufen“ statt 0:00. Die lokale Mitteilung am Ende bleibt unverändert (Ton/Haptik dort).
- **Puls (L3):** Läuft eine Gurt-Aufzeichnung, meldet der native Recorder (K3) jeden Wert an `WorkoutLiveActivityController.shared`. Aktualisiert wird höchstens alle 10 s und nur, wenn sich der Wert um ≥ 3/min oder die Zone geändert hat, spätestens alle 60 s (G; ein Aktualisierungs-Budget für lokale Updates nennt Apple auf den abgerufenen Seiten nicht, **unbelegt** – daher sparsam). Die Zonengrenzen (`hrZones().z2`) gibt die Seite beim Start nur als Zahlen an das Plugin; in der Aktivität steht nur der Zonentext („unter Zone 2“, „Zone 2“, „über Zone 2“ – dieselben Texte wie `ZONE_LABEL` in `einheit/+page.svelte:114`). Liefert `hrZones` `null` (kein Geburtsjahr und keine HFmax), steht nur die Zahl ohne Zone. Ohne Wert seit 30 s verschwindet die Pulszeile. „Puls zeigen“ schickt die Seite beim `start` und bei jeder Änderung des Schalters mit (`hr: true|false`); der Controller merkt ihn im Speicher und lässt bei `false` `bpm`/`zone` leer, auch für die nativen Puls-Updates im Hintergrund – deshalb ist der Schalter kein statisches Attribut und wirkt sofort.
- **Ende:** „Training beenden“ (Abschlussfragen), Speichern und Verwerfen beenden die Aktivität sofort (`dismissalPolicy: .immediate`). Beim App-Start prüft das Layout `tl-live` (das native Plugin kann `localStorage` der WebView nicht lesen) und ruft `LiveActivity.end()` für jede Aktivität, zu der es keine laufende Einheit gibt (`tl-live` leer oder beendet). Apple: Eine Aktivität kann „up to eight hours“ aktiv sein; danach beendet das System sie und nimmt sie sofort aus der Dynamic Island, auf dem Sperrbildschirm bleibt sie „for up to four additional hours“. Bei längeren Einheiten läuft die App normal weiter.
- **Web-App:** keine Live-Aktivität (L8).

#### 3.2.2 Datenmodell, Xcode-Projekt, Bau

- **Keine Migration, nichts am Server.** Gerätedaten (in `DEVICE_KEYS`, gelten fürs Gerät wie Ton): `tl-live-activity` (Vorgabe an) und `tl-live-activity-hr` (Vorgabe an).
- **ActivityAttributes** (`web/ios/App/Shared/WorkoutActivityAttributes.swift`, Mitglied beider Targets):
  - statisch: `title` (Routinenname, ≤ 40 Zeichen), `accentHex` (`#rrggbb`)
  - `ContentState`: `step` (≤ 60 Zeichen, z. B. „Schritt 4/9 · Beinpresse · Satz 2/3“), `mode` (`run|rest|timer|paused`), `label` (≤ 30, z. B. „Pause“, „Zone 2 · 20 min“), `since` (Date, Laufzeitbeginn ohne Pausen), `endsAt` (Date?, Pause/Timer), `pausedAt` (Date?), `bpm` (Int?), `zone` (String?)
  - Apple: „Static and dynamic data for a Live Activity … can’t exceed a combined size of 4 KB.“ → Kürzung in `liveState` und Unit-Test mit Maximalwerten (< 1 KB).
- **Extension-Target `WorkoutWidget`** im `project.pbxproj` (von Hand eingetragen wie bisher die Swift-Plugins): `com.apple.product-type.app-extension`, Bundle-ID `<bundle-id>.WorkoutWidget`, `IPHONEOS_DEPLOYMENT_TARGET = 16.2` (ActivityContent/`staleDate`), `TARGETED_DEVICE_FAMILY = 1,2`, `SWIFT_VERSION = 5.0`, `CODE_SIGN_STYLE = Automatic`, `SKIP_INSTALL = YES`, `MARKETING_VERSION = 1.0` und `CURRENT_PROJECT_VERSION = 1` wie das App-Target (`project.pbxproj:318-348`; App Store Connect verlangt gleiche Versionen von App und Extension – **unbelegt** am Original, Prüfung durch den Archiv-Lauf); eigene `WorkoutWidget/Info.plist` mit `NSExtensionPointIdentifier = com.apple.widgetkit-extension`, `CFBundleShortVersionString = $(MARKETING_VERSION)`, `CFBundleVersion = $(CURRENT_PROJECT_VERSION)`; Build-Phase „Embed Foundation Extensions“ (Copy Files, `dstSubfolderSpec = 13`) im App-Target, Target-Abhängigkeit. Dateien: `WorkoutWidget/WorkoutWidgetBundle.swift` (`@main WidgetBundle`), `WorkoutWidget/WorkoutLiveActivity.swift` (Views). Die App bleibt bei iOS 15.0; App-Code mit `if #available(iOS 16.2, *)`, darunter ist das Plugin ein No-op (`status` → `unsupported`). Vorsorglich linkt das App-Target `ActivityKit` schwach (`OTHER_LDFLAGS = -weak_framework ActivityKit`), damit die App unter iOS 15 nicht schon beim Laden scheitert; ob Xcode das bei Verfügbarkeits-Prüfungen selbst tut, ist **unbelegt**, die Einstellung schadet nicht.
- **App-Target:** `NSSupportsLiveActivities = YES` in `Info.plist` (Apple: „set its Boolean value to YES“); `LiveActivityPlugin.swift` (jsName `LiveActivity`: `status`, `start`, `update`, `end`, Test-Hook `window.__tlLiveActivity`) und `WorkoutLiveActivityController.swift` (Singleton, hält die laufende `Activity`, Puls-Drossel). Kein `pushType`, kein Token.
- **Geteilte reine Helfer** `Shared/LiveFormat.swift` (Zonentext, Drossel-Entscheidung, Kontrast des Akzents) – im `swiftc`-Prüfprogramm getestet (3.7.5).
- **Bau:** nur `ios.yml` (Simulator-Build ohne Signatur baut die eingebettete Extension mit). `CURRENT_PROJECT_VERSION` als Kommandozeilen-Einstellung gilt für beide Targets, Versionen bleiben gleich. `npx cap sync ios` fasst das Target nicht an (schreibt `public`, `capacitor.config.json`, `CapApp-SPM/Package.swift`).

#### 3.2.3 Oberfläche (Musterbuch `plattform` „Live-Aktivität / Dynamic Island“)

| Darstellung | Inhalt |
|---|---|
| Kompakt (links/rechts) | links Icon (`timer` bei Pause/Timer, sonst `dumbbell` bzw. `heart.pulse`-Symbol bei Ausdauer – SF Symbols, da SwiftUI) + Countdown bzw. Laufzeit; rechts Puls („124“) oder Satz „2/3“ |
| Minimal | Countdown bzw. Icon |
| Erweitert | oben Routine · Laufzeit („Ganzkörper A · 32 min“), Mitte Schritt („Beinpresse · Satz 2/3“), groß der Countdown, unten Puls „124 · Zone 2“ |
| Sperrbildschirm | wie erweitert, eine Zeile Fortschritt der Pause (`ProgressView(timerInterval:)`) |

- Schrift System (SF), Zahlen `.monospacedDigit()`. Hintergrund fest dunkel (`activityBackgroundTint(.black.opacity(0.8))`, `activitySystemActionForegroundColor(.white)`), Texte darum **ausdrücklich hell**: Weiß bzw. Weiß 75 % für Nebentext (oder die Sperrbildschirm-Ansicht mit `.environment(\.colorScheme, .dark)`). `.primary`/`.secondary` allein wären bei hellem Sperrbildschirm schwarz auf dunkel. Kontrast Weiß 75 % auf Schwarz 80 % über beliebigem Hintergrund ≥ 4,5 : 1 (rechnerisch, G); `LiveFormat`-Test prüft die Werte.
- Akzent nur für Icon und Fortschritt (Nicht-Text, ≥ 3 : 1). Die Seite liest `getComputedStyle(document.documentElement).getPropertyValue('--primary')` und wandelt über ein 1×1-Canvas in sRGB-Hex (`cssToHex`, funktioniert mit `oklch()` und eigenen Farben aus R5; `--primary` gibt es schon heute in `app.css`, ein Rückfall auf Altnamen ist nicht nötig). Erreicht der Akzent gegen den dunklen Hintergrund keine 3 : 1, nimmt die Extension Weiß (`LiveFormat.accent`, G). Damit gilt die Hex-Ausnahme aus Designkonzept 4.5 („Hex … für Swift (Live-Aktivität)“) ohne Hex im CSS.
- VoiceOver: deutsche `accessibilityLabel`s („Pause, noch 1 Minute 15 Sekunden“, „Puls 124, Zone 2“).
- Einstellungen (App, Abschnitt „Im Studio“): Schalter „Live-Aktivität“ mit Hilfe „Pause, Timer und Schritt auf dem Sperrbildschirm und in der Dynamic Island“; Schalter „Puls zeigen“ (gesperrt ohne gekoppelten Gurt oder bei „Live-Aktivität“ aus). Hat iOS Live-Aktivitäten für die App abgeschaltet: Zeile „In den iOS-Einstellungen ausgeschaltet · Ändern“ (`System.openSettings` aus K3).

#### 3.2.4 Regeln mit Beleg

- Lebensdauer, Größe, Start im Vordergrund, Aktualisieren im Hintergrund, `staleDate`, Darstellungen: Apple, *Displaying live data with Live Activities* (Zitate in 3.2.1/3.2.2, lokale Kopie, nicht im Repo).
- `Text(timerInterval:pauseTime:countsDown:showsHours:)`: Apple: „In a widget, this Text becomes horizontally flexible … apply a frame(width:height:alignment:) modifier“ → feste Breite für den Countdown.
- Drosselwerte 10 s/3 Schläge/60 s/30 s, Weiß-Rückfall: (G).

### 3.3 Drop-Satz-Vorbelegung im Schritt der Übung (K1a)

**Verhalten:** Die Vorbelegung bleibt −20 % (Gegengewicht +20 %, allgemeines Trainingswissen, nicht fachlich geprüft), landet aber auf einem erreichbaren Gewicht:
- Scheiben-Übung: `snapDown(kg × 0,8, setup, avail)` – nächstes erreichbares Gewicht darunter, mindestens Leergewicht (wie die Aufwärmsätze).
- sonst relativ zum Arbeitsgewicht: `kg − n × Schritt` mit `n = max(1, round(0,2 × kg / Schritt))`, nicht unter 0; Gegengewicht `kg + n × Schritt` (bei 0 kg ein Schritt). Relativ wie die Rückstufung („schwerstes kg − Schritt“), damit Steckgewichte mit 7-kg-Raster auf dem Stapel bleiben.
- Der kg-Stepper im `DropSheet` nutzt das neue Feld `view.step` (von `openDrop` und `editDrop` aus `stepOf(it.key)` gesetzt; fehlt es, 2,5) statt fest `step={2.5}`.

Beispiele (Unit-Test): Schritt 2,5: 60 → 47,5 (wie bisher); Schritt 7: 49 → 42 (bisher 40, am Stapel nicht einstellbar); Schritt 1,25: 20 → 16,25 (bisher 15); Scheiben 20 kg Stange, beidseitig, 62,5 → 50; Gegengewicht Schritt 7: 28 → 35.

**Code:** reine Funktion `dropLoad(kg, { assisted, step, snap })` in `lib/data.js` (neben `warmupSets`), Aufruf in `openDrop` mit `stepOf(it.key)` und – nur bei eingerichteter Scheiben-Übung – `(kg) => snapDown(kg, setup, plateCfg.avail)` (nicht `snapFor` selbst: dessen Rückfall ohne Scheiben rundet absolut auf das Raster und hebt auf mindestens einen Schritt an; der Drop rechnet ohne Scheiben relativ zum Arbeitsgewicht, s. o.). `round25` entfällt. Nach Einfach E8 (Drop-Satz im Satz-Sheet) ruft der neue Ort dieselbe Funktion auf. CLAUDE.md: „Vorbelegung −20 % … auf 2,5 kg gerundet“ → „im kleinsten Gewichtsschritt der Übung (Scheiben: nächstes erreichbares Gewicht darunter)“.

### 3.4 Steigerungshinweis ohne Umbruch im Wert (K1b)

**Befund** (Playwright-Messung mit Inter, Layout aus `einheit/+page.svelte:1524-1536`): Bei 390 px hat der Titel neben „Übernehmen“ 170 px, „Erst mehr Wdh: Ziel 17“ braucht 162 px + 24 px Icon → zwei Zeilen, „17“ allein in Zeile 2. Bei 360 px 140 px. „Weniger Unterstützung: 27,5 kg“ (232 px) und „Mehr Unterstützung: 32,5 kg“ (211 px) brechen ebenso.

**Lösung (entschieden, Empfehlung):** Aufbau genau wie das Musterbuch (`feedback` „Hinweiszeile Steigerung/Rückstufung“, `feedback.css` `.mb-fb-hint`): Raster `grid-template-columns: auto minmax(0, 1fr)`, links das Icon, rechts untereinander Titel, Begründung und „Übernehmen“ (44 px, linksbündig in der zweiten Spalte; im Zustand „übernommen“ steht dort die Marke). Der Titel hat damit die ganze Breite neben dem Icon (bei 360 px nach Abzug von Rand und Icon rund 250 px, nachzumessen im Test) und passt in allen Varianten einzeilig. Zusätzlich steht der Wert als eigene Spanne mit `white-space: nowrap` („Ziel 17“, „27,5 kg“), sodass bei noch schmaleren Breiten nur zwischen Text und Wert umbricht. Der Wortlaut bleibt (Tests und CLAUDE.md nennen ihn). Die Farbe bleibt bis R1; die Umstellung auf neutral (`--icon`, kein Grün) macht R1/R2 laut Musterbuch.

### 3.5 Icons der Trainingsprofil-Karten (K1c)

Icons aus dem Musterbuch `p-training` (alle als `.svelte` in Lucide 1.74.0 vorhanden, geprüft):

| Karte | Icon |
|---|---|
| Erfahrung | `award` |
| Alltag | `armchair` |
| Tage und Zeit | `calendar-days` |
| Ziele | `target` |
| Schwerpunkt | `crosshair` |
| Geräte | `dumbbell` |
| Einschränkungen | `shield` |
| Gesundheit | `stethoscope` |
| Vorlieben | `heart` |
| Daten | `database` |

Umsetzung: Icon 20 px vor dem Text in `h2.ct`, `aria-hidden`, Farbe wie die Einstellungs-Abschnitte (heute `--sup`, ab R1 `--icon`). Die Zuordnung steht als Konstante in der Seite; R2 (`SectionTitle`) und Einfach E2 (Trainingsprofil in drei Stufen) übernehmen sie. Test: `ui.spec.js` bzw. `coach.spec.js` prüft, dass jede `h2` der Seite ein `svg` enthält.

### 3.6 Echte Client-IP hinter Caddy (K2)

**Befund:**
- `hrimport.go:344` nutzt `e.RealIP()`. PocketBase 0.40.6 (`core/event_request.go:40-75`) liest nur die in `Settings().TrustedProxy.Headers` genannten Header, sonst `e.RemoteIP()`. Die Einstellung ist im Repo nirgends gesetzt (`pr-puls.md`: „`trustedProxy` bewusst nicht gesetzt“).
- Der Container hat keinen Port nach außen (`docker-compose.yml`: „Kein Port nach außen“), von außen erreicht ihn nur Caddy im Docker-Netz `web` (`caddy-snippet.txt`: `reverse_proxy trainingslog:8090`). Ohne Einstellung ist `RealIP()` also immer die IP des Caddy-Containers: Das „Limit je IP“ (30 abgewiesene Anfragen in 10 min) ist ein gemeinsames Limit für alle Absender. Folge heute: Wer 30 falsche Anfragen schickt, bekommt für alle weiteren *abgewiesenen* Anfragen 429 – auch der Besitzer bei einem Tippfehler. Gültige Importe sind nicht betroffen (Limit nur bei Ablehnung, `hrimport.go:339-341`).
- Caddy, *reverse_proxy* → Defaults: „It sets or augments the X-Forwarded-For header field.“ und „For these X-Forwarded-* headers, by default, the proxy will ignore their values from incoming requests, to prevent spoofing.“ PocketBase, *Going to production* (lokale Kopie, nicht im Repo): „when using a reverse proxy you may need to set up the "User IP proxy headers" in the PocketBase settings so that the application can extract and log the actual visitor/client IP (the headers are usually X-Real-IP, X-Forwarded-For).“

**Lösung (entschieden, Empfehlung):**
- Neue Migration `backend/pb_migrations/<ts>_trusted_proxy.js` (Zeitstempel > `1797005000`): `up` setzt `settings.trustedProxy.headers = ["X-Forwarded-For"]`, `useLeftmostIP = false` – **nur, wenn `headers` leer ist** (ein im Dashboard gesetzter Wert wird nicht überschrieben; Live-Stand unbekannt, wie in Freunde F1). `down` leert die Liste nur, wenn sie noch genau unser Wert ist.
- Rechts statt links: PocketBase nimmt bei `useLeftmostIP = false` den letzten gültigen Eintrag des letzten Header-Werts. Caddy hängt die gesehene Client-IP hinten an; eine vom Client mitgeschickte Liste kann den rechten Eintrag nicht fälschen.
- IPv6: Der Limiter zählt bei IPv6 je `/64`-Präfix statt je Adresse (G; ein Anschluss bekommt üblicherweise ein ganzes Präfix – **unbelegt** für den konkreten Anbieter, daher als Gestaltungsentscheidung), Funktion `limitKey(ip)` in `hrimport.go`.
- Protokolle: `logs.logIP` bleibt an (PocketBase-Standard `LogIP: true`, `MaxDays: 5`, `settings_model.go:157-160`). Damit stehen ab jetzt echte Client-IPs statt der Caddy-IP 5 Tage im Protokoll; die Datenschutzseite aus Freunde F3 („Server-Protokolle 5 Tage mit IP“) beschreibt genau das (Abhängigkeit, 7.3).
- **Ein Besitzer der Einstellung (entschieden, Empfehlung):** K2 ist der einzige Ort, der `trustedProxy` setzt. Das Freunde-Konzept führt den Wert heute noch in seiner Migration `users_auth_hardening` (gleicher Wert, „nur wenn leer“, `down` setzt zurück, „wenn noch unser Wert gilt“). Liefen beide, fände F1-`up` den Wert von K2 vor und täte nichts, F1-`down` aber leerte ihn, weil er gleich aussieht. Deshalb streicht F1 bei der Umsetzung diesen Teil („erledigt durch P17-K2“) und behält nur `ip_header` in `/api/about` sowie seine Tests. Kommt F1 wider Erwarten vor K2, kehrt es sich um: K2 baut nur `limitKey` und die Tests, die Migration entfällt („erledigt durch F1“).
- Rest-Risiko: Andere Container im Docker-Netz `web` könnten den Dienst ohne Caddy erreichen und einen eigenen rechten Eintrag mitschicken. Dort laufen nur eigene Dienste des Betreibers (`docker-compose.yml`: „gleiches Muster wie vaultwarden“); hingenommen (G).

**Tests:** Go `trustedproxy_test.go` (echte DB mit allen Migrationen: Einstellung gesetzt; vorher gesetzter Wert bleibt; `down` nur bei eigenem Wert); `hrimport_test.go`: zwei Absender mit verschiedenem `X-Forwarded-For` haben getrennte Limits, ein Absender mit vorgeschaltetem gefälschtem Eintrag („1.2.3.4, 5.6.7.8“) zählt als 5.6.7.8, zwei IPv6-Adressen im selben `/64` teilen sich ein Limit. Smoke-Test im Container: `GET /api/health` mit Superuser-Token und `X-Forwarded-For: 203.0.113.7` liefert `data.realIP = 203.0.113.7` (PocketBase gibt `realIP` an Superuser aus, `apis/health.go:32`).

### 3.7 Pulsgurt-Plugin (K3)

Grundlage: Fehlerliste im Prüfbericht Pulsgurt (Abschnitt 1, „Gefundene Fehler“) plus eigene Durchsicht von `HeartRatePlugin.swift`. Seit dem Bericht gab es keine Änderung an Plugin oder `hr.js` (letzter Commit #33 am 2. 12.).

#### 3.7.1 Aufbau: Recorder als Singleton (für K3b und C2)
- Neu `HeartRateRecorder.swift`: hält `CBCentralManager`, Gerät, Aufzeichnung, Datei und Status; Queue wie heute. `HeartRatePlugin` wird zur dünnen Brücke (Methoden und Listener unverändert: `scan`, `connect`, `disconnect`, `startRecording`, `stopRecording`, `getSamples`, `status`, Ereignisse `hr`/`status`). Damit kann C2 den Puls ohne JS an die Live-Aktivität geben.

#### 3.7.2 Wiederherstellung durch iOS (K3b)
- Manager mit `CBCentralManagerOptionRestoreIdentifierKey = "<bundle-id>.hr"` und `centralManager(_:willRestoreState:)` (übernimmt das Gerät, setzt Delegate, Status `connecting`/`connected`).
- `AppDelegate.application(_:didFinishLaunchingWithOptions:)` erzeugt den Recorder, wenn `hr-recording.json` eine laufende Aufzeichnung enthält – unabhängig von `launchOptions`, weil sie in Scene-Apps fehlen können (Bericht [Q3]). Ohne laufende Aufzeichnung entsteht der Manager wie heute erst bei `scan`/`connect`.
- Ob iOS die App dafür wirklich neu startet, ist **unbelegt** (Bericht); ohne Neustart bleibt das heutige Verhalten (Sicherung alle 30 Werte), es wird nichts schlechter.

#### 3.7.3 Status und Wiederholen (K3a, K3c, K3d, K3e)
- `connected` erst nach `didUpdateNotificationStateFor` mit `isNotifying == true`; vorher `connecting`. Fehler bei `didDiscoverServices`, `didDiscoverCharacteristicsFor` oder `didUpdateNotificationStateFor` → Status `noData` und nach 3 s neu verbinden (wie `didFailToConnect`, höchstens 3 Versuche, dann `noData` stehen lassen).
- `onPoweredOn` bei `poweredOff`/`unauthorized`/`unsupported` leeren (das Wiederverbinden übernimmt `connectWanted` nach `poweredOn`, die Suche ist über das Token abgesichert). `resetting` meldet `connecting` statt „Bluetooth ist aus“.
- Nach `notFound` kein Dauersuchen (CLAUDE.md: „keine Dauersuche“): Die Einheit zeigt „Gurt nicht gefunden · Erneut suchen“ (startet `connect` neu = eine weitere 30-s-Suche), und beim Zurückkehren der App in den Vordergrund mit laufender Aufzeichnung und `notFound` startet der Recorder einmal von selbst eine 30-s-Suche (G).
- Neue Brücken-Methode `openSettings()` (gemeinsames kleines Plugin `System`, auch für C1) für „Bluetooth nicht erlaubt · Einstellungen öffnen“.
- Einheit (`routes/einheit/+page.svelte`): Die Pulsanzeige in der Kopfleiste nutzt `hr.state` (heute gesetzt, aber nicht gezeigt). Antippen öffnet ein kleines Sheet „Pulsgurt“ mit Status und Aktion: `searching` „Gurt wird gesucht …“, `connecting` „Verbinde …“, `notFound` „Nicht gefunden – Gurt anlegen (Hautkontakt), dann erneut suchen“, `off` „Bluetooth ist aus“, `unauthorized` „Bluetooth nicht erlaubt · Einstellungen öffnen“, `noData` „Verbunden, aber keine Werte – Gurt befeuchten und anlegen, er sendet erst mit Hautkontakt“ (Wortlaut wie Musterbuch `p-einstellungen`), `connected` mit Live-Wert. `startRecording(...).catch(() => {})` wird durch eine Fehlermeldung im selben Sheet ersetzt. Musterbuch `studio` „Einheit-Kopfleiste“: „Kein Puls, Gurt nicht verbunden“.
- Ruhepuls-Messung in den Einstellungen zeigt denselben Status statt 2 min „–“ (K3f).

#### 3.7.4 Kleinere Punkte (K3f)
- `hr.connect()` wartet auf das Promise und meldet Fehler (`hr.js:53`).
- Kontowechsel ohne Abmelden (`claimDevice` meldet `switched`, `+layout.svelte:38`): Layout ruft vor `releaseDevice()` und dem Neuladen zusätzlich `hr.stopRecording()` (verwirft die Werte des alten Kontos) – wie das Abmelden es schon tut.
- README, Abschnitt iPhone-App (K3i): Apple Developer Program als Voraussetzung für TestFlight, „Request Access“ für die App-Store-Connect-API, Weg „Xcode Personal Team“ (nur mit Mac, 7 Tage), „Admin empfohlen“ statt „nötig“ – Inhalte aus Prüfbericht Pulsgurt Abschnitt 2 und 4 mit dessen Quellen. `ios.yml` schreibt `xcodebuild -version` ins Protokoll (K3j).

#### 3.7.5 Test für reine Swift-Logik (K3h)
- `parse` und die reinen Helfer aus C2 (`LiveFormat`) liegen in eigenen Dateien ohne UIKit/Capacitor (`HeartRateParse.swift`, `Shared/LiveFormat.swift`).
- `web/ios/checks/main.swift` prüft mit `precondition`: 8-Bit- und 16-Bit-Wert, Hautkontakt unterstützt/nicht erkannt, Werte 24/25/240/241, zu kurze Daten; Zonentexte gleich `ZONE_LABEL` (zusätzlich vergleicht ein Node-Unit-Test die Strings in Swift und JS), Drossel-Entscheidungen, Kontrast-Rückfall.
- Neuer Schritt in `ios.yml` vor dem Simulator-Build: `swiftc ios/App/App/HeartRateParse.swift ios/App/Shared/LiveFormat.swift ios/checks/main.swift -o "$RUNNER_TEMP/checks" && "$RUNNER_TEMP/checks"`. Kein neues Xcode-Test-Target (hand-editiertes pbxproj klein halten).

### 3.8 Keytel (K4, verworfen)

- Was am Original geprüft ist: der Abstract (Europe PMC, PMID 15966347): „Regularly exercising individuals (n = 115; age 18-45 years, body mass 47-120 kg) … completed three steady-state exercise stages on either the treadmill (10 min) or the cycle ergometer (15 min) at 35%, 62% and 80% of VO2max“ und „it is possible to estimate physical activity energy expenditure from heart rate in a group of individuals with a great deal of accuracy, after adjusting for age, gender, body mass and fitness“. Die Gleichung selbst steht dort nicht.
- Nicht prüfbar: der Volltext (kein Open Access, Verlag 403), damit Koeffizienten, Klammerung und ob brutto oder netto; die Zweitquellen widersprechen sich (Bericht).
- Folge: Projektregel „nur am Original geprüfte Quellen“ (Kalorien) → **bleibt nicht eingebaut**. Die kcal bleiben MET-Schätzung (`energy.js`). CLAUDE.md behält den Satz „Nicht eingebaut, weil am Original nicht prüfbar … Keytel (Puls)“. Kein offener Punkt: Ein späterer Einbau wäre ein neues Paket mit neuer Quelle, nicht Rest dieses Pakets.

---

## 4 Datenschutz

**Standort (C1)**
- Aktueller Standort: nur im Speicher der Prüffunktion, danach verworfen; nie in `localStorage`, nie in `console`, nie in Fehlertexten (Fehlermeldungen nennen nur die Genauigkeit).
- Studio-Ort: nur `tl-studio` auf diesem Gerät, gerundet auf 4 Nachkommastellen; nie `userField`, nie Server, nie Outbox, nie Push-Text, nie lokale Mitteilung, nie CSV, nie Apple Health, nie Datenexport (Freunde F2 exportiert Serverdaten; F3 `storageInfo.js` listet `tl-studio` und `tl-studio-later` als „nur auf diesem Gerät“). Kontowechsel und Abmelden löschen ihn.
- Keine externen Anfragen mit Ortsdaten (kein Kartendienst, keine Adresse, kein Reverse-Geocoding; die Zeile zeigt nur „gemerkt am …“).
- Das native Plugin speichert nichts; keine Hintergrundortung, kein „Immer“.
- Tests: `studio.test.js` (Modul importiert weder `pb.js` noch `userField.js`; `placeState` liefert nur `inside|away|unknown`); `account.test.js` (`tl-studio` wird beim Kontowechsel gelöscht, steht nicht in `DEVICE_KEYS`); E2E `studio-erkennung.spec.js` fängt jede Anfrage an die Mock-API ab und prüft, dass weder URL noch Body die Test-Koordinaten (bzw. `lat`/`lon`) enthalten; Node-Test `iosProject.test.js` prüft, dass `Info.plist` keinen Always-Schlüssel und keinen Hintergrundmodus `location` hat.

**Live-Aktivität (C2)**
- Lokal: kein `pushType`, kein Token, kein Server.
- Sichtbar für Umstehende auf Sperrbildschirm und Dynamic Island, laut Apple ggf. auch „on a paired Apple Watch, or in CarPlay“ und in der Menüleiste → deshalb abschaltbar, Puls getrennt abschaltbar (wirkt sofort, 3.2.1). Alle diese Orte sind eigene Geräte bzw. Flächen der Person; nichts verlässt ihre Geräte.
- Inhalt nur aus der Whitelist von `liveState`: Routinenname, Übungsname, Satz-/Schrittzähler, Zeiten, Puls und Zonentext. Nie Trainingsprofil, Einschränkungen, „Meiden“/„Klären“-Markierungen, Schulterwert, Notizen, Körperdaten, Tipps. Die Zonengrenzen (aus Profil abgeleitet) gehen nur als Zahlen ins Plugin, nicht in die Aktivität. Test: `liveActivity.test.js` (Schlüssel-Whitelist, kein Import von `coach.js`, `tips.js`, `body.js`, `profile.js`; Größe < 4 KB mit Maximalwerten).

**Client-IP (K2)**
- Die IP bleibt wie bisher nur im Limiter-Speicher (Neustart setzt zurück) und im PocketBase-Protokoll (5 Tage, Standard). Neu ist, dass es die echte IP ist; die Datenschutzseite (Freunde F3) nennt das. Antworten und Logs von `hrimport` bleiben bei Anzahlen.

**Pulsgurt (K3)**: unverändert lokal; die Wiederherstellung schreibt nur die bestehende Datei `hr-recording.json`. Kontowechsel verwirft die Aufzeichnung des alten Kontos.

---

## 5 Alte Clients

- **Keine Schemaänderung** an Collections; die einzige Migration (K2) ändert Server-Einstellungen, die kein Client liest.
- `tl-live.studioAsked` ist additiv; ältere Stände ignorieren das Feld, neuere behandeln fehlend als `false`.
- Laufende Einheit eines älteren App-Stands: Die Live-Aktivität startet beim ersten Öffnen der Einheit mit dem neuen Stand; `liveState` braucht nur Felder, die es seit dem Plan-Umbau gibt (`plan`, `step`, `rest`, `clock`, `timers`), und fällt bei fehlendem `plan` auf `ensurePlan` zurück wie die Seite. Felder aus #29 (`plan.rv`, `plan.budget.skip`) liest sie nicht.
- Alte iPhone-App (bis zum TestFlight-Update): kein `Place`, kein `LiveActivity` → `isNative()` und Plugin-Prüfung liefern `unsupported`, die Einstellungszeilen erscheinen nicht. Die neue Web-App in einer alten nativen Hülle gibt es nicht (Build ist gebündelt).
- `hr-recording.json` behält ihr Format (`recording`, `t`, `bpm`), damit eine laufende Aufzeichnung über das Update hinweg weiterläuft.
- Drop-Vorbelegung und Hinweis-Layout sind reine Anzeige; gespeicherte `drops` und `set_logs` bleiben gleich.
- Der Studio-Ort aus PR #21 wurde nie ausgerollt; es gibt nichts zu übernehmen.

---

## 6 Entscheidungen

1. **Vordergrund statt Region-Monitoring** – entschieden (Empfehlung). Grund: Apple empfiehlt „When in Use“ wegen Datenschutz und Akku; ohne „Immer“ kein Wecken der App; Musterbuch und Designkonzept 12.2 legen „nur bei geöffneter App“ fest; der Nutzen einer Mitteilung beim Ankommen ist klein.
2. **Kein automatisches Beenden beim Verlassen** – entschieden (Empfehlung). Grund: „nichts automatisch“; Fehlauslösung würde Daten verfälschen; stattdessen einmalige Frage (S4).
3. **PR #21 schließen, Branch löschen, PR-Titel und -Beschreibung neutralisieren** – entschieden (Empfehlung). Grund: veraltet, nicht mergebar, anderer Ansatz; Studioname im öffentlichen Repo. Der ausrollende Agent macht das per `gh api` (PATCH Titel/Body ohne Ortsnamen, `state: closed`, Branch löschen); Commits bleiben über die PR-Referenz bei GitHub erhalten (nicht löschbar ohne Support, hingenommen).
4. **Eigenes Plugin `Place` statt `@capacitor/geolocation` oder WebView-Geolocation** – entschieden (Empfehlung). Grund: keine neue Abhängigkeit (Projektregel „keine neuen Abhängigkeiten ohne Not“, exakt pinnen), ein Rechte-Dialog statt zweier (WebKit-Ortsdialog in WKWebView zusätzlich zum iOS-Dialog – **unbelegt**), volle Kontrolle über Einmal-Abfrage und Genauigkeit.
5. **Studio-Ort als Kontodaten nur lokal, gerundet** – entschieden (Empfehlung). Grund: personenbezogen, gehört nicht dem Gerät; nicht am Server, weil kein zweites Gerät ihn braucht, das ihn nicht selbst merken könnte.
6. **Web-App nur bei bereits erteilter Freigabe automatisch** – entschieden (Empfehlung). Grund: kein Rechte-Dialog beim Laden (UX); Verhalten der Safari-PWA bei Ortsfreigaben ist **unbelegt** → ohne gemeldetes `granted` bleibt die Web-Erkennung still (Entscheidung 23).
7. **Mit Plan heute keine zweite Karte**, sondern Zeile „Studio erkannt“ in der Heute-Karte (die nach E3 schon oben steht), ohne „Nicht jetzt“; ohne Plan „Im Studio?“ an ihrer Stelle – entschieden (Empfehlung). Grund: Einfach-Leitlinien 1 (eine Hauptaktion) und 3 (höchstens 3 Karten); das Musterbuch-Beispiel „Im Studio? Heute geplant: …“ würde mit Plan eine zweite Start-Karte bedeuten.
8. **Live-Aktivität standardmäßig an, Puls standardmäßig an, beides abschaltbar** – entschieden (Empfehlung). Grund: Nutzen im Studio (Pause auf dem Sperrbildschirm), Musterbuch zeigt Puls in der Live-Aktivität, Inhalt ohne Profil-/Gesundheitsangaben außer dem eigenen Live-Puls auf den eigenen Geräten. Für die Teilkarte (P56) gilt anders „nie Puls, auch nicht per Schalter“, weil sie das Gerät verlässt.
9. **Keine interaktiven Knöpfe, kein Push, kein Deep-Link** in der Live-Aktivität – entschieden (Empfehlung), Gründe in 2 (L5–L7).
10. **Akzent zur Laufzeit aus `--primary`**, Weiß bei < 3 : 1 – entschieden (Empfehlung; Abweichung vom Musterbuch „Hex aus den Token-Tabellen“). Grund: eigene Farben (R5) ohne Tabelle in Swift; Kontrast gesichert.
11. **Extension ab iOS 16.2, App bleibt 15.0** – entschieden (Empfehlung). Grund: `ActivityContent`/`staleDate`; ältere iPhones verlieren nichts.
12. **Drop relativ zum Arbeitsgewicht im Schritt der Übung, Scheiben über `snapDown`** – entschieden (Empfehlung). Grund: gleiche Logik wie Rückstufung bzw. Aufwärmsätze; Steckgewichte bleiben erreichbar.
13. **Steigerungshinweis nach Musterbuch-Anatomie (Icon links; rechts Titel, Begründung, „Übernehmen“ untereinander)** statt kürzerer Texte – entschieden (Empfehlung). Grund: Wortlaut ist in Tests und CLAUDE.md verankert; der Titel bekommt die volle Breite und passt in allen Varianten bis 360 px; keine eigene Abweichung vom Musterbuch.
14. **`trustedProxy` per Migration, nur wenn leer, rechter Eintrag, IPv6 je /64** – entschieden (Empfehlung). Grund: reproduzierbar und getestet statt Klick im Dashboard; kein Überschreiben eines Live-Werts; Caddy ergänzt hinten.
15. **`logIP` bleibt an** – entschieden (Empfehlung). Grund: Missbrauch nachvollziehen (Freunde-Bedrohungsmodell), 5 Tage, auf der Datenschutzseite genannt.
16. **Kein automatisches Wiederholen der Gurtsuche außer einmal bei Rückkehr in den Vordergrund** – entschieden (Empfehlung). Grund: CLAUDE.md-Akkuregel „keine Dauersuche“.
17. **Swift-Logik per `swiftc`-Prüfprogramm statt XCTest-Target** – entschieden (Empfehlung). Grund: kein weiteres hand-editiertes Target; läuft im vorhandenen macOS-Runner.
18. **Keytel verworfen** – entschieden (Empfehlung), Grund in 3.8.
19. **Studio-Erkennung auch in der Web-App** (Abweichung vom Musterbuch „Ortsfreigabe nur in der iPhone-App“) – entschieden (Empfehlung). Grund: Die iPhone-App ist ohne Developer Program nicht installierbar, die Web-App ist der genutzte Weg; das Risiko (Rechte-Dialog beim Laden) ist ausgeschlossen, weil automatisch nur bei gemeldetem `granted` geprüft wird. Das Musterbuch wird in C1 angepasst („Ortsfreigabe in App und Web-App, nie beim Laden“).
20. **`PermissionCard` baut C1 und setzt sie an allen vier Musterbuch-Orten ein** (Studio-Erkennung, Pulsgurt koppeln, Apple Health verbinden, Mitteilungen aktivieren) – entschieden (Empfehlung). Grund: Musterbuch nennt sie „neu“ mit genau diesen Orten und Texten, kein anderes Paket hat sie im Umfang; so bleibt nichts halb übernommen.
21. **`trustedProxy` nur in K2**, Freunde F1 streicht seinen Teil – entschieden (Empfehlung), Grund in 3.6 (`down`-Kollision).
22. **„Studio erkannt“ nicht bei „Heute erledigt“ und nicht neben „Plan einrichten“** – entschieden (Empfehlung). Grund: dort gibt es schon eine passende Hauptaktion bzw. hat die Einrichtung Vorrang (G).
23. **Web ohne `granted` ohne manuellen Ersatz** – entschieden (Empfehlung). Grund: ein Knopf „Jetzt prüfen“ in den Einstellungen hätte keinen Nutzen; die Zeile sagt ehrlich „nicht automatisch möglich“.
24. **Xcode-Version nicht fest wählen, nur protokollieren** (K3j) und **README um die TestFlight-Voraussetzungen ergänzen** (K3i) – entschieden (Empfehlung), Gründe in 2.

---

## 7 PR-Schnitte, Tests, Risiken, Abhängigkeiten

### 7.1 Schnitte

| PR | Inhalt | Tests (im gleichen Commit) | Risiken |
|---|---|---|---|
| **P17-K1 Kleinkram Oberfläche** | `dropLoad` + `DropSheet` mit Schritt der Übung; Steigerungshinweis als Raster mit `nowrap`-Wert; Icons an 10 Trainingsprofil-Karten; CLAUDE.md (Drop-Satz-Absatz) | Unit `data.test.js` (`dropLoad`: Schritte 2,5/5/7/1,25, Scheiben, Gegengewicht, 0 kg, Leergewicht); E2E `studio.spec.js` (Drop-Vorbelegung bei eigenem Schritt 7 kg = 42; Stepper springt um 7), der Test „Kleinster Gewichtsschritt …“ (`studio.spec.js:471`) erweitert: bei 390 und 360 px liegt der Titel jedes Hinweistyps auf einer Zeile (`Range.getClientRects` gleiche Oberkante) und „Übernehmen“ ≥ 44 px; `coach.spec.js` (jede Karten-`h2` hat ein Icon); `whitespace.test.js`, `ui.spec.js` unverändert grün | gering; Konflikt mit R2/E8 in denselben Dateien → K1 vor R2 mergen, R2 übernimmt Raster und Icons |
| **P17-K2 Client-IP** | Migration `<ts>_trusted_proxy.js` (einziger Ort der Einstellung), `limitKey` (IPv6 /64) in `hrimport.go`, Smoke-Test-Zeile in `image.yml`, CLAUDE.md (Datenmodell/Deployment: `trustedProxy`; Regel „`trustedProxy` nur in dieser Migration“), README (Caddy-Hinweis) | Go `trustedproxy_test.go`, `hrimport_test.go` (getrennte Limits, gefälschter linker Eintrag, /64); Smoke `realIP`; alle bestehenden Go-Tests | ein im Dashboard schon gesetzter abweichender Wert bleibt (gewollt); falls Caddy künftig hinter einem CDN steht, müsste `trusted_proxies` in Caddy gesetzt werden (Hinweis in README) |
| **P17-K3 Pulsgurt** | `HeartRateRecorder` (Singleton, Restore-ID, `willRestoreState`, Start in `AppDelegate` bei laufender Aufzeichnung), Status `connected` erst mit Benachrichtigungen, `noData`, `onPoweredOn` leeren, `resetting`; Plugin `System.openSettings`; Einheit: Status-Sheet, Fehler sichtbar, „Erneut suchen“; Ruhepuls-Status; Kontowechsel stoppt Aufzeichnung; `hr.connect` wartet; `HeartRateParse.swift` + `ios/checks/main.swift` + Schritt in `ios.yml` (dazu `xcodebuild -version`); pbxproj-Einträge (`HeartRateRecorder`, `HeartRateParse`, `SystemPlugin`), Registrierung in `MainViewController`; README (TestFlight-Voraussetzungen, K3i); CLAUDE.md (Puls-Absatz, Struktur) | `swiftc`-Prüfprogramm (CI macOS); Unit `hr.test.js` (Statuszuordnung, `connect` wirft), `account.test.js`; E2E `hr.spec.js` mit `__tlHeartRate`-Mock: jeder Status zeigt Text und Aktion, `startRecording`-Fehler sichtbar, „Erneut suchen“ ruft `connect`; Simulator-Build | Restaurierung nur am Gerät prüfbar (8); Umbau zum Singleton kann Verhalten ändern → Methoden/Ereignisse 1:1, E2E gegen Mock unverändert grün |
| **P17-C1 Studio-Erkennung** | `lib/studio.js` (rein: `distanceM`, `placeState`, `shouldPrompt`; Speicher), `lib/place.js` (Plattform-Adapter, Test-Hook `__tlPlace`), `PlacePlugin.swift` + Info.plist-Texte + pbxproj, `PermissionCard.svelte` (C1 ist Besitzer; auch vor Gurt-Suche, Health und Mitteilungen), Einstellungen „Im Studio“, Startseite (Zeile „Studio erkannt“ in der Heute-Karte / „Im Studio?“), Einheit (S4), `DEVICE_KEYS` unverändert, `tl-live.studioAsked`; Musterbuch `plattform` (Web-App, Kartentext, Entscheidungen 7 und 19); PR #21 schließen; CLAUDE.md (Struktur, Fachliches „Studio-Erkennung“, Datenschutz-Regel), README | Unit `studio.test.js` (Haversine gegen bekannte Abstände, Grenzen 150/200/450 m, `shouldPrompt` mit laufender Einheit, „Nicht jetzt“ heute, Einheit vor < 2 h aus Cache und Outbox; Rundung 4 Stellen; keine Imports von `pb`/`userField`), `account.test.js`; Node `iosProject.test.js` (Info.plist ohne Always/`location`, mit WhenInUse-Text; Plugin im pbxproj und in `MainViewController`); E2E `studio-erkennung.spec.js` (Zeitzone Europe/Vienna): Einschalten → Erklärkarte → Freigabe (Mock) → Ort merken (zu ungenau, dann ok), Vergessen + Rückgängig, Startseite mit Plan (Zeile „Studio erkannt“ in der Heute-Karte, keine zweite Karte), ohne Plan („Im Studio?“, „Routine wählen“ springt, „Nicht jetzt“ bis morgen), „Heute erledigt“ und „Plan einrichten“ ohne Hinweis, außerhalb nichts, laufende Einheit nichts, Web mit `prompt`/ohne Permissions-API ruft `getCurrentPosition` nie auf, Einheit nach 20 min `away` fragt einmal, „Training beenden“ öffnet die Sicherheitsfrage, kein Ortswert in Anfragen; `hr.spec.js`, `health.spec.js`, `push.spec.js`: Erklärkarte vor dem jeweiligen Systemdialog, „Später“ fragt im selben Ablauf nicht erneut; `ui.spec.js` (360/390, Touch-Ziele) | Verhalten im Gebäude **unbelegt** (8); Safari-PWA-Freigaben **unbelegt** (meldet Safari kein `granted`, bleibt die Web-Erkennung still – kein Fehlverhalten); Wettlauf Startseite lädt Plan vs. Ortsantwort → Hinweis erst nach beidem |
| **P17-C2 Live-Aktivität** | `Shared/WorkoutActivityAttributes.swift`, `Shared/LiveFormat.swift`, Extension `WorkoutWidget` (Bundle, Views, Info.plist), pbxproj-Target + Embed-Phase + Abhängigkeit, `NSSupportsLiveActivities`, `LiveActivityPlugin.swift`, `WorkoutLiveActivityController.swift` (Drossel, Puls aus `HeartRateRecorder`), `lib/liveActivity.js` (`liveState`, `cssToHex`, Start/Update/Ende, Test-Hook), Einheit-Seite (`$effect` sendet bei Änderung – das Senden ist ein Plugin-Aufruf, kein Schreiben in `$state`; Ende bei beenden/speichern/verwerfen), Layout (Aufräumen beim Start), Einstellungen (2 Schalter, Status), `DEVICE_KEYS` + `tl-live-activity`, `tl-live-activity-hr`; CLAUDE.md (Stack iPhone-App, Struktur, Fachliches), README (Bundle-ID der Extension) | Unit `liveActivity.test.js` (Zustand je Modus: Pause, Timer läuft/gehalten, Einheit pausiert, Supersatz-Schritt, Cardio; Kürzung; Größe < 4 KB; Whitelist; keine verbotenen Imports; Zonentexte = Swift-Strings), `account.test.js` (`DEVICE_KEYS`); `swiftc`-Prüfprogramm (`LiveFormat`); `iosProject.test.js` (Extension-Target, `Shared/*.swift` in beiden Sources-Phasen, Embed-Phase mit `.appex`, `NSSupportsLiveActivities`, Deployment 16.2, gleiche `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` wie die App, `-weak_framework ActivityKit`); `swiftc`-Prüfung der Textfarben (hell auf dunkel); E2E `live-activity.spec.js` mit `__tlLiveActivity`-Mock: Start beim Öffnen, kein zweiter Start nach Neuladen, Update bei Satz/Pause/±15 s/Timer (nicht im Sekundentakt: höchstens n Aufrufe in 10 s), Ende bei „Training beenden“, Speichern, Verwerfen, Schalter aus → kein Aufruf; Simulator-Build in `ios.yml` | hand-editiertes pbxproj (CI-Build ist die Prüfung); automatische Signatur der Extension beim Archiv **unbelegt** (8.2); Aktualisierungs-Drossel durch iOS **unbelegt** → sparsame Updates; Darstellung nur am Gerät beurteilbar |

**Reihenfolge:** K1, K2, K3 sofort und untereinander unabhängig (K1 vor R2 und vor E8, damit R2 Raster und Icons und E8 `dropLoad` übernehmen; K2 vor Freunde F1) → C1 (nach K3 wegen `System.openSettings`, nach Einfach E2 (Ort „Im Studio“) und E3 (Heute-Karte oben, Zustände „erledigt“/„Plan einrichten“) sowie R2 (`SettingRow`, `Message`)) → C2 (nach K3 wegen `HeartRateRecorder`, nach C1 wegen derselben Dateien `project.pbxproj`, `Info.plist`, `MainViewController.swift` und Einstellungsseite; R1/R5 sind keine Voraussetzung, `--primary` gibt es heute schon).

### 7.2 Gemeinsame Prüfungen je PR
`go vet` + `go test ./...` (nur K2; die anderen ändern kein Go), `npm run test:unit`, `npm run build`, `npm run test:e2e`, `ios.yml` (K3, C1, C2: `swiftc`-Prüfung + Simulator-Build), Design-Review 390/360 px hell/dunkel mit Screenshots, Touch ≥ 44 px, Kontrast; Code-Review adversarial; Eintrag unter `docs/protokoll/<datum>-<thema>.md` (wie `2026-12-04-plan-aktualisieren-u1.md`); CLAUDE.md am Code abgleichen.

### 7.3 Abhängigkeiten zu anderen Paketen
- **Redesign:** R1 (Tokens `--icon`, `--info-*` für Hinweise), R2 (`SettingRow`, `Message`, `SectionTitle` übernimmt die Trainingsprofil-Icons aus K1 und das Hinweis-Raster), R3 (eigenes Swift-Plugin `Appearance`: gleiche Dateien `project.pbxproj`/`MainViewController.swift` wie K3/C1/C2 – nacheinander mergen, nicht parallel), R5 (eigene Farben → Akzent der Live-Aktivität über `--primary`, ohne Zusatzarbeit), R7 (Querschnitt; `PermissionCard` gehört nicht dazu, die baut C1).
- **Einfach & Onboarding:** E2 (Einstellungen mit Unterseite „Im Studio“ – Ort der neuen Zeilen; Trainingsprofil in drei Stufen übernimmt die Icons), E3 (Heute-Karte zuerst, „Heute erledigt“, „Plan einrichten“ – C1 baut darauf auf), E8 (Drop-Satz im Satz-Sheet ruft `dropLoad`; Einheit-Layout für Status-Sheet und S4-Meldung).
- **#29 Plan aktualisieren:** fachlich keine Berührung (kein `plan_trace`-Feld betroffen; `studioAsked` ist kein Plan-Feld). Technisch ändern #29 (U1 und Folgecommits) und K1/K3/C1/C2 dieselben Dateien `routes/einheit/+page.svelte` und `lib/live.svelte.js` → P17-Schnitte auf den jeweils gemergten #29-Stand aufsetzen.
- **Freunde:** F1 setzt `trustedProxy` voraus (Login-Limit) → im Freunde-Konzept wird der `trustedProxy`-Teil von `users_auth_hardening` „erledigt durch P17-K2“ (3.6; sonst leert F1-`down` den K2-Wert); F3 `storageInfo.js` listet `tl-studio`, `tl-studio-later` (Kontodaten, nur Gerät), `tl-live-activity`, `tl-live-activity-hr` (Gerätedaten) – kommt C1/C2 vor F3, nimmt F3 sie auf, sonst ergänzen C1/C2 die Liste; F4 Konto löschen leert auch `tl-studio` (über `clearAccountData`, ohne Zusatzcode).
- **Paket 4/Puls-Import:** keine; der importierte Puls hat keinen Live-Wert und erscheint nicht in der Live-Aktivität.

---

## 8 Nutzerhandlungen (nur zwingende)

Die App funktioniert ohne jede dieser Handlungen: Studio-Erkennung ist standardmäßig aus und läuft in der Web-App ohne native Hülle, die Live-Aktivität und das Plugin `Place` sind in der Web-App und in iOS-Ständen ohne Unterstützung No-ops, das Pulsgurt-Verhalten fällt ohne Wiederherstellung auf den heutigen Stand zurück, K1 und K2 sind vollständig per CI geprüft. Ohne 8.1 Schritt 0 bleiben C2, K3 und der App-Pfad von C1 gebaut und per Simulator-Build geprüft, aber nicht auf dem iPhone; scheitert später nur der TestFlight-Upload, bleibt das zuletzt installierte TestFlight-Build unverändert nutzbar (die Web-App wird getrennt über `image.yml` ausgerollt).

### 8.1 Gerätetest am iPhone
0. **Voraussetzung TestFlight** (heute nicht erfüllt, Prüfbericht Pulsgurt Abschnitt 1 und 4; danach steht es auch in der README, K3i): dem Apple Developer Program beitreten (kostenpflichtig); in App Store Connect unter Users and Access → Integrations „Request Access“ für die API stellen und die Freigabe abwarten; Bundle-ID `<bundle-id>` registrieren und die App anlegen; einen Team-API-Schlüssel anlegen (.p8 sofort sichern, nur einmal ladbar); die GitHub-Secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID` setzen; Workflow `iPhone-App` starten. Scheitert der Upload an HealthKit: HealthKit an der App ID von Hand anhaken (README).
1. TestFlight-Build installieren.
2. **Studio-Erkennung:** Einstellungen → Im Studio → „Studio-Erkennung“ einschalten → „Weiter“ → „Beim Verwenden der App erlauben“. Im Studio „Ich bin im Studio – Ort merken“ tippen und die angezeigte Genauigkeit notieren. Die App schließen, vor dem Studio (Parkplatz) und im Studio neu öffnen: an einem Trainingstag „Studio erkannt“ in der Heute-Karte, an einem Tag ohne Plan die Karte „Im Studio?“; zu Hause darf nichts erscheinen. Dasselbe einmal in der installierten Web-App (zeigt, ob Safari die Freigabe als `granted` meldet; sonst steht dort „nicht automatisch möglich“ – kein Fehler). Während einer Einheit (≥ 20 min) die App außerhalb (mehr als etwa 500 m entfernt) öffnen: einmal „Nicht mehr im Studio?“.
3. **Live-Aktivität:** Einheit starten, Satz erfassen, Bildschirm sperren: Pause läuft auf dem Sperrbildschirm herunter, danach „Pause vorbei“; auf einem iPhone mit Dynamic Island kompakt und (lange drücken) erweitert ansehen; mit Gurt erscheint der Puls und ändert sich höchstens etwa alle 10 s; Speichern lässt die Aktivität verschwinden.
4. **Pulsgurt:** Gurt koppeln, Einheit starten, Gurt abnehmen → Status „Verbunden, aber keine Werte“ bzw. „Nicht gefunden“, „Erneut suchen“; Bluetooth aus/an; App bei laufender Einheit per App-Umschalter beenden und nach 2 min öffnen: Die Pulsreihe soll ohne Lücke weiterlaufen (Wiederherstellung).
5. Ergebnis kurz melden (Kommentar im jeweiligen PR genügt). Abweichungen werden als Fehler behoben; die Grenzwerte (150/200/450 m) werden nur nach einem solchen Test angepasst.

### 8.2 Nur falls der TestFlight-Upload an der Extension scheitert
Fehlermeldung mit „No profiles for '<bundle-id>.WorkoutWidget'“ o. Ä.: Im Apple-Developer-Portal unter „Identifiers“ die Bundle-ID `<bundle-id>.WorkoutWidget` (Typ App ID, ohne zusätzliche Capabilities) registrieren und den Workflow `iPhone-App` erneut starten. Ob die automatische Signatur mit API-Schlüssel das selbst erledigt, ist **unbelegt**; deshalb nur bei Bedarf.

### 8.3 Keine weiteren Handlungen
PR #21 schließt der ausrollende Agent (`gh api`). `trustedProxy` setzt die Migration; die Caddy-Konfiguration bleibt unverändert. Nach dem Deploy von K2 prüft der ausrollende Agent mit Superuser-Token `GET /api/health` (`data.realIP` ist nicht die Caddy-IP); war `trustedProxy` live schon anders gesetzt, bleibt der Wert und wird im PR vermerkt. Keytel ist entschieden (nicht eingebaut).

---

## Anhang: Belege (abgerufen 4. 12. 2026)

| Aussage | Quelle (lokale Kopie, nicht im Repo) |
|---|---|
| „When in Use … preferred choice …“, „Always … only when necessary“, kein Wecken bei When in Use | Apple, *Requesting authorization to use location services* (lokale Kopie, nicht im Repo) |
| `requestLocation()` einmalig, stoppt danach | Apple, `CLLocationManager.requestLocation()` (`…requestlocation__.json`) |
| Region-Ereignisse „within 3 to 5 minutes on average“, Netz nötig | Apple, `startMonitoring(for:)` (`…startmonitoring_for:_.json`) |
| Vorübergehende volle Genauigkeit, scheitert im Hintergrund | Apple, `requestTemporaryFullAccuracyAuthorization(withPurposeKey:completion:)` (`…requesttemporaryfullaccuracyauthorization….json`) |
| 8 h Laufzeit, 4 KB, Start im Vordergrund, Update im Hintergrund, `staleDate`, alle Darstellungen nötig, Apple Watch/CarPlay | Apple, *Displaying live data with Live Activities* (`…activitykit_displaying-live-data-with-live-activities.json`) |
| `NSSupportsLiveActivities` | Apple, Info.plist-Schlüssel (`…nssupportsliveactivities.json`) |
| Timer-Text im Widget braucht feste Breite | Apple, `Text.init(timerInterval:pauseTime:countsDown:showsHours:)` (`…swiftui_text_init_timerinterval….json`) |
| Caddy ergänzt `X-Forwarded-For`, ignoriert eingehende Werte | Caddy-Doku `reverse_proxy`, Abschnitt *Defaults* (lokale Kopie, nicht im Repo, Zeilen 509–517) |
| PocketBase „User IP proxy headers“ hinter Reverse-Proxy | PocketBase-Doku *Going to production* (Quelltext der Website `pocketbase/site`, lokale Kopie, nicht im Repo, Zeilen 142–144) |
| Rechte-Abfrage erst bei Nutzung, „only when necessary on other platforms“ | Apple, *Requesting authorization to use location services* (wie oben) |
| Sperrbildschirm „up to four additional hours“ nach 8 h | Apple, *Displaying live data with Live Activities* (wie oben) |
| Repo öffentlich, PR #21 offen, nicht mergebar, 18 Dateien inkl. `gym.js` | GitHub-API `repos/…` und `pulls/21`, `pulls/21/files` (4. 12. 2026) |
| `RealIP()`-Logik, `LogIP`/`MaxDays` Standard | PocketBase 0.40.6 `core/event_request.go:40-75`, `core/settings_model.go:157-160, 572-582`, `apis/health.go:32` |
| Keytel-Abstract | Europe PMC, PMID 15966347 |
| Pulsgurt-Fehlerliste | Prüfbericht Pulsgurt, Abschnitt 1 |
| PR #21 Inhalt und Zustand | GitHub-API `pulls/21` (offen, `mergeable: false`, 18 Dateien) |
