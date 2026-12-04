# Entscheidungen nach Empfehlung (4. 12. 2026)

Der Nutzer hat am 4. 12. 2026 alle offenen Fragen an die Empfehlung aus dem Kontext übergeben („vertraue bei allen Fragen auf deine Empfehlung“). Diese Liste ist maßgeblich und schließt die offenen Punkte in einfach-onboarding.md (Abschnitt 6 „Noch offen“), plan-aktualisieren.md (Abschnitt 8), ziele-steuerung.md und bmi-uebungen.md.

| # | Frage | Entscheidung | Grund |
|---|---|---|---|
| A1 | `sessions.plan_trace` | ja, nur additiv, nie CSV/Health/Mitteilungen | Ohne Feld keine Signale S5, S7–S13 |
| A2 | Schwellen „3 von 4“, „Ziel + 10 min“, „Nicht jetzt“ 8 Wochen | wie vorgeschlagen (G) | vorsichtig genug, Trend statt Einzelwert |
| A3 | S4 Soll verfehlt | Krafttag → Bonus erlaubt, Soll bleibt ≥ 2; Halteplan 1 Tag nur auf ausdrücklichen Wunsch mit Hinweis „unter der Leitlinie“, nie ab 65 | Leitlinie ≥ 2 [WHO 2020][ACSM 2011], Halten mit 1 Einheit [Spiering 2021] |
| A4 | Vorauswahl | nur Sicherheitsänderungen (S1/S2) vorab angehakt, Rest abgewählt | keine stillen Planänderungen |
| A5 | `plan_trace.rv` | Fingerabdruck der Routinen-`blocks` vor `cutPlan`, nicht `templates.updated` | `updated` ändert sich bei Umbenennen/Sortieren/Archivieren |
| A6 | Muskelaufbau-Ziel: etwa 10 Sätze je große Gruppe | ja, nur innerhalb der Minuten (Kürzen über `cutPlan`) | [ACSM 2026][Schoenfeld 2017] |
| A7 | Zone 2 bis 40 min | nein, Obergrenze bleibt 30 min je Krafttag; mehr Ausdauer über Ausdauertage (G) | Krafttag bleibt in der Zeit |
| A8 | Muskelaufbau-Ziel: Pausen mindestens 75 s | ja, nur im Planvorschlag (Plan aktualisieren ändert nie Pausen); Beleg laut quellen-neu.md, sonst (G) | längere Pausen günstiger für Muskelaufbau (Grgic 2018, Schoenfeld 2016, Prüfstand laut Liste) |
| A9 | Dehnblock bei Gesundheit/Rücken | nein (verworfen) | kein Beleg für Vorbeugung, Bauch-/Stabilisationsprogramm ebenfalls nicht belegt [Saragiotto 2016][Smith 2014] |
| A10 | Sitzarbeit → 300 min | nein (verworfen); bleibt Plan-Check-Hinweis „Sitzen unterbrechen“ | Profil-Minuten gehen vor, keine stille Erhöhung |
| A11 | Bedingung Tipp `far_from_failure` | unverändert | funktioniert, keine neue Evidenz |
| A12 | Zitierfähigkeit Zusammenfassung | am Originaldatensatz gelesene Zusammenfassung zählt als geprüft, Evidenzart „nur Zusammenfassung geprüft“ wird im „Warum?“ angezeigt | entspricht bestehenden Einträgen in sources.js |
| A13 | Einschränkung mit `impact` → Cardio-Vorbelegung | ja: Rad bzw. Crosstrainer vorziehen, nur wenn die letzte Wahl Laufband laufen ist oder fehlt (G) | eigene Angabe des Nutzers, nur Reihenfolge |
| A14 | `kr` über `hand_support` als „Am Boden“ | ja | Stütz auf den Händen gehört laut B4 dazu |
| A15 | Grabstein „Trainingsprofil löschen“ | behält nur ein gesetztes Opt-out (`prefs.floor/impact = false`), sonst nichts | sonst käme die BMI-Automatik ungefragt zurück |
| A16 | Zustimmung vor „Über dich“ | ja; ohne Zustimmung entfallen „Über dich“ und „Gesundheit“ | Körperdaten steuern den Plan |
| A17 | `SuggestSheet` | entfällt, „Plan neu vorschlagen“ nutzt den Onboarding-Ablauf mit Verzweigung zu „Plan aktualisieren“ | ein Weg statt zwei |
| A18 | „Nicht nötig“ | setzt beide noch offenen Kategorien auf „aus“, mit 5 s Rückgängig | eine Handlung |
| A19 | Quellen | alle 61–86 in einem PR (U2) in Trainer-Bericht und sources.js | `sources.test.js` prüft die Liste exakt |
| A20 | [5] PAR-Q+ | bleibt in sources.js mit Vermerk „Original nicht abrufbar“, nicht als alleiniger Beleg | Belegpflicht |
| A21 | NICE NG246 1.9.10–1.9.14 | in U2 am Original prüfen; gelingt es nicht: Gegenprobe Taille bleibt (G), Text ohne Leitlinien-Zitat | Belegpflicht |
| A22 | [1] ACSM 2026 bei Adipositas | nicht als Beleg für Regeln bei Adipositas | Geltungsbereich ungeprüft |
| A23 | Ausdauertage aus Ziel-Lücke | nie mehr Tage als im Profil; ohne Profilangabe höchstens 2 Ausdauertage zusätzlich zu den Krafttagen (G) | Überforderung vermeiden |
| A24 | Gegenprobe Taille ab BMI 35 | gilt ohne Obergrenze (wie entschieden), Hinweis im „Warum?“ | B5 |
