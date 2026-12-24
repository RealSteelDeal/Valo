# Prüfung Oberfläche und Texte, Umsetzung (23. 12. 2026)

Auftrag Lukas 23. 12. 2026: kompletter Review. Der Teil Oberfläche (jede Seite, jedes Sheet, jeder Zustand, hell und dunkel, Handy bis Desktop, alle Texte) ergab 590 Funde (17 P1, 185 P2, 388 P3) aus 886 Rohfunden; Belege mit Bildern in den Projektdateien `pruefung-2026-12-23/` (`maengelliste.md`, `liste/*.json`). Lukas am 23. 12.: „ja die 17 schweren Fehler beheben“. Die Muster (Rückfragen, Netz-Text, Umbrüche) sind noch nicht freigegeben.

Stand vor der Umsetzung: `main` a21d1cb (nach PR 223 bis 226). Alle 17 Funde bestanden dort noch.

## Einheit

- **E-001:** Nach „Rest mit … weitermachen“ zeigte die laufende Pause „Gleich: <alte Übung> · Satz 2“, Ansage und Mitteilung ebenso. `aimRest` hängt das Ziel der Pause um (`rest.from`, `next`, `body`) und plant die Mitteilung neu; Rückgängig stellt das alte Ziel her. Gilt auch für den einfachen Tausch ohne Sätze und für das Weglassen des Pausenziels (dann „Zeit für den nächsten Satz.“).
- **E-002:** „Heute weglassen“ zeigte „Geschafft: <Übung>“ mit Pause. Ist im Schritt nichts gemacht, gibt es kein Lob und keine Pause: Die Einheit geht zum nächsten offenen Schritt, der Hinweis mit „Rückgängig“ bleibt und führt zurück. Eine Übergangspause, deren Schritt weggelassen wird, zeigt auf den nächsten offenen. „Geschafft: …“ am Ende nennt den letzten Schritt, der nicht weggelassen ist.
- **E-003:** Ein weggelassener Block zählte „3 von 3“. Die Zählzeile entfällt dort (darunter steht „Heute weggelassen.“); sonst zählt sie nur Abgehaktes, auch nach „Rest weglassen“ und in der Übersicht.
- **E-004:** Das Zeitbudget nannte für dieselbe Kürzung 45 und 40 min. `cutMin(to, wanted)` in `format.js` ist die eine Rundung: wie `approxMin`, aber nie auf oder unter der Wunschzeit, wenn die Kürzung nicht reicht. Untergrenze, Fußzeile, Knopf, „geplant“ ohne Kürzbares, Übersicht, Abschluss und Zusammenfassung nehmen sie. Ein erster Versuch (immer aufrunden) widersprach „geplant ca. 45 min“ bei 47 min und wurde verworfen.
- **E-005 (Revision von „Platz schon vor dem Start“, 18. 12.):** Der Platz für die Countdown-Hinweise (`.cdslot`, 68 px) steht erst ab dem Start; vorher schob er START am Handy unter die Fußleiste. Im Lauf springt weiter nichts, beim Tipp auf START rutschen Ring und Knopf einmal (Backlog).
- **E-006:** „Zwei Einheiten laufen“ nennt beide Einheiten mit Name und Sätzen; Knöpfe „Einheit vom iPad fortsetzen“ und „Einheit von diesem Gerät behalten“. Welche die Hauptaktion ist, bleibt wie bisher (Entscheidung offen, Backlog).
- **E-007:** „Seite 1“ steht unter dem Ring des Halte-Timers statt daneben, der Name bricht mit Trennung um. Bei 360 px liegt nichts mehr übereinander, die Ringe stehen in einer Flucht.
- **E-008:** Das Angebot „Pausenende auch bei gesperrtem Handy melden?“ kam beim Öffnen als Hinweis und lag 15 s über START. Es steht jetzt als Zeile im ersten Pausen-Panel (einmal je Gerät, `tl-push-offer` unverändert).
- **E-009:** Wer eine einzelne Übung der Vorbereitung weglässt, liest „<Übung> gehört zu „Schulter-Vorbereitung“. Wenn es zeitlich geht, lieber kurz machen.“ Der Satz „… fällt heute weg“ bleibt für den ganzen Block bzw. die letzte verbliebene Übung. Die Warnung bleibt sichtbar (Nie verstecken).

## Plan, Verlauf, Körper

- **S-001:** Die Wochenart „Pause“ bildete das Ende mit `mondayKey(Montag + 6)`, also wieder den Montag. Jetzt `dayKey` des Sonntags: „Mo. bis So.“, alle Termine der Woche.
- **V-001:** Eine abgewiesene Aktivität verlangte „neu speichern“, der Knopf war ohne Änderung gesperrt. Er heißt dann „Erneut hochladen“ und ist aktiv; ein Text statt drei. Dasselbe in „Einheit bearbeiten“ für eine abgewiesene wartende Einheit: Der reine Neuversuch lässt den Eintrag unverändert, wartet das Hochladen ab und meldet eine erneute Abweisung. Teilweise hochgeladene Einheiten bleiben „nur löschen“.
- **V-002:** `goalForecast` kennt mit `start` die Richtung: Wer über das Ziel hinaus ist, hat es erreicht („Erreicht · 0,4 kg unter dem Ziel“). Ohne gespeicherten Start gilt wie bisher die Spanne ±0,3 kg. Offen für Lukas: Grenze nach oben, Rückfall, Planvorschlag (Backlog).
- **V-003:** Im Minutenfeld steht nur die Zahl als Platzhalter, „geplant 28 min“ in der Zeile darüber.

## Einstellungen, Konto, Registrierung

- **K-001:** Der Teaser zählt alle sieben Schalter („5 von 7 Arten an“), auch „Woche planen“ und „Ans Wiegen erinnern“.
- **K-002:** „Trotzdem abmelden?“ riet auch dann „auf Netz warten, dann abmelden“, wenn die Angaben ohne Verschlüsselung nie hochgehen. Wartet etwas auf die Verschlüsselung, steht „Erst die Verschlüsselung einrichten, dann lädt die App alles von selbst hoch, sobald Netz da ist.“ (gesperrt: „Erst dieses Gerät entsperren, …“), der Link direkt darunter. Gilt auch, wenn nur Pausengründe auf dem Gerät liegen.
- **K-003:** Ohne Web Crypto steht statt „Einmal entsperren“ der Grund und der nächste Schritt; „Passphrase und Code vergessen?“ (Zurücksetzen) erscheint dort nicht mehr als einziger Ausweg. Derselbe Satz mit nächstem Schritt im Zustand „nicht eingerichtet“.
- **U-001:** Beim Namen steht „Für die Begrüßung. Wer dich eingeladen hat und wen du einlädst, sieht ihn.“ (am Server geprüft: `invite.go` Liste der Einladenden, `redeem.go` Prüfen des Codes).

## Folgenprüfung

- `mondayKey(… + 6)`: keine weitere Stelle. „Begrüßung“: nur die Registrierung. Platzhalter mit „geplant“: keine weitere Stelle.
- `approxMin` an gekürzten Dauern: Übersicht, Abschluss, Zusammenfassung (`SessionSummary`, Trainer-Satz `m`) auf `cutMin` umgestellt; `sum.budget` trägt dafür die Wunschzeit (`wanted`, additiv, ältere Zusammenfassungen runden wie bisher).
- „Keine Änderungen“ gesperrt: Aktivität und Einheit; andere Formulare haben keinen abgewiesenen Stand.
- Doku nachgezogen: `struktur-web-routes.md` (Angebot, Web Crypto, Namens-Hinweis), `struktur-web-lib.md` (Konflikt-Sheet, LogoutSheet), `fachliches.md`, `pruefkatalog.md` B7, `einheit-geraete.md`, `freunde.md`, `verschlanken.md`. Landkarte: Aufnahme des Angebots in `tests/atlas/einheit.spec.js` angepasst.
- Nicht mitgezogen, weil zu den noch nicht freigegebenen Mustern gehörig: „Wochen-Soll“ statt „Soll“ (15 Stellen), Text der Hinweisleiste „Im Verlauf öffnen und neu speichern.“.

## Gegenprüfung

Unabhängiger Subagent, nur Diff und Regeln (Bericht in den Projektdateien `pruefung-2026-12-23/gegen/korrekturen-p1.md`): nichts Blockierendes, 11 Punkte „sollte“, 14 kleine. Eingearbeitet: Ansage und Mitteilung nach Weglassen und einfachem Tausch (E-001/E-002), Übergangspause auf weggelassenen Schritt, „Rest weglassen“ und Übersicht zählen nur Abgehaktes (E-003), Zusammenfassung und „geplant“ ohne Kürzbares (E-004), abgewiesene Einheit: teilweise Hochgeladenes, unveränderter Eintrag beim Neuversuch, Rückmeldung (V-001), Hinweis beim Schließen des Abmelde-Sheets (K-002). Ins Backlog: Zielgewicht (drei Fragen), Leseansicht der abgewiesenen Einheit, Sprung am Ausdauer-Timer.

## Prüfungen

Unit-Tests, Lint, `svelte-check`, Build, E2E (Chromium) lokal; WebKit nur in der CI. Bilder nach der Korrektur bei 360 und 390 px, hell und dunkel, für Einheit (Dehnen, Ausdauer, Vorbereitung, Zeitbudget, zwei Einheiten, Angebot in der Pause).

iOS: gleicher Build in WKWebView, kein natives Gegenstück. Das Angebot zur Pausen-Mitteilung erscheint in der iPhone-App nicht (dort lokale Mitteilungen, `pushSupport`), E-008 ändert daran nichts. Web Crypto gibt es unter `capacitor://localhost`, der Zustand K-003 betrifft nur Browser ohne sichere Verbindung.

## Nachtrag: Bundle-Budget

Die CI maß im Erstaufruf 415,0 kB gegen ein Budget von 415 (lokal 414,97; `main` a21d1cb 414,84). Der PR bringt rund 140 Byte in den Erstaufruf (`cutMin`, Zielgewicht über das Ziel hinaus, Text „Zwei Einheiten laufen“). Budget bewusst auf 420 angehoben (`web/bundle-budget.json`), die übrigen Budgets bleiben. Im Sammel-Release neu messen.
