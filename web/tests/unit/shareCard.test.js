import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shareContent, shareableRecords, recordValueText, recordPrevText, altText, fileName, wrap, layout, cardDate } from '../../src/lib/shareCard.js';
import { recordsAt } from '../../src/lib/records.js';
import { fileOutMode, giveFile } from '../../src/lib/fileOut.js';

process.env.TZ = 'Europe/Vienna';
const NB = ' ';
const plain = (s) => s.replace(/ /g, ' ');

const base = { started: '2026-12-04T17:30:00.000Z', kind: 'kraft', name: 'Ganzkörper · Beine', duration_min: 45, sets: 12, zone2: 20, records: [{ key: 'bp', name: 'Bankdrücken', type: 'kg', kg: 80, reps: 8, prevKg: 77.5, tracking: 'weight_reps' }] };

test('Whitelist: vergiftete Felder landen nie in Inhalt, Alt-Text oder Dateiname', () => {
	const poison = { ...base, hr: { avg: 147, max: 181 }, kcal: 432, shoulder: 7, rpe: 9, note: 'GEHEIMNOTIZ', weight: 93.4, profile: { weight_kg: 93.4 }, coach: { restrictions: ['schulter'] }, budget: { minutes: 30, from: 75 } };
	for (const kind of ['einheit', 'bestwert']) {
		const c = shareContent(kind, poison);
		const all = JSON.stringify(c) + altText(c) + fileName(kind, poison.started);
		for (const bad of ['147', '181', '432', 'GEHEIMNOTIZ', '93,4', '93.4', 'schulter', 'Gekürzt', '17:30', '18:30']) assert.ok(!all.includes(bad), `${kind}: ${bad}`);
	}
});

test('Einheit: Datum ohne Uhrzeit, Art, Name, Kennzahlen, Bestwert; Schalter', () => {
	const c = shareContent('einheit', base);
	assert.equal(c.date, `Fr.${NB}4.12.2026`);
	assert.equal(cardDate(base.started), c.date);
	assert.equal(c.eyebrow, 'Kraft');
	assert.equal(c.title, 'Ganzkörper · Beine');
	assert.deepEqual(c.stats, [{ value: '45', unit: 'min' }, { value: '12', unit: 'Sätze' }, { value: '20', unit: 'min Ausdauer' }]);
	assert.equal(plain(c.record.value), '80 kg × 8');
	assert.equal(plain(altText(c)), 'Fr. 4.12.2026 · Kraft · Ganzkörper · Beine · 45 min · 12 Sätze · 20 min Ausdauer · Neuer Bestwert: Bankdrücken 80 kg × 8');
	assert.equal(shareContent('einheit', base, { name: false }).title, '');
	assert.deepEqual(shareContent('einheit', base, { stats: false }).stats, [{ value: '20', unit: 'min Ausdauer' }]);
	assert.equal(shareContent('einheit', { ...base, zone2: 0 }).stats.length, 2);
	assert.equal(shareContent('einheit', base, { record: false }).record, null);
	assert.equal(shareContent('einheit', { ...base, kind: 'ausdauer', sets: 0 }).eyebrow, 'Ausdauer');
	assert.deepEqual(shareContent('einheit', { ...base, sets: 1 }).stats[1], { value: '1', unit: 'Satz' });
});

test('Bestwert: nur echte Steigerungen, Texte je Erfassungsart', () => {
	assert.equal(shareableRecords([{ type: 'first' }, { type: 'kg' }, null]).length, 1);
	const first = shareContent('bestwert', { ...base, records: [{ key: 'x', name: 'X', type: 'first', kg: 50, reps: 10 }] });
	assert.equal(first.kind, 'einheit', 'ohne echten Bestwert keine Bestwert-Karte');
	assert.equal(first.record, null);
	const c = shareContent('bestwert', base);
	assert.equal(c.eyebrow, 'Neuer Bestwert');
	assert.equal(c.title, 'Bankdrücken');
	assert.equal(plain(c.record.prev), 'vorher 77,5 kg');
	const cases = [
		[{ type: 'reps', kg: 80, reps: 10, prevReps: 8, tracking: 'weight_reps' }, '80 kg × 10', 'vorher 8 Wdh'],
		[{ type: 'kg', kg: 20, reps: 8, prevKg: 25, tracking: 'assisted' }, '8 Wdh mit 20 kg Gegengewicht', 'vorher 25 kg Gegengewicht'],
		[{ type: 'reps', kg: 20, reps: 10, prevReps: 8, tracking: 'assisted' }, '10 Wdh mit 20 kg Gegengewicht', 'vorher 8 Wdh'],
		[{ type: 'reps', kg: 0, reps: 16, prevReps: 14, tracking: 'bodyweight' }, '16 Wdh', 'vorher 14 Wdh'],
		[{ type: 'time', kg: 5, reps: 0, seconds: 50, prevSeconds: 45, tracking: 'time' }, '50 s mit 5 kg', 'vorher 45 s'],
		[{ type: 'time', kg: 0, reps: 0, seconds: 50, prevSeconds: 45, tracking: 'time' }, '50 s', 'vorher 45 s'],
		[{ type: 'kg', kg: 62.5, reps: 12, prevKg: 60 }, '62,5 kg × 12', 'vorher 60 kg'] // ältere Zusammenfassung ohne tracking
	];
	for (const [r, v, p] of cases) {
		assert.equal(plain(recordValueText(r)), v);
		assert.equal(plain(recordPrevText(r)), p);
	}
	// Auswahl des zweiten Bestwerts
	const two = { ...base, records: [...base.records, { key: 'lz', name: 'Latzug', type: 'kg', kg: 60, reps: 10, prevKg: 55 }] };
	assert.equal(shareContent('bestwert', two, { recordIndex: 1 }).title, 'Latzug');
	assert.equal(shareContent('bestwert', two, { recordIndex: 9 }).title, 'Latzug');
});

test('Dateiname valo-… mit dem Kalendertag in Ortszeit, ohne Namen', () => {
	assert.equal(fileName('einheit', '2026-12-04T23:30:00.000Z'), 'valo-einheit-2026-12-05.png');
	assert.equal(fileName('bestwert', base.started), 'valo-bestwert-2026-12-04.png');
});

test('Umbruch: höchstens 2 Zeilen mit „…“, Wort ohne Leerzeichen wird geteilt', () => {
	const m = (s) => s.length * 10;
	assert.deepEqual(wrap('kurz', 100, 2, m), ['kurz']);
	const long = wrap('a'.repeat(5) + ' ' + 'b '.repeat(60), 100, 2, m);
	assert.equal(long.length, 2);
	assert.ok(long[1].endsWith('…'));
	assert.ok(long.every((l) => m(l) <= 100));
	const word = wrap('x'.repeat(35), 100, 2, m);
	assert.equal(word.length, 2);
	assert.ok(word[1].endsWith('…'));
	assert.ok(word.every((l) => m(l) <= 100));
	const ops = layout(shareContent('einheit', { ...base, name: 'Sehr '.repeat(40) }), (s) => s.length * 20, { heading: 'H', sans: 'S' });
	assert.ok(ops.filter((o) => o.t === 'text' && o.font.includes('88px')).length <= 2);
});

test('recordsAt: nur Einheiten, die vorher begonnen haben, unabhängig vom Anlegen; die Einheit selbst nie', () => {
	const set = (kg, reps) => ({ key: 'bp', kg, reps, type: '' });
	const entry = { id: 's2', started: '2026-12-04T10:00:00Z', sets: [set(80, 8)] };
	const earlierStart = { id: 's1', started: '2026-12-01T10:00:00Z', sets: [set(77.5, 8)] }; // später nachgetragen
	const laterStart = { id: 's3', started: '2026-12-06T10:00:00Z', sets: [set(90, 8)] }; // früher gespeichert, später begonnen
	const r = recordsAt(entry, [laterStart, entry, earlierStart]);
	assert.deepEqual(r.map((x) => [x.type, x.kg, x.prevKg]), [['kg', 80, 77.5]]);
	assert.equal(recordsAt(entry, [entry])[0].type, 'first');
	const warm = { ...entry, sets: [{ ...set(100, 5), type: 'warmup' }, set(80, 8)] };
	assert.equal(recordsAt(warm, [earlierStart])[0].kg, 80, 'nur Arbeitssätze');
});

test('fileOut: Teilen, Download bzw. in der App ohne Teilen-Blatt nichts', async () => {
	const file = { name: 'x.png' };
	assert.equal(fileOutMode(file, { nav: { canShare: () => true }, native: false }), 'share');
	assert.equal(fileOutMode(file, { nav: {}, native: false }), 'download');
	assert.equal(fileOutMode(file, { nav: { canShare: () => false }, native: true }), null);
	assert.equal(fileOutMode(file, { nav: { canShare: () => { throw new Error('x'); } }, native: false }), 'download');
	assert.equal(await giveFile(file, 'share', { nav: { share: async () => {} } }), 'shared');
	assert.equal(await giveFile(file, 'share', { nav: { share: async () => { throw Object.assign(new Error(''), { name: 'AbortError' }); } } }), 'aborted');
	await assert.rejects(giveFile(file, 'share', { nav: { share: async () => { throw new Error('nope'); } } }));
	let got = null;
	assert.equal(await giveFile(file, 'download', { download: (f, n) => (got = n) }), 'downloaded');
	assert.equal(got, 'x.png');
});

test('Datenschutz: Teilen nie in Mitteilungen, CSV, Health; keine Hex-Werte in den Dateien', () => {
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js', 'csv.js']) {
		assert.doesNotMatch(readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8'), /shareCard|ShareSheet/, f);
	}
	for (const f of ['shareCard.js', 'shareImage.js', 'ShareSheet.svelte', 'PlanShareSheet.svelte', 'fileOut.js']) {
		assert.doesNotMatch(readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8'), /#[0-9a-fA-F]{3,6}\b|rgb\(|hsl\(/, f);
	}
});
