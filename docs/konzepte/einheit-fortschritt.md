# Einheit: Fortschritt, Zeitschätzung, Pausen-Hinweise (Stand 4. 12. 2026)

> Planungsstand vor der Umsetzung, maßgeblich sind Code und `CLAUDE.md`. Vorgezogen vor E1/E2 aus [`einfach-onboarding.md`](einfach-onboarding.md) („erledigt-Anzeige vorziehen“). Kennzeichnung wie in [`docs/README.md`](../README.md): **(G)** Gestaltungsentscheidung, **(F)** Faustregel. Für die Zeitwerte gibt es keine geprüfte Quelle in `sources.js`, deshalb sind sie alle (G) oder (F).

## 1. Ausgangslage

Drei Rückmeldungen aus dem Training:

1. **Fortschritt unsichtbar.** Die Kopfzeile zeigt „Schritt 3/7“ und einen dünnen Balken nach erledigten Items. Ein Schritt mit 20 min Zone 2 zählt so viel wie die Checkliste mit drei Haken. Wie weit die Einheit wirklich ist, sieht man nicht.
2. **Geschätzte Zeit zu kurz.** `blockSeconds` rechnete 45 s je Satz plus Pause und 40 s je Checklisten-Item. Wechsel zwischen Übungen und Blöcken, Einstellen der Geräte, Supersatz-Partner und Aufwärmsätze fehlten. Der Standard-Krafttag „Aufbau“ stand bei ca. 61 min, im Studio dauert er deutlich länger.
3. **Keine Pausen-Hinweise.** Nach dem letzten Satz einer Übung oder eines Blocks (auch Cardio → Kraft) kommt nichts. Die Pause zwischen den Übungen steht nirgends, im Editor ist der Zeitbedarf je Block unsichtbar.

## 2. Ziele

- Fortschritt beim Training motivierend und ehrlich zeigen, ohne zusätzlichen Bildschirm und ohne Ablenkung.
- Eine Schätzung, die zur Einheit passt: Was die Einheit als Pause anzeigt, rechnet die Schätzung ein und umgekehrt.
- Pausen und Übergänge sichtbar machen: in der Einheit, in der Übersicht, im Editor.
- Nichts am Datenmodell ändern, alte Clients und laufende Einheiten älterer Stände laufen weiter.

## 3. Fortschritt in der Einheit

### 3.1 Kopfzeile
- **Segmentierter Balken** statt eines durchgehenden Balkens: je Schritt ein Segment, die Breite entspricht der geschätzten Arbeitszeit des Schritts (G), damit 20 min Zone 2 mehr zählen als die Checkliste. Füllung = erledigter Anteil, fertige Segmente in `--success`, das aktuelle mit Rahmen in `--control-border`. `role="progressbar"` mit Prozent, „x/y Sätze“ und „n von m Schritten erledigt“ als `aria-valuetext`.
- **Zähler „x/y Sätze“** statt „Schritt n/m“ (ohne Kraft „40 %“). Der Schrittzähler steht schon unten in „Übersicht“ (E1 nennt ihn im Kopf eine Dublette), die Sätze sind die Zahl, die im Studio zählt.
- **Was zählt** (`lib/progress.js`, rein): erfasste Arbeitssätze (Aufwärm- und Drop-Sätze nie, sie liegen nicht in `s.sets`), Haken, die gelaufene Zeit eines Timers (auch mitten im Lauf), geänderte Timer-Dauer (`s.dur`). Weggelassene Blöcke (`s.skip`) fallen aus Zähler und Nenner, ein gekürzter Plan zählt mit seinen gekürzten Werten. Mehr Sätze als geplant sind gedeckelt.

### 3.2 Moment beim Abschluss eines Schritts
- Das Segment leuchtet einmal kurz auf (`scaleY` 1,8 → 1, 700 ms, `--ease-out`) und wird grün; dazu bleibt die Haptik `success` wie bisher. Bei reduzierter Bewegung kein Aufleuchten, nur die Farbe (G).
- Keine Konfetti, kein Vollbild, keine Töne über die bestehenden hinaus: Im Studio wird mit einer Hand bedient, der nächste Satz ist wichtiger als die Feier (G). Weitere Belohnungen (Meilensteine, Serien) gehören zu Paket 3 bzw. zur Gamification-Recherche, nicht hierher. *Revision 18. 12. 2026 (Lukas): Konfetti einmal bei „Einheit fertig“ und Funken bei „Bereich fertig“, siehe `animationen.md` Abschnitt 17.*

### 3.3 Übersicht
- Je Schritt „· erledigt“ bzw. „· weggelassen“, bei angefangenen Schritten ein kleiner Anteilsbalken.
- Zwischen den Schritten eine gestrichelte Zeile „Pause · 75 s“ (im selben Block) bzw. „Wechsel · 90 s“ (nächster Block); bei weggelassenen Schritten entfällt sie.

## 4. Pausen-Hinweise

### 4.1 Übergangs-Pause
Nach dem letzten Satz bzw. Haken eines Schritts und nach einem frisch abgelaufenen Timer startet eine Pause zum **nächsten offenen Schritt** (`nextOpenStep`: erst danach, sonst der erste offene davor):

| Übergang | Dauer |
|---|---|
| im selben Block | Pause der Übung, ohne Pause 60 s (G) |
| zum nächsten Block (auch Cardio → Kraft, Kraft → Zone 2) | Pause der Übung, mindestens 90 s (G) |

- Das Pausen-Panel zeigt oben „Geschafft: <Schritt>“ (Lucide `check`), darunter „Gleich: <nächster Schritt>“. „Weiter“ beendet die Pause und springt zum nächsten Schritt (`aria-label` „Weiter zu …“). Ohne Antippen bleibt die Ansicht stehen: Nach der Pause wird nicht automatisch geblättert, Wischen und „Weiter“ entscheiden (G, Kontrolle beim Nutzer).
- Die Übergangs-Pause startet nur beim Wechsel von offen zu erledigt und je Schritt einmal. Sie ersetzt eine laufende Pause nur, wenn der fertige Schritt der angezeigte ist; ein abgehakter Timer hält an (Nachtrag nach der Prüfung). „Rückgängig“ beim letzten Satz nimmt sie mit zurück.
- Ist alles erledigt, kommt keine Pause.
- Ein Timer, der während Sperre oder Hintergrund ablief, startet keinen Übergang (gleiche Regel wie Ton und Haptik, `endFresh`).
- Mitteilung wie bei jeder Pause (Web Push bzw. lokale Mitteilung) mit „Weiter mit <Schritt>.“; Schritt- und Übungsnamen, keine Profil- oder Gesundheitsdaten.

### 4.2 Satzpause
Die Pause zwischen den Runden zeigt „Gleich: <Übung> · Satz n“ (im Supersatz die erste Übung der Gruppe). Ohne Pause der Übung (Supersatz-Partner davor) gibt es weiterhin keine Pause.

### 4.3 „Danach“-Zeile (Überschneidung mit E8)
E8 in [`einfach-onboarding.md`](einfach-onboarding.md) plant die „Pausen-Zeile ‚Danach‘“: Im Pausen-Panel stand „Danach“ nur unter dem Falz, gewünscht war eine Zeile „Danach: Latzug, Satz 1“ im Panel. Gebaut ist sie hier als „Gleich: Latzug · Satz 1“ (4.1, 4.2): „Gleich“ passt zur laufenden Pause, „Danach“ bleibt für die Zeile unter dem Schritt. Diese zeigt jetzt zusätzlich die Pause: „Danach: <Schritt> · erst 90 s Pause“, mit demselben Ziel wie der Übergang (nächster offene, nicht weggelassene Schritt), und entfällt, solange das Panel diesen Schritt schon als „Gleich“ zeigt. E8 baut beides nicht noch einmal. Die Plan-Zeile der Übung zeigt „danach 75 s Pause“ ohne Umbruch zwischen Zahl und Einheit, ab 2 min als „2 min“ bzw. „2:30 min“.

### 4.4 Editor
Jeder Übungs-, Checklisten- und Dehnblock zeigt rechts „ca. X min“ (Schätzung inkl. Pausen und Wechsel) statt der Anzahl der Übungen, die Liste darunter zeigt die Anzahl ohnehin; kurz gehalten, damit der Blockname bei 360 px Platz hat. Cardio zeigt wie bisher seine Dauer. Die Kopfzeile „Kraft · ca. 75 min · 21 Sätze“ nutzt dieselbe Schätzung.

## 5. Zeitschätzung

### 5.1 Werte
Gerechnet wird, was im Studio Zeit kostet (`routine.js`):

| Wert | Größe | Kennzeichnung |
|---|---|---|
| Wiederholung | 3 s je Wdh (obere Grenze des Bereichs) | (F): kontrolliert heben und senken |
| Satz einstellen | 15 s je Satz (Gewicht stecken, Position) | (G) |
| Supersatz-Partner | 15 s je Runde und weiterer Übung | (G) |
| Aufwärmsätze | 90 s je Übungsblock, nur mit einer Übung Gewicht × Wdh | (G) |
| Pause | wie in der Routine, je Runde außer der letzten | Routine |
| Übergang im Block | Pause der Übung, sonst 60 s | (G), gleich der Einheit |
| Blockwechsel | mindestens 90 s, nicht nach dem letzten Block | (G), gleich der Einheit |
| Checkliste | je Item Sätze × (15 s + Wdh × 3 s) bzw. Halten, + 15 s Wechsel | (G)/(F) |
| Dehnen | Sätze × Seiten × (Halten + 10 s) | (G) |
| Zeit-Übungen | Haltedauer statt Wdh × 3 s | Erfassungsart |

Die Erfassungsart kommt, wo der Plan sie nicht trägt, aus dem Katalog (`trackingLookup`), sonst gilt Gewicht × Wdh.

### 5.2 Wirkung
- **Standardvorlagen:** Krafttag „Aufbau“ 61 → **75 min**, Ausdauertag 57 → **62 min**.
- **„Wenig Zeit?“ (`cutPlan`)** rechnet mit derselben Schätzung. Der Krafttag „Aufbau“ geht minimal auf ca. **53 min** (Aufwärmen 5, je Übung 1 Satz weniger … Zone 2 15 min); 45 und 30 min sind nicht erreichbar, das Sheet sagt dann „Mit ca. 53 min starten“ wie bisher bei unerreichbaren Zielen. Die Untergrenzen 5/15 min bleiben.
- **Planvorschlag:** Bei 60 min kürzt er die Sätze der Tabelle 5.5 (Trainer-Bericht) auf 18 je Tag (Schwerpunkt-Supersätze zuletzt, Untergrenze 2), Ziel + 5 min bleibt die Grenze. Die Tabelle selbst passt erst in 75 min. Bei 45 min passt Zone 2 nicht mehr neben die Kraft, sie entfällt mit der bestehenden Warnung „Zone 2 passt nicht in 45 min – Zone 2 dann an Ausdauertagen“.
- **Startpunkt „Ganzkörper A/B“** (`starterAB`) rechnet mit 75 statt 60 min, damit die Sätze der Tabelle bleiben (G).
- **Plan aktualisieren:** S7 (zu lang), S8 (deutlich kürzer), S9 (Zeitbudget) und S25 vergleichen gemessene Dauer mit der neuen Schätzung. Weil die Schätzung jetzt näher an der Wirklichkeit liegt, schlägt S7 seltener grundlos „kürzen“ vor; „vergessen zu beenden“ (2 × Schätzung) wird großzügiger.
- **„ca. X min“** auf Startseite, im Editor und in der Kopfzeile kommt aus der neuen Schätzung, nicht aus den gespeicherten `minutes`.

### 5.3 Gespeicherte Minuten (alte Clients)
`blocks[].minutes` bleibt für alte Clients und Kacheln. Für Cardio bleibt es die reine Dauer (ohne Wechsel, sonst rechneten alte Clients Zone 2 falsch), sonst die Schätzung inkl. Wechsel. `data.js` (`totalMin`) bleibt unverändert, weil die Migrationsparität daran hängt.

### 5.4 Aus gemessener Dauer lernen?
**Entscheidung: nein, nicht in der Schätzung** (Empfehlung):
- S7/S8 vergleichen die gemessene Dauer mit der Schätzung. Lernte die Schätzung aus denselben Einheiten, würden beide Signale zirkulär und verschwänden mit der Zeit.
- Die Schätzung soll auf allen Geräten gleich sein und erklärbar bleiben („Pausen bleiben gleich“).
- Spätere Option (nicht gebaut): im „Wenig Zeit?“-Sheet ein Hinweis „Zuletzt brauchtest du ca. X min“ aus den letzten Einheiten der Routine, rein als Information.

## 6. Alte Clients und Kompatibilität
- Kein neues DB-Feld, keine Migration. `s.rest` bekommt optional `next`, `step` und `done`; eine laufende Einheit eines älteren Stands mit `s.rest = { until, total }` zeigt das Panel ohne die neuen Zeilen, „Weiter“ beendet nur die Pause.
- Ältere Clients sehen die neue Schätzung nur über die gespeicherten `minutes` beim nächsten Speichern einer Routine.

## 7. Nicht in diesem Schnitt
- Icons oder Bilder für Cardio-Geräte, Gamification und Animations-Vorschläge: eigene Recherche und visuelle Vorschläge (gleiches Anliegen, eigener Auftrag).
- Automatisches Weiterblättern nach der Übergangs-Pause.
- Lernen aus der gemessenen Dauer (5.4).
