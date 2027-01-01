// Datenschutz und „Hilfe und Info“ (Freunde-Paket 3.7, 6.3, D19–D21, D31). Texte sind ein Entwurf ohne
// Rechtsberatung; die Endfassung wird mit einer Fachperson geklärt (Konzept 10). Grundsatz (6.3, D31): Kein Text
// verspricht mehr Verschlüsselung, als gebaut ist. Stand F-E4 (`E2E_STAGE` 1, freunde-e2e.md 8): Angaben zu Körper und
// Gesundheit (`SECRET_FIELDS`) und Fortschrittsfotos verschlüsselt das Gerät, sobald das Konto die Verschlüsselung
// eingerichtet hat (Konten ab dem Stichtag vor dem ersten Hochladen, ältere freiwillig); Trainings, Puls, Schulterwert,
// Notizen und Aktivitäten bleiben Klartext (Stufe 2 später). Test: consentText.test.js.
// Fassung 2 (P4-6, koerper-p4.md 4, Entscheidung 24): Fortschrittsfotos neu, Aktivitäten außerhalb des Studios und
// eigene Messwerte zur Klarstellung (`POLICY_CHANGES`); den Bildschirm „Die Datenschutzerklärung hat sich geändert“
// baut Freunde F6 (/einwilligung), die Liste steht auch auf /datenschutz. Fassung 3 (F-E4): Verschlüsselung auf dem Gerät.
// Fassung 4 (Erfolge EF-1): Pausen der Serie (nur Datum) in der Kategorie Trainings. Fassung 5 (Erfolge EF-2):
// gezeigte Meilensteine (Kennung und Datum) in der Kategorie Trainings. Fassung 6 (Erfolge EF-3): der Schalter
// „Erfolge zeigen“ (an/aus) am Konto, Kategorie Trainings. Fassung 7 (Erfolge EF-4): Tag, an dem „Dein Jahr“ zuletzt
// geöffnet wurde (nur Datum), Kategorie Trainings. Fassung 8 (7. 12. 2026): „sonstige Aktivitäten“ statt „Aktivitäten
// außerhalb des Studios“ und Ausdauer als ein Wert (auch im Wochenrückblick); keine neuen Daten. Fassung 11
// (9. 12. 2026, Melden): Meldungen (Bug/Idee) als eigene Kategorie, unverschlüsselt am Server, nur für den Betreiber.
// Fassung 12 (13. 12. 2026, docs/sicherung.md): verschlüsselte Sicherungen bei Cloudflare (EU-Speicher) als Empfänger;
// keine neuen Daten, die Einwilligungstexte bleiben (Cloudflare bekommt nichts lesbar). Fassung 13 (13. 12. 2026,
// Passkeys W2): öffentlicher Schlüssel, Name und letzte Benutzung je Passkey in der Kategorie Konto. Fassung 16
// (15. 12. 2026, Bedienung B4, Leitentscheidung G30 A): „Wo“ nennt die Grenze des Unverschlüsselten vollständig (L-T73),
// „Einheiten“ statt „Trainings“ in den Kernpunkten (L-Z21), Weg zu den Passkeys als Satz (L-Z20); keine neuen Daten,
// die Einwilligungstexte a1/b1 bleiben wortgleich. Fassung 17 (16. 12. 2026, Bedienung C2, L-E40, M-10): Ø Puls bei
// sonstigen Aktivitäten (`activities.avg_hr`) und je Ausdauer-Teil einer Einheit (`cardio_logs.avg_hr`, selbst eingetragen),
// Klartext wie die Aktivität bzw. Einheit; a1/b1 bleiben wortgleich. Fassung 18 (20. 12. 2026, Wochenplanung und Pause):
// Erinnerung „Woche planen“ (`users.plan_remind`) und tagesgenaue Pausen mit je Woche ausgesetzten Terminen
// (`progress.breaks`); a1/b1 bleiben wortgleich.
// Fassung 19 (22. 12. 2026, Pausengrund): freiwilliger Grund je Pause, nur verschlüsselt (`users.break_notes`); neue
// Kennung a2 mit „Pausen mit freiwilligem Grund wie „krank““, a1/b1 bleiben wortgleich.
// Fassung 20 (23. 12. 2026, Abgleich Code und Doku): kürzere Aufbewahrung gesendeter Mitteilungen (30 Tage, `Cleanup` in backend/push/jobs.go, PR 227) und zwei Klarstellungen ohne neue Daten: Protokolle des Servers liegen
// auch in den Sicherungen, und von beendeten Einheiten bleiben die Kennungen von bis zu 40 früheren (Listen `ended` und `stale`, je höchstens 20; meist mit Startzeitpunkt, wie
// schon Fassung 14 sagte); a1/a2/b1 bleiben wortgleich.
// Fassung 21 (24. 12. 2026, Abgleich Code und Doku): „Was gespeichert wird“ ergänzt (Soll-Verlauf, Scheiben und Gewichtsschritte, Import-Schlüssel und Importe des
// Pulses, Zeitzone und Vorlauf der Erinnerung, Angaben am Push-Abo, Onboarding-Stand, Einladungen, Notizen zu Übungen, Tipp-Einstellungen, Gerätewerte, verpackter Schlüssel; Rest im BACKLOG), Mailversand und Mail-Dienst als Empfänger, Passkeys fallen beim
// Zurücksetzen des Passworts weg (backend/account/reset.go); keine neuen Daten, a1/a2/b1 bleiben wortgleich.
// Fassung 22 (25. 12. 2026, Server-Mitteilungen in der iPhone-App): Apples Push-Dienst als Empfänger, Inhalt vom Server
// für das Gerät verschlüsselt (backend/push/apns.go, apnsPush.js); am Abo liegen Geräteadresse bei Apple und Schlüssel
// des Geräts; a1/a2/b1 bleiben wortgleich.
// Fassung 23 (1. 1. 2027, Kraftziel je Übung): `users.lift_goals` unter „Trainings“; a1/a2/b1 bleiben wortgleich.
// Fassung 24 (1. 1. 2027, Ø Puls aus Health): Die iPhone-App liest auf Tipp den Puls für die Zeit einer sonstigen Aktivität
// und trägt nur den Durchschnitt ein (health.js); a1/a2/b1 bleiben wortgleich.
// Ebenfalls Fassung 24 (Kalender beim Planen): Die iPhone-App liest auf Wunsch belegte Zeiten (calendar.js), nichts davon
// geht an den Server; a1/a2/b1 bleiben wortgleich.
import { POLICY_VERSION } from './consent.js';
import { PENDING } from './about.js';

export { POLICY_VERSION };
export { PENDING, appBuild, loadAbout, contactMailOf } from './about.js';
/**
 * Änderungen je Fassung (Freunde 3.6: Liste auf dem Bildschirm „Die Datenschutzerklärung hat sich geändert“ seit F6,
 * `changesSince`, und auf /datenschutz). Fassung 1 ist die erste und hat keine Liste.
 */
export const POLICY_CHANGES = {
	2: [
		'Neu: Fortschrittsfotos. Sie liegen verkleinert und ohne Standort- und Kameradaten an deinem Konto am Server, derzeit unverschlüsselt. Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird. Alle Fotos sichern kannst du auf der Fotos-Seite.',
		'Klarstellung: Aktivitäten außerhalb des Studios (Art, Dauer, Strecke, Intensität, Notiz) gehören zu den Trainings.',
		'Klarstellung: Eigene Messwerte gehören zu den Körperdaten.'
	],
	3: [
		'Neu: Verschlüsselung auf deinem Gerät für Angaben zu Körper und Gesundheit und für Fortschrittsfotos (Einstellungen → Konto → Verschlüsselung). Eingerichtet liegen sie am Server nur verschlüsselt; den Schlüssel hast nur du.',
		'Konten, die ab dem 4.12.2026 angelegt wurden, laden diese Angaben erst nach dem Einrichten hoch; bis dahin bleiben sie nur auf dem Gerät. Für ältere Konten ist die Verschlüsselung freiwillig.',
		'Klarstellung: Trainings mit Puls, Schulterwert und Notiz sowie Aktivitäten außerhalb des Studios liegen weiter unverschlüsselt am Server.'
	],
	4: [
		'Neu: Serie pausieren. Dafür liegen am Konto Beginn und Ende deiner Pausen (nur Datum, kein Grund), damit alle deine Geräte dieselbe Serie zeigen. Sie gehören zu den Trainings.'
	],
	5: [
		'Neu: Meilensteine. Am Konto liegt, welche Meilensteine dir schon gezeigt wurden (nur Kennung und Datum), damit keiner auf einem anderen Gerät noch einmal erscheint. Errechnet werden sie aus deinen Trainings; sie gehören zu den Trainings.'
	],
	6: [
		'Neu: Schalter „Erfolge zeigen“. Am Konto liegt nur, ob er an oder aus ist, damit alle deine Geräte gleich feiern. Er gehört zu den Trainings. Welche Rückmeldungen der Startseite schon liefen, merkt sich nur dein Gerät.'
	],
	7: [
		'Neu: „Dein Jahr“, ein Rückblick mit fünf Zahlen aus deinen Trainings, einmal im Jahr. Am Konto liegt nur, an welchem Tag du ihn zuletzt geöffnet hast (nur Datum), damit er auf keinem Gerät noch einmal als neu erscheint. Er gehört zu den Trainings.'
	],
	8: [
		'Klarstellung: „Aktivitäten außerhalb des Studios“ heißen jetzt „sonstige Aktivitäten“. Gespeichert wird dasselbe wie bisher (Art, Dauer, Strecke, Intensität, Notiz); sie gehören zu den Trainings.',
		'Geändert: Ausdauer ist jetzt ein Wert. Alle Cardio-Minuten deiner Einheiten (auch Aufwärmen) und die Minuten zählender sonstiger Aktivitäten gehen in die Ausdauer-Minuten deiner Woche, auch im Wochenrückblick. Neue Daten werden dafür nicht gespeichert.'
	],
	9: [
		'Neu: Konto mit Einladung. Neue Konten legt nur an, wer einen Einladungscode bekommen hat; dabei speichert die App E-Mail, Passwort (als Hash) und optional einen Namen sowie deine Einwilligung.',
		'Neu: Wer dich eingeladen hat, sieht deinen Namen bzw. deine E-Mail und den Tag, an dem du die Einladung angenommen hast, sonst nichts von deinem Konto. Diese Person kann dir einen Code zum Zurücksetzen deines Passworts erzeugen.'
	],
	10: [
		'Neu: Monatsaufgabe. Am Konto liegt, welche Aufgabe du für den laufenden Monat gewählt hast und ob sie schon gefeiert wurde (nur Kennung, Monat und Datum), damit alle deine Geräte dasselbe zeigen. Den Fortschritt rechnet die App aus deinen Trainings; sie gehört zu den Trainings.'
	],
	11: [
		'Neu: Melden. Über die Sprechblase oben rechts schickst du dem Betreiber einen Fehler oder eine Idee: deinen Text, optional ein Bild und technische Angaben (Stand der App, Gerät und Browser, Seite, letzte Fehlermeldungen, Zustand der App). Was mitgeht, siehst du vor dem Senden. Trainings-, Körper- und Gesundheitsdaten schickt die App dabei nicht mit – was du selbst in den Text schreibst oder im Bild zeigst, geht mit.',
		'Meldungen liegen unverschlüsselt am Server von Valo an deinem Konto; nur der Betreiber liest sie, andere Konten und andere Dienste nicht. Sie stehen im Datenexport (ohne das Bild) und werden mit dem Konto gelöscht.'
	],
	12: [
		'Neu: Sicherungen auch außerhalb des Servers. Der Server verschlüsselt jede Sicherung, bevor er sie bei Cloudflare in einem Speicher in der EU ablegt. Cloudflare bekommt sie nur in verschlüsselter Form; den Schlüssel hat nur der Betreiber. So bleiben deine Daten erhalten, auch wenn der Server ausfällt.',
		'Diese Sicherungen werden nach derselben Frist überschrieben wie die am Server. Neue Daten werden dafür nicht gespeichert.'
	],
	13: [
		'Neu: Anmelden mit Passkey (Face ID oder Touch ID). Legst du einen Passkey an, speichert der Server dazu einen öffentlichen Schlüssel, eine Kennung, einen Namen (etwa „iPhone“) und wann du ihn zuletzt benutzt hast. Gesicht oder Fingerabdruck verlassen dein Gerät nie.',
		'Passkeys gehören zum Konto. Du entfernst sie in den Einstellungen unter „Anmeldung“; mit dem Konto werden sie gelöscht. Im Datenexport stehen Name und Zeitpunkte, nicht der Schlüssel.'
	],
	14: [
		'Neu: Eine laufende Einheit auf einem anderen Gerät fortsetzen. Solange eine Einheit läuft, liegt ihr Stand (Plan, eingetragene Sätze, Zeiten, Angaben zum Abschluss) auch am Server an deinem Konto, unverschlüsselt wie deine gespeicherten Einheiten. Dazu kommt die Art des Geräts, auf dem zuletzt eingetragen wurde (etwa „iPad“), damit die App bei zwei Ständen sagen kann, woher welcher kommt.',
		'Beim Speichern oder Verwerfen wird der Stand geleert; nur die Kennungen der letzten 20 beendeten Einheiten bleiben, damit kein Gerät eine schon gespeicherte wieder aufnimmt. Der Stand steht im Datenexport und wird mit dem Konto gelöscht. Ohne deine Einwilligung bleibt die laufende Einheit nur auf dem Gerät.'
	],
	15: [
		'Verständlicher formuliert, inhaltlich gleich: Die Kernpunkte sagen jetzt „Andere Konten sehen deine Daten nicht“ statt „nur du siehst sie“, weil der Betreiber unverschlüsselte Trainings technisch lesen kann. Wo eine Einstellung liegt, steht als Satz statt als Pfad.',
		'Neue Konten sehen bei der Registrierung nur die Punkte, die für sie gelten, ohne die Regeln für ältere Konten.'
	],
	16: [
		'Klarstellung, inhaltlich gleich: Unter „Wo“ steht jetzt vollständig, was unverschlüsselt am Server liegt, nämlich Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten. Die Kernpunkte sagen „Einheiten“ statt „Trainings“.',
		'Wo du Passkeys entfernst, steht jetzt als Satz: in den Einstellungen unter „Anmeldung“. Neue Daten werden nicht gespeichert.'
	],
	17: [
		'Neu: Ø Puls bei sonstigen Aktivitäten (etwa von deiner Uhr). Trägst du ihn ein, liegt er wie die übrigen Angaben der Aktivität unverschlüsselt am Server an deinem Konto, steht im CSV und im Datenexport und wird mit der Aktivität bzw. dem Konto gelöscht.',
		'Er geht nie in Mitteilungen, in den Wochenrückblick oder nach Apple Health.',
		'Neu: Ø Puls je Ausdauer-Teil einer Einheit (etwa vom Gerät oder deiner Uhr), wenn du ihn beim Abschluss oder Bearbeiten selbst einträgst. Er liegt wie die übrigen Angaben der Einheit unverschlüsselt am Server an deinem Konto, steht im CSV und im Datenexport, wird mit der Einheit bzw. dem Konto gelöscht und geht ebenso nie in Mitteilungen, in den Wochenrückblick oder nach Apple Health.',
		'Neu: Wo deine letzte Einheit endete. Nach dem Speichern oder Verwerfen einer laufenden Einheit merkt sich der Server bis zum nächsten Ende, auf welcher Art von Gerät (etwa „iPhone“) und wann sie endete und ob sie gespeichert oder verworfen wurde, damit dein anderes Gerät das anzeigen kann. Das steht im Datenexport und wird mit dem Konto gelöscht.',
		'Neu: Erinnerung ans Wiegen. Schaltest du sie ein, liegen an deinem Konto nur die gewählten Tage und die Uhrzeit, kein Gewicht. Die Mitteilung nennt keine Werte.',
		'Löschst du ein Fortschrittsfoto, löscht die App es am Server erst, wenn die Zeit zum Rückgängigmachen um ist (5 Sekunden), ohne Netz sobald wieder Netz da ist.'
	],
	18: [
		'Neu: Erinnerung „Woche planen“. Schaltest du sie ein, liegen an deinem Konto der gewählte Tag, die Uhrzeit und welche Woche du zuletzt festgelegt hast. Die Mitteilung nennt keine Körper- oder Gesundheitsangaben.',
		'Pausen sind jetzt tagesgenau: Am Konto liegen Beginn und Ende, wann du die Pause eingelegt hast und je Woche, wie viele Termine (Kraft) bzw. Minuten (Ausdauer) sie aussetzt, damit dein Soll auf allen Geräten gleich ist. Einen Grund speichert die App nicht. Sie gehören zu den Trainings.'
	],
	19: [
		'Neu: Grund einer Pause. Beim Pausieren kannst du freiwillig einen Grund wählen: Krank, Urlaub, Viel los oder Anderes. „Krank“ ist eine Gesundheitsangabe, deshalb liegt der Grund am Server nur verschlüsselt, auch bei älteren Konten; bis du die Verschlüsselung einrichtest, bleibt er nur auf diesem Gerät. Er steht im Verlauf, auf der Startseite und im Datenexport, wird mit dem Konto gelöscht und geht nie in Mitteilungen, in eine CSV-Datei oder nach Apple Health.',
		'Die Einwilligung für Trainings-, Körper- und Pulsdaten nennt dafür jetzt ausdrücklich Pausen mit freiwilligem Grund wie „krank“.'
	],
	20: [
		'Neu: Gesendete und abgesagte Mitteilungen (Titel und Text) löscht der Server nach 30 Tagen. Bisher blieben sie, bis das Konto gelöscht wurde.',
		'Klarstellung, keine neuen Daten: Die Protokolle des Servers (Anfragen mit IP-Adresse) hält der Server 5 Tage. Sie stecken aber auch in seinen Sicherungen, bis diese überschrieben werden. Das stand bisher nicht im Text.',
		'Klarstellung, keine neuen Daten: Nach dem Ende einer laufenden Einheit bleiben am Server außer Geräteart und Zeitpunkt auch die Kennungen von bis zu 40 früheren Einheiten (beendet oder durch eine neue ersetzt), damit kein Gerät eine schon beendete wieder aufnimmt. Eine Kennung enthält den Zeitpunkt, zu dem sie vergeben wurde, meist den Start der Einheit. Fassung 14 nannte die letzten 20, die späteren Texte nichts mehr.'
	],
	21: [
		'Klarstellung, keine neuen Daten: „Was gespeichert wird“ nennt jetzt auch dein Soll je Woche mit seinem Verlauf, Scheiben und Gewichtsschritte, Beginn, Ende und Gerätewerte einer Einheit, Notizen zu Übungen und Tipp-Einstellungen, den Schlüssel für den Puls-Import mit Zeitraum, Anzahl und Quelle je Import, Zeitzone und Vorlauf der Erinnerung, die Angaben am Mitteilungs-Abo, den Stand der Einrichtung, deine Einladungen und den verpackten Schlüssel der Verschlüsselung.',
		'Klarstellung: Der Server kann E-Mails an deine Adresse schicken, wenn für dein Konto eine angefordert wird (Passwort zurücksetzen, Adresse bestätigen oder ändern). Der Mail-Dienst des Betreibers steht jetzt bei den Empfängern.',
		'Neu: Setzt du dein Passwort mit einem Code oder über eine E-Mail zurück, entfernt der Server die Passkeys deines Kontos. Neue legst du in den Einstellungen unter „Anmeldung“ an.'
	],
	22: [
		'Neu in der iPhone-App: Erinnerungen und der Wochenrückblick können vom Server über Apples Push-Dienst kommen. So kennen sie auch Einheiten von deinen anderen Geräten. Am Server liegen dafür die Adresse deines iPhones bei Apple und ein Schlüssel, den die App erzeugt.',
		'Der Server verschlüsselt mit diesem Schlüssel Titel, Text und Ziel jeder dieser Mitteilungen, dein iPhone entschlüsselt sie vor der Anzeige. Apple sieht nur einen neutralen Ersatztext, den Zeitpunkt und die Größe.',
		'Pause, Timer, Hochladen und Wiegen entstehen in der iPhone-App weiter nur auf dem Gerät. Schaltest du Mitteilungen aus oder meldest du dich ab, löscht die App Adresse und Schlüssel am Server und den Schlüssel auf dem iPhone. Erreicht sie den Server dabei nicht, endet der Eintrag dort nach 60 Tagen ohne neue Anmeldung von selbst.',
		'Neu: Studio-Erkennung. Schaltest du sie ein, merkt sich die App den Ort deines Studios und vergleicht ihn beim Öffnen mit deinem Standort. Ort und Standort bleiben auf deinem Gerät und gehen nie an den Server.',
		'Neu in der iPhone-App: Das Widget „Valo heute“ zeigt Routine, Uhrzeit und den Stand zum Soll der Woche, die Live-Aktivität die laufende Einheit auf dem Sperrbildschirm, auf Wunsch mit Puls vom Gurt. Beides bleibt auf dem iPhone.',
		'Passkeys gehen jetzt auch in der iPhone-App; gespeichert wird dasselbe wie bisher.'
	],
	23: [
		'Neu: Kraftziele. Setzt du dir an einer Übung ein Ziel, liegt es an deinem Konto (je Übung Gewicht und Wiederholungen bzw. Sekunden), damit alle deine Geräte es zeigen. Es gehört zu den Trainings. Wie nah du dran bist, rechnet die App auf deinem Gerät aus deinen Einheiten.'
	],
	24: [
		'Neu in der iPhone-App: Bei einer sonstigen Aktivität kannst du den Ø Puls aus Apple Health holen, statt ihn einzutippen. Die App liest dafür den Puls nur, wenn du auf „Aus Health holen“ tippst, und nur für die Zeit der Aktivität. Die einzelnen Werte bleiben auf deinem iPhone. Speicherst du die Aktivität, liegt der Durchschnitt wie ein selbst eingetragener unverschlüsselt am Server an deinem Konto.',
		'Neu in der iPhone-App: Kalender beim Planen. Schaltest du ihn ein, liest die App für die Woche, die du planst, wann du belegt bist. Titel, Orte und andere Teilnehmer deiner Termine verwendet sie nicht, sie lässt nur aus, was du selbst abgesagt hast. Die belegten Zeiten speichert sie nicht und schickt sie nicht an den Server. Übernimmst du einen Vorschlag, steht dort nur die neue Uhrzeit deiner Einheit.'
	]
};

/** Datum der Fassung `POLICY_VERSION`; neue Fassung = neue Nummer und neues Datum (ab F6 fragt die App dann erneut, D9). */
export const POLICY_DATE = '2027-01-01';
/**
 * Satz unter „Stand“: Seit F6 fragt die App bei einer neuen Fassung einmal nach (Bildschirm „Die Datenschutzerklärung
 * hat sich geändert“, /einwilligung; consentText.test.js).
 */
export const POLICY_NOTE = 'Was sich in dieser Fassung geändert hat, steht darunter. Bei einer neuen Fassung fragt die App beim nächsten Start einmal nach.';
/** Stufe der Verschlüsselung auf dem Gerät: 0 = keine, 1 = Profil- und Körperangaben (seit F-E4), 2 = auch Einheiten. */
export const E2E_STAGE = 1;
export const DRAFT_NOTE = 'Entwurf ohne Rechtsberatung: Die Endfassung dieser Erklärung wird mit einer Fachperson geklärt.';
export const LOADING = 'wird geladen …';
export const OFFLINE = 'ohne Netz nicht abrufbar';
/**
 * Stand der Angaben aus /api/about: 'loading' bis zur Antwort, 'offline' ohne Antwort, sonst 'ok'. „Angaben folgen“
 * steht nur nach einer Antwort ohne Wert, damit es bei langsamem Netz nicht kurz falsch dasteht.
 */
export const aboutState = (loaded, about) => (!loaded ? 'loading' : about ? 'ok' : 'offline');
const notOk = (state) => (state === 'loading' ? LOADING : state === 'offline' ? OFFLINE : null);

/**
 * Ein Satz oben auf /datenschutz (3.7: Zusammenfassung in einem Satz). Was am Server verschlüsselt ist und was nicht,
 * sagen darunter die Kernpunkte (6.3, Stand `E2E_STAGE`), damit nichts doppelt steht.
 */
export const PRIVACY_SUMMARY = 'Diese App speichert deine Trainings- und Körperdaten nur, damit du sie erfassen und auswerten kannst.';

/** Drei Kernpunkte (6.3; „Deine Daten“ seit F6 über `corePoints`, Registrierung mit F8). */
export const CORE_POINTS = [
	'Deine Trainings, Körper- und Pulsdaten liegen an deinem Konto. Andere Konten sehen sie nicht. Keine Werbung, keine Analyse, keine Weitergabe.',
	'Angaben zu Körper und Gesundheit (Trainingsprofil, Körperprofil, Körperdaten, Notizen zu Übungen, Tipp-Einstellungen, Grund einer Pause) und Fortschrittsfotos verschlüsselt die App auf deinem Gerät, sobald du die Verschlüsselung einrichtest – für Konten ab dem 4.12.2026 vor dem ersten Hochladen, für ältere freiwillig. Dann liegen sie am Server nur verschlüsselt; den Schlüssel hast nur du.',
	'Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten liegen unverschlüsselt am Server, ebenso die Angaben älterer Konten ohne eingerichtete Verschlüsselung. Der Betreiber des Servers kann sie technisch lesen.'
];

/**
 * Zweiter Kernpunkt für ein Bestandskonto ohne eingerichtete Verschlüsselung (Konzept 3.6, 6.3): Seine Angaben liegen
 * schon lesbar am Server; der Bildschirm „Deine Daten“ sagt das, statt Verschlüsselung zu versprechen.
 */
export const LEGACY_PLAIN_POINT = 'Deine Angaben liegen derzeit unverschlüsselt am Server; der Betreiber des Servers kann sie technisch lesen. Verschlüsseln kannst du sie in den Einstellungen unter „Konto und Sicherheit“.';
/**
 * Dritter Kernpunkt dazu: ohne den Halbsatz über ältere Konten und den Betreiber-Satz, die `LEGACY_PLAIN_POINT` schon
 * für diese Person sagt (keine Dublette auf einem Bildschirm, Ebene 1 (8); Review F6).
 */
export const LEGACY_PLAIN_REST = 'Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten bleiben auch mit Verschlüsselung unverschlüsselt am Server.';
/**
 * Kernpunkte für ein neues Konto (Registrierung, K36 der Prüfung 14. 12. 2026): ohne die Halbsätze über ältere Konten,
 * die für eine neue Person nicht gelten. Die Verschlüsselung ist für neue Konten Pflicht vor dem ersten Hochladen.
 */
export const NEW_ACCOUNT_POINTS = [
	CORE_POINTS[0],
	'Angaben zu Körper und Gesundheit (Trainingsprofil, Körperprofil, Körperdaten, Notizen zu Übungen, Tipp-Einstellungen, Grund einer Pause) und Fortschrittsfotos verschlüsselt die App auf deinem Gerät, bevor sie hochgeladen werden. Dafür musst du die Verschlüsselung einrichten; bis dahin bleiben sie nur auf dem Gerät. Eingerichtet liegen sie am Server nur verschlüsselt; den Schlüssel hast nur du.',
	'Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten liegen unverschlüsselt am Server. Der Betreiber des Servers kann sie technisch lesen.'
];
/** Kernpunkte für das angemeldete Konto (Bestandskonto ohne `e2e_on`: Variante mit `LEGACY_PLAIN_POINT`). */
export const corePoints = (legacy, e2eOn) => (legacy && !e2eOn ? [CORE_POINTS[0], LEGACY_PLAIN_POINT, LEGACY_PLAIN_REST] : CORE_POINTS);

/**
 * Abschnitt „Verschlüsselung“ auf /datenschutz (freunde-e2e.md 8, 7.9; Stufe 1): nur Tatsachen der Technik, je Satz
 * ein Punkt. Was verschlüsselt ist, steht nur mit der Bedingung „eingerichtet“ da (consentText.test.js).
 */
export const ENCRYPTION = [
	'Zwischen App und Server ist jede Verbindung verschlüsselt (HTTPS).',
	'Angaben zu Körper und Gesundheit (Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten, Notizen zu Übungen, Tipp-Einstellungen, Grund einer Pause) und Fortschrittsfotos verschlüsselt die App auf deinem Gerät, sobald du die Verschlüsselung einrichtest (in den Einstellungen unter „Konto und Sicherheit“). Dann liegen sie am Server nur verschlüsselt; den Schlüssel hast nur du, geschützt mit deiner Passphrase und einem Wiederherstellungscode. Ohne Passphrase und Code sind sie verloren – auch für den Betreiber.',
	'Konten, die ab dem 4.12.2026 angelegt wurden, laden diese Angaben erst nach dem Einrichten hoch; bis dahin bleiben sie nur auf dem Gerät. Für ältere Konten ist die Verschlüsselung freiwillig; ohne sie liegen die Angaben lesbar am Server, nur den Grund einer Pause lädt die App auch dann erst nach dem Einrichten hoch. Schaltet ein älteres Konto sie ein, bleiben frühere Stände in Sicherungen des Servers, bis diese überschrieben werden.',
	'Trainings (Sätze, Gewichte, Dauer, Ausdauer-Minuten) sowie Puls, Schulterwert und Notiz je Einheit liegen am Server unverschlüsselt, weil der Server daraus den Wochenrückblick berechnet; ebenso sonstige Aktivitäten (Bewegung außerhalb deines Wochenplans) mit Puls und Notiz und die laufende Einheit, solange sie läuft (danach bis zum nächsten Ende, auf welcher Art von Gerät und wann sie endete; länger bleiben die Kennungen von bis zu 40 früheren Einheiten, die meist den Startzeitpunkt enthalten).',
	'Puls aus Apple Health über den Kurzbefehl liegt bis zur Zuordnung zu einer Einheit, höchstens 14 Tage, unverschlüsselt am Server.',
	'Der Server sieht, dass und wann du verschlüsselte Angaben speicherst; bei Fortschrittsfotos bleiben Datum, Ansicht, Bildmaße, Dateigröße, Anzahl und Zeitpunkt des Hochladens lesbar.',
	'Meldungen über „Melden“ (Text, Bild, technische Angaben) liegen am Server unverschlüsselt, damit der Betreiber sie lesen kann.',
	'Auf deinem Gerät speichert die App deine Angaben lesbar, damit sie ohne Netz und ohne Passphrase funktioniert; schütze das Gerät mit einem Sperrcode. Beim Abmelden löscht die App sie samt Schlüssel.',
	'Passwörter liegen nur als Hash vor, auch der Betreiber kennt sie nicht; er und die einladende Person (mit einem Code, den sie dir gibt) können ein Passwort aber zurücksetzen. Die Verschlüsselung hängt nicht am Passwort.'
];

/**
 * Einwilligung A auf „Deine Daten“ (Einfach E7, seit Freunde F6 Pflicht für Konten ab dem Stichtag): was, wo, wofür,
 * was nie. „Wo“ wie die Kernpunkte für Konten ab dem Stichtag (nur sie fragt der Pflichtbildschirm, E2E_STAGE 1): am
 * Server nur verschlüsselt, sobald eingerichtet, bis dahin nur auf dem Gerät. Ohne A speichert die App nichts am Server
 * (Outbox und Kontofelder halten an, der Server weist ab). „Nie“ nennt nur, was wirklich nie geschieht: Trainings mit
 * Puls stehen im CSV, im Wochenrückblick und mit verbundenem Apple Health dort (Review F6). Test: consentText.test.js.
 */
export const ONBOARDING_FACTS = [
	{ label: 'Was', text: 'Trainings (Einheiten, Sätze, Ausdauer, Schulterwert, Pausen mit freiwilligem Grund), Körperdaten (Geburtsjahr, Geschlecht, Gewicht, Größe, Maße) und Pulswerte. Einschränkungen fragt die App eigens.' },
	{ label: 'Wo', text: 'an deinem Konto, andere Konten sehen sie nicht. Körperdaten und Trainingsprofil liegen am Server nur verschlüsselt, sobald du die Verschlüsselung einrichtest; bis dahin bleiben sie nur auf diesem Gerät. Einheiten (mit Puls, Schulterwert und Notiz) und sonstige Aktivitäten liegen unverschlüsselt am Server.' },
	{ label: 'Wofür', text: 'Einheiten erfassen und auswerten, Plan, Kalorien, Ausdauer-Puls und Tipps' },
	{ label: 'Nie', text: 'Trainingsprofil und Körperdaten in Mitteilungstexten oder in Apple Health; keine deiner Angaben lesbar an andere Dienste. In eine CSV-Datei kommen Trainings und Körperdaten nur, wenn du sie selbst exportierst, nach Apple Health Trainings mit Puls nur, wenn du es in der iPhone-App verbindest.' }
];

/** Ohne A (Pflicht ab dem Stichtag): kein Weg daran vorbei außer Abmelden (Konzept 3.6, D8). */
export const CONSENT_A_REQUIRED = 'Ohne deine Einwilligung speichert die App nichts am Server. Was du bis dahin eingibst, bleibt nur auf diesem Gerät.';
/** Widerruf A bzw. B, unter den Einwilligungen (Art. 7 Abs. 3). */
export const REVOKE_A = 'Widerrufen kannst du diese Einwilligung, indem du dein Konto löschst (in den Einstellungen unter „Konto und Sicherheit“). Was bis dahin verarbeitet wurde, bleibt rechtmäßig.';
export const REVOKE_B = 'Widerrufen kannst du jederzeit in den Einstellungen unter „Daten und Datenschutz“; die Angaben werden dann gelöscht. Was bis dahin verarbeitet wurde, bleibt rechtmäßig.';

/** Was gespeichert wird und wofür (Art. 13 Abs. 1 lit. c); Kategorien wie die Einwilligungen A/B (consent.js). */
export const DATA_CATEGORIES = [
	{ title: 'Konto', text: 'E-Mail-Adresse, Passwort (nur als Hash gespeichert, nicht lesbar), optional ein Name, Zeitpunkt der Anlage; bei einem eingeladenen Konto, wer eingeladen hat und wann die Einladung angenommen wurde; je Passkey ein öffentlicher Schlüssel, eine Kennung, ein Name und wann er zuletzt benutzt wurde; welche Schritte der Einrichtung du schon gesehen hast; wenn du selbst einlädst: wie viele Einladungen du vergeben darfst und je Code seine Art, sein Ablauf, ob er verwendet oder widerrufen wurde und bei einem Code zum Zurücksetzen, für welches Konto er gilt (den Code selbst nur als Hash), sowie ob du solche Codes erzeugen darfst; mit eingerichteter Verschlüsselung dein Schlüssel in verpackter Form, die nur deine Passphrase oder dein Wiederherstellungscode öffnet.', why: 'Anmelden, dein Konto von anderen trennen und dein Passwort zurücksetzen können.' },
	{ title: 'Trainings', text: 'Einheiten mit Sätzen, Gewichten, Wiederholungen, Ausdauer-Minuten, Anstrengung, Schulterwert und Notiz, Beginn und Ende sowie die Gerätewerte eines Ausdauer-Teils (etwa Tempo, Steigung, Watt, Strecke); Routinen, Wochenplan, eigene Übungen; dein Soll je Woche und ab wann welches galt; welche Scheiben du hast und in welchen Schritten du je Übung steigerst; deine Ziele je Übung (Gewicht, Wiederholungen oder Sekunden); sonstige Aktivitäten (Bewegung außerhalb deines Wochenplans); Pausen (Beginn und Ende, je Woche die ausgesetzten Termine) und ihr freiwilliger Grund (Krank, Urlaub, Viel los oder Anderes); welche Meilensteine dir schon gezeigt wurden (Kennung und Datum); ob dir Erfolge gezeigt werden (an/aus); wann du „Dein Jahr“ zuletzt geöffnet hast (nur Datum); welche Monatsaufgabe du gewählt hast und ob sie gefeiert wurde; die laufende Einheit, solange sie läuft, mit der Art des Geräts, auf dem zuletzt eingetragen wurde; nach dem Ende bis zum nächsten Ende, auf welcher Art von Gerät und wann sie endete und ob sie gespeichert oder verworfen wurde; dazu die Kennungen von bis zu 40 früheren Einheiten, beendet oder durch eine neue ersetzt (eine Kennung enthält meist den Startzeitpunkt), damit kein Gerät eine schon beendete wieder aufnimmt.', why: 'Erfassen, Auswertung, Wochen-Soll, Planvorschläge und Tipps; eine laufende Einheit auf einem anderen Gerät fortsetzen.' },
	{ title: 'Körper und Puls', text: 'Körperprofil (Geschlecht, Geburtsjahr, Gewicht, Größe, Ruhepuls, Zielgewicht), Körperdaten je Tag, eigene Messwerte mit Namen und Einheit, Startpunkt der Zwischenziele, Puls einer Einheit vom Gurt oder aus Apple Health, Ø Puls, den du je Ausdauer-Teil oder bei einer sonstigen Aktivität selbst einträgst oder für eine sonstige Aktivität aus Apple Health holst; für den Puls aus Apple Health ein Schlüssel für den Kurzbefehl (am Server nur als Hash, mit Kennung und letzter Benutzung) und je Import Zeitraum, Anzahl der Werte und Quelle.', why: 'Verlauf, Kalorien als Bereich, Ausdauer-Puls.' },
	{ title: 'Fortschrittsfotos', text: 'Fotos, die du selbst aufnimmst, mit Datum und Ansicht (vorne, Seite, hinten). Die App verkleinert sie auf deinem Gerät und entfernt Standort- und Kameradaten, bevor sie hochgeladen werden. Am Server ruft sie nur dein Konto ab.', why: 'Deine Veränderung über die Zeit vergleichen. Die App wertet die Fotos nicht aus.' },
	{ title: 'Trainingsprofil', text: 'Erfahrung, Ziele, Geräte, Vorlieben, Einschränkungen und die Angabe zur ärztlichen Klärung; dazu deine Notizen zu Übungen und deine Tipp-Einstellungen.', why: 'Planvorschläge, Plan-Check und Hinweise; Übungen mit gemiedener Belastung fallen aus Vorschlägen.' },
	{ title: 'Mitteilungen', text: 'Mitteilungs-Abo deines Geräts (Adresse beim Push-Dienst, Schlüssel, die Adresse der App, über die es entstand, und wie oft die Zustellung zuletzt scheiterte; in der iPhone-App die Adresse deines iPhones bei Apple und der Schlüssel, mit dem der Server Mitteilungen für dieses Gerät verschlüsselt) sowie geplante und gesendete Mitteilungen mit Titel und Text (Pausen- und Timer-Ende, Erinnerung, Wochenrückblick); welche Mitteilungen an sind, deine Zeitzone und wie viele Minuten vor der Einheit die Erinnerung kommt; ob, an welchen Tagen und um wie viel Uhr dich die App ans Wiegen erinnert (ohne Werte); ob, an welchem Tag und um wie viel Uhr sie dich an „Woche planen“ erinnert und welche Woche zuletzt festgelegt ist.', why: 'Dich zur richtigen Zeit erinnern.' },
	{ title: 'Meldungen', text: 'Fehler und Ideen, die du über „Melden“ schickst: dein Text, optional ein Bild (verkleinert, ohne Standort- und Kameradaten) und technische Angaben (Stand der App, Gerät und Browser, Seite, letzte Fehlermeldungen, Zustand der App) – ohne Trainings-, Körper- und Gesundheitsdaten, solange du sie nicht selbst hineinschreibst oder im Bild zeigst.', why: 'Fehler finden und die App verbessern. Nur der Betreiber liest sie.' },
	{ title: 'Einwilligungen', text: 'Wann du welcher Fassung zugestimmt oder widersprochen hast.', why: 'Nachweis der Einwilligung (Art. 7 Abs. 1 DSGVO).' }
];
export const LEGAL_BASIS = 'Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a und, weil Trainings-, Körper- und Pulsangaben Gesundheitsdaten sein können, Art. 9 Abs. 2 lit. a DSGVO).';

/** Empfänger (lit. e, f). */
export const RECIPIENTS = [
	'Der Hoster des Servers als Auftragsverarbeiter.',
	'Cloudflare, Inc. (USA) als Auftragsverarbeiter für Sicherungen außerhalb des Servers: Der Server verschlüsselt sie, bevor sie ihn verlassen, und sie liegen in einem Speicher in der EU; den Schlüssel hat nur der Betreiber, Cloudflare kann sie nicht lesen. Für Übermittlungen in die USA gelten das EU-US Data Privacy Framework und Standardvertragsklauseln.',
	'Der Mail-Dienst des Betreibers stellt als Auftragsverarbeiter E-Mails des Servers zu, wenn für dein Konto eine angefordert wird (Passwort zurücksetzen, Adresse bestätigen oder ändern). Er sieht dabei deine Adresse und den Text der Mail.',
	'Die Person, die dich eingeladen hat, sieht deinen Namen bzw. deine E-Mail und den Tag der Annahme – keine Trainings-, Körper- oder Gesundheitsangaben.',
	'Die Push-Dienste der Browser- bzw. Gerätehersteller stellen Mitteilungen der Web-App zu, möglicherweise auch außerhalb der EU. Den Inhalt der Mitteilung können sie nicht lesen (Web Push schützt ihn für dein Gerät); sie sehen nur Zeitpunkt und Größe. In der iPhone-App stellt Apples Push-Dienst Erinnerungen und den Wochenrückblick zu, sobald dein iPhone am Server angemeldet ist. Titel, Text und Ziel verschlüsselt der Server vorher mit einem Schlüssel, den nur dein iPhone und der Server haben; Apple sieht einen neutralen Ersatztext, Zeitpunkt und Größe. Pause, Timer, Hochladen und Wiegen entstehen dort weiter nur auf dem Gerät.',
	'Apple Health nur, wenn du es in der iPhone-App selbst verbindest; was die App dort einträgt, bleibt auf deinem iPhone.',
	'Puls aus Apple Health kommt nur, wenn du ihn selbst holst: über einen Kurzbefehl, den du einrichtest und startest, oder in der iPhone-App bei einer sonstigen Aktivität mit „Aus Health holen“. Die App speichert dabei nur den Durchschnitt.',
	'Sonst niemand: keine Werbung, keine Analyse, kein Tracking, keine Schriften oder Bilder von fremden Servern.'
];

/** Deine Rechte (Abs. 2 lit. b–d) mit dem Weg in der App (Export und Konto löschen seit F4 in den Einstellungen). */
export const RIGHTS = [
	{ title: 'Auskunft und Datenübertragbarkeit', way: 'Alles als Datei (JSON, bei Fotos nur die Angaben dazu – Datum, Ansicht, Bildmaße, Zeitpunkte und ob verschlüsselt –, ohne die Bilder; verschlüsselte Angaben macht dein entsperrtes Gerät dafür lesbar) sowie Einheiten und Körperdaten als CSV, beides in den Einstellungen unter „Daten und Datenschutz“; Fortschrittsfotos über „Alle Fotos sichern“ auf der Fotos-Seite. Meldungen stehen mit Text und technischen Angaben in der Datei, ohne das Bild.' },
	{ title: 'Berichtigung', way: 'Einheiten, Aktivitäten, Körperdaten und Profile in der App bearbeiten.' },
	{ title: 'Löschung', way: 'Einzelne Einträge in der App löschen; das ganze Konto in den Einstellungen unter „Konto und Sicherheit“ mit „Konto löschen“ (mit deinem Passwort), einzelne Passkeys ebenfalls dort. Einzelne Meldungen löscht der Betreiber auf Anfrage (Kontakt oben).' },
	{ title: 'Einschränkung und Widerspruch', way: 'An den Betreiber wenden (Kontakt oben).' },
	{ title: 'Widerruf der Einwilligung', way: 'Jederzeit mit Wirkung für die Zukunft: Gesundheitsangaben (Einschränkungen, ärztliche Klärung) mit dem Schalter in den Einstellungen unter „Daten und Datenschutz“; Trainings-, Körper- und Pulsdaten, indem du das Konto löschst.' },
	{ title: 'Beschwerde', way: 'Bei der Datenschutzbehörde (in Österreich: dsb.gv.at).' }
];

/** Speicherdauer (Abs. 2 lit. a); die Sicherungen ergänzt `backupRetention` aus /api/about. */
export const RETENTION = [
	'Deine Angaben: bis du sie löschst bzw. dein Konto gelöscht wird.',
	'Puls aus Apple Health, der noch keiner Einheit zugeordnet ist: höchstens 14 Tage nach dem letzten Import.',
	'Fortschrittsfotos: bis du sie löschst bzw. dein Konto gelöscht wird (am Server nach den 5 Sekunden zum Rückgängigmachen, ohne Netz sobald wieder Netz da ist); Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird.',
	'Wo deine letzte laufende Einheit endete (Art des Geräts, Zeitpunkt, gespeichert oder verworfen): bis zum nächsten Ende einer Einheit, spätestens bis dein Konto gelöscht wird.',
	'Kennungen von bis zu 40 früheren Einheiten (meist mit Startzeitpunkt): bis neuere sie verdrängen, spätestens bis dein Konto gelöscht wird.',
	'Protokolle des Servers (Anfragen mit IP-Adresse, zum Schutz vor Missbrauch): 5 Tage am Server; Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird.',
	'Gesendete und abgesagte Mitteilungen (Titel und Text): 30 Tage, der Server räumt einmal täglich auf; geplante, bis sie gesendet oder abgesagt sind.',
	'Meldungen (Text, Bild, technische Angaben): bis der Betreiber sie löscht, spätestens bis dein Konto gelöscht wird; Sicherungen des Servers enthalten sie, bis die Sicherung überschrieben wird.',
	'Einwilligungen: bis dein Konto gelöscht wird.',
	'Liste gelöschter Konten (nur Konto-ID und Zeitpunkt, ohne E-Mail): bis keine Sicherung das Konto mehr enthält, plus 7 Tage, damit ein zurückgespieltes Konto wieder gelöscht wird.'
];

/** Mitteilungen (3.7 Punkt 8, 5.5): Texte nach der Stufe des Kontos. */
export const NOTIFY_TEXT = 'Mitteilungen enthalten keine Angaben aus Trainingsprofil oder Körperdaten. Der Wochenrückblick nennt Kraft-Einheiten und Ausdauer-Minuten (mit den zählenden sonstigen Aktivitäten); bei Konten, die vor dem 4.12.2026 angelegt wurden, auch den durchschnittlichen Schulterwert.';

/** Tage, die PocketBase Sicherungen aufhebt: täglich × Anzahl bzw. wöchentlich × 7 × Anzahl; 0 ohne Sicherungen, null unbekannt. */
export function pbBackupDays(backups) {
	const cron = String(backups?.cron || '').trim();
	if (!cron) return 0;
	const keep = Number(backups?.keep);
	if (!Number.isInteger(keep) || keep < 1) return null;
	const f = cron.split(/\s+/);
	if (f.length !== 5 || !/^\d+$/.test(f[0]) || !/^\d+$/.test(f[1]) || f[2] !== '*' || f[3] !== '*') return null;
	if (f[4] === '*') return keep;
	if (/^\d$/.test(f[4])) return keep * 7;
	return null;
}

/**
 * Speicherdauer der Sicherungen: die längere Frist aus PocketBase und Hoster (3.7). Fehlt die Angabe des Hosters,
 * steht „Angaben folgen“ statt einer zu kurzen Zahl (Art. 13 Abs. 2 lit. a). → { days: Zahl|null, text }
 */
export function backupRetention(about, state = 'ok') {
	if (notOk(state)) return { days: null, text: `Sicherungen: ${notOk(state)}${state === 'offline' ? '.' : ''}` };
	const pb = pbBackupDays(about?.backups);
	const host = Number.isInteger(about?.host_backup_days) ? about.host_backup_days : null;
	if (pb === null || host === null) return { days: null, text: `Sicherungen: ${PENDING}.` };
	const days = Math.max(pb, host);
	if (days === 0) return { days: 0, text: 'Es gibt keine Sicherungen.' };
	return { days, text: `Sicherungen werden nach spätestens ${days} ${days === 1 ? 'Tag' : 'Tagen'} überschrieben. Bis dahin sind gelöschte Angaben darin noch enthalten, werden aber nicht mehr verwendet.` };
}

/** Betreiberangaben bzw. „Angaben folgen“ je Feld. */
export function operatorLines(about, state = 'ok') {
	const op = about?.operator || {};
	const val = (v) => notOk(state) || (typeof v === 'string' && v.trim() ? v.trim() : PENDING);
	return [
		{ label: 'Name', value: val(op.name) },
		{ label: 'Kontakt', value: val(op.contact) },
		{ label: 'Ort', value: val(op.place) }
	];
}
export const serverLocation = (about, state = 'ok') => notOk(state) || (typeof about?.server_location === 'string' && about.server_location.trim() ? about.server_location.trim() : PENDING);
/** Kurzform des Server-Stands (Commit). */
export const shortVersion = (v, state = 'ok') => notOk(state) || (typeof v === 'string' && /^[0-9a-f]{7,64}$/i.test(v) ? v.slice(0, 7) : typeof v === 'string' && v.trim() ? v.trim().slice(0, 20) : PENDING);

/** „5.12.2026“ aus YYYY-MM-DD. */
export const fmtDate = (iso) => {
	const [y, m, d] = String(iso).split('-').map(Number);
	return `${d}.${m}.${y}`;
};

/** Datenschutz in den Einstellungen (L-Z20): beschreibt den Schalter an Ort und Stelle. */
export const REVOKE_HERE = 'Ausschalten widerruft. Deine Einschränkungen und ärztlichen Klärungen werden dann gelöscht.';
/** Zustand aus (L-Z20): kein „gesperrt“ – das Wort gehört der Verschlüsselung. */
export const BOFF_TEXT = 'Aus. Einschränkungen und ärztliche Klärung fragt die App erst nach deiner Einwilligung.';
