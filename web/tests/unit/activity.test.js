import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import {
	ACTIVITY_TYPES, INTENSITIES, activityMet, countsForWho, whoLine, WHO_YES, WHO_NO, WHO_DOUBLE, metCodes, validateActivity, activityFromForm,
	activityToForm, activityLine, activityWhen, newActivityForm, defaultStart, kmRange, parseNumber
} from '../../src/lib/activity.js';
import { OUTSIDE, COMPENDIUM, activityEnergy } from '../../src/lib/energy.js';
import { pb } from '../../src/lib/pb.js';
import { enqueueActivity, readActivityQueue, flushActivities, flushActivitiesIfWaiting, changePendingActivity, onActivityQueue, pendingActivities, ACTIVITY_QUEUE_KEY, ACTIVITY_DONE_KEY, readUploadedActivities, recentActivityUploads, updateUploadedActivity } from '../../src/lib/activityOutbox.js';
import { clearAccountData, claimDevice, DEVICE_KEYS } from '../../src/lib/account.js';
import { guardSend } from '../../src/lib/safeSend.js';
import PocketBase, { BaseAuthStore } from 'pocketbase';

const now = new Date(2026, 11, 5, 12, 0).getTime();
const adult = { sex: 'm', birth_year: 1979, weight_kg: 80 };
const form = (x = {}) => ({ type: 'rad', started: '2026-12-05T10:00', duration_min: '45', km: '', avg_hr: '', intensity: 'mittel', note: '', ...x });

test('Arten und Intensitäten wie im Konzept (3.1.1, 3.1.4)', () => {
	assert.deepEqual(ACTIVITY_TYPES.map((t) => t.key), ['gehen', 'rad', 'laufen', 'schwimmen', 'wandern', 'sonstiges']);
	assert.deepEqual(ACTIVITY_TYPES.map((t) => t.label), ['Gehen', 'Radfahren', 'Laufen', 'Schwimmen', 'Wandern', 'Sonstiges']);
	assert.deepEqual(INTENSITIES.map((i) => i.key), ['leicht', 'mittel', 'anstrengend']);
	// Zahlen der relativen Skala aus WHO 2020 [6]
	assert.match(INTENSITIES[0].anchor, /2–4 von 10/);
	assert.match(INTENSITIES[1].anchor, /5–6 von 10/);
	assert.match(INTENSITIES[2].anchor, /7–8 von 10/);
	// Migration und Client kennen dieselben Werte
	const mig = readFileSync(new URL('../../../backend/pb_migrations/1797177600_activities.js', import.meta.url), 'utf8');
	assert.ok(mig.includes(JSON.stringify(ACTIVITY_TYPES.map((t) => t.key)).replaceAll(',', ', ')), 'Arten in der Migration');
	assert.ok(mig.includes(JSON.stringify(INTENSITIES.map((t) => t.key)).replaceAll(',', ', ')), 'Stufen in der Migration');
});

// Tabelle 3.1.4 des Konzepts: Code und MET je Art und Stufe (Werte am Original geprüft, Zuordnung (G)).
const TABLE = {
	gehen: [['17152', 2.8], ['17190', 3.8], ['17200', 4.8]],
	rad: [['01015', 4.3], ['01016', 7.0], ['01017', 9.0]],
	laufen: [['12010', 6.0], ['12020', 7.5], ['12145', 10.5]],
	schwimmen: [['18265', 5.3], ['18292', 5.8], ['18290', 8.0]],
	wandern: [['17081', 3.8], ['17082', 5.3], ['17080', 6.0]]
};

test('MET-Tabelle: Codes und Werte je Art und Stufe, Sonstiges ohne Wert', () => {
	for (const [type, rows] of Object.entries(TABLE)) {
		INTENSITIES.forEach(({ key }, i) => {
			const m = activityMet(type, key);
			assert.equal(m.codes[0], rows[i][0], `${type} ${key}`);
			assert.equal(m.met, rows[i][1], `${type} ${key}`);
			assert.equal(COMPENDIUM[rows[i][0]], rows[i][1]);
		});
	}
	const swim = activityMet('schwimmen', 'anstrengend');
	assert.deepEqual([swim.low, swim.met, swim.high, swim.codes], [8.0, 8.0, 9.8, ['18290', '18230']]);
	assert.deepEqual(Object.keys(OUTSIDE), Object.keys(TABLE));
	for (const k of ['leicht', 'mittel', 'anstrengend']) assert.equal(activityMet('sonstiges', k), null);
	assert.equal(activityMet('rad', 'maximal'), null);
});

test('WHO-Zählung: nur Gehen leicht und Sonstiges leicht zählen nicht', () => {
	for (const { key: type } of ACTIVITY_TYPES) {
		for (const { key: intensity } of INTENSITIES) {
			const no = (type === 'gehen' || type === 'sonstiges') && intensity === 'leicht';
			assert.equal(countsForWho({ type, intensity }), !no, `${type} ${intensity}`);
			assert.equal(whoLine({ type, intensity }), no ? WHO_NO : intensity === 'anstrengend' ? WHO_DOUBLE : WHO_YES);
		}
	}
	assert.equal(countsForWho({ type: 'rad' }), false);
	assert.equal(countsForWho(), false);
	// Grundlage: ab 3 MET (absolute Skala), MET-Werte unter 3 nur bei Gehen leicht
	assert.ok(activityMet('gehen', 'leicht').met < 3 && activityMet('wandern', 'leicht').met >= 3);
});

test('Prüfung: Grenzen von Dauer, Start, Strecke und Notiz', () => {
	assert.deepEqual(validateActivity(form(), now), {});
	assert.ok(validateActivity(form({ type: '' }), now).type);
	assert.equal(validateActivity(form({ intensity: '' }), now).intensity, 'Bitte eine Anstrengung wählen.');
	for (const d of ['0', '601', '30,5', '', 'x']) assert.ok(validateActivity(form({ duration_min: d }), now).duration_min, d);
	for (const d of ['1', '600']) assert.equal(validateActivity(form({ duration_min: d, started: '2026-12-04T10:00' }), now).duration_min, undefined, d);
	assert.equal(validateActivity(form({ started: '' }), now).started, 'Datum und Startzeit fehlen.');
	assert.equal(validateActivity(form({ started: '2026-12-05T12:01' }), now).started, 'Liegt in der Zukunft.');
	assert.equal(validateActivity(form({ started: '2026-12-05T11:30', duration_min: '36' }), now).started, 'Endet in der Zukunft.');
	assert.equal(validateActivity(form({ started: '2026-12-05T11:30', duration_min: '35' }), now).started, undefined); // 5 min nach jetzt
	for (const km of ['0,1', '14,5', '500', '12.34']) assert.equal(validateActivity(form({ km }), now).km, undefined, km);
	for (const km of ['0,09', '500,01', '1,234', 'zehn', '-3']) assert.ok(validateActivity(form({ km }), now).km, km);
	assert.equal(validateActivity(form({ type: 'schwimmen', km: '0,05' }), now).km, undefined);
	assert.ok(validateActivity(form({ type: 'schwimmen', km: '21' }), now).km);
	assert.deepEqual(kmRange('schwimmen'), [0.05, 20]);
	assert.ok(validateActivity(form({ note: 'x'.repeat(501) }), now).note);
	assert.equal(validateActivity(form({ note: 'x'.repeat(500) }), now).note, undefined);
});

test('Formular ↔ Datensatz, Vorgaben und Texte', () => {
	const f = newActivityForm(now);
	assert.deepEqual([f.type, f.duration_min, f.intensity, f.km, f.note], ['', '30', 'mittel', '', '']);
	assert.equal(f.started, '2026-12-05T11:30');
	// Start folgt der Dauer (jetzt minus Dauer, auf 5 min abgerundet); ungültige Dauer → Vorgabe 30 min
	assert.equal(defaultStart(45, now), '2026-12-05T11:15');
	assert.equal(defaultStart(7, now), '2026-12-05T11:50');
	assert.equal(defaultStart(NaN, now), '2026-12-05T11:30');
	assert.equal(defaultStart(null, now), '2026-12-05T11:30');
	const rec = activityFromForm(form({ km: '14,5', note: '  Donauinsel ' }));
	assert.deepEqual({ ...rec, started: undefined }, { started: undefined, duration_min: 45, type: 'rad', intensity: 'mittel', km: 14.5, avg_hr: 0, note: 'Donauinsel' });
	assert.equal(rec.started, new Date('2026-12-05T10:00').toISOString());
	assert.equal(activityFromForm(form()).km, 0);
	assert.deepEqual(activityToForm({ ...rec, started: rec.started.replace('T', ' ') }), form({ km: '14,5', note: 'Donauinsel' }));
	assert.equal(activityLine({ duration_min: 45, intensity: 'mittel', km: 14 }), '45\u00a0min · mittel · 14\u00a0km');
	assert.equal(activityLine({ duration_min: 20, intensity: 'leicht', km: 0 }), '20\u00a0min · leicht');
	assert.equal(activityWhen(new Date(2026, 11, 3, 17, 30)), 'Do., 3.12. · 17:30');
	assert.equal(parseNumber(''), null);
	assert.ok(Number.isNaN(parseNumber('1,2,3')));
});

test('kcal je Aktivität: Bereich wie bei Einheiten, ohne Profil und bei Sonstiges keine Zahl', () => {
	const pnow = new Date(2026, 10, 29);
	const b = 11.472 * 80 + 873.1;
	const e = activityEnergy({ type: 'rad', intensity: 'mittel', duration_min: 60 }, adult, pnow);
	assert.equal(e.active, Math.round(7.0 * 80 - b / 24));
	assert.equal(e.low, Math.round(7.0 * 80 - (b + 167) / 24));
	assert.equal(e.high, Math.round(7.0 * 80 - (b - 167) / 24));
	assert.ok(e.low < e.active && e.active < e.high);
	assert.deepEqual(e.codes, ['01016']);
	const swim = activityEnergy({ type: 'schwimmen', intensity: 'anstrengend', duration_min: 30 }, adult, pnow);
	assert.equal(swim.high, Math.round(9.8 * 80 * 0.5 - (b - 167) / 48));
	assert.equal(activityEnergy({ type: 'sonstiges', intensity: 'mittel', duration_min: 30 }, adult, pnow), null);
	assert.equal(activityEnergy({ type: 'rad', intensity: 'mittel', duration_min: 30 }, {}, pnow), null);
	assert.equal(activityEnergy({ type: 'rad', intensity: 'mittel', duration_min: 0 }, adult, pnow), null);
	// Strecke ändert nichts (G)
	assert.deepEqual(activityEnergy({ type: 'rad', intensity: 'mittel', duration_min: 60, km: 30 }, adult, pnow), e);
});

// ---------- Warteschlange ----------
let db, calls, failAt, lostAt, lostError, reject, failStatus;

async function lostAfterOk() {
	const c = guardSend(new PocketBase('http://127.0.0.1:1', new BaseAuthStore()));
	const cut = () => Promise.reject(new TypeError('network error'));
	try {
		await c.collection('activities').create({ duration_min: 30 }, { fetch: async (url) => ({ url, status: 200, headers: new Headers(), json: cut, text: cut }) });
	} catch (e) {
		return e;
	}
	throw new Error('kein Fehler');
}

beforeEach(() => {
	localStorage.clear();
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	db = [];
	calls = 0;
	failAt = -1;
	lostAt = -1;
	reject = null;
	failStatus = 0;
	pb.collection = (name) => {
		assert.equal(name, 'activities');
		return {
			create: async (d) => {
				calls++;
				if (calls === failAt) { const e = new Error('Netz weg'); e.status = failStatus; throw e; }
				if (reject?.(d)) { const e = new Error('Failed to create record.'); e.status = 400; throw e; }
				if (db.some((x) => x.client_id === d.client_id)) { const e = new Error('unique'); e.status = 400; throw e; }
				const r = { id: `a${db.length}`, ...d };
				db.push(r);
				if (calls === lostAt) throw lostError;
				return r;
			},
			getFirstListItem: async (filter) => {
				const id = /client_id="(.+)"/.exec(filter)[1];
				const r = db.find((x) => x.client_id === id);
				if (!r) { const e = new Error('404'); e.status = 404; throw e; }
				return r;
			}
		};
	};
});

const fields = (x = {}) => activityFromForm(form(x));

test('Warteschlange: ablegen und hochladen mit client_id, ein Create je Aktivität', async () => {
	const seen = [];
	const off = onActivityQueue((items, up) => seen.push([items.length, up?.id ?? null]));
	const id = enqueueActivity(fields({ note: 'Runde' }));
	assert.match(id, /^\d{14}-[0-9a-z]+$/);
	assert.equal(pendingActivities(), 1);
	assert.equal(localStorage.getItem(ACTIVITY_QUEUE_KEY) !== null, true);
	await flushActivities();
	off();
	assert.equal(db.length, 1);
	assert.deepEqual({ ...db[0], id: undefined }, { id: undefined, client_id: id, ...fields({ note: 'Runde' }), user: 'u1' });
	assert.deepEqual(readActivityQueue(), []);
	assert.deepEqual(seen.at(-1), [0, 'a0']);
});

test('Warteschlange: Netz weg → bleibt; abgerissene Antwort und zweiter Versuch legen kein Duplikat an', async () => {
	enqueueActivity(fields());
	failAt = 1;
	await flushActivities();
	assert.equal(db.length, 0);
	assert.equal(readActivityQueue().length, 1);
	assert.equal(readActivityQueue()[0].error, '');

	lostError = await lostAfterOk();
	lostAt = 2;
	await flushActivities(); // angelegt, Antwort fehlt → per client_id gefunden
	assert.equal(db.length, 1);
	assert.deepEqual(readActivityQueue(), []);

	// Eintrag kommt (z. B. aus einem älteren Speicherstand) noch einmal: 400 wegen client_id → gefunden, kein zweiter
	localStorage.setItem(ACTIVITY_QUEUE_KEY, JSON.stringify([{ ...fields(), client_id: db[0].client_id }]));
	await flushActivities();
	assert.equal(db.length, 1);
	assert.deepEqual(readActivityQueue(), []);
});

test('Warteschlange: abgewiesener Eintrag behält seinen Fehler, die übrigen laden trotzdem hoch', async () => {
	reject = (d) => d.duration_min === 999;
	enqueueActivity({ ...fields(), duration_min: 999 });
	enqueueActivity(fields({ type: 'gehen' }));
	await flushActivities();
	assert.equal(db.length, 1);
	assert.equal(db[0].type, 'gehen');
	const left = readActivityQueue();
	assert.equal(left.length, 1);
	assert.match(left[0].error, /Failed/);
});

test('Warteschlange: wartende ändern und löschen, nicht während eines Uploads', async () => {
	const id = enqueueActivity(fields());
	changePendingActivity(id, () => ({ duration_min: 50, client_id: 'anders' }));
	assert.equal(readActivityQueue()[0].duration_min, 50);
	assert.equal(readActivityQueue()[0].client_id, id);
	assert.throws(() => changePendingActivity('gibtsnicht', () => ({})), /missing/);
	let release;
	pb.collection = () => ({ create: () => new Promise((r) => (release = r)) });
	const up = flushActivities();
	assert.throws(() => changePendingActivity(id, null), /busy/);
	release({ id: 'x' });
	await up;
	const id2 = enqueueActivity(fields());
	changePendingActivity(id2, null);
	assert.deepEqual(readActivityQueue(), []);
});

test('Warteschlange: ohne Anmeldung oder offline kein Upload', async () => {
	enqueueActivity(fields());
	Object.defineProperty(pb.authStore, 'isValid', { get: () => false, configurable: true });
	await flushActivities();
	assert.equal(calls, 0);
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	Object.defineProperty(globalThis.navigator, 'onLine', { get: () => false, configurable: true });
	try {
		await flushActivities();
		assert.equal(calls, 0);
	} finally {
		Object.defineProperty(globalThis.navigator, 'onLine', { get: () => true, configurable: true });
	}
	assert.equal(readActivityQueue().length, 1);
});

test('Warteschlange ist Kontodaten: Kontowechsel und Abmelden löschen sie', () => {
	assert.equal(DEVICE_KEYS.has(ACTIVITY_QUEUE_KEY), false);
	localStorage.setItem('tl-owner', 'u1');
	enqueueActivity(fields());
	claimDevice('u2');
	assert.deepEqual(readActivityQueue(), []);
	enqueueActivity(fields());
	clearAccountData({ keepOwner: true });
	assert.equal(localStorage.getItem(ACTIVITY_QUEUE_KEY), null);
});

test('„Wie wird gerechnet?“: Codes aufsteigend, zwei Einträge mit „und“; Hinweis „erst später“ seit P4-2 weg', async () => {
	assert.equal(metCodes(activityMet('schwimmen', 'anstrengend').codes), 'Codes 18230 und 18290');
	assert.equal(metCodes(activityMet('rad', 'mittel').codes), 'Code 01016');
	const mod = await import('../../src/lib/activity.js');
	assert.equal(mod.WHO_NOT_YET, undefined);
	const { readFileSync } = await import('node:fs');
	const page = readFileSync(new URL('../../src/routes/koerper/aktivitaet/+page.svelte', import.meta.url), 'utf8');
	assert.ok(!/späteren Update|notyet/.test(page));
	assert.match(page, /Die Minuten ab mittlerer Anstrengung zählen zur Ausdauer und damit auch zum Soll/);
});

// Gemeinsame Testfälle mit backend/push/push_test.go: dieselbe WHO-Regel in JS (countsForWho) und Go (ActivityCountsForWho).
test('P4-2: WHO-Zählung gleich wie im Go-Wochenrückblick (gemeinsame Tabelle)', async () => {
	const { readFileSync } = await import('node:fs');
	const table = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/weekly_activities.json', import.meta.url), 'utf8'));
	const combos = new Set(table.who.map(([t, i]) => `${t}/${i}`));
	for (const { key: t } of ACTIVITY_TYPES) for (const { key: i } of INTENSITIES) assert.ok(combos.has(`${t}/${i}`), `${t}/${i} fehlt in der Tabelle`);
	for (const [type, intensity, counts] of table.who) assert.equal(countsForWho({ type, intensity }), counts, `${type}/${intensity}`);
	// Die MET-Werte in scheduled.go entsprechen OUTSIDE in energy.js (erster Code je Stufe).
	const go = readFileSync(new URL('../../../backend/push/scheduled.go', import.meta.url), 'utf8');
	for (const { key: t } of ACTIVITY_TYPES.filter((x) => x.key !== 'sonstiges')) {
		const row = new RegExp(`"${t}":\\s*\\{"leicht": ([\\d.]+), "mittel": ([\\d.]+), "anstrengend": ([\\d.]+)\\}`).exec(go);
		assert.ok(row, `${t} fehlt in outsideMET`);
		assert.deepEqual(row.slice(1).map(Number), INTENSITIES.map((i) => activityMet(t, i.key).met), t);
	}
	assert.ok(!/"sonstiges":\s*\{/.test(go));
});

test('Warteschlange: während eines hängenden Uploads abgelegt → derselbe Aufruf lädt beide hoch', async () => {
	const real = pb.collection;
	let release;
	let first = true;
	pb.collection = (name) => {
		const c = real(name);
		return { ...c, create: (d) => (first ? ((first = false), new Promise((r) => (release = () => r(c.create(d))))) : c.create(d)) };
	};
	const a = enqueueActivity(fields({ type: 'gehen' }));
	const up = flushActivities();
	await new Promise((r) => setImmediate(r));
	const b = enqueueActivity(fields({ type: 'laufen' }));
	const again = flushActivities(); // läuft schon: gleiches Promise, aber mit neuem Durchlauf danach
	assert.equal(again, up);
	release();
	await again;
	assert.deepEqual(db.map((x) => x.client_id).sort(), [a, b].sort());
	assert.deepEqual(readActivityQueue(), []);
});

test('Warteschlange: nur bei Wartenden hochladen; nie unter einem anderen Konto als dem Besitzer', async () => {
	await flushActivitiesIfWaiting();
	assert.equal(calls, 0);
	localStorage.setItem('tl-owner', 'anderes');
	enqueueActivity(fields());
	await flushActivitiesIfWaiting(); // Anmeldung eines anderen Kontos, bevor claimDevice die Daten entfernt
	assert.equal(calls, 0);
	assert.equal(readActivityQueue().length, 1);
	localStorage.setItem('tl-owner', 'u1');
	await flushActivitiesIfWaiting();
	assert.equal(db.length, 1);
	assert.deepEqual(readActivityQueue(), []);
});

test('Hochladen beim Öffnen von Start, Körper und Einheiten, nach dem Anmelden und im Vordergrund', () => {
	const src = (p) => readFileSync(new URL(`../../src/routes/${p}`, import.meta.url), 'utf8');
	assert.match(src('+page.svelte'), /flush\(\);\s*flushActivities\(\);/);
	assert.match(src('koerper/+page.svelte'), /flushActivitiesIfWaiting\(\)/);
	// Segment „Einheiten“ in „Verlauf“ (V20 b)
	assert.match(readFileSync(new URL('../../src/lib/SessionList.svelte', import.meta.url), 'utf8'), /flushActivitiesIfWaiting\(\)/);
	const layout = src('+layout.svelte');
	assert.match(layout, /authed && !was\) \{ hrStart\(\); flushActivitiesIfWaiting\(\);[^}]*\}/);
	assert.match(layout, /visibilityState === 'visible'\) \{ updater\.run\(\); flushActivitiesIfWaiting\(\);[^}]*\}/);
});

// Nachprüfung P4-2: eben hochgeladene Aktivitäten zählen wie `recentUploads` bei Einheiten weiter, bis der
// Auswertungsstand sie kennt – auch auf einer neu geöffneten Seite und offline (leere Warteschlange, alter Cache).
test('Hochgeladen: tl-activity-done ohne Notiz, zählt offline weiter, bis der Auswertungsstand sie kennt', async () => {
	const { buildActivities, weekSummary } = await import('../../src/lib/stats.js');
	const before = new Date(Date.now() - 60000).toISOString(); // Abruf vor dem Upload
	const started = new Date(Date.now() - 45 * 60000).toISOString();
	const id = enqueueActivity(fields({ started: started.slice(0, 16), note: 'Notiz-Probe' }));
	await flushActivities();
	assert.deepEqual(readActivityQueue(), []);
	const done = readUploadedActivities();
	assert.equal(done.length, 1);
	assert.equal(done[0].id, 'a0');
	assert.equal(done[0].client_id, id);
	assert.ok(done[0].uploadedAt);
	assert.ok(!('note' in done[0]) && !localStorage.getItem(ACTIVITY_DONE_KEY).includes('Notiz-Probe'));
	assert.ok(!('user' in done[0]));
	// Neue Seite, offline: alter Cache ohne die Aktivität, Warteschlange leer → zählt trotzdem
	const stale = { at: before, activities: [] };
	const acts = buildActivities(stale, readActivityQueue(), recentActivityUploads(readUploadedActivities(), stale.at));
	assert.equal(acts.length, 1);
	assert.equal(acts[0].pending, false);
	const [w] = weekSummary([], { weeks: 1, activities: acts, now: new Date(String(done[0].started).replace(' ', 'T')) });
	assert.equal(w.outsideCount, 1);
	assert.equal(w.bonus, 1);
	// Ein neuerer Stand gilt allein (kennt sie oder hat sie schon nicht mehr)
	assert.deepEqual(recentActivityUploads(readUploadedActivities(), new Date(Date.now() + 1000).toISOString()), []);
	// Kein Stand (offline ohne Cache): zählt
	assert.equal(recentActivityUploads(readUploadedActivities(), null).length, 1);
	// Älter als 2 Tage: fällt weg
	assert.deepEqual(recentActivityUploads(readUploadedActivities(), '', Date.now() + 3 * 86400000), []);
});

test('Hochgeladen: Bearbeiten und Löschen am Server ziehen tl-activity-done und den Auswertungs-Cache nach', async () => {
	const { patchCachedActivity, cachedStatsData } = await import('../../src/lib/stats.js');
	enqueueActivity(fields());
	await flushActivities();
	updateUploadedActivity('a0', { duration_min: 90, intensity: 'anstrengend', note: 'Notiz-Probe' });
	assert.equal(readUploadedActivities()[0].duration_min, 90);
	assert.equal(readUploadedActivities()[0].intensity, 'anstrengend');
	assert.ok(!('note' in readUploadedActivities()[0]));
	updateUploadedActivity('a0', null);
	assert.deepEqual(readUploadedActivities(), []);
	updateUploadedActivity('fremd', null); // unbekannt: nichts
	localStorage.setItem('tl-stats', JSON.stringify({ at: '2026-12-01T00:00:00.000Z', user: 'u1', sessions: [], sets: [], cardio: [], activities: [{ id: 'x1', started: '2026-12-01 08:00:00.000Z', duration_min: 30, type: 'rad', intensity: 'mittel', km: 0, client_id: 'c1' }, { id: 'x2', started: '2026-12-02 08:00:00.000Z', duration_min: 20, type: 'gehen', intensity: 'mittel', km: 0, client_id: 'c2' }] }));
	patchCachedActivity('x1', { duration_min: 60, type: 'laufen', note: 'Notiz-Probe' });
	assert.deepEqual(cachedStatsData().activities.map((a) => [a.id, a.duration_min, a.type]), [['x1', 60, 'laufen'], ['x2', 20, 'gehen']]);
	assert.ok(!localStorage.getItem('tl-stats').includes('Notiz-Probe'));
	patchCachedActivity('x2', null);
	assert.deepEqual(cachedStatsData().activities.map((a) => a.id), ['x1']);
	assert.equal(cachedStatsData().at, '2026-12-01T00:00:00.000Z'); // Abrufzeit bleibt
});

test('Hochgeladen: höchstens 10 Einträge, tl-activity-done ist Kontodaten', async () => {
	for (let i = 0; i < 12; i++) enqueueActivity(fields());
	await flushActivities();
	assert.equal(readUploadedActivities().length, 10);
	assert.equal(readUploadedActivities().at(-1).id, 'a11');
	assert.ok(!DEVICE_KEYS.has(ACTIVITY_DONE_KEY));
	clearAccountData();
	assert.equal(localStorage.getItem(ACTIVITY_DONE_KEY), null);
});

test('Mitteilungen neu planen: Layout bei jeder Änderung der Warteschlange, Seite nach Bearbeiten/Löschen am Server', () => {
	const src = (p) => readFileSync(new URL(`../../src/routes/${p}`, import.meta.url), 'utf8');
	const layout = src('+layout.svelte');
	assert.match(layout, /const replan = \(\) => \{ clearTimeout\(t\); t = setTimeout\(refreshPush, 2000\); \};/);
	assert.match(layout, /onOutbox\(replan\)/);
	assert.match(layout, /const unActs = onActivityQueue\(replan\)/);
	assert.match(layout, /unActs\(\);/);
	const page = src('koerper/aktivitaet/+page.svelte');
	assert.match(page, /function serverChanged\(fields\) \{\s*patchCachedActivity\(ref, fields\);\s*updateUploadedActivity\(ref, fields\);\s*refreshPush\(\)/);
	assert.match(page, /collection\('activities'\)\.update\(ref, fields\);[\s\S]*?serverChanged\(fields\);\s*done\('gespeichert'/);
	// Löschen mit Rückgängig (L-W05): erst nach 5 s am Server, danach Caches und Mitteilungen in deleteWait.js
	assert.match(page, /scheduleDelete\('activity', ref\)/);
	const wait = readFileSync(new URL('../../src/lib/deleteWait.js', import.meta.url), 'utf8');
	assert.match(wait, /collection\('activities'\)\.delete\(id\)[\s\S]*?patchCachedActivity\(id, null\);\s*updateUploadedActivity\(id, null\);[\s\S]*?refreshPush\(\)/);
	// Start und Verlauf lesen die gemerkten Uploads (neu geöffnete Seite, offline)
	for (const p of ['+page.svelte', 'verlauf/+page.svelte']) {
		assert.match(src(p), /let actUploaded = \$state\(readUploadedActivities\(\)\);/, p);
		assert.match(src(p), /recentActivityUploads\(actUploaded, /, p);
	}
});

// Korrektur A5: Speicher voll. Ablegen und Ändern melden es (code 'full'), statt still nichts zu speichern; die Seite
// zeigt dann keine Erfolgsmeldung.
test('Speicher voll: enqueueActivity und Ändern werfen code full, nichts abgelegt', () => {
	const real = localStorage.setItem;
	try {
		const id = enqueueActivity(fields());
		localStorage.setItem = (k, v) => { if (k === ACTIVITY_QUEUE_KEY) throw new DOMException('voll', 'QuotaExceededError'); return real(k, v); };
		assert.throws(() => enqueueActivity(fields({ note: 'zwei' })), (e) => e.code === 'full');
		assert.throws(() => changePendingActivity(id, (x) => ({ ...x, duration_min: 50 })), (e) => e.code === 'full');
		assert.equal(readActivityQueue().length, 1);
		assert.equal(readActivityQueue()[0].duration_min, 45);
	} finally {
		localStorage.setItem = real;
	}
	return readFile(new URL('../../src/routes/koerper/aktivitaet/+page.svelte', import.meta.url), 'utf8').then((page) => assert.match(page, /e\?\.code === 'full' \? FULL_TEXT/));
});

test('Warteschlange: vorübergehender Serverfehler (503, 429, 401) ist keine Abweisung, der Eintrag wartet ohne Fehler (A22)', async () => {
	for (const status of [503, 502, 429, 401]) {
		localStorage.removeItem('tl-activity-outbox');
		db = []; calls = 0; failAt = 1; failStatus = status;
		enqueueActivity(fields());
		await flushActivities();
		const left = readActivityQueue();
		assert.equal(left.length, 1, String(status));
		assert.ok(!left[0].error, String(status));
		await flushActivities(); // später klappt es
		assert.equal(readActivityQueue().length, 0, String(status));
		assert.equal(db.length, 1, String(status));
	}
});
