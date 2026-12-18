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

Siehe Abschnitt unten (unabhängiger Prüfer).

iOS: reine Web-Oberfläche im gleichen Build; CSS-Masken mit `-webkit-mask`, `pushState` (SvelteKit shallow routing) und IntersectionObserver laufen in WKWebView. Kein natives Gegenstück nötig.
