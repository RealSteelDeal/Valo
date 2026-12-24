# Dokumentation

Stand 24. 12. 2026. Drei Arten von Dokumenten: **Regelwerke** gelten laufend und werden mit jedem PR gepflegt, **Planungsstände** (Specs, Konzepte) halten fest, was vor der Umsetzung entschieden wurde, und bleiben unverändert (der Code zitiert ihre Nummern), **Protokolle** halten je PR fest, was gebaut und geprüft wurde, und werden nie nachträglich geändert. Maßgeblich ist immer der Code; Abweichungen stehen im jeweiligen Pull Request. Alle Fassungen sind anonymisiert, ohne Personenbezug.

## Gilt laufend

| Dokument | Inhalt |
|---|---|
| [HANDOFF.md](HANDOFF.md) | Einstieg für eine neue Sitzung: Lesereihenfolge, wo der Stand steht, Arbeitsweise, bekannte Fallen. |
| [referenz/](referenz/) | Langfassung zu `CLAUDE.md`: Stack, Struktur je Datei (Backend, `web/src/lib`, Seiten, Tests), Datenmodell, Fachliches. |
| [pruefkatalog.md](pruefkatalog.md) | Fester Kriterienkatalog für Prüf- und Optimierungsaufträge. |
| [geraetetest.md](geraetetest.md) | Checkliste für den Test an iPhone und iPad: alles, was nur am echten Gerät prüfbar ist, in einem Durchgang, mit Herkunft je Punkt. |
| [sicherung.md](sicherung.md) | Sicherungen: Prüfung am Server, Kopie außerhalb des VPS, Wiederherstellung. |
| [kurzbefehl-puls.md](kurzbefehl-puls.md) | Anleitung: Kurzbefehl „Valo Puls“, der Puls aus Apple Health an die Web-App schickt, mit gekennzeichneten ungetesteten Schritten, Selbsttest, Formaten und Grenzen des Servers. |
| [konzepte/](konzepte/README.md) | Darin gelten laufend: Designsystem (`design.md`), Bewegung (`animationen.md`), Ton (`wording.md`), Mitteilungen (`benachrichtigungen.md`), Fotos (`fotos.md`), Übungsbilder (`medien.md`). Die übrigen Konzepte sind Planungsstände. |

## Planungsstände

| Dokument | Inhalt |
|---|---|
| [trainer-bericht.md](trainer-bericht.md) | Recherche mit Quellenliste, wie ein Personal Trainer einen Plan aufbaut (Häufigkeit, Umfang, Steigerung, Split, Einschränkungen, Dranbleiben), Analyse des Standardplans und ein Entwurf, wie die App das abbilden kann. Die Quellenliste (Abschnitt 9) gilt weiter als Beleg. |
| [spec-paket1-plan-umbau.md](spec-paket1-plan-umbau.md) | Umsetzungsspezifikation für freie Routinen (Format 2), Wochenplan, Blöcke, Übungs-Picker und eigene Übungen, samt Migrationen und Verhalten alter Clients. |
| [spec-paket2-im-studio.md](spec-paket2-im-studio.md) | Umsetzungsspezifikation für die Einheit im Studio: Ton, Rückstufung, Bestwert live, RIR je Satz, Aufwärm- und Drop-Sätze, Zeitbudget, Nachtragen und Scheibenrechner. |
| [spec-trainer.md](spec-trainer.md) | Umsetzungsspezifikation des Trainer-Pakets: Sätze je Muskelgruppe, Trainingsprofil, Katalog-Erweiterung, Plan-Check, Tipps, Planvorschlag und prozentuale Steigerung, aufbauend auf dem Trainer-Bericht. |
| [konzepte/](konzepte/README.md) | Konzepte ab 4. 12. 2026 mit den Entscheidungen des Nutzers und dem Stand der Umsetzung je Konzept; Musterbuch (Planungsstand 4. 12. 2026) unter [`design/`](../design/README.md). |

## Protokolle

[protokoll/](protokoll/): ein Eintrag je umgesetztem PR bzw. Entscheidungstag (`<datum>-<thema>.md`): Inhalt, Entscheidungen, Prüfung, Tests, Zeile „iOS: …“. Was sich für den Nutzer geändert hat, fasst [`CHANGELOG.md`](../CHANGELOG.md) zusammen, Offenes steht in [`BACKLOG.md`](../BACKLOG.md).

In den Planungsständen stehen noch die Arbeitsnamen: `spec.md` = `spec-paket1-plan-umbau.md`, `spec2.md` = `spec-paket2-im-studio.md`, `spec3.md` = `spec-trainer.md`; `trainer-bericht.md` heißt gleich.

## Kennzeichnung

- **[n]** verweist auf Quelle n in der Quellenliste des Trainer-Berichts (Abschnitt 9). Dort steht je Quelle der Prüfstatus und welche Aussagen sie trägt.
- **(G)** = Gestaltungsentscheidung, **(F)** = Faustregel: Setzungen ohne Beleg. Im Code-Kommentar sind sie genauso markiert. Im Trainer-Bericht heißen sie ausgeschrieben „(Gestaltungsentscheidung)“ bzw. „(Faustregel)“, dazu „(unbelegt)“ für Aussagen, die nicht am Original geprüft werden konnten.

## Hinweis

Die Inhalte zu Training und Gesundheit sind allgemeine Informationen und keine medizinische Beratung. Bei Beschwerden, Verletzungen oder Einschränkungen entscheidet das Behandlungsteam, was erlaubt ist.
