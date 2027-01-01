// Kleiner Nachbau der PocketBase-Filter und -Sortierung für den E2E-Mock (Code-Review 23. 12. 2026, TEST-03).
// Kann, was der Client sendet: Vergleiche (= != > >= < <= ~ !~), `&&`, `||`, Klammern, Werte in ' oder ", Zahlen,
// true/false/null, Punkt-Pfade über Beziehungen (`session.started`). Alles andere wirft `FilterError`; der Mock
// antwortet dann mit 400 wie der Server, statt still alles zu liefern.
export class FilterError extends Error {}

function tokens(src) {
	const out = [];
	const re = /\s*(?:(\(|\))|(&&|\|\|)|(!=|>=|<=|!~|=|>|<|~)|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(-?\d+(?:\.\d+)?)(?![\w.])|([A-Za-z_@][\w.@:]*))/y;
	let i = 0;
	while (i < src.length) {
		if (/^\s*$/.test(src.slice(i))) break;
		re.lastIndex = i;
		const m = re.exec(src);
		if (!m) throw new FilterError(`Filter nicht lesbar bei „${src.slice(i, i + 20)}“`);
		i = re.lastIndex;
		if (m[1]) out.push({ t: m[1] });
		else if (m[2]) out.push({ t: 'join', v: m[2] });
		else if (m[3]) out.push({ t: 'op', v: m[3] });
		else if (m[4] !== undefined || m[5] !== undefined) out.push({ t: 'val', v: (m[4] ?? m[5]).replace(/\\(.)/g, '$1') });
		else if (m[6] !== undefined) out.push({ t: 'val', v: Number(m[6]) });
		else if (['true', 'false', 'null'].includes(m[7])) out.push({ t: 'val', v: m[7] === 'null' ? null : m[7] === 'true' });
		else out.push({ t: 'field', v: m[7] });
	}
	return out;
}

/** Wert eines (Punkt-)Pfads; `rel(collectionField, id)` löst Beziehungen auf. */
export function valueAt(row, path, rel) {
	let cur = row;
	const parts = path.split('.');
	for (let i = 0; i < parts.length; i++) {
		if (cur == null) return undefined;
		const v = cur[parts[i]];
		cur = i < parts.length - 1 && (typeof v === 'string' || v == null) ? rel?.(parts[i], v) : v;
	}
	return stored(cur);
}

const text = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''));
// Datumswerte eines Datensatzes stehen am Server immer als „2026-12-01 09:00:00.000Z“, gleich wie sie hochgeladen wurden;
// der Vergleich selbst läuft auch dort als Text. Ein Filter mit „T“ statt Leerzeichen trifft also wie am Server daneben.
const stored = (v) => {
	if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(v)) return v;
	const t = Date.parse(v.replace(' ', 'T'));
	return Number.isNaN(t) ? v : new Date(t).toISOString().replace('T', ' ');
};
const blank = (v) => v === undefined || v === null || v === '' || v === 0 || v === false;

function compare(op, a, b) {
	if (op === '~' || op === '!~') {
		const hit = text(a).toLowerCase().includes(text(b).replace(/^%|%$/g, '').toLowerCase());
		return op === '~' ? hit : !hit;
	}
	if (op === '=' || op === '!=') {
		const eq = (blank(a) && blank(b)) || (typeof b === 'number' ? Number(a) === b : text(a) === text(b));
		return op === '=' ? eq : !eq;
	}
	const [x, y] = typeof b === 'number' ? [Number(a), b] : [text(a), text(b)];
	return op === '>' ? x > y : op === '>=' ? x >= y : op === '<' ? x < y : x <= y;
}

/** → (row) => boolean. `fields`: erlaubte Feldnamen (erstes Pfadstück), sonst `FilterError` wie ein 400 am Server. */
export function compileFilter(src, { rel = null, fields = null } = {}) {
	if (!String(src || '').trim()) return () => true;
	const ts = tokens(String(src));
	let i = 0;
	const side = () => {
		const t = ts[i++];
		if (!t || (t.t !== 'field' && t.t !== 'val')) throw new FilterError('Filter: Wert oder Feld erwartet');
		if (t.t === 'val') return () => t.v;
		if (t.v.startsWith('@')) throw new FilterError(`Filter: ${t.v} kennt der Nachbau nicht`);
		if (fields && !fields.includes(t.v.split('.')[0])) throw new FilterError(`Filter: unbekanntes Feld ${t.v}`);
		return (row) => valueAt(row, t.v, rel);
	};
	const term = () => {
		if (ts[i]?.t === '(') {
			i++;
			const inner = or();
			if (ts[i++]?.t !== ')') throw new FilterError('Filter: ) fehlt');
			return inner;
		}
		const a = side();
		const op = ts[i++];
		if (op?.t !== 'op') throw new FilterError('Filter: Vergleich erwartet');
		const b = side();
		return (row) => compare(op.v, a(row), b(row));
	};
	const and = () => {
		let f = term();
		while (ts[i]?.t === 'join' && ts[i].v === '&&') { i++; const g = term(); const h = f; f = (row) => h(row) && g(row); }
		return f;
	};
	function or() {
		let f = and();
		while (ts[i]?.t === 'join' && ts[i].v === '||') { i++; const g = and(); const h = f; f = (row) => h(row) || g(row); }
		return f;
	}
	const out = or();
	if (i < ts.length) throw new FilterError('Filter: Rest nicht lesbar');
	return out;
}

/** Sortieren wie `sort=-session.started,-created`; unbekanntes Feld → `FilterError`. */
export function sortRows(rows, sort, { rel = null, fields = null } = {}) {
	const keys = String(sort || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => ({ desc: s.startsWith('-'), path: s.replace(/^[-+]/, '') }));
	for (const k of keys) if (fields && !fields.includes(k.path.split('.')[0]) && k.path !== '@random') throw new FilterError(`Sortierung: unbekanntes Feld ${k.path}`);
	if (!keys.length) return rows;
	return [...rows].sort((a, b) => {
		for (const k of keys) {
			const x = valueAt(a, k.path, rel), y = valueAt(b, k.path, rel);
			const c = typeof x === 'number' && typeof y === 'number' ? x - y : text(x).localeCompare(text(y));
			if (c) return k.desc ? -c : c;
		}
		return 0;
	});
}
