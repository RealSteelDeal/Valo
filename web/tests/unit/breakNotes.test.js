import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { REASONS, NOTES_MAX, validNotes, mergeNotes, withReason, reasonOf, reasonLabel, reasonAllowed, breakNotes, setReason, restoreNotes } from '../../src/lib/breakNotes.js';
import { CONSENT_KEY } from '../../src/lib/consent.js';

// Pausengrund (Lukas 22. 12. 2026, Konzept wochenplan-pause.md 3.5): rein, Abgleich, Einwilligung, nie nach außen.

test('validNotes: nur Tage mit bekanntem Grund, höchstens NOTES_MAX, die jüngsten bleiben', () => {
	assert.deepEqual(REASONS.map((r) => r.label), ['Krank', 'Urlaub', 'Viel los', 'Anderes']);
	assert.deepEqual(validNotes(null), {});
	assert.deepEqual(validNotes([]), {});
	assert.deepEqual(validNotes({ '2026-12-18': 'krank', '2026-12-01': 'grippe', gestern: 'urlaub', '2026-12-07': 'viel' }), { '2026-12-07': 'viel', '2026-12-18': 'krank' });
	const many = Object.fromEntries(Array.from({ length: NOTES_MAX + 5 }, (_, i) => [new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), 'urlaub']));
	const kept = Object.keys(validNotes(many));
	assert.equal(kept.length, NOTES_MAX);
	assert.equal(kept[0], '2025-01-06', 'die ältesten fallen weg');
});

test('mergeNotes: hier geändert oder gelöscht gewinnt, sonst der Server (zweites Gerät)', () => {
	const base = { '2026-12-01': 'urlaub', '2026-12-18': 'viel' };
	const local = { '2026-12-01': 'urlaub', '2026-12-18': 'krank' };
	const server = { '2026-12-01': 'anders', '2026-12-18': 'viel', '2026-12-21': 'urlaub' };
	assert.deepEqual(mergeNotes(base, local, server), { '2026-12-01': 'anders', '2026-12-18': 'krank', '2026-12-21': 'urlaub' });
	assert.deepEqual(mergeNotes(base, { '2026-12-18': 'viel' }, server), { '2026-12-18': 'viel', '2026-12-21': 'urlaub' }, 'hier gelöscht bleibt gelöscht');
});

test('withReason: setzen, löschen, verwaiste Gründe weg; reasonOf und reasonLabel', () => {
	const n = withReason({ '2026-11-02': 'urlaub' }, '2026-12-18', 'krank');
	assert.deepEqual(n, { '2026-11-02': 'urlaub', '2026-12-18': 'krank' });
	assert.deepEqual(withReason(n, '2026-12-18', ''), { '2026-11-02': 'urlaub' });
	assert.deepEqual(withReason(n, '2026-12-18', 'viel', new Set(['2026-12-18'])), { '2026-12-18': 'viel' });
	assert.deepEqual(withReason(n, '2026-12-18', 'krank', new Set(['2026-11-02'])), { '2026-11-02': 'urlaub' }, 'Pause gibt es nicht mehr: kein Grund');
	assert.equal(reasonOf(n, '2026-12-18'), 'krank');
	assert.equal(reasonOf(n, '2026-12-19'), '');
	assert.equal(reasonLabel('viel'), 'Viel los');
	assert.equal(reasonLabel('x'), '');
});

test('reasonAllowed: nur mit Einwilligung A in der Fassung a2', () => {
	pb.authStore.save('t', { id: 'u1', created: '2025-11-01 08:00:00.000Z' });
	const st = (text, given = true) => ({ policy: 24, a: { given, text, policy: 24, source: 'policy', at: '2026-12-22T10:00:00Z' }, b: null });
	assert.equal(reasonAllowed(st('a2')), true);
	assert.equal(reasonAllowed(st('a1')), false, 'alte Fassung: erst neu zustimmen');
	assert.equal(reasonAllowed({ policy: 24, a: null, b: null }), false);
	assert.equal(reasonAllowed(null), false, 'Stand unbekannt');
	localStorage.setItem(CONSENT_KEY, JSON.stringify({ user: 'u1', ...st('a2') }));
	assert.equal(reasonAllowed(), true, 'liest den Spiegel');
	assert.equal(breakNotes.secret, true);
	pb.authStore.clear();
	localStorage.clear();
});

test('setReason und restoreNotes: Rückgängig nur für die eine Pause, ohne Verschlüsselung nur auf dem Gerät', () => {
	pb.authStore.save('t', { id: 'u1', created: '2025-11-01 08:00:00.000Z' });
	localStorage.clear();
	const keep = new Set(['2026-12-01', '2026-12-18']);
	assert.equal(setReason('2026-12-01', 'urlaub', keep) !== null, true);
	const before = setReason('2026-12-18', 'krank', keep);
	assert.deepEqual(before, { '2026-12-01': 'urlaub' });
	breakNotes.set({ ...breakNotes.get(), '2026-12-01': 'viel' }); // inzwischen anderswo geändert
	restoreNotes(before, '2026-12-18');
	assert.deepEqual(breakNotes.get(), { '2026-12-01': 'viel' }, 'nur der Grund dieser Pause zurück');
	assert.equal(breakNotes.localOnly(), true, 'Bestandskonto ohne Verschlüsselung: nur auf dem Gerät');
	pb.authStore.clear();
	localStorage.clear();
});

test('nie in Mitteilungen, CSV, Health, Push: kein Modul dafür liest break_notes', () => {
	const lib = new URL('../../src/lib/', import.meta.url);
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js', 'csv.js', 'body.js']) {
		let src;
		try { src = readFileSync(new URL(f, lib), 'utf8'); } catch { continue; }
		assert.doesNotMatch(src, /breakNotes|break_notes/, f);
	}
	const push = new URL('../../../backend/push/', import.meta.url);
	for (const f of readdirSync(push).filter((x) => x.endsWith('.go') && !x.endsWith('_test.go'))) {
		assert.doesNotMatch(readFileSync(new URL(f, push), 'utf8'), /break_notes/, f);
	}
});

test('vereinte Pause: der Grund am Beginn der anderen bleibt sichtbar, änderbar und wird nicht aufgeräumt', () => {
	const notes = { '2027-01-06': 'krank', '2026-12-01': 'urlaub' };
	assert.equal(reasonOf(notes, '2027-01-04', '2027-01-10'), 'krank');
	assert.equal(reasonOf(notes, '2027-01-04'), '');
	const paused = { has: (k) => k >= '2027-01-04' && k <= '2027-01-10' };
	assert.deepEqual(withReason(notes, '2027-01-20', '', paused), { '2027-01-06': 'krank' });
	assert.deepEqual(withReason(notes, '2027-01-04', 'viel', paused, '2027-01-10'), { '2027-01-04': 'viel' });
	assert.deepEqual(withReason(notes, '2027-01-04', '', paused, '2027-01-10'), {});
});
