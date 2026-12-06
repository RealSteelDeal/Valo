// Darstellung (Redesign R3/R4): Theme Studio | Puls | Klar und Modus Automatisch | Hell | Dunkel als Gerätedaten (tl-appearance, in DEVICE_KEYS von
// account.js; Konzept 15.5). Angewendet wird über das Startskript (appearanceBoot.js, window.__tlAppearance), damit
// Startskript und Einstellungen dieselbe Regel nutzen; in der iPhone-App zusätzlich über das native Plugin
// „Appearance“ (Statusleiste, Tastatur, Datums-Räder, Hintergrund der WebView).
import { isNative } from './platform.js';
import { THEME_COLORS } from './appearanceBoot.js';
import { canViewTransition, circleRadius, EASE_IN_OUT, reducedMotion } from './motion.js';

export const APPEARANCE_KEY = 'tl-appearance';
export const MODES = ['auto', 'light', 'dark'];
export const MODE_CHOICES = [
	{ key: 'auto', label: 'Automatisch' },
	{ key: 'light', label: 'Hell' },
	{ key: 'dark', label: 'Dunkel' }
];
// Theme-Karten (R4, Konzept 5.3): Name und Kurzbeschreibung; Reihenfolge = Standard zuerst (Studio, Konzept 18.2)
export const THEME_CHOICES = [
	{ key: 'studio', label: 'Studio', hint: 'Kraftvoll, breite Versal-Überschriften, eckig' },
	{ key: 'puls', label: 'Puls', hint: 'Modern, rund, große Zahlen' },
	{ key: 'klar', label: 'Klar', hint: 'Schlicht, ruhig, feine Linien' }
];
export const THEMES = THEME_CHOICES.map((c) => c.key);
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

function storage() {
	try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** { v: 1, theme, mode, … } – unbekannte Felder (z. B. die Farben ab R5) bleiben erhalten. */
export function normalizeAppearance(raw) {
	const a = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
	return { ...a, v: 1, theme: has(THEME_COLORS, a.theme) ? a.theme : 'studio', mode: MODES.includes(a.mode) ? a.mode : 'auto' };
}

export function readAppearance() {
	let raw = null;
	try { raw = JSON.parse(storage()?.getItem(APPEARANCE_KEY) ?? 'null'); } catch { /* defekt = Vorgabe */ }
	return normalizeAppearance(raw);
}

/** Gewählter Modus: auto | light | dark. */
export function modePref() {
	const p = globalThis.__tlAppearance?.pref?.();
	return MODES.includes(p) ? p : readAppearance().mode;
}

const systemDark = () => {
	try { return !!globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches; } catch { return false; }
};

/** Gewähltes Theme: studio | puls | klar. */
export function themePref() {
	const t = globalThis.__tlAppearance?.theme?.();
	return THEMES.includes(t) ? t : readAppearance().theme;
}

/** Aufgelöster Modus (light | dark), wie er gerade am <html> steht. */
export function resolvedMode() {
	const m = globalThis.document?.documentElement?.getAttribute('data-mode');
	if (m === 'light' || m === 'dark') return m;
	const p = modePref();
	return p === 'auto' ? (systemDark() ? 'dark' : 'light') : p;
}

/** Hex der Browserleiste je Theme und aufgelöstem Modus (Tabelle 4.3). */
export function themeColor(theme, mode) {
	return (THEME_COLORS[theme] ?? THEME_COLORS.studio)[mode === 'dark' ? 'dark' : 'light'];
}

/** Theme und Modus am <html> anwenden (über das Startskript, sonst selbst); gibt den aufgelösten Modus zurück. */
function applyWeb(mode, theme) {
	const boot = globalThis.__tlAppearance;
	if (boot?.set) return boot.set(mode, theme);
	const resolved = mode === 'auto' ? (systemDark() ? 'dark' : 'light') : mode;
	const root = globalThis.document?.documentElement;
	if (theme) root?.setAttribute('data-theme', theme);
	root?.setAttribute('data-mode', resolved);
	return resolved;
}

// F1 c: Ort des letzten Tipps (für den Kreis beim Wechsel hell/dunkel); älter als 2 s zählt nicht (G).
let lastTap = null;
if (typeof globalThis.addEventListener === 'function') {
	globalThis.addEventListener('pointerdown', (e) => { lastTap = { x: e.clientX, y: e.clientY, t: Date.now() }; }, { capture: true, passive: true });
}

/** Ausgangspunkt des Kreises: der letzte Tipp, sonst die Mitte des fokussierten Elements (Tastatur), sonst keiner. */
export function themeOrigin(now = Date.now()) {
	if (lastTap && now - lastTap.t < 2000) return { x: lastTap.x, y: lastTap.y };
	const r = globalThis.document?.activeElement?.getBoundingClientRect?.();
	return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}

/**
 * F1 c: Wechsel hell/dunkel als Kreis vom Tipp-Punkt (View Transition, clip-path des neuen Bilds, 550 ms). Sofort,
 * wenn der Modus gleich bleibt, ohne View Transitions (vor iOS 18), bei „Bewegung reduzieren“ und ohne Ausgangspunkt;
 * ein Systemwechsel unter „Automatisch“ läuft nie hierüber (Startskript, sofort).
 */
// Der Wechsel einer View Transition steht erst in ihrem Update-Callback (nächster Frame) am <html>. Zwei schnelle Wechsel
// (Pfeiltasten, Doppeltipp) dürfen sich deshalb nicht am alten Stand messen, und ein noch ausstehender Callback
// wendet immer die zuletzt gewählte Darstellung an statt seiner eigenen. Verglichen wird „Theme|Modus“ (R4: auch ein
// Theme-Wechsel läuft als Kreis).
let wanted = null;
let pendingTo = null;
// Läuft der Kreis noch, wechselt ein weiterer Wechsel ohne neuen Kreis: Chromium stürzt ab, wenn eine zweite View
// Transition startet, während die Clip-Path-Animation der ersten auf ::view-transition-new läuft (R4, E2E).
let running = null;

function applyWithCircle(next, resolved) {
	const doc = globalThis.document;
	const root = doc?.documentElement;
	wanted = next;
	const target = `${next.theme}|${resolved}`;
	const from = pendingTo ?? `${root?.getAttribute('data-theme') || 'studio'}|${root?.getAttribute('data-mode')}`;
	const at = themeOrigin();
	if (pendingTo) pendingTo = target;
	if (!root || from === target || !at || !canViewTransition() || reducedMotion()) return applyWeb(next.mode, next.theme);
	if (running) {
		// Der Callback der laufenden steht noch aus: er wendet `wanted` an. Sonst gleich anwenden.
		if (pendingTo) { pendingTo = target; return resolved; }
		return applyWeb(next.mode, next.theme);
	}
	root.dataset.vt = 'theme';
	pendingTo = target;
	try {
		const vt = doc.startViewTransition(() => { pendingTo = null; applyWeb(wanted.mode, wanted.theme); });
		running = vt;
		vt.ready.then(() => {
			const r = circleRadius(at.x, at.y, innerWidth, innerHeight);
			root.animate({ clipPath: [`circle(0px at ${at.x}px ${at.y}px)`, `circle(${r}px at ${at.x}px ${at.y}px)`] }, { duration: 550, easing: EASE_IN_OUT, pseudoElement: '::view-transition-new(root)' });
		}).catch(() => {});
		const done = () => { if (running === vt) running = null; if (root.dataset.vt === 'theme') delete root.dataset.vt; };
		vt.finished.then(done, done);
	} catch {
		pendingTo = null;
		delete root.dataset.vt;
		applyWeb(next.mode, next.theme);
	}
	return resolved;
}

/** Darstellung speichern und anwenden (Modus und/oder Theme); gibt den aufgelösten Modus zurück. */
function change(patch) {
	const next = normalizeAppearance({ ...readAppearance(), ...patch });
	try { storage()?.setItem(APPEARANCE_KEY, JSON.stringify(next)); } catch { /* privat: gilt bis zum Neuladen */ }
	const target = next.mode === 'auto' ? (systemDark() ? 'dark' : 'light') : next.mode;
	const resolved = applyWithCircle(next, target);
	// iPhone-App: Bis das Plugin den erzwungenen Stil aufgehoben hat, meldet prefers-color-scheme im WKWebView noch den
	// vorigen Modus. „Automatisch“ daher nach dem nativen Rückweg (löst erst nach apply auf dem Main-Thread auf) noch
	// einmal auflösen, statt sich allein auf ein change-Ereignis der MediaQueryList zu verlassen.
	applyNative(next)
		.then((ok) => { if (ok && next.mode === 'auto' && modePref() === 'auto') applyWeb('auto', themePref()); })
		.catch(() => {});
	return resolved;
}

/** Modus wählen: speichert auf dem Gerät und wirkt sofort (mit Kreis im nächsten Frame); gibt den aufgelösten Modus zurück. */
export function setMode(mode) {
	return change({ mode });
}

/** Theme wählen (R4): speichert auf dem Gerät (tl-appearance.theme) und wirkt sofort wie setMode. */
export function setTheme(theme) {
	return change({ theme: THEMES.includes(theme) ? theme : 'studio' });
}

let plugin;
// Nur laden, wenn die App das Plugin mitbringt (Kopfzeilen der nativen Plugins, vor @capacitor/core gesetzt):
// So bleibt @capacitor/core beim Start ungeladen, wo es nichts zu tun gibt.
const nativeAvailable = () => {
	const cap = globalThis.Capacitor;
	return !!(cap?.PluginHeaders?.some?.((h) => h?.name === 'Appearance') || cap?.isPluginAvailable?.('Appearance'));
};
async function nativePlugin() {
	if (globalThis.__tlAppearancePlugin) return globalThis.__tlAppearancePlugin; // Test-Hook
	if (!isNative() || !nativeAvailable()) return null;
	if (!plugin) {
		const { registerPlugin } = await import('@capacitor/core');
		plugin = registerPlugin('Appearance');
	}
	return plugin;
}

/**
 * iPhone-App: Modus und Hintergrundfarben an das native Plugin. Es setzt overrideUserInterfaceStyle und merkt sich
 * die Wahl für den nächsten Start (vor dem Laden der Web-App). false, wenn nicht in der App oder ohne Plugin.
 */
export async function applyNative(a = readAppearance()) {
	try {
		const p = await nativePlugin();
		if (!p) return false;
		const c = THEME_COLORS[a.theme] ?? THEME_COLORS.studio;
		await p.set({ mode: a.mode, light: c.light, dark: c.dark });
		return true;
	} catch {
		return false; // älterer App-Stand ohne Plugin: nur die Web-Darstellung wechselt
	}
}

/** Kurzfassung für Einstellungen: „Studio · Automatisch (gerade hell)“. */
export function appearanceSummary(theme, pref, resolved) {
	const t = THEME_CHOICES.find((c) => c.key === theme) ?? THEME_CHOICES[0];
	return `${t.label} · ${modeSummary(pref, resolved)}`;
}

/** Kurzfassung des Modus: „Automatisch (gerade hell)“, „Hell“, „Dunkel“. */
export function modeSummary(pref, resolved) {
	if (pref === 'light') return 'Hell';
	if (pref === 'dark') return 'Dunkel';
	return `Automatisch (gerade ${resolved === 'dark' ? 'dunkel' : 'hell'})`;
}
