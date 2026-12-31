# Benachrichtigungen: Ton und Texte

**Stand 28. 12. 2026**, gilt laufend. Entschieden am 11. 12. 2026 (Nutzer: „kann alles so bleiben und auch mit Lob je nach Stand“). Anlass: Die Erinnerung „Heute: <Routine> – Noch keine Einheit erfasst. Tippen, um zu starten.“ wirkte generisch und wenig motivierend. Seit 16. 12. 2026 gibt es die Erinnerung ans Wiegen (L-W04), seit 18. 12. 2026 folgen die Texte den Regeln des Wording-Konzepts ([`wording.md`](wording.md), Paket WK4: keine Sinnsprüche, keine Gesundheitsversprechen, kein Englisch, Timer-Text passt auch zum Dehnen).

## Leitlinien

- **Titel zieht, Text hilft.** Der Titel trägt Emoji und Routinenname, der Text sagt, was ein Tipp bewirkt.
- **Ein Emoji je Mitteilung**, am Anfang des Titels; der Text bleibt ohne (Test `notifyText.test.js`). Seit 19. 12. 2026 (Lukas, Prüfung der Mitteilungen) ist das Emoji **fest je Art**, damit man am Zeichen erkennt, worum es geht; die Worte wechseln weiter. Kein Emoji gehört zwei Arten (Test):

  | 🏋️ Kraft | 🏃 Ausdauer | ✨ Bonus | 🗓️ Plan (Umplanen und, seit 20. 12. 2026, Woche planen) | ⚖️ Wiegen | 📊 Wochenrückblick | ⏱️ Pause vorbei | ⏳ Countdown | ✅ Timer fertig | ☁️ Hochladen | 👋 Test |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

- **Name vorn, wo es geht.** Ein langer Routinenname am Ende des Titels wird auf dem Sperrbildschirm abgeschnitten („Ganzkör…“); deshalb „🏋️ {name} wartet“ statt „Heute wird’s stark: {name}“.
- **„from Valo“** unter dem Titel schreibt iOS/iPadOS selbst unter jede Mitteilung einer Web-App vom Home-Bildschirm ; die App kann die Zeile nicht abschalten (laut Hilfe des PWA-Anbieters Progressier, von Apple nicht dokumentiert). In der iPhone-App (lokale Mitteilungen) gibt es sie nicht.
- **Locker, ohne Druck.** Kein schlechtes Gewissen, keine Serien-Drohung. Ausdauer bleibt „locker im Sprechtempo“. Tonlage T1 (Trainer) mit eigener Form; höchstens ein Ausrufezeichen je Mitteilung (`wording.md`).
- **Keine Gesundheitswerte.** Puls (live und Ø), Schulterwert, Körperwerte und Trainingsprofil stehen nie in einer Mitteilung (Ausnahme: der Schulter-Ø im Wochenrückblick bei Bestandskonten, siehe unten); Tests `push_test.go`, `localNotify.test.js`.
- **In der Einheit kurz.** Pause und Timer liest man in einer Sekunde; bei der Pause wechselt nur der Titel.
- **Rotation fest je Datum** (`dayIndex` = Kalendertage des lokalen Datums, Variante = Rest beim Teilen durch die Anzahl), nie Zufall: Server (Web Push) und iPhone-App (lokal, 14 Tage im Voraus) wählen denselben Text; zwei Tage hintereinander nie dieselbe Variante, derselbe Wochentag sieht über die Wochen alle. Wochenrückblick ohne Einheit wechselt je Kalenderwoche, Pause und Timer je laufender Nummer in der Einheit.
- **Der Upload-Hinweis nennt „die App“**, nicht „Valo“ (eine vor R6 installierte Web-App heißt am Home-Bildschirm noch anders).

## Arten

| Art | Wann | Varianten | Quelle |
| --- | --- | --- | --- |
| Erinnerung Kraft | Planzeit, ohne Einheit an dem Tag | 6 | Server und App |
| Erinnerung Ausdauer | wie oben; entfällt auch, wenn am selben Tag eine zählende sonstige Aktivität ab 10 min eingetragen ist (seit 18. 12. 2026, `CountMin` in `backend/push/slots.go`, `COUNT_MIN` in `today.js`); Bonus-Tag mit eigener Fassung | 4 + 2 Bonus | Server und App |
| Wochenrückblick mit Einheiten | So 19:00 | 4 nach Stand | Server und App |
| Wochenrückblick ohne Einheit | So 19:00 | 2 | Server und App |
| Ausgefallenes nachholen | 07:30 nach ausgefallenem Kraft-Termin, nur mit Schalter | 3 | Server und App |
| Erinnerung ans Wiegen | gewählte Wochentage und Uhrzeit, nur mit Schalter (`users.weigh_remind`); die iPhone-App lässt Tage mit Eintrag aus, der Server liest die Körperdaten nicht | 1 | Server und App |
| Pause vorbei | Ende der Satzpause | 4 Titel | Gerät |
| Timer abgelaufen | Ende eines Timers | 2 | Gerät |
| Countdown-Hinweis (eigenes Zeichen ⏳, am Server Art und Kennung `timer` wie „Timer abgelaufen“) | am Ausdauer-Timer ab 5 min Sollzeit nur noch bei Halbzeit (ab 10 min Sollzeit, damit sie mindestens 2 min vor „noch 3“ kommt) und 3 min Rest (`COUNTDOWN_PUSH`, `countdownPushes`, Lukas 19. 12. 2026; vorher jede Marke, bei 20 min also 5 Mitteilungen in 10 min), je Marke `schedulePush('timer', '<timerRef>|h<s>', …)` aus der Einheit; Karte und Sprachansage in der App behalten alle Marken | Titel „⏳ 🔟 Minuten übrig“, Zahl gleich nach der Sanduhr, bis 10 als Zahlen-Emoji, darüber Ziffern („⏳ 30 Minuten übrig“; `countdownMessage`; einzige Mitteilung mit zwei Emojis im Titel, Lukas 19. 12. 2026), darunter der Satz aus dem Vorrat „Countdown“ in `voice.js` ohne die Zahl, ohne Werte und ohne Puls | Gerät |
| Einheit noch nicht hochgeladen | 12 h nach dem Start | 1 | Gerät |
| Testmitteilung | Einstellungen | 1 | Server bzw. App; erreicht sie das fragende Gerät nicht, meldet `/api/push/test` einen Fehler mit Grund |
| Woche planen (seit 20. 12. 2026, `plan` in `notifyText.js` und `texts.go`, 🗓️) | mit dem Wochenrückblick (dann als Satz angehängt, `planAppend`) oder am eigenen Tag (Sa, So, Mo) zur eigenen Uhrzeit, höchstens einmal je Woche; nicht, wenn die Woche festgelegt, ganz pausiert oder ohne Termin ist (`users.plan_remind`) | 3 | Server und App |
| Pause endet: „Morgen geht’s weiter“ (seit 20. 12. 2026, `pauseEndKraft`/`pauseEndAusdauer`, Emoji der Erinnerung 🏋️ bzw. 🏃) | am letzten Pausentag um 18:00, nur mit Trainingserinnerung an und Pflicht-Termin am Tag danach | je 1 | Server und App |
| Wochenrückblick einer ganz pausierten Woche: „📊 Pause-Woche, KW n“ (`weeklyPaused`) | So 19:00 | 1 | Server und App |

„Server und App“ heißt seit 25. 12. 2026: im Browser bzw. in der installierten Web-App der Server (Web Push); in der iPhone-App der Server über Apples Push-Dienst, sobald das iPhone dort angemeldet ist, sonst die App selbst (lokal, 14 Tage im Voraus) – nie beide zugleich (`remoteActive()` in `apnsPush.js`, `doRefresh` in `localNotify.js`). Ausnahme Wiegen: in der iPhone-App immer die App (nur sie kennt die Einträge), der Server schickt es dorthin nie (`deviceOnly` in `backend/push/apns.go`, ebenso Pause, Timer, Hochladen). Über Apple geht der Inhalt verschlüsselt für das Gerät; Apple sieht nur den Ersatztext „Valo meldet sich“ (Lukas 25. 12. 2026, „Verschlüsselt, voller Text“). Der Zusatz „from Valo“ der Web-App entfällt in der iPhone-App.

Server-Mitteilungen tragen als Kennung (`tag`) ihre Art; Umplanen und Wiegen laufen am Server als Art „reminder“, bekommen aber die Kennung `catchup` bzw. `weigh` (`jobTag` in `jobs.go`, seit 19. 12. 2026), damit sie die Trainingserinnerung nicht ersetzen.

Der Wortlaut steht einmal in `backend/push/testdata/messages.json`; `backend/push/texts.go` und `web/src/lib/notifyText.js` tragen dieselben Tabellen und werden von `texts_test.go` bzw. `notifyText.test.js` dagegen geprüft.

## Wochenrückblick nach Stand

Die Zahlen („Kraft 2/3 · Ausdauer 45/90 min“, bei Bestandskonten „· Schulter Ø …“) bleiben; dazu kommt ein Satz:

- alle gesetzten Ziele erreicht: „📊 Volle Woche! KW n“
- eines von zwei Zielen: „📊 Starke Woche, KW n“
- keines: „📊 Dran geblieben, KW n“
- kein Ziel gesetzt: „📊 Deine Woche, KW n“ (neutral)

Seit 31. 12. 2026 (Lukas, „alles wie empfohlen“) steht am Ende ein Satz mit den Terminen der nächsten Woche (`WithWeekAhead` in Go, Gegenstück in `notifyText.js`); ohne Termine oder in einer Pausenwoche entfällt er.

Ausdauer gilt als erreicht, wenn die gerundete, angezeigte Minutenzahl das Soll erreicht. **Prinzip 12:** Bei Bestandskonten mit Schulter Ø ab 4 immer die neutrale Fassung. Konten ab dem Stichtag (ohne Schulterwert im Text, Freunde-Paket 5.5) bleiben ohne diese Regel, damit kein Wort ihrer Mitteilung an einer Gesundheitsangabe hängt (G).
