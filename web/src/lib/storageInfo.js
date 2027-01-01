// Was die App auf dem Gerät speichert (Freunde-Paket 3.7 Punkt 7, D21): Grundlage der Tabelle „Auf deinem Gerät“
// auf /datenschutz (TKG § 165 Abs. 3 Satz 1, Auslegung: nur unbedingt Erforderliches, daher kein Cookie-Banner).
// Test (storageInfo.test.js): Jeder `tl-*`-Schlüssel und jedes Präfix im Code steht hier, die Gerätedaten stimmen mit
// DEVICE_KEYS (account.js) überein, die festen Einträge sind vorhanden. Neuer Schlüssel = neuer Eintrag hier.

/** Kontodaten verschwinden beim Abmelden und wenn sich ein anderes Konto anmeldet (account.js), Gerätedaten bleiben. */
export const SCOPES = {
	konto: 'Kontodaten',
	geraet: 'Gerätedaten'
};
export const STORES = {
	local: 'Speicher des Browsers bzw. der App',
	session: 'Speicher dieses Tabs',
	cache: 'Cache des Service Workers',
	idb: 'Datenbank des Browsers bzw. der App (IndexedDB)',
	app: 'nur iPhone-App'
};

const ACCOUNT_GONE = 'beim Abmelden oder wenn sich ein anderes Konto anmeldet';
const DEVICE_STAYS = 'bleibt beim Abmelden; weg, wenn du die Website-Daten löschst bzw. die App entfernst';

/**
 * Je Eintrag: `key` (Schlüssel bzw. mit `prefix` der Anfang), `store`, `scope`, `purpose` (wofür), `until` (wann gelöscht).
 * `planned`: im Code schon vorhanden, aber noch von keiner Funktion angelegt; erscheint nicht auf /datenschutz, bis der
 * Schnitt, der ihn nutzt, das Feld entfernt (derzeit keiner; tl-vault legt seit F-E4 Einrichten bzw. Entsperren an).
 * Reihenfolge = Anzeige: erst Anmeldung, dann Kontodaten, dann Gerätedaten, dann Caches und App.
 */
export const STORAGE = [
	{ key: 'pocketbase_auth', store: 'local', scope: 'konto', purpose: 'Anmeldung: Zugangsschlüssel (Token) und dein Kontodatensatz mit E-Mail und den Angaben am Konto (Trainingsprofil, Körperprofil, Körperdaten, Wochenplan, Einstellungen), damit die App auch ohne Netz weiß, wer angemeldet ist.', until: 'beim Abmelden' },
	{ key: 'tl-owner', store: 'local', scope: 'geraet', purpose: 'Welchem Konto die gespeicherten Daten auf diesem Gerät gehören (nur die Konto-ID).', until: 'wird beim Anmelden eines anderen Kontos ersetzt' },

	{ key: 'tl-outbox', store: 'local', scope: 'konto', purpose: 'Warteschlange: gespeicherte Einheiten, die noch nicht am Server sind.', until: 'nach dem Hochladen; sonst ' + ACCOUNT_GONE },
	{ key: 'tl-outbox-done', store: 'local', scope: 'konto', purpose: 'Eben hochgeladene Einheiten (höchstens 10), damit Start und Verlauf nicht kurz zurückspringen.', until: 'nach 2 Tagen' },
	{ key: 'tl-activity-outbox', store: 'local', scope: 'konto', purpose: 'Warteschlange: sonstige Aktivitäten, die noch nicht am Server sind.', until: 'nach dem Hochladen; sonst ' + ACCOUNT_GONE },
	{ key: 'tl-activity-done', store: 'local', scope: 'konto', purpose: 'Eben hochgeladene Aktivitäten (ohne Notiz, höchstens 10).', until: 'nach 2 Tagen' },
	{ key: 'tl-live', store: 'local', scope: 'konto', purpose: 'Die laufende Einheit (Plan, erfasste Sätze, Zeiten), damit sie ein Neuladen übersteht.', until: 'beim Speichern oder Verwerfen der Einheit' },
	{ key: 'tl-live-sync', store: 'local', scope: 'konto', purpose: 'Abgleich der laufenden Einheit mit deinen anderen Geräten (zuletzt gemeinsamer Stand, ob hier etwas noch nicht am Server ist, auf welchem Gerät zuletzt eingetragen wurde und wo die letzte Einheit endete).', until: 'beim Speichern oder Verwerfen der Einheit (Kennung bis zum nächsten Abgleich); sonst ' + ACCOUNT_GONE },
	{ key: 'tl-last-summary', store: 'local', scope: 'konto', purpose: 'Zusammenfassung der zuletzt gespeicherten Einheit.', until: ACCOUNT_GONE },
	{ key: 'tl-edit-draft:', prefix: true, store: 'local', scope: 'konto', purpose: 'Entwurf beim Bearbeiten oder Nachtragen einer Einheit, je Einheit, damit ein Neuladen nichts verliert.', until: 'beim Speichern oder Verwerfen, sonst nach 7 Tagen' },
	{ key: 'tl-loadref-checked', store: 'local', scope: 'konto', purpose: 'Übungen, deren alte Einträge du unter „Alte Einträge prüfen“ schon angesehen hast (nur Übung und Tag, keine Gewichte), damit der Hinweis in den Einstellungen verschwindet.', until: ACCOUNT_GONE },
	{ key: 'tl-delete-wait', store: 'local', scope: 'konto', purpose: 'Gelöschte Einheiten, Aktivitäten und Fortschrittsfotos (nur ihre Kennung), die noch 5 Sekunden zurückgeholt werden können, und ob das Löschen am Server noch aussteht.', until: 'sobald am Server gelöscht' },
	{ key: 'tl-routine-draft:', prefix: true, store: 'local', scope: 'konto', purpose: 'Entwurf beim Bearbeiten einer Routine, je Routine.', until: 'beim Speichern oder Verwerfen des Entwurfs' },
	{ key: 'tl-stats', store: 'local', scope: 'konto', purpose: 'Zwischenspeicher für den Verlauf (Einheiten, Sätze, Ausdauer, Aktivitäten ohne Notiz), damit die App ohne Netz startet.', until: ACCOUNT_GONE },
	{ key: 'tl-catalog', store: 'local', scope: 'konto', purpose: 'Zwischenspeicher der Übungen und Routinen.', until: ACCOUNT_GONE },
	{ key: 'tl-last', store: 'local', scope: 'konto', purpose: 'Werte vom letzten Mal je Übung (Vorbelegung).', until: ACCOUNT_GONE },
	{ key: 'tl-cardio-last', store: 'local', scope: 'konto', purpose: 'Zuletzt gewähltes Ausdauer-Gerät und seine Werte (Vorbelegung).', until: ACCOUNT_GONE },
	{ key: 'tl-profile', store: 'local', scope: 'konto', purpose: 'Körperprofil (Geschlecht, Geburtsjahr, Gewicht, Größe, Puls), auch ohne Netz änderbar.', until: ACCOUNT_GONE },
	{ key: 'tl-body_log', store: 'local', scope: 'konto', purpose: 'Körperdaten (Gewicht, Körperfett, Umfänge je Tag).', until: ACCOUNT_GONE },
	{ key: 'tl-body_more', store: 'local', scope: 'konto', purpose: 'Eigene Messwerte (Namen, Bereiche, Werte je Tag), ausgeblendete Standardwerte und der Startpunkt der Zwischenziele.', until: ACCOUNT_GONE },
	{ key: 'tl-coach', store: 'local', scope: 'konto', purpose: 'Trainingsprofil mit Zielen und Einschränkungen.', until: ACCOUNT_GONE },
	{ key: 'tl-ex_notes', store: 'local', scope: 'konto', purpose: 'Notizen zu Übungen.', until: ACCOUNT_GONE },
	{ key: 'tl-goal_log', store: 'local', scope: 'konto', purpose: 'Wochen-Soll im Verlauf.', until: ACCOUNT_GONE },
	{ key: 'tl-plates', store: 'local', scope: 'konto', purpose: 'Verfügbare Scheiben und Scheiben-Übungen.', until: ACCOUNT_GONE },
	{ key: 'tl-load_steps', store: 'local', scope: 'konto', purpose: 'Kleinster Gewichtsschritt je Übung.', until: ACCOUNT_GONE },
	{ key: 'tl-lift_goals', store: 'local', scope: 'konto', purpose: 'Dein Ziel je Übung (Gewicht und Wdh, bei Zeit-Übungen Sekunden).', until: ACCOUNT_GONE },
	{ key: 'tl-remind_lead', store: 'local', scope: 'konto', purpose: 'Wie früh die Erinnerung an die Einheit kommt.', until: ACCOUNT_GONE },
	{ key: 'tl-plan_remind', store: 'local', scope: 'konto', purpose: 'Ob und wann die Erinnerung „Woche planen“ kommt und welche Woche zuletzt festgelegt ist.', until: ACCOUNT_GONE },
	{ key: 'tl-weigh_remind', store: 'local', scope: 'konto', purpose: 'Ob, an welchen Tagen und um wie viel Uhr die Erinnerung ans Wiegen kommt (ohne Werte).', until: ACCOUNT_GONE },
	{ key: 'tl-progress', store: 'local', scope: 'konto', purpose: 'Pausen (Beginn und Ende, je Woche die ausgesetzten Termine), welche Meilensteine dir schon gezeigt wurden (Kennung und Datum), ob dir Erfolge gezeigt werden, wann du „Dein Jahr“ zuletzt geöffnet hast (nur Datum) und welche Monatsaufgabe du gewählt hast.', until: ACCOUNT_GONE },
	{ key: 'tl-break_notes', store: 'local', scope: 'konto', purpose: 'Freiwilliger Grund je Pause (Krank, Urlaub, Viel los, Anderes). Am Server nur verschlüsselt; bis die Verschlüsselung eingerichtet ist, nur auf diesem Gerät.', until: ACCOUNT_GONE },
	{ key: 'tl-synced', store: 'local', scope: 'konto', purpose: 'Wann dieses Gerät die Angaben am Konto zuletzt mit dem Server abgeglichen hat (nur der Zeitpunkt).', until: ACCOUNT_GONE },
	{ key: 'tl-quick', store: 'local', scope: 'konto', purpose: 'Welche Zeilen der Schnellzugriff auf der Startseite zeigt (höchstens drei Kennungen, keine Werte).', until: ACCOUNT_GONE },
	{ key: 'tl-interval', store: 'local', scope: 'konto', purpose: 'Intervall-Timer: zuletzt eingestellte Belastung, Pause und Runden, und solange er läuft, wie weit er ist.', until: ACCOUNT_GONE },
	{ key: 'tl-moments', store: 'local', scope: 'konto', purpose: 'Welche Rückmeldungen der Startseite schon liefen (Soll, geplanter Tag, Erledigt, Gewicht eingetragen, Hinweis zum Vormonat): nur Kalendertage, Wochen, Monate und Startzeitpunkte, damit nichts zweimal aufleuchtet.', until: ACCOUNT_GONE },
	{ key: 'tl-onboarding', store: 'local', scope: 'konto', purpose: 'Stand der Einrichtung: begonnen, später, fertig und bei welchem Schritt.', until: ACCOUNT_GONE },
	{ key: 'tl-tips', store: 'local', scope: 'konto', purpose: 'Tipps: Einstellungen und welche schon gezeigt wurden.', until: ACCOUNT_GONE },
	{ key: 'tl-phase-log', store: 'local', scope: 'konto', purpose: 'Älterer Stand des Wochen-Solls (nur noch gelesen).', until: ACCOUNT_GONE },
	{ key: 'tl-consent', store: 'local', scope: 'konto', purpose: 'Zuletzt bekannter Stand deiner Einwilligungen (der Nachweis liegt am Server).', until: ACCOUNT_GONE },
	{ key: 'tl-hr-key', store: 'local', scope: 'konto', purpose: 'Ob ein Schlüssel für den Puls-Import existiert (nie der Schlüssel selbst).', until: ACCOUNT_GONE },
	{ key: 'tl-hr-seen', store: 'local', scope: 'konto', purpose: 'Höchster gemessener Puls, für den Ausdauer-Puls.', until: ACCOUNT_GONE },
	{ key: 'tl-health-written', store: 'local', scope: 'konto', purpose: 'Welche Einheiten schon in Apple Health eingetragen sind (nur Kennungen), damit nichts doppelt landet.', until: ACCOUNT_GONE },
	{ key: 'tl-push-device', store: 'local', scope: 'konto', purpose: 'Adresse des Mitteilungs-Abos dieses Geräts, um es wieder abzumelden. In der iPhone-App zeigt sie auch, dass Erinnerungen vom Server kommen.', until: ACCOUNT_GONE },
	{ key: 'tl-push-lost', store: 'local', scope: 'konto', purpose: 'Merkt, dass die Mitteilungen auf diesem Gerät von selbst ausgegangen sind, damit die Einstellungen es sagen.', until: 'bis du sie wieder einschaltest; sonst ' + ACCOUNT_GONE },
	{ key: 'tl-push-queue', store: 'local', scope: 'konto', purpose: 'Pausen- und Timer-Mitteilungen, die ohne Netz noch nicht beim Server angemeldet sind (Zeitpunkt und Text, ohne Angaben zur Gesundheit).', until: 'nach dem Senden bzw. wenn das Ende vorbei ist; sonst ' + ACCOUNT_GONE },
	{ key: 'tl-local-refs', store: 'local', scope: 'konto', purpose: 'Geplante Mitteilungen in der iPhone-App, um sie wieder zu entfernen.', until: ACCOUNT_GONE },
	{ key: 'tl-photos', store: 'idb', scope: 'konto', purpose: 'Warteschlange: Fortschrittsfotos (verkleinert, ohne Standort- und Kameradaten) mit Datum und Ansicht, die noch nicht am Server sind. Fotos vom Server speichert die App auf dem Gerät nicht.', until: 'nach dem Hochladen; sonst ' + ACCOUNT_GONE },
	{ key: 'tl-vault', store: 'idb', scope: 'konto', purpose: 'Schlüssel für deine geschützten Angaben zu Körper und Gesundheit, nicht auslesbar.', until: ACCOUNT_GONE },
	{ key: 'tl-studio', store: 'local', scope: 'konto', purpose: 'Studio-Erkennung: Schalter und der gemerkte Ort deines Studios (auf etwa 11\u00a0m gerundet, mit Genauigkeit und Datum). Nur auf diesem Gerät, nie am Server; dein aktueller Standort wird nicht gespeichert.', until: 'bei „Ort vergessen“; sonst ' + ACCOUNT_GONE },
	{ key: 'tl-studio-later', store: 'local', scope: 'konto', purpose: 'Merkt den Tag, an dem du den Hinweis „Im Studio?“ mit „Nicht jetzt“ geschlossen hast.', until: ACCOUNT_GONE },
	{ key: 'tl-usual-time', store: 'local', scope: 'konto', purpose: 'Merkt, bei welchem Wochentag du die übliche Uhrzeit mit „So lassen“ abgelehnt hast (Tag, Art und Uhrzeiten), damit die App nicht wieder fragt.', until: ACCOUNT_GONE },
	{ key: 'tl-calendar', store: 'local', scope: 'konto', purpose: 'Schalter „Kalender einbeziehen“ in der iPhone-App. Die belegten Zeiten selbst speichert die App nicht.', until: ACCOUNT_GONE },
	{ key: 'tl-local-week', store: 'local', scope: 'konto', purpose: 'Zahlen der laufenden Woche für den Wochenrückblick in der iPhone-App.', until: ACCOUNT_GONE },

	{ key: 'tl-hr-device', store: 'local', scope: 'geraet', purpose: 'Gekoppelter Pulsgurt (Kennung und Name).', until: DEVICE_STAYS },
	{ key: 'tl-health', store: 'local', scope: 'geraet', purpose: 'Schalter „Apple Health“.', until: DEVICE_STAYS },
	{ key: 'tl-local-notify', store: 'local', scope: 'geraet', purpose: 'Schalter „Mitteilungen“ in der iPhone-App.', until: DEVICE_STAYS },
	{ key: 'tl-sound', store: 'local', scope: 'geraet', purpose: 'Schalter „Ton“.', until: DEVICE_STAYS },
	{ key: 'tl-list-view', store: 'local', scope: 'geraet', purpose: 'Wahl „Liste | Kalender“ im Verlauf unter „Einheiten“.', until: DEVICE_STAYS },
	{ key: 'tl-ex-view', store: 'local', scope: 'geraet', purpose: 'Wahl „Übungen | Muskelgruppen“ unter Plan, Übungen.', until: DEVICE_STAYS },
	{ key: 'tl-list-routine', store: 'local', scope: 'geraet', purpose: 'Filter nach Routine im Verlauf unter „Einheiten“ (Liste und Kalender).', until: DEVICE_STAYS },
	{ key: 'tl-sound-warn', store: 'local', scope: 'geraet', purpose: 'Schalter „Vorwarnung“.', until: DEVICE_STAYS },
	{ key: 'tl-voice-last', store: 'local', scope: 'geraet', purpose: 'Letzter Trainersatz je Stelle (Countdown, Bereich und Einheit fertig), damit die nächste Einheit mit einem anderen beginnt.', until: DEVICE_STAYS },
	{ key: 'tl-photo-turn', store: 'local', scope: 'geraet', purpose: 'Zähler der hier gespeicherten Einheiten: welches Foto auf Start, Schritt 1 und in der Zusammenfassung dran ist.', until: DEVICE_STAYS },
	{ key: 'tl-zone', store: 'local', scope: 'geraet', purpose: 'Zeitzone, in der dieses Gerät zuletzt war: Nach einer Reise richten sich die Erinnerungen nach der neuen Ortszeit.', until: DEVICE_STAYS },
	{ key: 'tl-vol-dumbbell', store: 'local', scope: 'geraet', purpose: 'Merkt, dass der Hinweis „Volumen zählt jetzt beide Hanteln.“ im Verlauf schon einmal kam.', until: DEVICE_STAYS },
	{ key: 'tl-push-offer', store: 'local', scope: 'geraet', purpose: 'Merkt, dass das Angebot „Pausenende auch bei gesperrtem Handy melden?“ schon einmal kam.', until: DEVICE_STAYS },
	{ key: 'tl-speech', store: 'local', scope: 'geraet', purpose: 'Schalter „Ansage am Pausenende“.', until: DEVICE_STAYS },
	{ key: 'tl-device-setup', store: 'local', scope: 'geraet', purpose: 'Merkt nach der Anmeldung auf einem neuen Gerät, was hier noch einzurichten ist (Mitteilungen, Ton, Puls).', until: 'sobald alles eingerichtet ist bzw. nach „Später“' },
	{ key: 'tl-live-activity', store: 'local', scope: 'geraet', purpose: 'Schalter „Live-Aktivität“ in der iPhone-App.', until: DEVICE_STAYS },
	{ key: 'tl-live-activity-hr', store: 'local', scope: 'geraet', purpose: 'Schalter „Puls in der Live-Aktivität“ in der iPhone-App.', until: DEVICE_STAYS },
	{ key: 'tl-appearance', store: 'local', scope: 'geraet', purpose: 'Darstellung: Design (Studio, Puls oder Klar), hell, dunkel oder automatisch und eigene Farben je Design.', until: DEVICE_STAYS },
	{ key: 'tl-appearance-css', store: 'local', scope: 'geraet', purpose: 'Eigene Farben der Darstellung als fertige Farbwerte für hell und dunkel, damit die App ohne Rechnen in deinen Farben startet; leer ohne eigene Farben.', until: DEVICE_STAYS },

	{ key: 'tl-reg-draft', store: 'session', scope: 'geraet', purpose: 'Angefangene Registrierung (Einladungscode, Name, E-Mail – nie das Passwort), damit ein Blick in die Datenschutzerklärung nichts verliert.', until: 'nach dem Anlegen des Kontos, bei „Abbrechen“ bzw. beim Schließen des Tabs' },
	{ key: 'tl-intro', store: 'session', scope: 'geraet', purpose: 'Merkt, dass die Startanimation in dieser Sitzung schon lief, damit sie beim Neuladen nicht noch einmal kommt.', until: 'beim Schließen der App bzw. des Tabs' },
	{ key: 'tl-update-reload', store: 'session', scope: 'geraet', purpose: 'Zeitpunkt des letzten automatischen Neuladens nach einem Update.', until: 'beim Schließen des Tabs' },

	{ key: 'shell-', prefix: true, store: 'cache', scope: 'geraet', purpose: 'Dateien der App (Seiten, Skripte, Schriften, Symbole), damit sie ohne Netz startet. Keine Trainingsdaten.', until: 'beim nächsten Update (der vorige Stand bleibt einmal stehen)' },
	{ key: 'media', store: 'cache', scope: 'geraet', purpose: 'Übungsbilder der App, damit sie ohne Netz da sind, und Fotos der App, die du schon einmal angesehen hast. Keine Trainingsdaten.', until: 'neuere Fassungen ersetzen ältere; weg mit den Website-Daten' },
	{ key: 'hr-recording.json', store: 'app', scope: 'geraet', purpose: 'Pulswerte der laufenden Aufzeichnung mit dem Gurt, damit sie ein Beenden der App im Hintergrund übersteht.', until: 'beim Speichern oder Verwerfen der Einheit' },
	{ key: 'Widget „Valo heute“ (gemeinsamer Bereich von App und Widget)', store: 'app', scope: 'konto', purpose: 'Was das Widget zeigt: geplante Routinen der nächsten 8 Tage mit Uhrzeit und Art, ob heute erledigt ist, der Stand zum Soll der Woche und die Farben der App. Keine Angaben zu Körper oder Gesundheit.', until: ACCOUNT_GONE },
	{ key: 'Darstellung (iOS-Einstellungen der App)', store: 'app', scope: 'geraet', purpose: 'Hell, dunkel oder automatisch, damit die App schon beim Start richtig aussieht.', until: 'mit der App' },
	{ key: 'Schlüssel für Mitteilungen (iOS-Schlüsselbund)', store: 'app', scope: 'geraet', purpose: 'Entschlüsselt Mitteilungen, die der Server über Apple an dieses iPhone schickt. Er verlässt das Gerät nur zum Server.', until: 'bis du Mitteilungen ausschaltest oder dich abmeldest; beim nächsten Einschalten entsteht ein neuer' }
];

/** Feste Einträge außerhalb der `tl-*`-Schlüssel (Konzept 3.7 Punkt 7); der Test prüft, dass sie da sind. */
export const FIXED_KEYS = ['pocketbase_auth', 'shell-', 'media', 'hr-recording.json'];

/** Passt ein Schlüssel zu einem Eintrag (genau bzw. über das Präfix)? */
export const entryFor = (key) => STORAGE.find((e) => (e.prefix ? key.startsWith(e.key) : e.key === key)) || null;

/** Gruppen für die Anzeige: Kontodaten, Gerätedaten (Browser-Speicher), Caches, nur App; ohne `planned`. */
export function storageGroups(all = STORAGE) {
	const list = all.filter((e) => !e.planned);
	return [
		{ id: 'konto', title: 'Kontodaten', note: 'Weg beim Abmelden oder wenn sich ein anderes Konto anmeldet.', items: list.filter((e) => e.scope === 'konto' && e.store !== 'app') },
		{ id: 'geraet', title: 'Gerätedaten', note: 'Einstellungen dieses Geräts; sie bleiben beim Abmelden.', items: list.filter((e) => e.scope === 'geraet' && (e.store === 'local' || e.store === 'session')) },
		{ id: 'cache', title: 'Caches', note: 'Dateien der App, damit sie ohne Netz läuft.', items: list.filter((e) => e.store === 'cache') },
		{ id: 'app', title: 'Nur in der iPhone-App', note: '', items: list.filter((e) => e.store === 'app') }
	];
}
