# Puls aus Apple Health per Kurzbefehl

Weg für die **Web-App** (in der iPhone-App misst der Pulsgurt selbst): Polar Flow zeichnet mit dem Brustgurt auf und schreibt die Herzfrequenz nach Apple Health. Ein iOS-Kurzbefehl liest diese Messungen und schickt sie an Valo. Die App ordnet sie der passenden Einheit zu und rechnet sie wie den Gurt-Puls in Ø, Max und die 5-s-Reihe um.

> **Noch nicht am iPhone getestet.** Die Schritte folgen dem Kurzbefehle-Handbuch von Apple. Am Gerät muss sich noch zeigen, ob Polar Flow die Pulswerte dicht genug nach Health schreibt und welche Felder „Health-Messungen suchen“ anbietet. Ungetestete Schritte sind unten mit **ungetestet** markiert. Je nach iOS-Version können Namen abweichen. Dieselbe Anleitung steht in der App unter Einstellungen → „Puls & Verbindungen“ → „Puls aus Apple Health“ → „So richtest du den Kurzbefehl ein“.

## 1. Einmal einrichten

1. **Polar Flow:** den Gurt koppeln und unter „Mehr“ → „Allgemeine Einstellungen“ → „Apple Health“ die Verbindung einschalten (Polar-Hilfe „Connecting Polar Flow with Apple Health“). Flow überträgt laut Polar die Herzfrequenz während des Trainings. In welcher Auflösung das passiert, sagt Polar nicht, deshalb gibt es den Selbsttest in Schritt 5.
2. **Valo:** Einstellungen → „Puls & Verbindungen“ → „Puls aus Apple Health“ → „Import-Schlüssel erzeugen“. Der Schlüssel erscheint **nur dieses eine Mal**. „Kopieren“ tippen.
3. **Kurzbefehl anlegen** wie in Abschnitt 2 beschrieben, Name genau **Trainingslog Puls**.
4. **Erster Lauf:** Kurzbefehle fragt nach dem Zugriff auf Health und auf das Netz. „Immer erlauben“ wählen. Bricht der Lauf bei vielen Werten ab: Einstellungen → Kurzbefehle → Erweitert → „Teilen großer Datenmengen erlauben“.
5. Erst mit 3–5 Minuten Daten testen, dann mit einer ganzen Einheit.

## 2. Aktionen Schritt für Schritt

Aktionsnamen deutsch (Handbuch iOS 26) / englisch (Handbuch iOS 27).

| # | Aktion | Einstellung | Stand |
|---|---|---|---|
| 1 | **Text** / *Text*, danach **Variable festlegen** / *Set Variable* „Schlüssel“ | Inhalt: der Import-Schlüssel | Name der Aktion ungetestet |
| 2 | **Wenn** / *If*: Kurzbefehl-Eingabe „hat einen Wert“ | Dann: **Wörterbuch aus Eingabe abrufen** / *Get Dictionary from Input*, mit **Wörterbuchwert abrufen** / *Get Dictionary Value* `from` → Variable „Von“, `to` → „Bis“. Sonst: **Datum** / *Date* (aktuelles Datum) → „Bis“, **Datum anpassen** / *Adjust Date* 6 Stunden abziehen → „Von“. | Wörterbuch belegt, „Wenn“ und „Datum anpassen“ **ungetestet**. Kommt „Von“ als Text an, davor **Daten aus Eingabe abrufen** / *Get Dates from Input*. |
| 3 | **Health-Messungen suchen** / *Find Health Samples* | Typ **Herzfrequenz**; Filter „Startdatum ist zwischen Von und Bis“; falls angeboten „Quelle ist Polar Flow“; sortiert nach Startdatum, älteste zuerst; Limit 20000 | Aktion, Filter, Sortierung und Limit belegt; **Filter mit Variablen und nach Quelle ungetestet** |
| 4 | **Selbsttest (nur beim ersten Lauf):** **Anzahl** / *Count*, dann **Ergebnis anzeigen** / *Show Result* | Je Stunde Training: etwa 3600 = ideal (1 Wert je Sekunde, ob Polar Flow so dicht schreibt, ist offen); ab etwa 60 (ein Wert je Minute) trägt es noch, die App füllt Lücken bis 60 s; nur einzelne Werte: erst Zeitraum und Quellfilter aus Schritt 2/3 prüfen, bleibt es dabei, schreibt Polar Flow wohl nur Mittelwerte und dieser Weg trägt wahrscheinlich nicht. Danach diesen Schritt löschen. | ungetestet |
| 5 | **Wenn** Anzahl = 0 | **Mitteilung anzeigen** / *Show Notification* „Keine Pulswerte gefunden – später erneut versuchen.“, dann **Kurzbefehl stoppen** / *Stop Shortcut* | ungetestet |
| 6 | **Wiederholen mit jedem** / *Repeat with Each* über die Messungen | darin: **Details von Health-Messung abrufen** / *Get Details of Health Sample* „Startdatum“ → **Datum formatieren** / *Format Date* ISO 8601 mit Uhrzeit → noch einmal **Details …** „Wert“ → **Text** `<Datum>;<Wert>` | Wiederholen belegt, **Details je Messung ungetestet** |
| 7 | **Text kombinieren** / *Combine Text* | Trenner: Neue Zeile | ungetestet |
| 8 | **Inhalte von URL abrufen** / *Get Contents of URL* | URL `https://training.schuetters.at/api/hr/import` (eigener Server: dessen Adresse + `/api/hr/import`), Methode **POST**, Haupttext anfordern **JSON**: `v` (Zahl 1), `key` (Schlüssel), `from` (Von), `to` (Bis), `source` (Text „Polar Flow“), `data` (Ergebnis von 7). Keine eigenen Header. | POST mit JSON belegt |
| 9 | **Wörterbuchwert abrufen** `received` und `step`, **Mitteilung anzeigen** | „… Pulswerte gesendet, Abstand … s“ | ungetestet |

Eine Zeile in `data` sieht so aus: `2026-12-04T16:00:03+01:00;92`.

**Ohne Quellfilter** darf beim Training keine Apple Watch und kein anderes Gerät Puls nach Health schreiben, sonst mischen sich die Werte. Die Trainingslog-iPhone-App schreibt ihren Gurt-Puls zwar nach Health; eine solche Einheit hat aber schon Gurt-Puls, und den ersetzt die App nie ohne Rückfrage.

**Je Lauf genau ein POST**, nie einer je Messung (Apple nennt Nutzungsgrenzen für viele Anfragen).

## 3. Starten

- **Knopf in der App:** In der Zusammenfassung nach dem Speichern oder beim Bearbeiten einer Einheit ohne Puls steht „Puls aus Apple Health holen“. Er öffnet `shortcuts://run-shortcut?name=Trainingslog%20Puls&input=text&text=…` mit dem Zeitraum der Einheit (Start − 10 min bis Ende + 30 min) als JSON `{"v":1,"from":"…","to":"…"}`. **Ungetestet:** ob die installierte Web-App `shortcuts://` öffnen darf. Danach zur App zurückkehren, sie holt den Puls dann ab.
- **Kurzbefehle-App oder Widget:** ohne Eingabe nimmt der Kurzbefehl die letzten 6 Stunden. Apple rät bei großen Abfragen von Widget und Watch ab; im Zweifel in der Kurzbefehle-App starten.
- Kommt nichts an: Vielleicht hat Polar Flow noch nicht an Health übergeben (wann das passiert, ist ungetestet) – später erneut starten und beim ersten Lauf den Selbsttest prüfen; auch die ungetesteten Filter aus Schritt 3 oder ein gesperrtes iPhone kommen in Frage. Doppelte und teilweise Läufe schaden nicht, der Server führt sie je Sekunde zusammen. Kommt etwas an, passt aber zu keiner Einheit (z. B. nur ein Wert am Rand), zeigt der Knopf Anzahl und Abstand und verweist auf „Offene Puls-Importe“.

**Automation (optional, erst wenn der manuelle Weg läuft):** Auslöser „App“ → Polar Flow → „Wird geschlossen“ (nur im Handbuch für iOS 26 belegt). Sie läuft auch beim kurzen Wechseln aus Polar Flow mitten im Training und findet bei gesperrtem iPhone nichts, weil Health dann nicht lesbar ist. Das schadet nicht, kostet aber Läufe. Automationen gelten nur auf einem Gerät und müssen nach einem iPhone-Wechsel neu eingeschaltet werden. „Apple Watch Workout“ als Auslöser nicht verwenden.

## 4. Was die App daraus macht

- **Zuordnung:** jede Einheit, die der Import mindestens 60 s überschneidet oder in der er ganz liegt (auch ein einzelner Wert); ein Lauf über zwei Einheiten bedient beide, jede mit ihrem eigenen Zeitraum. Überschneiden sich zwei solche Einheiten im Bereich des Imports (doppelt erfasst), passiert nichts automatisch. Gespeicherte Einheiten werden in einem Batch geändert (Einheit und Ø je Cardio-Teil), noch nicht hochgeladene im Outbox-Eintrag; ein laufender Upload wird vorher abgewartet. Gelöscht wird der Import erst, wenn keine passende Einheit mehr offen ist (Rückfrage oder Upload). Eine laufende Einheit bleibt unberührt.
- **Gurt-Puls vorhanden:** nie still ersetzt. Beim Bearbeiten fragt die App „Gurt-Werte ersetzen?“ mit „Ersetzen“ und „Verwerfen“.
- **Rechnung** wie beim Gurt: 5-s-Mittel ab Start der Einheit, Werte davor und danach fallen weg, Ø und Max (das höchste 5-s-Mittel), Minuten je Pulsbereich nur in der Anzeige. Schreibt Polar seltener als alle 5 s, füllt die App Lücken bis 60 s mit dem letzten Wert (Gestaltungsentscheidung, sonst wären die Minuten je Bereich zu niedrig); bei dichten Messungen bleibt eine Lücke eine Lücke.
- **Ø je Cardio-Teil:** nur für leere Teile; welche Werte aus dem Import stammen, merkt sich die Einheit (`hr_series.meta.parts`). Ein späterer Import rechnet diese neu, „Puls entfernen“ setzt sie auf 0; selbst eingetragene Werte bleiben. Ist die Bearbeiten-Seite dabei offen, zieht sie die Werte ins Formular nach.
- **Anzeige:** Bearbeiten zeigt „Aus Apple Health übernommen (Quelle: …)“, Anzahl und Abstand der Messungen und „Puls entfernen“ (für falsche Zuordnungen). Nicht zugeordnete Importe stehen in den Einstellungen unter „Offene Puls-Importe“ zum Verwerfen.
- Die Quelle des Pulses kommt nicht ins CSV; importierte Werte gehen nicht zurück nach Health.

## 5. Formate und Grenzen am Server

`POST /api/hr/import`, JSON oder Formular, Antwort `{ n, runs, status, received, unreadable, skipped, step }` (nur Anzahlen, nie Pulswerte; `runs` = gespeicherte Datensätze).

- **Felder:** `v` = 1, `key`, optional `from`/`to` (filtern zusätzlich), `tz` (Zeitzone für Zeiten ohne Zone; sonst die des Kontos aus dem Wochenplan, sonst Europe/Vienna), `source` (bis 100 Zeichen), `data`.
- **`data`:** Text mit einer Messung je Zeile, JSON-Liste von Zeilen oder Liste von Wörterbüchern (`t`/`time`/`date`/`start`/`startDate`/`Startdatum`, `bpm`/`value`/`wert`/`hr`/`heartRate`, optional `end`/`endDate`/`Enddatum`).
- **Zeilen:** `Zeit;Wert`, `Wert;Zeit` oder `Start;Ende;Wert` (dann zählt die Mitte des Zeitraums); Trenner `;`, Tab oder `|`.
- **Zeiten:** ISO 8601 mit und ohne Zone (auch mit Leerzeichen statt `T`, Bruchteile von Sekunden), Unix-Sekunden oder -Millisekunden, deutsch „04.12.26 16:00:03“ und „4. Dez. 2026 um 16:00:03“, englisch „Dec 4, 2026 at 4:00:03 PM“ und „12/4/26, 4:00 PM“; Zonen `Z`, `UTC`, `GMT`, `MEZ`, `MESZ`, `CET`, `CEST`, `±hh:mm`.
- **Werte:** Zahl oder Text („72“, „72 count/min“, „72 BPM“, „72,4 Schläge/min“); je Sekunde wird gemittelt und gerundet. Nur 25–240 zählen.
- **Grenzen (Gestaltungsentscheidungen):** 1 MB je Anfrage, 20 000 Messungen, höchstens 6 h Zeitraum je Anfrage, Messungen älter als 14 Tage oder mehr als 5 min in der Zukunft werden verworfen. Läufe, die näher als 10 min beieinander liegen, werden zusammengeführt (neue Werte gewinnen); eine größere Lücke trennt, auch innerhalb einer Anfrage (zwei Einheiten im 6-h-Fenster ergeben zwei Datensätze). Kein Datensatz wird länger als 6 h oder größer als 20 000 Werte, eine längere Kette wird geteilt, kein Wert geht verloren. Nicht zugeordnete Importe löscht der Server 14 Tage nach dem letzten Import in den Datensatz.
- **Schutz:** Der Schlüssel liegt am Server nur als SHA-256-Hash, berechtigt nur zum Senden (kein Lesen) und ist widerrufbar; je Konto einer, ein neuer ersetzt den alten. Höchstens 30 abgewiesene Anfragen (falscher Schlüssel, falsche Version) je IP (echte Client-IP hinter Caddy, IPv6 je /64-Präfix) und 10 Importe je Schlüssel in 10 Minuten; gültige Anfragen zählen nicht zum Limit je IP, damit Fremde aus demselben Netz den Import nicht sperren können. Falscher oder unbekannter Schlüssel: immer dieselbe Antwort 401.

## 6. Schlüssel und Datenschutz

Der Schlüssel steht im Kurzbefehl im Klartext. **Den Kurzbefehl nie mit eingetragenem Schlüssel teilen** – schon gar nicht als iCloud-Link für „Jeder“, dann bekommt Apple eine Kopie. Wer den Schlüssel hat, kann Pulswerte in das Konto schicken, aber nichts lesen. Im Zweifel in den Einstellungen widerrufen und einen neuen erzeugen. Wer den Kurzbefehl teilen will, trägt den Schlüssel als Importfrage ein, damit er nie im Link steht.

Puls ist ein Gesundheitswert: Er erscheint nie in Mitteilungen, Logs oder Fehlermeldungen. Rohwerte liegen nur in `hr_imports`, bis sie übernommen oder verworfen sind, höchstens 14 Tage; an der Einheit bleibt nur die 5-s-Reihe.

## 7. Noch offen (Gerätetest)

- Schreibt Polar Flow die Herzfrequenz einer Einheit in 1-s-Auflösung nach Health, und wie lange nach dem Speichern?
- Bietet „Health-Messungen suchen“ die Filter nach Startdatum mit Variablen und nach Quelle? Liefert „Details von Health-Messung abrufen“ Startdatum und Wert?
- Wie lange braucht der Kurzbefehl für eine ganze Einheit (3600–7200 Messungen)?
- Öffnet die installierte Web-App `shortcuts://`?
