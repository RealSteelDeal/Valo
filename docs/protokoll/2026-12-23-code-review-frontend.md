# Code-Review Frontend, Umsetzung (23. 12. 2026)

Auftrag Lukas 23. 12. 2026: kompletter Code-Review. Der Teil Frontend (`web/`) ergab 172 Funde (5 P1, 48 P2, 119 P3) aus neun Prüfern je Bereich und einer Gegenprüfung ganzer Abläufe; Belege je Fund in den Projektdateien `code-review-2026-12-23/frontend/`. Lukas wählte per Karte „B sofort, dann A und E“.

## Paket B: Jahreswechsel

- **TEST-01 (P1):** `loadRefReview.js` ließ das Jahr weg, wenn es das laufende ist, und las dafür die echte Uhr; `loadRefReview.test.js` erwartete „14.12.“. Ab 1. 1. 2027 wäre der Job `test` rot gewesen, damit kein Image und kein Ausrollen. `reviewRows(entries, key, before, now)` nimmt die Uhr als Parameter, der Test gibt sie mit und prüft auch das Folgejahr („14.12.2026“). `altdaten.spec.js` hält die Uhr des Browsers im Jahr der Testdaten fest.
- **LOG2-01 (P2):** Monatsaufgaben „Anstrengung“ und „Reserve“ nahmen das Ziel aus den Wochen des Monats (ISO, Donnerstag), zählten aber nur Einheiten des Kalendermonats. Bei der Umsetzung zeigte sich dasselbe für „Kraft“ und „Ausdauer“: Die fünfte Dezember-Woche endet am 3. 1., die Zeile sprang aber am 1. 1. auf Januar. **Festlegung (G), Revision von „je Kalendermonat“:** Die Aufgabe gehört zu den Wochen, deren Donnerstag im Monat liegt (`taskMonth`); Wahl, Zeile, Ziel und Zählung nutzen dieses Raster. Folge: Vom 1. bis 3. 1. 2027 steht noch „Monatsaufgabe Dezember“, am 30. 11. schon „Dezember“.
- **TEST-09 (P3):** Der Zeittest in `plates.test.js` (20 ms) scheiterte unter Last in 4 von 12 Läufen; Grenze 250 ms.
- **LOG2-15 (P3), nicht geändert:** „Dein Jahr“ zählt Einheiten nach Kalenderjahr und Wochen nach ISO-Jahr (gewollt laut Test). Bleibt im Backlog.

Folgenprüfung: `grep` nach `new Date().getFullYear()` in `web/src/lib` und den Seiten: weitere Stellen (`summary.js`, `quick.js`, `tips.js`) bekommen die Uhr schon als Parameter; `koerper/+page.svelte` und `einheiten/bearbeiten/+page.svelte` lesen die echte Uhr nur für die Anzeige, ihre Specs prüfen ohne Jahr. `monthKey(now)` als Monat der Aufgabe: keine weiteren Fundstellen außerhalb von `monthTask.js` (Aufrufer nutzen `monthRow`, `chooseTask`, `monthCelebration`).

iOS: gleicher Build, kein natives Gegenstück.
