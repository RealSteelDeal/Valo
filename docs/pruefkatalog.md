# Prüfkatalog

Fester Kriterienkatalog für jeden Prüf- und Optimierungsauftrag an Valo (Projektanweisung vom 14. 12. 2026). Jede Stelle des Inventars wird gegen jedes Kriterium geprüft; der Bericht nennt die Abdeckung („x von y Stellen“) und was nicht geprüft werden konnte. Neue Kriterien kommen hier dazu, nicht in einzelne Berichte.

## Ablauf

1. **Inventar** vor jedem Urteil: alle betroffenen Seiten, Sheets, Komponenten, Texte und Zustände listen. Bilder und Texte erzeugt `npm run inventar` (Playwright gegen den Mock, iPhone 12 hell/dunkel und 360 px, Ausgabe `web/build-stats/inventar/`; je Bildschirm `--erster-blick.png` (Ebene 1), ganze Seite hell und dunkel, `.txt` mit sichtbarem Text und allen `aria-label`).
2. **Prüfen:** jede Stelle gegen jedes Kriterium unten. Nie nach den ersten Funden aufhören; ein Kriterium ohne Fund wird als „ohne Fund“ vermerkt.
3. **Bericht:** Fund mit ID, Stelle (Datei bzw. Bildschirm), Kriterium, Beleg (Zitat oder Bild), Priorität, Vorschlag. Abdeckung je Bereich, Lücken („nicht prüfbar: WebKit, echtes Gerät …“).
4. **Folgenprüfung je Fix:** dasselbe Muster überall suchen (`grep` nach Text, Klasse, Komponente), Abhängiges mitziehen (Unit- und E2E-Tests, die Texte per Regex prüfen, `docs/referenz/*`, Wortliste in `CLAUDE.md`, Mitteilungstexte in Go und JS, iOS-Startbilder, Datenschutztexte). Ergebnis nennen, auch „keine weiteren Fundstellen“.
5. **Gegenprüfung:** ein zweiter Durchgang ohne Kenntnis des ersten (Subagent) sucht gezielt Übersehenes; seine Funde kommen in denselben Bericht.

## Prioritäten

- **P1** stört im Studio (Einhand, schlechter Empfang) oder führt in die Irre: falsche oder widersprüchliche Angabe, Hauptaktion unklar, Text unverständlich, Fehler ohne Ausweg.
- **P2** macht die App spürbar generisch, statisch oder umständlich: Floskel, Dublette, fehlende Rückmeldung, Überladung, uneinheitliche Bausteine.
- **P3** Feinschliff: Abstand, Wortwahl, Rhythmus.

## Kriterien

### A Verständnis und Führung (intuitiv)

- **A1 Zweck:** In drei Sekunden klar, wozu der Bildschirm da ist und was er gerade sagt.
- **A2 Hauptaktion:** Genau eine Hauptaktion je Ansicht (`--primary`, versal), sichtbar ohne Scrollen bzw. fest unten; ist nichts zu tun, höchstens eine.
- **A3 Nächster Schritt:** Nach jeder Aktion ist klar, was jetzt kommt; kein Sackgassen-Zustand.
- **A4 Dubletten:** Dieselbe Information nicht zweimal auf einem Bildschirm und nicht ohne Grund auf mehreren Tabs (z. B. derselbe Tipp auf Start und Verlauf).
- **A5 Dichte:** Höchstens 3 Karten und 4 Kennzahlen im ersten Blick; Formeln, Quellen, MET auf Ebene 2/3.
- **A6 Nach Bedarf:** Kein Status ohne Handlungsbedarf, Seltenes hinter Modus- oder Filterknopf.
- **A7 Rückweg:** Zurück, Abbrechen und Rückgängig dort, wo man sie erwartet; Tab-Zustand bleibt.
- **A8 Zahlen:** Keine Zahl ohne Soll oder Einheit; widersprechen sich zwei Zahlen (z. B. Soll 56 min und Richtwert 150 min), wird der Zusammenhang gesagt.
- **A9 Durchgängigkeit (seit 18. 12. 2026):** Ein neues Muster (Wort, Knopf, Anzeige) gilt an allen Einstiegen und Schrittarten (Sheets, Bearbeiten, Abschluss, Picker), nicht nur am Hauptweg; geprüft per Suche (`grep`) nach dem alten Muster.
- **A10 Rechenprobe (seit 23. 12. 2026):** Stehen auf einem Bildschirm eine Summe und ihre Teile, eine Grenze und ein Wert oder ein Zustand und ein Rest, gehen sie im Kopf auf (eine Rechnung, eine Rundung). Dieselbe Größe hat auf einem Bildschirm eine Zahl.

### B Texte (gegen KI-Slop)

- **B1 Konkret:** Sagt, was gilt und was zu tun ist, mit den Daten des Nutzers (Zahl, Übung, Tag) statt Allgemeinplätzen. Prüffrage: Könnte der Satz in jeder beliebigen Fitness-App stehen? Dann ist er zu generisch.
- **B2 Floskeln:** Keine Füllsätze und KI-Muster: „Hier kannst du …“, „Diese Seite zeigt …“, „einfach“, „optimal“, „individuell“, „eventuell“, „in der Regel“, „Hinweis:“ als Vorspann, Dreierlisten aus Gewohnheit, Gedankenstrich-Ketten, „nicht nur …, sondern auch …“, übertriebenes Lob, Erklärungen dessen, was man ohnehin sieht.
- **B3 Ton:** Du-Form, Tonlage je Stelle laut `docs/konzepte/wording.md` (seit 18. 12. 2026; vorher „locker und motivierend wie die Mitteilungen“): Trainer nur an den Stellen der Tonkarte, in der Einheit studio-knapp, sonst sachlich-freundlich; Sicherheit, Datenschutz, Gesundheit, Fehler und Löschen ruhig-sachlich. Lob nennt, was konkret gut war, mit Zahl.
- **B4 Kürze:** Ein Gedanke je Satz, Richtwert bis 15 Wörter auf Ebene 1, bis 25 auf Ebene 2; keine Schachtelsätze, keine Klammer-Einschübe auf Ebene 1.
- **B5 Satzbau der Oberfläche:** Keine Pfeilketten („Einstellungen → Daten“) und keine Mittelpunkt-Ketten mit mehr als drei Gliedern im Fließtext; Pfade als Link, nicht als Text.
- **B6 Wortliste:** Eine Sache, ein Wort (Wortliste in `CLAUDE.md`): „Kraft“ statt „Krafttag“, „Ausdauer“, „Verlauf“, „Plan“, „Mitteilungen“, „2 in Reserve“ … Routinennamen der Vorlagen sind Daten, aber neue Texte folgen der Liste.
- **B7 Formate:** Datum de-AT ohne führende Null, Uhrzeit immer zweistellig „09:05“ (Dauern wie „2:30“ bleiben), geschütztes Leerzeichen zwischen Zahl und Einheit und in „z. B.“, Zahlen mit Einheit. Geschätzte Dauern („ca. … min“) in 5-Minuten-Schritten über `approxMin` (Lukas 20. 12. 2026: „70 min“ statt „71 min“; Untergrenzen wie „Kürzer als ca. … geht nicht“ nie auf oder unter der Wunschzeit, sonst aufrunden; dieselbe Zahl in Fußzeile, Knopf, Übersicht, Abschluss und Zusammenfassung über `cutMin`, Prüfung 23. 12. 2026 E-004); gemessene und eingegebene bleiben genau. Steht bei einer Routine Ausdauer mit Minuten, dann auch Kraft; geplante Ausdauer steht genau und ist selbst ein 5er-Wert.
- **B8 Fehler und Hinweise:** Sagen, was passiert ist und was der Nutzer tun kann („noch einmal versuchen“, Knopf „Erneut versuchen“); nie technisch, nie Schuld beim Nutzer.
- **B9 Leere Zustände:** Ein Satz, warum leer, und eine Aktion; keine Kacheln mit 0 oder „–“.
- **B10 Knöpfe:** Verb plus Gegenstand („Gewicht eintragen“), kein „OK“, „Verstanden“ nur, wo es wirklich um Kenntnisnahme geht; Rückfragen mit Knöpfen aus Verb und Gegenstand („Einheit beenden“, nie „Ja, …“, M-14).
- **B11 Groß- und Kleinschreibung:** Versalien nur für Seitentitel und Hauptaktion; Überschriften, Abschnittstitel und Kicker einheitlich.
- **B12 Tonlage passt zur Stelle:** Trainersätze (T1) nur an den Stellen der Tonkarte in `wording.md`, höchstens einer je Bildschirm, nie neben einem Fehler oder einer Schulter-Warnung; schweigt bei Dämpfung (`celebrationAllowed`) und bei „Erfolge zeigen“ aus. Kein Ausrufezeichen und kein Emoji in der App (nur Mitteilungen), keine Druck-, Helden- oder Fitness-Englisch-Wörter.
- **B13 Zitat und Servertexte (seit 23. 12. 2026):** Nennt ein Text eine Frage, einen Knopf oder eine Seite in Anführungszeichen, steht dort genau dieser Wortlaut. Deutsche Texte aus `backend/**/*.go`, die die App wörtlich zeigt, gelten als App-Texte (B8, Wortliste). Netz-Sätze vor der Handlung nur „<Verb> geht nur mit Netz.“.
- **B14 Rückfragen und Netz-Texte (seit 24. 12. 2026):** Jede Rückfrage folgt einem Muster (Frage im Titel, ein Satz zur Folge, Knopf mit Verb und Gegenstand, Gegenknopf darunter; „Weiter bearbeiten“, wo Eingaben verloren gingen; Rückgängig nur versprechen, wo es das gibt). Netz-Texte haben zwei Formen: „<Verb> geht nur mit Netz.“ vor der Aktion, „Keine Verbindung – …“ nach einem Fehlschlag. `vereinheitlichen.test.js` prüft beides.

### C Lebendigkeit und Rückmeldung (gegen „statisch“)

- **C1 Antwort auf jede Berührung:** Druckzustand, ggf. Haptik, sichtbares Ergebnis binnen 100 ms.
- **C2 Übergänge:** Zustandswechsel (Aufklappen, Hinzufügen, Entfernen, Seitenwechsel, Zahlen, die sich ändern) zeigen, woher und wohin; kurz (unter 300 ms), unterbrechbar, mit `prefers-reduced-motion`. Keine Bewegung bei häufigen Tastenaktionen.
- **C3 Fortschritt:** Wo man in einer Folge steht (Einheit, Onboarding, Woche), ist sichtbar.
- **C4 Erfolgsmomente:** Erreichtes wird gefeiert, sparsam und konkret; nicht jedes Speichern.
- **C5 Laden:** Ladegerüst in Form des Inhalts statt Springen oder leerer Fläche.
- **C6 Kontext:** Der Bildschirm reagiert auf Tageszeit, Wochentag, Stand der Woche und Verlauf (z. B. „Heute ist Kraft dran“, „Letztes Mal 62,5 kg“), statt immer gleich auszusehen.
- **C7 Druckzustand an allem Tippbaren (seit 23. 12. 2026):** nicht nur an Knöpfen, auch an Akkordeon-Zeilen, Link-Zeilen, Reitern und Textlinks.

### D Gestaltung

- **D1 Hierarchie:** Ein Blickfang je Bildschirm; Abstufung über Größe, Gewicht, Farbe; nicht alles gleich laut.
- **D2 Typografie:** Skala `--fs-*`, Versalien-Titel nicht gestapelt (Seitentitel + Abschnittstitel + Kicker alle versal = laut), Zeilenlänge, keine verwaisten Einzelwörter in Titeln.
- **D3 Raster:** Abstände aus den Tokens, gleiche Abstände für Gleiches, Ausrichtung an einer Kante.
- **D4 Farbe:** Semantische Tokens; Akzentfarbe nur für Handlung und Fortschritt; hell und dunkel gleich gut lesbar.
- **D5 Schablonen-Optik:** Keine Karte in der Karte ohne Grund, nicht vor jedem Titel ein Icon im Quadrat, keine Dekoration ohne Bedeutung, keine austauschbaren Standardmuster.
- **D6 Bausteine:** Gleiches sieht gleich aus (Karten, Akkordeons, Listenzeilen, Knöpfe, Chips); Abweichungen sind begründet.
- **D7 Fotos von Menschen (seit 18. 12. 2026):** Wo genug Platz ist (Hauptaktion bleibt im ersten Blick ganz sichtbar, nicht in Einheit, Sheets, Formularen mit vielen Feldern, Einstellungen; Anmelden mit zwei Feldern ist erlaubt), zeigt die App ein Stockfoto von echten Menschen beim Training (Pausen-Karte: beim Ausruhen), passend zu Art und Geschlecht (Konzept `docs/konzepte/fotos.md`). Ein großer Bildschirm ohne Menschen, wo eins Platz hätte, zählt als Fund; ein Foto, das Bedienung verdrängt, ebenso.
- **D8 Ein Baustein je Leiste und Fuß (seit 23. 12. 2026):** Speicher- und Aktionsleisten sowie Sheet-Füße kommen aus einem Baustein; feste Leisten fluchten mit der Inhaltsspalte.
- **D9 Breites Fenster (seit 25. 12. 2026):** Ab 1024 px steht die Navigation links auf jeder Seite der App (außer Einheit, Onboarding, Einwilligung, Registrierung); der Inhalt beginnt überall an derselben linken Kante, zweispaltig bis 1064 px, einspaltig höchstens 760 px. Nichts wird nur gestreckt: Tabellen, Diagramme, Formulare und Fließtext (höchstens 68 Zeichen je Zeile) bleiben in der Spalte, Leisten und Sheets stehen über der Inhaltsspalte, Hover gibt es nur bei Zeiger mit Hover.

### E Bedienung am Handy

- **E1 Touch-Ziele** mindestens 44 px, Abstand zwischen Zielen.
- **E2 Daumen:** Häufige Aktionen in der unteren Hälfte erreichbar; nichts Wichtiges nur oben rechts.
- **E3 Breite 360 px:** Kein horizontales Scrollen, keine abgeschnittenen oder hässlich umbrochenen Wörter.
- **E4 Hell und dunkel** geprüft.
- **E5 Eingaben:** 16 px, passende Tastatur (`inputmode`), Felder und Knöpfe einer Zeile gleich hoch.
- **E6 Verdeckung:** TabBar, Safe Area, Tastatur und Hinweisleisten verdecken keinen Inhalt und keine Aktion.
- **E7 Umbruch bei 360 px (seit 24. 12. 2026):** Kein Trennpunkt am Zeilenende oder -anfang (Punktketten über `Dots`), kein Bereich „8–12“ über zwei Zeilen (`keepRange`), kein einzelnes Wort oder Wortrest allein in der letzten Zeile eines Titels oder Knopfs, Zahl und Einheit bzw. „Satz 2“ bleiben zusammen.

### F Zustände

- **F1 leer** · **F2 laden** · **F3 Fehler** · **F4 offline und wartende Uploads** · **F5 viel Inhalt** (lange Namen, viele Einträge) · **F6 erstes Mal gegenüber Routine** (Erklärungen, die beim zehnten Mal stören, verschwinden).

### G Barrierefreiheit

- **G1** `aria-label` beginnt mit dem sichtbaren Text. **G2** Fokus sichtbar und logisch, Sheets fangen ihn. **G3** Kontrast AA. **G4** Überschriften-Reihenfolge, Landmarken. **G5** Bewegung reduzierbar. **G6** Radiogruppen mit `use:radioGroup`.
- Seit 23. 12. 2026: **G7** Jeder Fehlertext hängt über `aria-describedby` an genau einem Feld und wird einmal angesagt. **G8** Zwei Zustände eines Bedienelements unterscheiden sich in Helligkeit oder Form (≥ 3 : 1), nicht nur im Farbton, in jedem Theme. **G9** Fokusring gegen jede Fläche gerechnet, auch Umkehr- und Farbflächen. **G10** Live-Regionen ändern sich bei einem Ereignis, nie im Sekundentakt. **G11** Fristen mit Handlung (Rückgängig) halten an, solange der Fokus darin steht.

### H Folgen und Regeln

- **H1** Tests, die Texte per Regex prüfen (`cardline`, `bausteine`, `motion`, `einfach`, E2E-Locators), mitziehen.
- **H2** `docs/referenz/struktur-web-routes.md` bzw. `struktur-web-lib.md`, Wortliste in `CLAUDE.md`, Konzepte.
- **H3** Mitteilungstexte an drei Stellen gleich (`backend/push/texts.go`, `web/src/lib/notifyText.js`, `backend/push/testdata/messages.json`).
- **H8 Mitteilungen, eine Quelle je Art (seit 25. 12. 2026):** Jede neue Art steht in der Tabelle in `docs/konzepte/benachrichtigungen.md` mit ihrer Quelle; kommt sie vom Server, plant `localNotify.js` sie nur ohne `remoteActive()`; kennt nur das Gerät ihre Daten, steht ihre Kennung in `deviceOnly` (`backend/push/apns.go`). Über Apple geht nie Klartext.
- **H4** iOS: Verhalten in WKWebView, Startbilder, Texte, die nur für die App gelten.
- **H5** „Nie verstecken“ und „Nichts streichen“ (Leitlinie drei Ebenen) eingehalten.
- **H6 Vertrauenstexte gegen Code (seit 23. 12. 2026):** Jede Aussage der Art „nur“, „nie“, „niemand“, „vollständig“ in `privacy.js`, auf Einwilligungs- und Registrierungsseiten und an Eingabefeldern ist am Code belegt (Route, Feld, Test). Siehe auch J4.
- **H7 Platzhalter in Mitteilungen (seit 23. 12. 2026):** Jeder Text mit Platzhalter wird mit den Grenzwerten durchgespielt (Einzahl und Mehrzahl, „heute“/„morgen“/Wochentag, langer Name, mit und ohne Anhang).

### I Bedienung (Nutzerwege, ab 14. 12. 2026)

Für Prüfungen der Bedienung: Nicht der Bildschirm ist die Stelle, sondern die Aufgabe. Je Aufgabe aus dem Wege-Inventar wird der kürzeste Weg durchgespielt (Playwright gegen den Mock, iPhone 12 und iPad), mit Tipp- und Bildschirmzahl, und jeder Schritt gegen I1–I12 geprüft.

- **I1 Weglänge:** Tipps und Bildschirme je Aufgabe gezählt. Richtwert im Studio: Satz erfassen 1 Tipp, Gewicht ändern höchstens 2, jede häufige Aufgabe höchstens 3 und ohne Sheet-Kette; seltene Aufgaben dürfen länger sein, aber nicht über Umwege.
- **I2 Erfassen im Moment:** Ein Wert wird dort eingetragen, wo er entsteht (Puls am Cardio-Teil, Gerätewerte am Gerät, Notiz an der Übung), nicht erst im Abschluss oder auf einer anderen Seite.
- **I3 Eindeutige Eingabe:** Jedes Feld sagt, was gemeint ist: Einheit, Bezug (je Hantel, je Seite oder gesamt; Zusatzgewicht oder Gesamt), Spanne; die Anzeige danach nutzt denselben Bezug.
- **I4 Signale aus dem Augenwinkel:** Was den Nutzer zum Handeln auffordert (Pausenende, Timer-Ende, Sollzeit, Fehler), ist auf Armlänge und ohne Hinsehen wahrnehmbar: Fläche, Farbe, Bewegung, Ton, Haptik, Mitteilung bei gesperrtem Bildschirm; mit `prefers-reduced-motion` gleich deutlich über Farbe und Text.
- **I5 Auffindbarkeit:** Eine Funktion ist dort, wo man sie sucht, mit sichtbarem Einstieg; kein Wissen um versteckte Gesten, Antippen von Text oder Umwege über andere Tabs nötig.
- **I6 Gleiche Bedienung:** Gleiche Aufgaben werden überall gleich bedient (Stepper, Sheets, Speichern sofort oder per Knopf, Löschen, Rückgängig); Abweichungen sind begründet.
- **I7 Fehlertoleranz:** Vertippen wird abgefangen (Bereich, Komma, Einheit), Zerstörendes fragt nach oder lässt sich zurücknehmen, ein falscher Tipp kostet höchstens einen Tipp zur Korrektur.
- **I8 Unterbrechung:** App-Wechsel, Sperre, Neuladen, Netzverlust, zweites Gerät mitten im Weg: Stand und Eingaben bleiben, der Wiedereinstieg zeigt, wo man war.
- **I9 Vorbelegung:** Sinnvolle Vorgaben (letztes Mal, Plan, Tageszeit), keine Doppeleingabe desselben Werts, nichts still eingetragen.
- **I10 Modus und Ort:** Immer klar, wo man ist und in welchem Modus (Einheit läuft, Lesen oder Bearbeiten, Entwurf ungespeichert); Rückweg führt dorthin, wo man herkam.
- **I11 Studio-Bedingungen:** Einhand, Daumen, verschwitzte Finger, Pausen von 1–3 min, wechselnder Empfang: Ziele groß und unten, keine Präzisionsgesten, kein Tippen auf Kleingedrucktes.
- **I12 Tablet:** Auf dem iPad (Hoch- und Querformat) nutzt das Layout die Breite sinnvoll, nichts ist gestreckt oder verloren, die Bedienung bleibt gleich.
- **I13 Kernaufgaben vollständig:** Das Inventar entsteht nicht nur aus dem, was die App hat, sondern auch aus einem Vergleich mit verbreiteten Trainings-Apps und aus dem Alltag (Wochen mit Ausfall, Urlaub, Krankheit, Gerät besetzt). Fehlt eine Aufgabe ganz oder geht sie nur auf Umwegen, ist das ein Mangel, mindestens P1, wenn sie wöchentlich vorkommt.
- **I14 Textmenge:** Je Bildschirm und Sheet werden die Wörter im ersten Blick gezählt und jeder Satz eingeordnet: nötig zum Handeln (bleibt), kürzbar, Erklärung (hinter ein Info-Symbol), Dublette (weg). Richtwert erster Blick bis 40 Wörter Fließtext ohne Daten; Ausnahmen begründet (Datenschutz, Rückfragen zum Löschen).
- **I15 Medien:** Bilder zeigen die Bewegung ohne eigenes Zutun (Bildfolge läuft selbst, bei reduzierter Bewegung Einzelbilder); jede Lücke zählt als Mangel, auch wenn sie dokumentiert ist.
- **I16 Priorität nach Alltag:** Die Priorität richtet sich nach Häufigkeit × Schaden im Alltag (täglich im Studio, wöchentlich, selten), nicht nach dem einzelnen Bildschirm. Der Bericht ordnet nach Wirkung, nicht nach Anzahl, und nennt ausdrücklich, was nicht geprüft wurde. Bei einer Prüfung der Bedienung gelten alle Abschnitte A–I, nicht nur I.
- **I17 Desktop je Reiter und Unterseite (seit 23. 12. 2026):** I12 gilt für jeden Reiter und jede Unterseite mit Tab-Leiste, nicht nur für die fünf Tab-Seiten.

### J Doku und Code (seit 23. 12. 2026)

Für jeden Abgleich und als Folgenprüfung jedes PR. Anlass und erste Anwendung: `docs/protokoll/2026-12-23-doku-abgleich.md` (64 Funde). Die Referenz wächst durch Anhängen; ohne diese Kriterien bleiben alte Absätze unmarkiert neben neuen stehen.

- **J1 Kennungen existieren** (Dateien und J2 seit 31. 12. 2026, Kennungen seit 1. 1. 2027 als `tests/unit/referenz.test.js`)**:** Jede Datei, Funktion, Konstante, Klasse, jedes Token und jeder Test, den `CLAUDE.md` oder `docs/referenz/` als heutigen Stand nennen, existiert im Code. Mechanisch prüfbar (Suche nach jedem Wort in Backticks).
- **J2 Jede Datei hat einen Eintrag:** Jede Datei in `web/src/lib`, jede Seite in `web/src/routes`, jede Migration, jedes Go-Paket und jede Test-Datei steht mit vollem Dateinamen in der passenden Referenzdatei (die erzeugten shadcn-Bausteine unter `components/ui/` als Ordner); jede Collection und jedes Feld im Datenmodell.
- **J3 Überholtes ist markiert:** Ändert ein PR ein Verhalten, einen Text oder einen Namen, wird der alte Satz in der Referenz ersetzt oder mit Datum als „bis …“ gekennzeichnet. Zwei Absätze derselben Datei widersprechen sich nicht ohne Datum.
- **J4 Zusagen gegen Schema, Export und Sicherung:** Jede Zusage in `privacy.js`, `consent.js` und `storageInfo.js` (was gespeichert wird, wie lange, wer es sieht) wird gegen Schema, `export.go`, Hooks, Sicherungen und Protokolle des Servers geprüft. Eine neue Collection oder ein neues Feld mit Nutzerbezug braucht eine Zeile in „Was gespeichert wird“. Ändert sich eine Zusage: neue Fassung.
- **J5 Jeder PR ist auffindbar:** Zeile im `CHANGELOG.md` mit PR-Nummer (nach dem Öffnen des PR eintragen, mit dem nächsten Push), Eintrag unter `docs/protokoll/` mit Zeile „iOS: …“, BACKLOG abgehakt bzw. ergänzt.
- **J6 Zahlen und Stände stimmen:** Zählungen (Übungen, Collections, Seiten, Stellen der Tonkarte, Budgets), Versionsangaben und „Stand …“-Daten in README, BACKLOG, Indexdateien und `CLAUDE.md` sind nachgezählt. Die Smoke-Test-Beschreibung in `CLAUDE.md` „Deployment“ folgt `image.yml`.

### K Code (seit 23. 12. 2026)

Aus dem Code-Review des Frontends (Projektdateien `code-review-2026-12-23/frontend/`, je Bericht Abschnitt 5). Für Code-Reviews und als Folgenprüfung bei Änderungen an Logik und Speicher.

- **K1 Ein Rechenweg je Größe:** Schritt, Bestwert, Volumen, Wochengrenze und Zählregel (`countsFor`) kommen überall aus derselben Funktion; gerundet angezeigt heißt gerundet verglichen. Umgekehrte Skalen (Gegengewicht, Tempo) und Randwerte (0, leer, Komma, sehr groß) haben eigene Tests.
- **K2 Zeit:** Reine Module bekommen `now` vom Aufrufer; Tage nur über `dayKey` in Ortszeit, nie `toISOString().slice(0, 10)`; Soll und Ist einer Regel im selben Zeitraster; Pflichtfälle Jahreswechsel (KW 53 → KW 1) und Zeitumstellung.
- **K3 Nichts geht verloren:** Ein nicht wiederholbarer Schreibzugriff merkt seine Absicht vor dem Senden; eine Warteschlange streicht nie still Daten; zwei Tabs laden nicht gleichzeitig hoch; nach dem Ablegen in der Warteschlange meldet nichts mehr „Nicht gespeichert“.
- **K4 Speicher am Gerät:** Ein gescheitertes `setItem` bleibt nur bei reinen Caches still; gelesenes JSON wird auf seine Form geprüft; „unbekannt“ ist nicht „leer“, wenn davon Löschen oder Abmelden abhängt; jeder Schlüssel mit ungesendeten Daten zählt beim Abmelden.
- **K5 Nach dem `await`:** Wer nach einem `await` Zustand setzt oder navigiert, prüft, ob die Seite noch offen und die Eingabe unverändert ist; Listener nur mit gehaltener Abmelde-Funktion; verzögertes Speichern wird beim Verlassen ausgeführt.
- **K6 Svelte und Bausteine:** kein DOM-Umbau in Svelte-verwalteten Knoten; `{#each}`-Schlüssel sind Kennungen; kein `JSON.parse` im `$derived`; jede Geste hat einen Abbruchpfad (`pointercancel`, Entfernen der Komponente); „Zurück“ schließt zuerst das Sheet.
- **K7 Datenmenge:** Kein ungefilterter Vollabruf von `sessions`/`set_logs`/`cardio_logs` außerhalb der zentralen Ladefunktion; Funktionen über alle Einheiten werden mit 500 Einheiten gemessen.
- **K8 Verschlüsselung und verdeckte Anfragen:** Fehlt eine Angabe, von der Verschlüsselung oder Einwilligung abhängt, gilt die strengere Regel; endgültige Aussagen („nicht mehr lesbar“) erst nach frischem Abruf; wo Anfragen eine Angabe nicht verraten dürfen, prüft ein Test Menge, Reihenfolge und Ladeattribute.
- **K9 Tests:** kein Test ohne Assertion; der Mock bildet Regeln, eindeutige Indizes und Hooks des Servers nach oder ein Test läuft gegen den echten Server; Testdaten folgen den Migrationen; Datenschutzregeln werden am Ergebnis geprüft, nicht an einer festen Dateiliste.
- **K10 Kein toter Code:** Ein Export ohne Aufrufer außerhalb der Tests, eine Komponente ohne Importeur und ein Kommentar, der ein Verhalten nennt, das es nicht gibt, sind Funde.
- **K11 Einwilligung am Server:** Jede Route und jeder Hook, der für ein Konto etwas anlegt oder ändert (Records-API, eigene Go-Routen), prüft `ConsentOK`; frei bleiben nur Anmelden, Löschen, Abbestellen, Absagen, Widerrufen und die Einwilligung selbst. Ein Test je Weg belegt die 403 `consent_required` und dass nichts gespeichert wurde.

### S Server und Betrieb (seit 24. 12. 2026)

Aus der Prüfung Server und Sicherheit (`docs/protokoll/2026-12-23-pruefung-server.md`). Für Prüfungen von `backend/`, CI und Ausrollen.

- **S1 Zugriff:** Jede Route und jede Collection gegen „anonym“, „fremdes Konto“, „eigenes Konto“, geprüft an einer frischen Datenbank mit allen Migrationen.
- **S2 Fremde Adressen:** Jede Adresse, die der Server selbst aufruft (Push, S3), kommt aus einer festen Liste oder vom Betreiber.
- **S3 Grenzen:** Jede Route hat Größen-, Mengen- und Ratenlimit; jede Collection, die wächst, hat ein Aufräumen.
- **S4 Fehlerpfade:** Kein `_ =` bei Speichern in Schleifen und Workern; ein Fehler lässt einen Job nie offen. Kein roher Fehlertext an den Client oder in exportierte Felder.
- **S5 Global Eindeutiges:** Felder mit eindeutigem Index, die ein Konto frei setzt, tragen die Konto-ID.
- **S6 Zusagen:** Jede Zusage in Datenschutztext, Export-Beschreibung und `struktur-backend.md` hat einen Test (siehe auch J4, H6).
- **S7 Ausrollen:** Veröffentlicht wird nur von `main` und nur das getestete Image; es gibt einen dokumentierten Rückweg.
- **S8 Anmeldung:** Jeder Weg, das Passwort zu ändern, entwertet alle Zugänge (Tokens, Passkeys, Import-Schlüssel) oder nennt, was bleibt.
- **S9 Container:** Der Server läuft im Container ohne root und mit Grenzen für Speicher und Prozesse; der Smoke-Test der CI startet ihn mit derselben Härtung wie `docker-compose.yml` (seit 25. 12. 2026).
- **S10 Abhängigkeiten:** Ein Update prüft die Peer-Angaben, das Alter jedes geänderten Lockfile-Eintrags (14 Tage) und bei Icon- und UI-Paketen, ob sich Gezeichnetes ändert (Vergleich der genutzten Icons alt gegen neu); was das Aussehen ändert, entscheidet Lukas (seit 25. 12. 2026). Nach einem Sprung des Build-Werkzeugs das gebaute CSS gegen den Quelltext zählen (Präfix-Paare, `min-width`/`max-width`, Ersatzwerte) und die Zielbrowser prüfen (iOS 15).

### Vorschläge der Prüfung vom 23. 12. 2026

Die Prüfung „Oberfläche und Texte“ hat 86 Kriterien vorgeschlagen (Projektdateien `pruefung-2026-12-23/bericht/daten.json`, Schlüssel `kriterien`). Übernommen sind oben die nummerierten (A10, B13, C7, D8, G7–G11, H6, H7, I17) und seit 31. 12. 2026 als Test alles, was sich von selbst prüfen lässt (Tabelle unten). Die übrigen brauchen ein Urteil und sind nicht verbindlich (Lukas, 31. 12. 2026).

## Automatische Prüfungen

Was sich als Regel fassen lässt, wird zum Test, damit es nicht wieder einschleicht (siehe `web/tests/unit/einfach.test.js` und Nachfolger). Stand der Abdeckung je Kriterium führt der jeweils jüngste Prüfbericht unter `docs/protokoll/`.

### Durch Tests erzwungen (U7, 14. 12. 2026)

`web/tests/unit/regeln.test.js` liest die sichtbaren Texte aller Komponenten und Module über den Svelte-Parser (ohne Kommentare, Stile, Klassen und Kennungen) und prüft statisch; Ausnahmen stehen je Regel mit Grund in der Datei, nach Inhalt statt Zeile.

| Kriterium | Regel im Test |
| --- | --- |
| B6 Wortliste (25. 12. 2026) | kein „Cardio“, „Editor“, „Zeitbudget“, „Muskelversagen“, „Login“, „Wochen-Soll“, „Keine Vorgabe“, „aktivieren“, „Pausen-Ende“, „Einverstanden/Zustimmen“, „Hilfe/Unterstützung“ am Gewicht, „Zug/Druck“ als Bewegung, „übertragen“ fürs Hochladen in sichtbaren Texten |
| D8 Leiste | `vereinheitlichen.test.js`: keine Seite baut eine eigene feste oder klebende Leiste am unteren Rand, alle nutzen `ActionBar` |
| B2 Floskeln, B8 Fehler | keine „Ups/Oops/Lorem“, kein „Super!“ allein, keine Werbesprache („nahtlos“, „mühelos“, „Entdecke“, „optimal“), kein „Hier kannst du/Diese Seite zeigt/Hier erscheinen“, kein „später erneut“, kein „Weiter geht’s.“ als Rückfall, kein „noch nicht getestet“, kein „nicht nur … sondern auch“, kein „in der Regel/eventuell/individuell“, „Hinweis:“ nicht als Vorspann, „hat nicht geklappt“ nur mit nächstem Schritt oder Grund |
| B3/B12 Tonlage | kein „!“ nach einem Wort und kein Emoji in App-Texten (Ausnahme `notifyText.js`), keine Wörter wie „Endspurt“, „nicht nachlassen“, „quälen“, „Gains“, „verpasst“; Satzvorräte außerhalb der Einheit in `trainerLines.test.js` (höchstens 12 Wörter, sprechbar) |
| B5 Satzbau | keine Pfeilketten zwischen Wörtern; „vorher → nachher“ zwischen Werten bleibt |
| B6 Wortliste | „Krafttag“, „Wochenziel“, „Rahmen ändern“, „Benachrichtigung“, „Trainingsplan“, „Zone 2“, „Weiteres Cardio“ u. Ä., „Aktivitäten außerhalb“, „Gerät frei“, „Upload“, „Bug“, „Setzung/Gestaltungsentscheidung“, „Training starten/beenden/fortsetzen“, „Datum und Uhrzeit“, „offline“ im Satz, „RIR“ außerhalb von Klammern |
| B7 Formate | geschütztes Leerzeichen zwischen Zahl bzw. Ausdruck und Einheit (kg, min, s, km, km/h, kcal, %, cm, h); Datum weiter in `einfach.test.js` |
| D2 Typografie | keine px in `font-size`, `font`-Kurzform und `text-[Npx]`, nie unter 12 px (Ausnahme Tab-Beschriftung) |
| G1 aria-label | Knöpfe, Links und `summary` mit festem Text: das `aria-label` beginnt damit, wo beide statisch feststehen |
| B7 Schätzung und Einheit (31. 12. 2026) | „ca.“ statt „≈“; „/min“, „/h“ und „/Woche“ mit geschütztem Leerzeichen; „Jänner“ |
| B8/B13 Texte des Servers (31. 12. 2026) | deutsche Sätze in `backend/**/*.go`, die die App zeigt: dieselben Regeln für Ton, Floskeln, Einheiten, Zeichen und Wortwahl |
| B7 Typografische Zeichen (31. 12. 2026) | Apostroph, Anführung und Auslassungszeichen typografisch statt von der Schreibmaschine; Namen und Studientitel ausgenommen |
| G7 Fehler am Feld (31. 12. 2026) | jede Kennung eines Fehlertexts hängt über `aria-describedby` an ihrem Feld |
| B13 Umbruch (31. 12. 2026) | `umbruch.spec.js`, 360 px: kein Trennpunkt am Zeilenrand, Zahl und Einheit bzw. Bereich in einer Zeile |
| I12/I17 Breite (31. 12. 2026) | `umbruch.spec.js`, 810 und 1280 px: feste Leiste fluchtet mit dem Inhalt, Fließtext höchstens 80 Zeichen je Zeile |

Weiter maschinell: Leerraum an Blockgrenzen (`whitespace.test.js`), Datum und frühere Wortliste (`einfach.test.js`), Bausteine und Titeltreppe (`bausteine.test.js`), Name „Valo“ (`brand.test.js`), Radiogruppen G6 (`radioGroup.test.js`), Touch-Ziele E1 und Querscrollen E3 (`ui.spec.js`), Ebene 1 A2/A5 (`ersterblick.spec.js`). Inhaltliche Kriterien (A1, A3, A9, B1, B3, B4, C, D1, D5, F) bleiben Prüfung von Hand.
