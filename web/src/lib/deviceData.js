// „Nur auf diesem Gerät“ (Einstellungen → „Daten und Datenschutz“, 30. 12. 2026): was noch nicht am Server ist, warum es
// wartet und wann dieses Gerät zuletzt abgeglichen hat. Rein; die Komponente DeviceData.svelte sammelt die Quellen
// (Warteschlangen, Kontofelder, laufende Einheit). Entwürfe zählen nicht: Sie sind noch nicht gespeichert.
import { uploadErrorText } from './banner.js';
import { dayKey } from './dates.js';

/** Alltagsname je Kontofeld (Test: jedes `userField` steht hier). */
export const FIELD_NAMES = {
	profile: 'Körperprofil',
	body_log: 'Körperdaten',
	body_more: 'Eigene Messwerte',
	coach: 'Trainingsprofil',
	ex_notes: 'Notizen zu Übungen',
	goal_log: 'Soll',
	plates: 'Scheiben',
	load_steps: 'Gewichtsschritte',
	lift_goals: 'Ziele je Übung',
	remind_lead: 'Erinnerungen',
	plan_remind: 'Erinnerungen',
	weigh_remind: 'Erinnerungen',
	progress: 'Pausen und Erfolge',
	break_notes: 'Gründe deiner Pausen',
	onboarding: 'Einrichtung',
	tips: 'Tipps'
};

const VAULT_HREF = '/einstellungen/sicherheit';
const VAULT_TEXT = { needed: 'Erst die Verschlüsselung einrichten', locked: 'Erst dieses Gerät entsperren' };
const HELD_TEXT = 'Erst einwilligen, dann lädt die App hoch.';
const LIVE_TEXT = { blocked: 'Geht hoch, wenn du sie speicherst', hr: 'Geht hoch, wenn du sie speicherst', conflict: 'Auf zwei Geräten geändert, erst entscheiden' };
const count = (n, one, many) => `${n.toLocaleString('de-AT')}\u00a0${n === 1 ? one : many}`;
const info = (text) => [{ text, tone: 'info' }];
const error = (text) => [{ text, tone: 'error' }];
/** Vom Server endgültig abgewiesen: ein neuer Versuch ohne Änderung hilft nicht (anders als 401, 408, 429, 5xx). */
const refused = (u) => !!u.error && (u.errorCode === 'exercise' || (u.errorStatus >= 400 && u.errorStatus < 500 && ![401, 408, 429].includes(u.errorStatus)));
const names = (list) => [...new Set(list.map((f) => FIELD_NAMES[f.field] || 'Einstellungen'))].join(', ');

/**
 * Zeilen der Karte: [{ key, title, value, flags, href, auto }]. `auto`: geht mit Netz ohne weiteres Zutun hoch
 * (dann hilft „Jetzt hochladen“); sonst nennt `flags`, was vorher nötig ist.
 * src: { units, activities, photos (null = nicht lesbar), sealed (Fotos nur verschlüsselt und Schlüssel fehlt),
 *        fields: [{ field, secret, localOnly }], deletes, live: Wert von `liveWaiting`, vault (`vaultStatus`) }
 */
export function deviceRows({ units = [], activities = [], photos = [], sealed = false, fields = [], deletes = 0, live = '', vault = 'off' } = {}) {
	const rows = [];
	const closed = vault === 'needed' || vault === 'locked';
	const add = (key, title, { value = '', flags = [], href, auto = true } = {}) => rows.push({ key, title, value, flags, href, auto });

	if (live === 'ended') add('live', 'Beendete Einheit', { flags: info('Läuft auf deinen anderen Geräten noch') });
	else if (live) add('live', live === 'hr' ? 'Puls der laufenden Einheit' : 'Laufende Einheit', { href: '/einheit', auto: live === 'net' || live === 'conflict', flags: LIVE_TEXT[live] ? info(LIVE_TEXT[live]) : [] });
	if (units.length) {
		const failed = units.find((u) => u.error);
		const one = failed || units[0];
		add('units', count(units.length, 'Einheit', 'Einheiten'), {
			href: units.length === 1 || failed ? `/einheiten/bearbeiten?pending=${encodeURIComponent(one.client_id)}` : '/verlauf?tab=einheiten',
			auto: units.some((u) => !refused(u)),
			flags: failed ? error(uploadErrorText(failed.errorStatus, failed.errorCode)) : []
		});
	}
	if (activities.length) {
		const failed = activities.find((a) => a.error);
		add('activities', count(activities.length, 'sonstige Aktivität', 'sonstige Aktivitäten'), {
			href: activities.length === 1 || failed ? `/koerper/aktivitaet?pending=${encodeURIComponent((failed || activities[0]).client_id)}` : '/verlauf?tab=einheiten',
			auto: activities.some((a) => !a.error),
			flags: failed ? error('Nicht hochgeladen, bitte öffnen und prüfen') : []
		});
	}
	if (photos === null) add('photos', 'Fortschrittsfotos', { href: '/koerper/fotos', auto: false, flags: info('Ließen sich gerade nicht prüfen') });
	else if (photos.length) {
		const failed = photos.filter((p) => p.error);
		add('photos', count(photos.length, 'Fortschrittsfoto', 'Fortschrittsfotos'), {
			href: sealed ? VAULT_HREF : '/koerper/fotos',
			auto: !sealed && failed.length < photos.length,
			flags: sealed ? info(VAULT_TEXT[vault] || VAULT_TEXT.needed) : failed.length ? error('Nicht hochgeladen, Grund am Foto') : []
		});
	}
	const local = fields.filter((f) => f.localOnly);
	const shut = fields.filter((f) => !f.localOnly && f.secret && closed);
	const open = fields.filter((f) => !f.localOnly && !(f.secret && closed));
	if (open.length) add('fields', 'Angaben', { value: names(open) });
	const wait = [...shut, ...local];
	if (wait.length) add('sealed', open.length ? 'Geschützte Angaben' : 'Angaben', { value: names(wait), href: VAULT_HREF, auto: false, flags: info(VAULT_TEXT[vault] || VAULT_TEXT.needed) });
	if (deletes) add('deletes', count(deletes, 'gelöschter Eintrag', 'gelöschte Einträge'), { flags: info(deletes === 1 ? 'Steht am Server noch' : 'Stehen am Server noch') });
	return rows;
}

/** Satz unter den Zeilen, wenn der Knopf nicht hilft; '' = nichts zu sagen. */
export function deviceNote(rows, { online = true, held = false } = {}) {
	if (!rows.some((r) => r.auto)) return '';
	if (held) return HELD_TEXT;
	return online ? '' : 'Lädt mit Netz von selbst.';
}

/** „Zuletzt abgeglichen: heute, 09:05“ (`at` ISO); '' ohne gültigen Zeitpunkt. */
export function syncedText(at, now = new Date()) {
	const d = new Date(at || NaN);
	if (Number.isNaN(+d)) return '';
	const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
	const day = dayKey(d) === dayKey(now) ? 'heute' : dayKey(d) === dayKey(yesterday) ? 'gestern'
		: d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).replace(/\s/g, '');
	return `Zuletzt abgeglichen: ${day}, ${d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}`;
}
