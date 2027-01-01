# Valo: Wochenplanung, Pause und Erinnerung neu denken

Stand 20. 12. 2026, 2. Fassung · **entschieden und gebaut** (Lukas 20. 12. 2026: „Ja bitte alles in Grün bauen“, Umsetzung siehe Abschnitt 12 und Protokoll `docs/protokoll/2026-12-20-wochenplan-pause.md`) · Skizzen im App-Stil (Studio dunkel, ein Fall: So., 20. 12., Plan Mo Kraft 16:00 · Mi Ausdauer 08:00 · Fr Kraft 16:00, Fr. 25. 12. Feiertag; nicht im Repo): 1 Plan-Tab, 2 Woche planen, 3 Termin verschieben, 4 Ziehen, 5–7 Pause, 8 Mitteilung und Einstellung, A und C als Alternativen. Gegenprüfung (20 Befunde) eingearbeitet.

## 1. Worum es geht

Lukas hat am 20. 12. vier Wünsche geäußert:

- Den Wochenplan „innovativer und cooler“ gestalten.
- „Pause einlegen“ ist unübersichtlich. Gewünscht sind zwei Vorschläge und ein eigener Zeitraum.
- Valo soll keine Pause für vergangene Zeiträume vorschlagen, wenn die Routinen gemacht wurden.
- Eine Erinnerung zum Planen der Woche, mit frei wählbarem Tag.

## 2. Ausgangslage

Geprüft wurden diese Stellen:

- Web: `PauseSheet.svelte`, `StreakSheet.svelte` (Verlauf), `progressField.js`, `routes/plan`, `routes/+page.svelte` (Start: Pause-Karte, `welcomeBack`, `startHints`), `WeekPlan`/`WeekStrip`/`DaySheet`, `schedule.js` (`once`), `today.js` (`weekSlots`, `catchUp`), `stats.js`, `records.js` (`weekStreak`), `notify.js`, `localNotify.js`, `weighRemind.js`
- Go: `slots.go` (`PausedWeek`, `slotOpen`), `scheduled.go`, `catchup.go`, `settings.go`, `weigh.go`
- Migration `push_jobs`

### Pause

- **B1 Beginn immer am Montag dieser Woche.** Am Sonntag, 20. 12., heißt „Diese Woche“ also „bis heute“. Eine solche Pause rettet nur noch die Serie. Sie löst aber die Wartezeit aus und sperrt damit eine Pause für die Feiertagswoche 21.–27. 12. Eine Pause ab nächster Woche, etwa für Urlaub oder die Feiertage, lässt sich gar nicht im Voraus einlegen.
- **B2 Fünf gleichwertige Kacheln** (Letzte Woche, Diese Woche, 2, 3, 4 Wochen):
  - Keine ist empfohlen.
  - Der Hauptknopf bleibt gesperrt, bis eine gewählt ist.
  - Es gibt nur ganze Wochen, höchstens 4, danach eine Woche Wartezeit.
- **B3 „Letzte Woche“** erscheint, wenn die Vorwoche weniger Kraft-Einheiten hatte als das Kraft-Soll (`lastMissed`).
  - Das Sheet sagt nicht, warum es die Wahl anbietet.
  - Mögliche Fehlerquellen:
    - **Alter Auswertungsstand:** Die Plan-Seite lädt den Auswertungsstand nicht neu. Start tut das bei jedem Öffnen, deshalb ist das eher selten.
    - **Kraft ohne Arbeitssatz:** Eine Kraft-Einheit ohne Arbeitssatz wird als Ausdauer gespeichert.
    - **Kurze Einheiten:** Einheiten unter 10 min ohne Satz zählen nicht.
    - **Anderes Gerät:** Die Einheit wartet noch in der Outbox eines anderen Geräts.
    - **Neues Konto:** Die Kontoerstellung wird nicht berücksichtigt; neue Konten sehen das Angebot schon in der zweiten Woche.
  - Ob eine davon im Bildschirmfoto zutraf, lässt sich von hier nicht prüfen (Frage am Ende).
- **B4 Wirkung zu schmal, teils widersprüchlich:**
  - Die Pause hält nur die Serie und die Trainingserinnerungen an.
  - Die Umplanen-Mitteilung und die Start-Zeile „… ausgefallen“ laufen in einer Pause weiter. Das widerspricht schon heute dem Sinn der Pause.
  - Soll, Wochenrückblick („Kraft 0/2“), „Plan aktualisieren“ und der Tipp `soll_missed` zählen weiter.

### Wochenplan

- **B5 Planen geht nur Tag für Tag:** Jeder Tag öffnet ein Sheet mit zwei Ebenen („Nur diese Woche“ / „Jede Woche“). Die Woche als Ganzes sieht man beim Planen nicht: weder Abstände noch Soll noch Feiertage.
- **B6 Nur die laufende Woche:** `once` hält je Plan-Eintrag genau eine Woche, die nächste lässt sich nicht vorplanen.
- **B7 Kein Anlass zum Planen:** Es gibt Erinnerungen an Termine und ans Umplanen, aber keine an die Wochenplanung.

## 3. Pause neu

### 3.1 Bedienung (Skizzen 5–7)

- Oben steht ein Satz, was die Pause tut.
- Darunter folgen **genau zwei Vorschläge**. Einer davon ist vorgewählt und trägt die Marke „Vorschlag“.
- Die Hauptaktion nennt den Zeitraum („PAUSE 21.12. BIS 27.12.“) und ist sofort aktiv.
- Die dritte Zeile **„Eigener Zeitraum“** (Ebene 2) öffnet einen Monatskalender:
  - Anfang tippen, Ende tippen.
  - Punkte markieren geplante Termine.
  - Unten steht „5 Termine pausiert: 3× Kraft, 2× Ausdauer“.
- Jeder Vorschlag nennt Datum und Anzahl der Termine. Ein Zeitraum ohne Termin wird nie vorgeschlagen.
- Wörter: „pausieren“, „pausiert“. Nicht „nachtragen“, das heißt in der App schon „Einheit nachtragen“. Nicht „ruhen“, das liegt zu nah an „Ruhetag“.
- Derselbe Ablauf ersetzt die eigene Wahl im Verlauf (`StreakSheet`), so gibt es eine Pause an einem Ort.

### 3.2 Welche zwei Vorschläge (alle (G), erste zutreffende Zeile gewinnt)

| Rang | Lage | Vorschlag 1 (vorgewählt) | Vorschlag 2 |
| --- | --- | --- | --- |
| 1 | Pause läuft | 1 Woche länger | Pause heute beenden |
| 2 | In den letzten 14 Tagen ist ein Pflicht-Krafttermin ausgefallen, außerhalb einer Pause (siehe 4) | Ausgefallenes pausieren (vom ersten ausgefallenen Tag bis gestern bzw. Sonntag) | Ab heute 1 Woche |
| 3 | Mo–Do, diese Woche noch offene Termine | Rest dieser Woche (heute bis So.) | Rest dieser und nächste Woche |
| 4 | Fr–So oder diese Woche erledigt | Nächste Woche | 2 Wochen ab Montag |

Zwischen 15. 12. und 6. 1. ersetzt **„Über die Feiertage“** in den Zeilen 3 und 4 den Vorschlag 2. Der Zeitraum geht vom Beginn von Vorschlag 1 bis zum Sonntag nach dem 6. 1.

Beispiel heute (So., 20. 12., Plan Mo Kraft · Mi Ausdauer · Fr Kraft, diese Woche erledigt): „Nächste Woche, 21.–27. 12., 3 Termine“ und „Über die Feiertage, 21. 12.–10. 1., 9 Termine“.

### 3.3 Regeln (alle (G))

- **Zeitraum:**
  - Auf den Tag genau.
  - Beginn ab heute oder bis 8 Wochen im Voraus.
  - Rückwirkend höchstens 14 Tage.
  - Länge höchstens 8 Wochen, bisher 4.
  - Mehrere geplante Pausen sind erlaubt, solange sie sich nicht überschneiden.
- **Wirkung (Revision von „Die Pause wirkt nur auf die Serie“, Grund B4):**
  - Für pausierte Termine kommt keine Erinnerung, keine Umplanen-Mitteilung und keine Start-Zeile „ausgefallen“.
  - Das Kraft-Soll der Woche sinkt um die pausierten Pflicht-Krafttermine, mindestens auf 0.
  - Ausdauer: Das Soll sinkt um die geplanten Minuten der pausierten Ausdauer-Termine (D2).
  - Der Wochenrückblick schreibt „Pause“ statt „Kraft 0/2“. „Plan aktualisieren“ und `soll_missed` überspringen pausierte Wochen.
- **Fest beim Anlegen:** Die Abzüge je Woche werden beim Anlegen eingefroren (siehe 3.4). Eine spätere Planänderung ändert vergangene Wochen dadurch nicht rückwirkend. Das schützt Serie, Meilensteine, Monatsaufgabe und „Dein Jahr“.
- **Serie:**
  - Bleibt ein Rest-Soll, zählt die Woche gegen dieses Rest-Soll.
  - Eine Woche mit Rest-Soll 0 ist neutral: Sie bricht die Serie nicht und zählt nicht mit, auch wenn trainiert wurde. Das ist eine Revision von „wird ihr Soll trotzdem erfüllt, zählt sie mit“.
  - Damit wächst eine Dauerpause die Serie nicht, und die **Wartezeit kann entfallen** (D3).
- ~~Wie bisher gibt es kein Feld für den Grund, denn „krank“ wäre eine Gesundheitsangabe.~~ **Revision 22. 12. 2026:** Ein freiwilliger Grund ist möglich, verschlüsselt und nur mit Einwilligung a2 (Abschnitt 3.5).
- **Sichtbarkeit:**
  - In der Wochenleiste (Start, „Nächste Woche“) liegen pausierte Tage seit 30. 12. 2026 auf einem durchgehenden Band, offen am Rand, wenn die Pause über die Woche hinausgeht (vorher gestreifte Kreise). Tagesliste und Kalender bleiben gestreift.
  - Die Start-Karte (bis 30. 12. 2026 „Pause bis …“) heißt „Noch n Tage Pause“ bzw. „Letzter Pausentag“: Foto, ein Strich je Tag (ab 22 Tagen ein Balken), „Danach geht’s weiter“ mit dem ersten Termin nach der Pause, „Pause heute beenden“; was eine Pause bewirkt, steht hinter dem Info-Knopf.
  - Seit 22. 12. 2026 auch in Verlauf ▸ Einheiten (Abschnitt 3.5).

### 3.5 Grund der Pause und Pause im Verlauf (22. 12. 2026)

Anlass: Lukas war krank und wollte das in Valo eintragen und später sehen können. Bis dahin stand die Pause nur auf Start, in der Wochenleiste, in der Zeile „Serie“ im Verlauf ▸ Überblick und im Wochenrückblick, nicht in Verlauf ▸ Einheiten. Skizzen A, B, C in den Projektdateien `pausengrund-2026-12-22/`; Lukas wählte **B** („Grund verschlüsselt am Konto“).

- **Grund (G):** Chips „Grund (freiwillig)“ im Pausen-Sheet: Krank · Urlaub · Viel los · Anderes, einer oder keiner, ein zweiter Tipp nimmt die Wahl zurück. Kein Freitext (er könnte Diagnosen enthalten).
  - Bei einer neuen und bei einer verlängerten Pause; „Pause beenden“ behält den Grund, „Geplante Pause löschen“ löscht ihn.
  - Nachtragen und ändern: Zeile der Pause in Verlauf ▸ Einheiten antippen, Sheet „Grund der Pause“ (Wahl gilt sofort, „Rückgängig“ im Sheet).
- **Speicher:** eigenes Kontofeld `users.break_notes` `{ "<Beginn>": "krank" | "urlaub" | "viel" | "anders" }`, geheim (`enc_break_notes`), **nie als Klartext am Server**, auch bei Bestandskonten ohne Verschlüsselung (`encryptedOnly`; der Hook `backend/vault` weist Klartext immer ab). Ohne eingerichtete Verschlüsselung bleibt der Grund auf dem Gerät; das Sheet sagt das, die Einstellungen zeigen „Aus · Pausengründe nur auf diesem Gerät“. Nicht in `progress`, weil `progress` Klartext ist und alte Clients es mitschreiben.
- **Einwilligung:** Der Grund kann eine Gesundheitsangabe sein. Text a1 nennt Pausen nicht; neuer Text **a2** nennt „Pausen mit freiwilligem Grund wie „krank““, Datenschutz-Fassung 19, die App fragt einmal neu. Chips nur mit Einwilligung A im Text a2 (`reasonAllowed`), sonst ein Satz mit „Einwilligung ansehen“. Einschätzung, keine Rechtsberatung.
- **Nie nach außen:** nicht in Mitteilungen, Push, CSV, Health oder Wochenrückblick (Tests `breakNotes.test.js`, `push_test.go`).
- **Verlauf ▸ Einheiten:** begonnene Pausen als gestreifte Zeile zwischen den Einheiten (Titel Grund bzw. „Pause“, Zeitraum, „2× Kraft pausiert · Serie bleibt“), nur unter „Alle Routinen“; im Kalender gestreifte Tage, der Tag nennt den Grund.
- **Start:** Die Pause-Karte nennt den Grund statt „Pause“ über dem Titel, bei „Krank“ mit „Gute Besserung.“, bei „Urlaub“ mit „Schönen Urlaub.“.
- **Verlauf ▸ Überblick (31. 12. 2026):** Hat die laufende Woche wegen der Pause kein Soll, zeigt „Diese Woche“ dieselbe Zeile und denselben Balken wie Start, ohne Grund; Kennzahlen nur, wenn trotzdem etwas gemacht wurde.
- **Alte Clients:** kennen `break_notes` nicht und lassen es stehen; ältere Exporte und Sicherungen enthalten nur `enc_break_notes`.
- iOS: gleicher Build in WKWebView, nur Chips, Sheet und CSS; kein natives Gegenstück nötig.

### 3.4 Daten und alte Clients

- **Neuer Schlüssel:** `users.progress.breaks: [{ from, to, at, off: { "<Montag>": { kraft, zone2 } } }]`.
  - `off` enthält die eingefrorenen Abzüge.
  - Alte Clients behalten unbekannte Schlüssel.
  - Ein tagesgenauer Eintrag direkt in `pauses` würde von ihnen verworfen und beim nächsten Schreiben gelöscht.
- **Abgleich:** `breaks` braucht einen eigenen Abgleich je `from` und `at` wie `pauses` (`mergeProgress`) und ein eigenes Rückgängig.
- **Spiegel für alte Clients:** Deckt eine Pause ganze Wochen Mo–So ab, schreibt Valo diese Wochen zusätzlich in `pauses`. Jeder Spiegeleintrag ist höchstens 4 Wochen lang, sonst verwirft ihn ein alter Client. Damit sehen alte Clients die Serie bei vollen Wochen richtig.
- **Go:**
  - `PausedWeek` wird zu `PausedDay` und liest `breaks` und `pauses`.
  - Diese Funktion nutzen `slotOpen`, `catchUp` (neu: still in einer Pause) und der Wochenrückblick.
  - Tests in `slots_test.go`, `push_test.go` und `once_test.go`.
- **Alte iPhone-App:** Bis zum TestFlight-Update erinnert sie bei angebrochenen Pausenwochen weiter. Volle Wochen sieht sie über den Spiegel. Das wird hingenommen.

## 4. Vergangene Zeiträume nur bei echtem Ausfall

Zur Frage, ob Valo erkennt, dass die Routinen gemacht wurden: teilweise. Heute zählt Valo nur die Kraft-Einheiten der Vorwoche gegen das Kraft-Soll, ohne den Grund zu nennen. Neu:

- **Was als ausgefallen gilt:**
  - Gezählt werden nur **Pflicht-Krafttermine**, denn nur sie gefährden die Serie. Ausdauer- und Bonus-Termine zählen nicht.
  - Ein Termin gilt als ausgefallen, wenn ihn keine zählende Einheit erledigt hat, auch nicht nachgeholt oder vorgezogen (Termin-Modell).
- **Zeitraum:** Geprüft werden die letzten 14 Tage, also auch die vergangenen Tage dieser Woche, nicht nur die Vorwoche.
- **Grundlage:** Für die laufende Woche gilt das Termin-Modell mit dem heutigen Plan. Für frühere Wochen zählt Valo gegen `goal_log`, weil der Plan keinen Verlauf hat.
- **Datenstand:**
  - Mit Netz lädt Valo beim Öffnen des Sheets den Auswertungsstand neu.
  - Ohne Netz bietet es den Vorschlag nur an, wenn der lokale Stand jünger ist als der letzte fragliche Tag.
  - Die Outbox zählt immer mit.
  - Tage vor der Kontoerstellung zählen nie.
- **Anzeige:** Der Vorschlag „Ausgefallenes pausieren“ nennt die Tage („Mo., 14.12. und Fr., 18.12. ausgefallen“). Ist nichts ausgefallen, schlägt Valo nur Zeiträume ab heute vor (P3).
- **Auf Start:** Sind seit mindestens 7 Tagen alle Pflicht-Krafttermine ausgefallen, fragt ein Hinweis „Länger nicht da? Als Pause eintragen“. Er erscheint im Hinweisplatz `startHints`, wo immer nur einer sichtbar ist, und ist ohne Vorwurf formuliert.

## 5. Wochenplanung neu

Drei Richtungen als Skizzen:

- **A · Wochenbrett zum Ziehen**
  - Die Woche ist eine Liste der sieben Tage, die Routinen liegen als Steine in einer Ablage unten. Man hält einen Stein und zieht ihn auf einen Tag.
  - Oben füllt sich der Soll-Ring, zwischen Krafttagen steht „1 Tag Erholung“ (G).
  - Das ist sehr direkt, braucht aber eine gute Ziehgeste und eine Alternative für die Tastatur.
- **B · Wochen-Ritual, geführt**
  - Eine ganze Seite „Deine neue Woche“ mit Stockfoto oben und dem Rückblick in einem Satz im Trainer-Ton.
  - Darunter die Wahl der Wochenart (Wie immer · Wenig Zeit · Feiertage · Pause), dann die Termine mit Hinweisen (Feiertag, wenig Erholung (G)), dann „WOCHE FESTLEGEN“ (Verb und Gegenstand wie bei allen Bestätigungen).
  - Ein Termin lässt sich antippen und für diese Woche verschieben.
  - Das passt am besten zur Erinnerung und zum Trainer-Gedanken.
- **C · Wochenkalender mit Dauer**
  - Eine Wochenansicht wie im iPhone-Kalender, die Blöcke zeigen die geschätzte Dauer. Ziehen ändert Tag und Uhrzeit.
  - Das sieht am meisten nach Kalender aus, ist auf 390 px aber eng, und die genaue Uhrzeit ist selten die eigentliche Frage.

**Empfehlung: B als Ritual zum Wochenwechsel, dazu Ziehen in der bestehenden Wochenleiste (W1)** für spontane Änderungen. Das Tag-Sheet bleibt für „Jede Woche“.

Regeln für B (alle (G)):

- **Einstiege:**
  - Die Mitteilung „Woche planen“ bzw. der Wochenrückblick (Abschnitt 6).
  - Auf Start ab Freitag der Hinweis „Nächste Woche planen“ im Hinweisplatz `startHints`.
  - Im Tab Plan (Skizze 1) steht unter „Diese Woche“ ab Freitag eine zweite Leiste „Nächste Woche“ in gleicher Form, mit Feiertags-Hinweis und dem Outline-Knopf „Woche planen“ (nicht `--primary`). Mo–Do bleibt sie zu, dann steht dort nur der Textknopf „Nächste Woche planen“. Plan-Check und „Plan aktualisieren“ rücken darunter; Ebene 1 hat damit höchstens zwei Karten.
  - Zeichen in beiden Leisten wie heute: gestrichelt = geplant, gefüllt = erledigt, roter Ring = Feiertag (neu), gestreift = pausiert (neu; seit 30. 12. 2026 ein Band).
- **Wochenarten:** Sie wirken nur auf die eine Woche.
  - „Wenig Zeit“ setzt je Termin ein Zeitbudget, der Termin startet dann gekürzt wie „Wenig Zeit?“.
  - „Feiertage“ schlägt für Termine an Feiertagen den nächsten freien Tag vor.
  - „Pause“ öffnet das Pause-Sheet mit dieser Woche vorgewählt.
- „Woche festlegen“ speichert die Änderungen der Woche und merkt sie als geplant. Danach entfallen Erinnerung und Start-Hinweis.
- Ein Stockfoto ist erlaubt, weil das Ritual eine ganze Seite ist, kein Sheet, und die Hauptaktion fest unten sichtbar bleibt. Es folgt den Regeln aus `stockPhotos.js`.
- **Daten:**
  - `once` hält nur eine Woche je Eintrag. Neu kommt das Feld `ahead: [{ week, day?, skip?, budget? }]` in den Plan-Eintrag, additiv.
  - Go muss es in `planIn` als `json.RawMessage` lesen und in `PlanDay`/`DayIn`/`weekPlan` auswerten, sonst kommen in einer vorgeplanten Woche falsche Erinnerungen.
  - Alte Clients ignorieren `ahead` und zeigen die Woche wie den normalen Plan. Die Erinnerung des Servers stimmt dann trotzdem.
  - `budget` ist neu ein gespeicherter Wert. Die Regel „Zeitbudget: kein DB-Feld“ in `fachliches.md` wird dafür ergänzt.
  - Der Merker „Woche festgelegt“ liegt in `users.plan_remind.done` (Montag, siehe 6).

## 6. Erinnerung „Woche planen“ (Skizze 8)

- **Einstellung:** In Einstellungen › Mitteilungen gibt es den Schalter „Woche planen“ mit „Wann“ als Segment: „Mit dem Rückblick“ (Vorgabe) oder „Eigener Tag“ (dann Sa · So · Mo und Uhrzeit).
  - **Mit dem Rückblick:** keine zweite Mitteilung. Der Wochenrückblick (So. 19:00, 📊) bekommt den Satz „Tippen, um KW 52 zu planen.“ angehängt und öffnet das Ritual (`/plan/woche`) statt Verlauf. Ist der Rückblick aus, kommt die eigene Mitteilung zur selben Zeit.
  - **Eigener Tag:** eine eigene Mitteilung der Art „Plan“.
  - Die Vorgabe für Bestandskonten und neue Konten ist offen (D4).
- **Text (nach `wording.md`: T1, Emoji nur am Anfang des Titels und fest je Art, Titel höchstens 5 Wörter, Wahl fest je Datum, Server und App gleich):**
  - Emoji 🗓️: Die Art „Plan“ umfasst Umplanen und Woche planen, beide sind Planungsanstöße. So bleibt der freigegebene Emoji-Satz unverändert.
  - Fassungen: „🗓️ Deine Woche planen?“ · „Mo Kraft · Mi Ausdauer · Fr Kraft. Passt das? Tippen zum Planen.“ | „🗓️ Neue Woche, KW {kw}“ · „{n} Termine stehen bereit. Kurz prüfen, dann läuft die Woche.“ | „🗓️ Dein Plan für KW {kw}“ · „{tage}. Tippen, um die Woche festzulegen.“
  - Rückblick mit Anhang, z. B. „📊 Volle Woche! KW 51“ · „Alles abgeliefert: Kraft 2/2 · Ausdauer 76/76 min. Tippen, um KW 52 zu planen.“
  - Der Text nennt nur Art und Tag, keine Gesundheitsangaben und kein Profil. Verbotsliste (z. B. „verpasst“) gilt.
- **Still bleibt sie:**
  - wenn die Woche schon festgelegt ist,
  - wenn die Woche ganz pausiert ist.
  - In der letzten Pausenwoche kommt dieselbe Art: „🗓️ Pause endet Sonntag“ · „Ab Montag gilt wieder dein Plan. Tippen zum Planen.“
- **Speicherort:** ein eigenes Kontofeld `users.plan_remind { on, day, time, done }` nach dem Vorbild von `weigh_remind`, nicht in `users.notify`. Dort würde `saveNotify` den Wert bei jeder Änderung löschen. Dazu kommen:
  - eine Migration,
  - ein `userField` mit Import in `+layout.svelte`,
  - ein Eintrag in `storageInfo.js`,
  - die Export-Allowlist in `export.go`,
  - in Go ein toleranter Parser.
- **Versand:**
  - Web Push als Job-Art `reminder` mit Ref `plan|<Montag>` wie beim Umplanen. So braucht `push_jobs.kind` keine Migration.
  - Die Texte stehen an drei Stellen gleich: `texts.go`, `notifyText.js`, `messages.json`.
  - In der App über `planNotifications` in `localNotify.js`.

## 7. Weitere Vorschläge

1. **W1 Ziehen in der Wochenleiste** (empfohlen)
   - Einen Termin halten und auf einen anderen Tag ziehen heißt „nur diese Woche verschieben“, mit Haptik und 5 s Rückgängig. (Revision K3, 20. 12. 2026: am Griff der Tagesliste im Plan-Tab, ohne Halten; Start ohne Ziehen.)
   - Ohne Ziehen bleibt das Tag-Sheet der Weg, auch für die Tastatur.
2. **W2 Feiertage kennen** (empfohlen)
   - Österreichische Feiertage rechnet Valo selbst aus, ohne externe Anfrage; Ostern ergibt sich aus einer Formel.
   - Termine an Feiertagen sind in der Leiste und im Ritual markiert, mit einem Vorschlag zum Verschieben.
   - Daraus kommt auch „Über die Feiertage“ in der Pause.
3. **W3 Wiedereinstieg nach der Pause**
   - Nach mindestens 2 Wochen Pause bietet die erste Einheit „Leichter einsteigen?“ an: eine Stufe zurück bzw. ein Satz weniger, abwählbar.
   - Das ist allgemeines Trainingswissen und fachlich nicht geprüft. Gebaut wird es nur mit einer Quelle aus `sources.js` oder als (F) gekennzeichnet.
4. **W4 Pause endet morgen** (empfohlen)
   - Am Vortag kommt um 18:00 die Mitteilung „🏋️ Morgen geht's weiter: Ganzkörper A um 16:00“.
   - Sie gehört zur Trainingserinnerung und hat deren Schalter und Emoji.
5. **W5 Uhrzeit lernen**
   - Weicht die echte Startzeit in mindestens 4 Einheiten um mehr als 45 min von der Planzeit ab, fragt das Ritual: „Meist startest du um 17:30. Planzeit ändern?“ (G)
   - Gebaut am 1. 1. 2027 (Lukas „1 A“): am Termin „Montags startest du meist um 17:30.“, „Immer 17:30“ oder „So lassen“.
6. **W6 Termine im Kalender**
   - Die geplante Woche lässt sich als `.ics` herunterladen, mit Routinenname, Uhrzeit und geschätzter Dauer, ohne Gesundheitsangaben.
   - Ein Kalender-Abo bräuchte einen geheimen Link zum Server und kommt später.
   - Ob das Teilen in der iPhone-App geht, ist noch offen.
   - Andere Richtung gebaut am 1. 1. 2027 (Lukas „2 B, 3 A“): Die iPhone-App liest belegte Zeiten und schlägt freie vor. Das Herunterladen als `.ics` und ein Abo hat Lukas nicht gewählt.
7. **W7 Wochenmuster**
   - Eine abweichende Woche lässt sich als Muster merken und später mit einem Tipp anwenden, z. B. „Urlaub mit Hotel-Gym“.
   - Erst, wenn das Ritual sitzt.

## 8. iOS

- Alles wird in der Web-App gebaut, die iPhone-App nutzt denselben Build in WKWebView.
- **Ziehen:** braucht `touch-action` und Pointer Events, beides geht in WebKit.
- **Erinnerung:** läuft in der App als lokale Mitteilung über das bestehende Plugin, ohne neuen nativen Teil.
- **`.ics` (W6):** In WKWebView ist ein Download nicht selbstverständlich. Gegebenenfalls geht es über das Teilen-Blatt; das wird in der iOS-Phase geprüft.
- Für die alte App bis zum TestFlight-Update gelten 3.4 und 5.

## 9. Folgen (mitzuziehen)

- **Web:**
  - Pause: `PauseSheet.svelte`, `StreakSheet.svelte`, `routes/verlauf`, `routes/plan`, `routes/+page.svelte` (Pause-Karte, `welcomeBack`, `startHints`)
  - Woche: `WeekStrip`/`WeekPlan`/`DaySheet`, `schedule.js` (`ahead`), `today.js` (`catchUp` still in Pause)
  - Zählen: `stats.js` (Soll mit Abzügen), `records.js` (`weekStreak`), `milestones.js`, `monthStats.js`, `yearReview.js`, `einheit/+page.svelte` (`pausedOf`), `SessionSummary.svelte`, `planupdate.js`, `tips.js` (`soll_missed`)
  - Mitteilungen und Kontofelder: `notify.js`, `localNotify.js` (Erinnerung, Umplanen, Planen), Einstellungen › Mitteilungen, neues `userField` mit `storageInfo.js`
- **Go:** `slots.go`, `settings.go`, `scheduled.go`, `catchup.go`, Wochenrückblick, `texts.go`, `messages.json`, neues `plan_remind` (nach `weigh.go`), `export.go`; Migration für `users.plan_remind`
- **Doku:**
  - `fachliches.md`: Serie pausieren (inkl. Korrektur „Erinnerungen bleiben unverändert“, die schon heute nicht stimmt), Woche umplanen, Zeitbudget, Benachrichtigungen
  - `struktur-*.md`, `datenmodell.md` (`breaks`, `ahead`, `plan_remind`), `wording.md` (neue Stellen, Art „Plan“ mit 🗓️)
  - Wortliste („pausieren“, „Woche planen“), `docs/pruefkatalog.md`, Atlas-Bilder
- **Tests:**
  - Unit: Rangfolge der Vorschläge, Tagespausen, eingefrorene Abzüge, Abgleich mit alten Clients, Spiegel ≤ 4 Wochen
  - Go: `slots`, `once`, `push`
  - E2E: `ersterblick`, Pause, Ritual
  - Mitteilungstexte

## 10. Pakete

- **WP1 Pause neu** (Abschnitte 3 und 4): Sheet, Tagespausen, Wirkung aufs Soll, Erkennung mit frischem Stand, Umplanen still in der Pause
- **WP2 Erinnerung „Woche planen“** (Abschnitt 6), Vorgabe im Wochenrückblick
- **WP3 Wochen-Ritual** (Abschnitt 5, Variante B) mit `ahead` und Feiertagen (W2)
- **WP4 Ziehen in der Wochenleiste** (W1); Revision 20. 12. nachmittags: im Plan-Tab als Tagesliste mit Griff (K3, `WeekAgenda`), Start ohne Ziehen
- **WP5 nach Wahl:** W3–W7

## 11. Entscheidungen

Lukas, 20. 12. 2026: „Es gefällt mir alles gut“, nach der Ampel-Übersicht „Ja bitte alles in Grün bauen“.

- **D1 Wochenplanung:** B (Wochen-Ritual) + Ziehen. A „Wochenbrett“ und C „Kalender“ bleiben im Backlog (gelb).
- **D2 Pause und Soll (Revision):** ja, pausierte Termine fallen aus dem Soll und dem Rückblick, Ausdauer anteilig.
- **D3 Länge und Wartezeit (Revision):** ja, bis 8 Wochen, keine Wartezeit, voll pausierte Wochen neutral für die Serie.
- **D4 Erinnerung:** Vorgabe an, „Mit dem Rückblick“ (So. 19:00, eine Mitteilung), eigener Tag wählbar.
- **D5 Weitere Vorschläge:** W1 (Ziehen), W2 (Feiertage), W4 („Morgen geht’s weiter“) gebaut; W3 nur mit Quelle, W5 und der Blick in den Kalender seit 1. 1. 2027 gebaut, W7 später (Backlog).
- Nicht gewollt: das alte Pausen-Sheet, eine zweite eigene Sonntags-Mitteilung, ein neues Emoji 📝, W3 ohne Quelle, das Wort „nachtragen“ für eine Pause.

## 12. Umsetzung (20. 12. 2026)

- Route `/plan/woche` statt `/plan?woche` (eigene Seite mit Speicherleiste, in `GUARDED_PATHS`).
- W4 heißt wie in der freigegebenen Ansicht „🏋️ Morgen geht’s weiter“ bzw. 🏃 bei Ausdauer und gehört zur Trainingserinnerung (deren Schalter, 18:00 am letzten Pausentag, nur mit Pflicht-Termin am Folgetag).
- „Wenig Zeit“ speichert das Zeitbudget je Termin der Woche (`ahead[].budget`); Start nennt es („diese Woche 45 min“) und startet gekürzt.
- Die Leiste „Nächste Woche“ im Plan-Tab ist nur zum Ansehen (ein Knopf „Woche planen“ darunter), gezogen wird in „Diese Woche“; die nächste Woche ändert das Ritual.
- Ganz pausierte Woche: Start zeigt Serie und Pause ohne Ringe.
