import { readFileSync } from 'node:fs';
import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewRows, reviewChoices, applyFix, reviewCandidates, REVIEW_BEFORE, markChecked, readChecked } from '../../src/lib/loadRefReview.js';
import { loadSeed } from '../helpers/seed.js';

const catalog = loadSeed();
const ex = (key) => catalog.exercises.find((e) => e.key === key);
const entries = [
	{ id: 's1', started: '2026-12-14T16:00:00.000Z', sets: [{ key: 'kh_bank', kg: 32, reps: 10 }, { key: 'kh_bank', kg: 30, reps: 9 }, { key: 'kh_bank', kg: 12, reps: 12, type: 'warmup' }] },
	{ id: 'c9', pending: true, started: '2026-12-10T16:00:00.000Z', sets: [{ key: 'kh_bank', kg: 28, reps: 10 }] },
	{ id: 's3', started: '2026-12-18T16:00:00.000Z', sets: [{ key: 'kh_bank', kg: 16, reps: 10 }] },
	{ id: 's4', started: '2026-12-12T16:00:00.000Z', sets: [{ key: 'bp', kg: 60, reps: 10 }] }
];

test('L-E05: nur Einträge vor dem Stichtag, neueste zuerst, Gewichte der Arbeitssätze', () => {
	const rows = reviewRows(entries, 'kh_bank', REVIEW_BEFORE, new Date(2026, 11, 20));
	assert.deepEqual(rows.map((r) => r.id), ['s1', 'c9']);
	assert.equal(rows[0].day, '14.12.');
	// Prüfung 23. 12. 2026 (TEST-01): im Folgejahr steht das Jahr dabei, die Uhr kommt von außen
	assert.equal(reviewRows(entries, 'kh_bank', REVIEW_BEFORE, new Date(2027, 0, 1))[0].day, '14.12.2026');
	assert.equal(rows[0].text, '32 kg · 30 kg (3 Sätze)');
	assert.equal(rows[1].pending, true);
	assert.ok(REVIEW_BEFORE > Date.parse('2026-12-16T22:00:00Z') && REVIEW_BEFORE <= Date.parse('2026-12-16T23:00:00Z'));
	// Gegenprüfung F7: Grenze und Texte nennen denselben Tag – der 16.12. (Ausrollen) zählt noch als alt
	const d = new Date(REVIEW_BEFORE - 1);
	assert.equal(`${d.getDate()}.${d.getMonth() + 1}.`, '16.12.');
	for (const f of ['../../src/lib/LoadRefReview.svelte', '../../src/routes/einstellungen/scheiben/+page.svelte']) {
		const src = readFileSync(new URL(f, import.meta.url), 'utf8');
		assert.match(src, /Bis zum 16\.12\. stand am/);
		assert.doesNotMatch(src, /Seit dem 16\.12\./);
	}
});

test('L-E05: Wahl je Bezug, Wortliste (je Hantel, mit Stange, nie „je Hand“)', () => {
	const kh = reviewChoices(ex('kh_bank'));
	assert.equal(kh.ref, 'per_dumbbell');
	assert.deepEqual(kh.options.map((o) => o.label), ['Stimmt (je Hantel)', 'War gesamt, halbieren']);
	assert.equal(kh.fix(32), 16);
	assert.equal(kh.fix(27.5), 13.75);
	const lh = reviewChoices(ex('lh_bank'));
	assert.deepEqual(lh.options.map((o) => o.label), ['Stimmt (mit Stange)', 'Ohne Stange, + 20 kg']);
	assert.equal(lh.fix(40), 60);
	assert.equal(reviewChoices(ex('lh_bank'), { base: 15, sides: 2 }).fix(40), 55);
	assert.equal(reviewChoices(ex('bp')), null);
	assert.ok(!JSON.stringify([kh, lh].map((c) => c.options)).includes('je Hand'));
});

test('L-E05: Umrechnen im Formular nur für die Übung, Werte mit Komma', () => {
	const form = { exercises: [{ key: 'kh_bank', tracking: 'weight_reps', sets: [{ kg: '32', reps: '10' }, { kg: '27,5', reps: '9' }] }, { key: 'bp', tracking: 'weight_reps', sets: [{ kg: '60', reps: '10' }] }] };
	assert.equal(applyFix(form, 'kh_bank', reviewChoices(ex('kh_bank')).fix), 2);
	assert.deepEqual(form.exercises[0].sets.map((s) => s.kg), ['16', '13,75']);
	assert.equal(form.exercises[1].sets[0].kg, '60');
	assert.equal(applyFix(form, 'fehlt', (x) => x), 0);
});

test('L-E05: Hinweis nur für Übungen mit geändertem Bezug und alten Einträgen, geprüfte fallen weg', () => {
	const list = reviewCandidates(entries, catalog.exercises);
	assert.deepEqual(list.map((x) => [x.key, x.n]), [['kh_bank', 2]]);
	assert.deepEqual(reviewCandidates(entries, catalog.exercises, REVIEW_BEFORE, { kh_bank: '2026-12-16' }), []);
	markChecked('kh_bank');
	assert.ok(readChecked().kh_bank);
});

test('Aus Strong oder Hevy Übernommenes fragt nicht nach dem Bezug (beim Übernehmen geklärt)', () => {
	const all = entries.map((e) => ({ ...e, imported: true }));
	assert.ok(reviewCandidates(entries, catalog.exercises).length > 0);
	assert.deepEqual(reviewCandidates(all, catalog.exercises), []);
});
