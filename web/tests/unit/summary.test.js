import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveSummary, readSummary, recordText, recordValue, recordCompare, shortDay, summaryKpis } from '../../src/lib/summary.js';

// Erwartung mit geschütztem Leerzeichen zwischen Zahl und Einheit und um „×“ (Korrektur B2, B20)
const nb = (t) => t.replace(/(\d) (kg|s|Wdh)(?![\p{L}])/gu, '$1\u00a0$2').replace(/ × /g, '\u00a0×\u00a0');

test('Zusammenfassung wird lokal gemerkt', () => {
	saveSummary({ client_id: 'c1', sets: 14 });
	assert.equal(readSummary().client_id, 'c1');
	assert.ok(readSummary().at);
});

test('Rekord-Texte', () => {
	assert.equal(recordText({ type: 'kg', kg: 62.5, reps: 12, prevKg: 60 }), nb('62,5 kg × 12 – vorher 60 kg'));
	assert.equal(recordText({ type: 'reps', kg: 35, reps: 15, prevReps: 13 }), nb('15 Wdh mit 35 kg – vorher 13'));
	assert.equal(recordText({ type: 'reps', kg: 0, reps: 15, prevReps: 12 }), nb('15 Wdh – vorher 12'));
	assert.equal(recordText({ type: 'first', kg: 10, reps: 15 }), nb('10 kg × 15'));
	assert.equal(recordText({ type: 'time', kg: 0, reps: 0, seconds: 50, prevSeconds: 45 }), nb('50 s – vorher 45 s'));
	assert.equal(recordText({ type: 'time', kg: 10, reps: 0, seconds: 50, prevSeconds: 45 }), nb('50 s mit 10 kg – vorher 45 s'));
	assert.equal(recordText({ type: 'first', kg: 0, reps: 0, seconds: 30 }), nb('30 s'));
	assert.equal(recordText({ type: 'first', kg: 0, reps: 12 }), nb('12 Wdh'));
});

test('Kurztext des Werts (Bestwert live)', () => {
	assert.equal(recordValue({ type: 'kg', kg: 62.5, reps: 12, prevKg: 60 }), nb('62,5 kg × 12'));
	assert.equal(recordValue({ type: 'reps', kg: 0, reps: 16, prevReps: 14 }), nb('16 Wdh'));
	assert.equal(recordValue({ type: 'reps', kg: 35, reps: 15, prevReps: 13 }), nb('35 kg × 15'));
	assert.equal(recordValue({ type: 'time', kg: 5, reps: 0, seconds: 50, prevSeconds: 45 }), nb('50 s mit 5 kg'));
	assert.equal(recordValue({ type: 'time', kg: 0, reps: 0, seconds: 50 }), nb('50 s'));
});

test('Vorher/Nachher (Erfolge D2, M2; UX-Prüfung E30): „heute – vorher (Datum)“ ohne Pfeil, ältere Stände ohne Datum', () => {
	const now = new Date(2026, 11, 6, 18);
	assert.equal(shortDay(new Date(2026, 11, 3, 16).toISOString(), now), '3.12.', 'wie „pausiert bis 13.12.“ (A46)');
	assert.equal(shortDay(new Date(2025, 10, 20, 16).toISOString(), now), '20.11.2025', 'anderes Jahr mit Jahreszahl');
	assert.equal(shortDay('', now), '');
	const prevDate = new Date(2026, 11, 3, 16).toISOString();
	assert.equal(recordCompare({ type: 'kg', kg: 62.5, reps: 15, prevKg: 60, prevDate }, now), nb('62,5 kg × 15 – vorher 60 kg (3.12.)'));
	assert.equal(recordCompare({ type: 'reps', kg: 35, reps: 15, prevReps: 13, prevDate }, now), nb('15 Wdh mit 35 kg – vorher 13 Wdh (3.12.)'));
	assert.equal(recordCompare({ type: 'reps', kg: 0, reps: 15, prevReps: 12 }, now), nb('15 Wdh – vorher 12 Wdh'), 'gespeichert vor M2: ohne Datum');
	assert.equal(recordCompare({ type: 'time', kg: 10, reps: 0, seconds: 50, prevSeconds: 45, prevDate }, now), nb('50 s mit 10 kg – vorher 45 s (3.12.)'));
	assert.equal(recordCompare({ type: 'first', kg: 10, reps: 15 }, now), nb('10 kg × 15'));
	assert.equal(recordCompare({ type: 'kg', kg: 62.5, reps: 15, prevKg: 60, prevReps: 12, prevDate }, now), nb('62,5 kg × 15 – vorher 60 kg × 12 (3.12.)'));
	assert.doesNotMatch(recordCompare({ type: 'kg', kg: 62.5, reps: 15, prevKg: 60 }, now), /→/);
});

test('Rekord-Texte: Zahl und Einheit bzw. „kg × Wdh“ brechen nicht um (B20)', () => {
	assert.equal(recordValue({ type: 'kg', kg: 100, reps: 15 }), '100\u00a0kg\u00a0×\u00a015');
	assert.doesNotMatch(recordCompare({ type: 'kg', kg: 40, reps: 15, prevKg: 37.5 }), /\d (kg|s|Wdh)|kg × /);
});

test('Zusammenfassung: höchstens 4 Kennzahlen, Puls sonst als Zeile; Zone 2 nur ab 1 min (B24)', () => {
	const full = { kind: 'kraft', sets: 14, zone2: 20, kcal: 300, hr: { avg: 120, max: 150 } };
	assert.deepEqual(summaryKpis(full), { tiles: ['dauer', 'saetze', 'zone2', 'kcal'], hrLine: true });
	assert.deepEqual(summaryKpis({ ...full, zone2: 0 }), { tiles: ['dauer', 'saetze', 'kcal', 'puls'], hrLine: false });
	assert.deepEqual(summaryKpis({ kind: 'ausdauer', sets: 0, zone2: 0 }), { tiles: ['dauer'], hrLine: false });
});
