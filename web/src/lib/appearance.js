// Darstellung (Redesign R3): Modus Automatisch | Hell | Dunkel als Gerätedaten (tl-appearance, in DEVICE_KEYS von
// account.js; Konzept 15.5). Angewendet wird über das Startskript (appearanceBoot.js, window.__tlAppearance), damit
// Startskript und Einstellungen dieselbe Regel nutzen; in der iPhone-App zusätzlich über das native Plugin
// „Appearance“ (Statusleiste, Tastatur, Datums-Räder, Hintergrund der WebView).
import { isNative } from './platform.js';
import { THEME_COLORS } from './appearanceBoot.js';

export const APPEARANCE_KEY = 'tl-appearance';
export const MODES = ['auto', 'light', 'dark'];
export const MODE_CHOICES = [
	{ key: 'auto', label: 'Automatisch' },
	{ key: 'light', label: 'Hell' },
	{ key: 'dark', label: 'Dunkel' }
];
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

/** Modus wählen: speichert auf dem Gerät und wirkt sofort; gibt den aufgelösten Modus zurück. */
export function setMode(mode) {
	const next = normalizeAppearance({ ...readAppearance(), mode });
	try { storage()?.setItem(APPEARANCE_KEY, JSON.stringify(next)); } catch { /* privat: gilt bis zum Neuladen */ }
	let resolved;
	const boot = globalThis.__tlAppearance;
	if (boot?.set) resolved = boot.set(next.mode);
	else {
		resolved = next.mode === 'auto' ? (systemDark() ? 'dark' : 'light') : next.mode;
		globalThis.document?.documentElement?.setAttribute('data-mode', resolved);
	}
	applyNative(next).catch(() => {});
	return resolved;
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

/** Kurzfassung für Einstellungen: „Automatisch (gerade hell)“, „Hell“, „Dunkel“. */
export function modeSummary(pref, resolved) {
	if (pref === 'light') return 'Hell';
	if (pref === 'dark') return 'Dunkel';
	return `Automatisch (gerade ${resolved === 'dark' ? 'dunkel' : 'hell'})`;
}
