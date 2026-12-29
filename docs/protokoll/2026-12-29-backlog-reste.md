# Kleine Fehler und Reste aus dem Backlog (29. 12. 2026)

Auftrag (Lukas): „Backlog bitte fortsetzen“. Gewählt ist ein erstes Paket aus Punkten, die keine Entscheidung und kein Apple-Konto brauchen.

## Einträge

| Bereich | Änderung |
| --- | --- |
| Verlauf | Zurück aus Einheit und Aktivität führt in den gezeigten Zeitraum (`von=zeitraum&z=…&d=…`, `backTarget.js`), auch nach Speichern, Löschen und Nachtragen |
| Verlauf | „Widerstand“ statt „Stufe“ am Rudergerät in Diagramm, Kennzahlen, Bestwerten, Zusammenfassung und Hilfetexten |
| Verlauf | „Ø 4 Wochen“ mit drei Wochen Vorlauf (`TREND_LEAD`), der Vorlauf selbst ist nicht zu sehen |
| Einheit | „Rest kürzen“: angehängte Sätze zählen mit und fallen zuerst weg (`splitCut`), die Aufwärmzeit fällt nach dem ersten Satz nicht noch einmal an |
| Einheit | Geplante Countdown-Hinweise werden auch storniert, wenn der Trainer inzwischen schweigt |
| Start | Tipp „Sitzen unterbrechen“ schweigt in einer Pause; Legende der Wochenleiste nennt auch „an einem anderen Tag erledigt“ und „andere Einheit gemacht“, wenn sie vorkommen |
| Teilen | Hinweis, wenn das Bild nicht entsteht (Einheit und Plan) |
| Mitteilungen | Abo nach dem Start und danach höchstens täglich neu melden; wird währenddessen ausgeschaltet, bleibt es aus |
| Server | Passwort im Dashboard entfernt die Passkeys des Kontos; Manifest als `application/manifest+json`; Tests der Mitteilungen lesen alle Dateien des Pakets |
| Code | `serverDate` statt `Date.parse(x.started)`; `uniqueKeyError` nur noch bei `validation_not_unique`; acht nur von Tests genutzte Funktionen entfernt |

## Bewusst nicht gemacht

- Der Server löscht Abos bei 401/403 weiter nicht: Der Fehler kann von ihm selbst kommen (Schlüssel) und träfe dann alle Konten.
- `pushsubscriptionchange` im Service Worker: Die tägliche Meldung deckt den Fall ab, sobald die App geöffnet wird.
- Fotos „Sichern“ bleibt bei `shareFiles` (mehrere Dateien auf einmal).

## Gegenprüfung (unabhängig, ohne Kenntnis des ersten Durchgangs)

Zwei Fehler gefunden und behoben: „Rest kürzen“ strich geplante vor angehängten Sätzen, die Übung galt dann zu früh als fertig; die Abo-Meldung konnte ein gleichzeitiges Ausschalten überholen. Übersehen und nachgezogen: Rückweg beim Nachtragen, „Stufe“ in zwei Hilfetexten, Hinweise beim Neuplanen eines Timers. Offen im Backlog: „Rest kürzen“ fehlt, wenn nur noch angehängte Sätze offen sind.

## Folgenprüfung

- **`started` vom Server:** keine weitere Stelle mit `Date.parse`.
- **„Stufe“ am Rudergerät:** `cardioFeedback.js` wertet dort nur Watt aus. Die CSV-Spalte „Stufe“ gilt für alle Geräte und bleibt.
- **Speicher:** keine neuen `tl-*`-Schlüssel. **Datenschutz:** keine neuen Daten, Fassung unverändert.
- **Budget:** Skripte 873,2 von 880 kB, Stile 96,1 von 98, Erstaufruf 422,7 von 425.

## Nicht geprüft

Echtes iPhone. iOS: gleicher Build, keine nativen Teile berührt; die Abo-Meldung betrifft nur Web Push, die iPhone-App meldet ihr Gerät schon selbst (`syncRemote`).
