import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveState, sameState, cssToHex, syncLiveActivity, endLiveActivity, liveActivityStatus, setLiveActivity, setLiveActivityHr, liveActivityEnabled, liveActivityHr, ZONE_TEXT, TITLE_MAX, STEP_MAX, LABEL_MAX } from '../../src/lib/liveActivity.js';

const now = Date.UTC(2026, 11, 25, 10, 0, 0);
const base = { title: 'Ganzkörper · Kraft', step: 'Beinpresse · Satz 2/3', stepNo: 4, stepCount: 9, clock: { acc: 600, since: now - 60000 }, now };

test('Läuft: Schritt mit Zähler, Laufzeit beginnt um die bisherige Dauer früher', () => {
	const s = liveState(base);
	assert.deepEqual(s, { title: 'Ganzkörper · Kraft', step: '4/9 · Beinpresse · Satz 2/3', mode: 'run', label: '', startedAt: now - 660000, endsAt: 0, elapsed: 0 });
});

test('Pause hat Vorrang vor dem Timer, eine abgelaufene Pause zählt nicht', () => {
	const rest = liveState({ ...base, rest: { until: now + 90000, total: 120 }, timer: { left: 300, since: now - 1000, label: 'Rad' } });
	assert.equal(rest.mode, 'rest');
	assert.equal(rest.label, 'Pause');
	assert.equal(rest.endsAt, now + 90000);
	assert.equal(liveState({ ...base, rest: { until: now - 1, total: 120 } }).mode, 'run');
});

test('Timer läuft, ist gehalten oder noch nicht gestartet', () => {
	const run = liveState({ ...base, timer: { left: 300, since: now - 1000, label: 'Rad · 20 min' } });
	assert.deepEqual([run.mode, run.label, run.endsAt], ['timer', 'Rad · 20 min', now + 299000]);
	assert.equal(liveState({ ...base, timer: { left: 0, since: now - 5000, label: 'Rad' } }).mode, 'run');
	const hold = liveState({ ...base, timer: { left: 120, since: null, label: 'Rad', begun: true } });
	assert.deepEqual([hold.mode, hold.label, hold.endsAt], ['hold', 'Rad angehalten', 0]);
	assert.equal(liveState({ ...base, timer: { left: 120, since: null, label: 'Rad' } }).mode, 'run');
});

test('Einheit pausiert: feste Dauer statt laufender Uhr; beendet oder ohne Uhr nichts', () => {
	const p = liveState({ ...base, clock: { acc: 754.4, since: null }, rest: { until: now + 5000 } });
	assert.deepEqual([p.mode, p.label, p.elapsed, p.startedAt, p.endsAt], ['paused', 'Pausiert', 754, 0, 0]);
	assert.equal(liveState({ ...base, ended: '2026-12-25T10:00:00Z' }), null);
	assert.equal(liveState({ title: 'x' }), null);
});

test('Längen begrenzt, ohne Namen „Einheit“, zusammen weit unter 4 KB', () => {
	const s = liveState({ ...base, title: 'T'.repeat(200), step: 'S'.repeat(200), timer: { left: 9, since: now, label: 'L'.repeat(200) } });
	assert.equal(s.title.length, TITLE_MAX);
	assert.equal(s.step.length, STEP_MAX);
	assert.equal(s.label.length, LABEL_MAX);
	assert.ok(new TextEncoder().encode(JSON.stringify({ ...s, hr: true, zoneText: ZONE_TEXT, accent: '#aabbcc', zoneLow: 120, zoneHigh: 140 })).length < 1024);
	assert.equal(liveState({ ...base, title: '  ', stepNo: 0 }).title, 'Einheit');
	assert.equal(liveState({ ...base, stepNo: 0 }).step, 'Beinpresse · Satz 2/3');
});

test('Gleich bleibt gleich: eine Sekunde Rundung der Laufzeit ist keine Änderung', () => {
	const a = liveState(base);
	assert.equal(sameState(a, { ...a, startedAt: a.startedAt + 900 }), true);
	assert.equal(sameState(a, { ...a, startedAt: a.startedAt + 15000 }), false);
	assert.equal(sameState(a, { ...a, step: 'x' }), false);
	assert.equal(sameState(null, null), true);
	assert.equal(sameState(a, null), false);
});

test('Akzentfarbe: Hex und rgb() ohne Zeichenfläche, sonst leer', () => {
	assert.equal(cssToHex('#ABC', null), '#aabbcc');
	assert.equal(cssToHex(' #1F2e3D ', null), '#1f2e3d');
	assert.equal(cssToHex('rgb(255, 0, 16)', null), '#ff0010');
	assert.equal(cssToHex('rgba(1 2 3 / 0.5)', null), '#010203');
	assert.equal(cssToHex('oklch(0.6 0.2 250)', null), '');
	assert.equal(cssToHex('', null), '');
});

test('Nur erlaubte Schlüssel und keine Importe von Profil, Körper oder Tipps', () => {
	assert.deepEqual(Object.keys(liveState(base)).sort(), ['elapsed', 'endsAt', 'label', 'mode', 'startedAt', 'step', 'title']);
	const src = readFileSync(new URL('../../src/lib/liveActivity.js', import.meta.url), 'utf8');
	assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./platform.js']);
});

test('Zonentexte wie in der Einheit', () => {
	const page = readFileSync(new URL('../../src/routes/einheit/+page.svelte', import.meta.url), 'utf8');
	const m = /const ZONE_LABEL = (\{[^}]*\});/.exec(page);
	assert.ok(m, 'ZONE_LABEL steht in der Einheit');
	assert.deepEqual(ZONE_TEXT, Function(`return ${m[1]}`)());
});

test('Melden: nur bei Änderung, Schalter aus beendet, Puls-Schalter geht mit', async () => {
	const calls = [];
	globalThis.__tlLiveActivity = { update: async (o) => calls.push(['update', o]), end: async () => calls.push(['end']), status: async () => ({ state: 'on' }) };
	try {
		setLiveActivity(true);
		setLiveActivityHr(true);
		assert.equal(liveActivityEnabled() && liveActivityHr(), true);
		const s = liveState(base);
		assert.equal(await syncLiveActivity(s, { zone: [120, 140], accent: '#112233' }), true);
		assert.equal(await syncLiveActivity({ ...s, startedAt: s.startedAt + 500 }), false);
		assert.deepEqual([calls[0][1].hr, calls[0][1].zoneLow, calls[0][1].zoneHigh, calls[0][1].accent], [true, 120, 140, '#112233']);
		setLiveActivityHr(false);
		assert.equal(await syncLiveActivity(s), true);
		assert.equal(calls[1][1].hr, false);
		setLiveActivity(false);
		assert.equal(await syncLiveActivity(s), true);
		assert.equal(await syncLiveActivity(s), false);
		assert.deepEqual(calls.map((c) => c[0]), ['update', 'update', 'end']);
		assert.equal(await liveActivityStatus(), 'on');
		setLiveActivity(true);
		await endLiveActivity();
		assert.equal(calls.at(-1)[0], 'end');
		globalThis.__tlLiveActivity.update = async () => { throw new Error('aus'); };
		assert.equal(await syncLiveActivity(s), false);
	} finally {
		delete globalThis.__tlLiveActivity;
		setLiveActivityHr(true);
	}
	assert.equal(await syncLiveActivity(liveState(base)), false);
	assert.equal(await liveActivityStatus(), 'unsupported');
});
