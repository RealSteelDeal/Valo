// Live-Aktivität (iPhone-App, iOS-Phase 25. 12. 2026, Konzept studio-ios-p17.md 3.2): Die laufende Einheit auf dem
// Sperrbildschirm und in der Dynamic Island. Die Seite rechnet den Zustand (rein, `liveState`) und meldet ihn nur bei
// einer Änderung an das native Modul „LiveActivity“; die Countdowns zeichnet iOS selbst. Rein lokal, ohne Server.
// Der Sperrbildschirm ist für andere sichtbar: nur Routine, Schritt, Zeiten und – abschaltbar – der eigene Puls;
// nie Profil, Einschränkungen, Notizen, Körperdaten oder Tipps (liveActivity.test.js prüft Schlüssel und Importe).
import { isNative, hasPlugin, nativePlugin } from './platform.js';
import { nextSet } from './cardline.js';

const ON = 'tl-live-activity';
const HR = 'tl-live-activity-hr';
export const TITLE_MAX = 40;
export const STEP_MAX = 60;
export const DETAIL_MAX = 40;
// Texte der Pulszone wie in der Einheit (Wortliste „Ausdauer-Puls“); das native Modul wählt nur den Schlüssel.
export const ZONE_TEXT = { below: 'unter dem Ausdauer-Puls', z2: 'Ausdauer-Puls', above: 'über dem Ausdauer-Puls' };

// wie die Schalter in sound.js: JSON-Wahrheitswert, ohne Eintrag an
function read(key) {
	try {
		const v = JSON.parse(globalThis.localStorage.getItem(key));
		return typeof v === 'boolean' ? v : true;
	} catch { return true; }
}
function write(key, on) {
	try { globalThis.localStorage.setItem(key, JSON.stringify(!!on)); } catch { /* voll oder gesperrt */ }
}
export const liveActivityEnabled = () => read(ON);
export const liveActivityHr = () => read(HR);
export const setLiveActivity = (on) => write(ON, on);
export const setLiveActivityHr = (on) => write(HR, on);

export const liveActivitySupported = () => !!globalThis.__tlLiveActivity || isNative();

const cut = (s, n) => {
	const t = String(s || '').trim();
	return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

// Worte je Zustand: `lead` steht über dem Namen, `cap` über der Zeit. `leadOver`/`capOver` gelten, sobald die Zeit um
// ist: iOS wechselt sie bei gesperrtem Bildschirm selbst, die App läuft dann nicht. Bei `run` nach 3 h ohne Eingabe.
const WORDS = {
	run: { lead: 'Jetzt', cap: 'Einheit', leadOver: 'Einheit noch offen' },
	rest: { lead: 'Gleich', cap: 'Pause', leadOver: 'Pause vorbei, los:', capOver: 'seit' },
	timer: { lead: 'Jetzt', cap: 'noch', leadOver: 'Geschafft', capOver: 'Überzeit' },
	hold: { lead: 'Angehalten', cap: 'noch' },
	paused: { lead: 'Pausiert', cap: 'Einheit' },
	done: { lead: 'Alles erledigt', cap: 'Einheit' }
};

/**
 * Zustand für die Live-Aktivität (rein). `title` = Routine, `step`/`detail` = was dran ist („Beinpresse“, „Satz 2 von
 * 3“), `stepNo`/`stepCount`, `clock` ({ acc, since }), `rest` ({ until, total }), `timer` ({ left, since, total, begun };
 * `begun` = schon einmal gestartet), `done` = alles erledigt, `ended`.
 * → null (nichts zeigen) oder { title, count, step, detail, mode, lead, cap, leadOver, capOver, startedAt, beganAt, endsAt, elapsed }:
 *   `mode` run | rest | timer | hold | paused | done · `startedAt` Beginn der Laufzeit (ms, schon um Pausen bereinigt) ·
 *   `beganAt`/`endsAt` Anfang und Ende von Pause bzw. Timer (ms; ein Ende in der Vergangenheit heißt „vorbei seit“) ·
 *   `elapsed` feste Sekunden, wenn die Uhr steht (bei `hold` die Restzeit).
 */
export function liveState({ title = '', step = '', detail = '', stepNo = 0, stepCount = 0, clock = null, rest = null, timer = null, done = false, ended = null, now = Date.now() } = {}) {
	if (ended || !clock) return null;
	const running = !!clock.since;
	const elapsed = Math.round(Math.max(0, Number(clock.acc) || 0) + (running ? (now - clock.since) / 1000 : 0));
	const is = (mode, more = {}) => ({
		title: cut(title, TITLE_MAX) || 'Einheit',
		count: stepNo > 0 && stepCount > 0 ? `${stepNo}/${stepCount}` : '',
		step: cut(step, STEP_MAX),
		detail: cut(detail, DETAIL_MAX),
		mode,
		lead: '', cap: '', leadOver: '', capOver: '',
		...WORDS[mode],
		startedAt: running ? Math.round(now - elapsed * 1000) : 0,
		beganAt: 0,
		endsAt: 0,
		elapsed: running ? 0 : elapsed,
		...more
	});
	const until = (end, total) => ({ beganAt: Math.round(end - Math.max(1, Number(total) || 1) * 1000), endsAt: Math.round(end) });
	const timerEnd = timer?.since ? timer.since + (Number(timer.left) || 0) * 1000 : 0;
	const inTimer = () => is('timer', until(timerEnd, timer.total));
	if (rest && rest.until > now) return is('rest', until(rest.until, rest.total));
	// Die angehaltene Uhr hält nur die Dauer der Einheit an: Pause und Timer laufen weiter und melden sich auch
	if (!running) return timerEnd > now ? inTimer() : is('paused');
	if (done) return is('done', { count: '', step: 'Einheit beenden', detail: '' });
	if (rest) return is('rest', until(rest.until, rest.total));
	if (timerEnd) return inTimer();
	if (timer?.begun && timer.left > 0) return is('hold', { startedAt: 0, elapsed: Math.round(timer.left) });
	return is('run', step ? {} : { lead: '', step: 'Übung hinzufügen' });
}

/**
 * Was ist dran (rein)? Läuft eine Pause, ihr Ziel; läuft ein Timer noch, sein Schritt, auch wenn man woanders blättert
 * (in der Überzeit nur, solange man auf ihm steht); sonst der gezeigte Schritt mit dem nächsten Satz. `ask` = Hilfen der
 * Einheit: titleOf(step), nameOf(item), deviceOf(item), setsOf(item) (Arbeitssätze), setCount(item), off(item), secOf(item).
 * Von Pause und Timer gilt, was später begonnen hat: Wer den Ausdauer-Teil noch in der Wechselpause startet, sieht den
 * Timer. → { step, detail, stepNo, rest, timer, cardio }
 */
export function liveSubject({ s, steps = [], shown = null, ask, now = Date.now() }) {
	const timerOf = (it) => {
		const t = it.type === 'timer' && !s.checks?.[it.id] && !ask.off(it) ? s.timers?.[it.id] : null;
		return t && (t.since || t.runs?.length) ? { left: t.left, since: t.since || null, total: ask.secOf(it), begun: true } : null;
	};
	const left = (t) => t.since + t.left * 1000 - now;
	const hasRun = (x) => x.items.some((i) => { const t = timerOf(i); return t?.since && (x === shown || left(t) > 0); });
	const runs = shown && hasRun(shown) ? shown : steps.find(hasRun);
	let st = runs || shown, it = null, timer = st?.items.map(timerOf).find((t) => t?.since) || st?.items.map(timerOf).find(Boolean) || null;
	const rest = s.rest && !(timer?.since > s.rest.until - s.rest.total * 1000) ? s.rest : null;
	if (rest) {
		st = shown;
		const from = steps.find((x) => (s.rest.step ? x.id === s.rest.step : x.items.some((i) => i.id === s.rest.from)));
		if (from) {
			st = from;
			it = s.rest.step ? null : from.items.find((i) => i.id === s.rest.from);
			if (it && ask.off(it)) it = null;
		}
	}
	if (!st) return { step: '', detail: '', stepNo: 0, rest, timer: null, cardio: false };
	const items = st.items.filter((x) => !ask.off(x));
	const sets = items.filter((x) => x.type === 'sets');
	const cardio = st.kind === 'timer';
	const out = { step: ask.titleOf(st), detail: '', stepNo: steps.indexOf(st) + 1, rest, timer, cardio };
	if (!items.length) return { ...out, detail: 'heute weggelassen' };
	if (cardio) {
		const device = ask.deviceOf(items[0]);
		return device ? { ...out, step: device, detail: device === out.step ? '' : out.step } : out;
	}
	if (!sets.length) return out;
	const next = it || sets.find((x) => x.id === nextSet(sets, ask.setsOf)?.id) || sets.find((x) => ask.setsOf(x) < ask.setCount(x)); // „+ Satz“ nach dem letzten geplanten
	if (!next) return { ...out, detail: 'alle Sätze erledigt' };
	const n = ask.setCount(next);
	return { ...out, step: ask.nameOf(next), detail: `Satz ${Math.min(n, ask.setsOf(next) + 1)} von ${n}` };
}

const SAME = ['title', 'count', 'step', 'detail', 'mode', 'beganAt', 'endsAt', 'elapsed'];
/** Hat sich für die Anzeige etwas geändert? Eine um weniger als 2 s verschobene Laufzeit zählt nicht (Rundung). */
export function sameState(a, b) {
	if (!a || !b) return a === b;
	return SAME.every((k) => a[k] === b[k]) && Math.abs(a.startedAt - b.startedAt) < 2000;
}

/** Akzentfarbe aus dem berechneten `--primary` (beliebige CSS-Farbe) als #rrggbb; '' wenn nicht lesbar. */
export function cssToHex(value, doc = globalThis.document) {
	const v = String(value || '').trim();
	const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
	if (hex) return hex[1].length === 3 ? `#${[...hex[1]].map((c) => c + c).join('')}`.toLowerCase() : v.toLowerCase();
	const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(v);
	if (rgb) return `#${rgb.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`;
	// oklch() u. Ä.: der Browser rechnet über eine Zeichenfläche um
	try {
		const ctx = doc?.createElement?.('canvas')?.getContext?.('2d');
		if (!ctx || !v) return '';
		ctx.fillStyle = v;
		ctx.fillRect(0, 0, 1, 1);
		const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
		return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
	} catch { return ''; }
}

async function plugin() {
	if (globalThis.__tlLiveActivity) return globalThis.__tlLiveActivity;
	if (!hasPlugin('LiveActivity')) return null;
	return nativePlugin('LiveActivity');
}

let shown = null;
let sentHr = null;
let wanted = null;
let busy = false;

async function send({ state, zone, accent, session, force }) {
	const p = await plugin();
	if (!p) return false;
	const want = liveActivityEnabled() ? state : null;
	const hr = liveActivityHr();
	if (!force && sameState(want, shown) && hr === sentHr) return false;
	// gilt auch nach einem Fehler (in iOS ausgeschaltet, älter als 16.2): nicht im Takt der Uhr wieder versuchen
	shown = want;
	sentHr = force ? null : hr;
	try {
		if (!want) await p.end();
		else await p.update({ ...want, session, hr, zoneLow: zone?.[0] || 0, zoneHigh: zone?.[1] || 0, zoneText: ZONE_TEXT, accent: typeof accent === 'function' ? accent() : accent });
		return true;
	} catch { return false; }
}

/** Immer nur ein Aufruf zugleich, danach der jeweils neueste Stand: zwei überlappende würden zwei Aktivitäten starten. */
async function submit(next) {
	wanted = wanted?.force && !next.state ? { ...next, force: true } : next;
	if (busy) return false;
	busy = true;
	let done = false;
	try {
		while (wanted) {
			const w = wanted;
			wanted = null;
			done = await send(w);
		}
	} finally { busy = false; }
	return done;
}

/**
 * Zustand melden: startet, aktualisiert oder beendet die Aktivität. `session` = Kennung der Einheit (wischt man die
 * Aktivität weg, bleibt sie für diese Einheit weg), `zone` = Grenzen des Ausdauer-Pulses [von, bis] als Zahlen
 * (nur für den Zonentext am Gerät), `accent` = Akzentfarbe (Wert oder Funktion, die erst beim Senden rechnet). Fehler des
 * Moduls bleiben still: Die Einheit läuft ohne Live-Aktivität weiter.
 */
export const syncLiveActivity = (state, { zone = null, accent = '', session = '' } = {}) => submit({ state, zone, accent, session });

/** Start der App ohne laufende Einheit, Abmelden, Schalter aus, Einheit anderswo beendet: übrig Gebliebenes beenden. */
export async function endLiveActivity() {
	await submit({ state: null, force: true });
}

/** Darf iOS Live-Aktivitäten zeigen? → 'on' | 'off' (in den iOS-Einstellungen aus) | 'unsupported' (älter als iOS 16.2). */
export async function liveActivityStatus() {
	const p = await plugin();
	if (!p) return 'unsupported';
	try { return (await p.status()).state; } catch { return 'unsupported'; }
}
