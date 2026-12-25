// Live-Aktivität (iPhone-App, iOS-Phase 25. 12. 2026, Konzept studio-ios-p17.md 3.2): Die laufende Einheit auf dem
// Sperrbildschirm und in der Dynamic Island. Die Seite rechnet den Zustand (rein, `liveState`) und meldet ihn nur bei
// einer Änderung an das native Modul „LiveActivity“; die Countdowns zeichnet iOS selbst. Rein lokal, ohne Server.
// Der Sperrbildschirm ist für andere sichtbar: nur Routine, Schritt, Zeiten und – abschaltbar – der eigene Puls;
// nie Profil, Einschränkungen, Notizen, Körperdaten oder Tipps (liveActivity.test.js prüft Schlüssel und Importe).
import { isNative, hasPlugin } from './platform.js';

const ON = 'tl-live-activity';
const HR = 'tl-live-activity-hr';
export const TITLE_MAX = 40;
export const STEP_MAX = 60;
export const LABEL_MAX = 30;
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

/**
 * Zustand für die Live-Aktivität (rein). Eingabe ist, was die Einheit ohnehin kennt: `title` (Routine), `step`
 * (z. B. „Beinpresse · Satz 2/3“), `stepNo`/`stepCount`, `clock` ({ acc, since }), `rest` ({ until, total, next }),
 * `timer` (Timer des Schritts: { left, since, label, begun }; `begun` = schon einmal gestartet), `ended`.
 * → null (nichts zeigen) oder { title, step, mode, label, startedAt, endsAt, elapsed }:
 *   `mode` run | rest | timer | hold | paused · `startedAt` Beginn der Laufzeit (ms, schon um Pausen bereinigt) ·
 *   `endsAt` Ende von Pause bzw. Timer (ms) · `elapsed` Sekunden, nur wenn die Uhr steht.
 */
export function liveState({ title = '', step = '', stepNo = 0, stepCount = 0, clock = null, rest = null, timer = null, ended = null, now = Date.now() } = {}) {
	if (ended || !clock) return null;
	const acc = Math.max(0, Number(clock.acc) || 0);
	const running = !!clock.since;
	const elapsed = Math.round(acc + (running ? (now - clock.since) / 1000 : 0));
	const count = stepNo > 0 && stepCount > 0 ? `${stepNo}/${stepCount}` : '';
	const out = {
		title: cut(title, TITLE_MAX) || 'Einheit',
		step: cut([count, cut(step, STEP_MAX)].filter(Boolean).join(' · '), STEP_MAX),
		mode: 'run',
		label: '',
		startedAt: running ? Math.round(now - elapsed * 1000) : 0,
		endsAt: 0,
		elapsed: running ? 0 : elapsed
	};
	if (!running) return { ...out, mode: 'paused', label: 'Pausiert' };
	if (rest && rest.until > now) return { ...out, mode: 'rest', label: 'Pause', endsAt: Math.round(rest.until) };
	if (timer?.since) {
		const end = Math.round(timer.since + Math.max(0, Number(timer.left) || 0) * 1000);
		if (end > now) return { ...out, mode: 'timer', label: cut(timer.label || 'Timer', LABEL_MAX), endsAt: end };
	} else if (timer?.begun && timer.left > 0) {
		return { ...out, mode: 'hold', label: cut(`${timer.label || 'Timer'} angehalten`, LABEL_MAX) };
	}
	return out;
}

/** Hat sich für die Anzeige etwas geändert? Eine um weniger als 2 s verschobene Laufzeit zählt nicht (Rundung). */
export function sameState(a, b) {
	if (!a || !b) return a === b;
	return a.title === b.title && a.step === b.step && a.mode === b.mode && a.label === b.label && a.endsAt === b.endsAt
		&& a.elapsed === b.elapsed && Math.abs(a.startedAt - b.startedAt) < 2000;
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

let native = null;
async function plugin() {
	if (globalThis.__tlLiveActivity) return globalThis.__tlLiveActivity;
	if (!hasPlugin('LiveActivity')) return null;
	if (!native) {
		const { registerPlugin } = await import('@capacitor/core');
		native = registerPlugin('LiveActivity');
	}
	return native;
}

let shown = null;
let sentHr = null;

/**
 * Zustand melden: startet, aktualisiert oder beendet die Aktivität. `zone` = Grenzen des Ausdauer-Pulses [von, bis]
 * als Zahlen (nur für den Zonentext am Gerät), `accent` = Akzentfarbe (Wert oder Funktion, die erst beim Senden rechnet). Fehler des Moduls (z. B. in iOS abgeschaltet)
 * bleiben still: Die Einheit läuft ohne Live-Aktivität weiter.
 */
export async function syncLiveActivity(state, { zone = null, accent = '' } = {}) {
	const p = await plugin();
	if (!p) return false;
	const want = liveActivityEnabled() ? state : null;
	const hr = liveActivityHr();
	if (sameState(want, shown) && hr === sentHr) return false;
	try {
		if (!want) await p.end();
		else await p.update({ ...want, hr, zoneLow: zone?.[0] || 0, zoneHigh: zone?.[1] || 0, zoneText: ZONE_TEXT, accent: typeof accent === 'function' ? accent() : accent });
		shown = want;
		sentHr = hr;
		return true;
	} catch {
		// in iOS ausgeschaltet oder älter als 16.2: denselben Zustand nicht im Takt der Uhr wieder versuchen
		shown = want;
		sentHr = hr;
		return false;
	}
}

/** Beim Start der App ohne laufende Einheit und beim Abmelden: eine übrig gebliebene Aktivität beenden. */
export async function endLiveActivity() {
	shown = null;
	sentHr = null;
	const p = await plugin();
	if (!p) return;
	await p.end().catch(() => {});
}

/** Darf iOS Live-Aktivitäten zeigen? → 'on' | 'off' (in den iOS-Einstellungen aus) | 'unsupported' (älter als iOS 16.2). */
export async function liveActivityStatus() {
	const p = await plugin();
	if (!p) return 'unsupported';
	try { return (await p.status()).state; } catch { return 'unsupported'; }
}
