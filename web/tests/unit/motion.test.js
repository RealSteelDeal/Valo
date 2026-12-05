import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pageTransition, countValue, easeOut, celebrationAllowed, CELEBRATE_SHOULDER_MAX, dueMoments, MOMENTS_KEY, readMoments, writeMoments, countUp, play } from '../../src/lib/motion.js';
import { entryFor } from '../../src/lib/storageInfo.js';
import { DEVICE_KEYS } from '../../src/lib/account.js';

// Bewegung (Konzept docs/konzepte/animationen.md): reine Regeln in motion.js und eine Prüfung über alle Komponenten.

test('A1 b: Seitenwechsel nur zwischen verschiedenen Seiten, nicht zwischen Tabs, nicht beim Zurück im Safari-Tab', () => {
	const base = { supported: true, standalone: false };
	assert.equal(pageTransition({ ...base, from: '/', to: '/plan', type: 'link' }), 'page');
	assert.equal(pageTransition({ ...base, from: '/einstellungen', to: '/einstellungen/training', type: 'goto' }), 'page');
	assert.equal(pageTransition({ ...base, from: '/', to: '/koerper', type: 'link' }), null, 'Tab → Tab sofort');
	assert.equal(pageTransition({ ...base, from: '/einheiten/', to: '/auswertung', type: 'link' }), null, 'Schrägstrich am Ende zählt nicht');
	assert.equal(pageTransition({ ...base, from: '/plan', to: '/plan/', type: 'link' }), null, 'gleiche Seite (nur Query/Schrägstrich)');
	assert.equal(pageTransition({ ...base, from: '/plan', to: '/', type: 'popstate' }), null, 'Safari-Tab: die Wischgeste animiert selbst');
	assert.equal(pageTransition({ ...base, standalone: true, from: '/plan', to: '/', type: 'popstate' }), 'page', 'installierte App: Zurück wie Hin');
	assert.equal(pageTransition({ ...base, from: '/', to: '/plan', type: 'link', willUnload: true }), null);
	assert.equal(pageTransition({ ...base, supported: false, from: '/', to: '/plan', type: 'link' }), null, 'ohne View Transitions sofort');
	assert.equal(pageTransition({ ...base, from: undefined, to: '/plan', type: 'enter' }), null, 'erster Aufruf');
});

test('Hochzählen: weich aus, endet genau auf dem Endwert, Nachkommastellen wie der Endwert', () => {
	assert.equal(easeOut(0), 0);
	assert.equal(easeOut(1), 1);
	assert.equal(easeOut(2), 1);
	assert.ok(easeOut(0.5) > 0.5, 'schnell los');
	assert.equal(countValue(0, 62, 1), 62);
	assert.equal(countValue(0, 62, 0), 0);
	assert.equal(countValue(0, 7.5, 1, 1), 7.5);
	const mid = countValue(0, 100, 0.3);
	assert.ok(Number.isInteger(mid) && mid > 0 && mid < 100);
});

test('Prinzip 12: keine Feier bei Schulterwert ab 4 oder steigendem Schulterwert (G)', () => {
	assert.equal(CELEBRATE_SHOULDER_MAX, 4);
	assert.equal(celebrationAllowed({ shoulder: 0 }), true);
	assert.equal(celebrationAllowed({ shoulder: 3 }), true);
	assert.equal(celebrationAllowed({ shoulder: 4 }), false);
	assert.equal(celebrationAllowed({ shoulder: '7' }), false);
	assert.equal(celebrationAllowed({ shoulder: 0, shoulderRise: true }), false);
	assert.equal(celebrationAllowed(), true);
});

test('Momente der Startseite: je Tag, je Einheit und je Woche nur einmal; erster Aufruf feiert nichts Altes', () => {
	const ctx = { day: '2026-12-07', week: '2026-12-07', planned: true, doneIds: ['a'], kraftMet: true, zone2Met: true };
	// erster Aufruf ohne Stand: Erledigtes gilt als gesehen, nur der Lichtlauf des Tages darf laufen
	let r = dueMoments(null, ctx);
	assert.deepEqual(r.due, { today: true, done: [], week: false, zone2: false });
	// gleicher Tag erneut: nichts mehr
	let r2 = dueMoments(r.next, ctx);
	assert.deepEqual(r2.due, { today: false, done: [], week: false, zone2: false });
	// neue Einheit am selben Tag: nur sie
	r2 = dueMoments(r.next, { ...ctx, doneIds: ['a', 'b'] });
	assert.deepEqual(r2.due.done, ['b']);
	// neue Woche, Soll gerade erfüllt: Wochenziel, Zone 2 dann nicht zusätzlich (ein Leuchten)
	const monday = { ...ctx, day: '2026-12-14', week: '2026-12-14', planned: false, doneIds: [] };
	const before = dueMoments(r.next, { ...monday, kraftMet: false, zone2Met: false }).next;
	const w = dueMoments(before, monday);
	assert.equal(w.due.week, true);
	assert.equal(w.due.zone2, false);
	assert.equal(dueMoments(w.next, monday).due.week, false, 'einmal je Woche');
	// nur Zone 2 erfüllt
	const z = dueMoments(before, { ...monday, kraftMet: false });
	assert.equal(z.due.zone2, true);
	assert.equal(z.due.week, false);
	// ohne Training heute kein Lichtlauf
	assert.equal(dueMoments(before, { ...monday, planned: false }).due.today, false);
	// Liste der gesehenen Einheiten bleibt kurz
	const many = dueMoments(r.next, { ...ctx, doneIds: Array.from({ length: 30 }, (_, i) => `x${i}`) });
	assert.equal(many.next.done.length, 10);
});

test('tl-moments: Kontodaten ohne Gesundheitsdaten, Lesen/Schreiben scheitern still', () => {
	assert.equal(MOMENTS_KEY, 'tl-moments');
	assert.equal(entryFor(MOMENTS_KEY)?.scope, 'konto');
	assert.ok(!DEVICE_KEYS.has(MOMENTS_KEY));
	const store = {};
	globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
	writeMoments({ day: '2026-12-07', today: true, done: ['a'], week: '2026-12-07', kraft: false, zone2: false });
	assert.deepEqual(Object.keys(JSON.parse(store[MOMENTS_KEY])).sort(), ['day', 'done', 'kraft', 'today', 'week', 'zone2']);
	assert.equal(readMoments().day, '2026-12-07');
	store[MOMENTS_KEY] = '{kaputt';
	assert.deepEqual(readMoments(), {});
	globalThis.localStorage = { getItem: () => { throw new Error('gesperrt'); }, setItem: () => { throw new Error('voll'); } };
	assert.deepEqual(readMoments(), {});
	assert.doesNotThrow(() => writeMoments({}));
	delete globalThis.localStorage;
});

test('ohne Web Animations bzw. bei reduzierter Bewegung bleibt es beim sofortigen Wechsel', () => {
	assert.equal(play(null, [], {}), null);
	assert.equal(play({}, [], {}), null);
	globalThis.matchMedia = () => ({ matches: true });
	const node = { textContent: '12', setAttribute() { throw new Error('reduziert: kein aria-label nötig'); } };
	assert.deepEqual(countUp(node, { to: 12 }), {});
	assert.equal(node.textContent, '12');
	delete globalThis.matchMedia;
});

// Prüfung über alle Komponenten und app.css (Konzept 3, Prinzipien 4, 9, 10)
const SRC = new URL('../../src/', import.meta.url).pathname;
function files(dir) {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? files(p) : /\.(svelte|css)$/.test(f) && !p.includes('/components/ui/') && !p.endsWith('tokens.css') ? [p] : [];
	});
}
const sources = files(SRC).map((p) => ({ p: p.replace(SRC, ''), src: readFileSync(p, 'utf8') }));
const styleOf = ({ p, src }) => (p.endsWith('.css') ? src : [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n'));

test('Bewegung nur über transform und opacity (Ausnahmen benannt), nie transition: all', () => {
	// Ausnahmen mit Grund: Umriss des ungültigen Felds (E5), Satz-Zahl im Fortschritt (Bestand), Farbe/Rand bestehender
	// Zustandswechsel (kein Weg, kein Layout), stroke-dasharray des Timer-Rings im Stillstand.
	const LAYOUT = /(?:^|[;{\s])transition(?:-property)?\s*:[^;]*\b(width|height|top|left|right|bottom|margin[a-z-]*|padding[a-z-]*)\b/m;
	for (const f of sources) {
		const css = styleOf(f);
		assert.ok(!/transition\s*:\s*all\b/.test(css), `${f.p}: transition: all`);
		const bad = css.split('\n').filter((l) => LAYOUT.test(l) && !/\.prog \.seg i|\.ovbar/.test(l));
		assert.deepEqual(bad, [], `${f.p}: Übergang auf Layout-Eigenschaften`);
		for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)) {
			const props = [...m[2].matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
			const allowed = new Set(['transform', 'opacity', 'stroke-dashoffset', 'outline', 'outline-offset']);
			const other = props.filter((x) => !allowed.has(x));
			assert.deepEqual(other, [], `${f.p}: @keyframes ${m[1]} bewegt ${other.join(', ')}`);
			if (props.includes('outline')) assert.equal(m[1], 'tl-invalid', 'Umriss nur für E5');
		}
	}
});

test('nichts läuft in Schleife (Prinzip 9, WCAG 2.2.2)', () => {
	for (const f of sources) {
		const css = styleOf(f);
		assert.ok(!/\binfinite\b/.test(css), `${f.p}: infinite`);
		assert.ok(!/animation-iteration-count\s*:\s*(?!1\b)/.test(css), `${f.p}: Wiederholung`);
	}
	for (const { p, src } of sources.filter((f) => f.p.endsWith('.svelte'))) assert.ok(!/iterations\s*:\s*Infinity/.test(src), `${p}: Web Animation in Schleife`);
});

test('jede Datei mit eigener Animation hat einen Zweig für „Bewegung reduzieren“', () => {
	for (const f of sources) {
		const css = styleOf(f);
		if (!/@keyframes|\banimation\s*:/.test(css)) continue;
		// Komponenten, deren Animationen nur aus app.css-Klassen kommen (dort reduziert), brauchen keinen eigenen Zweig
		const own = /@keyframes/.test(css) || /animation\s*:\s*(?!tl-)[a-z]/.test(css);
		if (!own) continue;
		assert.ok(/prefers-reduced-motion/.test(css) || /reducedMotion|prefersReducedMotion/.test(f.src), `${f.p}: kein reduzierter Zweig`);
	}
});

test('Web Animations und Hochzählen fragen „Bewegung reduzieren“ ab', () => {
	for (const { p, src } of sources.filter((f) => f.p.endsWith('.svelte'))) {
		if (!/\bplay\(|\.animate\(/.test(src)) continue;
		assert.ok(/reducedMotion\(\)/.test(src), `${p}: Web Animation ohne reducedMotion()`);
	}
	const motion = readFileSync(new URL('../../src/lib/motion.js', import.meta.url), 'utf8');
	for (const fn of ['countUp', 'traceBorder']) assert.ok(new RegExp(`export function ${fn}[\\s\\S]*?reducedMotion\\(\\)`).test(motion), `${fn} ohne reducedMotion()`);
});

test('Momente bleiben sichtbar statt still: Wochenziel als Text, Zahlen mit Endwert für Screenreader', () => {
	const start = readFileSync(new URL('../../src/routes/+page.svelte', import.meta.url), 'utf8');
	assert.match(start, /role="status"><Check[^>]*\/>Wochenziel erreicht/);
	const motion = readFileSync(new URL('../../src/lib/motion.js', import.meta.url), 'utf8');
	assert.match(motion, /setAttribute\('aria-label', label\)/);
	// Prinzip 12 an beiden Feier-Stellen
	const sum = readFileSync(new URL('../../src/lib/SessionSummary.svelte', import.meta.url), 'utf8');
	assert.match(sum, /celebrationAllowed\(\{ shoulder: sum\.shoulder, shoulderRise/);
	const unit = readFileSync(new URL('../../src/routes/einheit/+page.svelte', import.meta.url), 'utf8');
	assert.match(unit, /glossOk = \(key\) => !exerciseFlags\(/);
});
