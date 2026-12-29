# „Speichern“ überall gleich, „Rest auf anderem Gerät“ (29. 12. 2026)

Lukas hat am 29. 12. 2026 vier Empfehlungen aus dem Backlog angenommen („Empfehlungen ja“):

1. Der Speichern-Knopf heißt überall „Speichern“ (K-019, V-029). Gebaut.
2. „Gerät wechseln“ (nimmt die restlichen Minuten mit) heißt „Rest auf anderem Gerät“, „Gerät ändern“ bleibt. Gebaut.
3. „Bis zum Versagen“, „Einwilligen“, „Mobilität“ bleiben. Im Backlog abgehakt.
4. Die Satzart lässt sich weiter nicht an der Satznummer ändern. Im Backlog abgehakt.

## Inventar der Speichern-Knöpfe

| Stelle | vorher | jetzt |
| --- | --- | --- |
| Abschluss der Einheit | Einheit speichern | Speichern |
| Einheit nachtragen | Einheit speichern | Speichern |
| Einheit bearbeiten | Änderungen speichern | Speichern |
| Sonstige Aktivität, neu und bearbeiten | Aktivität speichern, Änderungen speichern | Speichern |
| Trainingsprofil | 2 Antworten speichern | Speichern (geänderte Fragen tragen weiter „geändert“) |
| Sheet „Als Routine speichern“ | Routine speichern | Speichern |
| Wochentag, Übung, Routine, Name der Routine, Satz, Körperwerte, Ziel, Fotos | Speichern | unverändert |

Mit Zusatz bleiben die Knöpfe, die sich von einer zweiten Wahl abgrenzen oder einen Schritt bestätigen, der sich nicht zurücknehmen lässt (M-14): „Als neue Routine speichern“ (neben „In die Routine übernehmen“), „Meinen Stand speichern“, „Speichern und weiter“, „Trotzdem speichern“, „Passphrase und Code speichern“, „Neuen Code speichern“. Zustände am selben Knopf („Speichert …“, „Keine Änderungen“, „Erneut hochladen“) sind unverändert.

## Folgenprüfung

- Tests, Landkarte und Inventar-Skripte, Wortliste (`CLAUDE.md`), `docs/referenz/`, `design.md` und README nachgezogen. Ältere Konzepte und Protokolle sind Verläufe und bleiben.
- Der Hinweis im Plan „darfst du das Gerät wechseln“ (Routinentext) meint das Wechseln allgemein und bleibt.
- iOS: gleicher Build, kein natives Gegenstück.

## Prüfung

- Unit 1981 von 1981, lint, check, Build. Budget: Skripte 885,6 von 890 kB, Stile 97,7 von 98.
- E2E (Chromium), alle 28 Dateien mit einem umbenannten Knopf und zwei verwandte: 382 von 384 im ersten Lauf. Die zwei übrigen haben mit dem Umbenennen nichts zu tun: `fortschritt.spec.js:269` ist der bekannte wacklige Test aus dem Backlog (danach 5 von 5). `willkommen.spec.js:235` las den Kontostand vor dem Hochladen und wartet jetzt darauf (12 von 12).
- Unabhängige Gegenprüfung: kein übersehener Knopf in der App. Eingearbeitet: Sperre im Inventar-Skript `element-einheit`, ungenutztes `data-save-count`, Backlog-Punkt zu „Gerät wechseln“, Wortliste, zwei alte Namen in Kommentar und Konzept, falscher Knopfname von `RoutineTakeSheet` in der Referenz.
