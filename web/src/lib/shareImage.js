// Teilen-Bild auf dem Gerät zeichnen: Farben und Schriften des aktuellen Themes, Canvas, PNG-Datei. Gemeinsam für
// ShareSheet (Einheit, Bestwert) und PlanShareSheet (Wochenplan, Routine); vorher in beiden gleich ausgeschrieben
// (Code-Review 23. 12. 2026, BAUST-16).
import { drawCard, CARD_W, CARD_H } from './shareCard.js';

/** Hinweis der Teilen-Sheets, wenn das Bild nicht entsteht (die Hauptaktion bleibt dann gesperrt). */
export const IMAGE_FAILED = 'Das Bild ließ sich nicht erstellen. Schließ das Fenster und versuch es noch einmal.';

/** Farben aus den Tokens des aktuellen Themes und Modus (inkl. eigener Farben) als sRGB für das Canvas. */
async function cardColors() {
	const { parseOklch, toHex } = await import('./color.js');
	const cs = getComputedStyle(document.documentElement);
	const get = (v) => { const raw = cs.getPropertyValue(v).trim(); const c = parseOklch(raw); return c ? toHex(c) : raw; };
	return { bg: get('--background'), card: get('--card'), fg: get('--foreground'), muted: get('--muted-foreground'), primary: get('--primary'), record: get('--record-ink'), line: get('--border') };
}
const fontOf = (v, fallback) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fallback;

/**
 * Zeichnet die Karte und liefert sie als PNG-Datei (oder null).
 * `layoutOf(measure, fonts)` liefert das Layout für `drawCard`; `preload(heading, sans)` nennt die Schriftschnitte,
 * die vor dem Messen geladen sein müssen.
 */
export async function renderShareImage({ layoutOf, preload, name }) {
	const heading = fontOf('--font-heading', 'sans-serif');
	const sans = fontOf('--font-sans', 'sans-serif');
	await Promise.all(preload(heading, sans).map((f) => Promise.resolve(document.fonts?.load?.(f)).catch(() => {})));
	const canvas = document.createElement('canvas');
	canvas.width = CARD_W;
	canvas.height = CARD_H;
	const ctx = canvas.getContext('2d');
	const measure = (t, f) => { ctx.font = f; return ctx.measureText(t).width; };
	drawCard(ctx, layoutOf(measure, { heading, sans }), await cardColors());
	const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
	return blob ? new File([blob], name, { type: 'image/png' }) : null;
}
