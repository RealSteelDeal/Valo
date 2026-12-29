# Abstand am Symbol, Ausdauer-Schnitt in „Dein Jahr“ (29. 12. 2026)

Anlass: Nebenfund beim Bebildern der Bedienfragen (am Knopf „Bearbeiten“ klebte der Stift am Text) und zwei Punkte aus dem Backlog.

## Gebaut

- **Symbol und Text im Knopf haben überall Abstand.** `button` und `.btn` sind Flex-Zeilen ohne eigenen Abstand; wo eine Regel fehlte, klebte das Symbol. Alle Knöpfe und Links mit Symbol vor dem Text durchgesehen, betroffen waren sieben an fünf Stellen: „Bearbeiten“ (Leseansicht einer Einheit), die Hauptaktion am Ende von „Plan einrichten“ mit Haken, „Hinzufügen“ bei den Einschränkungen dort, „… als eigene Übung anlegen“ im leeren Katalog und „Start“, „Gewicht“, „Satz“ unter den Sätzen. Der neue Test `knopfSymbol.test.js` prüft alle Komponenten; am alten Stand meldet er genau diese sieben.
- **Ausdauer-Schnitt in „Dein Jahr“.** Der Schnitt pro Woche teilt jetzt durch die Wochen ab der ersten Einheit oder zählenden Aktivität, je nachdem, was früher war. Vorher zählten Aktivitäten vor der ersten Einheit in der Summe mit, ihre Wochen aber nicht, der Schnitt war dann zu hoch. Die Wochen mit Soll und die Serie zählen weiter ab der ersten Einheit.
- **Ausnahme `plist` gestrichen** (`web/audit-allow.json`): `npm audit` meldet die Lücke nicht mehr. 22 Meldungen, alle begründet ausgenommen.

## Folgenprüfung

- Schnitt pro Woche an anderen Stellen (Verlauf, Monatsrückblick, „Deine Zahlen“): eigene Rechnungen über feste Wochen, dieselbe Lücke gibt es dort nicht.
- iOS: gleicher Build, kein natives Gegenstück nötig.

## Prüfung

- Unit 1991 von 1991, lint, check, Build. Budget: Skripte 888,0 von 890 kB, Stile 97,7 von 98, Erstaufruf 382,3 von 390.
- E2E (Chromium) `edit uebungen jahr ui willkommen`: 123 von 123. WebKit läuft in der CI.
