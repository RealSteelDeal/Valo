# Planungsdokumente

Diese Dokumente sind Planungsstände vor der Umsetzung. Maßgeblich sind der Code und `CLAUDE.md`; Abweichungen stehen im jeweiligen Pull Request. Es sind anonymisierte Fassungen ohne Personenbezug.

| Dokument | Inhalt |
|---|---|
| [trainer-bericht.md](trainer-bericht.md) | Recherche mit Quellenliste, wie ein Personal Trainer einen Plan aufbaut (Häufigkeit, Umfang, Steigerung, Split, Einschränkungen, Dranbleiben), Analyse des Standardplans und ein Entwurf, wie die App das abbilden kann. |
| [spec-paket1-plan-umbau.md](spec-paket1-plan-umbau.md) | Umsetzungsspezifikation für freie Routinen (Format 2), Wochenplan, Blöcke, Übungs-Picker und eigene Übungen, samt Migrationen und Verhalten alter Clients. |
| [spec-paket2-im-studio.md](spec-paket2-im-studio.md) | Umsetzungsspezifikation für die Einheit im Studio: Ton, Rückstufung, Bestwert live, RIR je Satz, Aufwärm- und Drop-Sätze, Zeitbudget, Nachtragen und Scheibenrechner. |
| [spec-trainer.md](spec-trainer.md) | Umsetzungsspezifikation des Trainer-Pakets: Sätze je Muskelgruppe, Trainingsprofil, Katalog-Erweiterung, Plan-Check, Tipps, Planvorschlag und prozentuale Steigerung, aufbauend auf dem Trainer-Bericht. |
| [konzepte/](konzepte/README.md) | Konzepte vom 4. 12. 2026 (Einfach & Onboarding, Plan aktualisieren, Ziele, BMI, neue Quellen, Freunde mit Verschlüsselung, Pakete 3, 4, 5+6, PR C #17, Design) mit den Entscheidungen nach Empfehlung; Musterbuch unter [`design/`](../design/README.md). |
| [protokoll/](protokoll/) | Ein Eintrag je umgesetztem PR bzw. Entscheidungstag: Inhalt, Entscheidungen, Prüfung, Tests. |
| [kurzbefehl-puls.md](kurzbefehl-puls.md) | Anleitung (kein Planungsstand): Kurzbefehl „Trainingslog Puls“, der Puls aus Apple Health an die Web-App schickt, mit gekennzeichneten ungetesteten Schritten, Selbsttest, Formaten und Grenzen des Servers. |

In den Dokumenten stehen noch die Arbeitsnamen: `spec.md` = `spec-paket1-plan-umbau.md`, `spec2.md` = `spec-paket2-im-studio.md`, `spec3.md` = `spec-trainer.md`; `trainer-bericht.md` heißt gleich.

## Kennzeichnung

- **[n]** verweist auf Quelle n in der Quellenliste des Trainer-Berichts (Abschnitt 9). Dort steht je Quelle der Prüfstatus und welche Aussagen sie trägt.
- **(G)** = Gestaltungsentscheidung, **(F)** = Faustregel: Setzungen ohne Beleg. Im Code-Kommentar sind sie genauso markiert. Im Trainer-Bericht heißen sie ausgeschrieben „(Gestaltungsentscheidung)“ bzw. „(Faustregel)“, dazu „(unbelegt)“ für Aussagen, die nicht am Original geprüft werden konnten.

## Hinweis

Die Inhalte zu Training und Gesundheit sind allgemeine Informationen und keine medizinische Beratung. Bei Beschwerden, Verletzungen oder Einschränkungen entscheidet das Behandlungsteam, was erlaubt ist.
