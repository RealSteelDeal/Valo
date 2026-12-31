// Texte der Mitteilungen (Konzept „Benachrichtigungen“, 11. 12. 2026): locker, ein Emoji am Anfang des Titels, mehrere
// Varianten je Art. Die Variante folgt aus dem Datum (`dayIndex`), nie aus dem Zufall: Server (backend/push/texts.go)
// und iPhone-App (plant 14 Tage im Voraus) wählen so denselben Text. Beide Seiten prüfen ihre Tabellen gegen
// backend/push/testdata/messages.json. Platzhalter: {name} Routine bzw. „Kraft“/„Ausdauer“, {label} ausgefallener
// Tag, {when} Vorschlag, {kw} Kalenderwoche, {z} Zahlen der Woche.

import { routineLabel } from './routineName.js';

export const TEXTS = Object.freeze({
	kraft: [
	{ title: '🏋️ {name} steht an', body: 'Die Hanteln warten schon. Tippen und los.' },
	{ title: '🏋️ Zeit für {name}', body: 'Die Zeit gehört jetzt dir. Tippen, um zu starten.' },
	{ title: '🏋️ {name} ruft', body: 'Alles vorbereitet, du musst nur anfangen. Tippen, um zu starten.' },
	{ title: '🏋️ {name} wartet', body: 'Einmal anfangen, dein Plan führt dich durch.' },
	{ title: '🏋️ {name}? Läuft bei dir.', body: 'Der Plan steht, du musst nur noch auftauchen.' },
	{ title: '🏋️ Bereit für {name}?', body: 'Heute legst du wieder einen Stein auf dein Fundament. Tippen und los.' }
],
	ausdauer: [
	{ title: '🏃 {name} steht an', body: 'Locker im Sprechtempo, Kopf frei kriegen. Tippen und los.' },
	{ title: '🏃 Herz-Zeit: {name}', body: 'Gemütlich reicht völlig. Hauptsache, du bewegst dich.' },
	{ title: '🏃 Kopfhörer rein, {name} los', body: 'Sprechtempo, kein Stress. Tippen, um zu starten.' },
	{ title: '🏃 Runde drehen? {name}', body: 'Locker bleiben, im Sprechtempo. Tippen, um zu starten.' }
],
	bonus: [
	{ title: '✨ Bonus heute: {name}', body: 'Kein Muss, aber ein Plus. Locker im Sprechtempo.' },
	{ title: '✨ Extra-Runde gefällig?', body: '{name} zählt heute als Bonus. Nur wenn du Lust hast.' }
],
	catchup: [
	{ title: '🗓️ {name} nachholen?', body: '{label} hat nicht geklappt, kein Drama. Vorschlag: {when}. Tippen zum Verschieben.' },
	{ title: '🗓️ Plan B für {name}', body: '{label} ist geplatzt, {when} wäre frei. Tippen, um den Termin zu verschieben.' },
	{ title: '🗓️ Neuer Termin für {name}?', body: 'Kein Problem. Wie wär’s {when}? Tippen zum Verschieben.' }
],
	weeklyEmpty: [
	{ title: '📊 Neue Woche, neuer Anlauf', body: 'Diese Woche keine Einheit. Die nächste Woche beginnt am Montag neu.' },
	{ title: '📊 Frischer Start', body: 'KW {kw} blieb ohne Einheit. Die nächste gehört wieder dir.' }
],
	weeklyAll: { title: '📊 Volle Woche! KW {kw}', body: 'Alles abgeliefert: {z}.' },
	weeklySome: { title: '📊 Starke Woche, KW {kw}', body: '{z}. Da geht noch was.' },
	weeklyNone: { title: '📊 Dran geblieben, KW {kw}', body: '{z}. Jede Einheit zählt.' },
	weeklyNeutral: { title: '📊 Deine Woche, KW {kw}', body: '{z}.' },
	test: { title: '👋 Valo meldet sich', body: 'Läuft! So klingt es, wenn deine Einheit ruft.' },
	// Erinnerung ans Wiegen (L-W04): ohne Zahl, ohne Ziel, ohne Namen eines Werts
	weigh: { title: '⚖️ Kurz auf die Waage?', body: 'Eintragen dauert ein paar Sekunden.' },
	// Wochenplanung neu (20. 12. 2026): ganz pausierte Woche ohne Einheit, „Woche planen“ ({tage} nur Tag und Art,
	// {termine} „3 Termine stehen“, Emoji 🗓️ wie „Ausgefallenes nachholen“), Satz am Rückblick und „Morgen geht’s weiter“ (W4: gehört
	// zur Trainingserinnerung, deren Schalter und Emoji; {name} Routine, {time} Planzeit)
	weeklyPaused: { title: '📊 Pause-Woche, KW {kw}', body: 'Diese Woche war pausiert, deine Serie bleibt.' },
	plan: [
	{ title: '🗓️ Deine Woche planen?', body: '{tage}. Passt das? Tippen zum Planen.' },
	{ title: '🗓️ Neue Woche, KW {kw}', body: '{termine} bereit. Kurz prüfen, dann läuft die Woche.' },
	{ title: '🗓️ Dein Plan für KW {kw}', body: '{tage}. Tippen, um die Woche festzulegen.' }
],
	weekAhead: ' Nächste Woche: {tage}.',
	planAppend: ' Tippen, um KW {kw} zu planen.',
	pauseEndKraft: { title: '🏋️ Morgen geht’s weiter', body: '{name} um {time}. Die Pause ist vorbei, dein Plan läuft wieder.' },
	pauseEndAusdauer: { title: '🏃 Morgen geht’s weiter', body: '{name} um {time}. Die Pause ist vorbei, dein Plan läuft wieder.' },
	// nur am Gerät geplant (Einheit, Upload)
	rest: ['⏱️ Pause vorbei', '⏱️ Und weiter!', '⏱️ Nächster Satz', '⏱️ Zurück an die Übung'],
	timer: [
	{ title: '✅ {name}: geschafft!', body: 'Zeit ist um. Tippen, um weiterzumachen.' },
	{ title: '✅ {name}: im Ziel', body: 'Zeit ist um. Tippen für den nächsten Schritt.' }
],
	upload: { title: '☁️ Deine Einheit wartet noch', body: 'Öffne die App kurz mit Netz, dann ist sie gesichert. Verworfen? Einfach ignorieren.' }
});

/** Ab diesem Schulter-Durchschnitt lobt der Wochenrückblick nicht (Prinzip 12; nur Bestandskonten, wie WeeklyCalmShoulder in Go). */
export const WEEKLY_CALM_SHOULDER = 4;

/** Kalendertage des lokalen Datums; gleiche Rechnung wie dayIndex in texts.go. */
export const dayIndex = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

const pick = (list, i) => list[((i % list.length) + list.length) % list.length];
const fill = (t, url, vars = {}) => {
	const put = (s) => s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
	return { title: put(t.title), body: put(t.body), url };
};
const fmtNum = (v, digits = 0) => String(Math.round(v * 10 ** digits) / 10 ** digits).replace('.', ',');

/**
 * Trainingserinnerung für den Tag `day`; Routinenname als Anzeigename (M-13, „Ganzkörper · Kraft“), ohne Routine
 * „Kraft“ bzw. „Ausdauer“. Die Bonus-Fassung nur an einem
 * Ausdauertag, der nicht zum Soll zählt (`isOptional`, Korrektur A30).
 */
export function reminderMessage(kind, name = '', optional = true, day = new Date()) {
	const ausdauer = kind === 'ausdauer';
	const list = ausdauer ? (optional ? TEXTS.bonus : TEXTS.ausdauer) : TEXTS.kraft;
	return fill(pick(list, dayIndex(day)), '/', { name: routineLabel(name) || (ausdauer ? 'Ausdauer' : 'Kraft') });
}

/** Erinnerung mit Vorlauf (L-N04): Uhrzeit vorangestellt, ohne die Aufforderung zum Starten (dafür ist es zu früh), wie WithPlanTime in Go. */
const START_CALLS = [' Tippen und los.', ' Tippen, um zu starten.'];
export const withPlanTime = (m, hm) => ({ ...m, body: `Heute um ${hm}. ${START_CALLS.reduce((b, c) => (b.endsWith(c) ? b.slice(0, -c.length) : b), m.body)}` });

/** Wochenrückblick: die Zahlen der Woche mit einem Satz je nach Stand (wie WeeklyMessage in Go). */
export function weeklyMessage(w) {
	if (!w.sessions && w.paused) return fill(TEXTS.weeklyPaused, '/auswertung', { kw: w.week });
	if (!w.sessions) return fill(pick(TEXTS.weeklyEmpty, w.week), '/auswertung', { kw: w.week });
	const kraft = w.kraftSoll ? `Kraft ${w.kraft}/${w.kraftSoll}` : `Kraft ${w.kraft}`;
	const zone2 = w.soll ? `Ausdauer ${fmtNum(w.zone2)}/${w.soll}\u00a0min` : `Ausdauer ${fmtNum(w.zone2)}\u00a0min`;
	// Konten ab dem Stichtag ohne Schulterwert (Freunde-Paket 5.5, D22): weder im Text noch für die Wahl der Fassung.
	const shoulder = w.noShoulder ? '' : ` · Schulter Ø ${fmtNum(w.shoulder, 1)}`;
	const goals = (w.kraftSoll ? 1 : 0) + (w.soll ? 1 : 0);
	const reached = (w.kraftSoll && w.kraft >= w.kraftSoll ? 1 : 0) + (w.soll && Math.round(w.zone2) >= w.soll ? 1 : 0);
	const calm = !w.noShoulder && w.shoulder >= WEEKLY_CALM_SHOULDER;
	const t = !goals || calm ? TEXTS.weeklyNeutral : reached === goals ? TEXTS.weeklyAll : reached ? TEXTS.weeklySome : TEXTS.weeklyNone;
	return fill(t, '/auswertung', { kw: w.week, z: `${kraft} · ${zone2}${shoulder}` });
}

/** Eigene Mitteilung „Woche planen“ am Tag `day` (wie PlanMessage in Go); `kw` der geplanten Woche. */
export function planMessage(tage, n, kw, day = new Date()) {
	return fill(pick(TEXTS.plan, dayIndex(day)), '/plan/woche', { tage, termine: n === 1 ? '1 Termin steht' : `${n} Termine stehen`, kw });
}

/** Ausblick am Wochenrückblick (Lukas 31. 12. 2026, wie WithWeekAhead in Go); ohne Termine unverändert. */
export const withWeekAhead = (m, tage) => (tage ? { ...m, body: m.body + TEXTS.weekAhead.replace('{tage}', tage) } : m);

/** Planung als Satz am Wochenrückblick (Vorgabe „Mit dem Rückblick“, wie WithPlanAppend in Go). */
export const withPlanAppend = (m, kw) => ({ ...m, body: m.body + TEXTS.planAppend.replace('{kw}', kw), url: '/plan/woche' });

/** „Morgen geht’s weiter“ am letzten Pausentag für den ersten Pflicht-Termin von morgen (W4, wie PauseEndMessage in Go). */
export function pauseEndMessage(kind, name = '', hm = '') {
	const ausdauer = kind === 'ausdauer';
	return fill(ausdauer ? TEXTS.pauseEndAusdauer : TEXTS.pauseEndKraft, '/', { name: routineLabel(name) || (ausdauer ? 'Ausdauer' : 'Kraft'), time: hm });
}

/** Mitteilung „Ausgefallenes nachholen“ am Morgen `day` (wie CatchUpMessage in Go); `c` aus `catchUp`. */
export function catchUpMessage(c, day = new Date()) {
	return fill(pick(TEXTS.catchup, dayIndex(day)), '/?umplanen', { name: routineLabel(c.miss.name), label: c.miss.label, when: c.options[c.pick].when });
}

/** Titel „Pause vorbei“: wechselt je Pause der Einheit (`n` = laufende Nummer). */
export const restTitle = (n = 0) => pick(TEXTS.rest, n);
/** Timer eines Blocks abgelaufen: wechselt je Timer (`n` = laufende Nummer). */
export const timerMessage = (name, n = 0) => fill(pick(TEXTS.timer, n), '/einheit', { name });
/** Countdown am Ausdauer-Timer als Mitteilung nur an diesen Marken; das Ende meldet `timerMessage` (Lukas 19. 12. 2026). */
export const COUNTDOWN_PUSH = Object.freeze(['half', 'three']);
/** Marke als Mitteilung? Die Halbzeit nur mit mindestens 2 min Abstand zu „noch 3“ (also ab 10 min Sollzeit). */
export const countdownPushes = (m) => COUNTDOWN_PUSH.includes(m.spot) && (m.spot !== 'half' || m.at >= 300);
// Zahlen-Emojis gibt es nur für 0 bis 10 (Lukas 19. 12. 2026: bis 10 als Emoji, darüber Ziffern)
const KEYCAP = [...'0123456789'].map((d) => `${d}\uFE0F\u20E3`).concat('🔟');
/**
 * Countdown-Hinweis als Mitteilung (Prüfung Mitteilungen 19. 12. 2026): Restzeit gleich nach ⏳ im Titel, darunter der
 * Trainersatz ohne die Zahl. `h` ist der Hinweis aus `countdownHint` (Fassung ohne Werte und ohne Puls).
 */
export function countdownMessage(spot, secLeft, h) {
	const n = Math.max(1, Math.round(secLeft / 60));
	const tip = String(h?.plainSub || '').replace(/^Noch \d+ Minuten?[,.]?\s*/, '');
	const head = spot === 'half' && !/^Noch \d/.test(h?.plainTitle || '') ? h?.plainTitle || '' : '';
	const body = [head, tip && tip[0].toUpperCase() + tip.slice(1)].filter(Boolean).join(' ');
	return { title: `⏳ ${KEYCAP[n] ?? n} ${n === 1 ? 'Minute' : 'Minuten'} übrig`, body, url: '/einheit' };
}
export const uploadMessage = () => fill(TEXTS.upload, '/');
export const testMessage = () => fill(TEXTS.test, '/einstellungen');
/** Erinnerung ans Wiegen; der Tipp öffnet Körper mit dem Gewichtsfeld (wie WeighMessage in Go). */
export const weighMessage = () => fill(TEXTS.weigh, '/koerper?wiegen');
