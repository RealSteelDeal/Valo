# Übungsbilder mit gleicher Strichstärke (18. 12. 2026)

Auftrag (Lukas, Thread „Cardio-Werte je Gerät ordnen“, 18. 12. 2026): In vielen Bildfolgen ist ein Bild dicker gezeichnet. Zur Wahl gestellt: Filter, einheitliche Bilder, so lassen. Lukas' Wahl: **„Einheitliche Bilder nehmen“** – wo es das Everkinetic-Paar gibt, das nehmen; sonst das abweichende Bild weglassen; jedes Bild gegen Text und Schulter-Hinweis prüfen.

## Abdeckung (Inventar)

- Folgen mit mehr als einem Bild: **116 von 116** gemessen (Strichstärke je Bild, Chromium, 400 × 400 px), 84 mit Verhältnis ≥ 1,3.
- Geänderte Ordner: **75 von 84** (43 Everkinetic, 32 ohne abweichendes Bild); 4 bewusst nicht umgestellt, 5 Zwei-Bild-Folgen unverändert (Gründe in `docs/konzepte/medien.md`, Abschnitt „Einheitliche Strichstärke“).
- Bildprüfung: jedes Bild der 75 geänderten Ordner gegen Ausführung, Schulter-Hinweis, Fehlerliste und die Liste „Ausgeschlossene Bilder einer Folge“, auf Kontaktbögen alt neben neu.
- Nicht geprüft: WebKit (nur CI); die Kennzahl misst gefüllte gegen doppelt umrandete Linien nicht.

## Einträge

| Eintrag | Änderung | Folgenprüfung |
| --- | --- | --- |
| Auswahl | `selection.json`: 43 Ordner `src: ek` mit Ausgangs-/Endstellung, 32 Ordner mit zwei Bildern; `media.mjs` neu erzeugt (Bilder, `LICENSES.md`, `media.data.js`) | `media.test` (Liste der Ordner mit Everkinetic-Vorlage, Nachweise am Beispiel Hackenschmidt), `bedienungC2.test` |
| Hinweise | Rumänisches Kreuzheben (Langhantel) „Im Bild unten …“; Hyperextension „ähnlich“ mit Hinweis „Arme vor der Brust verschränken“ | Hilfetexte unverändert |
| Bewegung erhalten | Schulterdrücken (beide), Pallof Press (Band), Latzug (Band), Liegestütz erhöht, Pike Push-up: das Paar mit sichtbarer Bewegung statt des gleich dicken | Gegenprüfung Fund 4 |
| Nicht umgestellt | Latzug eng, Klimmzüge, Crossover (Kabel): Everkinetic-Ausgangsstellung zeigt ausgeschlossene Stellungen; Crunch kniend (Kabel): Everkinetic nur sitzend; Kreuzheben (Langhantel): Everkinetic-Datei mit unerwarteter Farbe | Gegenprüfung Funde 1 und 2; offen im Backlog |
| E2E | `medien.spec` nimmt Hüftheben (Workout Guide, 3 Bilder, Bild 1 nach Everkinetic) statt Beinpresse und Latzug; Rudern 2 Bilder; `ui.spec` Hyperextension „Ausgangsstellung“, Nachweis Greg Priday | — |
| Doku | `medien.md` (Abschnitt, Zahlen, Tabelle Katalog 3, Beispiel Alt-Text), CHANGELOG, BACKLOG | README, CLAUDE.md, `docs/referenz/*`: keine weiteren Fundstellen |

## Folgenprüfung

- **Lizenz/Nachweis:** Everkinetic steht schon als Quelle in der App (CC BY-SA 3.0/4.0); Nachweise je Datei erzeugt `media.mjs`, die Seite „Bildnachweise“ liest sie aus `media.data.js`.
- **Cache:** geänderte Dateien bekommen eine neue Prüfsumme im Query, alte Stände fallen aus dem Cache `media`; entfernte Bilder 3 werden nicht mehr angefragt.
- **Gewicht:** 334 → 259 Bilder, rund 5,7 → 4,2 MB; nichts davon wird vorab geladen (Lighthouse unberührt).
- **iOS:** gleiche Dateien im Bundle, keine nativen Teile betroffen.

## Gegenprüfung

Unabhängiger Durchgang (ohne Kenntnis der Auswahlgründe) fand 8 Punkte. Behoben: 1 (Latzug eng, Klimmzüge, Crossover zeigten ausgeschlossene Stellungen – meine Annahme, die Ausgangsstellung sei die Vorlage des alten Bilds 1, war falsch: Vorlage war die Endstellung; zurückgenommen), 2 (Crunch kniend zeigte nur Sitzen; zurückgenommen), 3 (Hyperextension „ähnlich“), 4 (Bewegung erhalten), 5 (Protokoll), 7 (Zahlen: 84 statt 79, 4,2 MB), 8 (Alt-Text-Beispiel, Hinweis auf Tabelle nur für Katalog 3, Gründe für die übrigen Workout-Guide-Folgen). Offen bzw. benannt: 6 (gefüllte gegen umrandete Linien, z. B. Cardio-Geräte) und Bildränder (Beinpresse, Wadenheben an der Beinpresse schneiden die Scheibe an; Frontheben mit Streupunkt) – Darstellung der Quelle.
