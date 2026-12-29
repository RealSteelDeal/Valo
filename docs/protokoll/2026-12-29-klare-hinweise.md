# Klare Hinweise, wenn etwas anders ausgeht (29. 12. 2026)

Auftrag (Lukas): „Backlog bitte fortsetzen“. Sechstes Paket: kleine Reste aus dem Code-Review (Pakete A, E, F), aus Paket 5 und dem Plan-Check.

## Gebaut

| Fall | Vorher | Jetzt |
| --- | --- | --- |
| Server lehnt ein Löschen ab (Einheit, Aktivität, Foto) | Eintrag kam ohne Wort zurück | „Einheit nicht gelöscht: Der Server hat es abgelehnt, der Eintrag ist wieder da.“ |
| Wartende Einheit mit unbekannter Übung (`errorCode: 'exercise'`) | „Der Server hat die Einheit nicht angenommen … neu speichern“, half nicht | Grund und Weg: „Bearbeiten“, Übung tauschen, speichern |
| Pulsgurt antwortet beim Speichern nicht (3 s) | Einheit ohne Puls, kein Hinweis | „Ohne Puls gespeichert …“ unter „Alles zur Einheit“, der Teaser nennt es zugeklappt |
| Foto mit anderem Schlüssel, Stand am Server noch nicht geholt | „Entsperren“, obwohl das Gerät entsperrt ist | „Wird geprüft“ |
| Nur noch angehängte Sätze offen | „Rest kürzen“ fehlte | steht da |
| Link „Vorschlag dazu“ im Plan-Check | bei jedem Vorschlag in „Plan aktualisieren“ | nur bei einem Vorschlag für diese Lücke (S25) |

## Ohne Änderung erledigt

- Ganze Schritte in `stepBase`: Alle Stepper haben ganze Schritte (Fundstellen durchgesehen).
- Hinweis im Teilen-Sheet, wenn das Bild nicht entsteht: war seit dem ersten Paket vom selben Tag da, der Backlog nannte ihn noch.

## Alte Stände

`errorCode` am Outbox-Eintrag ist nur zusätzlich; ohne ihn gilt der Satz nach dem Status. Ein älterer Stand ignoriert das Feld.

iOS: gleicher Build, keine nativen Änderungen. Der Hinweis zum Puls betrifft nur die iPhone-App und ist dort nicht am Gerät geprüft.

## Gegenprüfung

Unabhängig, ohne Kenntnis des ersten Durchgangs: 8 Funde, keiner blockierend. Eingearbeitet: Das offene Foto-Sheet folgt dem Ergebnis der Prüfung (blieb vorher auf „Wird geprüft“ stehen); auf einem gesperrten Gerät heißt es weiter „Entsperren“; bei einer teilweise hochgeladenen Einheit nennt die Hinweisleiste das Tauschen nicht, weil sie sich nicht bearbeiten lässt; neuer E2E-Test für „Wird geprüft“; fünf überholte Stellen in der Referenz.

Offen: „Fehler oder Idee melden“ gibt `errorCode` nicht mit. Dass der Link im Plan-Check ohne passenden Vorschlag fehlt, prüft nur ein Unit-Test.

Geprüft: 1978 Unit-Tests, lint, check, Build; E2E in Chromium für die betroffenen Seiten, der ganze Lauf samt WebKit in der CI.
