import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validTips, tipsState, hide, isHidden, hiddenOf } from '../../src/lib/tips.js';

beforeEach(() => localStorage.clear());

test('validTips: unbekannte Zustände fallen weg, höchstens 300 Einträge (älteste „shown“ zuerst)', () => {
	assert.deepEqual(validTips(null), { seen: {} });
	assert.deepEqual(validTips({ seen: { a: { state: 'x' }, b: { state: 'never', first: '2026-01-01T00:00:00.000Z', junk: 1 } } }).seen, { b: { state: 'never', first: '2026-01-01T00:00:00.000Z' } });
	const seen = {};
	for (let i = 0; i < 305; i++) seen[`t${i}`] = { state: i < 10 ? 'shown' : 'never', first: new Date(2026, 0, 1 + i).toISOString() };
	const out = validTips({ seen }).seen;
	assert.equal(Object.keys(out).length, 300);
	assert.ok(!('t0' in out) && !('t4' in out) && 't5' in out);
});

test('hide/hiddenOf: Plan-Check-Schlüssel als „never“ unter plan:<key>', () => {
	hide(['ask_tag:lz', 'ask_tag:fp'], new Date(2026, 11, 2));
	hide('push_pull');
	assert.equal(tipsState.get().seen['plan:ask_tag:lz'].state, 'never');
	assert.ok(isHidden('push_pull'));
	assert.ok(!isHidden('cardio_first:x'));
	assert.deepEqual([...hiddenOf()].sort(), ['ask_tag:fp', 'ask_tag:lz', 'push_pull']);
	assert.equal(tipsState.get().v, 1);
});
