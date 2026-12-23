# Grund der Pause und Pause im Verlauf, 22. 12. 2026

Anlass: Lukas war krank und konnte nicht trainieren. Frage: Wie lässt sich in Valo einstellen und später sehen, dass er krank war?

## Ausgangslage

- Eine Pause gab es (Pausen-Sheet im Plan, Verlauf ▸ Serie, Ritual). Sichtbar war sie auf Start („Pause bis …“), in der Wochenleiste (gestreift), in der Zeile „Serie“ im Verlauf ▸ Überblick und im Wochenrückblick, **nicht** in Verlauf ▸ Einheiten (Liste und Kalender).
- Einen Grund gab es bewusst nicht (Konzept `wochenplan-pause.md` 3.3: „krank“ wäre eine Gesundheitsangabe).

## Entscheidung

Skizzen A, B, C (Projektdateien `pausengrund-2026-12-22/`): A nur Sichtbarkeit im Verlauf, B zusätzlich Grund verschlüsselt am Konto, C Grund nur auf dem Gerät. Lukas wählte **B** („Grund verschlüsselt am Konto“). Revision von 3.3 „kein Grund“, neuer Abschnitt 3.5 im Konzept.

## Umsetzung

- Daten: Migration `1798906001_user_break_notes.js` (`users.break_notes`, `enc_break_notes`). Hook `backend/vault`: `break_notes` ist `encryptedOnly`, Klartext wird immer abgewiesen, auch bei Bestandskonten ohne `e2e_on`. Export führt beide Felder.
- Client: `breakNotes.js` (`userField` mit `secret` und neuer Option `encryptedOnly`: ohne Verschlüsselung bleibt der Wert auf dem Gerät und gilt als nicht hochgeladen), `pauseRows.js`, `ReasonPicker`/`ReasonIcon`/`ReasonWay`. Pausen-Sheet mit Chips (neu, verlängert, eigener Zeitraum), Rückgängig nimmt Pause und Grund zurück. Start-Karte mit Grund und „Gute Besserung.“ bzw. „Schönen Urlaub.“. Verlauf ▸ Einheiten: gestreifte Zeile je begonnener Pause, Sheet „Grund der Pause“; Kalender gestreift.
- Einwilligung: Text a2 nennt „Pausen mit freiwilligem Grund wie „krank““; Datenschutz-Fassung 19 (`POLICY_VERSION` JS und Go, `POLICY_DATE` 22. 12. 2026), die App fragt einmal neu. Chips nur mit A im Text a2 (`reasonAllowed`), sonst „Einwilligung ansehen“. Einschätzung zur Einwilligung, keine Rechtsberatung.
- Datenschutzseite, Speicherliste (`tl-break_notes`), Seite Verschlüsselung, Verlust-Liste beim Zurücksetzen, Abmelde-Sheet und Kurzfassung in den Einstellungen („Aus · Pausengründe nur auf diesem Gerät“) nennen den Grund.
- Smoke-Test der CI erwartet sieben `enc_*`.

## Gegenprüfung (unabhängig, Subagent)

Behoben:
- Bestandskonto ohne Verschlüsselung: Der Grund galt dauerhaft als „nicht hochgeladen“ (Abmelden sagte „lädt von selbst hoch“, Passwort ändern und Kontowechsel warteten). Jetzt `localOnly()` im `userField`, eigene Zeile im Abmelde-Sheet ohne den Satz zum Hochladen, `pendingUserFields` zählt es nicht.
- Ältere Clients kennen `enc_break_notes` nicht: Zurücksetzen bzw. neuer Schlüssel ohne das Feld wären mit 400 gescheitert. Der Hook verwirft den alten Umschlag dann (`dropStale`, G; `TestBreakNotesOldClients`).
- Grund einer weggefallenen Pause blieb stehen („Pause heute beenden“ am Beginntag, `stopPause` auf Start): `withReason` mit `keep` löscht ihn, Start räumt mit auf.
- Rückgängig schreibt nur den Grund der einen Pause zurück, nicht den ganzen Stand.
- Schlüssel der Zeile mit `at` (Alt-Pause mit gleichem Beginn), Kalender zeigt Pausen nur unter „Alle Routinen“ wie die Liste, gesperrtes Feld im Pausen-Sheet mit `LockedNote`, Rückweg nach der Einwilligung zur aufrufenden Seite, veraltete „kein Grund“-Stellen (StreakSheet, Konzepte, CLAUDE.md, `freunde-e2e.md`).

Bewusst gelassen: „heute“ der Verlauf-Liste friert über Mitternacht ein (wie die übrigen Listen); `LEGACY_PLAIN_POINT` verspricht weniger, nicht mehr. Text a2 sagt „Trainingstagebuch“ statt des alten App-Namens „Trainingslog“ (Regel „Zweck ohne Namen“, neue Fassung ohnehin neu unterschrieben).

## Prüfungen

- Unit (`npm run test:unit`), Lint, `npm run check`, Build mit Bundle-Budget (Skripte 854,7 von 860 kB gzip), `go vet`, `go test ./...`, E2E Chromium (neu `pausengrund.spec.js`).
- Folgenprüfung: Stellen, die „kein Grund“ voraussetzten (Test in `progressField.test.js`, Kopfkommentar `PauseSheet`, Konzept 3.3), Satz „Urlaub, krank oder viel los:“ (bleibt nur ohne Chips), Abmelde-Liste (`konto.spec.js`), `vaultSummary`.
- Nie nach außen: `breakNotes.test.js` (kein Modul für Mitteilungen, CSV, Health liest es), `push_test.go` (`TestPushIgnoresBreakReason`).

iOS: gleicher Build in WKWebView; Chips, Sheets und CSS-Streifen gehen in WebKit, kein natives Gegenstück nötig. Die alte iPhone-App kennt `break_notes` nicht und lässt es stehen; sie zeigt weiter „Pause“.
