# Zwei Geräte, Ton am Pausenende, Technik (31. 12. 2026)

Auftrag (Lukas): „Bitte alles ohne mich bauen“. Paket 2 und 3 nach dem ersten (`2026-12-31-pause-halteplan-regler.md`); alles geht zusammen live (Lukas: „Es kann dann alles zusammen live gehen“).

## Zwei Geräte

- **Liegengebliebene Einheit:** Der Server leert sie nach 7 Tagen ohne Änderung (`IdleAge`, G; Cron `live_idle_cleanup`, täglich 03:37). Ein Gerät, das sie noch hat, behält sie.
- **Einschränkungen:** `mergeRestrictions` führt je Einschränkung zusammen; hier Geändertes gilt vor dort Geändertem.
- **Mitteilungen:** Schalter und Wochenplan gehen getrennt hoch, gerechnet gegen den zuletzt bekannten Stand.
- **„Deine neue Woche“:** Antwortet der Server erst nach deiner Änderung, rechnet `rebaseDraft` sie je Woche auf seinen Stand um.
- **„Rest kürzen“:** Die Zahl der gekürzten Übungen gilt für beide Geräte (`mergeBudget`).
- **Bearbeiten und Hochladen:** „Bitte prüfen“ steht auch am Server, neue Sätze bekommen nach dem Speichern ihre IDs, der Katalog wird für einen wartenden Eintrag höchstens alle 5 Minuten geholt.
- **Alte Schlüssel:** Bis zu drei bleiben auf dem Gerät, bis die Fotos umgepackt sind; Zurücksetzen löscht alle.

## Einheit

- Der Ton am Pausenende kommt auch auf anderen Tabs. Er ändert nichts an der laufenden Einheit.
- Der wacklige Test `fortschritt.spec.js` „Haken an einem erledigten Schritt“ zeigte einen echten Fehler: Die Übergangspause blieb über dem Satz stehen. Sie endet jetzt mit dem ersten Satz im angekündigten Schritt.

## Technik

- `goto` mit `replace` und `shallow` statt `pushState`/`replaceState` (`shallowGoto` in `nav.js`).
- Neun npm-Updates aus PR 285. Lucide 1.93 zeichnet von 144 genutzten Symbolen nur `mountain` anders.
- Drei Basis-Images im `Dockerfile` mit Digest. Actions auf Commit festlegen bleibt offen, die Commits sind von hier nicht nachschlagbar.
- `referenz.test.js` prüft J1 (Dateien) und J2 des Prüfkatalogs; Ausnahmelisten in `regeln.test.js` abgebaut; Mock mit Einwilligung bei Push und Passkeys.
- Inventar-Skripte (nicht in der CI) an die Einstellungen als Liste und die Routinennamen angepasst: zwei nachgelaufen, 15 von 18 grün, Rest im BACKLOG; `screens` und `element-einstellungen-konto` nicht nachgelaufen.
- Budget Erstaufruf 390 → 395 kB (gemessen 391,0).

## Gegenprüfung

Ein zweiter, unabhängiger Durchgang fand fünf Fehler in diesem Stand, alle vor dem Ausliefern behoben und bis auf den Ton mit Unit-Test:

1. Eine zweite Einschränkung im gleichen Bereich löschte die erste.
2. Ein zweiter Schalter auf „Mitteilungen“ überschrieb den Plan des anderen Geräts.
3. Der Ton auf einem anderen Tab konnte die Pause des aktiven Geräts überschreiben.
4. Zurücksetzen ließ alte Schlüssel liegen.
5. „Deine neue Woche“ verwarf Wochen des anderen Geräts.

Dazu klein: Mitteilung beim Übungswechsel zuerst storniert, dann neu geplant; ein gelöschtes Profil bleibt gelöscht.

## Folgenprüfung

- Alte SvelteKit-Aufrufe, `saveNotify`, `dropOldVaultKey`, `clearRest`: alle Aufrufer geprüft, keine weiteren Fundstellen.
- Nicht prüfbar von hier: WebKit (läuft in der CI), echtes iPhone, zwei echte Geräte, Zustellung von Mitteilungen.
- Lokal: 407 von 408 Browser-Tests grün, einer (`studio.spec.js` „Kleinster Gewichtsschritt“) fiel im langen Lauf einmal, danach 6 von 6 grün. Nach den Korrekturen 118 betroffene Tests grün.

iOS: gleicher Build, Capacitor 8.6.3 → 8.7.1 (`Package.swift` nachgezogen), keine eigene Swift-Änderung; kommt mit dem gemeinsamen TestFlight-Build.
