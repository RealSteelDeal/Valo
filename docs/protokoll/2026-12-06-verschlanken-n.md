# 2026-12-06 · Verschlanken N: Navigation mit Tab „Plan“ und „Verlauf“ (V20 b, Regel N24)

Schnitt N nach [`docs/konzepte/verschlanken.md`](../konzepte/verschlanken.md) (V20 b → Regel N24, „Navigation“). Offene Fragen sind nach der Empfehlung entschieden und unten begründet. Gebaut mit den vorhandenen Bausteinen (TabBar, PageHeader mit `action`, Segment-Reiter der Auswertung, Button `outline`). Keine neue Abhängigkeit, keine Migration, keine neue Animation oder Feier; `motion.js` bekommt nur die Zuordnung der alten Pfade, `motion.test.js` bleibt grün.

## Inhalt

### Tab-Leiste (`lib/TabBar.svelte`, `lib/nav.js`)
- Fünf Tabs: **Start · Plan · Verlauf · Körper · Einstellungen** (Icons `house`, `calendar-days`, `chart-column`, `person-standing`, `settings`). „Einheiten“ und „Auswertung“ sind keine eigenen Tabs mehr.
- „Plan“ (/plan) ist eine Tab-Seite: kein Zurück-Knopf mehr, Titel „Plan“ mit Unterzeile „Wochenplan und Routinen“, Tab-Titelgröße und Mini-Leiste wie die anderen Tab-Seiten.
- /plan/uebungen und /koerper/fotos bleiben Unterseiten mit Leiste; hervorgehoben ist der Tab, von dem sie kommen (von „Plan“ also „Plan“), direkt geöffnet „Start“.
- Der Zähler wartender Einheiten (`data-testid="tab-waiting"`) sitzt jetzt am Tab „Verlauf“.
- `nav.js`: `TAB_PATHS` mit `/plan` und `/verlauf`, `ALIAS_PATHS` (`/einheiten`, `/auswertung` → `/verlauf`; die Leiste steht dort schon mit „Verlauf“), `VERLAUF_TABS`, `verlaufHref(tab, params)`, `legacyTarget(path, search, hash)`.

### Verlauf (`routes/verlauf/+page.svelte`, `lib/SessionList.svelte`)
- Neue Seite aus der bisherigen Auswertung (per `git mv`, Verlauf der Datei bleibt) mit vier Segmenten **Überblick · Übungen · Schulter · Einheiten** (`?tab=woche|uebung|schulter|einheiten`, `woche` = Überblick ohne Parameter).
- „Einheiten“ zeigt die bisherige Liste aller Einheiten mit den Aktivitäten außerhalb (`SessionList.svelte`, aus `routes/einheiten/+page.svelte` verschoben, ohne eigenen Seitenkopf).
- „Nachtragen“ steht oben rechts im Seitenkopf als Rahmenknopf (`+`, Name „Einheit nachtragen“), in jedem Segment.
- „Schulter“ bleibt ein eigenes, sichtbares Segment (Nie verstecken).
- Hinweise nach dem Speichern, Löschen, Nachtragen und für Aktivitäten (`?gespeichert`, `?geloescht`, `?nachgetragen`, `?aktivitaet=…`) zeigt das Segment „Einheiten“; beim Wechsel des Segments fallen sie aus der Adresse.

### Alte Pfade bleiben gültig (`routes/einheiten/+page.svelte`, `routes/auswertung/+page.svelte`)
- Beide sind nur noch Weiterleitungen (`goto(legacyTarget(…), { replaceState: true })`):
  - `/einheiten/?gespeichert` → `/verlauf?tab=einheiten&gespeichert` (alle Parameter bleiben).
  - `/auswertung` → `/verlauf`, `/auswertung?tab=uebung&u=bp` → `/verlauf?tab=uebung&u=bp`.
  - `/auswertung?tab=gewicht` → `/koerper`, `/auswertung?tab=export` → `/einstellungen#daten` (wie bisher).
- Der Wochenrückblick per Web Push (`push/scheduled.go`) und als lokale Mitteilung (`localNotify.js`) öffnet weiter `/auswertung`; das landet über die Weiterleitung im Überblick. Kein Backend-Eingriff.

### Dubletten entfernt
- Start: Textknopf „Routinen & Wochenplan“ entfällt (Tab „Plan“). „Diese Woche – Details“ führt nach `/verlauf`, „Alle Einheiten“ nach `/verlauf?tab=einheiten`.
- Einstellungen: Link-Zeile „Routinen & Wochenplan“ entfällt; in der Gruppe „Training“ steht nur noch „Trainingsprofil“.
- Texte, die auf den alten Ort zeigten: „anpassbar im Tab „Plan““ (Standardplan übernommen), „Plan-Check im Tab „Plan““ (Editor), „im Verlauf unter „Schulter““ (Schulterwert), „Alle im Verlauf“ (Körper → Aktivitäten), Onboarding „Alles lässt sich im Tab „Plan“ ändern.“.
- Links nach dem Speichern/Löschen/Nachtragen (Bearbeiten, Aktivität, Zusammenfassung) zeigen direkt auf `/verlauf?tab=einheiten…`.

### Doku
- `CLAUDE.md`: TabBar, `nav.js`, Start, Einstellungen, /plan, neue Zeile `web/src/routes/verlauf/`, Weiterleitungen /einheiten und /auswertung, Ebene 3, Nie verstecken („Segment „Schulter“ im Verlauf“), Wortliste („Verlauf“, „Plan“).
- `docs/konzepte/design.md`: Regel 13a (N24), Seitenbeschreibungen in 12.1 und Kapitel 13 „Navigation“ neu.
- `docs/konzepte/verschlanken.md`: „N Navigation“ als gebaut markiert.

### Stabile Hooks für Folgepakete (ohne Animation)
- `nav.tabbar .ind` (Anzeiger der Leiste) und `data-testid="tab-waiting"` (jetzt am Tab „Verlauf“) bleiben.
- `#panel[role=tabpanel]` mit `aria-labelledby="tab-<segment>"` in /verlauf, auch für „Einheiten“.
- `motion.js` behandelt `/einheiten` und `/auswertung` als „Verlauf“ (Tab ↔ Tab ohne Seitenübergang, auch während der Weiterleitung).

## Entscheidungen mit Grund
1. **Kanonischer Pfad `/verlauf` mit `?tab=`** statt Unterpfaden: Die Auswertung nutzt schon `?tab=`/`?u=`; Segmente teilen sich Daten und Kopf, ein Pfad je Segment hätte die Seite viermal laden lassen (G).
2. **Segment-Kennung `woche` bleibt, Beschriftung „Überblick“:** Alte Links (`?tab=woche`) gelten weiter, die Kennung erscheint nirgends in der Oberfläche (G).
3. **Weiterleitung im Client statt Server-Redirect:** Die App ist statisch (SPA-Fallback) und läuft auch in der iPhone-App unter `capacitor://`; eine Seite je alter Pfad mit `replaceState` funktioniert überall und offline, ohne Eingriff in `backend/static` (G).
4. **Mitteilungen behalten `/auswertung`:** Ältere geplante lokale Mitteilungen und der Go-Wochenrückblick tragen den Link schon; die Weiterleitung hält ihn gültig, eine Änderung im Backend wäre ohne Nutzen (G).
5. **„Nachtragen“ immer im Kopf, nicht nur im Segment „Einheiten“:** Nachtragen ist die häufigste Handlung im Verlauf; eine Stelle für alle Segmente vermeidet Springen und Dubletten (Empfehlung V20 b). Als Rahmenknopf, weil es keine Hauptaktion der Ansicht ist (N6).
6. **Wartezähler am Tab „Verlauf“:** Dort stehen die wartenden Einheiten jetzt (Segment „Einheiten“) (G).
7. **/plan/uebungen bleibt Unterseite** mit der Regel „Tab der Herkunft“: Sie wird von /plan und aus dem Picker erreicht; ein eigener Tab wäre eine Dublette (G).
8. **CSV-Textlink nur in den Segmenten der Auswertung,** nicht unter „Einheiten“: Er stand dort bisher auch nicht; Exporte liegen unter Einstellungen → Daten (E2).
9. **`planSummary` in `schedule.js` bleibt** (unit-getestet, von keiner Seite mehr genutzt): Die Kurzfassung kann der Teaser einer späteren Plan-Zeile wieder brauchen; Entfernen wäre ein eigener Aufräumschritt (G).

## Alte Clients
- Nur Oberfläche: keine Migration, kein neues Feld, kein neuer `tl-*`-Schlüssel (`storageInfo.test.js` grün).
- Ältere installierte Web-Apps und die alte iPhone-App öffnen weiter `/einheiten` und `/auswertung`; ein neuer Stand leitet diese Pfade weiter. Lesezeichen und Mitteilungs-Links bleiben gültig.
- Laufende Einheiten und Outbox-Einträge sind unberührt (`kompatibel.spec.js` grün).

iOS: Reine Web-Änderung im gleichen Build (WKWebView über Capacitor), kein natives Gegenstück nötig. Lokale Mitteilungen öffnen `extra.url` (`/auswertung`) wie bisher, die Weiterleitung läuft im Client auch unter `capacitor://localhost`. Die Leiste behält Safe Area und Höhe; fünf Tabs wie bisher. Am Gerät zu prüfen (Nutzer, kein Blocker): Antippen des Wochenrückblicks in der App landet im Überblick.

## Prüfung
- Sichtprüfung über die Vite-Vorschau (Port 4176) bei 390 und 360 px, hell und dunkel: Start, /plan, /verlauf (Überblick und Einheiten), Einstellungen, /plan/uebungen. Bilder im Scratchpad (`shots-verschlanken-n/`). Leiste mit fünf Tabs ohne Umbruch (auch „Einstellungen“ bei 360 px), Segment-Reiter mit vier Feldern ohne Überlauf, „Nachtragen“ neben dem Titel ohne Umbruch, Plan ohne Zurück-Knopf mit hervorgehobenem Tab.
- `ui.spec.js`, `typografie.spec.js`, `ersterblick.spec.js` prüfen die neuen Seiten (Touch-Ziele, kein waagrechter Scroll, Umbrüche, Hauptaktionen).
- Review: Code-Review 2 Befunde, beide geprüft und umgesetzt, keiner abgelehnt; Design-Review ohne weitere Befunde in diesem Durchgang.
  1. **Doppelte Abrufe im Segment „Einheiten“** (mittel): /verlauf lud beim Öffnen immer `loadStatsData()` (sessions, alle set_logs, alle cardio_logs, activities), während `SessionList` dieselben Daten selbst holte; jeder Wechsel zurück nach „Einheiten“ lud die Liste erneut. Umgesetzt: Die Seite lädt die Auswertungsdaten erst, wenn ein Auswertungs-Segment aktiv ist bzw. wird (`ensureData`; auch das Nachladen nach geleerter Outbox nur, wenn sie schon geladen waren). `SessionList` bekommt von der Seite ein Objekt `cache` je Seitenaufruf und legt dort die Abrufe als Promises ab; ein Segmentwechsel baut die Liste aus diesem Stand neu auf. Nach Bearbeiten/Löschen ist es ein neuer Seitenaufruf, die Liste lädt dann frisch. Gewählt statt „Zeilen aus `buildEntries`“: Die Liste braucht Felder, die die Auswertung nicht hält, und lädt bei wenigen Einheiten gefiltert; der kleinere Eingriff ändert die Zeilen nicht (G).
  2. **Tab „Verlauf“ blieb im alten Segment** (niedrig): `tab` wurde nur in `onMount` aus der Adresse gelesen; ein Tipp auf den Tab innerhalb von /verlauf änderte nur die Adresse. Umgesetzt: `afterNavigate` liest `tab` (ohne Parameter „Überblick“) und `u` bei jeder Navigation, inkl. der Weiterleitungen `gewicht`/`export`; ein einmaliger Hinweis fällt mit dem Segment „Einheiten“ weg.
  - Test: `einstiege.spec.js` „Verlauf: Segment „Einheiten“ ohne doppelte Abrufe, Tab „Verlauf“ springt zum Überblick“ zählt die Abrufe von sessions und set_logs (Einheiten: 1 Abruf der Liste; Schulter lädt erst dann; zurück zu Einheiten ohne neuen Abruf) und prüft den Tab. Ohne die Änderung scheitert er (2 statt 1 Abruf).

## Tests
- Unit (`npm run test:unit`): 1110 von 1110 grün.
  - `nav.test.js` neu gefasst (5 Tests: Tabs, `showsTabs` inkl. alter Pfade, `activeTab`, `verlaufHref`, `legacyTarget` inkl. Link des Wochenrückblicks).
  - `motion.test.js`: Start ↔ Plan und Verlauf ↔ alte Pfade als Tab ↔ Tab (kein Seitenübergang), Unterseite mit Leiste vorwärts.
  - `activity.test.js`, `bausteine.test.js`, `einfach.test.js`: Pfade `routes/verlauf` und `lib/SessionList.svelte`.
- Build grün.
- E2E (Playwright, Port 4176), voller Lauf: 524 von 527 grün (22,3 min).
  - `push.spec.js` „Aktivieren, Test senden, Ausschalten“ erwartet fest den Ursprung `http://127.0.0.1:4173` (Port der CI); scheitert lokal nur deshalb, unverändert.
  - `auswertung.spec.js` „Verlauf, Wochenübersicht …“ und `erfolge.spec.js` „offline: … Zähler am Tab „Verlauf““ waren im vollen Lauf noch auf dem alten Stand (Reihenfolge der Segmente bzw. Name des Tabs); nach der Anpassung beide Specs ganz nachgeholt: 15 von 15 grün.
  - Neu: `einstiege.spec.js` „Tab-Leiste mit Plan: Start · Plan · Verlauf · Körper · Einstellungen, ohne Dubletten-Zeilen, alte Pfade leiten weiter“ (Tabs, keine Zeile „Routinen & Wochenplan“, /plan als Tab ohne Zurück, /plan/uebungen mit „Plan“, `/einheiten/?gespeichert` → Segment „Einheiten“ mit Hinweis, „Nachtragen“, Hinweis fällt beim Segmentwechsel, `/auswertung` → Überblick, `/auswertung?tab=uebung&u=bp` bleibt).
  - Angepasst auf neue Pfade bzw. Tabs: `aktivitaet`, `auswertung`, `disclosure`, `edit`, `erfolge`, `ersterblick` (Seiten `/verlauf?tab=einheiten`, `/verlauf`), `goal`, `heute`, `hr`, `hrimport`, `jahr`, `kalorien`, `kennzahlen`, `medien`, `meilensteine`, `motion` (Seitenübergang über /plan/uebungen), `nachtragen`, `plancheck`, `push` (Wochenplan über den Tab), `routine` (Tab „Plan“ hervorgehoben), `serie`, `typografie` (Seiten /plan, /verlauf, Segment „Einheiten“), `ui`, `update`, `willkommen`, `wochenplan`. `koerper.spec.js` prüft weiter die Weiterleitung `/auswertung?tab=gewicht`.

- Nach der Prüfung (finale Zahlen): Unit 1110 von 1110 grün, Build grün. E2E der betroffenen Bereiche (aktivitaet, auswertung, disclosure, edit, einstiege, erfolge, ersterblick, goal, heute, hrimport, jahr, kalorien, kennzahlen, meilensteine, motion, nachtragen, push, serie, typografie, ui, update): 228 von 229 grün; einzig `push.spec.js` „Aktivieren, Test senden, Ausschalten“ wegen des fest erwarteten Ursprungs `127.0.0.1:4173` (lokal Port 4176). Den vollen Lauf macht die CI.

## Offen
Keine.
