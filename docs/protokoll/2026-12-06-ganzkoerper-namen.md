# 6. 12. 2026 – Namen der Ganzkörpertage

**Anlass:** „Ganzkörper A · Knie“ und „Ganzkörper B · Hüfte“ klangen nach Beschwerden an Knie bzw. Hüfte. Festlegung des Nutzers: Namen nach dem Körperteil, auf den sich die Hauptübung konzentriert.

**Änderung:** `DAY_TEMPLATES.full_a/full_b` in `web/src/lib/suggest.js`
- „Ganzkörper · Beine“ (Hinweis „Schwerpunkt Oberschenkel vorne.“)
- „Ganzkörper · Rücken“ (Hinweis „Schwerpunkt Gesäß, Oberschenkel hinten und Rücken, andere Geräte.“)

Wortlaut vom Nutzer festgelegt („Ganzkörper · Beine“, „Ganzkörper · Rücken“; ein erster Entwurf mit den Muskelnamen der App, „Oberschenkel vorne“ bzw. „Gesäß & Oberschenkel hinten“, wurde vor dem Ausrollen ersetzt). Die Hinweise nennen weiter die Muskelnamen. Der Name passt auch nach einem Tausch der Hauptübung, weil der Ersatz denselben Platz (`knie` bzw. `huefte`) füllt. „Ganzkörper A/B“ bleibt der Name des Schemas (Startpunkt, Aufteilung).

**Bestand:** Schon angelegte Routinen behalten ihren Namen (umbenennbar unter „Plan“); gilt für neu angelegte Routinen aus Startpunkt und Planvorschlag. Keine Migration, kein neues Feld.

**Tests:** Erwartungen in `routine.test.js`, `plan.test.js`, `suggest.test.js`, `ganzkoerper.spec.js`, `suggest.spec.js`, `ui.spec.js`.

iOS: nur Texte, kein natives Gegenstück.
