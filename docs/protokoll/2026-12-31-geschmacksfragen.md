# 18 Geschmacksfragen (31. 12. 2026)

Auftrag (Lukas, 31. 12. 2026, 19:21 Uhr, zu einer Seite mit 18 Fragen samt Bildern): „Geschmacksfragen: alles wie empfohlen.“ Überall Variante A. Die Fragen stammen aus den 185 mittleren Funden (Protokoll `2026-12-31-entscheidungen-und-mittlere-funde.md`).

## Was gebaut ist

| Nr. | Entschieden | Umsetzung |
| --- | --- | --- |
| 1 | „Entsperren“ als Hauptknopf, wo der Sperrhinweis der ganze Bildschirm ist | `LockedNote.svelte` (`main`): Trainingsprofil, Plan aktualisieren, Körper und Puls, Plan einrichten; die Unterzeile des Kopfs entfällt dort |
| 2 | „Wie wichtig?“ statt „Gewichten“ | Trainingsprofil und Plan einrichten |
| 3 | Knopf nennt, was er übernimmt | „7 Belastungen übernehmen“ (`RestrictionSheet.svelte`) |
| 4 | „Versagen“ in der Reihe der Antworten | `RirPicker.svelte`: letzte, breitere Kachel, bei 360 px kleinere Abstände |
| 5 | Angehaltene Uhr ist nicht zu übersehen | „Zeit pausiert“ unter dem Namen; Satz, Drop-Satz, Haken, Timer und Halte-Timer starten sie wieder (`wakeClock`) |
| 6 | Anleitung beginnt mit „So geht’s“ | danach Schulter, Fehler, Muskelgruppen, Gerät, Belastung, Alternativen, Art; Bildnachweis ganz unten. „Erfassung: …“ entfällt, der Begriff half beim Ausführen nicht |
| 7 | In der Pause kein Vorschlag zum Nachholen | Start, der Link aus der Mitteilung und die Mitteilung selbst (iPhone-App und Server) |
| 8 | Während einer Einheit eine Zeile statt der Karte | „Ganzkörper · Kraft, läuft seit 16:05“; am Ruhetag gilt dasselbe für „Als Nächstes“ |
| 9 | Sechs dunkle Ausdauer-Fotos | fünf getauscht, das Ruder-Foto des Mannes aufgehellt; ein Test misst die Helligkeit (mindestens 60 von 255) |
| 10 | „Klar“: Textknöpfe erkennbar | unterstrichen |
| 11 | Sätze nach einem Block mit Zahlen | „{n} min ausgelaufen.“, „Fertig gedehnt: {n} Übungen.“, „Warm. {n} min auf dem Rad.“ (`voice.js`) |
| 12 | Anstrengung ohne zweite Skala | sonstige Aktivitäten ohne „(etwa 2–4 von 10)“, Stufe 1 heißt „sehr leicht“, auch am Ende des Reglers |
| 13 | kcal nur als Bereich | `kcalRange`, auf 10 gerundet, auch je Teil unter „Wie wird gerechnet?“; unter 5 kcal „unter 10 kcal“ |
| 14 | Kennzahl Ausdauer nur „zügig ×2“ | Minuten im Info-Blatt; ohne zügige Minuten steht dort „mit Aktivitäten“ (meine Ergänzung, sonst fehlte die Angabe) |
| 15 | Gewichtskurve auf die Werte skaliert | das Ziel nur, wenn es höchstens 1 kg außerhalb liegt; das nächste Zwischenziel immer |
| 16 | Nachtragen zugeklappt | „Alle wie geplant“ füllt leere Übungen und Ausdauer-Minuten, 5 s Rückgängig |
| 17 | Ausdauer: Diagramm zuerst | Wert und Zeitraum darunter |
| 18 | Leerzustand überall dieselbe Karte | Überblick, Übungen, Ausdauer, Schulter, Einheiten; Überblick und Einheiten behalten ihr Foto (Lukas 29. 12. 2026) |

**Zu 13, Einzelwert geprüft:** Er war kein Rechenfehler. Für Kraft nimmt die App den MET-Wert 3,5, der Bereich reicht bis 5,8. Der Mittelwert ist also zugleich die Untergrenze, und „ca. 660 kcal“ neben „660–870“ sah falsch aus. Apple Health bekommt weiter den vorsichtigen Einzelwert, dort gibt es kein Feld für einen Bereich.

## Prüfung

- **Inventar:** Je Frage alle Stellen mit demselben Muster gesucht (`LockedNote` 17 Stellen, `kcalRange` 8, Leerzustände 6, Startknöpfe der Uhr 6).
- **Gegenprüfung** ohne Kenntnis des ersten Durchgangs: 12 Funde. 11 behoben, die wichtigsten: „Ansehen“ beim Nachtragen führte nirgends hin, der Vorschlag zum Nachholen kam in der Pause noch als Mitteilung, der Halte-Timer weckte die Uhr nicht, „ca. 0 kcal“. Bewusst so geblieben: Das nächste Zwischenziel steht auch dann im Diagramm, wenn es die Kurve etwas staucht, weil es das Ziel ist, an dem man gerade arbeitet.
- **Sichtprüfung:** alle 18 bei 390 px dunkel und 360 px hell.
- **Nicht geprüft:** am iPhone selbst.
- **iOS:** gleicher Build, kein natives Gegenstück nötig. Widget und Live-Aktivität zeigen nichts davon.

## Offen

Dunkle Kraft-Fotos und ein zweites Ruder-Foto mit einem Mann (Backlog).
