// Trainersätze (Wording-Konzept 18. 12. 2026, E1–E6 von Lukas entschieden): Vorräte je Stelle und Lage, gezogen mit
// festem Startwert aus der laufenden Einheit (`sid`, auf beiden Geräten gleich), ohne Wiederholung je Stelle in einer
// Einheit; das Gerät merkt sich die letzte Wahl je Stelle (`tl-voice-last`), damit die nächste Einheit anders beginnt.
// Sätze mit Platzhaltern kommen nur, wenn alle Werte da sind (Regel 3). Kein Ausrufezeichen, kein Emoji, sprechbar
// (Regel 12, 13): Zeichen wie ¼ stehen nur im großen Zeichen der Hinweiskarte. Puls nie in Ansage oder Mitteilung (E6).

const KEY = 'tl-voice-last';
const NB = '\u00a0';

// Countdown am Ausdauer-Timer ab 5 min (Satzvorrat „Countdown“). Titel ohne Wertung (`neutral`), wenn der Puls über
// dem Ausdauer-Puls liegt (Regel 4).
export const COUNTDOWN = {
	quarter: { titles: ['Gut reingekommen.', 'Erstes Viertel ist durch.', 'Rhythmus gefunden.'], neutral: ['Erstes Viertel ist durch.'], vals: ['Etwa {km}' + NB + 'km bisher. {puls}'], plain: ['Noch {n}\u00a0Minuten in deinem Tempo.'] },
	mid: {
		titles: ['Läuft gut.', 'Genau so weiter.', 'Du bleibst dran.', '{m}\u00a0Minuten geschafft.', 'Gleichmäßig unterwegs.', 'Ruhig und konstant.', 'Schön locker.'],
		neutral: ['{m}\u00a0Minuten geschafft.'],
		vals: ['Noch {n}\u00a0Minuten. {puls}'],
		plain: ['Noch {n}\u00a0Minuten. Schultern locker lassen.', 'Noch {n}\u00a0Minuten. Ruhig weiteratmen.', 'Noch {n}\u00a0Minuten. Ganze Sätze gehen noch? Dann passt das Tempo.']
	},
	half: { titles: ['Halbzeit.', 'Die Hälfte hast du.', 'Halbzeit, läuft bei dir.'], neutral: ['Halbzeit.'], vals: ['Etwa {km}' + NB + 'km in {m}\u00a0Minuten. Die zweite Hälfte genauso.'], plain: ['Noch {n}\u00a0Minuten, gleiches Tempo.'] },
	last: { titles: ['Letztes Viertel.', 'Ab ins letzte Viertel.', 'Das letzte Stück.'], neutral: ['Letztes Viertel.'], vals: ['Noch {n}\u00a0Minuten. {puls}'], plain: ['Noch {n}\u00a0Minuten, bleib in deinem Tempo.'] },
	three: { titles: ['Noch 3\u00a0Minuten.', 'Gleich am Ziel.', 'Fast da.'], neutral: ['Noch 3\u00a0Minuten.'], vals: ['{puls}'], plain: ['Gleiches Tempo bis zum Schluss.', 'Bleib locker, du bist fast da.', 'So wie bisher bis zum Ende.'] },
	one: { titles: ['Letzte Minute.', 'Noch eine Minute.', 'Die letzte Minute.'], neutral: ['Letzte Minute.'], vals: [], plain: ['Gleich hast du es.', 'Nur noch diese eine.', 'Ruhig zu Ende bringen.'] },
	done: { titles: ['Ziel geschafft.', 'Geschafft.', 'Alle {t}\u00a0Minuten gemacht.'], neutral: ['Geschafft.'], vals: ['Etwa {km}' + NB + 'km in {t}\u00a0Minuten.'], plain: ['Jede Minute ab jetzt kommt dazu.', 'Ausrollen oder weiter, beides passt.'] }
};
// Großes Zeichen der Hinweiskarte (darf ¼ usw. tragen, wird nicht gesprochen)
const BIG = { quarter: '¼', half: '½', last: '¾', three: '3', one: '1', done: '✓' };

export const PULS = {
	z2: 'Puls {bpm}, passt zu deinem Ausdauer-Puls.',
	above: 'Puls {bpm}, über deinem Ausdauer-Puls. Ganze Sätze gehen noch?',
	below: 'Puls {bpm}, unter deinem Ausdauer-Puls.'
};

// Bereich fertig (je Block-Art). Vorbereitung nur, wenn alle Haken gesetzt sind; Dehnen nur ohne weggelassenen Rest
// (Regel 8: „alles“ nur, wenn nichts weggelassen wurde) – das entscheidet der Aufrufer über `whole`.
// Seit 31. 12. 2026 nennt jeder Vorrat in allen Fassungen bis auf eine den Wert (E-047); {on} = Gerät des Teils.
export const ON_DEVICE = {
	rad: 'auf dem Rad', crosstrainer: 'auf dem Crosstrainer', laufband_gehen: 'auf dem Laufband', laufband_laufen: 'auf dem Laufband',
	rudern: 'am Rudergerät', stepper: 'auf dem Stepper', gehen: 'draußen', laufen: 'draußen'
};
export const BLOCK = {
	warm: ['{n}\u00a0Minuten aufgewärmt, jetzt geht es los.', 'Warm. {n}\u00a0min {on}.', 'Aufwärmen erledigt, der Anfang ist gemacht.'],
	prep: ['Vorbereitung erledigt: {n}\u00a0Übungen.', 'Alle {n}\u00a0Übungen der Vorbereitung gemacht.', 'Vorbereitung komplett, jetzt kann es losgehen.'],
	kraft: ['{n}\u00a0Sätze erledigt, starke Arbeit.', '{n}\u00a0Sätze an {k}\u00a0Übungen, alles drin.', 'Kraft erledigt: {n}\u00a0Sätze.'],
	cardio: ['{n}\u00a0Minuten Ausdauer im Kasten.', '{n}\u00a0Minuten, die zählen zum Soll.', 'Locker und gleichmäßig, genau so.'],
	cool: ['{n}\u00a0Minuten ausgelaufen, gleich hast du es.', '{n}\u00a0min ausgelaufen.', 'Schön ausgelaufen, fast fertig.'],
	stretch: ['{n}\u00a0Dehnungen erledigt.', 'Alles gedehnt, die Einheit ist rund.', 'Fertig gedehnt: {n}\u00a0Übungen.']
};

// Neuer Bestwert nach einem Satz (WK2-Rest, 25. 12. 2026): kurz, mit Wert, jede Fassung nennt „Bestwert“ (der Hinweis
// trägt Rückgängig und muss auf einen Blick stimmen). {v} = Wert wie `recordValue` („62,5 kg × 12“).
export const RECORD = ['Bestwert geknackt: {v}.', '{v}, dein neuer Bestwert.', 'Stark, {v} ist dein neuer Bestwert.'];

// Pause vor dem letzten Satz einer Übung (Vorrat „Letzter Satz“ aus dem Wording-Konzept). {x} = Übung.
export const LAST_SET = ['Letzter Satz {x}.', 'Noch ein Satz, dann ist {x} erledigt.', 'Letzter Satz, gleiche Technik wie im ersten.'];

// Einheit fertig, je Lage (Regel 2: erste vor wieder da vor gekürzt vor Bestwert vor normal). Gedämpft: kein Trainer.
export const SESSION = {
	first: { titles: ['Deine erste Einheit.', 'Der Anfang ist gemacht.', 'Erste Einheit geschafft.'], lines: ['Ab jetzt hast du Vergleichswerte für {k}\u00a0Übungen.', '{s}\u00a0Sätze zum Start.', 'Beim nächsten Mal siehst du, was du heute geschafft hast.'] },
	back: { titles: ['Schön, dass du zurück bist.', 'Wieder eingestiegen.', 'Zurück im Studio.'], lines: ['Nach {t}\u00a0Tagen wieder {s}\u00a0Sätze.', '{t}\u00a0Tage Pause, jetzt bist du wieder dabei.', 'Der Wiedereinstieg ist geschafft.'] },
	cut: { titles: ['Kurz, aber gemacht.', 'Zählt genauso.', 'Trotzdem trainiert.'], lines: ['{m} statt {g}\u00a0Minuten, und trotzdem {s}\u00a0Sätze.', 'Gekürzt, aber {s}\u00a0Sätze sind drin.', 'Du hast trainiert, obwohl die Zeit knapp war.'] },
	record: { titles: ['Neuer Bestwert.', 'Da ist was weitergegangen.', 'Bestwert geknackt.'], lines: ['{x}: {w}\u00a0Wiederholungen mit {kg}' + NB + 'kg, so viel wie noch nie.', '{x} mit {kg}' + NB + 'kg, neuer Bestwert.', '{x}: {kg}' + NB + 'kg, mehr als je zuvor.'] },
	normal: { titles: ['Einheit geschafft.', 'Das war richtig gut.', 'Einheit im Kasten.', 'Sauber abgeliefert.'], lines: ['{s}\u00a0Sätze und {a}\u00a0Minuten Ausdauer. So baust du auf.', '{s}\u00a0Sätze, {d} mehr als letztes Mal.', '{s}\u00a0Sätze, so viele wie letztes Mal.', 'Alles aus dem Plan gemacht.'] }
};

/** Platzhalter füllen; fehlt ein Wert (null, undefined, ''), gibt es keinen Satz (Regel 3). */
export function fill(text, v = {}) {
	let miss = false;
	const out = text.replace(/\{(\w+)\}/g, (_, k) => {
		const x = v[k];
		// „1 Sätze“, „1 Minuten“: mit 1 kommt der Satz nicht, ein anderer aus dem Vorrat bzw. die Fassung ohne Zahl
		if (x == null || x === '' || x === 1 || (typeof x === 'number' && !Number.isFinite(x))) { miss = true; return ''; }
		return String(x);
	});
	return miss ? null : out;
}

/** Zahl wie in der App (Komma, ohne unnötige Nachkommastelle). */
export const num = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

function hash(str) {
	let h = 2166136261;
	for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
	return h >>> 0;
}
/** Gemischte Reihenfolge mit festem Startwert (gleich auf beiden Geräten und nach dem Neuladen). */
export function seeded(list, seed) {
	const a = list.slice();
	let x = hash(String(seed)) || 1;
	for (let i = a.length - 1; i > 0; i--) {
		x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
		const j = x % (i + 1);
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

function store() {
	try { return globalThis.localStorage ?? null; } catch { return null; }
}
function readMem() {
	try { return JSON.parse(store()?.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function writeMem(m) {
	try { store()?.setItem(KEY, JSON.stringify(m)); } catch { /* voll oder gesperrt: dann ohne Gedächtnis */ }
}

/**
 * Satz `n` (0, 1, …) einer Stelle in dieser Einheit: Reihenfolge aus `sid` und Stelle, ohne Wiederholung, bis der
 * Vorrat aufgebraucht ist (dann von vorn). Begänne die Einheit mit dem Satz, mit dem die vorige an dieser Stelle
 * zuletzt sprach, rückt er ans Ende (E1).
 */
export function pick(spot, sid, pool, n = 0) {
	const list = pool.filter(Boolean);
	if (!list.length) return null;
	let order = seeded(list, `${sid}|${spot}`);
	const mem = readMem();
	const rec = mem[spot];
	const avoid = rec && rec.sid !== sid ? rec.used : rec?.avoid;
	if (avoid && order.length > 1 && order[0] === avoid) order = [...order.slice(1), order[0]];
	const text = order[n % order.length];
	mem[spot] = { sid, avoid: avoid ?? null, used: text };
	writeMem(mem);
	return text;
}

/** Fasst gefüllte Sätze zusammen; leere fallen weg, ein leerer Vorrat nimmt den Ersatz. */
const filled = (pool, v) => pool.map((t) => fill(t, v)).filter(Boolean);

/**
 * Für Ansage und Mitteilung: geschützte Leerzeichen der Anzeige („12\u00a0Minuten“) wieder als normale (Prüfung
 * 18. 12. 2026, T4); Sprachausgabe und Mitteilungstexte brauchen sie nicht.
 */
export const spoken = (t) => (t == null ? t : String(t).replace(/\u00a0/g, ' '));

/**
 * Hinweis am Ausdauer-Timer: { big, title, sub, plainTitle, plainSub, plain } – `title`/`sub` mit Werten (Karte),
 * `plainTitle`/`plainSub` ohne Werte und ohne Puls (Mitteilung), `plain` Titel und Satz ohne Werte (Ansage; E6,
 * Regel 11); die drei plain-Felder mit normalen Leerzeichen. `i`: Nummer für den Vorrat (ohne Wiederholung).
 * v: { n Restminuten, m gelaufene Minuten, t Sollminuten, km, bpm, zone }.
 */
export function countdownHint(spot, { sid, i: idx = 0, ...v }) {
	const p = COUNTDOWN[spot];
	if (!p) return null;
	const puls = v.bpm && PULS[v.zone] ? fill(PULS[v.zone], { bpm: v.bpm }) : null;
	const vals = { ...v, km: v.km ? num(v.km) : null, puls };
	const titles = filled(v.zone === 'above' ? p.neutral : p.titles, vals);
	const title = pick(`cd-${spot}`, sid, titles.length ? titles : filled(p.neutral, vals), idx) || '';
	const plainPool = filled(p.plain, vals);
	const plain = pick(`cd-${spot}-p`, sid, plainPool, idx) || '';
	const withVals = filled(p.vals, vals);
	const sub = withVals.length ? withVals[idx % withVals.length] : plain;
	const big = spot === 'mid' ? String(v.n) : BIG[spot];
	return { big, title, sub, plainTitle: spoken(title), plainSub: spoken(plain), plain: spoken([title, plain].filter(Boolean).join(' ')) };
}

/** Satz bei „Bereich fertig“ (Block-Art warm|prep|kraft|cardio|cool|stretch); null ohne Vorrat. */
export function blockLine(kind, sid, v = {}, n = 0) {
	let pool = BLOCK[kind];
	if (!pool) return null;
	// „alles“ nur, wenn nichts weggelassen wurde (Regel 8)
	if (v.whole === false) pool = pool.filter((t) => !/\balles\b|^Alle |komplett/i.test(t));
	return pick(`bl-${kind}`, sid, filled(pool, v), n);
}

/** Hinweis „neuer Bestwert“ im Trainerton; `v` = Wert als Text, `n` = der wievielte Bestwert der Einheit. */
export const recordLine = (sid, v, n = 0) => pick('rec', sid, filled(RECORD, { v }), n);

/** Satz der Pause vor dem letzten Satz von `x`; `n` = die wievielte solche Pause der Einheit. */
export const lastSetLine = (sid, x, n = 0) => pick('last', sid, filled(LAST_SET, { x }), n);

/** Lage der Einheit nach Regel 2. */
export function sessionLage({ first = false, gapDays = 0, cut = false, record = null } = {}) {
	if (first) return 'first';
	if (gapDays > 14) return 'back';
	if (cut) return 'cut';
	if (record) return 'record';
	return 'normal';
}

/**
 * Überschrift und Satz bei „Einheit fertig“: { title, line }. v: { s Sätze, a Ausdauer-Minuten, d mehr als letztes Mal,
 * same (so viele wie letztes Mal), all (nichts weggelassen), k Übungen, t Tage Pause, m/g Minuten gekürzt/geplant,
 * x/w/kg Bestwert }. Ein Satz mit Bedingung kommt nur, wenn sie stimmt (Regel 3).
 */
export function sessionVoice(lage, sid, v = {}) {
	const p = SESSION[lage] || SESSION.normal;
	let lines = p.lines;
	if (lage === 'normal') {
		lines = lines.filter((t) => (t.includes('{d}') ? v.d > 0 : t.includes('so viele wie') ? !!v.same : t.startsWith('Alles') ? !!v.all : true));
		if (!v.a) lines = lines.filter((t) => !t.includes('{a}'));
	}
	// Wdh-Bestwert (w) sagt nie „mehr als je zuvor“ beim Gewicht; Gewichts-Bestwert ohne w nie die Wdh-Fassung
	if (lage === 'record') lines = lines.filter((t) => (v.w ? !t.includes('mehr als je zuvor') : !t.includes('{w}')));
	const pool = filled(lines, v);
	return { title: pick(`se-${lage}`, sid, p.titles), line: pick(`se-${lage}-l`, sid, pool.length ? pool : filled(SESSION.normal.lines.slice(0, 1), v)) };
}
