# Konzepte (Stand 4. 12. 2026)

> Planungsstand vor der Umsetzung, maßgeblich sind Code und `CLAUDE.md`; Entscheidungen nach Empfehlung, vom Nutzer pauschal freigegeben (4. 12. 2026).

Anonymisierte Fassungen ohne Personen- und Gesundheitsdaten. Verweise auf Arbeitsdateien, die nicht im Repo liegen (Screenshots, abgerufene Quellen, Rechtsrahmen, Backlog-Plan, Prüfbericht Pulsgurt, Recherche R0), sind als „nicht im Repo“ markiert. `<live-url>`, `<live-host>` und `<bundle-id>` stehen für Server-Adresse und Bundle-ID aus `CLAUDE.md`. Die Kennzeichnung (**[n]** Quelle, **(G)** Gestaltungsentscheidung, **(F)** Faustregel) folgt [`docs/README.md`](../README.md); die Nummern 61–86 stehen in [`quellen-neu.md`](quellen-neu.md).

| Konzept | Inhalt |
|---|---|
| [einfach-onboarding.md](einfach-onboarding.md) | Paket „Einfach & Onboarding“: warum die App durch Gleichrangigkeit überfordert, Vereinfachung von Start, Einstellungen, Auswertung, Nachtragen und Trainingsprofil sowie ein Onboarding mit Plan-Vorschlag, in Schnitten E1–E9. |
| [einheit-fortschritt.md](einheit-fortschritt.md) | Einheit: segmentierter Fortschritt (x/y Sätze, nach Zeit gewichtet), Übergangs-Pausen „Geschafft … Gleich: …“, Pausen in Übersicht und Editor und eine realistische Zeitschätzung (Satzdauer, Wechsel, Aufwärmsätze) mit Wirkung auf Zeitbudget, Planvorschlag und Plan aktualisieren; vorgezogen vor E1/E2. |
| [plan-aktualisieren.md](plan-aktualisieren.md) | Paket #29 „Plan aktualisieren“: Abgleich der Routinen mit den absolvierten Einheiten (`sessions.plan_trace`) und wenige einzeln wählbare Änderungsvorschläge (Signale S1–S24) mit „Warum?“ und Rückgängig. |
| [ziele-steuerung.md](ziele-steuerung.md) | Wie die Ziele im Trainingsprofil den Planvorschlag steuern (Z1 Gewicht, Z2 Kraft, Z3 Gewichtung), mit Belegen und Gegenprüfung. |
| [bmi-uebungen.md](bmi-uebungen.md) | Ob Körpergewicht bzw. BMI die Übungsauswahl steuern soll: Evidenzlage, Kategorien „Am Boden“ und „Stoßbelastung“ (B4) und automatisches Umsortieren ab BMI ≥ 30 mit Leitplanken (B5). |
| [quellen-neu.md](quellen-neu.md) | Zusammengeführte Liste der neuen Quellen 61–86 mit Prüfstand, Lesart der Zitierfähigkeit und nicht aufzunehmenden Quellen. |
| [entscheidungen.md](entscheidungen.md) | Die Entscheidungen A1–A24 nach Empfehlung zu den offenen Fragen aus Einfach, Plan aktualisieren, Zielen und BMI. |
| [freunde.md](freunde.md) | Freunde-Paket: Konten nur auf Einladung, Einwilligungen nach Art. 9 DSGVO, Datenschutzseite, Export und Konto löschen, in Schnitten F0–F8 (F9 Mail optional später). |
| [freunde-e2e.md](freunde-e2e.md) | Ende-zu-Ende-Verschlüsselung der Gesundheitsangaben (Stufe 1: Trainingsprofil, Körperprofil und -daten, Übungsnotizen, Tipps) mit Passphrase und Wiederherstellungscode, Schnitte F-E0–F-E5 (Stufe 2 als F-E6 später). |
| [auswertung-p3.md](auswertung-p3.md) | Paket 3 Auswertung: Zeiträume, Kalender und Jahres-Heatmap, Trainingslast-Kurve, „Zuletzt belastet“ mit Körperkarte, Serie pausieren, Meilensteine und Wdh-Rekorde; ACWR und „Erholung“ verworfen. |
| [koerper-p4.md](koerper-p4.md) | Paket 4 Körper & Ausdauer: Aktivitäten außerhalb des Studios, eigene Messwerte, Zwischenziele und Fortschrittsfotos am Server (auf Wunsch verschlüsselt). |
| [extras-p56.md](extras-p56.md) | Paket 5+6 Extras: was gebaut (Teilkarte, „Energie und Eiweiß“, Schlaf-Satz im „Warum?“), was anderswo erledigt und was verworfen wird (Chat, Ernährungstagebuch, Schlaf-Logbuch). |
| [studio-ios-p17.md](studio-ios-p17.md) | PR C (#17): Studio-Erkennung nur im Vordergrund, Live-Aktivität auf dem Sperrbildschirm, Fehler im Pulsgurt-Plugin und Kleinkram (Drop-Satz-Schritt, echte Client-IP hinter Caddy). |
| [katalog.md](katalog.md) | Katalog 3: 94 neue Übungen (Lang- und Kurzhantel, Standards an Kabel und Maschine, Training zuhause mit und ohne Ausrüstung), Feld `exercises.gear`, Ausrüstungsfrage im Trainingsprofil, Gerätefilter im Picker und Ausrüstung im Planvorschlag. |
| [medien.md](medien.md) | Übungsmedien Teil 1 und 2 (alle 132 globalen Übungen, Tabelle je Übung für Katalog 3): Auswahlregel (Workout Guide zuerst, dann Everkinetic, Open Exercise Art; wger nur in Teil 1 geprüft), Lizenzlage CC BY-SA, Bildnachweise, Lücken mit Platzhalter, warum keine Videos, Darstellung inline in der Textfarbe und Cache beim ersten Ansehen. |
| [verschlanken.md](verschlanken.md) | Verschlanken (entschieden 5. 12. 2026, „wie empfohlen“): je Bildschirm wenige große Dinge – kleinere Grundstufe und Titeltreppe, eine Hauptaktion, Akkordeons mit Teaser, Info-Knopf statt „Warum?“, abgehobene Tipps, gleiche Feldhöhen, Kennzahlenzeile und Umbau von Einstellungen, Trainingsprofil, Start, Körper, Einheit, Auswertung, Plan, Picker und Tab-Leiste (V1–V20, Regeln N…), in Schnitten S1–S3, E2/E3/E8/E9 neu und N; ersetzt „Vereinfachung 2“. |
| [animationen.md](animationen.md) | Bewegung: Recherche (WCAG 2.2.2/2.3.3, reduzierte Bewegung, View Transitions), Prinzipien, 43 Gruppen A0–F6 mit Varianten, entschieden am 5. 12. 2026 (Abschnitt 14) und gebaut in Schnitten M1 (gemeinsame Bausteine), M2 (Einheit nach E8) und M3 (Start und Feiern nach E3 bzw. mit Erfolge). |
| [design.md](design.md) | Designkonzept: Logo, drei Themes (Studio, Puls, Klar) hell und dunkel, Farb-Engine mit Kontrastprüfung, eigene Farben, Schrift, Bausteine, Seiten und Redesign-Pakete R0–R8; Musterbuch unter [`design/musterbuch.html`](../../design/musterbuch.html). |

Entscheidungsprotokoll des Tages: [`docs/protokoll/2026-12-04-entscheidungen.md`](../protokoll/2026-12-04-entscheidungen.md).
