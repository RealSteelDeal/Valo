# Sollwerte je Satz (18. 12. 2026)

## Auftrag

Lukas wählte bei den Sollwerten „Neu“ (je Satz wie letztes Mal) und fragte, ob der Regler oben dann der beste Ablauf ist und was beim direkten Tipp auf Satz 3 passiert. Bildfolge in den Projektdateien `bedienung-2026-12-18/empfehlung/regler-folge.png`; seine Wahl auf der Karte: „Ja, so bauen“.

## Umsetzung

- `web/src/lib/setTargets.js` (rein): Grundlage = Arbeitssätze vom letzten Mal; Sollwert von Satz i; Gewichtsdifferenz des zuletzt erfassten Satzes rückt mit (G); auffällige Sätze verschieben nichts; `planRun` für mehrere Sätze auf einmal; `hintForBase` für Steigerungshinweise bei Pyramiden.
- Einheit: Vorbelegung aus Satz 1 vom letzten Mal; nach einem Satz springt der Regler auf den nächsten (nur Gewicht bzw. Wdh, die letztes Mal je Satz verschieden waren; Rückgängig stellt ihn zurück); offene Kacheln zeigen ihren Wert; Hinweis unter dem Raster bei Pyramiden; Sheet „Sätze 1 bis 3 erfassen?“ mit Liste und drei Knöpfen, bei gleichen Sätzen wie bisher.
- Steigerungs-/Rückstufungs-/Pausenhinweis bei Pyramiden als Differenz je Satz („Steigern: +2,5 kg je Satz“), sonst würde „Übernehmen“ Satz 1 auf den Wert des schwersten Satzes setzen.

## Gegenprüfung

Unabhängiger Subagent, 15 Funde. Behoben: Hinweis bei Pyramiden (1), Wdh aus dem Hinweis gehen nicht mehr verloren, weil der Regler nur Verschiedenes nachzieht (2), Tippfehler/ohne Gewicht verschieben nichts (3, Teil), Umbruch bei 360 px und 4 Sätzen (5), Vorlesetext der offenen Kacheln (6), Hinweis nur bei verschiedenen Gewichten (7), Text bei Gegengewicht (8), Doku (13), Tests (14, Teil). Bewusst so gelassen: Kachel kurz „47,5 × 10“, im Sheet mit „kg“ (9, Platz); Hinweis unter dem Raster statt in der Hinweiszeile (10, nur bei Pyramiden mit Abweichung); Prüfung „auffällig“ nur für den ersten Satz bei „wie geplant“ (11). Offen im BACKLOG: Regler nach „Satz ändern“/„Löschen“ (3, Rest), dieselbe Übung zweimal (12), vor dem Update gestartete Einheit (4).

## Folgenprüfung

Alle Tests mit Satzerfassung (24 Specs, 309 Fälle) grün; Doku in `fachliches.md`, `struktur-web-lib.md`, `struktur-web-routes.md`, `struktur-tests-und-rest.md`, CHANGELOG, BACKLOG nachgezogen. Keine weiteren Fundstellen mit eigener Vorbelegung (Nachtragen und Bearbeiten erfassen Sätze ohne Regler).

iOS: reine Web-Änderung im gemeinsamen Build, keine nativen Teile; alte iPhone-App bis zum TestFlight-Update ohne Sollwerte, Datenformat unverändert (kein neuer Schlüssel in `tl-live`).
