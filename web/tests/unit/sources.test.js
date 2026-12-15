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
	const why = readFileSync(new URL('../../src/lib/WhyContent.svelte', import.meta.url), 'utf8');
	for (const b of BASIS) assert.match(why, new RegExp(`\\b${b}:`), `WhyContent kennt ${b}`);
});

// Exakte Liste (Entscheidung A19): 1–21, 24–59 aus dem Trainer-Bericht, 61–86 aus den Recherchen vom 4. 12. 2026
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const EXPECTED = [...range(1, 21), ...range(24, 59), ...range(61, 86)];
// Am Originaldatensatz nur die Zusammenfassung gelesen (Entscheidung A12): Vermerk im „Warum?“
const ABSTRACT_ONLY = [2, 69, 70, 71, 73, 75, 76, 80, 83, 86];

test('Nur geprüfte Quellen: exakte Nummernliste ohne 22, 23, 60; https-Links, Evidenzart mit Erklärung', () => {
	const nums = Object.keys(SOURCES).map(Number).sort((a, b) => a - b);
	assert.deepEqual(nums, EXPECTED);
	assert.equal(new Set(nums).size, nums.length);
	for (const n of [22, 23, 60]) assert.equal(sourceOf(n), null);
	for (const [n, s] of Object.entries(SOURCES)) {
		assert.match(s.url, /^https:\/\/[^?#]+$/, `Quelle ${n}`);
		assert.ok(EVIDENCE_HINT[s.type], `Quelle ${n}: ${s.type}`);
		assert.ok(s.short && s.title && Number.isInteger(s.year), `Quelle ${n}`);
		assert.ok(s.year >= 1990 && s.year <= 2026, `Quelle ${n}: ${s.year}`);
	}
	assert.equal(sourceOf(49).short, 'Kolber 2010');
	assert.equal(sourceOf(49).type, 'Review');
	for (const n of ABSTRACT_ONLY) assert.equal(sourceOf(n).note, 'nur Zusammenfassung geprüft', `Quelle ${n}`);
	const noted = Object.entries(SOURCES).filter(([, s]) => s.note === 'nur Zusammenfassung geprüft').map(([n]) => Number(n));
	assert.deepEqual(noted, ABSTRACT_ONLY);
});

test('Kurznamen und Links eindeutig; gleichnamige Arbeiten unterscheidbar', () => {
	const shorts = Object.values(SOURCES).map((s) => s.short);
	assert.equal(new Set(shorts).size, shorts.length);
	const urls = Object.values(SOURCES).map((s) => s.url);
	assert.equal(new Set(urls).size, urls.length);
	assert.equal(sourceOf(85).short, 'Smith 2017 (Schmerz)');
	assert.notEqual(sourceOf(85).short, sourceOf(18).short);
	assert.notEqual(sourceOf(73).short, sourceOf(9).short);
	assert.notEqual(sourceOf(75).short, sourceOf(25).short);
	assert.notEqual(sourceOf(76).short, sourceOf(24).short);
	assert.equal(sourceOf(80).short, 'Foster 2001');
	assert.equal(sourceOf(63).short, 'NICE NG246');
	assert.equal(sourceOf(63).type, 'Leitlinie');
});

test('PAR-Q+ [5]: Vermerk „Original nicht geprüft“ in Alltagssprache, nie alleiniger Beleg', () => {
	assert.equal(sourceOf(5).note, 'Original nicht geprüft, nur ergänzend');
	const lists = [...CHECKS.map((c) => c.sources), ...TIPS.map((t) => t.sources), ...STRESS_TAGS.map((t) => [].concat(t.source))];
	for (const l of lists) if (l.includes(5)) assert.ok(l.some((s) => typeof s === 'number' && s !== 5), `${l}`);
	const why = readFileSync(new URL('../../src/routes/einstellungen/training/+page.svelte', import.meta.url), 'utf8');
	for (const m of why.matchAll(/why\('([^']+)'/g)) if (/\[5\]/.test(m[1])) assert.match(m[1], /\[(?!5\])\d+\]/, m[1]);
});

test('„Warum?“ und CiteText zeigen den Prüfstand der Quelle', () => {
	for (const f of ['../../src/lib/WhyContent.svelte', '../../src/lib/CiteText.svelte']) {
		const src = readFileSync(new URL(f, import.meta.url), 'utf8');
		assert.match(src, /\.note\}/, f);
	}
	assert.equal(cite('[71]').sources[0].note, 'nur Zusammenfassung geprüft');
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

test('Planvorschlag mit Zielen (E5): Ziel-Gründe, Warnungen und Begründungen nur mit Nummern aus SOURCES; [1] nie für das Ziel Gewicht', async () => {
	const { suggestPlan } = await import('../../src/lib/suggest.js');
	const { loadSeed } = await import('../helpers/seed.js');
	const { exercises } = loadSeed();
	const goals = ['gesundheit', 'ausdauer', 'muskel', 'kraft', 'ruecken', 'gewicht'].map((key, i) => ({ key, weight: (i % 3) + 1 }));
	for (const profile of [{ weight_kg: 95, goal_kg: 80 }, { weight_kg: 70, goal_kg: 80 }, {}]) {
		const coach = { v: 1, experience: 'gt2y', days: { kraft: 2 }, minutes: 60, goals };
		const r = suggestPlan({ coach, profile, exercises, now: new Date(2026, 11, 2) });
		const all = [...r.goals.reasons, ...r.warnings, ...r.notes, ...r.routines.flatMap((x) => Object.values(x.reasons).flat())];
		for (const x of all) for (const s of x.sources) {
			if (typeof s === 'number') assert.ok(sourceOf(s), `${x.text}: Quelle ${s} fehlt`);
			else assert.ok(BASIS.includes(s), `${x.text}: ${s}`);
		}
		const weight = r.goals.reasons.find((x) => /Ziel Gewicht|Zielgewicht/.test(x.text));
		assert.ok(weight && !weight.sources.includes(1), 'ACSM 2026 ist kein Beleg bei Adipositas');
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
