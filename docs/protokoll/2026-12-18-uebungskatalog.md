# Übungskatalog übersichtlicher und „Neue Übung“ in drei Schritten (18. 12. 2026)

Auftrag (Lukas, Thread „Übungskatalog übersichtlicher gestalten“, 18. 12. 2026): Plan ▸ Übungen ist zu unübersichtlich, grafische Vorschläge. Wahl: Liste mit Bild (A) und Muskelgruppen-Kacheln (C) mit Umschalter; Filter und alle Elemente nach dem Designkonzept; „+ Neu“ zu unübersichtlich (viele Knöpfe, scrollen) → Variante B „Drei Schritte“. Skizzen in den Projektdateien `katalog-2026-12-18/`.

## Abdeckung (Inventar)

Stellen, **5 von 5** geprüft: Seite `/plan/uebungen` (Liste, Kacheln, Gruppe aus Kachel, Suche, leerer Zustand), Filter-Sheet, Formular „Neue Übung“ (aus dem Katalog, aus dem leeren Zustand, aus dem Übungs-Picker im Routinen-Editor), Formular „Übung bearbeiten“ (unverändert eine Seite), gemeinsame Übungsseite (`ExerciseSheet`, unverändert). Je Stelle gegen `docs/pruefkatalog.md` (Ebene 1, Wortliste, Touch-Ziele, Theme hell/dunkel, 360 px). Nicht geprüft: WebKit (nur CI), echtes iPhone.

## Einträge

| Eintrag | Änderung | Folgenprüfung |
| --- | --- | --- |
| Liste | Abschnitte `EX_SECTIONS` mit Anzahl, Zeile mit `ExerciseThumb`, Name, Gerät, Markierung, Chevron; ab 1024 px zweispaltig | Meiden/Klären an eigenen und Katalog-Übungen (nie verstecken); `katalog.spec`, `routine.spec` |
| Umschalter | `Segment` „Übungen \| Muskelgruppen“ mit Icons wie Verlauf „Liste \| Kalender“, je Gerät `tl-ex-view` | `storageInfo.js`, `DEVICE_KEYS`, `exerciseSections.test`, `storageInfo.test` |
| Kacheln | Bild der Beispielübung, Name, Anzahl; Tipp = flacher Verlaufseintrag (`pushState`), Zurück im Kopf | `uebungen.spec` (Kachel, Zurück, Neuladen) |
| Filter | `.fbtn` mit Wahl am Knopf (Ebene 1 (10)), Sheet mit Radiogruppen Muskelgruppe · Art · Gerät, „Filter zurücksetzen“ | Einzelwahl jetzt Radiogruppe (Backlog-Rest nur noch Picker); `uebungen.spec` S22 |
| „Neu“ | Textknopf im Kopf; `PageHeader` `action` jetzt auch mit `back` | `bausteine.test`, `melden.spec` (Melden-Knopf im Fluss) |
| Neue Übung | drei Schritte (Name/Art · Muskelgruppe als Bildkacheln, „Welcher Teil?“ · Gerät), Rest vorbelegt unter „Genauer einstellen“; „Weiter“ prüft den Schritt, „Anlegen“ springt zum Fehler | `uebungen.spec`, `routine.spec`, `sheets.spec` (Hauptaktion sichtbar auch aufgeklappt); Bearbeiten bleibt eine Seite |
| Bilder | Maske in Textfarbe, lädt erst nahe am Bildschirm (IntersectionObserver), kein Vorab-Cache | `medien.spec` (nur eigener Server, Prüfsumme) |
| Suchfeld | Name „Übung suchen“ (wie im Picker) | sieben Tests umbenannt |

## Folgenprüfung

- **Picker:** „Übung hinzufügen“/Routine/Ausschließen nutzt noch drei Chip-Reihen und Meta-Zeilen; als Rest im Backlog („Übungskatalog, Reste“).
- **Wortliste:** „Anleitung“ wie der Reiter der Übungsseite (Zeilenname „<Übung>: Anleitung“), „Filter zurücksetzen“, „Muskelgruppe“, „Gerät“; keine Pfeilketten.
- **Nichts streichen:** Muskel- und Erfassungstext der Zeile stehen in der Anleitung; Hinweis „Wird in … verwendet – bleibt dort, bis du sie tauschst.“ bleibt.
- **Daten:** kein Schema, keine Migration, Speicherformat der Übung unverändert (`ExerciseForm` schreibt dieselben Felder).
- **Doku:** `struktur-web-routes.md`, `struktur-web-lib.md`, CHANGELOG, BACKLOG.

## Prüfungen

Unit 1582 grün, `lint` und `check` ohne Befund, E2E Chromium: 741 von 748 im ersten Lauf, die 7 Fehlschläge (6 veraltete Tests, 1 Flake `umplanen`) einzeln nachgezogen und grün.

## Gegenprüfung

Unabhängiger Prüfer ohne Kenntnis des ersten Durchgangs: 18 Funde (8 mittel, 10 niedrig). Behoben: „ohne Gerät“ bei unbekanntem Gerät (1); Suche mit Art: Art nicht mehr am Knopf, Aufteilung „Weitere Übungen“ zurück (2, L-S06, „Nichts streichen“); Suche nach Trefferqualität statt A–Z in Abschnitten (3); Suche aus einer Kachel über alle Gruppen (4); Kacheln zählen mit Filter, Muskelgruppe im Filter nur in der Liste (5); Link „Bildnachweise“ unter den Kacheln (7); Art zurück auf Kraft setzt die Erfassung zurück (8); vorbelegte Belastungen fallen beim Wechsel der Bewegung weg (9); Bewegung ohne Vorbelegung (Ganzkörper) steht in Schritt 3 offen (10); „Teil wählen“ statt „Mindestens eine Muskelgruppe“ (11); Sheet fragt vor dem Schließen mit Eingaben (12, nur Plan ▸ Übungen); `$app/state` statt `$app/stores` (13); Überschrift „Brust: 17 Übungen“ für Screenreader (15); Leertext bei leerem Katalog (16); Inventar-Skripte (17); Doku `fachliches.md`, Test-Vermerk (18).

Bewusst so gelassen: (6) Kachel-Raster und gruppierte Liste tragen `.card`, zählen aber nicht als Inhaltskarten im Sinn von Ebene 1 (3) – es sind Auswahl- bzw. Listenflächen wie die gruppierten Listen der Einstellungen; (14) nach Neuladen in einer Kachel stehen die Kacheln, ein Zurück mehr führt erneut dorthin (flacher Verlaufseintrag, kein Datenverlust); im Übungs-Picker fragt das Formular beim Schließen noch nicht (Rest im Backlog). Zeilen-Name nennt den Verwendungshinweis nicht (steht sichtbar daneben). Kacheln in Schritt 2 von „Neue Übung“ ohne Link (er würde das Formular verlassen); Nachweis unter Einstellungen ▸ Bildnachweise.

iOS: reine Web-Oberfläche im gleichen Build; CSS-Masken mit `-webkit-mask`, `pushState` (SvelteKit shallow routing) und IntersectionObserver laufen in WKWebView. Kein natives Gegenstück nötig.

## Nachtrag: Übungs-Picker (Folge-PR)

Lukas, 18. 12. 2026: „Übungs-Picker gleich mit umstellen“. `ExercisePicker.svelte` (Hinzufügen im Editor und in der Einheit, Tauschen, Ausschließen im Trainingsprofil): Zeile mit `ExerciseThumb` 48 px, Name, Gerät; die drei Chip-Reihen weichen einem Filterknopf wie im Katalog. Die Filterwahl ist eine eigene Ansicht im selben Sheet (Regel „keine gestapelten Sheets“), Titel bleibt, „Zurück zur Liste“ wie bei den Details. L-S06 bleibt: mit Suchtext sucht die Auswahl über alle Arten, die Art steht dann nicht am Knopf, sondern als Abschnitt oben. Meiden/Klären, „Letztes Mal“, „Eigene“ bleiben in der Zeile; Muskeln und Erfassung stehen in den Details (Info-Knopf), nicht mehr in der Zeile. Tests: Helfer `pickerFilter` (`mock-api.js`), angepasst `katalog`, `ui`, `cardio-alt`, `uebungen`, `routine`.

iOS: wie der Katalog, keine nativen Teile.

Gegenprüfung Picker (Subagent ohne Kenntnis des Baus), 7 Funde, alle behoben: (1) ohne vorgewählte Art stand „Alle Arten“ getönt am Filterknopf (Lieblingsübungen, Lieber nicht, Routine ohne Block-Art, nach „Filter zurücksetzen“) – `kindLabel('')` ist jetzt leer, Test „Picker ohne Art“ und `exact: true` in `katalog`, `cardio-alt`, `routine`; (2) `struktur-web-lib.md` nannte noch den Chip „Mobilität ×“; (3) `exerciseMetaParts` unbenutzt, entfernt; (4) bei 0 Treffern heißt die Hauptaktion „Keine Übung – zurück zur Liste“; (5) Art ordnet mit Suchtext nur um (L-S06, wie im Katalog), bleibt so; (6) Ansichtswechsel setzt die Liste nach oben und den Fokus auf „Zurück zur Liste“ bzw. den Filterknopf; (7) „Eigene“ ohne Gerät ohne Abstand links. Folgenprüfung: `exerciseMetaParts` sonst nur im historischen Protokoll B1 genannt (bleibt), keine weiteren Fundstellen. Lokal 100 von 100 E2E der betroffenen Specs (chromium), Unit 1589, check und lint sauber.
