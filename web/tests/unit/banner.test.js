import '../helpers/tz.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveBar, uploadBar } from '../../src/lib/banner.js';
import { bottomBars } from '../../src/lib/priority.js';

// Untere Leisten (Paket C1 16. 12. 2026): „Einheit läuft“ (L-S05) und „Hochladen“ (L-S20), Reihenfolge M-07
const NOW = Date.parse('2026-12-16T15:00:00Z');
const s = (more = {}) => ({ plan: { name: 'Ganzkörper · Krafttag', kind: 'kraft' }, clock: { acc: 1421, since: null }, ...more });

test('liveBar: Name ohne Zusatz, laufende Zeit, Pause, Pause vorbei (M-02), beendet', () => {
	assert.deepEqual(liveBar(s(), NOW), { text: 'Einheit läuft · Ganzkörper', time: '23:41', mode: 'run', kind: 'kraft' });
	assert.equal(liveBar(s({ clock: { acc: 3600, since: NOW - 61000 } }), NOW).time, '1:01:01');
	assert.deepEqual(liveBar(s({ rest: { until: NOW + 45000, total: 90 } }), NOW), { text: 'Einheit läuft · Ganzkörper', time: 'Pause 0:45', mode: 'rest', kind: 'kraft' });
	assert.deepEqual(liveBar(s({ rest: { until: NOW - 12000, total: 90 } }), NOW), { text: 'Pause vorbei', time: 'seit 0:12', mode: 'over', kind: 'kraft' });
	assert.equal(liveBar(s({ ended: '2026-12-16T14:00:00Z' }), NOW).text, 'Einheit abschließen · Ganzkörper');
	assert.equal(liveBar(s({ plan: { name: 'Mittwoch · Ausdauer', kind: 'ausdauer' } }), NOW).kind, 'ausdauer');
	assert.equal(liveBar(null), null);
});

test('uploadBar: wartet, lädt, noch nicht geklappt mit Uhrzeit, ohne Netz, Anmeldung abgelaufen', () => {
	assert.equal(uploadBar({ count: 0 }), null);
	assert.deepEqual(uploadBar({ count: 1 }), { text: '1 Einheit wartet aufs Hochladen', sub: '', action: 'retry', busy: false });
	assert.equal(uploadBar({ count: 2, trying: true }).busy, true);
	assert.deepEqual(uploadBar({ count: 2, online: false }), { text: '2 Einheiten warten aufs Hochladen', sub: 'Lädt mit Netz von selbst.', action: null, busy: false });
	const at = new Date(2026, 11, 16, 10, 42).getTime();
	const f = uploadBar({ count: 2, failedAt: at, status: 503 });
	assert.equal(f.text, 'Noch nicht geklappt, 10:42');
	assert.match(f.sub, /^2 Einheiten warten · Server gerade nicht erreichbar/);
	assert.equal(uploadBar({ count: 1, failed: true, status: 422, code: 'exercise' }).sub, 'Eine Übung der Einheit kennt die App hier nicht. Im Verlauf öffnen und die Übung tauschen.');
	assert.match(uploadBar({ count: 1, failed: true, status: 422 }).sub, /^Der Server hat die Einheit nicht angenommen/);
	assert.deepEqual(uploadBar({ count: 2, status: 401 }), { text: 'Anmeldung abgelaufen · 2 Einheiten warten', sub: '', action: 'relogin', busy: false });
});

test('M-07: Leisten in fester Reihenfolge, Start höchstens zwei, „Einheit läuft“ nie auf Start', () => {
	assert.deepEqual(bottomBars({ upload: true, live: true, banner: true }), ['upload', 'live', 'banner']);
	assert.deepEqual(bottomBars({ upload: true, live: true, banner: true }, { start: true }), ['upload', 'banner']);
	// AppBanner rendert die Leisten in dieser Reihenfolge
	const src = readFileSync(new URL('../../src/lib/AppBanner.svelte', import.meta.url), 'utf8');
	const at = (k) => src.indexOf(`bars.includes('${k}')`);
	assert.ok(at('upload') > 0 && at('upload') < at('live') && at('live') < src.indexOf('{#if kind}'));
});
