# Kraftziel je Übung (1. 1. 2027)

Auftrag (Lukas, 1. 1. 2027): „Starte mit allen 4“, davon Punkt 1. Nach Skizzen mit Bildern gewählt: „Kraftziel: 1 B, 2 A, 3 B“.

## Was man sieht

- **Ziel setzen (1 B):** Anleitung einer Übung, Reiter „Bestwerte“, „Ziel setzen“. Gewicht und Wiederholungen, vorgewählt sind die Wdh aus der Routine und rund 10 % mehr Gewicht. Ein schon geschafftes Ziel lehnt das Formular mit dem Tag ab, an dem es geschafft war.
- **Stand (2 A):** Oben auf „Bestwerte“ steht das beste Gewicht mit genug Wdh, was noch fehlt, und ein Balken vom ersten Satz bis zum Ziel. Wurde schwerer gehoben, aber mit zu wenigen Wdh, sagt es eine Zeile. Geschafft: Tag und goldene Karte, dazu „Neues Ziel setzen“.
- **„Deine Ziele“ (3 B):** Karte im Verlauf, nur wenn es Ziele gibt. Das nächste am Ziel steht oben, geschaffte am Ende.

## Festlegungen beim Bau

- Gespeichert wird nur das Ziel (`users.lift_goals`). Start, Stand und Tag rechnet die App aus den Einheiten; wird eine Einheit korrigiert oder gelöscht, stimmt das Ziel von selbst wieder.
- Unterstützte Übungen zählen nach unten (weniger Gegengewicht), Eigengewicht nur nach Wdh, Zeit-Übungen nach Sekunden.
- Bei Kurzhantel- und Langhantel-Übungen mit Einträgen von vor dem 17. 12. 2026 zählen diese erst nach „Alte Einträge prüfen“, weil unklar ist, worauf sich das Gewicht bezog. Aus Strong oder Hevy Übernommenes zählt sofort, dort fragt schon die Vorschau danach.
- Gold richtet sich nach denselben Regeln wie bei Bestwerten. Bei Übungen unter „Meiden“ lädt die App zu keinem Ziel ein; ein schon gesetztes bleibt sichtbar.
- Keine Angabe, bis wann das Ziel erreicht ist: dafür fehlt eine geprüfte Quelle.
- Datenschutz-Fassung 23: Die Ziele sind neue Daten am Konto, die Liste „Was gespeichert wird“ nennt sie. Jedes Konto bestätigt beim nächsten Start einmal die neue Fassung.

iOS: gleicher Build, nichts Natives nötig. Ohne neue App-Version zeigt die installierte iPhone-App die Ziele nicht, lässt sie aber unverändert am Konto.

## Prüfung

Unabhängige Gegenprüfung des ganzen Diffs: 12 Funde (1 hoch, 3 mittel, 8 niedrig), alle behoben. Die wichtigsten: zwei Browsertests mit alter Datenschutz-Fassung; das Formular ging zu, wenn die Übungsliste nachlud; Gold hing an ausgeblendeten Schulterwerten; der Fehler „schon geschafft“ stand schon beim Tippen da.

Folgenprüfung: Die Dauerregel „gleiche Übung, neues Objekt“ schützt jetzt auch Reiter und Notiz der Übungsseite. Nach „Alles stimmt“ rechnet auch „Kraft · von Anfang bis heute“ sofort neu. Ausgeblendet wird der Hinweis „Ziel entfernt“ mit dem Schließen der Übung, damit er keine Leiste der Seite darunter verdeckt.

Nicht geprüft: am iPhone und mit echten Daten von Lukas; WebKit prüft nur die CI.

## Gemeinsames Release

PR 302 führt auch PR 298 (E-Mail ändern), 299 (Intervall-Timer), 300 (Import aus Strong oder Hevy), 301 (Übungsbilder ohne Netz) und 304 (Passwort per Mail) zusammen. Geprüft am gemeinsamen Stand:

- Kraftziel und Import: Übernommene Einheiten mit altem Datum zählten fürs Ziel erst nach „Alte Einträge prüfen“, obwohl ihr Gewichtsbezug geklärt ist. Behoben, mit Test.
- Datenschutz: eine Fassung 23 für das ganze Release. Die Prüfsumme ist neu gerechnet, weil mit PR 298 die vorbereitete Mail an den Betreiber wegfällt; der Text der Erklärung ist derselbe wie in PR 302 vorher.
- Budget neu gemessen: Skripte 914,0 kB (Grenze 920), Stile 100,5 (101), Erstaufruf 383,5 (395).

## Nachtrag: „Ziel geschafft“ in der Zusammenfassung

Auf die Frage, ob die Zusammenfassung ein geschafftes Ziel melden soll, sagte Lukas am 1. 1. 2027 „ja“.

- Keine eigene Karte: „Ziel geschafft“ steht in der Karte mit den Bestwerten, je Übung eine Zeile, Ziele zuerst. Oft ist ein geschafftes Ziel zugleich ein Bestwert, zwei Karten würden dieselbe Übung zweimal nennen. Der Bestwert steht dann in der Zeile der Übung. Kommt ein Bestwert einer anderen Übung dazu, nennt der Titel beides: „Ziel geschafft, neuer Bestwert“.
- Nur die Einheit, die das Ziel zum ersten Mal schafft, meldet es. Ohne geladenen Verlauf meldet sie nichts, weil das Ziel längst geschafft sein könnte.
- Gold und Leuchten nach denselben Regeln wie bei Bestwerten.
- Nachgetragene und bearbeitete Einheiten haben keine Zusammenfassung; dort zeigen es die Übung und „Deine Ziele“.

iOS: gleicher Build, nichts Natives nötig.

Geprüft: 2113 Unit-Tests, Lint, svelte-check, 67 Browsertests in Chromium rund um Zusammenfassung, Erfolge, Teilen und Einheit. Unabhängige Gegenprüfung ohne Logikfehler; übernommen: nur rechnen, wenn es Ziele gibt, und der Eintrag im Changelog. Folgenprüfung: „Teilen“ nennt weiter nur Bestwerte, sonst keine weiteren Fundstellen. Bewusst so: Hat ein anderes Gerät das Ziel eben erst geschafft und dieses den Verlauf noch nicht geladen, meldet es das Ziel noch einmal, wie bei Bestwerten.
