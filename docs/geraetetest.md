# Gerätetest: Checkliste für iPhone und iPad

Stand 28. 12. 2026 (Wege in den Einstellungen nach dem Umbau; die Punkte sind vom 24. und 25. 12.). Diese Liste fasst alles zusammen, was sich nur an einem echten Gerät prüfen lässt und bisher verstreut im Backlog, in den Protokollen und in den Konzepten stand. Die automatischen Tests laufen in Chromium und in Playwright-WebKit unter Linux; das ist nicht Safari am iPhone (keine Tastatur, keine Safe Areas am Gerät, kein Home-Bildschirm, keine Mitteilungen, kein Bluetooth).

Geprüft wird die **Web-App** (`https://training.schuetters.at`, in Safari und vom Home-Bildschirm). Was erst mit der iPhone-App (TestFlight) geht, steht gesammelt in Teil 9 (der erste TestFlight-Build läuft seit 27. 12. 2026).

## So gehst du vor

- Reihenfolge von oben nach unten. Teil 1 bis 4 und 6 bis 7 gehen zu Hause, Teil 5 am besten im Studio (oder zu Hause mit einer Probe-Einheit, die du am Ende über ✕ verwirfst), Teil 8 läuft über ein paar Tage nebenher.
- Je Punkt: Schritte ausführen, mit „Erwartet“ vergleichen, abhaken. Weicht etwas ab, reicht die Nummer (z. B. „5.7“), ein Satz und wenn möglich ein Bildschirmfoto, am einfachsten über „Fehler oder Idee melden“ in der App.
- Punkte mit **(optional)** brauchen etwas, das nicht immer da ist (Mac, Sonne, neues Konto). Auslassen ist in Ordnung, bitte nur dazusagen.
- Abgehakt wird im Backlog erst der ganze Block (Zuordnung in „Herkunft“ am Ende).

**Bereitlegen:** iPhone und iPad (beide am selben Konto angemeldet), iOS-Version beider Geräte notieren, Kopfhörer, Polar-Gurt mit Polar Flow (für Teil 7), wenn vorhanden ein Mac mit demselben iCloud-Konto (für 2.8).

## Teil 1: In Safari, vor dem Installieren

- [ ] **1.1 Anleitung „Zum Home-Bildschirm“:** In Safari anmelden, Einstellungen → Mitteilungen öffnen. **Erwartet:** „Erst installieren.“ mit drei Schritten. Stimmen Lage und Name von „Teilen“ und „Zum Home-Bildschirm“ mit deinem iOS überein? Wenn nicht: wo liegt das Teilen-Symbol wirklich, wie heißt der Menüpunkt?
- [ ] **1.2 Passkey in Safari:** Einstellungen → Konto und Sicherheit → „Passkey hinzufügen“ (Face ID bestätigen). Abmelden, auf der Anmeldeseite „Mit Passkey anmelden“. **Erwartet:** Der Passkey steht in der Liste, die Anmeldung klappt ohne Passwort.
- [ ] **1.3 Tick in Safari:** Eine Einheit starten und einen Satz abhaken (iOS 18 oder neuer). **Erwartet:** ein kurzer, spürbarer Tick. Die Einheit läuft für Teil 2 weiter oder du verwirfst sie über ✕.

## Teil 2: Installieren, Start und Anmelden

- [ ] **2.1 Neues App-Symbol:** Ein altes Symbol vom Home-Bildschirm löschen, dann in Safari „Teilen“ → „Zum Home-Bildschirm“. **Erwartet:** neues Symbol, Name „Valo“. (iOS zeigt Symbol und Startbilder erst nach erneutem Hinzufügen neu.)
- [ ] **2.2 Startbild und Animation:** App ganz schließen und vom Home-Bildschirm öffnen. **Erwartet:** Die Marke der Animation sitzt genau dort, wo sie im Startbild stand, ohne Sprung nach oben oder unten; die Statusleiste wechselt dabei nicht sichtbar die Farbe.
- [ ] **2.3 Ladezeile auf echtem Netz:** WLAN aus, über Mobilfunk kalt starten. **Erwartet:** Die Ladezeile unter der Marke steht lange genug, um sie zu lesen, und das Startbild steht nicht auffällig lang.
- [ ] **2.4 Statusleiste bei festem Modus:** Einstellungen → Darstellung: erst „Hell“ bei dunklem System, dann „Dunkel“ bei hellem System, jeweils App schließen und neu öffnen. **Erwartet:** Uhr und Symbole der Statusleiste bleiben lesbar und passen zur Fläche darunter.
- [ ] **2.5 Wechsel der Darstellung und Seitenwechsel:** Darstellung umschalten und durch die fünf Tabs tippen. **Erwartet:** Der Kreis beim Umschalten und die Statusleiste wechseln im Gleichschritt, Seitenwechsel und Tab-Anzeiger laufen ohne Ruckeln.
- [ ] **2.6 Schleier unter der Statusleiste (iOS/iPadOS 26):** Start, Verlauf (Reiter), Routine im Plan öffnen, Einheit öffnen. **Erwartet:** Kein Titel, kein Knopf und keine Reiterzeile liegt unter dem dunklen Schleier am oberen Rand; beim Scrollen bleiben die Kopfleisten lesbar. Am iPad wiederholen.
- [ ] **2.7 Passkey in der installierten App:** In der App vom Home-Bildschirm abmelden und „Mit Passkey anmelden“ (der Passkey aus 1.2). Danach unter Einstellungen → Konto und Sicherheit noch einmal „Passkey hinzufügen“. **Erwartet:** Die Anmeldung klappt; das zweite Hinzufügen meldet „Auf diesem Gerät gibt es schon einen Passkey für dein Konto.“ (der Schlüsselbund kennt ihn schon, auch am iPad mit derselben Apple-ID).
- [ ] **2.8 Passkey am Mac (optional):** Am Mac in Safari `training.schuetters.at` öffnen, „Mit Passkey anmelden“. **Erwartet:** Der Passkey aus dem iCloud-Schlüsselbund wird angeboten und meldet an.
- [ ] **2.9 Entfernter Passkey:** Einstellungen → Konto und Sicherheit → einen Passkey „Entfernen“, abmelden, mit genau diesem Passkey anmelden. **Erwartet:** „Diesen Passkey kennt Valo nicht oder nicht mehr. Melde dich mit dem Passwort an.“ Danach den Passkey in den iOS-Passwörtern löschen.

## Teil 3: Mitteilungen einrichten

- [ ] **3.1 Einschalten und Test:** In der installierten App Einstellungen → Mitteilungen → „Mitteilungen einschalten“ → „Test senden“, Handy sperren. **Erwartet:** iOS fragt erst nach dem Tipp auf „Mitteilungen einschalten“; „👋 Valo meldet sich“ erscheint auf dem Sperrbildschirm, das Emoji steht sauber vor dem Titel. („from Valo“ darunter setzt iOS selbst, das lässt sich nicht ändern.)
- [ ] **3.2 Für Teil 8 einschalten:** „Pausen- und Timer-Ende“, „Erinnerung an die Einheit“, „Ausgefallenes nachholen“, „Wochenrückblick“, „Woche planen“ und „Ans Wiegen erinnern“ einschalten. **Erwartet:** Unter den Schaltern steht „Gespeichert“; zurück in der Liste steht bei Mitteilungen „An“.

## Teil 4: Seiten ansehen und Felder bedienen

Alles einhändig, einmal hell und einmal dunkel hinsehen.

- [ ] **4.1 Start:** **Erwartet:** „Starten“ auf der Heute-Karte steht ganz über der Tab-Leiste (mit echter Status- und Home-Leiste). Ins Gewicht-Feld tippen: kein Zoom der Seite, das Feld bleibt über der Tastatur, der Knopf daneben sichtbar.
- [ ] **4.2 Stockfotos:** Heute-Karte in Studio hell und dunkel, danach in Puls und Klar ansehen; einmal mit schlechtem Netz (Mobilfunk, ein Balken) öffnen. **Erwartet:** Text auf dem Foto bleibt lesbar, das Foto springt beim Laden nicht, die Karte ist auch vor dem Foto benutzbar.
- [ ] **4.3 Seitentitel:** Unterseiten öffnen (Trainingsprofil, Verschlüsselung, Fotos, eine Routine). **Erwartet:** Der Titel steht einzeilig neben dem Zurück-Knopf.
- [ ] **4.4 Körper:** Gibt es heute schon einen Eintrag, erst „Ändern“ tippen. Dann den Datums-Chip antippen und ein Gewicht eintragen. **Erwartet:** Der Chip öffnet die Datumsauswahl von iOS; Datum, Gewicht und „Eintragen“ sind gleich hoch und bündig, auch mit offener Tastatur; die Blase am Info-Knopf ist lesbar.
- [ ] **4.5 Körperprofil, Trainingsprofil, Uhrzeiten:** Einstellungen → Körper und Puls: Zahlenfelder (Geburtsjahr, Körperfett, Größe) antippen. Einstellungen → Mitteilungen: Uhrzeit bei „Woche planen“ bzw. „Ans Wiegen erinnern“ ändern. Trainingsprofil: eine Antwort ändern; eine Einschränkung öffnen und in die Notiz tippen. **Erwartet:** Felder einer Zeile gleich hoch; Zahlenfelder öffnen die Zifferntastatur; das Zeitfeld öffnet die Auswahl von iOS und zeigt die Zeit zweistellig; die Speicherleiste bzw. der Fuß im Sheet bleibt über der Tastatur erreichbar (oder man kann zu ihm scrollen), kein Feld wird verdeckt.
- [ ] **4.6 Einstellungen:** Jede Zeile öffnen und mit „Zurück“ bzw. der Wischgeste vom Rand zurück; einen Hinweis antippen, der in die Einstellungen führt. **Erwartet:** Jede Zeile öffnet ihre Seite ohne Hänger, Zurück führt zur Liste, rechts steht der neue Stand, der Hinweis öffnet die richtige Seite.
- [ ] **4.7 Plan, Ziehen am Griff:** In „Diese Woche“ einen offenen Termin am Griff auf einen anderen Tag ziehen; unter „Nicht im Wochenplan“ am Griff sortieren (nur mit mindestens zwei Routinen ohne Termin); eine Routine öffnen, „Sortieren“ tippen und eine Übung bis an den unteren Rand ziehen, dann „Fertig“. **Erwartet:** Griff und „Sortieren“ beim ersten Versuch getroffen; das Ziehen beginnt sofort (ohne langes Halten, kein Kontextmenü), die Liste scrollt am Rand flüssig mit, nichts bleibt unter der Tab-Leiste hängen.
- [ ] **4.8 Pause einlegen:** Im Plan „Pause einlegen“, einen Vorschlag wählen, einen Grund antippen, speichern und die Pause wieder entfernen. **Erwartet:** Im Sheet stehen die Auswahl, die Chips für den Grund und die Hauptaktion ganz über der Home-Leiste; der Rückgängig-Hinweis erscheint über der Tab-Leiste und verdeckt keine Aktion.
- [ ] **4.9 Verlauf:** Die fünf Reiter Überblick · Übungen · Ausdauer · Schulter · Einheiten durchgehen. Im Überblick die Karte „Deine Zahlen“ ansehen und, falls vorhanden, die Zeile „Meilensteine“ öffnen (gibt es ab dem ersten Meilenstein und nur mit „Erfolge zeigen“). In „Einheiten“ den Kalender ansehen. **Erwartet:** Die Reiter stehen in einer Zeile, kein Wort abgeschnitten; das Sheet reicht bis unten mit Abstand zur Home-Leiste und lässt sich nach unten wegziehen; die Zahlen der Karte zählen ruhig hoch; getönte Kalendertage sind erkennbar.
- [ ] **4.9a „Dein Jahr“ (nur bis 31. 1., ab 10 Einheiten im Jahr, mit „Erfolge zeigen“):** Im Verlauf die Zeile „Dein Jahr 2026“ öffnen. **Erwartet:** Das Sheet steht in voller Höhe mit Abstand zur Home-Leiste, lässt sich antippen und nach unten wegziehen, die Zahlen bewegen sich flüssig.
- [ ] **4.10 Fehler oder Idee melden:** Sprechblase auf einer Seite mit langem Titel und in der Einheit ansehen, eine Meldung mit Bild aus der Mediathek schicken (Text „Test Gerätecheck“). **Erwartet:** Die Sprechblase überdeckt weder Titel noch Knopf; das Bild wird angehängt („Bild angehängt“), die Meldung geht raus.
- [ ] **4.11 Bewegung reduzieren:** iOS-Einstellungen → Bedienungshilfen → Bewegung → „Bewegung reduzieren“ an, App neu öffnen, Start, Verlauf und eine Einheit ansehen, danach wieder aus. **Erwartet:** keine Flüge und Kreise, nur Endzustände bzw. kurzes Einblenden; Bildfolgen der Übungen stehen und haben „Abspielen“.
- [ ] **4.12 Lesbarkeit bei Sonne (optional):** Am Fenster oder draußen eine Einheit mit erfassten Sätzen, den Kalender im Verlauf und die Tab-Leiste über einem Foto (Start, nach unten scrollen) ansehen. **Erwartet:** getönte Sätze, Kalendertage, der Info-Knopf und die Beschriftung der Tabs auf dem Milchglas bleiben lesbar.
- [ ] **4.13 VoiceOver an der Stoppuhr (optional):** VoiceOver ein, in der Einheit bei einer Halteübung (z. B. Unterarmstütz) „Start“ tippen und den Knopf mit der laufenden Zeit ansteuern. **Erwartet:** Der Name beginnt mit der Zeit („0:12 · Stopp: …“) und wird nicht jede Sekunde von selbst neu vorgelesen.
- [ ] **4.14 Erste Schritte mit neuem Konto (optional, bei der ersten Einladung):** Auf „Über dich“ in die Felder tippen. **Erwartet:** Die feste Leiste unten verdeckt kein Feld, Zahlenfelder öffnen die Zifferntastatur.

## Teil 5: In der Einheit

Vorher in Einstellungen → Im Studio „Ton bei Pausen- und Timer-Ende“, „Vorwarnung 3 Sekunden vorher“ und „Ansage am Pausenende“ einschalten.

- [ ] **5.1 Tick installiert:** In der App vom Home-Bildschirm einen Satz abhaken. **Erwartet:** derselbe Tick wie in 1.3.
- [ ] **5.2 Satz erfassen:** Gewicht und Wiederholungen mit den Reglern bzw. Steppern einhändig stellen, Satz abhaken, einen Bestwert eintragen. **Erwartet:** Treffer ohne Fehltipp; Kreis und Häkchen zeichnen sich flüssig, der Bestwert glänzt kurz.
- [ ] **5.3 Steigerungs-Zeile und Wischen:** Bei einer Übung mit Vorschlag die getönte Zeile „Steigern …“ bzw. „Leichter …“ antippen; zwischen den Schritten wischen, auch mit dem Finger auf den Satzkacheln. **Erwartet:** Die Blase mit Begründung und „Übernehmen“ steht ganz im Bild; Wischen wechselt den Schritt, auf den Satzkacheln löst es keinen Wechsel und keinen Fehltipp aus.
- [ ] **5.4 Schrittleiste:** In einem langen Schritt scrollen und ein Zahlenfeld antippen. **Erwartet:** Die Leiste mit ‹, Liste und › bleibt fest am unteren Rand und springt nicht mit dem Inhalt. (Falls doch: melden, dann nehmen wir das Milchglas der Leiste heraus.)
- [ ] **5.4a Werte eintippen (iPhone, App vom Home-Bildschirm):** Beim Aufwärmen ein Gerät wählen, „Weitere Werte“ öffnen und alle sechs Felder ausfüllen, die unteren zuerst. **Erwartet:** Das angetippte Feld bleibt über der Tastatur sichtbar, die Seite springt nicht, der Wert bleibt stehen. Danach „Weniger Werte“: Die drei Felder gehen weg, der Knopf nennt die eingetragenen Werte. (Falls nicht: melden, ob die Tastatur aufgeht und was die Seite dabei macht.)
- [ ] **5.5 Bildschirm bleibt an:** In der Einheit zwei Minuten nichts tun; dann Handy sperren, entsperren, wieder zwei Minuten warten. **Erwartet:** Der Bildschirm bleibt beide Male an.
- [ ] **5.6 Pause im Hintergrund:** Nach einem Satz die App verlassen, vor Ende der Pause zurückkommen; ein zweites Mal erst nach dem Ende zurückkommen. **Erwartet:** Der Balken steht richtig und holt kein Leuchten nach; nach dem Ende steht „Los: …“ mit „seit 0:12“ (die Zeit passt zur echten Wartezeit).
- [ ] **5.7 Ansage:** Pause mit Kopfhörern ablaufen lassen; danach ohne Kopfhörer mit Stummschalter an. **Erwartet:** Mit Kopfhörern kommt die Ansage im Kopfhörer; bitte notieren, was der Stummschalter mit Ton, Vorwarnung und Ansage macht (das ist die offene Frage).
- [ ] **5.8 Pausen-Ende gesperrt:** Satz abhaken, Handy sperren. **Erwartet:** Am Ende der Pause kommt eine Mitteilung („⏱️ Pause vorbei“ oder eine der drei anderen Fassungen), hörbar.
- [ ] **5.9 Ausdauer-Timer gesperrt:** Einen Ausdauer-Teil mit 20 min starten, Handy sperren. Die Hinweise kommen nur, solange der Trainer spricht („Erfolge zeigen“ an, Verschlüsselung entsperrt, Schulterwert nicht gestiegen); sonst kommt nur das Ende. **Erwartet:** „⏳ 🔟 Minuten übrig“ zur Halbzeit und „⏳ 3️⃣ Minuten übrig“ zur richtigen Zeit, die Ziffern-Emojis stehen sauber; am Ende kommt „✅ …: geschafft!“ bzw. „… im Ziel“ **hörbar**, obwohl sie die Mitteilung „noch 3“ ersetzt.
- [ ] **5.10 Countdown sichtbar:** Den Timer zu Ende laufen lassen, während du hinsiehst. **Erwartet:** Der Ring färbt sich in Stufen um, am Ende Funken bzw. Konfetti ohne Ruckeln; die Ansage kommt kurz danach.
- [ ] **5.11 Gerätewerte in der Pause:** Am Ausdauer-Teil den Timer anhalten und Werte eintragen (Ø Puls, die zwei Hauptwerte, „Weitere Werte“ aufklappen). **Erwartet:** Felder gut zu treffen, Tastatur verdeckt das aktive Feld nicht, „Letztes Mal, …“ lässt sich übernehmen.
- [ ] **5.12 Abschluss-Regler:** Im Abschluss „Anstrengung“ (und, falls gefragt, „Schulter“) erst antippen, dann ziehen. **Erwartet:** Ein Tipp setzt den Wert an der Stelle des Fingers, Ziehen folgt dem Finger, je Stufe ein Tick; die Seite scrollt dabei nicht weg.
- [ ] **5.13 Speichern und Feier:** Einheit speichern. **Erwartet:** Die Zusammenfassung zeigt dasselbe Foto wie Schritt 1 und die Heute-Karte vor dem Start; die Feier läuft flüssig. Zurück auf Start: bei erfülltem Soll läuft die Wochen-Folge kurz (höchstens etwa 2 s). Die nächste Heute-Karte zeigt ein anderes Foto.
- [ ] **5.14 Rest kürzen:** Mitten in der Einheit die Liste öffnen → „Rest kürzen“ → 10 min → „Rest kürzen · ca. … min“, danach im Hinweis „Rückgängig“. **Erwartet:** Erst schließt die Liste, dann kommt das Sheet (nie beide übereinander); Erfasstes bleibt stehen, nach „Rückgängig“ ist alles wie vorher.

## Teil 6: Ohne Netz und Fotos

- [ ] **6.1 Start ohne Netz:** Flugmodus an (WLAN aus), App ganz schließen und öffnen. **Erwartet:** Die App startet, Start zeigt den Plan von heute, ein Hinweis nennt „Kein Netz“ über der Tab-Leiste und verdeckt nichts.
- [ ] **6.2 Einheit ohne Netz und Zahl am Symbol:** (Braucht die App vom Home-Bildschirm mit erlaubten Mitteilungen, also nach Teil 3.) Im Flugmodus eine kurze Einheit speichern, App verlassen. **Erwartet:** Am App-Symbol steht „1“ (wartende Aktivitäten und Fotos zählen mit), am Tab „Verlauf“ ebenfalls, Start zeigt die wartende Einheit. Flugmodus aus, App öffnen: die Einheit wird hochgeladen, beide Zahlen verschwinden, im Verlauf steht sie genau einmal.
- [ ] **6.3 Foto im Hochformat:** Körper → „Fortschrittsfotos“ → „Foto hinzufügen“ (mit vorhandenen Fotos die Kachel „Foto“) → mit der Kamera im Hochformat aufnehmen → im Sheet „Foto speichern“ die Ansicht „Vorne“ → „Speichern“. **Erwartet:** Die Kachel steht aufrecht und verliert nach kurzer Zeit den Ladering.
- [ ] **6.4 Querformat und Mediathek:** Dasselbe im Querformat und einmal mit einem älteren Foto aus der Fotomediathek (auch ein HEIC). **Erwartet:** beide richtig herum.
- [ ] **6.5 Foto ohne Netz:** Flugmodus an, Foto aufnehmen, Flugmodus aus, App öffnen. **Erwartet:** Die Kachel zeigt erst „wartet“, dann wird hochgeladen; es entsteht keine zweite Kachel.
- [ ] **6.6 Sichern ohne Metadaten:** Ein Foto antippen → „Sichern“ → in „Dateien“ sichern → dort die Informationen ansehen; danach „Alle Fotos sichern“. **Erwartet:** das Teilen-Blatt erscheint; in der Datei stehen kein Ort und kein Kameramodell.
- [ ] **6.7 Vergleich:** Zwei Fotos wählen, im Vergleich die Linie antippen und ziehen, dabei auch senkrecht scrollen. **Erwartet:** Ein Tipp setzt die Linie, waagrechtes Ziehen führt sie mit, senkrechtes Wischen scrollt die Seite; kein Kontextmenü, das Bild lässt sich nicht herausziehen.
- [ ] **6.8 Fotos mit Verschlüsselung (nur wenn eingeschaltet):** Nach 6.3 am iPad anmelden. **Erwartet:** Das Foto erscheint dort erst nach dem Entsperren.
- [ ] **6.9 Verschlüsselung in der Web-App (nur wenn eingeschaltet):** Die App vom Home-Bildschirm ganz schließen und neu öffnen; danach Einstellungen → Konto und Sicherheit → Verschlüsselung ansehen. Einmal sperren und mit der Passphrase entsperren. **Notieren:** Bleibt das Konto nach dem Kaltstart entsperrt? Steht dort „Dieser Browser merkt sich den Schlüssel nicht. …“? Wie lange dauert das Entsperren ungefähr (Ziel unter 1,5 s), und bietet iOS die Passphrase aus dem Schlüsselbund an?
- [ ] **6.10 Teilen aus der Web-App:** Nach einer gespeicherten Einheit die Teilkarte teilen, im Plan „Teilen“ antippen. **Erwartet:** Das Teilen-Blatt von iOS erscheint beim ersten Tipp, mit Bild bzw. Text.
- [ ] **6.11 Bilder ohne Netz:** Mit WLAN Start öffnen und eine halbe Minute warten, dann Flugmodus an. Eine beliebige Routine starten, eine Übung tauschen und unter Plan, Übungen blättern. **Erwartet:** Überall ist das Bild da, auch in der Anleitung (seit 1. 1. 2027 alle Übungen, vorher nur der Wochenplan).

## Teil 7: Puls aus Apple Health (Kurzbefehl)

Anleitung: Einstellungen → „Puls aus Apple Health“ bzw. [`kurzbefehl-puls.md`](kurzbefehl-puls.md). Diese Schritte hat noch niemand am Gerät ausgeführt; jede Abweichung der Namen bitte notieren.

- [ ] **7.1 Alten Kurzbefehl umbenennen:** Gibt es „Trainingslog Puls“ schon, in „Valo Puls“ umbenennen.
- [ ] **7.2 Schlüssel und Kurzbefehl:** „Import-Schlüssel erzeugen“, Kurzbefehl nach der Anleitung bauen. **Notieren:** Gibt es „Health-Messungen suchen“ mit Filter nach Startdatum über Variablen und nach Quelle? Liefert „Details von Health-Messung abrufen“ Startdatum und Wert? Welche Aktionen heißen anders? Das gilt besonders für die in der Anleitung als „ungetestet“ markierten Schritte 1, 2, 5, 7 und 9.
- [ ] **7.3 Selbsttest nach einer Einheit mit Gurt:** Nach einer Einheit mit Polar Flow den Kurzbefehl mit dem Selbsttest (Schritt 4 der Anleitung) laufen lassen. **Notieren:** Anzahl der Messungen je Stunde (etwa 3600 wäre ein Wert je Sekunde), wie lange nach dem Speichern Polar Flow die Werte an Health gibt, wie lange der Kurzbefehl für die ganze Einheit braucht, und eine Zeile des gesendeten Texts (Datum und Wert, so wie die Kurzbefehle-App sie schreibt; ein Bildschirmfoto reicht).
- [ ] **7.4 Aus der App starten:** In der Zusammenfassung oder im Bearbeiten „Puls aus Apple Health holen“, einmal in Safari und einmal in der installierten App. **Erwartet:** Der Kurzbefehl öffnet sich (öffnet die installierte App `shortcuts://`?), meldet „… Pulswerte gesendet“, die Einheit zeigt danach den Puls; in den Einstellungen steht bei Schritt 3 „Letzter Import: …“ (die Liste „Offene Puls-Importe“ zeigt nur Importe, die zu keiner Einheit passten).
- [ ] **7.5 Kurzbefehl teilen:** Den fertigen Kurzbefehl über iCloud teilen und den Link (`https://www.icloud.com/shortcuts/…`) schicken. Damit zeigt Schritt 2 in den Einstellungen „Kurzbefehl hinzufügen“, und der Kasten „Noch nicht am iPhone getestet“ kann aus der Anleitung.

## Teil 8: iPad und iPhone zusammen, Mitteilungen über Tage

- [ ] **8.1 Einheit mitnehmen:** Am iPad eine Einheit starten und einen Satz erfassen. Am iPhone die App öffnen. **Erwartet:** Start zeigt „Einheit fortsetzen“ mit der Zeile, dass der Stand zuletzt vom iPad kam.
- [ ] **8.2 Am iPhone weiter:** Dort fortsetzen, zwei Sätze erfassen, dann das iPad wieder in den Vordergrund holen. **Erwartet:** Die Sätze vom iPhone stehen am iPad, ohne Rückfrage.
- [ ] **8.3 Speichern an einem Gerät:** Das iPad auf der Einheit stehen lassen, am iPhone speichern, dann das iPad in den Vordergrund holen. **Erwartet:** Das iPad meldet „Einheit schon gespeichert“ mit „Zum Start“ (stand es auf Start, verschwindet die Einheit dort ohne Meldung); im Verlauf steht die Einheit einmal.
- [ ] **8.4 Pausengrund ohne Verschlüsselung (nur wenn die Verschlüsselung aus ist):** Am iPhone eine Pause mit Grund anlegen, am iPad dieselbe Pause ansehen. **Erwartet:** Am iPhone steht unter den Chips „Bleibt auf diesem Gerät, bis du die Verschlüsselung einrichtest.“; am iPad steht die Pause ohne Grund. Reicht dir der Hinweis so, oder hättest du ihn am iPad noch einmal erwartet?
- [ ] **8.5 Erinnerung an die Einheit:** An einem Trainingstag das Handy gesperrt lassen. **Erwartet:** Die Erinnerung kommt zur eingestellten Zeit mit dem Namen der Routine; der Tipp öffnet die App auf Start. Einmal bei ganz geschlossener App und einmal bei App im Hintergrund auf einer anderen Seite antippen und notieren, wo du landest.
- [ ] **8.6 Ausgefallenes nachholen:** Eine geplante Kraft-Einheit ausfallen lassen. **Erwartet:** Am nächsten Morgen kommt „🗓️ … nachholen?“ (oder eine der anderen Fassungen), der Tipp öffnet das Sheet zum Verschieben. Kommt am selben Tag auch die Trainingserinnerung, bleiben beide nebeneinander stehen.
- [ ] **8.7 Wiegen:** Am Tag der Wiege-Erinnerung nichts eintragen. **Erwartet:** „⚖️ Kurz auf die Waage?“ kommt und bleibt neben einer Trainingserinnerung stehen; der Tipp öffnet Körper mit dem Gewichtsfeld.
- [ ] **8.8 Woche planen und Wochenrückblick:** Den Sonntag abwarten. **Erwartet:** Der Rückblick („📊 …“) kommt, je nach Einstellung mit dem Satz zur Planung oder mit eigener Mitteilung „🗓️ …“; der Tipp auf den Rückblick ohne Planungssatz landet im Verlauf (Überblick), mit Planungssatz und bei der eigenen Mitteilung in „Deine neue Woche“.

## Teil 9: Erst mit der iPhone-App (ab dem ersten TestFlight-Build)

Braucht einen TestFlight-Build; der erste (303) ist seit 27. 12. 2026 installiert, die Liste ist damit eine eigene Runde.

- **Name und Symbol:** Auf dem Home-Bildschirm steht „Valo“ mit der Hantel samt Pulslinie; beim Öffnen zeigt das Startbild dasselbe Zeichen auf dunkler Fläche, danach läuft ohne Sprung und ohne Aufblitzen die Startanimation (Puls durch die Linie, VALO, Ladezeile) und blendet in die App über; Uhrzeit und Akku sind dabei hell und danach wieder lesbar, in heller und dunkler Darstellung; aus dem Hintergrund geholt kommt sie nicht noch einmal; in den iOS-Einstellungen (Mitteilungen, Bluetooth) und in Health heißt die App „Valo“.
- **Pulsgurt:** koppeln, Einheit starten, auf die Puls-Anzeige tippen; Gurt abnehmen → nach etwa 15 s „Verbunden, aber keine Werte“ mit „Neu verbinden“; Bluetooth aus und an; ob iOS die App nach einem Beenden durch das System für den Gurt neu startet (README „Pulsgurt am iPhone prüfen“); Zeitlimit von 3 s bei ausgeschaltetem Bluetooth (`samplesWithin`).
- **Verschlüsselung in der App:** gibt es `crypto.subtle` unter `capacitor://localhost`; sonst wie 6.9 (Dauer, Schlüssel nach Kaltstart, Schlüsselbund).
- **Teilen und Sichern:** Teilen-Blatt für CSV, Export, Wiederherstellungscode und Teilkarte; „Alle Fotos sichern“; Kamera-Erlaubnis beim ersten Foto (Text aus `NSCameraUsageDescription`, seit 25. 12. 2026 in der Info.plist), Ausrichtung, HEIC, Speicherdruck.
- **Lokale Mitteilungen:** Erlaubnis-Dialog erst nach „Einschalten“; App über Nacht im Hintergrund, morgens stehen die Erinnerungen der nächsten 14 Tage; kein Upload-Hinweis nach langsamem Hochladen; Neuplanen in einem Aufruf (gleiche ID ersetzt, höchstens 64); Neuplanen, wenn eine hochgeladene Aktivität nachträglich bearbeitet wird; Tipp auf den Wochenrückblick landet im Überblick; Countdown-Hinweise und Ansage nach dem Timer, auch bei gesperrtem Bildschirm; Ton nach einem Anruf.
- **Oberfläche in der App:** Teile 4 und 5 dieser Liste noch einmal (Tastatur, feste Leisten, Milchglas und Scrollen, Akku bei langen Listen, Funken und Konfetti, Ziehen am Griff), dazu Haptik bei Feier, Halte-Timer, Bildfolge und Ziehen; Darstellung „Automatisch“ folgt dem System gleich nach dem Umschalten; nach der Einwilligung landet man auf der richtigen Seite (`safeTarget`).
- **Server-Mitteilungen (seit 25. 12. 2026, braucht den APNs-Schlüssel am Server, `/api/push/key` meldet `"apns": true`):** Mitteilungen einschalten → Erlaubnis-Dialog; „Testmitteilung senden“ kommt mit vollem Titel und Text an (nicht „Valo meldet sich“; steht der Ersatztext da, hat die Erweiterung nicht entschlüsselt: Schlüsselbund bzw. App-Gruppe prüfen); dasselbe bei gesperrtem iPhone und direkt nach einem Neustart vor dem ersten Entsperren (dann ist der Ersatztext erwartbar); Antippen öffnet das Ziel; eine Erinnerung kommt genau einmal (nicht zusätzlich lokal); Einheit am iPad eintragen → am iPhone keine Erinnerung mehr für den Tag; Mitteilungen ausschalten bzw. abmelden → keine Server-Mitteilung mehr; im Flugmodus abmelden, dann wieder Netz → es kommt höchstens „Valo meldet sich“, nie ein lesbarer Text; Flugmodus beim Einschalten → Erinnerungen kommen lokal, nach dem nächsten Start mit Netz vom Server; Pause, Timer und Wiegen kommen weiter (lokal).
- **Laden unter der CSP:** Fotos, Puls und Health laden in der App (Sicherheitsregeln des Browsers gelten dort auch).
- **Apple Health:** Workout speichern, wenn nur Puls oder Energie abgelehnt ist; Ø Puls einer sonstigen Aktivität: Health verbunden, Körper → „Aktivität eintragen“, Zeit einer Aktivität mit Uhr oder Gurt einstellen, „Aus Health holen“ → Erklärung → „Weiter“ → iOS fragt nach der Herzfrequenz → Wert im Feld. Mit dem Durchschnitt in der Health- bzw. Fitness-App vergleichen und beide notieren. Danach für eine Zeit ohne Messung: Satz „zu wenige Pulswerte“, das Feld bleibt. In der Health-App unter Teilen → Apps → Valo die Herzfrequenz ausschalten: gleicher Satz.
- **Passkeys in der App** (braucht `TL_APPLE_TEAM_ID` am Server und „Associated Domains“ an der Bundle-ID, README): Einstellungen → Konto und Sicherheit → „Passkey hinzufügen“ zeigt das Face-ID-Blatt von iOS; abmelden, „Mit Passkey anmelden“; Abbrechen bleibt still; ein zweiter Passkey am selben Gerät wird abgewiesen (in der App erst ab iOS 17.4). Ohne Team-ID am Server steht „Passkeys sind für diese App noch nicht eingerichtet.“ Ob ein in Safari angelegter Passkey auch in der App gilt (gleicher Schlüsselbund, gleiche Domain), bitte mitprüfen.
- **Widget „Valo heute“:** Home-Bildschirm lang drücken → „+“ → Valo → klein und mittel hinzufügen; am Sperrbildschirm (lang drücken → Anpassen) rechteckig, rund und als Zeile über der Uhr. Vor dem ersten Öffnen der App „Valo öffnen“; danach Routine und Uhrzeit von heute bzw. der nächste Termin; nach einer gespeicherten Einheit „Heute erledigt“ mit dem nächsten Termin, auch ohne vorher Start zu öffnen; Kraft und Ausdauer gegen das Soll in jeder Größe außer der Zeile. Über Nacht liegen lassen: am nächsten Tag stimmt der Termin ohne Öffnen der App. Tipp öffnet die App. Nach dem Abmelden wieder „Valo öffnen“. Auf dem Home-Bildschirm ist es immer dunkel, die Akzentfarbe folgt dem Design der App; am Sperrbildschirm einfarbig und lesbar auf hellem und dunklem Hintergrund.
- **Live-Aktivität** (ab iOS 16.2): Einheit starten, Satz erfassen, Bildschirm sperren: Pause läuft als Countdown mit der nächsten Übung und ihrem Satz, danach „Pause vorbei, los:“ mit der Zeit seither; nach mehreren Pausen steht nur eine Aktivität da; wegwischen: kommt beim nächsten Satz nicht wieder; Timer eines Ausdauer-Teils; Uhr anhalten zeigt „Pausiert“; mit Dynamic Island kompakt und (lange drücken) erweitert ansehen; mit Gurt erscheint der Puls mit „Ausdauer-Puls“ bzw. „unter/über“ und ändert sich höchstens etwa alle 10 s; Schalter „Puls in der Live-Aktivität“ aus: kein Puls; Speichern und Verwerfen lassen sie verschwinden; App aus dem Umschalter wischen und neu öffnen, ohne laufende Einheit bleibt nichts stehen.
- **Studio-Erkennung:** Einstellungen → Im Studio → „Studio-Erkennung“ → Erklärung → „Weiter“ → „Beim Verwenden der App erlauben“. Im Studio „Ich bin im Studio: Ort merken“ und die angezeigte Genauigkeit notieren. App schließen, vor dem Studio und im Studio neu öffnen: an einem Tag mit Termin „Studio erkannt“ in der Heute-Karte, ohne Termin die Karte „Im Studio?“; zu Hause nichts. „Genauer Standort“ in iOS ausschalten: Statuszeile nennt es, „Ort merken“ fragt einmal nach dem genauen Standort. Während einer Einheit (ab 20 min) mehr als etwa 500 m entfernt öffnen: einmal „Nicht mehr im Studio?“. Dasselbe einmal in der Web-App am Home-Bildschirm (meldet Safari die Freigabe nicht als erteilt, steht dort „In diesem Browser nicht automatisch möglich“, kein Fehler).
- **Kalender beim Planen:** Im Kalender für nächste Woche einen Eintrag über eine geplante Trainingszeit legen, dazu einen ganztägigen an einem anderen Trainingstag. Plan → „Woche planen“ → „Kalender einbeziehen?“ → „Weiter“ → Vollzugriff erlauben. **Erwartet:** Beim Termin steht „Belegt bis …, Vorschlag …“, der ganztägige Eintrag zählt nicht. Termin antippen, „Nur diese Woche um …“, „Woche festlegen“: Die Erinnerung kommt zur neuen Uhrzeit. In den iOS-Einstellungen den Zugriff wegnehmen und zurück in die App: „Valo darf deinen Kalender nicht lesen.“ mit „Einstellungen öffnen“.
- **Hochladen zu TestFlight mit der Erweiterung:** ob die automatische Signatur die Bundle-ID `…ValoWidgets` und die App Group selbst anlegt (README „iPhone-App (TestFlight)“, Schritte 2 bis 4).

## Herkunft

Woher jeder Punkt kommt und welcher Backlog-Eintrag damit erledigt ist. Neue Gerätepunkte aus künftigen Paketen hier und im passenden Teil nachtragen.

| Punkte | Quelle |
| --- | --- |
| 1.1 | Backlog „Mitteilungen am iPhone prüfen (L-Z08)“ |
| 1.2, 2.7 bis 2.9 | Backlog „Gerätetests am iPhone“ (W2), Protokoll `2026-12-13-web-plattform.md` |
| 1.3, 5.1, 5.5, 5.7, 6.2 | Backlog „Gerätetests am iPhone“ (W1), Protokoll `2026-12-13-web-plattform.md` |
| 2.1 bis 2.3 | Backlog „Am Gerät ansehen“, Protokoll `2026-12-13-startanimation.md` |
| 2.4 | Protokoll `2026-12-04-redesign-r3.md` (Web-Teil; „Automatisch“ in der App in Teil 9) |
| 2.5 | Protokoll `2026-12-05-animationen-m1.md` |
| 2.6 | Protokoll `2026-12-19-abschluss.md` (Schleier am iPad) |
| 3.1 | Backlog „Am Gerät ansehen“ (Emojis), Protokolle `2026-12-11-benachrichtigungen.md`, `2026-12-06-einfach-e7.md` |
| 4.1, 4.3 | Protokolle `2026-12-05-verschlanken-s1.md`, `2026-12-06-einfach-e3.md` |
| 4.2, 5.13 (Foto) | Backlog „Stockfotos am iPhone ansehen“ |
| 4.4 | Protokolle `2026-12-05-verschlanken-s3.md`, `2026-12-06-einfach-e3.md`, Konzept `verschlanken.md` (V8) |
| 4.5, 4.6 | Protokolle `2026-12-05-einfach-e2.md`, `2026-12-06-einfach-e3.md` |
| 4.7 | Protokolle `2026-12-06-einfach-e9.md`, `2026-12-20-wochenplan-pause.md`, Backlog „Wochenplanung, iOS-Phase“ (Web-Teil) |
| 4.8 | Protokoll `2026-12-06-erfolge-ef1.md` |
| 4.9 | Backlog „Am Gerät ansehen“ (Segmente), Protokolle `2026-12-09-cardio-werte.md`, `2026-12-06-erfolge-ef2.md`, `2026-12-05-verschlanken-s2.md` |
| 4.9a | Protokoll `2026-12-06-erfolge-ef4.md` |
| 4.10 | Protokoll `2026-12-09-melden.md` |
| 4.11 | Protokoll `2026-12-06-animationen-m2.md`, Konzept `animationen.md` |
| 4.12 | Protokolle `2026-12-05-verschlanken-s2.md`, `-s3.md`, `2026-12-18-tiefe-bewegung.md` (Tab-Beschriftung auf Milchglas) |
| 4.13 | Protokoll `2026-12-14-u5-u7.md` |
| 4.14 | Protokoll `2026-12-06-einfach-e7.md` |
| 5.2, 5.6 | Protokoll `2026-12-06-animationen-m2.md` |
| 5.3 | Protokoll `2026-12-06-einfach-e8.md` |
| 5.4 | Backlog „Am Gerät ansehen“ (Schrittleiste) |
| 5.4a | Protokoll `2026-12-29-einheit-iphone12.md` |
| 5.8, 5.9, 8.6, 8.7 | Backlog „Mitteilungen am Gerät (Prüfung 19. 12. 2026)“, „Gerätetests am iPhone“ (Ausgefallenes nachholen) |
| 5.10 | Backlog „Countdown-Reste“, Protokoll `2026-12-18-countdown.md` |
| 5.11 | Protokoll `2026-12-09-cardio-werte.md` |
| 5.12 | Backlog „Abschluss: Reste“ (Regler), Protokoll `2026-12-19-abschluss.md` |
| 5.13 (Feier) | Protokolle `2026-12-06-erfolge-ef2.md`, `-ef3.md` |
| 6.1 | Backlog „Gerätetests am iPhone“ (Offline-Start), Protokoll `2026-12-06-erfolge-ef3.md` |
| 6.9 | Konzept `freunde-e2e.md` (5.3 bis 5.5, F-E0), Protokolle `2026-12-06-freunde-fe4.md`, `2026-12-05-koerper-p4-7.md`, Kommentar in `web/src/lib/vault.js` |
| 6.10 | Konzept `extras-p56.md` (Teilen in Safari) |
| 6.3 bis 6.8 | Backlog „Gerätetests am iPhone“ (Fotos), Konzept `koerper-p4.md` 8.1, Protokolle `2026-12-05-koerper-p4-6.md`, `-p4-7.md` |
| 7.1 bis 7.5 | Backlog „Kurzbefehl umbenennen“, „Gerätetests am iPhone“ (Puls-Import), „Fertigen Kurzbefehl teilen (L-Z05)“, `kurzbefehl-puls.md` Abschnitt 7, Kommentar in `backend/hrimport/parse.go` (Textformat) |
| 8.1 bis 8.3 | Backlog „Gerätetest iPad + iPhone“, Konzept `einheit-geraete.md` |
| 8.4 | Backlog „Pausengrund, später“ |
| 8.5, 8.8 | Protokolle `2026-12-06-verschlanken-n.md`, `2026-12-20-wochenplan-pause.md` (Web-Teil), Backlog SW-13 (Tipp bei offener App) |
| Teil 9 | Protokoll `2026-12-25-ios-name-icon.md` (Name und Symbol), Backlog „Gerätetests am iPhone“ (Pulsgurt), „Puls-Zeitlimit“, „Reste zu Paket I“, „Tiefe in der iPhone-App“, „Wochenplanung, iOS-Phase“, „Bedienung C2, Reste“, „Bedienung, offen nach dem 18. 12.“, „Passkeys in der iPhone-App“ bleibt eigenes Paket; Konzepte `freunde-e2e.md` (F-E0), `freunde.md` (F0), `koerper-p4.md` 8.1 B, `studio-ios-p17.md` 8.1; Protokolle `2026-12-04-pulsgurt-k3.md`, `2026-12-06-korrektur-a1.md`, `-a2.md`, `2026-12-06-freunde-f4.md`, `2026-12-13-pruefung.md` (CSP), `2026-12-04-redesign-r3.md` („Automatisch“), `2026-12-23-code-review-frontend.md`; Konzept `wording.md` (Ansage gesperrt) |
| 5.14, 6.11 | Paket 5, Protokoll `2026-12-25-kleine-reste.md` |
