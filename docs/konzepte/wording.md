# Valo: Wording-Konzept

**Stand 28. 12. 2026.** Dieses Dokument gilt laufend: welche Tonlage an welcher Stelle gilt, wie der Trainer spricht und welche Sätze er hat. Entschieden vom Nutzer am 18. 12. 2026 (E1–E6, alle wie vorgeschlagen), gebaut mit WK1–WK4 und Paket 5 (25. 12. 2026).

**Was maßgeblich ist:** Die Sätze stehen im Code (`web/src/lib/voice.js` Einheit, `trainerLines.js` Start, `momentLines.js` nachgeladene Seiten, `monthStats.js` Monat, `weekRitual.js` Wochen-Ritual, `notifyText.js` und `backend/push/texts.go` Mitteilungen); die Vorräte unten sind daran abgeglichen (zuletzt 28. 12. 2026). Weicht etwas ab, gilt der Code. Welches Wort für welche Sache steht, legt die Wortliste in [`CLAUDE.md`](../../CLAUDE.md) fest. Abschnitte aus der Entwurfszeit (Inventar, Umsetzung in Paketen) sind als solche gekennzeichnet.

## Kurzfassung und Entscheidungen

Valo spricht in vier Tonlagen, und welche gilt, hängt an der Stelle, nicht an der Seite. Der Trainer meldet sich nur in Momenten, in denen etwas geschafft ist oder gleich geschafft wird; die Tonkarte nennt alle 22 Stellen (bis zur Prüfung 18. 12. 2026 18; dazu kamen die beiden Monatssätze, „Start: heutige Einheit“ entfiel; seither das Wochen-Ritual und die Mitteilung „Woche planen“, seit 23. 12. 2026 „Kraft von Anfang bis heute“; Zählung in der Tonkarte). Überall sonst bleibt die App knapp (in der Einheit) oder sachlich (Plan, Einstellungen). Gesundheit, Fehler, Konto und alle Mails bleiben ruhig-sachlich.

Vor dem Umbau (Inventar vom 18. 12. 2026) klangen von 3 171 Sätzen fast nur die 40 der Mitteilungen nach Trainer. Umgesetzt ist alles in den Paketen WK1–WK4 und Paket 5; Stand und Abweichungen stehen im letzten Abschnitt. Nicht gebaut ist nur der sachliche Satz „Schulter {w} steht im Verlauf.“ bei gedämpfter Feier.

Entscheidungen (18. 12. 2026, alle wie vorgeschlagen):

| Nr. | Frage | Entscheidung |
| --- | --- | --- |
| E1 | Wechseln die Sätze ohne Wiederholung? | Ja, je Stelle kein Satz zweimal in einer Einheit. Damit auch die nächste Einheit nicht mit demselben Satz beginnt, merkt sich das Gerät die letzte Wahl je Stelle (ein kleiner Geräteeintrag). |
| E2 | Ausrufezeichen und Emojis in der App? | Nein. Emojis bleiben in Mitteilungen und als Zeichen im Mail-Betreff, in der App steht kein Ausrufezeichen. |
| E3 | Wann schweigt der Trainer? | Genau dann, wenn die App heute schon die Feier dämpft: Schulter der Einheit ab 4, steigender Schulterwert, gesperrtes Trainingsprofil, Bestwert an einer Übung unter „Meiden“. Ebenso, wenn „Erfolge zeigen“ aus ist. Dann steht nur Sachliches da, ohne Wertung. |
| E4 | Wie weit reicht der Trainer? | Die Stellen der Tonkarte (bei der Entscheidung 18, heute 22, siehe Tonkarte), darunter die Sheets Meilenstein, Monat und Jahr. Keine Trainersätze in Formularen, Erklärungen und Einstellungen. |
| E5 | Die Countdown-Sätze nachschärfen? | Ja. Im Countdown-Vorrat steht 6-mal „stark“ und 3-mal „durchziehen“, über alle Vorräte 12- und 5-mal; „Endspurt“ und „Jetzt nicht nachlassen“ passen nicht zu lockerer Ausdauer. Gegenvorschlag in „Satzvorräte“. |
| E6 | Wohin darf der Live-Puls? | Nur auf die Hinweiskarte. Mitteilung und Sprachansage nehmen die Fassung ohne Puls: Die Mitteilung liegt im Web als Klartext am Server, und die Ansage spricht laut im Studio. |

## Inventar und Abdeckung (Entwurf, Stand 18. 12. 2026)

> Zeitdokument: Die Zahlen, Dateien und die Spalte „Tonlage heute“ beschreiben die App vor dem Umbau. Die Spalte „Tonlage künftig“ gilt.

Geprüft wurden alle 308 Quelldateien unter `web/src` (13 233 sichtbare Textstücke, gelesen mit demselben Parser wie `regeln.test.js`). 195 Dateien enthalten Sätze ab drei Wörtern, zusammen 3 171. Jede dieser 195 Dateien ist genau einem Bereich zugeordnet, keine blieb übrig. Dazu kommen 20 Go-Dateien im Backend mit rund 120 Sätzen (Fehler, Mails, Mitteilungen).

| Bereich | Tonlage heute | Tonlage künftig | Dateien | Sätze |
| --- | --- | --- | --- | --- |
| Einheit läuft (Satz, Pause, Timer, Steuerung, Gurt, Sprachansage) | sachlich | Studio-knapp, Trainer an Übergängen | 45 | 435 |
| Einheit fertig, Rückblick, Bestwerte | sachlich | Trainer | 9 | 70 |
| Erfolge, Serie, Meilensteine, Monat, Jahr | sachlich | Trainer | 7 | 51 |
| Mitteilungen (Push, lokal) | Trainer mit Emoji | Trainer mit Emoji | 4 + texts.go | 40 |
| Start und Woche | sachlich | sachlich, eine Trainer-Zeile | 12 | 230 |
| Plan, Routinen, Übungen, Vorschläge, Teilen | sachlich | sachlich-freundlich | 30 | 640 |
| Verlauf und Körper | sachlich | sachlich-freundlich, Trainer bei Zielen | 21 | 477 |
| Onboarding und Trainingsprofil | sachlich | sachlich-freundlich, Trainer am Ende | 8 | 229 |
| Einstellungen und Darstellung | sachlich | sachlich-freundlich | 7 | 177 |
| Gesundheit und Einschränkungen | ruhig | ruhig-sachlich | 3 | 15 |
| Fehler, Netz, Updates | ruhig | ruhig-sachlich | 6 | 30 |
| Konto, Sicherheit, Datenschutz, Export | ruhig | ruhig-sachlich | 34 | 597 |
| Nachweise, Lizenzen, Quellen | sachlich | sachlich | 6 | 167 |
| shadcn-Bausteine | (Klassen) | ohne Text | 3 | 13 |
| Backend: Mails (Konto und Sicherheit) | ruhig, Emoji als Zeichen im Betreff | ruhig-sachlich | 2 |  |
| Backend: Fehler der Routen | ruhig | ruhig-sachlich | 17 |  |

Gesundheitstexte stecken auch in anderen Bereichen, etwa der Schulter-Tipp (`tips.js`), Einschränkungen und „Meiden“ (`coach.js`, `profile.js`), das Schulterfeld und der Schulter-Hinweis der Übungen. Für sie gilt immer die ruhig-sachliche Tonlage, gleich in welcher Datei.

Nicht geprüft: Texte aus Daten (Übungsnamen, Hilfetexte und Routinen der Vorlagen aus den Migrationen) und Swift-Texte der iPhone-App. Die Zuordnung je Datei lag als Arbeitsdatei beim Entwurf (nicht im Repo).

## Vier Tonlagen

Alle vier sprechen per du und halten sich an die Wortliste. Sie unterscheiden sich darin, wie viel Gefühl und wie viele Wörter eine Stelle verträgt.

| Tonlage | Wann | Klang | Länge | Beispiel |
| --- | --- | --- | --- | --- |
| T1 Trainer | Etwas ist geschafft oder gleich geschafft | anerkennend, konkret, zeigt nach vorn | Titel bis 5 Wörter, Satz bis 12 | „Halbzeit. Etwa 2,5 km in 30 Minuten.“ |
| T2 Studio-knapp | Während Satz, Pause, Timer | Ansage, kein Lob, keine Erklärung | bis 6 Wörter | „Weiter mit Rudern.“ |
| T3 Sachlich-freundlich | Plan, Verlauf, Körper, Einstellungen, Onboarding, leere Zustände | sagt, was gilt und was zu tun ist | Ebene 1 bis 15 Wörter, Ebene 2 bis 25 | „Nach der ersten Einheit mit Kniebeuge stehen hier deine Bestwerte.“ |
| T4 Ruhig-sachlich | Fehler, kein Netz, Gesundheit, Löschen, Konto, Datenschutz | ruhig und genau, ohne Wertung, mit nächstem Schritt | so kurz wie möglich, so lang wie nötig | „Nicht gespeichert. Bitte noch einmal versuchen.“ |

Vorrang, wenn zwei passen: T4 schlägt alles. Ein Fehler, eine Schulter-Warnung oder eine Einschränkung im selben Moment ersetzt den Trainersatz, statt neben ihm zu stehen. Danach gilt T2 vor T1: Mitten im Satz spricht kein Trainer, er wartet bis zum Übergang. In einem Element (Karte, Sheet, Mitteilung) steht nur eine Tonlage.

Mitteilungen sind T1 mit eigener Form: ein Emoji am Anfang des Titels, fest je Art (seit 19. 12. 2026), Text ohne Emoji, wie im Konzept Benachrichtigungen entschieden. Das gilt auch für Countdown-Hinweise, deren Satz aus dem Vorrat der Einheit kommt: Die Mitteilung setzt „⏳ 🔟 Minuten übrig“ als Titel davor (`countdownMessage`; bis 10 als Zahlen-Emoji, die einzige Mitteilung mit zwei Emojis), der Vorrat selbst bleibt ohne Emoji. Als Mitteilung kommen nur Halbzeit und noch 3 min, Karte und Ansage behalten alle Marken. Mails sind durchweg T4, weil sie heute alle Konto und Sicherheit betreffen; ihr Emoji im Betreff ist ein Zeichen (Brief, Schlüssel, Warnung), kein Jubel.

## Tonkarte je Stelle

Die Karte legt für 33 Stellen fest, welche Tonlage gilt; 22 davon bekommen den Trainer (nachgezählt am 28. 12. 2026: 34 Zeilen, eine davon entfallen; seit dem 23. 12. keine neue Stelle; am 18. 12. 2026 nach dem Bau waren es 30 und 19, seither kamen das Wochen-Ritual, „Pause einlegen“, die Mitteilung „Woche planen“ und „Kraft von Anfang bis heute“ dazu; „Start: heutige Einheit“ entfällt und zählt nicht mit). Was hier fehlt, folgt der Tonlage seines Bereichs aus dem Inventar, Gesundheitstexte immer T4.

| Stelle | Vor dem Umbau bzw. Beispiel | Tonlage | Gilt |
| --- | --- | --- | --- |
| Countdown-Hinweise am Ausdauer-Timer ab 5 min | seit 18. 12. 2026 (Karte, Ansage, Mitteilung) | T1 | Vorrat „Countdown“ |
| Dehn-Timer | Ring mit Zahl | T2 | keine Hinweise |
| Pause zwischen Sätzen | im Panel „Gleich: Rudern · Satz 2“ (seit der Prüfung 18. 12. 2026 auch im Vorlauf, vorher „Weiter mit Rudern.“), als Mitteilung „Weiter mit Rudern.“ bzw. „Zeit für den nächsten Satz.“ | T2 | bleibt |
| Pause vor dem letzten Satz einer Übung | „Gleich: …“ wie in jeder Pause | T1, ein Satz | Vorrat „Letzter Satz“ (`LAST_SET`, gebaut 25. 12. 2026), nicht neben einem Bestwert; bei „Erfolge zeigen“ aus oder gedämpft „Gleich: …“ |
| Bereich fertig | Segment leuchtet, kein Satz | T1 | Vorrat je Bereich (mit Funken), nur wenn nichts weggelassen; danach sachlich „Weiter mit …“ |
| Neuer Bestwert in der Einheit | „Neuer Bestwert: Kniebeuge“ mit Rückgängig | T1, kurz | Vorrat `RECORD` (gebaut 25. 12. 2026): jede Fassung nennt „Bestwert“ und den Wert; Rückgängig bleibt sichtbar |
| Einheit fertig | „Gleich viele Sätze wie beim letzten Mal.“ | T1 | Überschrift und Satz aus Vorrat, Zahlen darunter sachlich |
| Einheit fertig, gedämpft (E3) | ohne Feier | T4 | „Einheit gespeichert.“ plus Sachliches |
| Einheit gekürzt | „Gekürzt auf 30 min“ | T1 | eigener Vorrat: zählt, ohne Schuld |
| Ausdauer gegen zuletzt | „Besser als zuletzt: 120 W.“ | T1 | bleibt konkret |
| Kraft-Trend im Verlauf | „Gehalten – das zählt auch“ | T1 | bleibt (gutes Vorbild) |
| Verlauf, Karte „Kraft · von Anfang bis heute“ (23. 12. 2026) | gibt es seit den Vorschlägen 1–3 | T1, ein Satz unter den Zeilen | `journeyLine` in `momentLines.js` (Vorrat `JOURNEY`, fest je Monat): „Das hast du dir Satz für Satz geholt.“; nur wenn mindestens eine Übung zugelegt hat, schweigt gedämpft und bei „Erfolge zeigen“ aus; die Zeilen selbst T3 („Am Anfang 40 kg × 8 · jetzt 62,5 kg × 8“) |
| Start: heutige Einheit | „Heute · Oberkörper A“ | – | entfällt (Lukas 18. 12. 2026, siehe „Stand der Umsetzung“) |
| Start und Zusammenfassung: Woche geschafft | „Woche geschafft – 3 in Folge.“ | T1 | Vorrat „Woche“, an beiden Stellen derselbe Satz |
| Start: noch offen | „Noch 1× Kraft – dann 4 in Folge.“ | T1 | bleibt (konkret, zeigt nach vorn) |
| Wieder da nach mehr als 14 Tagen ohne Einheit | gab es nicht | T1 | Vorrat „Wieder da“ (`backLine`), ohne Vorwurf, im Hinweis auf Start; gedämpft „Willkommen zurück“ · „Die Pause ist vorbei.“ |
| Meilenstein, Monatsaufgabe | „Neuer Meilenstein: …“, „Monatsaufgabe geschafft: …“ | T1 | Meilenstein „Neuer Meilenstein: {Name}“; Monatsaufgabe je Art ein Satz (`monthDoneSentence`) |
| Dein Jahr | Zahlen ohne Satz | T1 | letzte Karte: „Das alles hast du {Jahr} selbst geschafft.“ |
| Verlauf, Karte „Deine Zahlen“: Monat vor dem Vormonat | gibt es seit der Statistik (18. 12. 2026) | T1, ein Satz | `aheadText` in `monthStats.js`: „Starker Dezember. Du liegst vor dem November.“, „Knapp vor dem November. Genau so weiter.“; sonst kein Satz |
| Start, Hinweis am Monatsanfang | „11 Einheiten im November“ | T1, ein Satz | `reviewText` in `monthStats.js`: „Dein stärkster Monat bisher.“, „Keine Woche ausgelassen.“, sonst „Jede davon zählt.“ |
| Serie pausieren | bis 20. 12. 2026 „Deine Serie bleibt stehen, solange die Pause läuft.“; seither in „Pause einlegen“ aufgegangen (Zeile darunter, „Deine Serie bleibt.“) | T3 | bleibt |
| Wochen-Ritual „Deine neue Woche“ (20. 12. 2026) | Satz unter dem Titel | T1, ein Satz | `ritualLine` in `weekRitual.js`: „Letzte Woche alles geschafft. Genau so weiter.“, „Pause vorbei. Schön, dass du wieder einsteigst.“, „Neue Woche, neuer Anlauf. Du bestimmst, was reinpasst.“, „Eine Woche, ein Plan. Kurz prüfen, dann läuft es.“; mit „Erfolge zeigen“ aus nur „Kurz prüfen, dann steht deine Woche.“ |
| Start, Pause läuft (30. 12. 2026) | „Noch 10 Tage Pause“ · „Letzter Pausentag“ · „Danach geht’s weiter“ · „Deine Serie bleibt: 3 Wochen“ | T3 | statt „Pause bis …“ und „pausiert bis …“; Datum unter dem Balken |
| Verlauf, Woche ganz pausiert (31. 12. 2026) | „Noch 10 Tage Pause“ · Zeile „Serie“: „bleibt in der Pause erhalten“, ohne Serie „Pause läuft“ | T3 | statt „Für diese Woche ist kein Soll geplant.“; das Datum steht nur am Balken |
| Pause einlegen (20. 12. 2026) | „Urlaub, krank oder viel los: Pausierte Termine erinnern nicht und zählen nicht zum Soll. Deine Serie bleibt.“ | T3 | Wort „pausieren“ (nicht „nachtragen“, „ruhen“); Vorschläge „Ausgefallenes pausieren“, „Ab heute 1 Woche“, „Rest dieser Woche“, „Nächste Woche“, „Über die Feiertage“, „1 Woche länger“, „Pause heute beenden“ |
| Mitteilung „Woche planen“ (20. 12. 2026) | „🗓️ Deine Woche planen?“ · „Mo Kraft · Mi Ausdauer. Passt das? Tippen zum Planen.“ bzw. Satz am Rückblick „Tippen, um KW 52 zu planen.“ | T1 mit Emoji | Zeichen 🗓️ wie Umplanen (kein neues Emoji), drei Fassungen in `notifyText.js`/`texts.go`; Pausenende „🏋️ Morgen geht’s weiter“ · „{Routine} um {Zeit}. Die Pause ist vorbei, dein Plan läuft wieder.“ (🏃 bei Ausdauer); Pause-Woche im Rückblick „📊 Pause-Woche, KW n“ · „Diese Woche war pausiert, deine Serie bleibt.“ |
| Sonstige Aktivität gespeichert | Speicher-Hinweis | T1, kurz | „Aktivität gespeichert, 45 Minuten zählen zum Soll.“; Minuten nur, wenn sie zählen |
| Körper: eigenes Ziel erreicht | „Ziel 80 kg erreicht – stark!“ | T1 | „Ziel 80 kg erreicht, du bist drangeblieben.“; Lob fürs Dranbleiben, nie für den Körper |
| Onboarding fertig | „Dein Startplan steht“ mit „In 2 Minuten an dich anpassen.“ | T1 | Titel bleibt, Aktion bleibt |
| Teilen-Karte | „Neuer Bestwert: …“ | T3 | bleibt sachlich, andere lesen sie |
| Abschluss-Fragen (Anstrengung, Schulter) | „Wie anstrengend war die Einheit?“ (seit 19. 12. 2026, Regler; vorher „Anstrengung der Einheit“) | T3 | bleibt; nie Lob, das an einem Gesundheitswert hängt |
| Leere Zustände | „Noch keine Bestwerte. Nach der ersten Einheit mit … stehen sie hier.“ | T3 | bleibt: ein Satz, eine Aktion |
| Gesundheit (Schulter, Meiden, klären, Tipps) | „Schulter (0 = keine, 10 = stark)“ | T4 | bleibt |
| Fehler, Hochladen, kein Netz | „Nicht gespeichert – bitte noch einmal versuchen.“ | T4 | `failReason`/`actionError` (`safeSend.js`, Regel A3), immer mit nächstem Schritt |
| Mitteilungen | „🏋️ Oberkörper A steht an“ | T1 mit Emoji | Wortlaut im Konzept [`benachrichtigungen.md`](benachrichtigungen.md) |
| Mails | „🔑 …“ im Betreff | T4 | bleibt |

## So spricht der Trainer

Ein guter Personaltrainer sagt, was du gerade geschafft hast, mit der Zahl, und dann, was als Nächstes kommt. Er lobt die Arbeit, nicht deinen Körper, und er redet nicht ununterbrochen.

| Flach | Generisch | Trainer |
| --- | --- | --- |
| „Ein Viertel ist drin.“ | „Starker Einstieg. Du machst das stark.“ | „Gut reingekommen. Noch 45 Minuten in deinem Tempo.“ |
| „Gleich viele Sätze wie beim letzten Mal.“ | „Starke Einheit. Sauber abgeliefert.“ | „18 Sätze, so viele wie letztes Mal. Die Basis sitzt.“ |
| „Neuer Bestwert: Kniebeuge“ | „Wahnsinn, neuer Rekord!“ | „Kniebeuge: 8 Wiederholungen mit 62,5 kg, so viel wie noch nie.“ |
| „Woche geschafft – 3 in Folge.“ | „Du bist eine Maschine.“ | „Woche geschafft. Seit 3 Wochen erfüllst du dein Kraft-Soll.“ |

Regeln für jeden Trainersatz:

1. **Konkret vor Adjektiv.** Gibt es eine Zahl (Sätze, Minuten, kg, km, Wochen), steht sie im Satz. Prüffrage aus B1: Könnte der Satz in jeder Fitness-App stehen? Dann fehlt die Zahl. Je Vorrat höchstens ein Satz ohne Wert; Titel dürfen ohne Wert sein.
2. **Höchstens zwei Sätze:** einer erkennt an, einer zeigt nach vorn. Nie zwei Lobsätze hintereinander, keine Kette aus drei Kurzsätzen, keine Sinnsprüche.
3. **Kraftwörter sparsam.** „stark“, „sauber“, „solide“, „durchziehen“, „im Kasten“ höchstens einmal je Satz und höchstens zweimal je Vorrat.
4. **Lob für Handlung, nie für Körper oder Person.** „Du bist drangeblieben“ ja, „Du siehst schon besser aus“ oder „Du Maschine“ nein. Kein Vergleich mit anderen.
5. **Ausdauer bleibt locker.** Der Sprechtest entscheidet, nicht der Puls: „gleiches Tempo“, „ruhig atmen“, „in deinem Tempo“. Nie „Gas geben“, „alles geben“, „Endspurt“, „nicht nachlassen“. Über dem Ausdauer-Puls fragt der Satz nach dem Sprechtest, statt Tempo zu befehlen.
6. **Kraft bleibt in Reserve.** Nie „bis zum Versagen“ oder „noch eine Wiederholung drauf“; die App rechnet mit „2 in Reserve“.
7. **Kein Schmerz-Heroismus.** Nie „quälen“, „Zähne zusammenbeißen“, „ohne Schmerz kein …“. Wenn die App dämpft (E3), schweigt der Trainer.
8. **Keine Behauptung ohne Grundlage.** Kein „Schulter ist bereit“, kein „Puls kommt runter“ ohne Messung, „alles gemacht“ nur, wenn nichts weggelassen wurde.
9. **Kein Druck, keine Schuld.** Keine Serien-Drohung, kein „verpasst“, „endlich“, „wieder mal“. Eine gekürzte Einheit zählt und wird so gelobt.
10. **Keine Trainingsweisheiten ohne Quelle.** Kein „verbrennt Fett“, „so entsteht Gewohnheit“, „das zahlt sich aus“. Fachliches nur mit Quelle aus `sources.js` oder als (G)/(F) markiert (Regel „Fachliche Regeln“).
11. **Wortliste.** „Einheit“, „Kraft“ (nicht „Kraftteil“), „Ausdauer“, „zählt zum Soll“, „Ausdauer-Puls“, „Sprechtempo“; „Bonus“ bleibt dem Wochenplan vorbehalten. Kein Fitness-Englisch („Gains“, „Beast“, „Slot“, „Playlist“).
12. **Kein Ausrufezeichen, kein Emoji in der App** (E2). Ruhe trägt mehr als Lautstärke.
13. **Sprechbar.** Trainersätze enthalten keine Zeichen wie ¼, ×, ↑ oder Gedankenstrich, damit die Sprachansage sie lesen kann. Zahlenzeilen und das große Zeichen der Hinweiskarte dürfen sie behalten. Zwischen Zahl und Einheit steht ein geschütztes Leerzeichen.
14. **Einer je Bildschirm.** Höchstens ein Trainersatz je Bildschirm, in der Einheit nur an Übergängen. Rangfolge, wenn mehrere passen: Bestwert vor Woche geschafft vor Meilenstein vor Monatsaufgabe vor dem Satz der Einheit; die übrigen erscheinen sachlich.
15. **Gesundheitswerte bleiben in der App.** Puls (live und Ø), Schulter, Körperwerte und Trainingsprofil kommen nie in eine Mitteilung und nie in die Sprachansage (E6). Mitteilungen nennen nur Minuten, Sätze und Wochenzahlen; der Wochenrückblick für Bestandskonten bleibt, wie im Konzept Benachrichtigungen entschieden.

## Wechselregeln

Erst entscheidet die Lage, welcher Vorrat gilt, dann wählt der Zufall den Satz daraus. So passt der Satz immer, und trotzdem kommt nicht jeden Tag derselbe.

1. **Erst prüfen, ob der Trainer spricht.** Ist „Erfolge zeigen“ aus oder dämpft die App (E3, `celebrationAllowed`), gibt es keinen Trainersatz, nur Sachliches.
2. **Lage vor Zufall.** Reihenfolge: erste Einheit überhaupt vor wieder da (mehr als 14 Tage ohne Einheit) vor gekürzt vor neuer Bestwert vor normal. Es gilt die erste Lage, die zutrifft. „Wieder da“ ist etwas anderes als die Gewichts-Regel nach längerer Pause je Übung, die bleibt, wie sie ist.
3. **Mit Werten oder ohne.** Sätze mit Platzhaltern kommen nur, wenn alle Werte da sind, sonst die Fassung ohne. Geschätzte Werte heißen „etwa“. Ein Satz mit Bedingung („{d} mehr als letztes Mal“) kommt nur, wenn sie stimmt.
4. **Titel und Satz passen zusammen.** Liegt der Puls über dem Ausdauer-Puls, kommen nur Titel ohne Wertung („{m} Minuten geschafft.“).
5. **In der Einheit: Zufall mit festem Startwert.** Der Startwert kommt aus der Kennung der laufenden Einheit (`sid`, auf beiden Geräten gleich) und der Stelle. Nach Neuladen und auf dem zweiten Gerät erscheint derselbe Satz.
6. **Ohne Wiederholung (E1).** Je Stelle kein Satz zweimal in einer Einheit; ist ein Vorrat aufgebraucht, beginnt er gemischt von vorn. Die letzte Wahl je Stelle merkt sich das Gerät, damit die nächste Einheit anders beginnt.
7. **Countdown-Takt.** Zwischenstände alle 15 min ab 20 min Dauer. Fallen zwei Hinweise in dieselbe Minute, gilt: Ziel geschafft vor noch 1 vor noch 3 vor Halbzeit und Vierteln vor Zwischenstand. Nur der Ausdauer-Timer bekommt Hinweise.
8. **Außerhalb der Einheit fest je Zeitraum.** Der Hinweis „Wieder da“ auf Start (`backLine` in `trainerLines.js`, nach mehr als `BACK_DAYS` 14 Tagen ohne Einheit) wechselt je Kalenderwoche (bis 18. 12. 2026 geplant: eine Start-Zeile je Kalendertag, sie entfällt). „Woche geschafft“ wird je Kalenderwoche einmal gewählt und steht in Zusammenfassung und Start gleich. Sonst springt der Satz bei jedem Öffnen, und das wirkt wie ein Zufallsgenerator statt wie ein Trainer.
9. **Mitteilungen bleiben fest je Datum**, wie im Konzept Benachrichtigungen: Server und iPhone-App wählen denselben Text.
10. **Größe der Vorräte.** Mindestens 3 Sätze je Stelle und Lage. Die Zwischenstände brauchen so viele Titel, wie ein Timer mit 120 min zeigt; der Vorrat hat 7.
11. **Ein Satz für Karte, Ansage und Mitteilung**, aber Ansage und Mitteilung immer in der Fassung ohne Puls (E6). Eine Mitteilung im Hintergrund nimmt die Fassung ohne Werte, weil Werte beim Planen noch nicht feststehen.

## Satzvorräte

Die Vorräte für Countdown, Bereich und Einheit bauen auf den Sätzen aus dem Thread „Countdown und Abschlüsse animieren“ auf und sind nach den Regeln oben nachgeschärft (E5). Alles andere ist neu. Platzhalter in geschweiften Klammern, zwischen Zahl und Einheit ein geschütztes Leerzeichen.

### Countdown (Ausdauer-Timer ab 5 min)

| Stelle | Titel | Satz mit Werten | Satz ohne Werte |
| --- | --- | --- | --- |
| Viertel (ab 60 min) | Gut reingekommen. · Erstes Viertel ist durch. · Rhythmus gefunden. | Etwa {km} km bisher. {Puls} | Noch {n} Minuten in deinem Tempo. |
| Zwischenstand (alle 15 min, ab 20 min) | Läuft gut. · Genau so weiter. · Du bleibst dran. · {m} Minuten geschafft. · Gleichmäßig unterwegs. · Ruhig und konstant. · Schön locker. | Noch {n} Minuten. {Puls} | Noch {n} Minuten. Dazu eins von: Schultern locker lassen. · Ruhig weiteratmen. · Ganze Sätze gehen noch? Dann passt das Tempo. |
| Halbzeit | Halbzeit. · Die Hälfte hast du. · Halbzeit, läuft bei dir. | Etwa {km} km in {m} Minuten. Die zweite Hälfte genauso. | Noch {n} Minuten, gleiches Tempo. |
| Letztes Viertel (ab 60 min) | Letztes Viertel. · Ab ins letzte Viertel. · Das letzte Stück. | Noch {n} Minuten. {Puls} | Noch {n} Minuten, bleib in deinem Tempo. |
| Noch 3 min | Noch 3 Minuten. · Gleich am Ziel. · Fast da. | {Puls} | Gleiches Tempo bis zum Schluss. · Bleib locker, du bist fast da. · So wie bisher bis zum Ende. |
| Noch 1 min (bleibt bis 0) | Letzte Minute. · Noch eine Minute. · Die letzte Minute. |  | Gleich hast du es. · Nur noch diese eine. · Ruhig zu Ende bringen. |
| Ziel geschafft (bleibt in der Überzeit) | Ziel geschafft. · Geschafft. · Alle {Dauer} Minuten gemacht. | Etwa {km} km in {Dauer} Minuten. | Jede Minute ab jetzt kommt dazu. · Ausrollen oder weiter, beides passt. |

Puls, nur auf der Karte und nur mit verbundenem Gurt: „Puls {bpm}, passt zu deinem Ausdauer-Puls.“ · darüber: „Puls {bpm}, über deinem Ausdauer-Puls. Ganze Sätze gehen noch?“ · darunter: „Puls {bpm}, unter deinem Ausdauer-Puls.“

### Einheit läuft

- **Pause vor dem letzten Satz einer Übung:** Letzter Satz {Übung}. · Noch ein Satz, dann ist {Übung} erledigt. · Letzter Satz, gleiche Technik wie im ersten.
- **Neuer Bestwert nach einem Satz (Hinweis mit Rückgängig, seit 25. 12. 2026):** Bestwert geknackt: {Wert}. · {Wert}, dein neuer Bestwert. · Stark, {Wert} ist dein neuer Bestwert.
- **Bereich fertig, Aufwärmen:** {n} Minuten aufgewärmt, jetzt geht es los. · Warm bist du, gut gestartet. · Aufwärmen erledigt, der Anfang ist gemacht.
- **Vorbereitung (nur wenn alle Haken gesetzt sind):** Vorbereitung erledigt. · Alle {n} Übungen der Vorbereitung gemacht. · Vorbereitung komplett, jetzt kann es losgehen.
- **Kraft:** {n} Sätze erledigt, starke Arbeit. · {n} Sätze an {k} Übungen, alles drin. · Kraft erledigt, darauf kannst du stolz sein.
- **Ausdauer:** {n} Minuten Ausdauer im Kasten. · {n} Minuten, die zählen zum Soll. · Locker und gleichmäßig, genau so.
- **Cool-down:** {n} Minuten ausgelaufen, gleich hast du es. · Cool-down erledigt, gut gemacht. · Schön ausgelaufen, fast fertig.
- **Dehnen (nur ohne weggelassenen Rest):** {n} Dehnungen erledigt. · Alles gedehnt, die Einheit ist rund. · Fertig gedehnt, gut gemacht.

### Einheit fertig

| Lage | Überschrift | Satz |
| --- | --- | --- |
| normal | Einheit geschafft. · Das war richtig gut. · Einheit im Kasten. · Sauber abgeliefert. | {S} Sätze und {A} Minuten Ausdauer. So baust du auf. · {S} Sätze, {d} mehr als letztes Mal. · {S} Sätze, so viele wie letztes Mal. · Alles aus dem Plan gemacht. (nur ohne Weggelassenes) |
| neuer Bestwert | Neuer Bestwert. · Da ist was weitergegangen. · Bestwert geknackt. | {Übung}: {w} Wiederholungen mit {kg}, so viel wie noch nie. · {Übung} mit {kg}, neuer Bestwert. · {Übung}: {kg}, mehr als je zuvor. |
| gekürzt | Kurz, aber gemacht. · Zählt genauso. · Trotzdem trainiert. | {m} statt {g} Minuten, und trotzdem {S} Sätze. · Gekürzt, aber {S} Sätze sind drin. · Du hast trainiert, obwohl die Zeit knapp war. |
| erste Einheit | Deine erste Einheit. · Der Anfang ist gemacht. · Erste Einheit geschafft. | Ab jetzt hast du Vergleichswerte für {k} Übungen. · {S} Sätze zum Start. · Beim nächsten Mal siehst du, was du heute geschafft hast. |
| wieder da | Schön, dass du zurück bist. · Wieder eingestiegen. · Zurück im Studio. | Nach {t} Tagen wieder {S} Sätze. · {t} Tage Pause, jetzt bist du wieder dabei. · Der Wiedereinstieg ist geschafft. |
| gedämpft (E3) | Einheit gespeichert. | kein Satz; bei Schulter ab 4 sachlich: „Schulter {w} steht im Verlauf.“ (nicht gebaut, Stand 28. 12. 2026) |

„Gekürzt“ gilt nur, wenn die Einheit zählt (mindestens ein Arbeitssatz oder Ausdauer-Minuten). Darunter immer sachlich: „{Routine} · {Datum} · gespeichert“ und die Zahlen.

### Start, Woche, Erfolge

Wortlaut wie im Code; was beim Bau vom Entwurf abwich, steht mit Grund im letzten Abschnitt.

- **Start, heutige Einheit:** kein Satz (Lukas 18. 12. 2026: weglassen, die Heute-Karte zeigt Name und Minuten schon).
- **Start, wieder da (`BACK`):** Schön, dass du zurück bist. Heute {Routine}. · Neuer Anlauf. {Routine} ist dran. Gedämpft: Willkommen zurück. Die Pause ist vorbei.
- **Woche geschafft (`WEEK_DONE`, je Kalenderwoche):** Woche geschafft, Kraft und Ausdauer erfüllt. · Woche geschafft. Seit {n} Wochen erfüllst du dein Kraft-Soll. · Soll erfüllt, {k}-mal Kraft und {a} Minuten Ausdauer. Gedämpft: Woche geschafft.
- **Kraft-Soll in der Zusammenfassung:** Kraft-Soll geschafft. Serie jetzt {n} Wochen.
- **Meilenstein:** Neuer Meilenstein: {Name}
- **Monatsaufgabe, je Art (Überschrift „Monatsaufgabe geschafft.“):** Jede Woche das Kraft-Soll, den ganzen Monat lang. · Jede Woche das Ausdauer-Soll, den ganzen Monat lang. · Bei jeder Einheit die Anstrengung eingetragen, keine ausgelassen. · Bei jedem Arbeitssatz die Reserve notiert, keinen ausgelassen. · Eine neue Übung ausprobiert.
- **Dein Jahr:** Das alles hast du {Jahr} selbst geschafft.
- **Kraft von Anfang bis heute (`JOURNEY`, je Monat):** Das hast du dir Satz für Satz geholt. · Schau, wo du angefangen hast. Der Abstand ist deine Arbeit. · So sieht Dranbleiben aus.
- **Sonstige Aktivität gespeichert:** Aktivität gespeichert, {min} Minuten zählen zum Soll. (anstrengend: zählen doppelt zum Soll.) Zählt sie nicht: Aktivität gespeichert.
- **Körper, eigenes Ziel:** Ziel {Wert} erreicht, du bist drangeblieben. · Zwischenziel {Wert} erreicht. Noch {Rest} bis {nächster Wert}.
- **Onboarding fertig:** Titel „Dein Startplan steht“ bleibt, die Aktion „In 2 Minuten an dich anpassen.“ ebenso.

### Mitteilungen

Mit Paket WK4 (18. 12. 2026) geändert, Wortlaut in `backend/push/testdata/messages.json` (Konzept [`benachrichtigungen.md`](benachrichtigungen.md)). Ersetzt wurden: „Dein Zukunfts-Ich sagt danke.“, „Rein, abliefern, stolz heimgehen.“, „Der schwerste Satz ist der Weg ins Studio.“, „Passiert den Besten.“ (Sinnsprüche), „danach fühlst du dich besser“ (Gesundheitsversprechen), „Playlist“, „Slot“, „Reset-Knopf“, „im Log“ (Englisch), „Stark durchgezogen“ beim Timer, der auch Dehnen meldet, und „Ran an die Stange“ (passt nur zu Langhantel-Übungen). Ausrufezeichen bleiben in Mitteilungen erlaubt, höchstens eins je Mitteilung.

## Umsetzung, Tests, iOS (Plan vom 18. 12. 2026, gebaut)

> Zeitdokument: So war der Bau geplant. Was daraus wurde, steht im nächsten Abschnitt.

Seit der Abstimmung steht das Konzept unter `docs/konzepte/wording.md`, mit einer Zeile in der Konzept-Tabelle und in der CLAUDE.md (Regeln „Tonlage“); im Prüfkatalog prüft B3 die Tonlage je Stelle laut Konzept, dazu B12 „Tonlage passt zur Stelle“. Gebaut wird in vier Paketen (WK statt W, weil „W1“ schon die Sprachansage bezeichnet):

| Paket | Inhalt | Hängt an |
| --- | --- | --- |
| WK1 | `web/src/lib/voice.js` mit allen Vorräten und der Wahl (Dämpfung, Lage, Startwert aus `sid`, ohne Wiederholung), Regeltests | Abstimmung |
| WK2 | Einheit fertig, Bereich fertig, Bestwert, letzter Satz | WK1 und die gewählte Abschluss-Animation |
| WK3 | Countdown-Hinweise | WK1 und das Countdown-Paket |
| WK4 | Start, Woche, Erfolge, Jahr, Körper, Aktivität; Mitteilungstexte nach den neuen Regeln | WK1 |

Neue Tests:

- `voice.test.js`: mindestens 3 Sätze je Stelle und Lage, gleiche Wahl für gleiche `sid`, keine Wiederholung in einer Einheit, kein Trainersatz bei Dämpfung oder „Erfolge zeigen“ aus, jeder Platzhalter wird gefüllt oder die Fassung ohne Werte kommt, Ansage- und Mitteilungsfassung ohne Puls.
- `regeln.test.js`, neue Regeln: kein Ausrufezeichen und kein Emoji in App-Texten (Ausnahme Mitteilungen, Mails und ©), Verbotsliste (Vollgas, alles geben, Endspurt, nicht nachlassen, Versagen, quälen, Gains, Beast, verpasst, endlich), Kraftwörter höchstens zweimal je Vorrat, Trainersätze höchstens 12 Wörter, Titel höchstens 5.
- `push_test.go` und `notifyText.test.js`: kein Puls- oder Körperwert in Countdown-Mitteilungen.
- Der heutige Satz „Ziel … erreicht – stark!“ fällt unter die Ausrufezeichen-Regel und wird in WK4 ersetzt.

Speicher und alte Clients: Es ändern sich nur Texte, keine Daten am Server. Die letzte Wahl je Stelle (E1) ist ein neuer Geräteeintrag `tl-voice-last` und braucht dazu einen Eintrag in `storageInfo.js` und `DEVICE_KEYS`.

iOS: Die Texte laufen im selben Build in der iPhone-App. Countdown-Hinweise im Hintergrund gehen dort nur als lokale Mitteilungen, die beim Start des Timers geplant werden, so wie heute Pause und Timer beim Start ihrer Pause geplant werden (`push.js`); beim Anhalten oder Ändern des Timers werden sie abbestellt und neu geplant. Im Hintergrund kommt die Fassung ohne Werte, weil Puls und km beim Planen noch nicht feststehen. Am Server braucht das eine neue Art neben „rest“, „timer“ und „upload“. Die Sprachansage gibt es seit 13. 12. (`sound.js`); ob sie bei gesperrtem Bildschirm in der App spricht, klärt ein Test am Gerät (Checkliste [`geraetetest.md`](../geraetetest.md)). Seit 25. 12. 2026 kommen Server-Mitteilungen in der iPhone-App auch über Apple; Pause und Timer plant weiter das Gerät (Konzept [`benachrichtigungen.md`](benachrichtigungen.md)).

## Stand der Umsetzung und Abweichungen (18. 12. 2026, ergänzt bis 28. 12. 2026)

Gebaut in zwei Strängen: Countdown, Bereich fertig und Einheit fertig (WK1–WK3, `web/src/lib/voice.js`, Paket Countdown und Abschluss-Animationen) und alles außerhalb der Einheit (WK4, `web/src/lib/trainerLines.js` für Start, `momentLines.js` für nachgeladene Seiten).

| Stelle | Stand | Abweichung vom Entwurf |
| --- | --- | --- |
| Woche geschafft (Start und Zusammenfassung) | gebaut, Vorrat „Woche“ fest je Kalenderwoche | Revision: Der Index hängt nur an der Woche; fehlt dem gewählten Satz ein Wert (z. B. Serie 1), gilt der erste Satz. So stehen Start und Zusammenfassung gleich, auch wenn eine Seite die Serie anders zählt. Ein Satz mit „Kraft und Ausdauer“ nur, wenn beide ein Soll haben; die Serie nur mit Kraft-Soll. Gedämpft (`startCalm` auf Start, gedämpfte Feier in der Zusammenfassung) bzw. ohne Feier: „Woche geschafft.“ |
| Kraft-Soll geschafft (Zusammenfassung) | „Kraft-Soll geschafft. Serie jetzt 3 Wochen.“ | ohne Gedankenstrich (Regel 13) |
| Monatsaufgabe | Überschrift „Monatsaufgabe geschafft.“, darunter je Art ein Satz („Eine neue Übung ausprobiert.“); neben einem Meilenstein als Zeile „Monatsaufgabe geschafft: …“ | Überschrift kurz (höchstens 5 Wörter); die Zahlen „{n} Einheiten“ und „{Übung}“ fehlen beim Feiern, deshalb Fassung ohne Werte |
| Meilenstein | Überschrift bleibt „Neuer Meilenstein: {Name}“ | Revision: Der zweite Satz des Vorrats („{Name} erreicht, den hast du dir erarbeitet.“) hat 7 Wörter und passt nicht als Überschrift (höchstens 5) |
| Dein Jahr | letzte Karte: „Das alles hast du {Jahr} selbst geschafft.“ | Revision: Der Satz „{n} Wochen mit erfülltem Soll …“ wäre eine Dublette zur Karte „Wochen mit erfülltem Soll“ (Ebene 1, Regel 8) |
| Sonstige Aktivität | „Aktivität gespeichert, 45 Minuten zählen zum Soll.“, bei „anstrengend“ „… zählen doppelt zum Soll.“, sonst „Aktivität gespeichert.“ | Minuten kommen als `min` in der Adresse auf die Zielseite (Körper bzw. Verlauf) |
| Körper, eigenes Ziel | „Ziel 80 kg erreicht, du bist drangeblieben.“, mit „Erfolge zeigen“ aus nur „Ziel 80 kg erreicht.“; Zwischenziel „Zwischenziel 80 kg erreicht. Noch 1,7 kg bis 78 kg.“ | Gedankenstrich und „stark!“ entfallen (Regeln 12, 13) |
| Mitteilungen | die elf Stellen aus „Satzvorräte, Mitteilungen“ ersetzt, in `notifyText.js`, `texts.go` und `messages.json` gleich | „Neuer Slot“ heißt „Neuer Termin“, „Reset-Knopf gedrückt“ heißt „Frischer Start“, „Ran an die Stange“ heißt „Zurück an die Übung“ |
| Start, heutige Einheit | entfällt (Entscheidung Lukas 18. 12. 2026: weglassen) | Jede Zeile des Vorrats wiederholt Routinename und Minuten, die die Heute-Karte schon zeigt (Dublette, Ebene 1, Regel 8) |
| Start, wieder da | gebaut (Entscheidung Lukas 18. 12. 2026): Hinweis `welcome_back` im Hinweisplatz zeigt „Schön, dass du zurück bist.“ mit „Heute {Routine}.“ bzw. „Neuer Anlauf.“ mit „{Routine} ist dran.“, fest je Woche; gedämpft bzw. „Erfolge zeigen“ aus wie bisher „Willkommen zurück · Die Pause ist vorbei.“ | Platz ist der bestehende Hinweis statt einer Zeile auf der Heute-Karte (keine Dublette). Auslöser neu auch ohne geplante Pause: letzte Einheit und Aktivität mehr als 14 Tage her, diese Woche noch nichts (G) |
| Neuer Bestwert, letzter Satz (Einheit) | gebaut 25. 12. 2026 (Paket 5): Vorräte `RECORD` und `LAST_SET` in `voice.js` | Bestwert nur gefeiert im Trainerton, jede Fassung nennt „Bestwert“ und den Wert; letzter Satz nur vor dem letzten Satz derselben Übung, nicht neben einem Bestwert |

Neu seit dem Entwurf und hier eingeordnet:

- Zeitraum, Jahresbild, Trainingslast und Körperkarte im Verlauf (24. 12. 2026): T3, nur beschreibend; keine Bewertung und keine Aussage zur Erholung („Die App schätzt das nicht.“).
- Pause mit Grund (22. 12. 2026): T4, „Gute Besserung.“ bei „Krank“; nie Lob oder Vorwurf.
- iPhone-App (25. 12. 2026): Erklärung vor der Frage von iOS (Studio-Erkennung) T3 mit „Weiter“ und „Später“; „Nicht mehr im Studio?“ T2, eine Frage und zwei Knöpfe.
- Einstellungen als Liste (28. 12. 2026): T3, je Zeile der Stand in einem Wort („An“, „Ton aus“, „Noch offen“).
- Countdown (Abspiel-Seite, Runde 8): „Geschafft“ im Ring, bei Ausdauer klein „+m:ss Überzeit“, nach 1 min Überzeit die Frage „Noch etwas dranhängen?“ mit „+5 min“ und „Fertig“. Tonlage T2 (Ansage, kein Lob); die Frage kommt nicht neben der Hinweiskarte „Ziel geschafft“ als zweiter Trainersatz.
- Abschluss-Animationen: Bereich fertig mit Funken, Einheit fertig mit Konfetti (Wahl des Nutzers, gegen die frühere Empfehlung C1 im Animationskonzept). Gedämpft (E3) ohne Konfetti und ohne Trainersatz.
- Stockfotos (PR 187): „Noch keine Einheit“ mit „Die erste Einheit zählt sofort zum Soll.“ im leeren Verlauf ist ein leerer Zustand (T3). Cardio-Karte (PR 188): „Letztes Mal, 14.12.“, „Übernehmen“, „Weitere Werte (3)“, „Jetzt Werte vom Gerät ablesen“ sind T2.

Tests: `regeln.test.js` (Abschnitt 7, Tonlage: kein Ausrufezeichen nach einem Wort, kein Emoji, Verbotsliste; in `notifyText.js` gelten Emoji und „!“ als erlaubt, die Verbotsliste aber auch), `trainerLines.test.js` (Länge, sprechbar, fest je Woche), `voice.test.js` (Vorräte der Einheit).
