import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveSubject, liveState, sameState, cssToHex, syncLiveActivity, endLiveActivity, liveActivityStatus, setLiveActivity, setLiveActivityHr, liveActivityEnabled, liveActivityHr, ZONE_TEXT, TITLE_MAX, STEP_MAX, DETAIL_MAX } from '../../src/lib/liveActivity.js';

const now = Date.UTC(2026, 11, 25, 10, 0, 0);
const base = { title: 'Ganzkörper · Kraft', step: 'Beinpresse', detail: 'Satz 2 von 3', stepNo: 4, stepCount: 9, clock: { acc: 600, since: now - 60000 }, now };

test('Läuft: Übung, Satz und Zähler getrennt, Laufzeit beginnt um die bisherige Dauer früher', () => {
	assert.deepEqual(liveState(base), { title: 'Ganzkörper · Kraft', count: '4/9', step: 'Beinpresse', detail: 'Satz 2 von 3', mode: 'run', lead: 'Jetzt', cap: 'Einheit', leadOver: 'Einheit noch offen', capOver: '', startedAt: now - 660000, beganAt: 0, endsAt: 0, elapsed: 0 });
});

test('Pause hat Vorrang vor dem Timer; vorbei bleibt sie stehen und zählt ab dem Ende', () => {
	const rest = liveState({ ...base, rest: { until: now + 90000, total: 120 }, timer: { left: 300, since: now - 1000, total: 300 } });
	assert.deepEqual([rest.mode, rest.lead, rest.leadOver, rest.beganAt, rest.endsAt], ['rest', 'Gleich', 'Pause vorbei, los:', now - 30000, now + 90000]);
	const over = liveState({ ...base, rest: { until: now - 5000, total: 120 } });
	assert.deepEqual([over.mode, over.endsAt], ['rest', now - 5000]);
	// dieselbe Meldung: iOS hat beim Ende der Pause schon selbst gewechselt
	const r = { until: now + 1000, total: 60 };
	assert.equal(sameState(liveState({ ...base, rest: r }), liveState({ ...base, rest: r, now: now + 9000 })), true);
});

test('Timer läuft, zählt in der Überzeit weiter, ist gehalten oder noch nicht gestartet', () => {
	const run = liveState({ ...base, timer: { left: 300, since: now - 1000, total: 600 } });
	assert.deepEqual([run.mode, run.beganAt, run.endsAt], ['timer', now - 301000, now + 299000]);
	const over = liveState({ ...base, timer: { left: 0, since: now - 5000, total: 600 } });
	assert.deepEqual([over.mode, over.endsAt, over.capOver], ['timer', now - 5000, 'Überzeit']);
	const hold = liveState({ ...base, timer: { left: 120, since: null, total: 600, begun: true } });
	assert.deepEqual([hold.mode, hold.lead, hold.elapsed, hold.startedAt, hold.endsAt], ['hold', 'Angehalten', 120, 0, 0]);
	assert.equal(liveState({ ...base, timer: { left: 120, since: null, total: 600 } }).mode, 'run');
});

test('Alles erledigt: erst nach der letzten Pause, dann „Einheit beenden“', () => {
	const rest = { until: now + 5000, total: 60 };
	assert.equal(liveState({ ...base, done: true, rest }).mode, 'rest');
	const d = liveState({ ...base, done: true, rest: { until: now - 1, total: 60 } });
	assert.deepEqual([d.mode, d.lead, d.step, d.detail, d.count], ['done', 'Alles erledigt', 'Einheit beenden', '', '']);
});

test('Einheit pausiert: feste Dauer statt laufender Uhr; beendet oder ohne Uhr nichts', () => {
	const p = liveState({ ...base, clock: { acc: 754.4, since: null }, rest: { until: now - 5000, total: 60 } });
	assert.deepEqual([p.mode, p.lead, p.elapsed, p.startedAt, p.endsAt], ['paused', 'Pausiert', 754, 0, 0]);
	// die Uhr hält nur die Dauer an, Pause und Timer laufen weiter
	const clock = { acc: 754, since: null };
	assert.equal(liveState({ ...base, clock, timer: { left: 60, since: now, total: 600 } }).mode, 'timer');
	assert.equal(liveState({ ...base, clock, timer: { left: 0, since: now - 9, total: 600 } }).mode, 'paused');
	assert.equal(liveState({ ...base, ended: '2026-12-25T10:00:00Z' }), null);
	assert.equal(liveState({ title: 'x' }), null);
});

test('Längen begrenzt, ohne Namen „Einheit“, zusammen weit unter 4 KB', () => {
	const s = liveState({ ...base, title: 'T'.repeat(200), step: 'S'.repeat(200), detail: 'D'.repeat(200) });
	assert.equal(s.title.length, TITLE_MAX);
	assert.equal(s.step.length, STEP_MAX);
	assert.equal(s.detail.length, DETAIL_MAX);
	assert.ok(new TextEncoder().encode(JSON.stringify({ ...s, hr: true, zoneText: ZONE_TEXT, accent: '#aabbcc', zoneLow: 120, zoneHigh: 140 })).length < 1024);
	assert.equal(liveState({ ...base, title: '  ' }).title, 'Einheit');
	assert.equal(liveState({ ...base, stepNo: 0 }).count, '');
	const empty = liveState({ ...base, step: '', detail: '' });
	assert.deepEqual([empty.lead, empty.step], ['', 'Übung hinzufügen'], 'freie Einheit ohne Übung');
});

// Was dran ist
const set = (id, name, sets = 3) => ({ id, name, type: 'sets', sets });
const bike = { id: 'rad', name: 'Aufwärmen', type: 'timer' };
const steps = [
	{ id: 's1', kind: 'timer', title: 'Aufwärmen', items: [bike] },
	{ id: 's2', kind: 'sets', title: 'Beinpresse', items: [set('bp', 'Beinpresse')] },
	{ id: 's3', kind: 'sets', title: 'Rudern + Drücken', items: [set('ru', 'Rudern'), set('dr', 'Drücken')] },
	{ id: 's4', kind: 'check', title: 'Dehnen', items: [{ id: 'd1', type: 'check' }] }
];
const subject = (s, shown, off = []) => {
	const sets = s.sets || {};
	const ask = { titleOf: (x) => x.title, nameOf: (x) => x.name, deviceOf: (x) => (x.id === 'rad' ? 'Fahrrad' : ''), setsOf: (x) => sets[x.id] || 0, setCount: (x) => x.sets + (s.more?.[x.id] || 0), off: (x) => off.includes(x.id), secOf: () => 600 };
	const r = liveSubject({ s, steps, shown: steps[shown], ask, now });
	return [r.step, r.detail, r.stepNo, !!r.timer];
};

test('Was dran ist: nächster Satz, im Supersatz die Übung, die als Nächstes kommt', () => {
	assert.deepEqual(subject({ sets: { bp: 1 } }, 1), ['Beinpresse', 'Satz 2 von 3', 2, false]);
	assert.deepEqual(subject({ sets: { ru: 1 } }, 2), ['Drücken', 'Satz 1 von 3', 3, false]);
	assert.deepEqual(subject({ sets: { ru: 1 } }, 2, ['dr']), ['Rudern', 'Satz 2 von 3', 3, false]);
	assert.deepEqual(subject({ sets: { bp: 3 } }, 1), ['Beinpresse', 'alle Sätze erledigt', 2, false]);
	assert.deepEqual(subject({ sets: { bp: 3 }, more: { bp: 1 } }, 1), ['Beinpresse', 'Satz 4 von 4', 2, false]);
	assert.deepEqual(subject({}, 1, ['bp']), ['Beinpresse', 'heute weggelassen', 2, false]);
	assert.deepEqual(subject({}, 3), ['Dehnen', '', 4, false]);
	assert.deepEqual(subject({}, 0), ['Fahrrad', 'Aufwärmen', 1, false]);
});

test('In der Pause steht, was danach kommt, auch wenn man woanders blättert', () => {
	assert.deepEqual(subject({ sets: { bp: 1 }, rest: { from: 'bp', until: now + 9e3, total: 60 } }, 3).slice(0, 3), ['Beinpresse', 'Satz 2 von 3', 2]);
	assert.deepEqual(subject({ sets: { bp: 3 }, rest: { step: 's3', until: now + 9e3, total: 60 } }, 1).slice(0, 3), ['Rudern', 'Satz 1 von 3', 3]);
	assert.deepEqual(subject({ rest: { from: 'dr', until: now + 9e3, total: 60 } }, 2, ['dr']).slice(0, 3), ['Rudern', 'Satz 1 von 3', 3], 'Ziel inzwischen weggelassen');
});

test('Ein laufender Timer bleibt stehen, während man blättert; in der Überzeit nur auf seinem Schritt', () => {
	const run = { timers: { rad: { left: 300, since: now - 1000 } } };
	assert.deepEqual(subject(run, 1), ['Fahrrad', 'Aufwärmen', 1, true]);
	const over = { timers: { rad: { left: 10, since: now - 60000 } } };
	assert.deepEqual(subject(over, 1), ['Beinpresse', 'Satz 1 von 3', 2, false]);
	assert.deepEqual(subject(over, 0), ['Fahrrad', 'Aufwärmen', 1, true]);
	assert.deepEqual(subject({ ...run, checks: { rad: true } }, 1), ['Beinpresse', 'Satz 1 von 3', 2, false]);
	assert.equal(subject({ timers: { rad: { left: 300, since: null } } }, 0)[3], false, 'nie gestartet');
	assert.equal(subject({ timers: { rad: { left: 300, since: null, runs: [[1, 2]] } } }, 0)[3], true, 'angehalten');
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
	assert.deepEqual(Object.keys(liveState(base)).sort(), ['beganAt', 'cap', 'capOver', 'count', 'detail', 'elapsed', 'endsAt', 'lead', 'leadOver', 'mode', 'startedAt', 'step', 'title']);
	const src = readFileSync(new URL('../../src/lib/liveActivity.js', import.meta.url), 'utf8');
	assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./platform.js', './cardline.js']);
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

test('Pause und Timer zugleich: was später begonnen hat, gilt', () => {
	const ask = { titleOf: (x) => x.title, nameOf: (x) => x.name, deviceOf: () => '', setsOf: () => 0, setCount: (x) => x.sets, off: () => false, secOf: () => 600 };
	const rest = { step: 's1', until: now + 30000, total: 90 }; // begann vor 60 s
	const at = (since, left = 600) => liveSubject({ s: { rest, timers: { rad: { left, since } } }, steps, shown: steps[0], ask, now });
	assert.equal(at(now - 5000).rest, null);
	assert.equal(at(now - 80000).rest, rest);
	assert.equal(liveState({ ...base, ...at(now - 5000) }).mode, 'timer');
});

test('Melden überlappt nie: während ein Aufruf läuft, zählt danach nur der neueste Stand', async () => {
	const calls = [];
	let go;
	globalThis.__tlLiveActivity = { update: (o) => { calls.push(o.step); return new Promise((r) => { go = r; }); }, end: async () => calls.push('end') };
	try {
		const first = syncLiveActivity(liveState({ ...base, step: 'A' }), { session: 'x' });
		await new Promise((r) => setTimeout(r));
		await syncLiveActivity(liveState({ ...base, step: 'B' }));
		await syncLiveActivity(liveState({ ...base, step: 'C' }));
		assert.deepEqual(calls, ['A']);
		go();
		await new Promise((r) => setTimeout(r));
		assert.deepEqual(calls, ['A', 'C']);
		// Ende während eines laufenden Aufrufs geht nicht verloren
		await endLiveActivity();
		go();
		await first;
		assert.deepEqual(calls, ['A', 'C', 'end']);
	} finally { delete globalThis.__tlLiveActivity; }
});
