# Übersicht, Wording, Animationen und Doku auf dem Stand vom 28. 12. 2026

Auftrag: Lukas fragte am 28. 12. 2026, ob alle Artefakte zu Seiten, Animationen und Wording aktuell sind, und sagte „Ja bitte“ zum Angebot, sie auf den heutigen Stand zu bringen. Bezugspunkt ist `main` d551b02 (Einstellungen als Liste, PR 264, und „Mehr Tiefe und Bewegung“, PR 265). Die App selbst ändert sich nicht.

## Geändert

- **Designsystem „Valo“** (Artefakt, gleicher Link): Farben und Form-Werte aus `themes.mjs` mit Relief, Regeln, 150 Bausteinkarten (141 aus `web/src/lib` samt `start/`, `badge`, 8 Muster; 27 davon neu) und die Landkarte.
- **Landkarte**: 677 Ansichten, alle neu aufgenommen (Einheit 138, Start und Plan 169, Verlauf und Körper 176, Konto 194). Revision der Zählweise: je Bild eine Ansicht; am 20. 12. waren es 652 Ansichten mit 659 Bildern. Entfallen sind Bilder von Akkordeons, die es in den neuen Einstellungen nicht mehr gibt, Ganzseiten, die jetzt auf einen Bildschirm passen, und drei Dubletten.
- **Wording** (Claude Doc) und **„Valo Tiefe und Bewegung“** (Artefakt): Ist-Stand der App statt Vorschlag, gleiche Links.
- **Regelwerke im Repo:** `design.md`, `wording.md`, `fotos.md`, `medien.md`, `benachrichtigungen.md`, `docs/README.md`, `konzepte/README.md`, `HANDOFF.md`, `geraetetest.md`, die Referenz und die README. Konzepte und Protokolle bleiben als Zeitdokumente, wie sie sind; gelöscht wurde nichts.
- **Test-Skripte:** `web/tests/atlas/` öffnet die neuen Einstellungsseiten, `seit-20-dezember.spec.js` nimmt die Ansichten auf, die seit dem 20. 12. fehlten (Woche planen, Pausengrund, Monat und Jahr, Rest kürzen, Studio-Erkennung, breites Fenster). Die vier Playwright-Konfigurationen neben `test:e2e` nehmen `PW_CHROMIUM_PATH` wie die Haupt-Konfiguration.

## Prüfung

Unabhängige Gegenprüfung in zwei Teilen (Designsystem mit Landkarte; Repo-Doku mit Animationsseite): rund 50 Funde, alle belegten behoben. Landkarte: 456 von 456 Aufnahme-Tests grün.

## Nicht geprüft

- Rund 90 Kartentexte sind nur automatisch gegen die Komponenten abgeglichen, nicht Satz für Satz; von den Landkarten-Bildern wurde etwa die Hälfte einzeln angesehen.

- Die Skripte unter `web/tests/inventar/` klappen teils noch Akkordeons auf (Backlog).
- Themes Puls und Klar sind nicht fotografiert, wie bisher. Widget, Live-Aktivität und Mitteilungen zeichnet iOS; sie fehlen in den Bildern.

## Folgen

iOS: kein Einfluss, nur Doku und Test-Skripte.
