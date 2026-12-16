# Bedienung B4 „Einstellungen, Konto, Onboarding“ (15. 12. 2026)

Auftrag: Bauauftrag Bedienung, Paket B4 (`/home/user/bundle/BAUAUFTRAG.md`), Zuordnung `bauplan-zuordnung.json` (B4: 35 Einträge, mit den zusammengelegten L-T13, L-T14, L-T55, L-T60, L-T65, L-T70, L-T83 zusammen 42), Datenschutztexte nach G30 (eine neue Fassung) und die offenen Punkte aus `B0-API.md` für B4 (Abbrechen in Sheets, Rückfragen beim Verlassen, „Krafttraining“, InfoButton `kind`/`title`). Branch `bau-b4`, kein Push. B1–B3 liefen parallel; gemeinsame Dateien nur klein geändert.

## Abdeckung

**42 von 42 Einträgen bearbeitet:** 36 gebaut bzw. angepasst (davon 3 teilweise: L-Z02, L-Z05, L-N03), 5 geprüft und unverändert (L-T62, L-T66, L-T67, L-T69, L-T72), 1 nur in den Backlog laut Empfehlung (L-Z17).

## Einträge

| Eintrag | Ergebnis | Änderung |
| --- | --- | --- |
| L-Z01 Scheiben und Gewichtsschritt (+ L-T13, L-T14) | gebaut | `GearSheet.svelte` (Scheiben und kleinster Schritt je Übung in einem Sheet), `gearSetup.js`; Einstellungen: eigenes Akkordeon „Scheiben und Gewichte“ (`#scheiben`), Einrichtung entfernen mit Rückgängig; die Einheit öffnet dasselbe Sheet (`MoreSheet`). „Je Hantel“ nicht gebaut (Anzeige der Last ist B1, M-08) |
| L-Z02 Speichern vorhersehbar | teilweise | `SectionTitle` `suffix` („speichert sofort“), Speicherleiste nennt die Menge („2 Antworten speichern“) in Trainingsprofil und Willkommen; Teil 3 (Plan und Routinen-Editor) gehört zu B2 |
| L-Z03 Körperprofil verliert nichts | gebaut, abweichend | `profile.js`: gültige Felder speichern einzeln beim Verlassen (verzögert), ungültige bleiben markiert, Fehlerfarbe erst nach dem Verlassen. Abweichung: kein Speichern je Tastendruck, sondern beim Verlassen bzw. nach kurzer Pause |
| L-Z04 Links erkennbar | gebaut | Links im Fließtext in `--primary-ink`, unterstrichen (`app.css`); Aktions-Links als `.tl-textbtn` (44 px) auf eigener Zeile |
| L-Z05 Puls aus Apple Health | teilweise | `HrImportSettings.svelte`: drei Schritte (Schlüssel, Kurzbefehl, Testlauf), Kurzfassung im Teaser, „Kurzbefehl selbst bauen“ als Rückfall; Erneuern/Widerrufen auch bei sichtbarem neuem Schlüssel. Der fertige iCloud-Link braucht einen Kurzbefehl von Lukas (Backlog, Nutzeraufgabe) |
| L-Z06 Registrieren: Häkchen finden (+ L-T65) | gebaut | `registrieren`: Absenden ohne Häkchen rollt zum Häkchen und markiert es; Text L-T65 |
| L-Z07 Neue Fassung ohne Sackgasse | gebaut | `einwilligung`: Schalter für Einwilligung B direkt auf der Seite, Satz „Später änderst du das …“; `ConsentSettings` angepasst |
| L-Z08 Mitteilungen passend zum Gerät | gebaut | Anleitung mit Teilen-Symbol für das iPhone, ohne Web-Push-Unterstützung ein Satz statt toter Schalter; Prüfung am echten iPhone als Nutzeraufgabe im Backlog |
| L-Z09 Einschränkung: Vorbelegung (+ L-T55, L-T70) | gebaut | `RestrictionSheet`: Vorbelegung sichtbar vor dem Übernehmen, Knopf nennt die Menge, „Abbrechen“ links, `dirty` fragt; „Warum: Belastungen“ über `InfoButton kind="why"` |
| L-Z10 Melden als Zeile | gebaut | Zeile „Fehler oder Idee melden“ in der Gruppe „In der App“ |
| L-Z11 Aufgeklapptes im Blick | gebaut | `Disclosure`: von Hand geöffnete Akkordeons rollen in den Blick, wenn zu wenig vom Inhalt sichtbar ist; ein Anker schließt das zuvor per Anker geöffnete Akkordeon, von Hand geöffnete bleiben offen |
| L-Z12 Passwort vergessen (+ L-T60) | gebaut | `ForgotSheet`: Weg zum Betreiber mit Kontakt aus `/api/about` (nur zur Laufzeit), Bestätigung des neuen Passworts, Laden als Skeleton |
| L-Z15 Export ohne Einheiten | gebaut | `DataExport`: ein Satz statt Nullen (`[data-export-empty]`) |
| L-Z16 Neues Handy | gebaut, abweichend | `deviceSetup.js`, `DeviceSetupHint`: nach der Anmeldung auf einem Gerät ohne Gerätewerte (`markIfNewDevice`) Zeile „Neues Gerät …“, in den Einstellungen Markierung „Auf diesem Gerät einrichten“ für Mitteilungen, Studio und Puls; Schlüssel `tl-device-setup` in `storageInfo`/`DEVICE_KEYS`. Noch nicht in `startHints` (`priority.js`, B2) eingereiht, Folgeeintrag im Backlog |
| L-Z17 Einheiten aus anderer App | nicht gebaut | Empfehlung: nur Backlog („Später“), Import braucht Formatklärung |
| L-Z18 Mitteilungs-Arten ohne Netz | gebaut | Schalter ohne Netz gesperrt mit „Mitteilungen ändern geht nur mit Netz.“, ein Fehlschlag setzt den Schalter auf den gespeicherten Stand zurück; dazu Fix in `net.svelte.js` (Anfangszustand beim Laden des Moduls, kein Schreiben im `$derived`, behob `state_unsafe_mutation` auf allen Seiten mit `NetOnly`) |
| L-Z19 Fehlermeldungen mit nächstem Schritt | gebaut | Texte in `safeSend`, `invite`, `vault`, `exportData`, `report`, `passkey`, `banner`, `CodeSheet`, Go (`consent.go`, `export.go`, `report.go`) mit „noch einmal versuchen“ bzw. konkretem Schritt |
| L-Z20 Datenschutz-Sätze | gebaut | `privacy.js` (Fassung 16), Sätze ohne Irreführung zu Verschlüsselung und Betreiber |
| L-Z21 Ein Wort für eine Sache | gebaut | Profil, Datenschutz-Kernpunkte und Mitteilungen nach Wortliste („Einheiten“ statt „Trainings“, „Erinnerung an die Einheit“); „Krafttraining“ in `coach.js`/`coachGoals.js` (B0-API) ersetzt („nicht mit Gewichten trainiert“, „Kraft bleibt“) |
| L-Z22 Sichtbarer Ausgang | gebaut | Rückfragen (Abmelden, Konto löschen, Verschlüsselung zurücksetzen, Code widerrufen) ohne ×, mit „Abbrechen“ bzw. „Zurück“; Sheets mit Eingaben mit „Abbrechen“ links. `JsonExport`/Sicherheit-„Abbrechen“ sind Abbruchknöpfe eines laufenden Vorgangs, keine Sheets, und bleiben so |
| L-T17 Einheit gespeichert (+ L-T83) | gebaut | Routinenname ohne „Krafttag“ (`routineName`), „Als Nächstes“ ohne doppelten Tag (`today.js` `nextLine` liest den Tag aus dem Label; Rückgabe von `nextPlanned` unverändert) |
| L-T54 Trainingsprofil | gebaut | Speicherart sichtbar, Info-Knöpfe über `kind`/`title` |
| L-T62 Alle Einschränkungen löschen? | bleibt | geprüft; Knopf sagt die Handlung, „Abbrechen“ vorhanden |
| L-T63 Verschlüsselung | gebaut | Seite `einstellungen/sicherheit` klarer (`vaultSetup.js`), nichts versprochen, was nicht gebaut ist (`E2E_STAGE`) |
| L-T66 Onboarding 1 Willkommen | bleibt | geprüft |
| L-T67 Onboarding 2 Über dich | bleibt | geprüft |
| L-T68 Onboarding 3 Ziele | gebaut | Texte nach Wortliste (`coachGoals.js`), Info-Knopf |
| L-T69 Onboarding 4 Einwilligung B | bleibt | geprüft; Text ist Teil der Einwilligung, keine Änderung ohne neue Fassung |
| L-T71 Onboarding 5 Gesundheit | gebaut | Einschränkungen nur mit eigener Handlung, Speicherart sichtbar |
| L-T72 Onboarding fertig | bleibt | geprüft |
| L-T73 Einwilligung Pflicht | gebaut | Text in Fassung 16 (`consent.js`, `privacy.js`); Policy-Version JS und Go erhöht |
| L-N03 E-Mail selbst ändern | teilweise | nur Weg über „Fehler oder Idee melden“/Betreiber (mailto); selbst ändern braucht Bestätigungsmail (F9), Backlog |
| L-N04 Erinnerung vor der Planzeit | gebaut, abweichend | Kontofeld `users.remind_lead` (Migration `1798732840_user_remind_lead.js`, 0/30/60), Segment „Wann“ unter dem Schalter, Go plant früher mit „Heute um HH:MM.“, lokale Mitteilungen ebenso. Der Hinweis sagt „solange der Termin nicht erledigt ist“; der Server prüft „erledigt“ wie bisher über eine Einheit am Tag (genauere Regel L-S02 in B2) |
| L-G02 Nicht während laufender Einheit | gebaut | `remind()` und `catchUp()` lassen aus, solange `live_sessions` eine offene Einheit (höchstens 3 h alt) meldet; gelesen nur `sid`, `ended`, `updated` |
| L-G03 Abgelaufene Anmeldung | gebaut, abweichend | `+layout.svelte`: beim Zurückkehren (sichtbar, höchstens einmal je Minute) `refreshAuth`; „ok“ lädt Wartendes hoch, „deleted“ zur Abschiedsseite, „expired“ ohne laufende Einheit zu Start. Die Anmeldeseite zeigt über dem Formular „n Einheiten warten“ mit „Neu anmelden, dann lädt die App sie hoch.“ (`expiredTitle`). Abweichung: Hinweis über dem Anmeldeformular statt einer eigenen Leiste mit Knopf „Neu anmelden“ |

## B0-API offene Punkte

- **Abbrechen in Sheets / Rückfragen beim Verlassen:** siehe L-Z22, L-Z09; `dirty` in RestrictionSheet, BudgetSheet, GearSheet.
- **„Krafttraining“:** in `coach.js`/`coachGoals.js` ersetzt (L-Z21); Vorkommen in `plancheck.js`/`planupdate.js` und auf der Körperseite gehören B2/B3.
- **InfoButton `kind`/`title`:** Willkommen, Trainingsprofil und RestrictionSheet nutzen `kind="why"` mit `title` statt eines freien `label`; „Wer sieht das?“ als Info-Blase (`bausteine.test.js` zählt danach).

## Datenschutz (G30)

Eine neue Fassung 16 (`POLICY_VERSION` in `privacy.js` und `backend/account/account.go`, `POLICY_DATE`), klarere Sätze, keine neuen Daten und keine neuen Zwecke. L-E40 ist in dieser Fassung enthalten. Der unterschriebene Einwilligungstext a1 bleibt unverändert.

## Folgenprüfung

- **Alte Clients:** `remind_lead` ist ein neues Kontofeld; alte Clients kennen es nicht und lassen es stehen, Go liest fehlende oder fremde Werte als 0. `notify` bleibt unverändert (saveNotify verwirft unbekannte Schlüssel, deshalb eigenes Feld).
- **Export:** `remind_lead` in `exportFields` (`TestExportAllowlistMatchesSchema` grün).
- **Speicher:** `tl-remind_lead` (Kontodaten) und `tl-device-setup` (Gerät, `DEVICE_KEYS`) in `storageInfo.js`; `remindLead` als Seiteneffekt-Import in `+layout.svelte`.
- **Gesundheitsdaten:** Mitteilungstexte enthalten nur die Uhrzeit aus dem Wochenplan, nichts aus `coach`/`body_more` (`push_test.go`, `localNotify.test.js`).
- **Push:** Testtext geändert („wenn deine Einheit ruft“), `messages.json` nachgezogen.
- **Gemeinsame Dateien:** `net.svelte.js` (B0) geändert, damit Seiten mit `NetOnly` nicht mehr abbrechen; Verhalten nach außen gleich. `today.js` nur `nextLine` geändert.
- **Tests angepasst:** konto.spec (Schlüssellisten, leerer Export, zwei L-G03-Tests), studio-settings.spec (GearSheet), melden.spec, ui.spec, hrimport/hr.spec, willkommen.spec, push.spec, bausteine/einfach/today/localNotify/regeln-Unit-Tests.

## iOS

- iOS: GearSheet, Profile, Registrieren, Einwilligung, Fehlertexte, Links und Sheets sind reiner Web-Code und laufen gleich in WKWebView.
- iOS: Erinnerung mit Vorlauf: lokale Mitteilungen der App (`localNotify.js`) planen mit `lead`; Web Push gibt es in der App nicht, das Auslassen während einer laufenden Einheit (L-G02) gilt dort nur über die lokale Planung (eine schon geplante lokale Mitteilung wird beim Start der Einheit nicht zurückgezogen, gleiche Lage wie vorher).
- iOS: L-G03 nutzt `visibilitychange`; in der App kommt es beim Zurückholen aus dem Hintergrund ebenso.
- iOS: L-Z05 Kurzbefehl und L-Z08 Anleitung betreffen das iPhone; der fertige Kurzbefehl-Link und die Prüfung am Gerät sind Nutzeraufgaben (Backlog). Keine nativen Änderungen.

## Nicht gebaut (Grund)

- L-Z17: laut Empfehlung nur Backlog.
- L-Z02 Teil 3 (Plan, Routinen-Editor): Bereich B2.
- L-Z05 iCloud-Link: braucht einen von Lukas angelegten und geteilten Kurzbefehl.
- L-N03 selbst ändern: braucht Bestätigungsmail (F9).
- GearSheet „je Hantel“: Lastanzeige ist B1 (M-08).
- L-Z16 in `startHints`: Vorrang auf Start gehört B2.

## Bekannte Kleinigkeiten

- Segment „Wann“: „30 min vorher“ bricht bei 390 px in zwei Zeilen um (lesbar, Touch-Ziel bleibt 44 px).
- `push.spec.js:45` scheitert nur lokal (erwarteter Ursprung Port 4173 statt 4341 der lokalen Konfiguration).
- Bekannter Fehler `planSync` (Unit-Test 576) unverändert, nicht aus B4.

## Bildschirmfotos

Vorher/nachher je 390 und 360 px, hell und dunkel, unter `/home/user/bundle/bau/b4/` (`vorher-…`/`nachher-…` für Einstellungen, Mitteilungen, Scheiben, Körperprofil, Puls, Daten, Trainingsprofil, Verschlüsselung, Registrieren; 72 Dateien). Bei „Scheiben“ ist das Akkordeon in den Fotos zugeklappt (der Ablauf öffnete danach `#studio`).
