# Einstellungen als kurze Liste (28. 12. 2026)

Auftrag: Lukas, 28. 12. 2026: „Die Einstellungen scheinen mit zu unaufgeräumt und zu wenig übersichtlich.“ Gelesen als: der ganze Bereich samt Unterseiten, in Web-App und iPhone-App. Vor dem Bau gab es Varianten als Bild (A kurze Liste, B Kacheln, C drei Schalter oben und Liste, dazu „so lassen“). Entscheidung per Karte: **„A: Kurze Liste“**, eine Zeile je Thema mit dem Stand rechts, jede öffnet eine eigene Seite. Ein Schalter ist damit zwei Tipps entfernt, wie vorher.

**Revision:** A nimmt V10 a / N14 vom 5. 12. 2026 zurück (eine Seite mit Akkordeons). Grund: Seither kamen eigene Farben, Passkeys, Scheiben, Studio-Erkennung, Live-Aktivität und mehr Mitteilungen dazu. Zugeklappt waren es 16 Zeilen und „Abmelden“, offen war ein Akkordeon bis 1633 px hoch.

## Gemessen (390 × 844, volle Liste)

| | vorher | nachher |
| --- | --- | --- |
| Zeilen ohne „Abmelden“ | 16 | 12 |
| Höhe der Liste | 1387 px | 834 px |

## Gebaut

- `/einstellungen` ist eine Liste in drei Gruppen (Dein Training · App · Konto), darunter „Abmelden“. Rechts steht der Stand in einem Wort, was zu tun ist als Markierung an seiner Zeile.
- Elf neue Seiten: Körper und Puls, Scheiben und Gewichte, Im Studio, Pulsgurt und Health (Web-App: Puls aus Apple Health), Mitteilungen, Darstellung, Farben, Tipps und Erfolge, Konto und Sicherheit, Daten und Datenschutz, Freunde. Trainingsprofil und Verschlüsselung bleiben, wie sie sind.
- Alte Links mit Anker (`/einstellungen#pulsgurt` …) leiten weiter; alle Links in der App zeigen gleich auf die neuen Seiten.
- Wörter: „Hilfe und Info“ statt „Über die App“ (mit „Fehler oder Idee melden“), „Design“ statt „Theme“, Namen mit „und“ statt „&“.
- Ortsangaben in Datenschutzerklärung, Einwilligung und Verschlüsselung nennen die neuen Namen. Inhaltlich ändert sich nichts, deshalb keine neue Fassung; die Änderungslisten alter Fassungen bleiben, wie sie waren.

Eigene Festlegungen (G): „Einschalten“ steht bei Mitteilungen nur auf einem neuen Gerät (Revision von L-Z16: vorher war „Auf diesem Gerät einrichten“ an drei Zeilen markiert), der Hinweis auf Start heißt „Neues Gerät: Mitteilungen einrichten“. Zurück führt fest zur Elternseite.

Abweichungen vom gewählten Bild: Passkeys stehen als eigene Karte auf „Konto und Sicherheit“ statt hinter einer Zeile (ein Tipp weniger); „Farben anpassen“ nennt „Eigene“ nur bei geänderten Farben, nicht den Namen der Farbe.

Gekürzt: Untertexte, die den Namen der Zeile wiederholten, und die langen Kurzfassungen der Akkordeons. Der Umfang beim Löschen des Kontos steht im Sheet davor.

## Abdeckung

12 von 12 Zeilen, 11 von 11 neuen Seiten, dazu die Seiten, die in die Einstellungen führen. Im Bild geprüft bei 390 px dunkel (Web-App und nachgestellte iPhone-App) und 360 px hell, in der Gegenprüfung auch 1280 px: kein Überlauf, kein Ziel unter 44 px, keine Fehler in der Konsole. Geprüft gegen `docs/pruefkatalog.md` und die Regeln „Einfach: drei Ebenen“ in `CLAUDE.md`.

Nicht geprüft: echtes iPhone, WebKit (nur CI), Screenreader, Designs Puls und Klar im Bild.

## Folgenprüfung

Mitgezogen: Links aus Start, Einheit, Körper, Verlauf, Plan und Onboarding, Tab-Leiste und breites Fenster (`nav.js`), Tiefe (`depth.js`), Datenschutztexte, Gerätetest-Checkliste, Referenz, Konzepte, Tests. Server-Mitteilungen, Mails und `web/ios` enthalten keinen Link auf alte Anker: keine weiteren Fundstellen. Offen im BACKLOG: Landkarte (`tests/atlas`) und Inventar-Skripte klappen noch Akkordeons auf.

## Gegenprüfung

Unabhängig, ohne Kenntnis des ersten Durchgangs: 11 Funde (0 × P1, 5 × P2, 6 × P3), alle behoben bis auf die Kürzung am „Konto löschen“ (steht im Sheet). Die wichtigsten: Zurück lief zwischen „Daten und Datenschutz“ und der Einwilligung im Kreis; ein beim Verlassen gescheitertes Speichern der Mitteilungen blieb unsichtbar; Texte nannten Zeilen, die es nicht mehr gibt; bei gesperrter Verschlüsselung fehlte auf der Pulsseite der Weg zum Entsperren.

## Prüfungen

Unit-Tests, ESLint und svelte-check ohne Meldung. Voller E2E-Lauf in Chromium 858 von 865; die sieben übrigen angepasst (alter Wortlaut, doppelter Knopfname auf „Hilfe und Info“, vier Theme-Tests, die mit elf Seiten mehr über die Zeitgrenze liefen und jetzt eigene Tests je Theme und Modus haben) und einzeln grün. Bundle: Skripte 865,6 von 880 kB, Stile 93,5 von 95 kB (Budget von 91 angehoben: elf Seiten mit eigenen Stilen), Erstaufruf 420,3 von 425 kB.

iOS: gleicher Build in der WKWebView, keine nativen Teile berührt. Die iPhone-App bekommt die Liste mit dem nächsten TestFlight-Build.
