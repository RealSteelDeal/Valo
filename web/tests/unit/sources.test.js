import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SOURCES, EVIDENCE_HINT, sourceOf, cite } from '../../src/lib/sources.js';
import { CHECKS } from '../../src/lib/plancheck.js';
import { TIPS } from '../../src/lib/tips.js';
import { STRESS_TAGS } from '../../src/lib/coach.js';

// Ohne Quelle: Setzung der App (G), Faustregel (F), bisherige Regel, eigene Angabe, ohne Beleg – so im „Warum?“-Sheet
const BASIS = ['G', 'F', 'regel', 'eigen', 'none'];
const used = [
	...CHECKS.flatMap((c) => c.sources.map((s) => [`plancheck:${c.id}`, s])),
	...TIPS.flatMap((t) => t.sources.map((s) => [`tips:${t.id}`, s])),
	...STRESS_TAGS.flatMap((t) => [].concat(t.source).map((s) => [`stress:${t.key}`, s]))
];

test('Jede verwendete Quellennummer steht in SOURCES, sonst eine benannte Grundlage ohne Beleg', () => {
	for (const [where, s] of used) {
		if (typeof s === 'number') assert.ok(sourceOf(s), `${where}: Quelle ${s} fehlt`);
		else assert.ok(BASIS.includes(s), `${where}: ${s}`);
	}
	const why = readFileSync(new URL('../../src/lib/WhySheet.svelte', import.meta.url), 'utf8');
	for (const b of BASIS) assert.match(why, new RegExp(`\\b${b}:`), `WhySheet kennt ${b}`);
});

test('Nur geprüfte Quellen: 1–21 und 24–59, nicht 22, 23, 60; https-Links, Evidenzart mit Erklärung', () => {
	const nums = Object.keys(SOURCES).map(Number).sort((a, b) => a - b);
	const expected = [...Array.from({ length: 21 }, (_, i) => i + 1), ...Array.from({ length: 36 }, (_, i) => i + 24)];
	assert.deepEqual(nums, expected);
	for (const n of [22, 23, 60]) assert.equal(sourceOf(n), null);
	for (const [n, s] of Object.entries(SOURCES)) {
		assert.match(s.url, /^https:\/\/[^?#]+$/, `Quelle ${n}`);
		assert.ok(EVIDENCE_HINT[s.type], `Quelle ${n}: ${s.type}`);
		assert.ok(s.short && s.title && Number.isInteger(s.year), `Quelle ${n}`);
	}
	assert.equal(sourceOf(49).short, 'Kolber 2010');
	assert.equal(sourceOf(49).type, 'Review');
	assert.equal(sourceOf(2).note, 'nur Zusammenfassung geprüft');
});

test('Plan-Check verweist nur auf Nummern, keine eigene Quellenliste mehr', () => {
	const src = readFileSync(new URL('../../src/lib/plancheck.js', import.meta.url), 'utf8');
	assert.ok(!/PRELIM_SOURCES|https?:\/\//.test(src));
});

test('Planvorschlag: Begründungen, Warnungen und Kopftext nur mit Nummern aus SOURCES oder benannter Grundlage', async () => {
	const { suggestPlan } = await import('../../src/lib/suggest.js');
	const { loadSeed } = await import('../helpers/seed.js');
	const { exercises } = loadSeed();
	const coach = { v: 1, experience: 'none', days: { kraft: 1, ausdauer: 1 }, minutes: 30, focus: ['brust'], restrictions: [{ area: 'schulter', side: '', kind: 'op', avoid: ['overhead'], ask: ['abd_er'], note: '' }] };
	const r = suggestPlan({ coach, profile: { birth_year: 1950 }, exercises, now: new Date(2026, 11, 2) });
	const all = [...r.warnings, ...r.notes, ...r.intro, ...r.routines.flatMap((x) => Object.values(x.reasons).flat())];
	assert.ok(all.length > 10);
	for (const x of all) for (const s of x.sources) {
		if (typeof s === 'number') assert.ok(sourceOf(s), `${x.text}: Quelle ${s} fehlt`);
		else assert.ok(BASIS.includes(s), `${x.text}: ${s}`);
	}
});

test('cite: Nummern im Fließtext werden Kurznamen, Quellen einmal in Reihenfolge; Erklärtexte ohne nackte Nummern', async () => {
	const c = cite('… taugt [2][13]. Es ist nur eine Vorgabe [1], siehe auch [2].');
	assert.equal(c.text, '… taugt [ACSM 2009, Helms 2016]. Es ist nur eine Vorgabe [ACSM 2026], siehe auch [ACSM 2009].');
	assert.deepEqual(c.sources.map((s) => [s.n, s.short, s.type]), [[2, 'ACSM 2009', 'Leitlinie'], [13, 'Helms 2016', sourceOf(13).type], [1, 'ACSM 2026', 'Leitlinie']]);
	assert.equal(c.sources[0].url, sourceOf(2).url);
	assert.deepEqual(cite('Ohne Quelle'), { text: 'Ohne Quelle', sources: [] });
	assert.equal(cite('nicht geprüft [22]').text, 'nicht geprüft [22]');
	// Jede Nummer in „Warum fragen wir das?“ (Trainingsprofil, Einschränkung) ist eine Quelle; die Texte laufen über CiteText
	for (const file of ['../../src/routes/einstellungen/training/+page.svelte', '../../src/lib/RestrictionSheet.svelte']) {
		const src = readFileSync(new URL(file, import.meta.url), 'utf8');
		const texts = [...src.matchAll(/(?:why\('|CiteText text=")([^'"]+)/g)].map((m) => m[1]);
		assert.ok(texts.length, file);
		for (const t of texts) {
			assert.doesNotMatch(cite(t).text, /\[\d+\]/, `${file}: ${t}`);
			assert.ok(cite(t).sources.length, `${file}: ${t}`);
		}
		assert.doesNotMatch(src.replace(/(?:why\('|CiteText text=")[^'"]+/g, ''), / \[\d+\]/, `${file}: Nummer im Text außerhalb von CiteText`);
	}
});
