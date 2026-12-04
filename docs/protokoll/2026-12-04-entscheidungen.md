# 2026-12-04 · Entscheidungen nach Empfehlung

Kein Code. Hält die am 4. 12. 2026 getroffenen Entscheidungen fest; die Konzepte liegen unter `docs/konzepte/` (Index: `docs/konzepte/README.md`), das Musterbuch unter `design/`.

## Auftrag
Der Nutzer hat am 4. 12. 2026 beauftragt, alles aus dem Backlog zu bauen, alle offenen Fragen nach der Empfehlung zu entscheiden („vertraue bei allen Fragen auf deine Empfehlung“) und selbst zu mergen und zu releasen. Die Entscheidungen unten sind damit pauschal freigegeben.

## Ziele im Trainingsprofil (`docs/konzepte/ziele-steuerung.md`)
- **Z1 Gewicht:** Richtung aus Zielgewicht gegen aktuelles Gewicht, ohne eigenes Ziel „Abnehmen“ und ohne weitere Frage; nur ein Zielgewicht unter dem aktuellen Gewicht hebt das Ausdauer-Wochenziel (bis 250 min), Kraft bleibt; ohne Zielgewicht das Gesundheits-Minimum 150 min. Grund: 150–250 min bringen wenig, > 250 min deutlicheren Gewichtsverlust [71]; Werte (G).
- **Z2 Kraft:** schwererer Bereich nur an der ersten Hauptübung jedes Krafttags und nur, wenn Kraft höher gewichtet ist als Muskelaufbau (ab 6 Monaten 6–8 Wdh und 2 min Pause, sonst 8–10 Wdh); Übungen mit Klären- oder Meiden-Tag ausgenommen. Grund: Maximalkraft steigt mehr mit schweren Lasten und der Hauptübung früh in der Einheit [1].
- **Z3 Gewichtung:** wählt nur den Wert innerhalb einer belegten Spanne und den Vorrang beim Kürzen; je Stellschraube das Maximum der Ziele, Profilangaben zu Tagen und Minuten gehen vor. Grund: keine Quelle für eine Verrechnung, deshalb die kleinste Wirkung (G).

## Körpergewicht/BMI (`docs/konzepte/bmi-uebungen.md`)
- **B4 Was fällt schwer:** zwei Kategorien, „Am Boden“ (Hinlegen/Aufstehen, Stütz auf den Händen) und „Stoßbelastung“ (Laufband laufen hinter Rad und Crosstrainer); Eigengewicht über die Erfassungsart Gegengewicht, keine eigene Kategorie. Grund: Auswahl nach Beweglichkeit und Vorliebe [61][64]; Rad/Crosstrainer belegt nur bei Schmerz [66][68], sonst (G).
- **B5 Automatik:** ab BMI ≥ 30 wird automatisch umsortiert, mit vier Leitplanken:
  1. nur umsortieren, nichts streichen [65];
  2. sichtbare Zeile mit „Warum?“;
  3. „Nicht nötig“ schaltet dauerhaft ab;
  4. Gegenprüfung Taille/Größe < 0,5 nach NICE NG246 1.9.14 (bei jedem BMI ≥ 30, ohne Obergrenze).
  Schwelle und Gegenprüfung sind (G): Keine Quelle knüpft eine Übungsregel an den BMI, 30 ist nur als Klassengrenze belegt; die Person entscheidet [61][64]. Keine Plan-Check-Regel, kein Tausch-Signal; die Sortierung gilt auch in „Plan aktualisieren“.
- **B6 Quellen:** neue Quellen als eine Liste ab 61 ohne Doppelte (`docs/konzepte/quellen-neu.md`); zitierfähig nur am Original geprüfte Quellen.

## Design (`docs/konzepte/design.md`, Kapitel 18)
- **Studio ist Standard-Theme** für alle; Puls und Klar als Wahl unter Darstellung.
- **Studio-Festlegung vorerst abgenommen** (Archivo statt Barlow Condensed, eckige Formen, Hinweise in Graphit); Feinschliff nach dem ersten Bauen in R1/R2.
- **Wortmarke vorerst weiter in Barlow** (als Pfade).
- **Logo A „Hantel-Puls“** mit kleiner Variante unter 24 px.
- **Farben je Theme merken** (G).
- **Ein App-Icon** für alle Themes, keine alternativen App-Icons je Theme.

## Plan aktualisieren, #29 (`docs/konzepte/plan-aktualisieren.md`)
- **`sessions.plan_trace` ja**, nur additiv, nie CSV, Apple Health oder Mitteilungen. Grund: ohne Feld keine Signale S5, S7–S13. `rv` = Fingerabdruck der Routinen-Blöcke, nicht `templates.updated`.
- **Schwellen wie vorgeschlagen** („3 von 4“, „Ziel + 10 min“, „Nicht jetzt“ ruht 8 Wochen; G). Grund: vorsichtig genug, Trend statt Einzelwert.
- **Soll verfehlt (S4):** Krafttag → Bonus erlaubt, solange das Soll ≥ 2 bleibt; **Halteplan mit 1 Krafttag nur auf ausdrücklichen Wunsch** mit Hinweis „unter der Leitlinie“, **nie ab 65**. Grund: Leitlinie ≥ 2 [WHO 2020][ACSM 2011], Halten mit 1 Einheit [Spiering 2021].
- **Vorauswahl:** nur die Sicherheitsänderungen S1/S2 vorab angehakt, alles andere abgewählt. Grund: keine stillen Planänderungen.

## Weitere Entscheidungen
- **A1–A24** (Einfach & Onboarding, Plan aktualisieren, Ziele, BMI) mit Grund je Zeile: `docs/konzepte/entscheidungen.md`.
- Die Paket-Konzepte führen ihre Entscheidungen jeweils selbst, alle „entschieden (Empfehlung)“: Freunde (`freunde.md` Abschnitt 8, D1–D31), Verschlüsselung (`freunde-e2e.md` Abschnitt 0), Paket 3 (`auswertung-p3.md` Abschnitt 6), Paket 4 (`koerper-p4.md` Abschnitt 6), Paket 5+6 (`extras-p56.md` Abschnitt 6), PR C #17 (`studio-ios-p17.md` Abschnitt 6).

## Prüfung
Konzepte und Musterbuch vor der Ablage anonymisiert (keine Namen, E-Mail-Adressen, Studio-Namen und -Domains, Gesundheitsdaten oder lokalen Pfade).

## Offen
Keine Entscheidungen. Umsetzung in den PR-Schnitten der Konzepte.
