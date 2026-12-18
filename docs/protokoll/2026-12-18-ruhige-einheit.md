# Ruhige Einheit (18. 12. 2026)

## Auftrag

Lukas, 18. 12. 2026, 13:27–14:25 Wien: „Für mich wirkt die ganze Ansicht einfach zu überladen. Es soll einfach sein, aber versteckt alle wichtigen Funktionen bieten. […] nicht soviel kleingedrucktes.“ Danach Symbole statt Text oben und unten, für alle Schrittarten; ✕ statt Fahne (Karte: Variante B, ✕ ohne ‹); Übungsbilder auch bei Kraft- und Dehnübungen. Skizze aller Ansichten in den Projektdateien `bedienung-2026-12-18/karte/komplett-alle.png` mit Zuordnung `komplett-wo-landet-was.md` (38 Elemente, keins gestrichen). Freigabe: „Ja freigegeben“.

## Umsetzung

- **Kopf:** Name der Routine klein; Zeit als Knopf mit Pause-Symbol (Tipp pausiert bzw. setzt fort, kein Sheet mehr); „Kein Netz“ und Puls als Symbole daneben; ✕ (Name „Beenden“) öffnet das Sheet mit „Einheit beenden“, „Zum Start, Einheit läuft weiter“, „Einheit verwerfen“, „Weitermachen“ und „Fehler oder Idee melden“. Der Zurück-Pfeil oben fällt weg (Weg zum Start steht im ✕-Sheet).
- **Fuß:** drei gleich breite Knöpfe nur mit Symbol (‹ · Liste · ›), Namen unverändert für Screenreader. › blättert, auch über offene Schritte; am letzten Schritt öffnet › die Übersicht, dort ist „Einheit beenden“ die Hauptaktion. › beendet nie selbst.
- **Titel des Schritts:** Bild (öffnet die Anleitung), Name und ⋯ der gezeigten Übung bzw. des Geräts; darunter leise „Block · n min“ mit dem Block-Hinweis hinter dem i (vorher Großbuchstaben-Zeile und Hinweis als Text).
- **Kraftkarte:** Planzeile „Satz 2 von 3 · 8–12 Wiederholungen“; Meiden/Klären nur als Schild-Symbol (Blase mit vollem Text, nie versteckt); Regler nebeneinander, Beschriftung darunter („Gewicht mit Stange (kg)“ je Gewichtsbezug, „Wiederholungen“); Fortschrittsbalken des laufenden Schritts je Satz geteilt; Kacheln zeigen nur Werte; Technik-Hinweis nur in der Anleitung; „Übung tauschen“ und „Aufwärm-/Drop-Satz“ im Menü ⋯ (mit Grund, wenn gerade nichts geht).
- **Supersatz:** Reiter je Übung, nur die gewählte steht da (ohne Wahl die mit den wenigsten Sätzen); „Danach gleich X, ohne Pause“ unter den Sätzen.
- **Reserve-Frage:** im Pausen-Panel, solange die Pause läuft, und im Panel „Geschafft“ („Satz 2: Wie viele hättest du noch geschafft?“), ohne Pause wie bisher in der Hinweiszeile.
- **Ausdauer:** Titel = Gerät mit Bild, Zeile „Aufwärmen · 10 min“ mit „Gerät ändern“; ohne Gerät „Welches Gerät?“ mit Kacheln samt Bild direkt auf der Seite; Ring, dann Start, dann „Zuletzt“ und Felder (Beschriftung unter dem Feld); Tipp auf den Ring öffnet die Dauer-Knöpfe; „Ohne Timer erledigt“, „Weiteres Gerät“/„Gerät wechseln“ und „Entfernen“ im Menü ⋯; ohne Rahmen.
- **Dehnen/Vorbereitung:** Zeilen mit Bild, Name, Dosis, ⋯ und Haken.
- **„Danach“:** schmale Zeile „Danach <Schritt> ›“ statt Karte mit Pause und Dauer (die stehen in der Übersicht).

## Regelbrüche (vor dem Bau genannt)

- Knöpfe ohne sichtbaren Text (Kopf, Fuß): Namen für VoiceOver bleiben („Beenden“, „… Übersicht: Schritt …“, „Überspringen/Vorschau/Weiter: nächster Schritt“).
- Technik-Hinweis nur noch in der Anleitung.
- Tauschen und Aufwärm-/Drop-Satz nur noch hinter ⋯.
- Reserve-Frage im Pausen-Panel statt auf der Karte.
- Am letzten Schritt ist „Einheit beenden“ erst in der Übersicht die Hauptaktion (Ebene-1-Regel 1 bleibt: je Ansicht genau eine).
- Übungsbilder klein auf der Karte (`medien.md`), Nachweis bleibt in der Anleitung bzw. auf der Seite „Bildnachweise“; ein Bild „ähnlich“ trägt den Hinweis nur im Namen der Fläche und in der Anleitung.
- Satzkacheln zeigen Werte ohne „kg“ (Ebene-1-Regel 4 „keine Zahl ohne Einheit“): die Einheit steht an der Beschriftung des Reglers direkt darüber (Lukas: „nur Werte“).
- Hinweise einzelner Ausdauer-Teile und Vorbereitungs-/Dehnzeilen stehen nur noch im ⋯ (wie der Technik-Hinweis); der Block-Hinweis hinter dem i.

## Gegenprüfung

Unabhängige Gegenprüfung (Subagent ohne Kenntnis des ersten Durchgangs) fand 5 hohe, 6 mittlere und 10 niedrige Punkte. Behoben: Schriftgrößen-Regel (`regeln.test.js`, `.long` und Kacheln auf die Skala), Erwartung `.bhint` im Erster-Blick-Test, Reserve-Frage nach dem letzten Satz der Einheit im Panel „Geschafft“ (vorher nirgends); nach abgelaufener Pause bleibt sie bewusst weg, weil sie das Panel über den nächsten Satz wachsen ließe (unbeantwortet = keine Angabe, wie vorher beim Weitertippen), weggelassene Übung im Supersatz über ihren Reiter wieder erreichbar („Doch machen“), Meiden/Klären am Reiter und mit 44 px Trefferfläche, ✕ auch im Zustand „Geschafft“, „Zum Start, Abschluss wartet“ im Menü nach dem Ende, Zeile „Ohne Timer erledigt“ an der Karte, Bild links am Namen bei Karten mit eigenem Kopf, totes CSS entfernt, Reiterwahl bleibt beim Bearbeiten eines Satzes, `span` statt `div` im Knopf, Name der Fläche offline vollständig, doppelte Zeit im Beenden-Sheet, Leerzeichen in „Danach …“, `role="group"` an den Reitern, Unit-Test für `exerciseThumb`. Als Regelbruch dokumentiert statt geändert: Kacheln ohne „kg“, Hinweise nur im ⋯, Bildnachweis nicht an der Karte; Lukas hat alle drei am 18. 12. 2026 (16:47 Wien) bestätigt. Offen für Lukas: „Gerät ändern“ und „Gerät wechseln“ liegen sprachlich nah beieinander.

## Abweichungen von der Skizze beim Bau

- Der Haken „Erledigt“ am Ring (Ausdauer ohne Timer) ist nicht nur „›“: er steht als „Ohne Timer erledigt“ im Menü ⋯, sonst ginge der Weg „Minuten ohne Timer gemacht“ verloren (Nichts streichen).
- Dehnzeilen behalten ihr ⋯ statt „Tipp auf die Zeile“ (ein Knopf um eine Überschrift ist kein gültiges HTML).
- „Heute knapp? Weglassen“ eines weglassbaren Blocks stand zuerst als Zeile; Lukas (18. 12. 2026, 16:47 Wien): ins ⋯. Revision: „<Block> heute weglassen“ bzw. „Rest weglassen“ jetzt im ⋯ des Schritts, auf der Karte nur der Zustand mit „Doch machen“; die Warnung bei der Schulter-Vorbereitung bleibt sichtbar (nie verstecken).

- Revision (Lukas 18. 12. 2026, 17:05 Wien): Hinweiszeile und „Letztes Mal Satz n“ standen in der freigegebenen Skizze (komplett-05/06) unter den Kacheln, beim Bau aber noch über dem Raster als „zuletzt …“. Jetzt wie in der Skizze: `.hl` unter den Kacheln, „Letztes Mal Satz n: <Wert>“ (`lastSetLabel`), „Erstes Mal …“ und Steigerung als getönte Zeile, Warum und Übernehmen nach Tipp.
- Titel (Lukas 18. 12. 2026): Zeile 1 nur der Name ohne Umbruch, Ergänzung kleiner darunter (`splitTitle`, `fitLine`), „Danach“ nur mit dem Namen. Gemessen über 132 Namen bei 390 px: Bild und ⋯ neben dem Namen (A) 39 Umbrüche, Name über die volle Breite (C) 2; Lukas wählte A, dafür teilt der Name auch an „am …“, „im …“, „sitzend“ u. Ä. (107 von 132 geteilt): danach 9 Umbrüche bei 390 px, 17 bei 360 px, jeweils bei 18 px Mindestgröße. Ohne Großbuchstaben wären es 2 bzw. 7; Lukas: Großbuchstaben bleiben, „dann sind halt 9 Übungen anders“.

- Vergleich des Baus mit der Skizze, Bild für Bild (11 Ansichten, 18. 12. 2026): Fehler behoben: Die Reserve-Frage im Pausen-Panel war unlesbar (Text in --ink auf der Umkehrfläche --ink, Knöpfe weiß), jetzt wie −15 s/+15 s; „Danach“ zeigt den ganzen Namen, wenn der kurze wie die gezeigte Übung hieße („Bankdrücken“ nach Bankdrücken (Langhantel)). Übrige Abweichungen an Lukas als Bildpaare (Projektdateien bedienung-2026-12-18/vergleich/).

iOS: reine Web-Änderung im gemeinsamen Build; keine nativen Teile, kein neuer Schlüssel in `tl-live` (Reiterwahl des Supersatzes nur im Speicher der Seite). Alte iPhone-App zeigt bis zum TestFlight-Update die alte Einheit, Datenformat unverändert.
