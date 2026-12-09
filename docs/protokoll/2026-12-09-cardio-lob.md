# 9. 12. 2026 – Cardio: Lob und Anstoß

Frage des Nutzers: Berücksichtigt das Belohnungssystem Cardio, auch wenn man „es wieder geschafft“ hat, und gibt es einen Anstoß fürs nächste Mal? Stand vorher: gefeiert wurde nur ein übertroffener Bestwert (PR 141). Vorschlag am 9. 12. 2026 vom Nutzer freigegeben („Ja, Lob und Anstoß bauen“).

## Was gebaut ist

- **`cardioFeedback.js` (neu, rein):** Vergleich des Hauptteils mit dem letzten Hauptteil am selben Gerät in einer Einheit gleicher Art über Dauer und Intensität (je Gerät: Watt, U/min, Stufe, Schritte/min, km/h, min/km). Zustände `held` („Wieder geschafft: … wie zuletzt.“), `better` („Besser als zuletzt: …“), `less` (nur „Heute …, zuletzt ….“).
- **Anstoß:** genau eine Stellschraube. Nach „gleich“ die Dauer (+10 %, mindestens 1 min), nach „länger“ bzw. ab 60 min die Intensität einen kleinen Schritt (Stufe +1, +5 W, +2 Schritte/min, +0,2 km/h, 5 s je km), nach „weniger“ zurück zum letzten Stand.
- **Zusammenfassung:** Karte „Ausdauer“ unter „Neue Bestwerte“ mit Zeile je Gerät und „Nächstes Mal: …“ (höchstens zwei Geräte).
- **Timer-Karte:** „Ziel heute: …“ am Hauptteil, sobald das Gerät gewählt ist, bis der Teil erledigt ist. Nur Text, nichts wird eingetragen.
- **Bestwert U/min** am Rad (ab 10 min wie die anderen Tempo-Werte).
- `cardioParts` trägt je Teil die Art der Einheit (`kind`), `partsOf` nimmt sie als dritten Parameter.

## Entscheidungen (alle (G), keine geprüfte Quelle; dem Nutzer so gesagt)

- „Gehalten“ = höchstens 2 % unter dem letzten Mal; mehr = besser.
- Nur der Hauptteil; Aufwärmen und Cool-down sollen nicht gesteigert werden. Erstes Mal am Gerät: keine Zeile.
- Vergleich nur innerhalb derselben Art der Einheit (Ausdauer nach der Kraft gegen Ausdauer nach der Kraft).
- Reihenfolge erst länger, dann intensiver; Dauer-Anstoß bis 60 min; U/min ist nie Ziel.
- Dämpfung: nur bei „Erfolge zeigen“; bei J3 (Schulterwert ab 4, Schulterwert steigt, gesperrt) und „ärztlich klären: Ja“ kein Anstoß zu mehr, keine Lob-Farbe. Kein Gold, keine Haptik, keine Bewegung (Gold bleibt den Bestwerten).
- Geschätzte Startwerte aus dem Thread „Cardio-Fortschritt“ werden nie gespeichert (`cardioJourney.js` rechnet nur zur Anzeige) und lösen deshalb kein Lob aus.

## Alte Clients, Datenschutz

Kein neues Feld, keine Migration, kein neuer Speicher (die Zusammenfassung `tl-last-summary` trägt `cardioFeedback` zusätzlich). Keine neue Datenschutz-Fassung. Nie in Mitteilungen, CSV, Health oder Push (Test).

iOS: gleicher Build in der WKWebView, nichts Natives nötig.

## Offen

- ~~Die Einheit liest den Auswertungsstand nur beim Öffnen; direkt nach dem App-Start fehlen „Zuletzt“ und „Ziel heute“, bis der Stand einmal geladen ist.~~ Erledigt 9. 12. 2026 (Nachtrag): Fehlt der Stand ganz, lädt die Einheit ihn einmal nach (nur online); bei einem vorhandenen, älteren Stand bleibt es beim Lesen, damit im Studio kein Abruf beim Öffnen nötig ist. Test `cardio-lob.spec.js` „ohne geladenen Auswertungsstand“.

## Prüfungen

- Unit: `cardioFeedback.test.js` (11 Tests), alle Unit-Tests grün.
- E2E: `cardio-lob.spec.js` (6 Tests, 390/360 px), voller Lauf siehe PR.
