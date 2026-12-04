// Farb-Engine (OKLCH, WCAG 2.2) für den Token-Generator (scripts/tokens.mjs → src/tokens.css).
// Die eigenen Farben (Redesign R5) leiten im Browser später mit derselben Logik ab.
// Quellen: OKLab nach Björn Ottosson; relative Leuchtdichte und Kontrast nach WCAG 2.2 (SC 1.4.3 / 1.4.11).
export const ALGO = 4; // 2: -ink gegen die Tönungen aller Rollen (Kreuzpaare); 3: Reserve 0,04 über dem Mindestwert; 4: Flächen auch gegen gedämpft/Sheet/Tönungen

export function toLinear(L, C, H) {
	const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const EPS = 1e-4;
export function inGamut(c) { return toLinear(c[0], c[1], c[2]).every((x) => x >= -EPS && x <= 1 + EPS); }

/** Chroma senken, bis die Farbe in sRGB liegt (Helligkeit und Ton bleiben). */
export function toGamut(c) {
	const L = c[0], C = c[1], H = c[2];
	if (inGamut([L, C, H])) return quant([L, C, H]);
	let lo = 0, hi = C;
	for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (inGamut([L, mid, H])) lo = mid; else hi = mid; }
	return quant([L, lo, H]);
}
/** Auf die Stellen von fmt() runden (L 3, C 3 abgerundet, H 1), damit geprüft wird, was im CSS steht. */
export function quant(c) { return [Math.round(c[0] * 1000) / 1000, Math.floor(c[1] * 1000 + 1e-9) / 1000, Math.round(c[2] * 10) / 10]; }

export function luminance(c) {
	const v = toLinear(c[0], c[1], c[2]).map((x) => Math.min(1, Math.max(0, x)));
	return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
export function contrast(x, y) {
	const a = luminance(x), b = luminance(y);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Gelbtöne werden beim Abdunkeln Richtung Bernstein gedreht, sonst wirken sie oliv. */
function hueAt(c, L) {
	const H = c[2];
	if (L >= c[0] || H < 70 || H > 115) return H;
	const t = Math.min(1, (c[0] - L) / 0.3);
	return H + (60 - H) * t;
}

/**
 * Helligkeit so nachregeln, dass die Farbe gegen ALLE Flächen mindestens `min` erreicht.
 * dir -1 = dunkler suchen (heller Modus), +1 = heller (dunkler Modus). Kleinste Änderung an L (Binärsuche).
 */
// Reserve über dem Mindestwert: CSS rundet oklch auf 3 Stellen, der Browser auf 8 Bit je Kanal; ohne Reserve misst ein gerenderter 4,50-Wert 4,49.
export const MARGIN = 0.04;
export function fitAgainst(color, surfaces, min, dir) {
	const at = (L) => toGamut([L, color[1], hueAt(color, L)]);
	const ok = (L) => { const c = at(L); return surfaces.every((s) => contrast(c, s) >= min + MARGIN); };
	if (ok(color[0])) return toGamut(color);
	let lo = color[0], hi = dir < 0 ? 0 : 1;
	if (!ok(hi)) return dir < 0 ? [0, 0, 0] : [1, 0, 0];
	for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
	return at(hi);
}

export const WHITE = [1, 0, 0], BLACK = [0, 0, 0];
/** Schrift auf einer Farbfläche: bevorzugte Theme-Schrift, falls ≥ 4,5, sonst Weiß oder Schwarz (eines erreicht immer ≥ 4,58). */
export function onColor(fill, preferred) {
	for (const p of preferred || []) if (contrast(p, fill) >= 4.5) return p;
	return contrast(WHITE, fill) >= contrast(BLACK, fill) ? WHITE : BLACK;
}

/** Getönte Fläche einer Rolle (Icon-Kachel, Hinweisbox, gewählter Chip). */
export function softOf(c, mode) {
	return mode.dark ? toGamut([mode.softL, Math.min(c[1] * 0.35, 0.06), c[2]]) : toGamut([mode.softL, Math.min(c[1] * 0.25, 0.04), c[2]]);
}

/**
 * Aus einer gewählten Farbe die Tokens eines Modus ableiten.
 * mode: { dark, bg, card, muted, raised, softL, onPreferred: [...] }
 * inkMin: 4,5 für Text in der Farbe, 3 für Icons und Diagrammlinien.
 * softs: getönte Flächen ANDERER Rollen, auf denen diese Farbe auch als Text/Link stehen kann (Callout, Bestwert-Feld …).
 */
export function deriveRole(chosen, mode, inkMin = 4.5, softs = []) {
	const dir = mode.dark ? +1 : -1;
	const base = toGamut(chosen);
	// Fläche ≥ 3 : 1 gegen alle Flächen, auf denen ein Bedienelement stehen kann: Hintergrund, Karte, gedämpft, Sheet, Tönungen (Befund F5)
	const fill = fitAgainst(base, [mode.bg, mode.card, mode.muted, mode.raised, ...softs], 3, dir);
	const soft = softOf(fill, mode);
	const ink = fitAgainst(base, [mode.bg, mode.card, mode.muted, mode.raised, soft, ...softs], inkMin, dir);
	return { fill, on: onColor(fill, mode.onPreferred), ink, soft };
}

/**
 * Alle Rollen eines Modus zusammen ableiten: erst Flächen und Tönungen (hängen nur von der eigenen Farbe ab),
 * dann jede -ink-Farbe gegen ALLE Flächen und ALLE -soft-Flächen aller Rollen (Kreuzpaare, z. B. Link im Hinweis-Callout).
 * roles: { name: { c: [L, C, H], inkMin?: 4.5, soft?: true } } – soft: false = Rolle hat keine getönte Fläche als Token.
 */
export function deriveRoles(roles, mode) {
	// Flächen hängen von den Tönungen ab und umgekehrt: wiederholen, bis die Tönungen stehen (in der Regel 2–3 Durchläufe).
	let softs = [], out = {};
	for (let pass = 0; pass < 6; pass++) {
		const next = [];
		out = {};
		for (const [k, r] of Object.entries(roles)) {
			const x = deriveRole(r.c, mode, r.inkMin || 4.5, softs);
			out[k] = x;
			if (r.soft !== false) next.push(x.soft);
		}
		const same = next.length === softs.length && next.every((c, i) => c.every((v, j) => v === softs[i][j]));
		softs = next;
		if (same) break;
	}
	return out;
}

/** Abstand in OKLab (ΔE_OK). */
export function deltaE(x, y) {
	const ab = (c) => [c[0], c[1] * Math.cos((c[2] * Math.PI) / 180), c[1] * Math.sin((c[2] * Math.PI) / 180)];
	const p = ab(x), q = ab(y);
	return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export function fmt(c) { return `oklch(${+c[0].toFixed(3)} ${+c[1].toFixed(3)} ${+c[2].toFixed(1)})`; }
export function toHex(c) {
	const enc = (x) => { x = Math.min(1, Math.max(0, x)); const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); };
	const v = toLinear(c[0], c[1], c[2]);
	return '#' + v.map(enc).join('');
}
/** #rrggbb → OKLCH */
export function fromHex(hex) {
	const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
	if (!m) return null;
	const n = parseInt(m[1], 16);
	const lin = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
	const [r, g, b] = lin;
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const L = 0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s;
	const A = 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s;
	const B = 0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s;
	const C = Math.hypot(A, B);
	let H = (Math.atan2(B, A) * 180) / Math.PI; if (H < 0) H += 360;
	return [L, C < 1e-4 ? 0 : C, C < 1e-4 ? 0 : H];
}
