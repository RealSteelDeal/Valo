// Liest Übungen und Vorlagen direkt aus den Daten-Migrationen, damit Tests
// immer gegen den echten Plan laufen.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = new URL('../../../backend/pb_migrations/', import.meta.url);
export const FILES = ['1764230500_seed_plan.js', '1795795200_exercise_help.js', '1796227200_cardio_alternatives.js', '1796745700_exercise_catalog.js', '1796918400_exercise_traits.js', '1796918500_exercise_catalog_2.js', '1797091200_exercise_catalog_3.js', '1798473600_texts_wortliste.js', '1798646400_texts_help_punct.js', '1798732803_texts_supersatz.js', '1798819701_exercise_text_nbsp.js', '1798819801_routine_names.js', '1798819901_cardio_five.js'];

/** Datensatz wie in der JS-Migration von PocketBase; `d` ist die Zeile in `out`. */
export class Record {
	constructor(c) { this.c = c.name ?? c; this.d = {}; }
	get id() { return this.d.id; }
	set(k, v) { this.d[k] = v; }
	get(k) { return this.d[k]; }
	getString(k) { const v = this.d[k]; return v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''); }
	getInt(k) { return Math.trunc(Number(this.d[k]) || 0); }
	getBool(k) { return !!this.d[k]; }
}
const wrap = (c, row) => Object.assign(new Record(c), { d: row });

// Kleiner Nachbau der PocketBase-Filter, soweit die Migrationen sie brauchen: `a = b`, `a ~ b`
// (enthält, auch in JSON), verbunden mit `&&` bzw. `||`; Werte als {:name} oder 'Text'.
function matcher(filter, params = {}) {
	const value = (v) => (v.startsWith('{:') ? params[v.slice(2, -1)] : v.replace(/^'(.*)'$/, '$1'));
	const cond = (part) => {
		const [, field, op, raw] = part.trim().match(/^(\w+)\s*(=|~)\s*(.+)$/);
		const want = String(value(raw.trim()) ?? '');
		return (row) => {
			const v = row[field];
			const s = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
			return op === '=' ? s === want : s.includes(want);
		};
	};
	if (filter.includes('||')) {
		const parts = filter.split('||').map(cond);
		return (row) => parts.some((f) => f(row));
	}
	const parts = filter.split('&&').map(cond);
	return (row) => parts.every((f) => f(row));
}

/**
 * Nachbau der App-Schnittstelle, soweit die Daten-Migrationen sie brauchen. `out` hält die
 * Collections als Arrays von Zeilen. Löschen einer Vorlage leert sessions.template wie PocketBase
 * bei einer optionalen Relation.
 */
export function fakeApp(out) {
	const rows = (c) => (out[c] ||= []);
	return {
		findCollectionByNameOrId: (n) => ({ name: n, fields: { add() {}, removeByName() {}, getByName: () => ({}) } }),
		findFirstRecordByData: (c, k, v) => {
			const row = rows(c).find((r) => r[k] === v);
			if (!row) throw new Error('not found');
			return wrap(c, row);
		},
		findRecordById: (c, id) => {
			const row = rows(c).find((r) => r.id === id);
			if (!row) throw new Error('not found');
			return wrap(c, row);
		},
		findAllRecords: (c) => rows(c).map((row) => wrap(c, row)),
		findFirstRecordByFilter: (c, filter, params) => {
			const row = rows(c).find(matcher(filter, params));
			if (!row) throw new Error('not found');
			return wrap(c, row);
		},
		findRecordsByFilter: (c, filter, _sort, _limit, _offset, params) => rows(c).filter(matcher(filter, params)).map((row) => wrap(c, row)),
		saveNoValidate: (r) => {
			if (!(r instanceof Record) || !r.d.id) return; // vorhandene Zeile: Änderungen stehen schon in r.d
		},
		save: (r) => {
			if (!(r instanceof Record) || r.d.id) return; // Collections und vorhandene Zeilen
			r.d.id = `${r.c}_${rows(r.c).length}`;
			rows(r.c).push(r.d);
		},
		delete: (r) => {
			out[r.c] = rows(r.c).filter((x) => x.id !== r.id);
			if (r.c === 'templates') for (const s of rows('sessions')) if (s.template === r.id) s.template = '';
		}
	};
}

/** Eine Migration ausführen. `DateImpl` ersetzt `Date` (feste Uhrzeit im Test). */
export function runMigration(file, app, { down = false, DateImpl = Date } = {}) {
	let up, dn;
	const fields = class {};
	new Function('migrate', 'Record', 'JSONField', 'NumberField', 'BoolField', 'SelectField', 'TextField', 'Date', readFileSync(fileURLToPath(new URL(file, dir)), 'utf8'))(
		(u, d) => { up = u; dn = d; }, Record, fields, fields, fields, fields, fields, DateImpl
	);
	(down ? dn : up)(app);
}

/** `before` (Dateiname einer Migration): Stand unmittelbar davor, für Tests dieser Migration. */
export function loadSeed({ before = '' } = {}) {
	const out = { exercises: [], templates: [] };
	const app = fakeApp(out);
	for (const f of FILES) if (!before || f < before) runMigration(f, app);
	return out;
}
