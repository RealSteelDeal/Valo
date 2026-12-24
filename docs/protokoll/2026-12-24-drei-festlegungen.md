# Drei Festlegungen aus dem Code-Review Frontend (24. 12. 2026)

Auftrag: Lukas, 24. 12. 2026, Karte „Sollen die drei offenen Festlegungen aus den Resten gebaut werden?“, Wahl „Alle drei wie empfohlen“. Die Punkte stammen aus dem Code-Review vom 23. 12. (`2026-12-23-code-review-frontend.md`) und waren zurückgestellt, weil sie eine Festlegung brauchen.

## Was

| Punkt | Fund | Umsetzung |
| --- | --- | --- |
| Gegengewicht bis 0 kg | Rest zu Paket E | `progressionHint`: Reicht ein Schritt bis 0 oder darunter, Vorschlag 0 kg mit `free: true`; die Einheit zeigt „Ohne Unterstützung: 0 kg“. Vorher endete die Steigerung beim kleinsten Gegengewicht (G) |
| Hinweis bei vollem Speicher | SYNC-06 | `storage.js`: `storeQuiet` für `tl-live`, `tl-live-sync` und Kontofelder; je Schlüssel ein Hinweis (eigener `UndoToast` im Layout, oben; in der Einheit ihr Hinweis-Platz mit dem Rang „prüfen“: wartet hinter „Rückgängig“ und weicht ihm), 8 s, höchstens einmal je Minute, solange es nicht klappt. Vorher wird wie beim Ablegen der Auswertungs-Cache verworfen. Texte T4: laufende Einheit „Speicher auf dem Gerät voll – deine Eingaben bleiben nur, solange die App offen ist. …“, sonst der vorhandene `FULL_TEXT` |
| Kennung aus der laufenden Einheit | EINHEIT-02, SYNC-07 | `client_id` = `live.s.sid`. Outbox: `sent` am Eintrag; findet der Upload die Einheit schon am Server und hat dieses Gerät sie sicher nicht selbst angelegt (nie gesendet, oder gesendet und dort stehen schon Sätze), vergleicht er Sätze und Ausdauer-Teile (`compareServer`): gleich = Eintrag entfällt, die Einheit gilt als hochgeladen; abweichend = die eigene Fassung geht unter neuer Kennung als zweite Einheit hoch; erst ein Teil am Server und jünger als 2 Minuten = warten |

**Revision:** Der dritte Punkt ändert die Festlegung vom 14. 12. 2026 („Speichern beide Geräte dieselbe Einheit ohne Netz, entstehen zwei Einheiten“, `einheit-geraete.md` Abschnitt 5). Grund: Die doppelte Einheit musste von Hand gelöscht werden; die damalige Sorge (doppelte Sätze bei gemeinsamer Kennung) fängt `sent` ab.

**Budget:** „größte Datei“ 80 → 82 kB, gemessen 80,2 (gemeinsamer Chunk mit der Outbox); Erstaufruf 421,2 von 425, Skripte 870,3 von 880.

## Grenzen

- Nachtrag am selben Abend (Lukas, Karte „Was soll mit Einträgen passieren, die nur am zweiten Gerät stehen?“, Wahl „Bei Abweichung beide behalten“): Der erste Stand verwarf die Fassung des zweiten Geräts still. Jetzt geht sie bei abweichenden Sätzen oder Ausdauer-Teilen als eigene Einheit hoch.
- Verglichen werden Sätze (Übung, Satznummer, kg, Wdh, Sekunden, Art) und Ausdauer-Teile (Phase, Rolle, Minuten, Gerät). Notiz, Schulterwert, Puls, Gerätewerte, Reserve, Versagen und die Marke „unklar“ zählen nicht; unterscheiden sich nur sie, gilt die Fassung des ersten Geräts.
- Ein Gerät mit älterem App-Stand vergibt weiter eine eigene Kennung, dann entstehen wie bisher zwei Einheiten.
- Fehlte dem zweiten Gerät die Antwort auf sein eigenes Anlegen und lädt das erste in denselben Sekunden hoch, können Sätze doppelt entstehen.
- Kontofelder: Bei vollem Speicher sieht die Seite den neuen Wert weiter, er ist aber nicht gesichert; der Hinweis sagt das, `set()` wirft nicht (zu viele Aufrufer ohne Fehlerweg). Backlog.

- Bei 0 kg Gegengewicht gibt es keinen Hinweis „Mehr Unterstützung“ (`regressionHint` verlangt kg > 0) und die Zusammenfassung hebt 0 kg nicht als Bestwert hervor (LOG1-02, Backlog).
- Der erste scheiternde Schreibzugriff verwirft den Auswertungs-Cache `tl-stats` (wie beim Ablegen); ohne Netz fehlen dann Vorwerte aus dem Cache, bis er neu geladen ist.

## Gegenprüfung

Zweite Gegenprüfung nur zum Nachtrag „Bei Abweichung beide behalten“: 2 P1, 2 P2, kleinere. Behoben: (P1) Riss der Vergleich ab, blieb der Eintrag als „gesendet“ stehen und hätte beim nächsten Mal die noch leere Einheit des anderen Geräts gefüllt; jetzt wird „nie gesendet“ sofort zurückgestellt (Test). (P1) Bearbeiten oder Löschen unter der alten Kennung hätte nach dem Abspalten die Einheit des anderen Geräts getroffen; der abgespaltene Eintrag merkt sich die alte Kennung (`from`, `splitOff`), die Seite meldet dann „missing“ statt zu schreiben. (P2) „Warten“ richtet sich nach dem jüngsten Satz bzw. Teil des anderen Geräts, nicht nur nach dem Anlegen der Einheit, und weckt sich nach 2 Minuten selbst. Offen: Geht die Uhr des Geräts mehr als 2 Minuten vor, wartet es nicht; scheitert das Merken der eigenen Server-Kennung an vollem Speicher und stirbt die Seite, kann die eigene halbe Einheit als fremde gelten (selten).

Unabhängiger Prüfer, nur der Diff: 2 P1, 2 P2, kleinere. Behoben: (P1) `sent` wurde nach einem abgewiesenen Versuch zurückgesetzt bzw. beim erneuten Ablegen (zweiter Tipp, Rückgängig nach Löschen) überschrieben; danach hätte das Gerät seine eigene, ohne Antwort angelegte Einheit für die eines anderen gehalten und ihre Sätze verworfen. Jetzt bleibt gesendet gesendet (Test). (P2) Der Speicher-Hinweis hatte denselben Rang wie „Rückgängig“ und ersetzte ihn; jetzt Rang „prüfen“. (P2) Der Hinweis des Layouts lag auf dem Platz der Seiten-Hinweise; jetzt oben. Dazu: nichts als gemeldet merken, solange kein Empfänger angemeldet ist; zwei Doku-Stellen.

## Folgenprüfung

- Weitere Stellen, die eine `client_id` für eine laufende Einheit vergeben: keine; Nachtragen und Aktivitäten haben keine laufende Einheit und behalten `newClientId`.
- Apple Health („einmal je `client_id`“), Zusammenfassung und `recentUploads` lesen die Kennung nur, Form unverändert (Startzeit plus Zufall).
- Weitere stille `localStorage.setItem` mit Kontodaten: Caches (`tl-stats`, `tl-catalog`, `tl-outbox-done`) dürfen scheitern, sie kommen mit dem nächsten Abruf wieder.
- Alte Clients: Einträge ohne `sent` verhalten sich wie bisher; kein neues Feld am Server, kein neuer `tl-*`-Schlüssel.

iOS: gleicher Build; der Hinweis ist ein Toast der Web-Schicht. Nichts Natives nötig.
