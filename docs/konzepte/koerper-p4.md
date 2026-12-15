# Paket 4 „Körper & Ausdauer“ (#26) – Umsetzungskonzept

Stand 4. 12. 2026, adversarial geprüft und korrigiert am selben Tag (Vorfassung nicht im Repo). Grundlage: Code auf `main` (Stand #40) plus Arbeitsstand #29 im Arbeitsbaum, Designkonzept (`docs/konzepte/design.md` Kapitel 9, 11.6, 12.2, 16), Musterbuch-Abschnitte `p-paket4`, `charts` (Zwischenziele), `p-koerper`, `p-auswertung`, `plattform`, `p-extras`, Trainer-Bericht und `web/src/lib/sources.js`, die laufenden Konzepte #29 Plan aktualisieren, Redesign R1–R7 (R8 ist der Slot „Neue Pakete“), Einfach & Onboarding, Freunde-Paket (`freunde.md` mit `freunde-e2e.md`), Paket 3 (`auswertung-p3.md`) und Backlog-Plan (nicht im Repo).

Lesehilfe: **(G)** = Gestaltungsentscheidung ohne äußeren Beleg, **(F)** = Faustregel. Zitate in „…“ sind am Original geprüft (Fundstelle jeweils dabei). Jede offene Frage ist entschieden und in Kapitel 6 als „entschieden (Empfehlung)“ geführt.

---

## 1. Kurzfazit

- **Reihenfolge (entschieden, 6.20):** nach Backlog-Plan (nicht im Repo), also nach #29, R1–R7, Einfach & Onboarding, Übungsmedien, **Freunde** (mit Ende-zu-Ende-Verschlüsselung Stufe 1) und **Paket 3**. Die Vorfassung ordnete P4 vor Freunde ein; das widersprach dem Backlog und hätte Fortschrittsfotos und Körpermaße zuerst unverschlüsselt an den Server gebracht.
- **Gebaut wird:**
  - Aktivitäten außerhalb des Studios: eigene Collection, offline über eine eigene Warteschlange, kcal über das Compendium 2024. Die Minuten zählen zum neutralen WHO-Hinweis ab mittlerer Intensität.
  - Eigene Messwerte und ausblendbare Standardwerte: neues Kontofeld `users.body_more`, weil ältere Clients unbekannte Schlüssel aus `body_log` löschen würden. Für Konten mit Verschlüsselung liegt es nur als `enc_body_more` am Server, wie `body_log`.
  - Zwischenziele zum Zielgewicht: Schritt 2 kg, erreicht über „Ø 7 Tage“.
  - Fortschrittsfotos am Server: PocketBase-Dateifelder, geschützt, nur Besitzer. Der Client verkleinert, entfernt alle Metadaten und erzeugt das Vorschaubild selbst. Bei Konten mit Verschlüsselung lädt er nur verschlüsselte Dateien hoch. Offline aufgenommene Fotos warten in IndexedDB.
- **Schon erledigt:** Puls aus Apple Health über den Kurzbefehl (#40); Gewicht, Körperfett, fünf Umfänge, Zielgewicht mit Prognose, BMI und Taille/Größe (#35).
- **Verworfen:** Puls-Import aus Dateien (.fit/.gpx/.csv), HealthKit-Puls in der iPhone-App, Aktivitäten im Wochen-Soll oder als Zone 2, Aktivitäten nach Apple Health, Puls und Trainingslast je Aktivität, eigenes Diagramm-Segment „Außerhalb“, Upload-Fortschritt in Prozent, Fotos nur lokal, Offline-Cache von Server-Fotos, eigene Messwert-Einheit „/min“. Gründe stehen in Kapitel 2.
- **Speicherort der Fotos (entschieden):** am Server von Trainingslog im PocketBase-Speicher (`pb_data/storage`, liegt im persistenten Docker-Volume), Collection `body_photos` mit geschützten Dateifeldern. Kein S3, keine iCloud, kein Gerätespeicher als Hauptablage.
- **Sieben PRs** (7.1): P4-1 Aktivitäten erfassen → P4-2 Aktivitäten auswerten; P4-3 Eigene Messwerte → P4-4 Zwischenziele; P4-5 Fotos Server → P4-6 Fotos App → P4-7 Fotos verschlüsselt.
- **Nutzerhandlung:** nur ein Gerätetest der Foto-Aufnahme am iPhone (8.1), nicht blockierend. Die App funktioniert ohne ihn. Secrets braucht das Paket keine.

---

## 2. Bestandteile mit Status

| # | Bestandteil | Status | Begründung |
|---|---|---|---|
| A1 | Aktivität außerhalb des Studios erfassen (Art, Start, Dauer, Strecke, Intensität, Notiz), Liste, Bearbeiten, Löschen | **bauen** (P4-1) | Lücke: Bewegung außerhalb des Studios fehlt heute ganz. Im Musterbuch geplant (`p-paket4`). |
| A2 | Aktivität zählt zum WHO-Hinweis „150 min“ | **bauen** (P4-2) | Belegt über die Intensitätsdefinition der WHO [6], siehe 3.1.4. |
| A3 | Kalorien je Aktivität über `energy.js`/Compendium 2024 | **bauen** (P4-1) | MET-Werte je Art und Intensität am Original geprüft (3.1.4). |
| A4 | Aktivität zählt zum Wochen-Soll (Krafttage oder Zone 2) | **verworfen** | Das Soll kommt aus dem Wochenplan (`goalFromPlan`). Eine Radtour würde ein geplantes Zone-2-Soll erfüllen, ohne dass die geplanten Blöcke stattfanden. Die Intensität ist ohne Puls nicht als Zone 2 prüfbar. Das Musterbuch sagt dasselbe („zählt nie zum Wochen-Soll“). |
| A5 | Aktivität als Workout nach Apple Health schreiben | **verworfen** | Draußen zeichnet meist schon Uhr, iPhone oder Polar Flow ein Workout auf und schreibt es nach Health. Ein zweites Workout wäre eine Dublette, und Erkennen ist nicht möglich (wie beim Nachtragen). Spart den Umbau von `HealthPlugin.swift` (Aktivitätstyp, outdoor) und einen Gerätetest. |
| A6 | Puls je Aktivität (Gurt oder Kurzbefehl-Import) | **verworfen** | Die kcal kommen aus MET, nicht aus Puls. Die Pulsbereich-Anzeige gibt es nur für Einheiten. Die Zuordnung in `hrImport.js` (Batch auf `sessions`) müsste eine zweite Zielart lernen. Ein Import, der eine Aktivität überlappt, bleibt wie heute unter „Offene Puls-Importe“ und lässt sich verwerfen. |
| A7 | Anstrengung (Session-RPE) und Trainingslast je Aktivität | **verworfen** | Die Trainingslast kommt laut CLAUDE.md nur aus der erfassten Session-RPE. Die Intensitätsstufe in eine RPE umzurechnen, ist nicht belegt. Die Belastungskurve aus Paket 3 bleibt dadurch unverändert. |
| A8 | Eigenes Diagramm-Segment „Außerhalb“ in den Ausdauer-Säulen | **verworfen** | Einfach (3.5) reduziert die Legende auf 2 Farbflächen. Die zählenden Aktivitätsminuten gehören zum Wert „Weiteres Cardio“ (6.3), also in dieselbe Fläche. „davon außerhalb“ steht in Tooltip und Tabelle. |
| P1 | Puls aus Apple Health, Web-App über Kurzbefehl | **erledigt durch #40** (Commit `a49727a`) | Geprüft: `backend/hrimport/` (Routen, `parse.go`, Go-Tests), Migration `1796918900_hr_import.js`, `web/src/lib/hrImport.js`, `HealthHrButton.svelte`, `HrShortcutGuide.svelte`, `HrImportSettings.svelte`, `docs/kurzbefehl-puls.md`, Unit `hrImport.test.js`, E2E `hrimport.spec.js`. Der Gerätetest gehört zu #40, nicht zu diesem Paket (8.2). |
| P2 | Puls-Import aus Datei (.fit, .gpx, .csv) | **verworfen** | Kein Bedarf: Der einzige Gurt-Weg (Polar → Health) ist mit P1 abgedeckt. FIT ist ein Binärformat und bräuchte eine neue Abhängigkeit oder einen eigenen Parser, der sich ohne echte Dateien nicht testen lässt. Wer eine CSV hat, kann sie über den Kurzbefehl schicken: `parse.go` liest Zeilen `Zeit;Wert` schon. |
| P3 | Puls aus HealthKit in der iPhone-App | **verworfen** | In der App misst der Gurt selbst (natives Plugin). Freunde nutzen laut Paket „Einfach & Onboarding“ die Web-App, dort gilt P1 für jede Health-Quelle. Eine neue HealthKit-Leseberechtigung samt Gerätetest bringt keinen Nutzen. |
| P4 | Musterbuch-Abschnitt „Puls-Import“ (Datei/Health, Fortschritt, Vorschau) | **erledigt durch #40** | Die Oberfläche existiert als C′ (Knopf, Rückweg-Hinweis, Ersetzen-Frage, offene Importe). P4-1 stellt den Musterbuch-Block auf diese Zustände um; das Musterbuch liegt nach dem Doku-PR aus dem Backlog-Plan im Repo. |
| M1 | Gewicht, Körperfett, Taille, Brust, Oberarm, Hüfte, Oberschenkel | **erledigt durch #35** | `body.js` `MEASURES`, Körper-Tab, CSV. |
| M2 | Eigene Messwerte (Name, Einheit, Bereich) | **bauen** (P4-3) | Musterbuch „Weitere Messwerte“. Eigenes Kontofeld, weil ältere Clients unbekannte Schlüssel in `body_log` beim nächsten Speichern löschen (`cleanEntry` in `body.js` behält nur `MEASURES`). |
| M3 | Standard-Messwerte ausblenden (außer Gewicht) | **bauen** (P4-3) | Musterbuch-Regel „lassen sich ausblenden, nicht löschen“. Gewicht bleibt abweichend vom Musterbuch immer sichtbar (6.9). |
| M4 | Einheit „/min“ für eigene Messwerte | **verworfen** | Der Ruhepuls liegt im Körperprofil (`hr_rest`) und wird dort für die Pulszonen genutzt. Ein zweiter Ruhepuls-Verlauf würde dem widersprechen. Einheiten: cm, mm, kg, %, ohne. |
| Z1 | Zielgewicht, Rest, Prognose, Ziellinie | **erledigt durch #35** | `goalForecast`, Ziel-Kachel, Ziellinie im `LineChart`. |
| Z2 | Zwischenziele zum Zielgewicht | **bauen** (P4-4) | Musterbuch `charts` → „Zwischenziele“ (Meilenstein-Linien, Liste). |
| F1 | Fortschrittsfotos am Server (PocketBase-Dateifelder, geschützt, nur Besitzer) | **bauen** (P4-5, P4-6) | Speicherort entschieden (6.12). |
| F2 | EXIF-/Ortsdaten entfernen | **bauen** | Der Client kodiert neu (Canvas → JPEG) und entfernt danach verbliebene Metadaten-Segmente. Bei unverschlüsselten Dateien weist der Server Dateien mit Metadaten ab. |
| F3 | Offline aufnehmen, später hochladen | **bauen** | Eigene Warteschlange in IndexedDB. `localStorage` ist dafür zu klein. |
| F4 | Vergleich zweier Fotos mit Schieber | **bauen** | Musterbuch. |
| F5 | Upload-Fortschritt in Prozent | **verworfen** → unbestimmte Anzeige | Das SDK lädt über `fetch` hoch, das in Safari keinen Upload-Fortschritt meldet. Die Dateien sind nach dem Verkleinern klein (etwa 0,3–0,6 MB). Ein eigener XHR-Upload neben dem SDK wäre ein zweiter Weg mit eigener Auth-Logik. |
| F6 | Fotos nur auf dem Gerät (IndexedDB) oder in iCloud | **verworfen** | Ein Gerätewechsel oder Safaris Speicherbereinigung würde sie verlieren. Andere Geräte sähen sie nicht. iCloud gibt es nicht in der Web-App. |
| F7 | Server-Fotos offline ansehen (Cache auf dem Gerät) | **verworfen** | Datenschutz: keine Kopien im Gerätespeicher und keine weitere Löschpflicht beim Kontowechsel. Offline sichtbar bleiben nur die eigenen wartenden Fotos. |
| F8 | Ende-zu-Ende-Verschlüsselung der Fotos | **bauen** (P4-7) | Vorfassung: „verworfen für P4“. Das widerspricht `freunde-e2e.md` 11 („Fortschrittsfotos … sollten von Anfang an mit dem DEK verschlüsselt werden“) und dem Server-Hook aus Freunde, nach dem neue Konten Körperangaben nur verschlüsselt speichern. Weil P4 nach Freunde baut, sind Schlüssel, Passphrase und Wiederherstellung vorhanden (3.5). |
| F9 | Fotos im JSON-Datenexport | **verworfen** → Metadaten im Export plus „Alle Fotos sichern“ | Ein JSON-Export mit Bildern würde sehr groß. Der Export (Freunde 3.8) nennt Datum, Ansicht und Größe je Foto. Die Bilder selbst sichert „Alle Fotos sichern“ auf der Fotos-Seite (3.4.1). Darauf verweist die Datenschutzseite beim Recht auf Übertragbarkeit. |

---

## 3. Zu bauende Teile

### 3.1 Aktivitäten außerhalb des Studios (A1–A3)

#### 3.1.1 Verhalten

- **Erfassen:** `/koerper/aktivitaet?neu` (Unterseite ohne TabBar, Speicherleiste wie Bearbeiten). Felder in dieser Reihenfolge:
  1. **Art** als Kachel-Raster 3 × 2: Gehen, Radfahren, Laufen, Schwimmen, Wandern, Sonstiges.
  2. **Start** (`datetime-local`, Vorgabe: jetzt minus Dauer, höchstens jetzt).
  3. **Dauer** in min (Pflicht, ganze Zahl 1–600, Vorgabe 30 (G)).
  4. **Strecke** in km (optional, 0,1–500, bei Schwimmen 0,05–20, zwei Nachkommastellen (G)).
  5. **Intensität** leicht | mittel | anstrengend (Vorgabe mittel (G)) mit Ankertext.
  6. **Notiz** (optional, ≤ 500).

  Prüfung wie beim Nachtragen: Der Start liegt nicht in der Zukunft, das Ende höchstens 5 min nach jetzt, die Dauer ist eine ganze Zahl von 1 bis 600 min. Fehler zeigt die App erst nach dem ersten „Speichern“ (Einfach-Leitlinie „Fehler erst nach Versuch“, gebaut in E1). „Speichern“ ist die einzige Primäraktion der Seite.
- **Unter der Intensität** steht eine neutrale Zeile, berechnet und nicht schaltbar (6.4): „Zählt zu den 150 min Ausdauer (WHO).“ bzw. „Zählt nicht zu den 150 min (WHO): erst ab mittlerer Intensität.“ Darunter „ca. 180–230 kcal aktiv“, wenn das Körperprofil vollständig ist, sonst „Für kcal fehlt das Körperprofil“ mit Link zum Profil (nach Einfach E2: Einstellungen → „Über dich“). MET-Werte und Codes stehen nur in „Wie wird gerechnet?“ (Einfach-Leitlinie Ebene 1, Punkt 4).
- **Speichern** legt den Eintrag immer zuerst in die lokale Warteschlange `tl-activity-outbox` (Kontodaten) und lädt sofort hoch, wenn Netz da ist. Offline erscheint „Offline – wird gespeichert und später hochgeladen.“ (Musterbuch).
  - Hochgeladen wird mit einem einzelnen Create und `client_id` (`newClientId(started)` aus `outbox.js`).
  - Bei 400 mit vorhandener `client_id` sucht die App den Datensatz und nimmt den Eintrag aus der Warteschlange, damit keine Duplikate entstehen (wie `findSession` in `outbox.js`).
  - Ausgelöst wird der Upload an denselben Stellen wie `flush` (App-Start, „online“, nach dem Speichern).
  - Ohne erteilte Einwilligung A hält die Warteschlange an wie Outbox und `userField` (Freunde 3.6).
  - Die Warteschlange liegt in einem eigenen Modul `activityOutbox.js`, nicht in `tl-outbox`. So bleiben Einheiten-Code und alte Outbox-Einträge unberührt.
- **Bearbeiten:**
  - **Server-Aktivität:** `?id=`, nur online, ein Update.
  - **Wartende Aktivität:** `?pending=`, direkt in der Warteschlange, nicht während ihres Uploads (wie `changePending`).
  - Verlassen mit ungespeicherten Änderungen fragt nach (`ConfirmSheet` aus R7).
- **Löschen:** in der Gefahrenzone mit Nachfrage (`ConfirmSheet`). Server-Aktivitäten nur online, wartende sofort.
- **Wo sie erscheinen:**
  - **Körper-Tab:** Abschnitt „Aktivitäten“ auf Ebene 2, unter „Einträge“, mit den letzten 3, Outline-Knopf „Aktivität eintragen“ und Link „Alle in Einheiten“. Die Hauptaktion des Körper-Tabs bleibt „Speichern“ im Eintragen-Formular (Einfach-Leitlinie Ebene 1, Punkt 1). Leerzustand: ein Satz („Bewegung außerhalb des Studios, z. B. Radfahren oder Wandern.“) und der Knopf, keine Kacheln mit 0 (Ebene 1, Punkt 7).
  - **/einheiten:** chronologisch zwischen den Einheiten, mit Monatsgruppen, Badge „außerhalb“ und gegebenenfalls „noch nicht hochgeladen“. Antippen öffnet `/koerper/aktivitaet?id=`.
  - **Nachtragen:** Schritt 1 (Stand nach Einfach E9) bekommt als erste Auswahlkarte „Aktivität außerhalb des Studios“ (`ChoiceCard`), die zu `/koerper/aktivitaet?neu` führt.
  - **Startseite:** Zeigt die Wochenkarte nach Einfach E3 Wochentage, bekommen Tage mit Aktivität einen kleinen Art-Punkt. Ein geplanter Tag gilt dadurch **nie** als erledigt (G). Die Aktivitäten zählen bei „Weitere Einheiten“ mit, ihre zählenden Minuten bei „Weiteres Cardio“ und „gesamt“ (P4-2).
  - **Auswertung (Stand nach Einfach E3 und Paket 3):**
    - Kachel Krafttage, Unterzeile „+ n weitere Einheiten (davon m außerhalb)“.
    - Kachel Ausdauer „Zone 2 … · gesamt … · WHO 150“: „gesamt“ enthält die zählenden Aktivitätsminuten.
    - Ausdauer-Säulen: die Minuten in der Fläche „Weiteres Cardio“, Tooltip „davon außerhalb x min“ (A8).
    - „Alle Wochen als Tabelle“ zählt sie bei „Weitere Einheiten“ und „Weiteres Cardio“ mit.
    - Paket 3: Monatskalender, Tagesliste und Jahres-Heatmap zeigen Aktivitätstage mit dem Art-Punkt, die Heatmap zählt die Minuten zählender Aktivitäten mit (`countsForWho`). Das ist die Übergaberegel A19 aus `auswertung-p3.md` für den Fall „P4 nach P3“. Monats- und Jahressummen rechnen über dieselbe Funktion wie die Woche.
  - **CSV (Einheiten-Export, nach Einfach E2 unter Einstellungen → Daten):** je Aktivität eine Zeile mit Typ „Außerhalb“, die Art als „Übung / Gerät“ und den Minuten. Neue Spalten **am Ende** „Strecke km“ und „Intensität“; bestehende Spalten bleiben, wie sie sind (`CSV_HEADER` in `stats.js`).
  - **Wochenrückblick** (Go und `localNotify.js`): „Weiteres Cardio x min“ enthält die zählenden Aktivitätsminuten. Der Text bleibt sonst gleich.
- **Was sie nicht beeinflussen:** Krafttage, Wochen-Soll, Zone 2, Serie, Sätze x/y, Bestwerte, Schulterwert (Ø), Tipps, Plan-Check, Plan aktualisieren (#29), Trainingslast, Meilensteine (Paket 3). Eine Aktivität hebt auch die Trainingserinnerung des Tages nicht auf (G: Ein Spaziergang ersetzt keinen geplanten Krafttag). Weil Aktivitäten **nicht** in `sessions` liegen, braucht kein bestehender Verbraucher einen Filter.

#### 3.1.2 Datenmodell und Migration

Neue Migration `backend/pb_migrations/<ts>_activities.js`. Der Zeitstempel wird beim Bauen als nächster freier nach der neuesten vorhandenen Migration gewählt (heute `1797005000_session_plan_trace.js`; bis P4 kommen Migrationen von #29, Einfach E7, Freunde und Paket 3 dazu).

```
activities (base)
  user          relation users, required, maxSelect 1, cascadeDelete true
  client_id     text, max 60
  started       date, required
  duration_min  number, required, onlyInt, min 1, max 600
  type          select, required: gehen | rad | laufen | schwimmen | wandern | sonstiges
  intensity     select, required: leicht | mittel | anstrengend
  km            number, min 0, max 500 (0 = keine Angabe)
  note          text, max 500
  created, updated (autodate)
indexes:
  CREATE UNIQUE INDEX idx_activities_client ON activities (user, client_id) WHERE client_id != ''
  CREATE INDEX idx_activities_user ON activities (user, started)
rules (Konstanten wie AUTHED/OWN/USER_FIXED in 1796745600_routines_schema.js):
  list/view/delete: OWN
  create:           AUTHED && @request.body.user = @request.auth.id
  update:           OWN && USER_FIXED
down: Collection löschen
```

- **Warum eine eigene Collection statt `sessions`** (entschieden, 6.1): `sessions.shoulder` ist eine Zahl mit 0 als Standard. Go mittelt den Schulterwert über alle Einheiten (`scheduled.go:246`, `sum += x.GetFloat("shoulder")`), der Tipp `shoulder_rise` zählt 0 als Wert (`tips.js:319`). Eine Aktivität als Einheit würde beides verfälschen, bei alten Clients ohne Abhilfe. Dazu kämen: Erinnerungen fielen an Tagen mit Spaziergang weg, alte Clients zeigten sie als „Ausdauertag“, und alle Verbraucher von `buildEntries` (Rekorde, Sätze x/y, Tipps, #29, Paket 3) bräuchten einen Filter. Mit einer eigenen Collection müssen neue Verbraucher Aktivitäten ausdrücklich einbeziehen; bestehender Code bleibt richtig.
- **Lokal:** Die Warteschlange `tl-activity-outbox` enthält Einträge `[{ client_id, started, duration_min, type, intensity, km, note }]`. `account.js`: Beim Abmelden zählen wartende Aktivitäten zu „noch nicht am Server“. Beim Kontowechsel löscht die App sie wie alle `tl-*`-Kontodaten (nicht in `DEVICE_KEYS`).
- **Laden für Auswertungen:** `loadStatsData` holt zusätzlich `activities` (`fields: 'id,started,duration_min,type,intensity,km,client_id'`, ohne `note`). Der Cache `tl-stats` bekommt `activities: []`; fehlt das Feld in einem alten Cache, gilt `[]`. Neue reine Funktion `buildActivities(data, queue)` (Server plus Warteschlange; bei gleicher `client_id` gewinnt der wartende Eintrag). `buildEntries` bleibt unverändert. `weekSummary` bekommt die Option `activities` und liefert `outside`, `outsideCount`; ohne die Option ist das Ergebnis byte-gleich (Test).
- **Go:** Der Wochenrückblick (`scheduled.go`) liest `activities` des Kontos in der Woche und addiert die zählenden Minuten (3.1.4) zu `Warm` (`scheduled.go:117`, Text „Weiteres Cardio“ in `:147`). Die Regel steht einmal in Go und einmal in JS, mit gemeinsamen Testfällen (Tabellen in `push_test.go` und `activity.test.js`).
- **Freunde (gebaut vor P4):**
  - Export-Allowlist in `backend/account` um `activities` (alle Felder außer `user`) erweitern; der Go-Test, der Allowlist und Schema vergleicht, schlägt sonst fehl.
  - Server-Sperre ohne Einwilligung A (Freunde 3.6, Hook aus F6) um `activities` erweitern.
  - Sheet „Konto löschen“ nennt „n Aktivitäten“. Gelöscht werden sie über `cascadeDelete`.
  - `activities.note` ist Freitext wie `sessions.note`. Es gehört deshalb zum Umfang von E2E Stufe 2 (F-E6, `freunde-e2e.md` 10) und liegt bis dahin wie die Notiz je Einheit im Klartext. Die Texte nach Freunde 6.3 nennen es dort mit („Notiz je Einheit oder Aktivität“).

#### 3.1.3 Oberfläche (Musterbuch `p-paket4` „Aktivität außerhalb des Studios“)

- **Formular-Karte** wie im Musterbuch: Art als `ChoiceCard`-Raster 3 × 2 (R2) mit Lucide-Icons, Intensität als `Segment` (R2), Speicherleiste unten, Offline-Meldung über `Message` (R2). Den Schalter „Zählt als Ausdauer“ ersetzt die berechnete Zeile (6.4).
- **Icons:**

  | Art | Lucide-Icon | Hinweis |
  |---|---|---|
  | Gehen | `footprints` | |
  | Radfahren | `bike` | |
  | Laufen | Piktogramm „Laufen (draußen)“ aus `activityIcons.js` | (G); Lucide 1.74.0 hat kein Lauf-Icon (geprüft im Paket: kein Name mit „run“), `person-standing` ist das Icon des Tabs „Körper“ (geändert in der Prüfung von P4-1) |
  | Schwimmen | `waves-ladder` | |
  | Wandern | `mountain` | |
  | Sonstiges | `ellipsis` | |

  Alle haben in `@lucide/svelte` 1.74.0 eine eigene `.svelte`-Datei (geprüft), Einzelimport `@lucide/svelte/icons/<name>`.
- **KindIcon:** neue Variante `outside`, das Art-Icon auf `--muted` (Konzept 9: „Aktivität außerhalb = `footprints` auf `--muted`“). Pro Art steht ihr Icon, damit die Liste lesbar bleibt (G). Die Musterbuch-Notiz „Kachel in `--info`“ entfällt, weil `--info` für Ausdauer steht und eine Aktivität kein Ausdauertag ist.
- **Listenzeile** wie eine Einheit: Titel = Art, Unterzeile „Do 3.12. · 17:30“, rechts „45 min · mittel · 14 km“, Badge „außerhalb“ mit `map-pin` (Musterbuch „Ortsmarke“).
- **Touch-Ziele und Layout:** Kacheln ≥ 44 px hoch, Eingaben 16 px, Layout ab 360 px; `ui.spec.js` bekommt die neue Seite in allen Themes und Modi (Stand nach R4).
- **Farben:** nur Tokens, keine Hex-Werte.

#### 3.1.4 Fachliche Regeln mit Beleg

- **Wann eine Aktivität zum WHO-Hinweis zählt** [6] WHO 2020 (Bull et al., Br J Sports Med 2020, PMC7719906, Glossar, am Original geprüft am 4. 12. 2026 über den Volltext bei Europe PMC):
  - „On an absolute scale, moderate-intensity refers to the physical activity that is performed between 3 and <6 times the intensity of rest (METs). On a scale relative to an individual’s personal capacity, MPA is usually a 5 or 6 on a rating scale of perceived exertion scale of 0–10.“
  - „On an absolute scale, light intensity refers to physical activity that is performed between 1.5 and 3 METs. On a scale relative to an individual’s personal capacity, light-intensity physical activity is usually a 2–4 on a rating scale of perceived exertion scale of 0–10.“
  - „On an absolute scale, vigorous intensity refers to physical activity that is performed at 6.0 or more METs. On a scale relative to an individual’s personal capacity, VPA is usually a 7 or 8 on a rating scale of perceived exertion scale of 0–10.“

  **Regel:** Eine Aktivität zählt, wenn der MET-Wert der gewählten Zeile (Art × Intensität, Tabelle unten) **≥ 3** ist. Für „Sonstiges“ gibt es keinen MET-Wert; dort gilt die relative Skala: Es zählt nur mittel oder anstrengend. Damit zählen nur „Gehen leicht“ (2,8 MET) und „Sonstiges leicht“ nicht.
- **Kurze Abschnitte zählen mit** [6] (am Original geprüft): „MVPA bouts of any duration now count towards these recommendations“. Deshalb gibt es keine Mindestdauer, nur die Eingabegrenze von 1 min.
- **Ankertexte der Intensität** nach der relativen Skala aus [6]:
  - **leicht:** „Puls und Atmung kaum erhöht (etwa 2–4 von 10)“
  - **mittel:** „spürbar anstrengend (etwa 5–6 von 10)“
  - **anstrengend:** „deutlich anstrengend (etwa 7–8 von 10)“

  Die Kurzbeschreibungen vor der Klammer sind (G). Belegt sind nur die Zahlen.
- **Revision 15. 12. 2026:** Anstrengende Minuten zählen jetzt doppelt (Wunsch des Nutzers; Konzept `ausdauer-anstrengend.md`). Der folgende Absatz ist der frühere Stand.
- **Gewichtung 1 : 1** (G): WHO nennt „150–300 min of moderate intensity or 75–150 min of vigorous intensity, or an equivalent combination of MVPA“ [6] (am Original geprüft). Die App zählt anstrengende Minuten trotzdem einfach. So hält sie es schon heute beim Cardio im Studio, und ohne Puls ist die Stufe eine Selbsteinschätzung. Damit unterschätzt die App eher. Der Hinweis bleibt neutral, ohne Ampel.
- **Nie Zone 2 und nie Wochen-Soll** (G, A4).
- **kcal** wie `sessionEnergy` in `energy.js`: aktive kcal = MET × kg × h − eigener Grundumsatz im Zeitraum, als Bereich über den Standardfehler nach Schofield. Für „Sonstiges“ gibt es keine kcal. Die MET-Werte stammen aus dem **2024 Adult Compendium** (pacompendium.com, Kategorien Bicycling, Walking (enthält Hiking), Running, Water Activities; Codes, Werte und Beschreibungen am 4. 12. 2026 erneut am Original abgeglichen). In `energy.js` stehen sie als Konstante `OUTSIDE` mit Code (Beschreibungen wörtlich, Taylor-Kennungen weggelassen):

  | Art | leicht | mittel | anstrengend |
  |---|---|---|---|
  | Gehen | 17152 · 2,8 „Walking, 2.0 to 2.4 mph, level, slow pace, firm surface“ | 17190 · 3,8 „Walking, 2.8 to 3.4 mph, level, moderate pace, firm surface“ | 17200 · 4,8 „Walking, 3.5 to 3.9 mph, level, brisk, firm surface, walking for exercise“ |
  | Radfahren | 01015 · 4,3 „Bicycling, self-selected easy pace“ | 01016 · 7,0 „Bicycling, self-selected moderate pace“ | 01017 · 9,0 „Bicycling, self-selected vigorous pace“ |
  | Laufen | 12010 · 6,0 „Jog/walk combination (jogging component of less than 10 minutes)“ | 12020 · 7,5 „Jogging, general, self-selected pace“ | 12145 · 10,5 „Running, self-selected pace“ |
  | Schwimmen | 18265 · 5,3 „Swimming breaststroke, recreational“ | 18292 · 5,8 „Swimming, crawl, slow speed, 30-45 yards/minute, moderate effort“ | 18290 · 8,0 „Swimming, crawl, medium speed, ~50 yards/minute, vigorous effort“; Obergrenze des Bereichs (`high`) 18230 · 9,8 „Swimming laps, freestyle, fast, vigorous effort“ |
  | Wandern | 17081 · 3,8 „Hiking slowly or ambling through fields and hillsides, no load“ | 17082 · 5,3 „Hiking or walking at a normal pace through fields and hillsides, no load“ | 17080 · 6,0 „Hiking, cross country“ |
  | Sonstiges | – | – | – |

  Die **Zuordnung** einer Stufe zu einem Eintrag ist (G). Die Werte selbst sind belegt. Die Strecke geht bewusst nicht in die kcal ein (G): Gelände, Wind und Pausen verfälschen das Tempo stärker als die Wahl der Stufe.
- **Hilfetext** unter „Wie wird gerechnet?“ auf der Aktivitäten-Seite: Er nennt die Codes und Quellen und den Satz „Die Zuordnung der Stufen ist eine Setzung der App.“

### 3.2 Eigene Messwerte und ausblendbare Standardwerte (M2, M3)

#### 3.2.1 Verhalten

- **Eintragen** (Körper → Eintragen): Der aufklappbare Bereich heißt jetzt „Körperfett, Umfänge und mehr“ (`Disclosure`). Darin stehen in zwei Spalten ab 320 px:
  - die nicht ausgeblendeten Standardwerte (Körperfett, Taille, Brust, Oberarm, Hüfte, Oberschenkel),
  - danach die eigenen Messwerte mit Badge „Eigener“ und einem Entfernen-Knopf (44 px),
  - darunter „Messwert hinzufügen“.

  Gewicht steht immer oben und ist nie ausblendbar (6.9).
- **Sheet „Neuer Messwert“:**
  - **Name:** 1–30 Zeichen. Eindeutig ohne Groß-/Kleinschreibung, auch gegen die Standardnamen („„Taille“ gibt es schon.“).
  - **Einheit** als Chips: cm · mm · kg · % · ohne.
  - **Bereich** von/bis, Pflicht, von < bis, beide 0–10 000. Er dient als Tippfehlerschutz.

  Höchstens 8 aktive eigene Messwerte (G). Gibt es einen ausgeblendeten mit gleichem Namen, holt das Sheet ihn mit seinen Werten zurück, statt einen neuen anzulegen (G).
- **Entfernen** blendet den Messwert aus (`off: true`), Rückgängig 5 s. Die Werte bleiben im Verlauf und im CSV (Musterbuch-Regel). Standardwerte blendet derselbe Knopf über `hide` aus. Unter dem Formular steht „Ausgeblendete Messwerte (n)“ mit „Wieder zeigen“. Ausblenden ändert nur die Anzeige im Formular. Gespeicherte Werte nutzt die App weiter, z. B. Taille für Taille/Größe und für die Gegenprobe aus Einfach E6.
- **Speichern** schreibt die Standardwerte wie heute über `saveEntry` (`body_log`) und die eigenen über `saveMore` (`body_more.log`), beide lokal zuerst über `userField`. Ein Tag ohne jeden Wert entfällt in beiden Feldern. Das Bearbeiten-Sheet eines Eintrags zeigt beide Teile, ein leeres Feld entfernt den Wert (wie heute).
- **Verlauf:** Die Wert-Auswahl führt alle Messwerte mit mindestens einem Eintrag, auch ausgeblendete; sie erscheint nach Einfach (3.4) erst ab 2 Werten. Diagramm und „Ø 7 Tage“ funktionieren wie bei den Umfängen. Kacheln und Bewertungen gibt es für eigene Messwerte keine (G).
- **Einträge-Liste:** Die Zeile nennt eigene Werte wie Umfänge („Wade 38 cm“).
- **CSV (Körper, nach Einfach E2 unter Einstellungen → Daten):** eigene Messwerte als zusätzliche Spalten **am Ende** („Name (Einheit)“, bei „ohne“ nur „Name“), in Anlagereihenfolge, auch ausgeblendete mit Werten.
- **Gesperrtes Gerät** (Konto mit Verschlüsselung, Gerät noch nicht entsperrt): Der Körper-Tab ist laut `freunde-e2e.md` 7.8 schon gesperrt. Eigene Messwerte folgen derselben Anzeige (`lock`, „verschlüsselt“, „Entsperren“).

#### 3.2.2 Datenmodell und Migration

Neue Migration `<ts>_user_body_more.js`:
- `users.body_more` als JSON mit `maxSize` 1 000 000 (wie `body_log` nach `1796659200_body_log_size.js`).
- `users.enc_body_more` als JSON mit `maxSize` 1 500 000 (wie `enc_body_log` in `freunde-e2e.md` 6.1, Base64 plus GCM ≈ × 1,34). *Nachtrag Umsetzung (5. 12. 2026):* Das Feld und die Prüfung im Go-Hook (`body_more` kein Klartext bei `e2e_on` bzw. neuen Konten, Formprüfung von `enc_body_more`, `TestUsersPrivate`, `push_test.go`) kamen schon mit Freunde F-E2 (`1797436800_user_vault.js`, Protokoll `2026-12-05-freunde-fe2.md`); P4-3 braucht dafür keine Migration mehr, nur `body_more` in `SECRET_FIELDS`/`ENC_LIMITS` von `vault.js` und den Abgleich.
- `down` entfernt beide Felder.

```
body_more = {
  v: 1,
  defs: [{ key: 'u' + 6 Zeichen [a-z0-9], label (1–30), unit: 'cm'|'mm'|'kg'|'%'|'', min, max, off?: true }]   // ≤ 20 insgesamt, ≤ 8 ohne off
  hide: ['fat'|'waist'|'chest'|'arm'|'hip'|'thigh']        // nie 'kg'
  log:  [{ date: 'YYYY-MM-DD', v: { <key>: Zahl auf 0,1 gerundet im Bereich } }]   // ein Eintrag je Tag
  goal?: { kg, start, from: 'YYYY-MM-DD', seen: [kg] }  // Zwischenziele, 3.3
}
```

- **Lib `bodyMore.js`:** `userField('body_more', {v:1, defs:[], hide:[], log:[]}, validMore, { merge: mergeMore, secret: true })`, dazu `measuresOf(more)` (Standard + eigene, sichtbar/alle), `withMoreEntry`, `seriesMore`, `moreCsvColumns`.
- **Verschlüsselung (Freunde, `freunde-e2e.md`):** `body_more` ist das sechste geheime Feld neben `coach`, `profile`, `body_log`, `ex_notes` und `tips`, mit AAD `tl|<uid>|body_more|1`. Dafür in P4-3:
  - Go-Hook `backend/vault` (6.2): `body_more` gehört in die Liste der Felder, die bei `e2e_on` bzw. neuen Konten leer sein müssen; `enc_body_more` bekommt die Formprüfung.
  - Einschalten, „Schlüssel neu erzeugen“ und „Zurücksetzen“ (`freunde-e2e.md` 7.2, 7.7) behandeln das Feld mit den anderen in **einem** Update.
  - `TestUsersPrivate` deckt `enc_body_more` ab.
  - `push_test.go` prüft, dass `scheduled.go` weder `body_more` noch `enc_body_more` liest.
  - *Nachtrag Umsetzung (5. 12. 2026):* Im Client kam `body_more` mit Freunde F-E3 dazu (`SECRET_FIELDS`/`ENC_LIMITS` in `vault.js` mit eigenem Testvektor, `bodyMore` mit `secret: true`, Protokoll `docs/protokoll/2026-12-05-freunde-fe3.md`); P4-3 braucht dafür nichts mehr. Das Einschalten in einem Update (7.2) baut F-E4 über `SECRET_FIELDS`, also mit `body_more`.
- **`mergeMore`** (3-Wege wie `mergeLog`, bei Verschlüsselung auf dem entschlüsselten Klartext wie in `freunde-e2e.md` 7.1):
  - `log` je Tag und Schlüssel.
  - `defs` je `key`: Hier Neues oder Geändertes gilt, sonst der Serverstand. Nichts wird gelöscht, nur `off`.
  - `hide` und `goal`: Gilt hier, wenn es sich gegenüber `base` geändert hat, sonst der Serverstand.
- **Seiteneffekt-Import** in `+layout.svelte` (Regel „Kontofelder“). `tl-body_more` sind Kontodaten.
- **Freunde:** Die Export-Allowlist bekommt `body_more` bzw. bei Verschlüsselung den entschlüsselten Inhalt von `enc_body_more` (wie die anderen `enc_*`, Freunde 3.8). Das Sheet „Konto löschen“ zählt eigene Messwerte unter „Körperdaten (n Einträge)“ mit.
- **Warum nicht in `body_log`:** siehe M2. `body_log` bleibt unverändert, auch sein Format.

#### 3.2.3 Oberfläche

Musterbuch `p-paket4` „Weitere Messwerte“: Feldraster mit Einheit im Feld, Badge „Eigener“, Entfernen-Knopf als Icon-Button (`x`, Lucide), Sheet „Neuer Messwert“ mit Chips und Feldfehlern. Abschnittsüberschrift „Eintragen“ unverändert, Icon `ruler` für eigene Messwerte in der Wert-Auswahl (G). Die Chip-Reihe enthält kein „/min“ (M4).

*Nachtrag Umsetzung P4-3 (5. 12. 2026, Protokoll `docs/protokoll/2026-12-05-koerper-p4-3.md`):* Die Einheit steht wie bei den Standardwerten in der Beschriftung („Wade (cm)“), nicht im Feld; die Wert-Auswahl ist ein natives `select` ohne Icons, eigene Messwerte stehen dort in der Gruppe „Eigene Messwerte“; „erst ab 2 Werten“ baut Einfach E3. Gesperrtes Gerät: bis F-E4 nur der Hinweis „Eigene Messwerte sind verschlüsselt – erst auf diesem Gerät entsperren.“ statt „Messwert hinzufügen“. Der Datenexport enthält bei Verschlüsselung den Blob; `openAccount` in `vault.js` entschlüsselt ihn auf dem Gerät, die Oberfläche dazu und der Zähler im Sheet „Konto löschen“ kommen mit F4/F6. Keine Migration: `users.body_more` kam mit P4-4, `enc_body_more` mit F-E2.

#### 3.2.4 Fachliche Regeln

Keine. Eigene Messwerte werden weder bewertet noch eingeordnet. Hilfetext: „Eigene Messwerte zeigt die App nur an, sie rechnet nichts daraus.“

### 3.3 Zwischenziele zum Zielgewicht (Z2)

#### 3.3.1 Verhalten

- **Ziel und Start:** Das Ziel bleibt `profile.goal_kg` (eine Quelle). Beim Speichern eines Ziels setzt die App `body_more.goal = { kg, start, from: heute, seen: [] }`. Gespeichert wird das Ziel im Sheet „Größe und Ziel“, nach Einfach E2 auch in der Zielgewicht-Zeile des Trainingsprofils. Dabei ist `start` das aktuelle „Ø 7 Tage“ bzw. ohne Mittel der neueste Gewichtseintrag bzw. das Profilgewicht.
- **Abweichung:** Weicht `goal.kg` von `profile.goal_kg` ab, setzt die App beim Öffnen des Körper-Tabs einmal einen neuen Start (G). Das passiert, wenn ein älterer Client, das Onboarding (Einfach E7) oder ein anderes Gerät offline das Ziel geändert hat. Ohne Ziel entfällt `goal`. Die Abweichungserkennung schreibt nur in `$effect`/`onMount`, nie beim Rendern.
- **Zwischenziele** (G): alle Vielfachen von **2 kg** zwischen Start und Ziel. Ausgelassen wird, was weniger als 1 kg vom Ziel oder vom Start entfernt ist. Beispiele: Start 82,4, Ziel 76 → 80 und 78 (82 liegt nur 0,4 vom Start entfernt). Start 79,5, Ziel 76 → 78. Unter 2 kg Spanne gibt es keine Zwischenziele, dann zeigt die App nur das Ziel. Die Richtung kommt aus Ziel gegen Start, Zunehmen geht symmetrisch.
- **Erreicht** (G): Ein Zwischenziel gilt als erreicht, wenn „Ø 7 Tage“ an einem Tag ab `from` das Zwischenziel erreicht oder überschreitet (beim Abnehmen ≤, beim Zunehmen ≥). Das Datum ist der erste solche Tag. Einmal erreicht, bleibt es erreicht („erreicht am …“, auch wenn das Gewicht wieder steigt). Das Mittel statt eines Einzelwerts folgt der App-Regel „Ø 7 Tage“: Wasser und Mahlzeiten sollen nicht kurz ein Ziel „erreichen“.
- **Anzeige:**
  - **Ziel-Kachel** (bleibt nach Einfach E3 auf Ebene 1, wenn ein Ziel gesetzt ist): Unterzeile „nächstes Zwischenziel 78 kg · ca. 10 Wochen“. Die Dauer kommt aus `goalForecast(current, Zwischenziel, rate)` mit denselben Grenzen wie heute: nur in passender Richtung, höchstens 2 Jahre, sonst ohne Dauer.
  - **Verlauf** (nur Gewicht): Meilenstein-Linien im `LineChart` (neue Prop `marks: [{ value, label, reached }]`). Die Linien sind gestrichelt in `--foreground` mit 0,7 Deckkraft, die Beschriftung steht links über der Linie („Zwischenziel 80 kg erreicht“), wie im Musterbuch `charts` → „Zwischenziele“ (`.mb-chart-mile`). Die Ziellinie bleibt wie heute.
  - **Liste** „Zwischenziele“ unter dem Diagramm, Kreis-Icons wie im Musterbuch:
    - erreicht: `check` auf `--success` in `--on-success`, „80 kg erreicht am 4.12.“
    - nächstes: `flag` auf `--primary-soft` in `--primary-ink`, „78 kg nächstes · ca. 10 Wochen“
    - Ziel: `target` auf `--muted` in `--muted-foreground`, „76 kg Ziel“

    Die Rollen-Tokens `--on-success` usw. kommen aus R1 (vorher hieß die Schrift auf Signalflächen `--on-color`).
- **Neu erreicht:** Beim nächsten Öffnen des Körper-Tabs erscheint einmal `OkText` „Zwischenziel 80 kg erreicht.“ Gemerkt wird das in `goal.seen`, damit der Hinweis auf jedem Gerät nur einmal kommt. Keine Mitteilung, kein Tipp, keine Haptik, kein Abzeichen in den Meilensteinen von Paket 3 (G, ruhig statt bunt).
- **Texte** bleiben neutral, ohne Empfehlung zum Tempo und ohne Bewertung.

#### 3.3.2 Datenmodell

`body_more.goal` (3.2.2). Keine eigene Migration, das Feld kommt mit P4-3. *Nachtrag Umsetzung (5. 12. 2026):* P4-4 wurde vor P4-3 gebaut (P4-3 wartet auf den Tresor) und bringt deshalb die Migration `1797350400_user_body_more.js` mit, nur mit `users.body_more`, und ordnet das Feld gleich in die Export-Allowlist ein (`exportFields["users"]`, Regel „Freunde-Paket“); `enc_body_more`, Vault-Hook und Tresor-Abgleich kommen mit P4-3 (Protokoll `2026-12-05-koerper-p4-4.md`). Reine Funktionen in `body.js`: `milestones(start, goal, step = 2)` und `milestoneState(points, goal, now)` mit Liste, nächstem Ziel und neu erreichten. Die Spanne ±0,3 kg für „Ziel erreicht“ ist die von `goalForecast` (`body.js:160`). Sie steht als gemeinsame Konstante `GOAL_TOLERANCE` in `body.js`. Angelegt wird sie in Einfach E5, das vor P4 baut (`ziele-steuerung.md`: „die Grenze als gemeinsame Konstante nutzen“). Fehlt sie beim Bau von P4-4 noch, legt P4-4 sie an.

#### 3.3.3 Oberfläche

Musterbuch `charts` → „Zwischenziele“ (Meilenstein-Linien, Liste „erreicht, nächstes, Ziel“ mit Verbindungslinie), Kachel aus `p-koerper`.

#### 3.3.4 Fachliche Regeln

Keine fachliche Regel. Schritt, Abstände und „erreicht über Ø 7 Tage“ sind (G). Es gibt bewusst keine Aussage zu einem „gesunden Tempo“: Dafür fehlt eine am Original geprüfte Quelle in `sources.js`. Eine solche Aussage ist **verworfen**, nicht offen.

### 3.4 Fortschrittsfotos (F1–F7, F9)

#### 3.4.1 Verhalten

- **Einstieg:** Körper-Tab, Link-Zeile „Fortschrittsfotos“ mit Anzahl („12 Fotos“) auf Ebene 2 unter „Aktivitäten“, **ohne Vorschaubilder** auf der Körper-Seite (G: Die Seite wird auch im Studio geöffnet). Ziel ist `/koerper/fotos` mit TabBar. Der Pfad kommt in `SUB_PATHS` (`nav.js`). Hervorgehoben ist damit der zuletzt besuchte Tab, von Körper aus also „Körper“; direkt geöffnet ist es „Start“ (Regel aus `activeTab`).
- **Seite „Fotos“** (Musterbuch):
  - Kopf „12 Fotos · seit September“.
  - Ansicht als `Segment` Vorne | Seite | Hinten (Vorgabe Vorne, G).
  - Datenschutz-Callout mit `lock` (4).
  - Raster mit 3 Spalten, Seitenverhältnis 3 : 4, Datum unten, neueste zuerst. Letzte Kachel „+ Foto“. Vorschaubilder lädt die App erst, wenn die Kachel in Sichtweite kommt (G, bei bis zu 500 Fotos).
  - „+ Foto“ ist die Primäraktion der Seite.
- **Aufnehmen:** „+ Foto“ öffnet die Dateiauswahl (`<input type="file" accept="image/*">`, ohne `capture`, damit iOS Kamera **und** Mediathek anbietet). Danach öffnet sich das Sheet „Foto speichern“:
  - Vorschau,
  - Datum (Vorgabe heute, nachtragen bis heute, wie Körpereinträge),
  - Ansicht (Vorgabe die gewählte),
  - „Speichern“.
- **Verarbeitung auf dem Gerät** (`photos.js`):
  1. Bild laden über `HTMLImageElement` + `decode()`. Safari und Chromium wenden die EXIF-Ausrichtung dabei selbst an. Kann der Browser das Format nicht lesen (z. B. HEIC in Chromium am Desktop), lautet die Meldung „Dieses Bildformat kann der Browser nicht lesen.“
  2. Auf höchstens **1600 px** an der langen Kante zeichnen (Canvas), Vorschaubild auf **360 × 480 px** (3 : 4, mittig zugeschnitten; scharf bei 3 Spalten und dreifacher Pixeldichte, G).
  3. `canvas.toBlob('image/jpeg', 0.85)` für beide.
  4. `stripMetadata(bytes)` (rein) entfernt APP1-Segmente mit „Exif\0\0“ oder XMP-Kennung und APP13 (IPTC) vor SOS, falls ein Browser sie beim Kodieren schreibt. Danach prüft `hasMetadata(bytes)` erneut. Ein Treffer bricht ab („Foto ließ sich nicht sicher verkleinern“). Der Abbruch ist nur das Netz unter dem Entfernen.
  5. Die Originaldatei bleibt nirgends gespeichert.
- **Warteschlange:** IndexedDB-Datenbank `tl-photos`, Store `queue` mit `{ client_id, date, pose, file, thumb, width, height }` (Klartext auf dem Gerät, wie der Klartext-Cache in `freunde-e2e.md` 7.9).
  - Die Kachel zeigt das Bild abgedunkelt mit einem unbestimmten Ladering bzw. offline „wartet“ (F5).
  - Hochgeladen wird mit einem Create (multipart: `user`, `client_id`, `date`, `pose`, `width`, `height`, `file`, `thumb`, bei Verschlüsselung `enc`, 3.5).
  - Bei 400 und vorhandener `client_id` sucht die App den Datensatz und nimmt den Eintrag aus der Warteschlange (keine Duplikate). Danach wird der lokale Eintrag gelöscht.
  - Ausgelöst wird der Upload wie bei der Outbox (App-Start, „online“, nach dem Speichern). Ohne Einwilligung A hält er an (Freunde 3.6). Bei einem neuen Konto ohne eingerichtete Verschlüsselung bleibt das Foto wartend (3.5).
- **Ansehen:**
  - **Token:** Die App holt über `pb.files.getToken()` (SDK 0.29.0) ein kurzlebiges Token und lädt Dateien über `fetch(pb.files.getURL(record, name, { token }))` als Blob. Verschlüsselte entschlüsselt sie (3.5), dann zeigt sie das Bild als Object-URL und gibt diese beim Verlassen frei. Schlägt ein Abruf wegen eines abgelaufenen Tokens fehl, holt die App einmal ein neues. Ein Weg für beide Fälle statt `<img src>` mit Token-URL.
  - **Detail-Sheet:** großes Bild (`file`), Datum, Ansicht und die Aktionen „Datum/Ansicht ändern“, „Sichern“ und „Löschen“. „Sichern“ nutzt denselben Weg wie Export und CSV nach Freunde F0 (`<a download>` bzw. Plugin `ShareFile` in der App).
  - **Offline:** Es gibt nur die wartenden Fotos plus eine Zeile „Ohne Netz siehst du nur Fotos, die noch auf diesem Gerät warten.“ (F7).
- **Vergleich:** Umschalter „Vergleichen“ auf der Seite (Segment Raster | Vergleich, G). Zwei Fotos derselben Ansicht liegen übereinander, eine Trennlinie mit Griff. Bedient wird über einen echten `<input type="range">` (0–100, Pfeiltasten, Ziel ≥ 44 px), der `clip-path` steuert. Darunter steht die Auswahl, genau zwei sind markiert, vorbelegt sind das älteste und das neueste. Ab zwei Fotos verfügbar, sonst ein Leerhinweis.
- **Alle Fotos sichern** (F9): Zeile unten auf der Seite. Die App lädt die Fotos nacheinander und gibt sie in Gruppen zu 10 (G) über `navigator.share({ files })` weiter, ohne Teilen-Unterstützung einzeln als Download. Dateiname `trainingslog-foto-<Datum>-<Ansicht>.jpg`. Nur online.
- **Löschen:** Im Detail-Sheet wechselt der Inhalt zur Rückfrage „Foto löschen?“. Text: „Das Foto vom 1.10. wird am Konto und auf diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.“, Knöpfe „Ja, löschen“ und „Abbrechen“ (Fokus auf „Abbrechen“). Ein zweites Sheet gibt es nicht (Regel „keine gestapelten Sheets“). Server-Fotos lassen sich nur online löschen, wartende sofort. Es gibt kein Rückgängig (endgültig, Musterbuch).
- **Leerzustand:** „Noch keine Fotos. Gleiches Licht, gleiche Haltung und gleicher Abstand machen Fotos vergleichbar. Vergleichen geht ab zwei Fotos.“ (G). Die Musterbuch-Zeile „Am besten alle 4 Wochen“ entfällt, weil sie unbelegt ist und als Empfehlung gelesen würde. Knopf „Erstes Foto“.
- **Konto:**
  - Beim Abmelden zählen wartende Fotos zu „noch nicht am Server“ (Nachfrage).
  - Beim Abmelden, beim Kontowechsel und beim Konto löschen (Freunde 3.9, Schritt 4) löscht `clearAccountData` in `account.js` die Datenbank `tl-photos` (`indexedDB.deleteDatabase`). Heute löscht es nur `localStorage`.
  - Die Speicherliste der Datenschutzseite (Freunde 3.7, `storageInfo.js`) nennt `tl-photos`.

#### 3.4.2 Datenmodell, Migration, Server

Neue Migration `<ts>_body_photos.js`:

```
body_photos (base)
  user       relation users, required, maxSelect 1, cascadeDelete true
  client_id  text, max 60
  date       text, required, pattern ^\d{4}-\d{2}-\d{2}$   (lokaler Tag wie body_log)
  pose       select, required: vorne | seite | hinten
  file       file, required, maxSelect 1, maxSize 3146752, protected: true   (ohne mimeTypes, siehe Nachtrag)
  thumb      file, required, maxSelect 1, maxSize 262144,  protected: true    (ohne mimeTypes, siehe Nachtrag)
  enc        json, maxSize 2000   (leer = unverschlüsselt; Aufbau 3.5)
  width, height  number, onlyInt, 1–2048
  created, updated (autodate)
indexes:
  CREATE UNIQUE INDEX idx_body_photos_client ON body_photos (user, client_id) WHERE client_id != ''
  CREATE INDEX idx_body_photos_user ON body_photos (user, date)
rules:
  list/view/delete: OWN
  create:           AUTHED && @request.body.user = @request.auth.id
  update:           OWN && USER_FIXED
down: Collection löschen (mit Dateien)
```

- **Vorschaubilder vom Client** statt PocketBase-`thumbs`: Verschlüsselte Dateien kann der Server nicht verkleinern. Ein Weg für beide Fälle.
- **Geschützte Dateien:** PocketBase liefert sie nur mit gültigem Datei-Token aus und wendet dabei die `viewRule` an. Damit sieht nur der Besitzer seine Fotos. Fremde Konten und anonyme Abrufe bekommen keinen Inhalt; Go-Test und Smoke-Test prüfen das.
- **Go-Paket `backend/photos`** (in `main.go` registriert, `OnRecordCreateRequest`/`OnRecordUpdateRequest` für `body_photos`). Ob ein Konto verschlüsselt speichern muss, entscheidet dieselbe Funktion wie im Vault-Hook (`e2e_on` oder kein Bestandskonto, `freunde-e2e.md` 6.2). Sie wird aus `backend/vault` exportiert, damit die Regel nur einmal steht.
  1. **Unverschlüsselt** (nur Bestandskonto ohne `e2e_on`): `file` und `thumb` müssen JPEG sein (`image.DecodeConfig`, Format `jpeg`), mit Kanten ≤ 2048 px. Hat eine Datei APP1-Segmente mit „Exif\0\0“ oder XMP-Kennung oder ein APP13-Segment, antwortet der Server 400 „Foto enthält Metadaten“. Nach dem Prinzip „Verteidigung in der Tiefe“ wird abgewiesen, nicht still bereinigt. `enc` muss leer sein.
  2. **Verschlüsselt** (Konto muss verschlüsseln): `enc` ist Pflicht und hat einen gültigen Aufbau (Formprüfung wie `enc_*`, `kid` = `crypt.kid`). Dateien ohne `enc` oder mit JPEG-Kennung am Anfang weist der Server mit 400 „Fotos nur verschlüsselt“ ab. Den Inhalt kann er nicht prüfen; die Metadaten entfernt hier nur der Client (4).
  3. Höchstens **500 Fotos je Konto** (G), sonst 400.
  4. Beim Update dürfen `file` und `thumb` nicht ausgetauscht werden (G). Änderbar sind `date`, `pose` und bei verschlüsselten Fotos `enc` (Neueinpacken des Foto-Schlüssels, 3.5).
  5. Superuser im Dashboard sind ausgenommen (wie im Vault-Hook).

  Die Logs enthalten nur Anzahlen und Fehlerarten, keine Dateinamen und keine Pfade.
- **Speicherort:** lokaler PocketBase-Speicher `pb_data/storage/<collection>/<record>/`. Er liegt im bestehenden Volume `/docker/trainingslog/pb_data`, also ohne neue Infrastruktur und ohne Secret. PocketBase-Backups (Settings → Backups) enthalten die Fotos.
- **Speicherbedarf** (Schätzung, G): etwa 0,4 MB je Foto plus etwa 40 kB Vorschaubild; 3 Ansichten monatlich ergeben etwa 16 MB pro Jahr und Konto.

*Nachtrag Umsetzung P4-5 (5. 12. 2026, Protokoll `docs/protokoll/2026-12-05-koerper-p4-5.md`):* Migration `1797523200_body_photos.js` wie oben, Hook `backend/photos`. Aus `backend/vault` exportiert: `MustEncrypt` (die Regel aus 6.2), `Key` und `ValidPhotoEnc`. Für Fotos gilt `MustEncrypt` sofort, nicht erst mit `guardNewAccounts`/F-E4: Für Fotos gibt es keinen Klartext-Weg neuer Konten, der bis F-E4 offen bleiben müsste. Beim Ändern bleiben zusätzlich `client_id` (Teil der AAD), `width` und `height` sowie `iv_file`/`iv_thumb` im Umschlag gleich (G). Die Metadaten-Prüfung sucht auch in eingebetteten Bildern (ganze Datei, nicht nur der Kopf). Im Export stehen nur Metadaten (`id`, `date`, `pose`, `width`, `height`, `created`, `updated`, `encrypted`), die Dateien folgen mit „Alle Fotos sichern“ (F9). PocketBase löscht Dateien nach dem Commit im Hintergrund; `SweepOrphans` räumt beim Start Dateiordner ohne Datensatz weg.
- **Freunde:**
  - **Konto löschen** löscht Datensätze und Dateien über `cascadeDelete`. Der Go-Test in P4-5 prüft, dass nach `POST /api/account/delete` keine Datei unter `pb_data/storage` übrig bleibt. Das Sheet nennt „m Fortschrittsfotos“.
  - **Export-Allowlist:** `body_photos` mit `date`, `pose`, `width`, `height`, `created` und `encrypted: true|false`, ohne Dateien und ohne `enc`. Die Bilder sichert „Alle Fotos sichern“ (F9).
  - **Server-Sperre ohne Einwilligung A** (F6) gilt auch für `body_photos`.

#### 3.4.3 Oberfläche

Musterbuch `p-paket4` „Fortschrittsfotos“:
- Segment, Datenschutz-Callout mit Schloss, Raster 3 Spalten 3 : 4,
- Upload-Kachel (unbestimmter Ring statt Prozent, `loader-circle`), „wartet“,
- Kachel „+ Foto“ (`image-plus`), Vergleich mit Schieber, Lösch-Rückfrage.

Weitere Icons: `images` (Link-Zeile), `camera` (Leerzustand), `share` für „Sichern“ (G), `trash` für „Löschen“ (`trash-2` ist in 1.74.0 nur ein Alias ohne `.svelte`-Datei, wie `shield-alert`), `lock`. Bildflächen haben `--muted` als Platzhalterfarbe. Alle Ziele sind ≥ 44 px, `ui.spec.js` bekommt die Seite in allen Themes und Modi.

*Nachtrag Umsetzung P4-6 (5. 12. 2026, Protokoll `docs/protokoll/2026-12-05-koerper-p4-6.md`):* „+ Foto“ steht als **erste** Kachel (nicht als letzte), damit die einzige Primäraktion auch bei vielen Fotos ohne Scrollen sichtbar bleibt (Einfach-Leitlinie Ebene 1, `ersterblick.spec.js`). Statt des unbestimmten Rings zeigt die wartende Kachel ein statisches `cloud-upload` mit „lädt hoch“ bzw. „wartet“ (keine neuen Animationen in diesem Paket). Segment Raster | Vergleich steht unter dem Ansichts-Segment. „Alle Fotos sichern“ lädt je 10 Fotos und gibt sie mit einem eigenen Tipp weiter (das Teilen-Blatt braucht eine Nutzergeste), ohne Teilen-Unterstützung als Download. Die Seite steht nicht in `GUARDED_PATHS`: Eingaben gibt es nur in Sheets (die ein Neuladen ohnehin aufhalten), die Warteschlange liegt in IndexedDB, Server-Schreibzugriffe zählt `pendingWrites()`; während des Verkleinerns trägt die Seite `data-unsaved`. Ohne Einwilligung A anhalten und der Bildschirm „Datenschutz geändert“ kommen mit F6 (heute gibt es nur Bestandskonten ohne Einwilligungsfrage); bis dahin steht die Änderungsliste auf /datenschutz unter „Neu in Fassung 2“. `NSCameraUsageDescription` bleibt nach „Web zuerst, iOS danach“ eine Aufgabe der iOS-Phase vor dem ersten TestFlight-Build mit dieser Oberfläche.

**iPhone-App:** `Info.plist` bekommt `NSCameraUsageDescription` („Für Fortschrittsfotos. Sie bleiben an deinem Konto.“). Heute fehlt der Eintrag (nur Bluetooth und Health). Ohne ihn beendet iOS die App, sobald die Dateiauswahl die Kamera öffnet. Die Mediathek über die Systemauswahl braucht keine eigene Berechtigung.

#### 3.4.4 Fachliche Regeln

Keine. Die App wertet die Fotos nicht aus, vergleicht sie nicht automatisch und gibt keine Körperbewertung ab.

### 3.5 Fotos verschlüsselt (F8, P4-7)

Grundlage: `freunde-e2e.md` (DEK je Konto, AES-GCM 256, `kid`, AAD bindet an Konto und Feld, gesperrter Zustand 7.8, Fälle 7.7). Dieses Kapitel ergänzt nur die Fotos.

- **Wer:** Konten mit `e2e_on` und alle Nicht-Bestandskonten (gleiche Regel wie der Vault-Hook). Das Bestandskonto ohne `e2e_on` nutzt den unverschlüsselten Weg aus 3.4.
- **Umschlag je Foto (G):** Jedes Foto bekommt einen zufälligen Foto-Schlüssel (AES-GCM 256). `file` und `thumb` werden damit verschlüsselt (je eigener IV, AAD `tl|<uid>|photo|<client_id>|file` bzw. `…|thumb`). Der Foto-Schlüssel wird mit dem DEK eingepackt (AAD `tl|<uid>|photo|<client_id>|key`).
  - `enc = { v: 1, kid, wk: { iv, ct }, iv_file, iv_thumb, next? }`, hochgeladen mit `Content-Type application/octet-stream`.
  - Grund: Bei „Schlüssel neu erzeugen“ muss nur `enc.wk` neu eingepackt werden, keine Datei. Der Server muss deshalb nie einen Dateiaustausch erlauben.
- **Ansehen:** Blob holen (3.4.1), Foto-Schlüssel mit dem DEK auspacken, entschlüsseln, als Object-URL zeigen. Ein gesperrtes Gerät zeigt Kacheln mit `lock` und „Entsperren“ (wie `freunde-e2e.md` 7.8). Lässt sich ein Foto nicht entschlüsseln, zeigt die Kachel „Nicht mehr lesbar“ mit „Löschen“.
- **Neues Konto ohne eingerichtete Verschlüsselung** („Später“): Fotos bleiben in der Warteschlange und gehen erst nach dem Einrichten verschlüsselt hoch. Die Seite zeigt „Fotos werden erst nach dem Einrichten der Verschlüsselung gesichert.“ mit Link. Das Abmelden warnt wie bei den lokalen Angaben (`freunde-e2e.md` 7.10).
- **Bestandskonto schaltet Verschlüsselung ein:** Danach lädt der Client vorhandene unverschlüsselte Fotos im Hintergrund um. Je Foto: herunterladen, verschlüsseln, neu anlegen mit `client_id` `<alt>-e`, das alte löschen. Über die `client_id` ist der Ablauf wiederholbar, ein Abbruch erzeugt keine Dubletten. Bis dahin bleiben die alten Fotos lesbar. Die Fotos-Seite zeigt „Fotos werden verschlüsselt: x von y“. Neue unverschlüsselte Uploads lehnt der Server ab diesem Moment ab.
- **„Schlüssel neu erzeugen“ (`freunde-e2e.md` 7.7 b):** Vor dem Umschalten des Kontos schreibt der Client je Foto `enc.next = { kid: neu, wk }` (Batch, höchstens 100 je Anfrage). Nach dem erfolgreichen Update am Konto übernimmt er `next` in `wk`/`kid`. Beim Lesen gilt: Passt `kid` nicht, probiert die App `next`. Ein Abbruch ist dadurch unkritisch.
- **„Verschlüsselte Angaben zurücksetzen“ (7.7 c):** Verschlüsselte Fotos sind dann nicht mehr lesbar. Der Dialog nennt „und n Fortschrittsfotos“ und löscht sie vor dem Zurücksetzen. Scheitert das Löschen, bleiben sie als „Nicht mehr lesbar“ mit „Löschen“ stehen.
- **Was im Klartext bleibt:** `date`, `pose`, `width`, `height`, Dateigröße und Anzahl. Die Texte nennen das (4).
  - **Der Dateiname trägt nie Inhalt** (Nachtrag P4-5-Prüfung): Der Hook ersetzt Name und Originalnamen jeder hochgeladenen Datei durch `photo_<zufall>.jpg` bzw. `.bin`. Sonst stünden der Galeriename (z. B. Aufnahmezeit, Ort) im Datensatz und als `original-filename` in den `.attrs`-Dateien des Speichers und der Sicherungen. Der Client darf trotzdem einen neutralen Namen senden.
  - **Kein Präfix im Chiffrat:** Die Dateien sind reines AES-GCM-Chiffrat. Weil zufällige Bytes etwa jedes 2500. Mal wie eine bekannte Signatur aussehen (gzip, MP3, EXE …), haben `file`/`thumb` keine `mimeTypes`; der Server prüft Klartext selbst auf JPEG.
- **Export und „Alle Fotos sichern“:** entschlüsseln auf dem Gerät; ein gesperrtes Gerät muss erst entsperren.
- **Nachtrag P4-7 (Umsetzung, 5. 12. 2026):**
  - Der DEK aus `vault.js` hat nur `encrypt`/`decrypt`. Deshalb wird der Foto-Schlüssel als 32 Rohbytes mit AES-GCM verschlüsselt (48 Byte mit Tag, gleiche Länge wie `wrapKey`), nicht mit `wrapKey`. Code in `photoCrypt.js`, Testvektoren in `web/tests/fixtures/photo-vectors.json` (nur `node:crypto`), Go öffnet sie unabhängig (`TestPhotoVectors`).
  - Beginnt ein Chiffrat zufällig mit `FF D8 FF`, verschlüsselt der Client mit neuen IVs neu, weil der Hook es sonst als Klartext abweist.
  - `enc.next` bleibt beim Update mit der alten `kid`, denn der Hook verlangt die Kennung des Kontos. Übernommen wird es nach dem Update am Konto (`finishPhotoKeyChange`) bzw. beim nächsten Öffnen durch `convertPhotos`.
  - Der Link „Verschlüsselung einrichten“/„Entsperren“ zeigt auf `/einstellungen/sicherheit` (`VAULT_PATH`). Bis F-E4 die Seite baut, ist `VAULT_READY` aus und der Hinweis steht ohne Link. Aus demselben Grund fehlt im Hinweis des Bestandskontos noch „Verschlüsseln kannst du sie unter Einstellungen → Konto → Sicherheit.“ (`consentText.test.js`).
  - Den Dialog „Zurücksetzen“ baut F-E5. Er nutzt `countSealedPhotos`, `resetPhotosLine` und `deleteSealedPhotos`. Für „Schlüssel neu erzeugen“ nutzt er `preparePhotoKeyChange`/`finishPhotoKeyChange`.
  - Umladen bei 500 Fotos: Die verschlüsselte Fassung wartet auf dem Gerät, bis das Original gelöscht ist.
  - Nach der Prüfung (Protokoll `2026-12-05-koerper-p4-7.md`): Bis F-E4 sieht ein neues Konto ohne Verschlüsselung wie unter P4-6 nur den Hinweis, ohne Aufnahme und ohne Link-Zeile; sonst lägen Fotos ohne Ausweg nur auf dem Gerät. Ab `VAULT_READY` gilt die Link-Zeile für alle Konten (7.1). Die Texte nennen alles, was am Server lesbar bleibt (Datum, Ansicht, Bildmaße, Dateigröße, Anzahl, Zeitpunkt des Hochladens); der Wortlaut in Abschnitt 4 („Datum und Ansicht“) war enger als 3.5. „Später“ sagt „hochgeladen“ statt „gesichert“, weil „sichern“ für „Alle Fotos sichern“ steht.

---

## 4. Datenschutz

- **Aktivitäten:**
  - **Sichtbar:** nur für den Besitzer (API-Regeln).
  - **Wo sie hingehen:** nie in Mitteilungstexte außer der Minutensumme im Wochenrückblick (wie heutiges Cardio), nie nach Apple Health (A5), nie in externe Anfragen. Im CSV stehen sie als eigener Export der Person (wie Einheiten). `note` geht nicht ins CSV (wie bei Einheiten).
  - **Verschlüsselung:** Trainingsdaten wie `sessions` im Klartext (der Go-Wochenrückblick braucht Minuten, Art und Intensität); `note` wie `sessions.note` in E2E Stufe 2 (3.1.2).
- **`body_more`:**
  - **Schutz:** Kontodaten wie `body_log`. `users` liest nur der Besitzer (`TestUsersPrivate`). Bei Konten mit Verschlüsselung nur als `enc_body_more` am Server (3.2.2).
  - **Wo sie hingehen:** nie in Mitteilungen, lokale Mitteilungen, Apple Health oder Tipps. Im Körper-CSV als eigener Export. `scheduled.go` liest das Feld nicht (`push_test.go`).
- **Fotos:**
  - **Speicherort:** nur am eigenen Konto. Geschützte Dateifelder, Abruf nur mit kurzlebigem Token und nur durch den Besitzer. Bei Konten mit Verschlüsselung nur verschlüsselt (3.5).
  - **Metadaten:** Ortsdaten und alle anderen Metadaten entfernt der Client. Bei unverschlüsselten Dateien weist der Server Dateien mit Metadaten ab; bei verschlüsselten kann er das nicht prüfen.
  - **Wo sie nie hingehen:** Mitteilungen, CSV, Apple Health, Tipps, Datenexport (nur Metadaten, F9), externe Anfragen. Es gibt keinen Gerätecache für Server-Fotos (F7); der Service Worker lässt `/api` ohnehin aus (`service-worker.js:21`).
  - **Ehrlicher Hinweis** in der Disclosure „Wie werden Fotos gespeichert?“:
    - mit Verschlüsselung: „Fotos werden auf deinem Gerät verkleinert, ohne Standort- und Kameradaten gespeichert und verschlüsselt. Am Server von Trainingslog liegen sie nur verschlüsselt; Datum und Ansicht sind lesbar.“
    - ohne Verschlüsselung (Bestandskonto): „Fotos liegen verkleinert und ohne Standort- und Kameradaten am Server von Trainingslog, nur dein Konto kann sie abrufen. Server-Backups enthalten sie, bis das Backup ersetzt wird. Wer den Server betreibt, hat technisch Zugriff auf den Speicher. Verschlüsseln kannst du sie unter Einstellungen → Konto → Sicherheit.“

    Der Callout „Nur für dich sichtbar“ bleibt, weil er das Teilen meint.
  - **Abmelden, Kontowechsel und Konto löschen** löschen die lokale Warteschlange (3.4.1).
- **Datenschutzerklärung (Freunde 3.6/3.7):** P4-6 erhöht `POLICY_VERSION` einmal. Die Änderungsliste nennt neu Fortschrittsfotos (Speicherort, Verschlüsselung, Backups, „Alle Fotos sichern“ für die Übertragbarkeit) und zur Klarstellung Aktivitäten außerhalb des Studios (Kategorie Trainings) und eigene Messwerte (Kategorie Körperdaten). P4-1 und P4-3 ändern den Text nicht, weil beide unter schon genannte Kategorien fallen (G: eine Rückfrage statt drei). Die Kurztexte aus Freunde 6.3 nennen die Fotos bei „verschlüsselt“ und die Aktivitäts-Notiz bei „unverschlüsselt“; `consentText.test.js` prüft das mit.
- **Tests:**
  - `push.test.js`/`localNotify.test.js`: Mitteilungen enthalten keine Messwertnamen, keine Foto-Daten, keine Aktivitäts-Notizen.
  - `stats.test.js`: Das CSV enthält keine Notiz und kein `body_more.goal`.
  - `health.test.js`: Workouts nur aus Einheiten, nie aus Aktivitäten.
  - `push_test.go`: `scheduled.go` liest `body_photos`, `body_more` und `enc_body_more` nicht.
  - Go `photos_test.go`: Abruf durch fremde Konten und ohne Token liefert keinen Inhalt; Klartext-Foto bei neuem Konto → 400.

---

## 5. Alte Clients

- **`activities` und `body_photos`** sind neue Collections. Alte Clients (alte iPhone-App bis zum TestFlight-Update, alte Service-Worker-Stände) sehen sie nicht und brechen nicht.
  - Die **Wochen-Mitteilung** der alten iPhone-App rechnet lokal ohne Aktivitätsminuten. Bis zum Update weicht „Weiteres Cardio“ dort vom Web-Push ab, das ist hingenommen.
  - Der **Go-Wochenrückblick** wird mit dem Server ausgerollt.
- **`users.body_more`/`enc_body_more`** sind neue Felder; alte Clients ignorieren sie. Weil `body_log` unverändert bleibt, löscht ein alter Client keine eigenen Messwerte (genau deshalb das eigene Feld).
  - Ändert ein alter Client oder das Onboarding das Zielgewicht, setzt der neue Client den Start der Zwischenziele beim nächsten Öffnen neu (3.3.1).
  - Clients vor dem Freunde-Stand schreiben `body_more` nicht; der erweiterte Vault-Hook trifft sie deshalb nicht.
- **`users.profile`** bleibt unverändert, kein neuer Schlüssel. `saveProfile` schreibt nur bekannte Schlüssel (`profile.js:58`), ein neuer würde von alten Clients gelöscht.
- **Laufende Einheiten und Outbox-Einträge** älterer Stände sind unberührt. Die Aktivitäten haben eine eigene Warteschlange `tl-activity-outbox`, `tl-outbox` ändert sich nicht.
- **Cache `tl-stats`** älterer Stände hat kein `activities` → `[]`.
- **`sessions`, `cardio_logs`, `set_logs`**: keine Schemaänderung.
- **Migrationen:** nur neue Dateien mit `up`/`down`, keine bestehende geändert.
- **Musterbuch und CLAUDE.md:** Je PR werden „Datenmodell“, „Struktur“ und der Abschnitt „Körperdaten“ in CLAUDE.md nachgezogen. Der Satz „Fortschrittsfotos noch offen (Speicherort klären)“ wird durch den entschiedenen Speicherort ersetzt. Die E2E-Regel („Gesundheitsangaben … nur verschlüsselt in `enc_*`“) nennt danach `body_more` und die Fotos.

---

## 6. Entscheidungen

1. **Aktivitäten als eigene Collection `activities`, nicht als `sessions`** – entschieden (Empfehlung). Grund: Schulterwert-Mittel (Go und Tipp) würde durch Nullen verfälscht, Erinnerungen fielen weg, alte Clients zeigten „Ausdauertag“, und jeder Verbraucher von `buildEntries` bräuchte einen Filter (3.1.2).
2. **Aktivitäten zählen nie zum Wochen-Soll und nie als Zone 2** – entschieden (Empfehlung), A4.
3. **Aktivitäten zählen bei „Weitere Einheiten“ (Anzahl) und „Weiteres Cardio“/„gesamt“ (Minuten)** – entschieden (Empfehlung), wie im Musterbuch; ohne eigenes Diagramm-Segment (A8).
4. **Kein Schalter „Zählt als Ausdauer“**, stattdessen eine berechnete Zeile nach WHO-Intensität (MET ≥ 3, bei „Sonstiges“ relative Skala) – entschieden (Empfehlung). Grund: Die Regel ist belegt [6], und ein Schalter wäre eine zusätzliche Frage ohne Nutzen (Einfach-Leitlinie). Abweichung vom Musterbuch, das den Schalter zeigt.
5. **Anstrengende Minuten zählen 1 : 1** (G) – entschieden (Empfehlung), konservativ und gleich wie das Cardio im Studio. **Revidiert 15. 12. 2026:** zählen doppelt, siehe `ausdauer-anstrengend.md`.
6. **MET-Zuordnung je Art und Stufe** wie Tabelle 3.1.4, Strecke ohne Einfluss auf die kcal – entschieden (Empfehlung, G).
7. **Keine Aktivitäten nach Apple Health, kein Puls und keine Trainingslast je Aktivität** – entschieden (Empfehlung), A5–A7.
8. **Puls-Import aus Datei und HealthKit-Puls in der App verworfen** – entschieden (Empfehlung), P2/P3. Der Puls-Import ist damit durch #40 erledigt.
9. **Eigene Messwerte in `users.body_more`, nicht in `body_log`; Gewicht nie ausblendbar** – entschieden (Empfehlung). Höchstens 8 aktive (G), Einheiten cm, mm, kg, %, ohne; „/min“ verworfen (M4). Gewicht abweichend vom Musterbuch nicht ausblendbar, weil Ø 7 Tage, Profilgewicht (`profileFromLog`), kcal, BMI und Zwischenziele daran hängen.
10. **Zwischenziele alle 2 kg, Abstand ≥ 1 kg zu Start und Ziel, erreicht über „Ø 7 Tage“, bleiben erreicht, einmaliger Hinweis ohne Mitteilung** – entschieden (Empfehlung, G). Ohne Quelle gibt es keine Tempo-Empfehlung.
11. **Zielgewicht bleibt in `profile.goal_kg`**, Start und Gesehen-Liste in `body_more.goal` – entschieden (Empfehlung), alte Clients würden neue Profilschlüssel löschen.
12. **Speicherort der Fotos: Server von Trainingslog, PocketBase-Collection `body_photos` mit geschützten Dateifeldern im lokalen PocketBase-Speicher (Docker-Volume), ohne S3 und ohne iCloud** – entschieden (Empfehlung). Grund: geräteübergreifend, Backups über das bestehende PocketBase-Backup, keine neue Infrastruktur und kein Secret, Zugriff nur über Besitzerregel plus Datei-Token.
13. **Bildaufbereitung im Client:** lange Kante 1600 px, Vorschaubild 360 × 480, JPEG 0,85, Metadaten durch Neukodieren und `stripMetadata` entfernt, Prüfung `hasMetadata`. **Am Server:** unverschlüsselt nur JPEG ohne EXIF/XMP/IPTC, ≤ 3 MB, ≤ 2048 px; ≤ 500 Fotos je Konto; Dateien nicht austauschbar – entschieden (Empfehlung, Grenzwerte G).
14. **Offline:** Aufnahme in die IndexedDB-Warteschlange, Server-Fotos nur online ansehen, kein Gerätecache – entschieden (Empfehlung).
15. **Upload-Anzeige unbestimmt statt Prozent** – entschieden (Empfehlung), F5.
16. **Keine Vorschaubilder auf der Körper-Seite**, Fotos auf eigener Unterseite; Aktivitäten und Fotos auf Ebene 2 des Körper-Tabs – entschieden (Empfehlung, G, Privatsphäre im Studio und Einfach-Leitlinie Ebene 1).
17. **Löschen endgültig mit Rückfrage im selben Sheet, kein Rückgängig** – entschieden (Empfehlung), wie im Musterbuch.
18. **Fotos werden für Konten mit Verschlüsselung Ende-zu-Ende verschlüsselt** (Umschlag je Foto, 3.5); das Bestandskonto ohne `e2e_on` nutzt bis zum Einschalten den unverschlüsselten Weg – entschieden (Empfehlung). Grund: `freunde-e2e.md` 11 und der Vault-Hook verlangen es für neue Konten; der Umschlag erspart den Dateiaustausch bei neuem Schlüssel.
19. **Fotos nicht im JSON-Export, dafür Metadaten im Export und „Alle Fotos sichern“** – entschieden (Empfehlung), F9.
20. **Einordnung in die Paketreihenfolge:** nach Backlog-Plan (nicht im Repo), also nach #29, R1–R7, Einfach & Onboarding, Übungsmedien, Freunde und Paket 3, vor Paket 5+6 – entschieden (Empfehlung). Grund: Der Backlog ist der Auftrag des Nutzers. Freunde liefert Verschlüsselung, Export und Konto löschen, die P4 erweitert statt vorwegzunehmen. Paket 3 baut den Kalender offen für Aktivitäten (A19).
21. **Laufen-Icon:** eigene Läuferfigur „Laufen (draußen)“ aus `activityIcons.js` statt `person-standing` (Lucide 1.74.0 hat kein Lauf-Icon, `person-standing` ist schon der Tab „Körper“), KindIcon `outside` auf `--muted` – entschieden (Empfehlung, G; geändert in der Prüfung von P4-1).
22. **Vorschaubilder erzeugt der Client** (360 × 480), keine PocketBase-`thumbs` – entschieden (Empfehlung). Grund: Für verschlüsselte Dateien kann der Server keine erzeugen; ein Weg für beide Fälle.
23. **`body_more` ist ein geheimes Kontofeld** (`enc_body_more`) wie `body_log` – entschieden (Empfehlung). Grund: Körpermaße sind wie `body_log` eingestuft (`freunde-e2e.md` 2, „wahrscheinlich“ Gesundheitsdaten).
24. **Eine Erhöhung von `POLICY_VERSION` in P4-6** statt je PR – entschieden (Empfehlung, G), 4.

---

## 7. PR-Schnitte, Tests, Risiken, Abhängigkeiten

Vor jedem Commit laufen `npm run test:unit`, `npm run build` und `npm run test:e2e`, bei Backend-Änderungen zusätzlich `cd backend && go vet ./... && go test ./...`. Specs mit Kalenderdaten bekommen `timezoneId: 'Europe/Vienna'` und rechnen über `tests/helpers/clock.js`. Jeder PR zieht CLAUDE.md nach und trägt sich in `docs/protokoll.md` ein (laut Backlog-Plan, nicht im Repo).

### 7.1 Schnitte

| PR | Inhalt | Tests | Risiken |
|---|---|---|---|
| **P4-1 Aktivitäten erfassen** | Migration `activities` (Regeln, Indizes). `lib/activity.js` (rein: `ACTIVITY_TYPES`, `validateActivity`, `activityMet`, `countsForWho`, Texte). `energy.js` mit `OUTSIDE` und `activityEnergy`. `activityOutbox.js` (Warteschlange, Upload mit `client_id`, Änderung wartender Einträge, Halt ohne Einwilligung A). Seite `/koerper/aktivitaet` (`?neu`/`?id`/`?pending`). Körper-Abschnitt „Aktivitäten“ (Ebene 2), Zeilen in `/einheiten`, Auswahlkarte in Nachtragen Schritt 1. KindIcon `outside`. `account.js` (wartende Aktivitäten beim Abmelden). Freunde: Export-Allowlist, Sperre ohne A, Zähler im Lösch-Sheet. mock-api `activities`. Musterbuch-Block Puls-Import auf C′. | Unit `activity.test.js`: Prüfgrenzen, MET-Tabelle (Codes und Werte wie 3.1.4), `countsForWho` (Gehen leicht nein, Sonstiges leicht nein, alle anderen ja), `activityEnergy` (Bereich, ohne Profil null, Sonstiges null). Unit `account.test.js`: Warteschlange ist Kontodaten. Go `activities_test.go` gegen echte DB mit allen Migrationen: nur Besitzer liest, `user` nicht umschreibbar, anonym gesperrt, ohne Einwilligung A 403, Löschen eines Kontos löscht Aktivitäten. Go Export-Test (Allowlist = Schema). E2E `aktivitaet.spec.js`: erfassen online, offline mit „wartet“ und Upload nach „online“, kein Duplikat nach abgebrochenem Upload, bearbeiten, löschen mit Nachfrage, Liste in `/einheiten`, Verzweigung aus Nachtragen. `ui.spec.js` neue Seite, `ersterblick.spec.js` (Körper: eine Primäraktion trotz Abschnitt „Aktivitäten“). `whitespace.test.js` läuft mit. Smoke-Test: `activities` vorhanden, anonymes Anlegen 4xx. | Doppelte Upload-Logik neben `outbox.js` (bewusst getrennt, gleiche Muster). |
| **P4-2 Aktivitäten auswerten** | `stats.js`: `loadStatsData` lädt `activities`, `buildActivities`, `weekSummary(…, { activities })` → `outside`, `outsideCount`; `warm`/`total`/`bonus` mit Aktivitäten. Startseite (Art-Punkt), Auswertung (Kachel-Unterzeilen, Fläche „Weiteres Cardio“ mit Tooltip, Tabelle), Paket 3 Kalender/Tagesliste/Heatmap (A19). CSV-Zeilen und Spalten „Strecke km“, „Intensität“ am Ende. Go `scheduled.go` (Wochenrückblick). `localNotify.js` (Wochenrückblick). | Unit `stats.test.js`: Summen mit und ohne Aktivitäten, ohne Option byte-gleich, nicht zählende Aktivitäten nur in der Anzahl, wartende zählen mit, CSV-Kopf hinten erweitert und ohne Notiz. Unit `calendar.test.js` (Paket 3): Aktivitätstag, Heatmap-Minuten nur zählende. Unit `localNotify.test.js`: Text gleich wie Go. Go `push_test.go`: `WeeklyMessage` mit Aktivitätsminuten, eine Aktivität am Erinnerungstag hebt die Erinnerung nicht auf, Schulter-Ø unverändert. E2E `auswertung.spec.js` (Unterzeile, Tooltip), `zeitraum.spec.js` (Kalenderpunkt), `aktivitaet.spec.js` (Startseite „Weitere Einheiten“, geplanter Tag bleibt offen). | Die Regel steht zweimal (Go/JS); gemeinsame Testtabelle. Kalender-Punkt bei 360 px auf Lesbarkeit prüfen. |
| **P4-3 Eigene Messwerte** | Migration `users.body_more` + `users.enc_body_more`. `bodyMore.js` (userField mit `validMore`/`mergeMore`, `secret: true`). Seiteneffekt-Import in `+layout.svelte`. Vault-Hook und E2E-Abläufe um das Feld erweitert. Eintragen-Formular (eigene Felder, ausblenden, „Messwert hinzufügen“-Sheet). Bearbeiten-Sheet, Wert-Auswahl im Verlauf, Einträge-Zeile, Körper-CSV. Freunde-Export. | Unit `bodyMore.test.js`: Prüfung (Name doppelt auch gegen Standard, Bereich, ≤ 8 aktiv, `kg` nie in `hide`), `mergeMore` (zwei Geräte, Löschen eines Werts, `off` bleibt, `goal` vom Gerät mit Änderung), CSV-Spalten hinten. Unit `userField`-Tests: `body_more` verschlüsselt hoch/herunter, gesperrt wirft `set`. Unit `account.test.js`: `tl-body_more` ist Kontodaten. Go `vault_test.go`: Klartext-`body_more` bei neuem Konto → 400, `enc_body_more` Formfehler → 400, Einschalten mit `body_more: null` ok. Go `TestUsersPrivate` und `push_test.go`. E2E `messwerte.spec.js`: anlegen, eintragen, Feldfehler, ausblenden mit Rückgängig, Werte bleiben im Verlauf, Standardwert ausblenden und wieder zeigen, offline eintragen und Nachreichen, `body_log`-Request ohne unbekannten Schlüssel, Konto mit Verschlüsselung schickt nur `enc_body_more`. | Zwei Felder je Tag (`body_log`, `body_more.log`) müssen beim Löschen eines Tags beide geleert werden; Test dafür ist Pflicht. |
| **P4-4 Zwischenziele** | `body.js`: `GOAL_TOLERANCE` (falls nicht aus E5 vorhanden), `milestones`, `milestoneState`. Körper-Tab: Start setzen beim Speichern des Ziels, Abweichung erkennen, Ziel-Kachel-Unterzeile, Liste, `OkText` einmal. `LineChart`-Prop `marks`. | Unit `body.test.js`: Schritte (Abnehmen, Zunehmen; 82,4 → 76 ergibt 80, 78; 79,5 → 76 ergibt 78; Spanne < 2 kg ohne Zwischenziele; Abstand zu Start und Ziel), erreicht über Ø 7 Tage statt Einzelwert, bleibt erreicht, Prognose zum nächsten, `seen`. E2E `zwischenziele.spec.js` (Europe/Vienna): Ziel setzen → Liste, Linien im Diagramm (Beschriftung), Hinweis einmal und nicht nach Neuladen, Ziel durch fremden Stand geändert → neuer Start. | `goalForecast`-Verhalten darf sich nicht ändern; bestehende Tests müssen unverändert grün sein. |
| **P4-5 Fotos Server** | Migration `body_photos`. Go-Paket `backend/photos` (Hooks: beide Wege, Größe, Metadaten, Anzahl, Dateien nicht austauschbar), registriert in `main.go`; Entscheidungsfunktion aus `backend/vault` exportiert. Freunde: Export-Allowlist, Sperre ohne A. Smoke-Test in `image.yml`. | Go `photos_test.go` gegen echte DB mit allen Migrationen: Bestandskonto JPEG ohne Metadaten 200; mit EXIF-GPS 400; mit XMP 400; mit IPTC 400; PNG 400; > 3 MB 400; > 2048 px 400; 501. Foto 400; neues Konto JPEG 400, verschlüsselt mit gültigem `enc` 200, `enc` mit falschem `kid` 400; Update mit neuer Datei abgelehnt, Datum/Ansicht änderbar, `enc` nur bei verschlüsselten Fotos änderbar; fremdes Konto sieht nichts (Liste leer, Datei ohne Inhalt); Datei ohne Token liefert keinen Inhalt; Konto löschen (Freunde-Route) entfernt Datensätze und Dateien; Export enthält Metadaten ohne Dateien. `push_test.go`: `scheduled.go` liest `body_photos` nicht. Smoke-Test: Collection vorhanden, `file.protected = true` (Superuser-Token), anonymes Anlegen 4xx. | Hook-API von PocketBase 0.40.6 (Zugriff auf hochgeladene, noch nicht gespeicherte Dateien) im Test absichern. |
| **P4-6 Fotos App** | `photos.js` (Verkleinern, Vorschaubild, `stripMetadata`/`hasMetadata`, IndexedDB-Warteschlange, Upload, Abruf mit Token als Blob). Seite `/koerper/fotos` (Raster, Segment, Callout, Detail-Sheet mit Ändern/Sichern/Löschen, Vergleich mit Schieber, Leerzustand, offline, „Alle Fotos sichern“). Link-Zeile im Körper-Tab. `nav.js` (`SUB_PATHS`). `account.js` (`clearAccountData` löscht `tl-photos`, wartende Fotos beim Abmelden). `storageInfo.js`. `POLICY_VERSION` + Änderungsliste und Kurztexte (4). `Info.plist` `NSCameraUsageDescription`. mock-api `body_photos` (multipart) und `/api/files/token`. Bis P4-7 ist die Link-Zeile nur beim Bestandskonto ohne `e2e_on` sichtbar. | Unit `photos.test.js`: `stripMetadata`/`hasMetadata` mit erzeugten JPEG-Bytes (Exif, XMP, IPTC, ohne), Zielgrößen, Warteschlangen-Logik mit einem einfachen In-Memory-Adapter im Test (kein `fake-indexeddb` als Abhängigkeit). Unit `nav.test.js`: `/koerper/fotos` mit TabBar. Unit `consentText.test.js`. E2E `fotos.spec.js`: Testbild **mit** EXIF-GPS hochladen → hochgeladene Bytes ohne APP1 (im mock-api geprüft), Raster mit Token-Abruf, offline aufnehmen → „wartet“ → online → hochgeladen, kein Duplikat nach Abbruch, Vergleich per Tastatur (Pfeiltasten verschieben), Löschen mit Rückfrage, Kontowechsel löscht Warteschlange, keine Vorschaubilder auf `/koerper`, Policy-Bildschirm einmal. `ui.spec.js`: Touch-Ziele, kein horizontaler Scroll (360/390). `themeColor.test.js` läuft mit (keine Hex-Farben). | iOS-Eigenheiten (HEIC, Ausrichtung, sehr große Fotos, Speicherbereinigung von Safari) sind nur am Gerät prüfbar (8.1). Speicherbereinigung: Upload sofort versuchen, der Hinweis „wartet“ bleibt sichtbar. Sehr große Bilder (48 MP): Fehlermeldung statt Absturz, im Test mit 6000 × 8000 px in Chromium prüfen. Viele Object-URLs: beim Verlassen freigeben. |
| **P4-7 Fotos verschlüsselt** | `photos.js`: Umschlag je Foto (Foto-Schlüssel, `enc`, AAD), Entschlüsseln beim Ansehen, gesperrte und „Nicht mehr lesbar“-Kacheln, Warteschlange bei „Später“, Umladen nach dem Einschalten, `enc.next` bei „Schlüssel neu erzeugen“, Löschen beim Zurücksetzen. Link-Zeile für alle Konten. | Unit `photos.test.js`: Rundlauf verschlüsseln/entschlüsseln mit Test-DEK, falsche AAD (vertauschte `client_id`, `file`/`thumb`) → Fehler, `next` wird probiert, Umladen idempotent (`<alt>-e`). E2E `fotos-vault.spec.js` gegen mock-api mit Vault: neues Konto lädt nur `application/octet-stream` mit `enc` hoch, zweiter Kontext entsperrt und sieht das Bild, gesperrt zeigt `lock`, „Später“ hält das Foto lokal, Einschalten lädt alte Fotos um und löscht sie, Zurücksetzen löscht Fotos nach Rückfrage. | Speicher und Zeit beim Entschlüsseln vieler Vorschaubilder: nur sichtbare Kacheln. Abbruch beim Umladen: über `client_id` wiederholbar. |

**Reihenfolge:** P4-1 → P4-2; P4-3 → P4-4; P4-5 → P4-6 → P4-7. Die drei Stränge sind unabhängig. P4-5 kann vor P4-6 ausgerollt werden, die Collection bleibt dann ungenutzt.

### 7.2 Gemeinsame Prüfungen

- Kein Hex in neuen Komponenten (`themeColor.test.js`), nur Lucide-Icons mit eigener `.svelte`-Datei, keine Text-Glyphen.
- Leerraum an Block-Grenzen (`whitespace.test.js`).
- Svelte 5: `userField.get()` nur über `$state`-Spiegel mit `.on()` (bei geheimen Feldern mit `locked`). Vor `set` mit Daten aus `$state` kommt `$state.snapshot`. Kein Schreiben in `$state` beim Rendern; den `OkText`-Merker für Zwischenziele und den neuen Start schreibt nur `$effect`/`onMount`.
- Sheets über `BottomSheet.svelte`, Rückfragen über `ConfirmSheet` (R7) bzw. im selben Sheet, Aufklapp-Bereiche über `Disclosure.svelte`.
- Einfach-Leitlinie Ebene 1 auf `/koerper` und `/koerper/fotos` (`ersterblick.spec.js`).

### 7.3 Abhängigkeiten zu anderen Paketen

- **Redesign R1–R7:** P4 nutzt `Segment`, `ChoiceCard`, `Chip`, `SectionTitle`, `Message` (R2), Rollen-Tokens wie `--on-success`/`--primary-soft` (R1), Themes (R4), `ConfirmSheet`, Skelette und Leerzustände (R7).
- **#29 Plan aktualisieren:** Keine fachliche Wechselwirkung, weil Aktivitäten nicht in `buildEntries` landen. Technisch berührt P4-2 `stats.js` (`loadStatsData`), das #29 um `plan_trace` erweitert hat; das `fields`-Argument bleibt so.
- **Einfach & Onboarding (vor P4 gebaut):**
  - **E1:** Wortliste „Weitere Einheiten“/„Weiteres Cardio“ gilt auch für Aktivitäten; „Fehler erst nach Versuch“.
  - **E2:** CSV-Exporte unter Einstellungen → Daten; Profil-Link „Über dich“; Zielgewicht-Zeile im Trainingsprofil (3.3.1).
  - **E3:** Auswertung mit 2 Kacheln und Körper-Tab nach Daten. P4-2 hängt sich in die Unterzeilen ein (3.1.1), P4 legt neue Abschnitte auf Ebene 2.
  - **E5:** `GOAL_TOLERANCE`.
  - **E6:** liest `body_log` (Taille); Ausblenden in P4-3 ändert daran nichts.
  - **E7:** Onboarding schreibt `goal_kg` über `saveProfile`; der Zwischenziel-Start folgt über die Abweichungserkennung, E7 braucht keine Änderung.
  - **E9:** Nachtragen Schritt 1 bekommt die Auswahlkarte.
- **Freunde (vor P4 gebaut):** P4 erweitert, statt vorwegzunehmen:
  - Export-Allowlist: `activities` (P4-1), `body_more` (mit P4-4 eingeordnet; bei Verschlüsselung in P4-3 der entschlüsselte Inhalt), `body_photos` nur Metadaten (P4-5).
  - Server-Sperre ohne A: `activities`, `body_photos`.
  - Konto löschen: Zähler im Sheet; Dateien über `cascadeDelete`, Go-Test in P4-5; `clearAccountData` löscht `tl-photos`.
  - E2E Stufe 1: `body_more` als sechstes Feld (P4-3), Fotos (P4-7). E2E Stufe 2 (F-E6): `activities.note` gehört in ihren Umfang.
  - Datenschutzseite, Speicherliste, Kurztexte und `POLICY_VERSION` (P4-6).
  - Sichern über den Weg aus F0 (`ShareFile`).
- **Paket 3 (vor P4 gebaut):** P4-2 ergänzt Monatskalender, Tagesliste und Heatmap um Aktivitäten (A19 „sonst ergänzt P4-2 dies am offen gebauten Kalender“). Belastungskurve und Meilensteine bleiben ohne Aktivitäten (A7), kein Abzeichen für Gewicht (3.3.1).
- **Übungsmedien, Paket 5+6, Studio-Erkennung:** keine fachliche Wechselwirkung. Paket 5+6 baut „Ernährung“ in den Körper-Tab nach Einfach; P4 und P5+6 legen ihre Abschnitte beide auf Ebene 2.
- **Falls die Reihenfolge doch abweicht** (P4 vor Freunde oder vor Paket 3): Dann entfallen in P4 die Freunde-Erweiterungen und P4-7. Ohne Vault-Hook schreibt jedes Konto auf dem unverschlüsselten Weg. Die Punkte aus „Freunde (vor P4 gebaut)“ werden dann Pflichtumfang der Freunde-Schnitte F2 (Export, Löschen), F-E2/F-E3 (`body_more`, Fotos), F6 (Sperre, Policy). Vor F8 (Einladung) muss P4-7 gebaut sein. Paket 3 übernimmt A19 im Fall „P4 vor P3“ selbst.

---

## 8. Nutzerhandlungen (nur zwingende)

### 8.1 Gerätetest der Foto-Aufnahme am iPhone (nicht blockierend)

Die App funktioniert ohne diesen Test: Fotos lassen sich jederzeit über die Web-App aufnehmen. Der Test sichert die iOS-Eigenheiten ab, die CI nicht prüfen kann: Kamera-Berechtigung, HEIC, Ausrichtung, Metadaten nach dem Kodieren in Safari und Speicherbereinigung.

**A) Web-App** (Safari, zum Home-Bildschirm hinzugefügt), nach dem Ausrollen von P4-6:
1. Körper → „Fortschrittsfotos“ → „Erstes Foto“ → „Foto aufnehmen“ → im **Hochformat** fotografieren → Ansicht „Vorne“ → „Speichern“. Erwartet: Die Kachel erscheint aufrecht, nach kurzer Zeit ohne Ladering.
2. Dasselbe im **Querformat** und einmal über „Fotomediathek“ mit einem älteren Foto. Erwartet: Beide stehen richtig herum.
3. Flugmodus an → Foto aufnehmen → Kachel zeigt „wartet“ → Flugmodus aus → App öffnen. Erwartet: Das Foto wird hochgeladen, es gibt keine zweite Kachel.
4. Ein Foto antippen → „Sichern“ → in „Dateien“ sichern → dort Informationen anzeigen. Erwartet: kein Ort und kein Kameramodell in den Metadaten.

**B) iPhone-App** (TestFlight-Build mit P4-6): dieselben Schritte 1–3. Beim ersten „Foto aufnehmen“ fragt iOS nach dem Kamerazugriff, mit „Erlauben“ bestätigen. Erwartet: Die App stürzt nicht ab, die Fotos erscheinen wie in A.

**C) Nur wenn die Verschlüsselung am eigenen Konto eingeschaltet ist** (nach P4-7): Schritt 1 wiederholen, dann in einem zweiten Browser bzw. Gerät anmelden und entsperren. Erwartet: Das Foto erscheint dort erst nach dem Entsperren.

Weicht etwas ab, genügt eine Beschreibung des Schritts, der abweicht.

### 8.2 Übernommen aus #40 (nicht Teil dieses Pakets)

Der Gerätetest des Kurzbefehls „Trainingslog Puls“ steht weiter in `docs/kurzbefehl-puls.md` (Selbsttest, Schritt 4, und die Fragen am Ende). P4 ändert daran nichts.

### 8.3 Keine weiteren Handlungen

Es braucht keine Secrets, keine Server-Einstellung und keinen Speicher-Dienst: Die Fotos liegen im bestehenden PocketBase-Volume, das Backup über PocketBase gibt es schon. Die Verschlüsselung richtet jedes Konto selbst in der App ein (Freunde); P4 fügt dafür keine eigene Handlung hinzu.
