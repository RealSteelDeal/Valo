import test from 'node:test';
import assert from 'node:assert/strict';
import { compileFilter, sortRows, FilterError } from '../helpers/pbFilter.js';

const sessions = [{ id: 's1', started: '2026-12-01 10:00:00.000Z', client_id: 'a-1', type: '' }, { id: 's2', started: '2026-12-03 10:00:00.000Z', client_id: 'b-2', type: 'x' }];
const sets = [{ id: 'l1', session: 's1', set_no: 2, created: '1' }, { id: 'l2', session: 's2', set_no: 1, created: '2' }, { id: 'l3', session: 's1', set_no: 1, created: '3' }];
const rel = (field, id) => (field === 'session' ? sessions.find((s) => s.id === id) : null);

test('Filter wie der Client sie sendet: Gleichheit, Vergleich, leer, und/oder, Klammern, Punkt-Pfad', () => {
	assert.deepEqual(sessions.filter(compileFilter('client_id="b-2"')).map((s) => s.id), ['s2']);
	assert.deepEqual(sessions.filter(compileFilter('client_id="gibt-es-nicht"')), []);
	assert.deepEqual(sets.filter(compileFilter("session='s1'")).map((s) => s.id), ['l1', 'l3']);
	assert.deepEqual(sessions.filter(compileFilter("started >= '2026-12-02 00:00:00.000Z' && type = ''")), []);
	assert.deepEqual(sessions.filter(compileFilter("started >= '2026-12-01 00:00:00.000Z' && type = ''")).map((s) => s.id), ['s1']);
	assert.deepEqual(sets.filter(compileFilter('(set_no = 1 || set_no = 2) && session.started > "2026-12-02"', { rel })).map((s) => s.id), ['l2']);
	assert.deepEqual(sessions.filter(compileFilter('')).length, 2);
});

test('nicht lesbar oder unbekanntes Feld: Fehler wie ein 400 am Server', () => {
	assert.throws(() => compileFilter('client_id=="x"'), FilterError);
	assert.throws(() => compileFilter('client_id = '), FilterError);
	assert.throws(() => compileFilter('clientid = "x"', { fields: ['client_id'] }), FilterError);
	assert.throws(() => compileFilter('@request.auth.id = "x"'), FilterError);
	assert.throws(() => sortRows(sets, '-nope', { fields: ['set_no'] }), FilterError);
});

test('Sortierung: mehrere Schlüssel, absteigend, über Beziehungen', () => {
	assert.deepEqual(sortRows(sets, 'set_no,-created').map((s) => s.id), ['l3', 'l2', 'l1']);
	assert.deepEqual(sortRows(sets, '-session.started,-created', { rel }).map((s) => s.id), ['l2', 'l3', 'l1']);
	assert.deepEqual(sortRows(sets, '').map((s) => s.id), ['l1', 'l2', 'l3']);
});

test('Datum eines Datensatzes wie am Server gespeichert; Filter mit „T“ vergleicht dort als Text', () => {
	const rows = [{ id: 'a', started: '2026-12-01T10:00:00.000Z' }, { id: 'b', started: '2026-12-01 11:00:00Z' }, { id: 'c', started: '2026-12-01T13:00:00+01:00' }];
	assert.deepEqual(rows.filter(compileFilter('started >= "2026-12-01 11:00:00.000Z"')).map((r) => r.id), ['b', 'c']);
	assert.deepEqual(rows.filter(compileFilter('started >= "2026-12-01T09:00:00.000Z"')).map((r) => r.id), []);
	assert.deepEqual(sortRows(rows, '-started').map((r) => r.id), ['c', 'b', 'a']);
});
