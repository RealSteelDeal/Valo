# Musterbuch

`musterbuch.html` ist das Musterbuch des Redesigns als eine Datei ohne externe Anfragen: Schriften (base64), Lucide-Icons, Logos, Tokens, Grundbausteine und alle Abschnitte sind eingebettet. Zum Ansehen die Datei lokal im Browser öffnen; Theme (Studio, Puls, Klar), Modus und Farben lassen sich in der Kopfleiste umschalten.

Planungsstand vor der Umsetzung (4. 12. 2026), maßgeblich sind Code und `CLAUDE.md`. Das Konzept dazu steht in [`docs/konzepte/design.md`](../docs/konzepte/design.md), Kapitel 17 beschreibt Aufbau und Abschnitte. Beispieldaten sind fiktiv („Alex“, `alex@example.com`).

| Pfad | Inhalt |
|---|---|
| `musterbuch.html` | gebautes Musterbuch (eine Datei) |
| `logo/` | Logo-Entwürfe A, B, C (farbig, einfarbig, auf Akzent, App-Icon), kleine Variante von A und Wortmarke; entschieden ist A mit kleiner Variante |
| `licenses/` | Lizenzen der eingebetteten Schriften (Inter, Archivo, Barlow Condensed: SIL OFL 1.1) und der Icons (Lucide: ISC) |

Die Quellen des Musterbuchs (Abschnitte, Generator, Build- und Kontrastskripte) liegen nicht im Repo. Die Tokens erzeugt seit R1 `web/scripts/tokens.mjs` (`npm run tokens`).
