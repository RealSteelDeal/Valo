import { weekDoneLine } from '../../src/lib/trainerLines.js';
import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
	showAchievements, withShow, weekReached, weekMoment, startCalm, planStart, weightFlash, validSeen, NO_SEEN, doneId,
	avoidedKeys, goldKeys, readSeen, writeSeen, liveFeier
} from '../../src/lib/achieve.js';
import { validProgress, mergeProgress } from '../../src/lib/progressField.js';
import { LEGACY_SHOULDER } from '../../src/lib/coach.js';
import { CSV_HEADER } from '../../src/lib/stats.js';

const src = (p) => readFile(new URL(`../../src/${p}`, import.meta.url), 'utf8');
const W = (o = {}) => ({ key: '2026-W49', kraft: 0, kraftSoll: 2, zone2: 0, soll: 40, ...o });

test('K1: Schalter „Erfolge zeigen“ – fehlt = an, nur Bool, übersteht Prüfung und Abgleich zweier Geräte', () => {
	assert.equal(showAchievements(undefined), true);
	assert.equal(showAchievements({}), true);
	assert.equal(showAchievements({ show: false }), false);
	assert.deepEqual(withShow({ v: 1, pauses: [] }, false), { v: 1, pauses: [], show: false });
	assert.equal(validProgress({ show: false }).show, false);
	assert.equal('show' in validProgress({ show: 'nein' }), false, 'kein Bool → weg (fehlt = an)');
	assert.equal(validProgress({ show: true, celebrated: {} }).show, true);
	// hier ausgeschaltet gewinnt, sonst der Stand des anderen Geräts
	assert.equal(mergeProgress({}, { show: false }, { show: true }).show, false);
	assert.equal(mergeProgress({ show: true }, { show: true }, { show: false }).show, false);
	assert.equal(mergeProgress({}, {}, { show: false }).show, false);
});

test('B3: „Woche geschafft“ nur beim Übergang – Kraft-Soll mit Serie, weekMet, später nur Zone 2, nichts danach', () => {
	// Kraft-Soll erreicht, Zone 2 offen
	assert.deepEqual(weekReached(W({ kraft: 1 }), W({ kraft: 2 }), { streak: 11 }), { kind: 'kraft', text: 'Kraft-Soll geschafft. Serie jetzt 11\u00a0Wochen.', plain: 'Kraft-Soll geschafft.' });
	assert.deepEqual(weekReached(W({ kraft: 1 }), W({ kraft: 2 }), { streak: 1 }).text, 'Kraft-Soll geschafft. Serie jetzt 1\u00a0Woche.');
	// dieselbe Einheit schließt auch Zone 2 → Woche geschafft mit Serie
	const met = W({ kraft: 2, zone2: 40 });
	assert.deepEqual(weekReached(W({ kraft: 1, zone2: 20 }), met, { streak: 3 }), { kind: 'woche', text: weekDoneLine({ key: met.key, streak: 3, kraft: 2, minutes: 40 }), plain: 'Woche geschafft.' });
	// erst eine spätere Einheit erreicht Zone 2 → ohne Serie (die hängt am Kraft-Soll)
	assert.equal(weekReached(W({ kraft: 2, zone2: 20 }), W({ kraft: 2, zone2: 45 }), { streak: 3 }).kind, 'woche');
	// jede weitere Einheit derselben Woche löst nichts aus (auch eine Bonus-Einheit)
	assert.equal(weekReached(W({ kraft: 2, zone2: 45 }), W({ kraft: 3, zone2: 60 }), { streak: 3 }), null);
	assert.equal(weekReached(W({ kraft: 2 }), W({ kraft: 3 }), { streak: 3 }), null);
	// noch nicht erreicht
	assert.equal(weekReached(W(), W({ kraft: 1 })), null);
	// ohne Kraft-Soll: nur weekMet (Zone 2)
	assert.match(weekReached(W({ kraftSoll: 0, zone2: 10 }), W({ kraftSoll: 0, zone2: 40 })).text, /^(Woche geschafft|Soll erfüllt)/);
	// ohne Soll nie
	assert.equal(weekReached(W({ kraftSoll: 0, soll: 0 }), W({ kraftSoll: 0, soll: 0, kraft: 4 })), null);
	// Vorher einer anderen Woche (erste Einheit der Woche) zählt als leer
	assert.deepEqual(weekReached(W({ key: '2026-W48', kraft: 5 }), W({ kraft: 2, kraftSoll: 1, soll: 0 }), { streak: 2 }).kind, 'woche');
});

test('B3 über die Einträge: weekMoment rechnet die Woche der Einheit und die Serie wie überall', () => {
	const now = new Date(2026, 11, 10, 18); // Do
	const ent = (d, o = {}) => ({ started: new Date(2026, 11, d, 17).toISOString(), kind: 'kraft', shoulder: 0, rpe: 0, sets: [], cardio: [], ...o });
	const before = [ent(8)];
	const after = [ent(8), ent(10)];
	const res = weekMoment({ before, after, goal: { kraft: 2, zone2: 0 }, now });
	assert.equal(res.kind, 'woche', 'Soll nur Kraft: Kraft-Soll und Woche zugleich');
	assert.match(res.text, /^(Woche geschafft|Soll erfüllt)/);
	// zweite Einheit derselben Woche über dem Soll: nichts
	assert.equal(weekMoment({ before: after, after: [...after, ent(10, { started: new Date(2026, 11, 10, 19).toISOString() })], goal: { kraft: 2, zone2: 0 }, now }), null);
	// Bonus (Ausdauer) ohne Zone-2-Soll: nichts
	assert.equal(weekMoment({ before, after: [ent(8), ent(10, { kind: 'ausdauer' })], goal: { kraft: 2, zone2: 0 }, now }), null);
});

test('B3 über die Wochengrenze: die Woche der Einheit entscheidet ihr Start, nicht das Ende nach Mitternacht', () => {
	const ent = (d, h, m = 0) => ({ started: new Date(2026, 11, d, h, m).toISOString(), kind: 'kraft', shoulder: 0, rpe: 0, sets: [], cardio: [] });
	const before = [ent(8, 17)];
	const late = ent(13, 23, 20); // So 23:20, gespeichert Mo 00:30
	const now = new Date(2026, 11, 14, 0, 30);
	const goal = { kraft: 2, zone2: 0 };
	const res = weekMoment({ before, after: [...before, late], goal, now, at: new Date(late.started) });
	assert.equal(res?.kind, 'woche');
	assert.match(res.text, /^(Woche geschafft|Soll erfüllt)/);
	// ohne `at` rechnete es die neue (offene) Woche – genau das war der Fehler
	assert.equal(weekMoment({ before, after: [...before, late], goal, now }), null);
});

test('J3: Dämpfung bei Schulterwert ab 4, „Schulterwert steigt“ und gesperrten Feldern (unbekannt = nicht feiern)', () => {
	const week = { start: new Date(2026, 11, 7) };
	const e = (d, shoulder) => ({ started: new Date(2026, 11, d, 17).toISOString(), shoulder });
	assert.equal(startCalm({ entries: [e(8, 1), e(10, 3)], week }), false);
	assert.equal(startCalm({ entries: [e(8, 1), e(10, 4)], week }), true, 'Schulterwert 4 in der auslösenden Einheit');
	assert.equal(startCalm({ entries: [e(8, 1), e(10, 2)], week, locked: true }), true);
	// shoulder_rise: 8 ruhige, dann 3, 4… (Sprung ≥ Median + 2 und ≥ 3)
	const rise = [...Array(8)].map((_, i) => e(1 + (i % 6), 0)).concat([e(10, 3)]);
	assert.equal(startCalm({ entries: rise, week }), true);
});

test('D2/J3: Bestwerte einer Übung unter „Meiden“ ohne Gold', () => {
	const exercises = [{ key: 'bp', name: 'Bankdrücken', kind: 'kraft' }, { key: 'dp', name: 'Dips am Barren', kind: 'kraft' }];
	assert.deepEqual([...avoidedKeys(['bp', 'dp'], exercises, { restrictions: [LEGACY_SHOULDER] })], ['dp'], 'Name „Dips“ = Belastung unter „Meiden“ (Ableitung)');
	assert.deepEqual([...avoidedKeys(['bp', 'dp'], exercises, { restrictions: [] })], [], 'ohne Einschränkung kein Meiden');
	assert.deepEqual([...avoidedKeys(['zz'], exercises, {})], [], 'unbekannte Übung: keine Aussage');
	// gemischt: Gold je Zeile, die gemiedene bleibt schlicht
	const records = [{ key: 'bp' }, { key: 'dp' }];
	const avoided = avoidedKeys(['bp', 'dp'], exercises, { restrictions: [LEGACY_SHOULDER] });
	assert.deepEqual([...goldKeys(records, avoided)], ['bp']);
	assert.deepEqual([...goldKeys(records, new Set())], ['bp', 'dp']);
	assert.deepEqual([...goldKeys(records, avoided, { calm: true })], [], 'gedämpft: kein Gold');
	assert.deepEqual([...goldKeys(records, avoided, { show: false })], [], 'Schalter aus: kein Gold');
	assert.deepEqual([...goldKeys([{ key: 'dp' }], avoided)], [], 'nur gemieden: kein Gold');
});

test('Startseite: Wochenziel einmal pro Woche und dann ohne Trainingstag und Erledigt; Zone 2 nur allein', () => {
	const base = { todayKey: '2026-12-10', planned: true, done: [] };
	// Kraft-Soll erreicht: Wochenziel läuft, Trainingstag nicht (gilt aber als gezeigt)
	let r = planStart({ ...base, week: W({ kraft: 2 }), done: [{ started: '2026-12-10T16:00:00.000Z' }] });
	assert.equal(r.wochenziel, true);
	assert.equal(r.heute, false);
	assert.deepEqual(r.erledigt, []);
	assert.equal(r.next.week, '2026-W49');
	assert.equal(r.next.day, '2026-12-10');
	assert.deepEqual(r.next.done.ids, ['2026-12-10T16:00:00.000Z']);
	// nochmal öffnen: nichts
	const again = planStart({ ...base, week: W({ kraft: 2 }), done: [{ started: '2026-12-10T16:00:00.000Z' }], seen: r.next });
	assert.deepEqual([again.wochenziel, again.zone2, again.heute, again.erledigt.length], [false, false, false, 0]);
	// Zone 2 allein erreicht (Kraft offen): D9 b, einmal
	r = planStart({ ...base, planned: false, week: W({ kraft: 1, zone2: 45 }) });
	assert.deepEqual([r.wochenziel, r.zone2], [false, true]);
	assert.equal(planStart({ ...base, planned: false, week: W({ kraft: 1, zone2: 45 }), seen: r.next }).zone2, false);
	// beides erreicht: kein D9 b, nur das Wochenziel
	r = planStart({ ...base, planned: false, week: W({ kraft: 2, zone2: 45 }) });
	assert.deepEqual([r.wochenziel, r.zone2], [true, false]);
});

test('Startseite: Trainingstag einmal je Tag, neu Erledigtes je Einheit, über den Upload hinweg gleich', () => {
	let r = planStart({ week: W(), todayKey: '2026-12-10', planned: true, done: [] });
	assert.equal(r.heute, true);
	r = planStart({ week: W(), todayKey: '2026-12-10', planned: true, done: [], seen: r.next });
	assert.equal(r.heute, false, 'einmal je Tag');
	r = planStart({ week: W(), todayKey: '2026-12-11', planned: true, done: [], seen: r.next });
	assert.equal(r.heute, true, 'nächster Trainingstag');
	const e = { id: 'client-1', started: '2026-12-11T16:00:00.000Z' };
	r = planStart({ week: W({ kraft: 1 }), todayKey: '2026-12-11', planned: false, done: [e], seen: r.next });
	assert.deepEqual(r.erledigt, [doneId(e)]);
	// nach dem Upload hat die Einheit eine andere ID, aber denselben Start: nicht noch einmal
	r = planStart({ week: W({ kraft: 1 }), todayKey: '2026-12-11', planned: false, done: [{ ...e, id: 'srv1' }], seen: r.next });
	assert.deepEqual(r.erledigt, []);
	// ohne bekannte Woche keine Feier
	r = planStart({ week: null, todayKey: '2026-12-11', planned: false, done: [] });
	assert.deepEqual([r.wochenziel, r.zone2], [false, false]);
});

test('Startseite: gedämpft (J3) bzw. Schalter aus (K1) – keine Feier, gilt trotzdem als gezeigt, Rückmeldungen bleiben', () => {
	for (const opt of [{ calm: true }, { show: false }]) {
		const r = planStart({ week: W({ kraft: 2 }), todayKey: '2026-12-10', planned: true, done: [], ...opt });
		assert.equal(r.wochenziel, false);
		assert.equal(r.next.week, '2026-W49', 'kommt später nicht nach');
		assert.equal(r.heute, true, 'Trainingstag ist Einladung, keine Feier');
		const z = planStart({ week: W({ kraft: 0, zone2: 45 }), todayKey: '2026-12-10', ...opt });
		assert.equal(z.zone2, false);
	}
});

test('F3 b: Rückmeldung beim Eintragen höchstens einmal je Tag; Gerätespeicher robust', () => {
	let r = weightFlash(NO_SEEN, '2026-12-10');
	assert.equal(r.flash, true);
	r = weightFlash(r.next, '2026-12-10');
	assert.equal(r.flash, false);
	assert.equal(weightFlash(r.next, '2026-12-11').flash, true);
	assert.deepEqual(validSeen({ week: 5, done: { ids: [1, 'a'] }, x: 'y' }), { v: 1, week: '', zone2: '', day: '', done: { day: '', ids: ['a'] }, weight: '', month: '' });
	assert.equal(validSeen({ month: '2026-12' }).month, '2026-12');
	assert.equal(validSeen({ done: { ids: [...Array(30)].map((_, i) => `t${i}`) } }).done.ids.length, 20);
	writeSeen({ day: '2026-12-10' });
	assert.equal(readSeen().day, '2026-12-10');
});

test('Datenschutz: Erfolge nie in Mitteilungen, CSV, Health, Push oder Service Worker', async () => {
	for (const f of ['lib/push.js', 'lib/localNotify.js', 'lib/health.js', 'lib/stats.js', 'lib/csv.js', 'service-worker.js']) {
		// nur Code, keine Kommentare (stats.js nennt „Woche geschafft“ in der Beschreibung von weekMet)
		const s = (await src(f)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
		for (const word of ['achieve', 'weekReached', 'Woche geschafft', 'Kraft-Soll geschafft', 'showAchievements', 'tl-moments', 'progress.show']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	assert.equal(CSV_HEADER.some((h) => /erfolg|geschafft/i.test(h)), false);
	// keine Punkte, Ranglisten oder Vergleiche in den Texten (Rahmen Erfolge)
	for (const t of [weekReached(W({ kraft: 1 }), W({ kraft: 2, zone2: 40 }), { streak: 4 }).text, weekReached(W({ kraft: 1 }), W({ kraft: 2 }), { streak: 4 }).text]) {
		assert.equal(/punkte|rang|platz|besser als|andere/i.test(t), false, t);
	}
	// lib/achieve.js liest weder Profilwerte noch Körperdaten für Texte
	const a = await src('lib/achieve.js');
	assert.equal(/profile|body_log|bodyLog|hr_/.test(a), false);
});

test('Bestwert live (D2/J3, M2 B2 d): nur mit Schalter, bekanntem Verlauf, ohne Schulter-Tipp, Sperre oder Meiden', () => {
	assert.equal(liveFeier(), true);
	assert.equal(liveFeier({ show: false }), false, 'Schalter „Erfolge zeigen“ aus');
	assert.equal(liveFeier({ known: false }), false, 'ohne Auswertungsstand unbekannt = nicht feiern');
	assert.equal(liveFeier({ shoulderRise: true }), false, '„Schulterwert steigt“');
	assert.equal(liveFeier({ locked: true }), false, 'Profil bzw. Tipps gesperrt');
	assert.equal(liveFeier({ avoid: true }), false, 'Übung unter „Meiden“');
});

test('Erledigt nach dem Upload nicht noch einmal: Kennung gleich für „…T…Z“ (Outbox) und „… …Z“ (Server) (A35)', () => {
	assert.equal(doneId({ started: '2026-12-10T16:00:00.000Z' }), doneId({ started: '2026-12-10 16:00:00.000Z' }));
	const base = { todayKey: '2026-12-10', planned: false, week: W({ kraft: 0 }) };
	const first = planStart({ ...base, done: [{ started: '2026-12-10T16:00:00.000Z' }] });
	assert.equal(first.erledigt.length, 1);
	const after = planStart({ ...base, done: [{ started: '2026-12-10 16:00:00.000Z' }], seen: first.next });
	assert.deepEqual(after.erledigt, []);
	// vor der Korrektur gemerkte Server-Schreibweise gilt ebenso als gezeigt
	const old = planStart({ ...base, done: [{ started: '2026-12-10T16:00:00.000Z' }], seen: { ...first.next, done: { day: '2026-12-10', ids: ['2026-12-10 16:00:00.000Z'] } } });
	assert.deepEqual(old.erledigt, []);
});
