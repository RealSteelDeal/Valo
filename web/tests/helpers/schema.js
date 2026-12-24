// Feldliste je Collection aus den Migrationen (Code-Review 23. 12. 2026, TEST-06 Stufe 1 und TEST-04): ein Nachbau,
// der nur `new Collection({ name, fields })`, `collection.fields.add(...)`/`addAt`/`removeByName`/`removeById` und
// `app.save`/`app.delete` mitschreibt. Datenänderungen der Migrationen laufen ins Leere.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = new URL('../../../backend/pb_migrations/', import.meta.url);

// Alles, was der Nachbau nicht kennt: ein Objekt, das jeden Zugriff und Aufruf schluckt.
const sink = () => {
	const f = function () {};
	return new Proxy(f, {
		get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : k === 'then' ? undefined : sink()),
		apply: () => sink(),
		construct: () => sink(),
		set: () => true
	});
};

const SYSTEM = ['id', 'created', 'updated'];
const AUTH = ['email', 'emailVisibility', 'verified', 'password', 'tokenKey', 'name', 'avatar'];

function fieldBag(list = []) {
	const names = [];
	const add = (f) => { const n = f?.name; if (n && !names.includes(n)) names.push(n); };
	list.forEach(add);
	return {
		names,
		add: (...fs) => fs.forEach(add),
		addAt: (_i, ...fs) => fs.forEach(add),
		addMarshaledJSON: (json) => { try { [].concat(JSON.parse(json)).forEach(add); } catch { /* ohne Wirkung */ } },
		addMarshaledJSONAt: (_i, json) => { try { [].concat(JSON.parse(json)).forEach(add); } catch { /* ohne Wirkung */ } },
		removeByName: (n) => { const i = names.indexOf(n); if (i >= 0) names.splice(i, 1); },
		removeById: () => {},
		getByName: (n) => (names.includes(n) ? sink() : null),
		getById: () => sink(),
		fieldNames: () => names
	};
}

/** → { [collection]: string[] } nach allen Migrationen (mit den Systemfeldern). */
export function loadSchema() {
	const cols = new Map([['users', { name: 'users', id: 'users', type: 'auth', fields: fieldBag(AUTH.map((name) => ({ name }))), indexes: [] }]]);
	const find = (n) => {
		const c = cols.get(n) || [...cols.values()].find((x) => x.id === n);
		if (!c) throw new Error(`Collection ${n} fehlt`);
		return c;
	};
	const field = class { constructor(o) { Object.assign(this, o); } };
	class Collection {
		constructor(o = {}) {
			Object.assign(this, o);
			this.id = o.id || o.name;
			this.fields = fieldBag(o.fields || []);
			this.indexes = o.indexes || [];
		}
		addIndex() {}
		removeIndex() {}
	}
	const app = new Proxy({
		findCollectionByNameOrId: find,
		save: (x) => { if (x instanceof Collection) cols.set(x.name, x); },
		delete: (x) => { if (x?.name && cols.get(x.name) === x) cols.delete(x.name); },
		importCollections: () => {}
	}, { get: (t, k) => (k in t ? t[k] : sink()) });
	const failed = [];
	for (const f of readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) {
		let up = null;
		const names = ['migrate', 'Collection', 'Record', 'Field', 'TextField', 'NumberField', 'BoolField', 'JSONField', 'SelectField', 'DateField', 'AutodateField', 'RelationField', 'FileField', 'EmailField', 'URLField', 'EditorField', 'PasswordField', 'GeoPointField', 'DynamicModel', 'Dao', 'unmarshal', '$security', '$os', '$app', 'console'];
		const args = [(u) => { up = u; }, Collection, sink(), field, field, field, field, field, field, field, field, field, field, field, field, field, field, field, sink(), sink(), (o) => o, sink(), sink(), app, { log() {}, warn() {}, error() {} }];
		try {
			new Function(...names, readFileSync(fileURLToPath(new URL(f, dir)), 'utf8'))(...args);
			up(app);
		} catch (e) {
			failed.push(`${f}: ${e.message}`);
		}
	}
	const out = {};
	for (const c of cols.values()) out[c.name] = [...new Set([...SYSTEM, ...c.fields.names])];
	return { schema: out, failed };
}
