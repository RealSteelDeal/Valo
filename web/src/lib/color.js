// Farb-Engine (OKLCH, WCAG 2.2) – eine Quelle für den Token-Generator (scripts/tokens.mjs → src/tokens.css, über
// scripts/tokens/engine.mjs) und die eigenen Farben im Browser (Redesign R5, Konzept design.md 5): dieselben Regeln
// für Paletten zur Build-Zeit und für „Eigene Farbe“ zur Laufzeit. Rein bis auf die Rohwerte aus scripts/tokens/themes.mjs.
// Quellen: OKLab nach Björn Ottosson; relative Leuchtdichte und Kontrast nach WCAG 2.2 (SC 1.4.3 / 1.4.11).
import { THEMES, THEME_ORDER, SEMANTIC, COUNTDOWN } from '../../scripts/tokens/themes.mjs';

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

// ---------- Theme ableiten (Generator und eigene Farben) ----------

const NEAR_WHITE = [0.99, 0, 0];
/** Neutrale Flächen und Textfarben eines Themes im Modus, Text auf ≥ 7 bzw. ≥ 4,5 : 1 nachgeregelt (gemerkt, rein). */
const modes = new Map();
export function modeOf(t, m) {
	const key = `${t}|${m}`;
	if (!modes.has(key)) modes.set(key, Object.freeze(deriveMode(t, m)));
	return modes.get(key);
}
function deriveMode(t, m) {
	const s = THEMES[t][m], dark = m === 'dark', dir = dark ? 1 : -1;
	const surf = [s.bg, s.card, s.muted, s.raised];
	return {
		dark, bg: s.bg, card: s.card, muted: s.muted, raised: s.raised, softL: s.softL,
		fg: fitAgainst(s.fg, surf, 7, dir),
		mf: fitAgainst(s.mf, surf, 4.5, dir),
		border: s.border,
		control: fitAgainst(s.control, [s.bg, s.card, s.muted], 3, dir),
		// Schrift auf Farbflächen: hell zuerst Weiß, dann die eigene dunkle Schrift; dunkel der Hintergrund
		onPreferred: dark ? [s.bg, NEAR_WHITE] : [NEAR_WHITE, s.on || s.fg]
	};
}

/** Wählbare Rollen (Konzept 5.1). follow = „Wie Akzent“ möglich; inkMin = Mindestkontrast der Farbe als Text bzw. Linie. */
export const COLOR_ROLES = [
	{ id: 'accent', label: 'Akzent', hint: 'Knöpfe, Schalter, aktiver Tab, Fortschritt', inkMin: 4.5 },
	{ id: 'info', label: 'Hinweise', hint: 'Tipps, Info-Kästen, Info-Knopf', inkMin: 4.5, follow: true },
	{ id: 'icon', label: 'Icons', hint: 'Abschnitts-Icons, Kacheln, Listen', inkMin: 3, follow: true },
	{ id: 'chart', label: 'Diagramme', hint: 'Hauptreihe (Ausdauer, Verlauf), Supersatz A', inkMin: 3 }
];
const ROLE_IDS = COLOR_ROLES.map((r) => r.id);
const HEX = /^#[0-9a-f]{6}$/;
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/** Eine Wahl: Palettenfarbe (id), „Wie Akzent“ ('accent', nur Hinweise und Icons) oder eigene Farbe { custom: '#rrggbb' }. */
export function validChoice(t, roleId, v) {
	const role = COLOR_ROLES.find((r) => r.id === roleId);
	if (!has(THEMES, t) || !role) return false;
	if (typeof v === 'string') return (role.follow && v === 'accent') || THEMES[t].palette.some((p) => p.id === v);
	return !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.custom === 'string' && HEX.test(v.custom.toLowerCase());
}
export const isCustom = (v) => !!v && typeof v === 'object' && typeof v.custom === 'string';

/** Gespeicherte Farben ({ theme: { rolle: wahl } }) prüfen: nur gültige Wahl, die von der Vorgabe des Themes abweicht. */
export function normalizeColors(raw) {
	const out = {};
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
	for (const t of THEME_ORDER) {
		const c = raw[t];
		if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
		const keep = {};
		for (const r of ROLE_IDS) {
			const v = c[r];
			if (!validChoice(t, r, v)) continue;
			if (isCustom(v)) keep[r] = { custom: v.custom.toLowerCase() };
			else if (v !== THEMES[t].defaults[r]) keep[r] = v;
		}
		if (Object.keys(keep).length) out[t] = keep;
	}
	return out;
}

/** Vollständige Wahl eines Themes (Vorgaben ergänzt). */
export const choiceOf = (t, colors) => ({ ...THEMES[t].defaults, ...(colors || {}) });

/** Grundfarbe einer Wahl im Modus (Palette je Modus, eigene Farbe aus #rrggbb, „Wie Akzent“ über die Akzentwahl). */
export function baseColor(t, v, m, choice = THEMES[t].defaults) {
	if (v === 'accent') return baseColor(t, choice.accent, m, choice);
	if (isCustom(v)) return fromHex(v.custom);
	const p = THEMES[t].palette.find((x) => x.id === v);
	return p.c || p[m];
}

/** Rollen für deriveRoles: drei wählbare (Akzent, Hinweise, Icons) und die festen Semantikfarben (zone ohne Tönung). */
function roleInput(accent, info, icon) {
	const r = { primary: { c: accent }, info: { c: info }, icon: { c: icon, inkMin: 3 } };
	for (const k of Object.keys(SEMANTIC)) r[k] = { c: SEMANTIC[k].c, soft: k !== 'zone' };
	return r;
}

/** Diagrammreihen: Reihe 1 = Wahl; feste Reihen, die ihr zu ähnlich sind (ΔE_OK < 0,08), tauschen gegen eine Palettenfarbe. */
function chartBases(t, m, choice) {
	const th = THEMES[t], at = (id) => baseColor(t, id, m);
	const c1 = baseColor(t, choice.chart, m, choice);
	const bases = [c1, ...th.charts.slice(1).map(at)];
	for (let i = 1; i < bases.length; i++) {
		if (deltaE(bases[i], c1) >= 0.08) continue;
		// Ersatz: Standard-Reihe 1, sonst die erste Palettenfarbe, die keiner Reihe zu ähnlich ist
		const pool = [th.charts[0], ...th.palette.map((p) => p.id)].map(at);
		bases[i] = pool.find((c) => bases.every((b, j) => j === i || deltaE(c, b) >= 0.08)) || at(th.charts[0]);
	}
	return bases;
}

// Gemerkt je Theme, Modus und Wahl: Vorschau, Badge, Hinweise und Cache rechnen bei einer Wahl sonst je Modus mehrfach
const modeResults = new Map();
const MODE_CACHE = 24;
const choiceKey = (ch) => COLOR_ROLES.map((r) => (isCustom(ch[r.id]) ? ch[r.id].custom.toLowerCase() : ch[r.id])).join(',');
/** Alle Farben eines Themes im Modus für eine Wahl: Flächen, Rollen (Kreuzpaare), Fokusring, Diagrammreihen (gemerkt, nicht ändern). */
export function computeMode(t, m, choice = THEMES[t].defaults) {
	const ch = choiceOf(t, choice), key = `${t}|${m}|${choiceKey(ch)}`;
	const hit = modeResults.get(key);
	if (hit) return hit;
	const res = deriveModeColors(t, m, ch);
	if (modeResults.size >= MODE_CACHE) modeResults.delete(modeResults.keys().next().value);
	modeResults.set(key, res);
	return res;
}
function deriveModeColors(t, m, ch) {
	const md = modeOf(t, m), dir = md.dark ? 1 : -1, th = THEMES[t];
	const pick = (v) => baseColor(t, v, m, ch);
	// Jede -ink-Farbe wird gegen die Tönungen ALLER Rollen gesichert (Kreuzpaare, z. B. Link im Hinweis-Kasten).
	const r = deriveRoles(roleInput(pick(ch.accent), pick(ch.info), pick(ch.icon)), md);
	// Fokusring auch auf gedämpften und getönten Flächen (Segmente, RIR-Feld, Chips) ≥ 3 : 1
	const softs = Object.entries(r).filter(([k]) => k !== 'zone').map(([, x]) => x.soft);
	const ring = fitAgainst(th.ring, [md.bg, md.card, md.muted, md.raised, ...softs], 3, dir);
	const charts = chartBases(t, m, ch).map((c) => { const ink = fitAgainst(toGamut(c), [md.bg, md.card, md.muted], 3, dir); return { c: ink, on: onColor(ink, md.onPreferred) }; });
	return { md, r, ring, charts };
}

export const ROLE_TOKENS = {
	primary: ['--primary', '--primary-foreground', '--primary-ink', '--primary-soft'],
	info: ['--info', '--on-info', '--info-ink', '--info-soft'],
	icon: ['--icon-bg', '--on-icon', '--icon', '--icon-soft'],
	success: ['--success', '--on-success', '--success-ink', '--success-soft'],
	destructive: ['--destructive', '--destructive-foreground', '--destructive-ink', '--destructive-soft'],
	warning: ['--warning', '--on-warning', '--warning-ink', '--warning-soft'],
	record: ['--record', '--on-record', '--record-ink', '--record-soft']
};

/** Farb-Tokens eines Themes im Modus als { name: 'oklch(…)' } (Generator: Vorgaben; eigene Farben: die Wahl). */
export function colorTokens(t, m, choice) {
	const { md, r, ring, charts } = computeMode(t, m, choice);
	const f = fmt;
	const tok = {
		'--background': f(md.bg), '--foreground': f(md.fg), '--card': f(md.card), '--surface-raised': f(md.raised),
		'--muted': f(md.muted), '--muted-foreground': f(md.mf), '--heading': f(md.fg),
		'--border': f(md.border), '--control-border': f(md.control), '--ring': f(ring)
	};
	for (const [k, ids] of Object.entries(ROLE_TOKENS)) {
		const x = r[k];
		tok[ids[0]] = f(x.fill); tok[ids[1]] = f(x.on); tok[ids[2]] = f(x.ink); tok[ids[3]] = f(x.soft);
	}
	// Akzent auf der Umkehrfläche des Pausen-Panels (Fläche --foreground): „Weiter“ und Restzeit-Balken ≥ 3 : 1 gegen
	// sie, auch wenn --primary fast so dunkel bzw. hell ist wie die Schrift (Klar; Korrektur B4)
	const rest = fitAgainst(r.primary.fill, [md.fg], 3, md.dark ? -1 : 1);
	tok['--rest-accent'] = f(rest); tok['--on-rest-accent'] = f(onColor(rest, md.onPreferred));
	// Countdown-Stufen 1–3 (Ring, Zahl in Stufenfarbe ≥ 4,5 : 1 auf Karte und Grund) und für den Pausenbalken die hellen
	// Stufen auf eigener Spur (die Umkehrfläche wechselt je Modus, der Balken nicht)
	const dir = md.dark ? 1 : -1;
	(md.dark ? COUNTDOWN.dark : COUNTDOWN.light).forEach((c, i) => {
		tok[`--count-${i + 1}`] = f(toGamut(c));
		// Zahl in Stufenfarbe erst ab Stufe 2 (Stufe 1 zeigt die Zahl in --foreground)
		if (i > 0) tok[`--count-${i + 1}-ink`] = f(fitAgainst(toGamut(c), [md.card, md.bg], 4.5, dir));
		tok[`--count-${i + 1}-bright`] = f(toGamut(COUNTDOWN.dark[i]));
		tok[`--count-${i + 1}-on`] = f(onColor(toGamut(c), md.onPreferred));
	});
	tok['--count-track'] = md.dark ? 'oklch(0.32 0 0)' : 'oklch(0.36 0 0)';
	tok['--zone-below'] = f(r.zone.ink); tok['--zone-in'] = f(r.success.ink); tok['--zone-above'] = f(r.warning.ink);
	charts.forEach((c, i) => { tok[`--chart-${i + 1}`] = f(c.c); tok[`--on-chart-${i + 1}`] = f(c.on); });
	tok['--overlay'] = md.dark ? 'oklch(0 0 0 / 0.62)' : 'oklch(0.15 0.01 250 / 0.42)';
	// Schalterknopf in beiden Modi weiß, wie unter iOS
	tok['--switch-thumb'] = 'oklch(1 0 0)';
	// Glas der Tab-Leiste (Puls): Karte mit 90 % Deckkraft als fertige Farbe statt color-mix() (erst ab iOS 16.2)
	tok['--glass'] = `oklch(${+md.card[0].toFixed(3)} ${+md.card[1].toFixed(3)} ${+md.card[2].toFixed(1)} / 0.9)`;
	return tok;
}

// ---------- Eigene Farben (R5, Konzept 5.2 Schritt 7 und 5.3) ----------

/**
 * Swatch-Farbe einer Wahl als #rrggbb (Farbzeilen): Fläche der Rolle bzw. Diagrammlinie im Modus, nachgeregelt gegen die
 * Flächen des Themes. Ohne die Kreuzpaare der übrigen Rollen (bis zu 40 Swatches je Wechsel); die Tokens rechnet colorTokens.
 */
export function swatchHex(t, m, roleId, v, colors) {
	// Gemerkt je Theme, Modus, Rolle und aufgelöster Wahl (nur „Wie Akzent“ hängt an der übrigen Wahl): Die Farbzeilen
	// rechnen sonst bei jedem Öffnen und jeder Wahl etwa 40 Swatches neu.
	const ch = choiceOf(t, colors), r = v === 'accent' ? ch.accent : v;
	const key = `${t}|${m}|${roleId}|${isCustom(r) ? r.custom.toLowerCase() : r}`;
	const hit = swatches.get(key);
	if (hit) return hit;
	const md = modeOf(t, m), role = COLOR_ROLES.find((x) => x.id === roleId);
	const base = baseColor(t, r, m, ch);
	const c = roleId === 'chart' ? fitAgainst(toGamut(base), [md.bg, md.card, md.muted], 3, md.dark ? 1 : -1) : deriveRole(base, md, role.inkMin).fill;
	if (swatches.size >= SWATCH_CACHE) swatches.delete(swatches.keys().next().value);
	const hex = toHex(c);
	swatches.set(key, hex);
	return hex;
}
const swatches = new Map();
const SWATCH_CACHE = 400; // Paletten aller Themes × Modi × Rollen passen hinein, eigene Farben verdrängen nur die ältesten

/** Fläche bzw. Linie einer Rolle aus computeMode. */
const roleColor = (cm, roleId) => ({ accent: cm.r.primary.fill, info: cm.r.info.fill, icon: cm.r.icon.fill, chart: cm.charts[0].c })[roleId];

/**
 * Hinweise statt Sperre (nur für „Eigene Farbe“, die Palette ist geprüft): nachgeregelt (L um mehr als 0,02 verschoben),
 * zu nah an Erfolg/Fehler (ΔE_OK < 0,08) bzw. Warnung/Bestwert (< 0,05). Je Rolle; gleiche Ähnlichkeit in beiden Modi einmal.
 */
export function colorNotes(t, colors) {
	const ch = choiceOf(t, colors), notes = [];
	const own = COLOR_ROLES.filter((r) => isCustom(ch[r.id]));
	if (!own.length) return notes;
	for (const m of ['light', 'dark']) {
		const cm = computeMode(t, m, ch);
		for (const role of own) {
			const from = toGamut(fromHex(ch[role.id].custom)), to = roleColor(cm, role.id);
			if (Math.abs(to[0] - from[0]) > 0.02) notes.push({ role: role.id, kind: 'adjusted', mode: m, lighter: to[0] > from[0], from: toHex(from), to: toHex(to) });
			// Erfolg/Fehler und Warnung/Bestwert je eine Zeile; in beiden Modi ähnlich = einmal
			for (const group of [[['success', 0.08], ['destructive', 0.08]], [['warning', 0.05], ['record', 0.05]]]) {
				const near = group.filter(([k, min]) => deltaE(to, cm.r[k].fill) < min).map(([k]) => k);
				if (!near.length) continue;
				const n = notes.find((x) => x.role === role.id && x.kind === 'similar' && group.some(([k]) => x.targets.includes(k)));
				if (n) n.targets = group.map(([k]) => k).filter((k) => n.targets.includes(k) || near.includes(k));
				else notes.push({ role: role.id, kind: 'similar', targets: near });
			}
		}
	}
	return notes;
}

const SIMILAR = { success: 'Erledigt', destructive: 'Fehler', warning: 'Warnung', record: 'Bestwert' };
/** Text eines Hinweises (Konzept 5.2 Schritt 7). */
export function noteText(n) {
	if (n.kind === 'adjusted') return `Für gute Lesbarkeit im ${n.mode === 'dark' ? 'Dunkel' : 'Hell'}modus ${n.lighter ? 'heller' : 'dunkler'} angepasst.`;
	return `Ähnlich wie die Farbe für ${n.targets.map((k) => SIMILAR[k]).join(' und ')} – besser eine andere wählen.`;
}

/** Kleinster Textkontrast der wählbaren Rollen in fertigen Tokens (Kontrast-Badge der Vorschau, „AA · 5,2 : 1“). */
export function tokensContrast(tok) {
	const c = (a, b) => contrast(parseOklch(tok[a]), parseOklch(tok[b]));
	const pairs = [['--primary-foreground', '--primary'], ['--on-info', '--info'], ['--on-icon', '--icon-bg']];
	for (const ink of ['--primary-ink', '--info-ink']) for (const s of ['--background', '--card', '--muted', '--surface-raised']) pairs.push([ink, s]);
	return Math.min(...pairs.map(([a, b]) => c(a, b)));
}
/** Dasselbe für ein Theme, einen Modus und eine Wahl. */
export const textContrast = (t, m, colors) => tokensContrast(colorTokens(t, m, choiceOf(t, colors)));
/** „5,2 : 1“ – abgerundet, damit die Anzeige nie mehr verspricht, als gerechnet ist. */
export const ratioText = (x) => `${(Math.floor(x * 10) / 10).toFixed(1).replace('.', ',')} : 1`;

/** „oklch(L C H)“ → [L, C, H] (null, wenn es keine deckende oklch-Farbe ist). */
export function parseOklch(s) {
	const x = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(String(s).trim());
	return x ? [+x[1], +x[2], +x[3]] : null;
}

// Tokens, die in die Vorschau der Theme-Karten gehen (--pv-<theme>-…, wie scripts/tokens.mjs)
export const PREVIEW_COLORS = ['--background', '--card', '--foreground', '--muted-foreground', '--muted', '--primary', '--primary-foreground', '--primary-soft', '--border', '--icon'];
/** Theme mit Hervorhebungskarte als Umkehrfläche im Hellmodus (nur Studio, Konzept 3.1). */
export const HERO_THEME = THEME_ORDER[0];

/** Nur die Tokens, die eine Wahl gegenüber den Vorgaben ändert. */
const defaults = new Map();
function changed(t, m, ch) {
	const key = `${t}|${m}`;
	if (!defaults.has(key)) defaults.set(key, colorTokens(t, m));
	const own = colorTokens(t, m, ch), base = defaults.get(key);
	return Object.fromEntries(Object.entries(own).filter(([k, v]) => base[k] !== v));
}
const decl = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');

/**
 * Fertiger CSS-Text der eigenen Farben aller Themes für beide Modi (tl-appearance-css). Das Startskript fügt ihn vor dem
 * ersten Rendern ungeschichtet ein (gewinnt gegen @layer tokens) und rechnet nichts; data-mode ist dort immer aufgelöst.
 * Je Theme und Modus nur die geänderten Tokens; Studio dazu die Heute-Karte (Umkehrfläche mit den eigenen Dunkel-Werten)
 * und je Theme die Vorschau der Theme-Karten. Leer = keine eigenen Farben.
 */
export function appearanceCss(colors) {
	const norm = normalizeColors(colors);
	let css = '';
	for (const t of THEME_ORDER) {
		if (!norm[t]) continue;
		const ch = choiceOf(t, norm[t]);
		const L = changed(t, 'light', ch), D = changed(t, 'dark', ch);
		const sel = (m) => `:root[data-theme='${t}'][data-mode='${m}']`;
		if (Object.keys(L).length) css += `${sel('light')}{${decl(L)}}`;
		if (Object.keys(D).length) css += `${sel('dark')}{${decl(D)}}`;
		if (t === HERO_THEME && Object.keys(D).length) css += `${sel('light')} .tl-hero{${decl(D)}}`;
		for (const [m, o] of [['light', L], ['dark', D]]) {
			const pv = Object.fromEntries(PREVIEW_COLORS.filter((k) => o[k]).map((k) => [`--pv-${t}-${k.slice(2)}`, o[k]]));
			if (Object.keys(pv).length) css += `:root[data-mode='${m}']{${decl(pv)}}`;
		}
	}
	return css;
}
