// Token-Generator (Redesign R1): leitet aus den Rohwerten (scripts/tokens/themes.mjs, Ebene 1) die semantischen
// Farb-Tokens (Ebene 2) ab und schreibt src/tokens.css. Jede Rolle ist ein Vierer: Fläche, Schrift auf der Fläche,
// Text/Icon in der Farbe, getönte Fläche – eine einzelne Farbe kann nicht alles drei mit ausreichendem Kontrast sein.
// Aufruf: npm run tokens (schreibt) bzw. node scripts/tokens.mjs --check (bricht ab, wenn die Datei veraltet ist).
// Komponenten-Tokens (Ebene 3: Schrift, Formen, seit R2) kommen aus FORM/COMMON; die Hervorhebungskarte (.tl-hero)
// ist im Hellmodus eine Umkehrfläche mit den Dunkel-Tokens (Konzept 3.1).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as E from './tokens/engine.mjs';
import { THEMES, THEME_ORDER, SEMANTIC, SHADOW, FORM, COMMON } from './tokens/themes.mjs';

/** Standard-Theme (Konzept 18.2); gilt ohne data-theme am <html>, z. B. ohne JS. */
export const THEME = THEME_ORDER[0];
export { THEME_ORDER };
export const OUT = fileURLToPath(new URL('../src/tokens.css', import.meta.url));
const WHITE = [0.99, 0, 0];

export function modeOf(t, m) {
	const s = THEMES[t][m], dark = m === 'dark', dir = dark ? 1 : -1;
	const surf = [s.bg, s.card, s.muted, s.raised];
	return {
		dark, bg: s.bg, card: s.card, muted: s.muted, raised: s.raised, softL: s.softL,
		fg: E.fitAgainst(s.fg, surf, 7, dir),
		mf: E.fitAgainst(s.mf, surf, 4.5, dir),
		border: s.border,
		control: E.fitAgainst(s.control, [s.bg, s.card, s.muted], 3, dir),
		// Schrift auf Farbflächen: hell zuerst Weiß, dann die eigene dunkle Schrift; dunkel der Hintergrund
		onPreferred: dark ? [s.bg, WHITE] : [WHITE, s.on || s.fg]
	};
}

const colorOf = (t, id, m) => { const p = THEMES[t].palette.find((x) => x.id === id); return p.c || p[m]; };

/** Rollen für E.deriveRoles: drei wählbare (Akzent, Hinweise, Icons) und die festen Semantikfarben (zone ohne Tönung). */
function roleInput(accent, info, icon) {
	const r = { primary: { c: accent }, info: { c: info }, icon: { c: icon, inkMin: 3 } };
	for (const k of Object.keys(SEMANTIC)) r[k] = { c: SEMANTIC[k].c, soft: k !== 'zone' };
	return r;
}

export function computeMode(t, m, choice = THEMES[t].defaults) {
	const md = modeOf(t, m), dir = md.dark ? 1 : -1, th = THEMES[t];
	const pick = (v) => (v === 'accent' ? colorOf(t, choice.accent, m) : colorOf(t, v, m));
	// Jede -ink-Farbe wird gegen die Tönungen ALLER Rollen gesichert (Kreuzpaare, z. B. Link im Hinweis-Kasten).
	const r = E.deriveRoles(roleInput(pick(choice.accent), pick(choice.info), pick(choice.icon)), md);
	// Fokusring auch auf gedämpften und getönten Flächen (Segmente, RIR-Feld, Chips) ≥ 3 : 1
	const softs = Object.entries(r).filter(([k]) => k !== 'zone').map(([, x]) => x.soft);
	const ring = E.fitAgainst(th.ring, [md.bg, md.card, md.muted, md.raised, ...softs], 3, dir);
	const c1 = pick(choice.chart);
	const bases = [c1, ...th.charts.slice(1).map((id) => colorOf(t, id, m))];
	for (let i = 1; i < bases.length; i++) if (E.deltaE(bases[i], c1) < 0.08) bases[i] = colorOf(t, th.charts[0], m);
	const charts = bases.map((c) => { const ink = E.fitAgainst(E.toGamut(c), [md.bg, md.card, md.muted], 3, dir); return { c: ink, on: E.onColor(ink, md.onPreferred) }; });
	return { md, r, ring, charts };
}

const ROLES = {
	primary: ['--primary', '--primary-foreground', '--primary-ink', '--primary-soft'],
	info: ['--info', '--on-info', '--info-ink', '--info-soft'],
	icon: ['--icon-bg', '--on-icon', '--icon', '--icon-soft'],
	success: ['--success', '--on-success', '--success-ink', '--success-soft'],
	destructive: ['--destructive', '--destructive-foreground', '--destructive-ink', '--destructive-soft'],
	warning: ['--warning', '--on-warning', '--warning-ink', '--warning-soft'],
	record: ['--record', '--on-record', '--record-ink', '--record-soft']
};

/** Farb-Tokens eines Modus als { name: 'oklch(…)' }. */
export function colorTokens(t, m) {
	const { md, r, ring, charts } = computeMode(t, m);
	const f = E.fmt;
	const tok = {
		'--background': f(md.bg), '--foreground': f(md.fg), '--card': f(md.card), '--surface-raised': f(md.raised),
		'--muted': f(md.muted), '--muted-foreground': f(md.mf), '--heading': f(md.fg),
		'--border': f(md.border), '--control-border': f(md.control), '--ring': f(ring)
	};
	for (const [k, ids] of Object.entries(ROLES)) {
		const x = r[k];
		tok[ids[0]] = f(x.fill); tok[ids[1]] = f(x.on); tok[ids[2]] = f(x.ink); tok[ids[3]] = f(x.soft);
	}
	tok['--zone-below'] = f(r.zone.ink); tok['--zone-in'] = f(r.success.ink); tok['--zone-above'] = f(r.warning.ink);
	charts.forEach((c, i) => { tok[`--chart-${i + 1}`] = f(c.c); tok[`--on-chart-${i + 1}`] = f(c.on); });
	tok['--overlay'] = md.dark ? 'oklch(0 0 0 / 0.62)' : 'oklch(0.15 0.01 250 / 0.42)';
	// Schalterknopf in beiden Modi weiß, wie unter iOS
	tok['--switch-thumb'] = 'oklch(1 0 0)';
	// Glas der Tab-Leiste (Puls): Karte mit 90 % Deckkraft als fertige Farbe statt color-mix() (erst ab iOS 16.2)
	tok['--glass'] = `oklch(${+md.card[0].toFixed(3)} ${+md.card[1].toFixed(3)} ${+md.card[2].toFixed(1)} / 0.9)`;
	return tok;
}

/** Hex des Seitenhintergrunds je Modus (theme-color über das Startskript, Manifest). */
export function backgroundHex(t = THEME) {
	return { light: E.toHex(THEMES[t].light.bg), dark: E.toHex(THEMES[t].dark.bg) };
}

// Verweise auf Ebene-2-Tokens: shadcn-Namen, Rollen einzelner Bausteine und die Altnamen der Seiten-Styles.
export const ALIAS = {
	'--card-foreground': 'var(--foreground)', '--popover': 'var(--surface-raised)', '--popover-foreground': 'var(--foreground)',
	'--secondary': 'var(--muted)', '--secondary-foreground': 'var(--foreground)', '--accent': 'var(--muted)', '--accent-foreground': 'var(--foreground)',
	'--input': 'var(--control-border)', '--on-primary': 'var(--primary-foreground)', '--on-destructive': 'var(--destructive-foreground)',
	'--chart-grid': 'var(--border)', '--chart-trend': 'var(--muted-foreground)', '--switch-track-off': 'var(--control-border)', '--switch-track-on': 'var(--primary)',
	'--group-a': 'var(--chart-1)', '--group-b': 'var(--chart-2)', '--group-c': 'var(--chart-3)', '--group-d': 'var(--chart-4)',
	'--on-group-a': 'var(--on-chart-1)', '--on-group-b': 'var(--on-chart-2)', '--on-group-c': 'var(--on-chart-3)', '--on-group-d': 'var(--on-chart-4)',
	'/* Altnamen (Übergang, neue Styles nutzen die Namen oben) */': '',
	'--bg': 'var(--background)', '--ink': 'var(--foreground)', '--mute': 'var(--muted-foreground)', '--line': 'var(--border)', '--soft': 'var(--muted)',
	'--c-line': 'var(--chart-1)', '--c-z2': 'var(--chart-1)', '--c-warm': 'var(--chart-2)',
	'--disp': 'var(--font-display)'
};

const block = (sel, obj, ind = '\t') =>
	`${ind}${sel} {\n${Object.entries(obj).map(([k, v]) => (k.startsWith('/*') ? `${ind}\t${k}` : `${ind}\t${k}: ${v};`)).join('\n')}\n${ind}}`;

/** Verweise (var(…)) werden dort aufgelöst, wo sie stehen: In der Umkehrfläche müssen sie neu stehen. */
const refs = (obj) => Object.fromEntries(Object.entries(obj).filter(([k, v]) => !k.startsWith('/*') && v.includes('var(')));

// Modus (Redesign R3, Konzept 15.2): Das Startskript (lib/appearanceBoot.js) setzt `data-mode` auf den aufgelösten
// Modus (light|dark). Ohne Attribut bzw. mit `auto` gilt das System (prefers-color-scheme, Rückfall ohne JS).
// Theme (R4, Konzept 15.2): `data-theme` am <html> wählt Puls bzw. Klar; Studio gilt ohne Attribut. Die Blöcke eines
// gewählten Themes stehen hinter denen von Studio und sind mindestens gleich spezifisch, gewinnen also.
/** Selektor eines Themes am <html>, optional mit Zusatz (z. B. Modus). */
export const rootOf = (t, extra = '') => (t === THEME ? `:root${extra}` : `:root[data-theme='${t}']${extra}`);
export const darkForced = (t) => rootOf(t, "[data-mode='dark']");
export const darkSystem = (t) => rootOf(t, ":not([data-mode='light'])");
// Hervorhebungskarte als Umkehrfläche gibt es nur in Studio (Konzept 3.1); sie gilt nicht, wenn ein anderes Theme gewählt ist.
const OTHERS = THEME_ORDER.filter((x) => x !== THEME).map((x) => `[data-theme='${x}']`).join(', ');
export const HERO_FORCED = `:root:not(${OTHERS})[data-mode='light'] .tl-hero`;
export const HERO_SYSTEM = `:root:not(${OTHERS}):not([data-mode='dark']) .tl-hero`;

// Mini-Vorschau der Theme-Karten (Einstellungen → Darstellung): je Theme die Farben des aufgelösten Modus und seine
// Schrift und Form als eigene Tokens, unabhängig vom gewählten Theme (fertige Werte, keine Verweise).
const PREVIEW_COLORS = ['--background', '--card', '--foreground', '--muted-foreground', '--muted', '--primary', '--primary-foreground', '--primary-soft', '--border', '--icon'];
const PREVIEW_FORM = ['--font-heading', '--heading-weight', '--heading-case', '--card-radius', '--btn-radius', '--card-border-width'];
const pv = (t, k) => `--pv-${t}-${k.slice(2)}`;
export function previewTokens(m) {
	const out = {};
	for (const t of THEME_ORDER) {
		const c = colorTokens(t, m);
		for (const k of PREVIEW_COLORS) out[pv(t, k)] = c[k];
	}
	return out;
}
function previewForm() {
	const out = {};
	for (const t of THEME_ORDER) for (const k of PREVIEW_FORM) out[pv(t, k)] = FORM[t][k];
	return out;
}

/** Einträge, in denen sich ein Theme vom Standard unterscheidet (Schrift, Form, Bewegung). */
const formDiff = (t) => Object.fromEntries(Object.entries(FORM[t]).filter(([k, v]) => FORM[THEME][k] !== v));

function modeBlocks(t, L, D) {
	return `${block(rootOf(t), L)}
	@media (prefers-color-scheme: dark) {
${block(darkSystem(t), D, '\t\t')}
	}
${block(darkForced(t), D)}`;
}

export function tokensCss() {
	const t = THEME;
	const colors = (x, m) => ({ 'color-scheme': m, ...colorTokens(x, m), ...SHADOW[x][m] });
	const L = colors(t, 'light'), D = colors(t, 'dark');
	const shared = { ...ALIAS, '/* Schrift, Formen, Bewegung (R2) */': '', ...COMMON, ...FORM[t], '/* Vorschau der Themes (R4) */': '', ...previewForm() };
	const hero = { ...D, ...refs(ALIAS), ...refs(COMMON), ...refs(FORM[t]) };
	const hex = THEME_ORDER.map((x) => { const b = backgroundHex(x); return `${THEMES[x].name} ${b.light} / ${b.dark}`; }).join(', ');
	const others = THEME_ORDER.filter((x) => x !== t).map((x) => `	/* Theme ${THEMES[x].name}: Farben je Modus und die Abweichungen in Schrift und Form */
${block(rootOf(x), { ...colors(x, 'light'), ...formDiff(x) })}
	@media (prefers-color-scheme: dark) {
${block(darkSystem(x), colors(x, 'dark'), '\t\t')}
	}
${block(darkForced(x), colors(x, 'dark'))}`).join('\n');
	return `/* Design-Tokens der Themes ${THEME_ORDER.map((x) => THEMES[x].name).join(', ')} hell/dunkel. ERZEUGT von scripts/tokens.mjs aus scripts/tokens/themes.mjs –
   nicht von Hand ändern, sondern dort und dann \`npm run tokens\`. Hintergrund = theme-color: ${hex}.
   Theme: data-theme="puls|klar" am <html> (Studio ohne Attribut). Modus: data-mode="light|dark" erzwingt, ohne Attribut
   (bzw. "auto") folgt das System. */
@layer tokens {
${modeBlocks(t, L, D)}
${block(':root', shared)}
${modeBlocks(t, previewTokens('light'), previewTokens('dark'))}
	/* Hervorhebungskarte (Heute) im Hellmodus als dunkle Umkehrfläche (nur Studio) */
	@media not (prefers-color-scheme: dark) {
${block(HERO_SYSTEM, hero, '\t\t')}
	}
${block(HERO_FORCED, hero)}
${others}
}
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const css = tokensCss();
	if (process.argv.includes('--check')) {
		let cur = '';
		try { cur = readFileSync(OUT, 'utf8'); } catch { /* fehlt */ }
		if (cur !== css) { console.error('src/tokens.css ist veraltet: npm run tokens'); process.exit(1); }
		console.log('src/tokens.css ist aktuell.');
	} else {
		writeFileSync(OUT, css);
		console.log('src/tokens.css geschrieben');
	}
}
