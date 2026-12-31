import { serverDate } from './dates.js';
// Laufende Einheit geräteübergreifend (Konzept docs/konzepte/einheit-geraete.md; rein): Zusammenführen zweier Stände
// derselben Einheit gegen den zuletzt gemeinsamen Stand (`base`), Geräteart und Texte.
//
// Zusammengeführt wird je oberstem Schlüssel von `tl-live`, bei den Sammlungen je Übung (`MAP_KEYS`, z. B.
// `sets[itemId]`) bzw. je Feld (`fin`). Hat nur ein Gerät etwas geändert, gilt dessen Änderung. Haben beide dieselbe
// Stelle verschieden geändert, entscheidet bei den flüchtigen Teilen (`VOLATILE`: Schritt, Pause, Uhr, Timer) still der
// neuere Stand (G), bei allem anderen (Sätze, Häkchen, Eingaben, Abschluss …) fragt die App (Entscheidung Lukas
// 14. 12. 2026: „Nur wenn beide ohne Netz geändert haben, fragt die App, welcher Stand gilt“).

/** Teile, die sich beim Bedienen von selbst ändern; bei Streit gilt der neuere Stand ohne Rückfrage (G). `touched` = Zeit der
 * letzten Änderung (liveGate.lastInput), `home` = Schalter „Heute ohne Studio“ im Tausch-Sheet (L-E39). */
export const VOLATILE = new Set(['step', 'rest', 'clock', 'timers', 'touched', 'home']);
/** Gerätegebunden (Pulsgurt-Aufzeichnung; Antwort auf „Nicht mehr im Studio?“, die nur für den Ort dieses Geräts gilt):
 * geht nie an den Server, jedes Gerät behält seinen Wert. */
export const DEVICE_ONLY = new Set(['hr', 'studioAsked']);
/** Höchstalter einer laufenden Einheit, die ein anderes Gerät still übernimmt (G: länger dauert keine Einheit). */
export const ADOPT_MAX_MS = 24 * 3600 * 1000;
/** Sammlungen, die je Schlüssel (Übung bzw. Feld) zusammengeführt werden. */
// more: weitere Arbeitssätze je Item (L-E10), added: hinzugefügte Übungen je Item-ID (L-E09), pairs: spontaner Wechsel je
// Item (L-E13), restSel: gewählte Pause je Item (L-E12), switched: Teil nach „Rest auf anderem Gerät“ → vorheriger Teil (L-E20),
// omit: weggelassene Haken eines Dehn-Blocks (L-E27), swapHint: Hinweis „Die letzten 2 Male …“ je Item erledigt (20. 12. 2026),
// less: von „Rest kürzen“ gestrichene Arbeitssätze je Item (25. 12. 2026).
export const MAP_KEYS = new Set(['sets', 'warm', 'inputs', 'checks', 'timers', 'skip', 'swaps', 'fin', 'dur', 'more', 'added', 'pairs', 'restSel', 'switched', 'omit', 'swapHint', 'less']);

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Gleichheit über JSON (Stände kommen aus JSON; Reihenfolge der Schlüssel egal). */
export function same(a, b) {
	if (a === b) return true;
	if (a == null || b == null) return a == null && b == null;
	if (typeof a !== 'object' || typeof b !== 'object') return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
	const ka = Object.keys(a).filter((k) => a[k] !== undefined);
	const kb = Object.keys(b).filter((k) => b[k] !== undefined);
	return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}

/**
 * Plan-Kopie ohne die hinzugefügten Übungen (L-E09, `added: true`): Sie stehen dort nur für ältere App-Stände, die
 * `s.added` nicht kennen; Quelle bleibt `s.added` (liveEdit.js).
 */
export const stripAdded = (blocks) => (Array.isArray(blocks) ? blocks.map((b) => (b?.items?.some((x) => x?.added) ? { ...b, items: b.items.filter((x) => !x?.added) } : b)) : blocks);
const planCore = (p) => (isObj(p) && Array.isArray(p.blocks) ? { ...p, blocks: stripAdded(p.blocks) } : p);

/** Hinzugefügte Items (aus beiden Ständen) wieder in die Plan-Kopie legen: hinter `after` bzw. ans Ende ihres Blocks. */
function withAddedItems(plan, items) {
	if (!items.length) return plan;
	const blocks = plan.blocks.map((b) => ({ ...b, items: [...(b.items || [])] }));
	for (const it of items) {
		const b = blocks.find((x) => x.id === it.block) || blocks.at(-1);
		if (!b) continue;
		let i = it.after ? b.items.findIndex((x) => x.id === it.after) : -1;
		if (it.after && i < 0) i = b.items.length - 1;
		while (b.items[i + 1]?.added && b.items[i + 1].after === it.after) i++;
		b.items.splice(i + 1, 0, it);
	}
	return { ...plan, blocks };
}

const noBudget = (p) => {
	if (!isObj(p)) return p;
	const { budget: _b, ...rest } = p;
	return rest;
};
/** `plan.budget` zweier Geräte (31. 12. 2026): Änderungen beider, Anzahl zusammengezählt; zurückgenommen gilt nur ohne Kürzung am anderen. */
function mergeBudget(base, l, r) {
	const one = pick3(base, l, r);
	if (!one.clash || !l || !r) return one.clash ? l || r : one.v;
	const list = (x) => (Array.isArray(x) ? x : []);
	const old = list(base?.changes);
	const added = (x) => list(x.changes).slice(old.length);
	const cut = (x) => Number(x?.cut) || 0;
	return {
		...r,
		to: Math.min(Number(l.to) || 0, Number(r.to) || 0),
		changes: [...new Set([...old, ...added(l), ...added(r)])],
		cut: Math.max(cut(l), cut(r), cut(l) + cut(r) - cut(base)),
		skip: [...new Set([...list(l.skip), ...list(r.skip)])]
	};
}

function pick3(base, local, remote) {
	if (same(local, base)) return { v: remote };
	if (same(remote, base) || same(local, remote)) return { v: local };
	return { clash: true };
}

/**
 * Drei-Wege-Zusammenführung. `prefer` = 'local' | 'remote' entscheidet echte Konflikte; ohne `prefer` bleiben sie offen
 * (`conflicts` = Pfade wie „sets.ex1“), der Stand nimmt dort vorläufig den eigenen Wert. `remoteNewer` entscheidet die
 * flüchtigen Teile. Ohne `base` (unbekannter gemeinsamer Stand) zählt jeder Unterschied als Änderung beider.
 * → { state, conflicts }
 */
export function mergeLive(base, local, remote, { prefer = null, remoteNewer = true } = {}) {
	const b = isObj(base) ? base : {};
	const out = {};
	const conflicts = [];
	const keys = new Set([...Object.keys(local || {}), ...Object.keys(remote || {})]);
	const take = (path, volatile, l, r) => {
		if (volatile) return remoteNewer ? r : l;
		if (prefer === 'remote') return r;
		if (prefer !== 'local') conflicts.push(path);
		return l;
	};
	for (const k of keys) {
		const l = local?.[k], r = remote?.[k], o = b[k];
		if (DEVICE_ONLY.has(k)) { if (l !== undefined) out[k] = l; continue; }
		// Plan-Kopie: ohne die hinzugefügten Übungen vergleichen (die führt `added` je Item zusammen), sonst fragte die
		// App, wenn beide Geräte ohne Netz je eine Übung hinzufügen; sie kommen unten wieder hinein.
		if (k === 'plan') {
			const lc = planCore(l), rc = planCore(r);
			const one = pick3(planCore(o), lc, rc);
			if (!one.clash) {
				if (one.v !== undefined) out.plan = one.v;
				continue;
			}
			// Beide haben „Rest kürzen“ benutzt: Die Sätze selbst führt `less`/`skip` zusammen, hier nur die Anzeige dazu
			const bare = pick3(noBudget(planCore(o)), noBudget(lc), noBudget(rc));
			if (!bare.clash && isObj(bare.v)) {
				const budget = mergeBudget(o?.budget, l?.budget, r?.budget);
				out.plan = { ...bare.v, ...(budget ? { budget } : {}) };
				continue;
			}
			const v = take(k, false, lc, rc);
			if (v !== undefined) out.plan = v;
			continue;
		}
		// Zusätzliche Ausdauer-Teile (`extra`, Liste von IDs) als Menge: Neues beider Geräte bleibt, Entferntes gilt nur,
		// wenn das andere Gerät an dem Teil nichts eingetragen hat (SYNC-10).
		if (k === 'extra' && (Array.isArray(l) || l == null) && (Array.isArray(r) || r == null)) {
			const la = l || [], ra = r || [], oa = Array.isArray(o) ? o : [];
			// „eingetragen“ = Abschluss, Timer, Haken, Dauer oder Eingaben des Teils anders als im gemeinsamen Stand
			const partOf = (st, id) => [st?.fin?.parts?.[id], ...['timers', 'checks', 'dur', 'inputs', 'switched'].map((m) => st?.[m]?.[id])];
			out.extra = [...new Set([...la, ...ra])].filter((id) => {
				if (la.includes(id) && ra.includes(id)) return true;
				if (!oa.includes(id)) return true;
				const kept = la.includes(id) ? local : remote;
				return !same(partOf(kept, id), partOf(b, id));
			});
			continue;
		}
		const top = pick3(o, l, r);
		if (!top.clash) { if (top.v !== undefined) out[k] = top.v; continue; }
		if (MAP_KEYS.has(k) && (isObj(l) || l == null) && (isObj(r) || r == null)) {
			const sub = {};
			const lo = l || {}, ro = r || {}, oo = isObj(o) ? o : {};
			for (const j of new Set([...Object.keys(lo), ...Object.keys(ro)])) {
				const one = pick3(oo[j], lo[j], ro[j]);
				// Abschluss je Ausdauer-Teil (`fin.parts[id]`): eine Ebene tiefer, sonst fragt die App, wenn zwei Geräte
				// verschiedene Teile ausfüllen (Code-Review 23. 12. 2026, SYNC-10).
				if (one.clash && k === 'fin' && j === 'parts' && isObj(lo[j]) && isObj(ro[j])) {
					const parts = {};
					const op = isObj(oo[j]) ? oo[j] : {};
					for (const id of new Set([...Object.keys(lo[j]), ...Object.keys(ro[j])])) {
						const p = pick3(op[id], lo[j][id], ro[j][id]);
						const v = p.clash ? take(`fin.parts.${id}`, false, lo[j][id], ro[j][id]) : p.v;
						if (v !== undefined) parts[id] = v;
					}
					sub[j] = parts;
					continue;
				}
				const v = one.clash ? take(`${k}.${j}`, VOLATILE.has(k), lo[j], ro[j]) : one.v;
				if (v !== undefined) sub[j] = v;
			}
			out[k] = sub;
			continue;
		}
		const v = take(k, VOLATILE.has(k), l, r);
		if (v !== undefined) out[k] = v;
	}
	if (isObj(out.plan) && Array.isArray(out.plan.blocks)) {
		const seen = new Set();
		const extra = [local?.plan, remote?.plan]
			.flatMap((p) => (Array.isArray(p?.blocks) ? p.blocks.flatMap((b) => (b?.items || []).filter((x) => x?.added).map((x) => ({ ...x, block: x.block || b.id }))) : []))
			.filter((x) => isObj(out.added) && out.added[x.id] && !seen.has(x.id) && seen.add(x.id))
			.sort((a, b) => (Number(out.added[a.id]?.at) || 0) - (Number(out.added[b.id]?.at) || 0));
		out.plan = withAddedItems(out.plan, extra);
	}
	return { state: out, conflicts };
}

/** Hat sich gegenüber `base` mehr als das Flüchtige geändert? Ohne `base` zählt jeder Stand mit Eingaben. */
export function dataChanged(base, cur) {
	if (!cur) return false;
	for (const k of new Set([...Object.keys(cur), ...Object.keys(base || {})])) {
		if (VOLATILE.has(k) || DEVICE_ONLY.has(k)) continue;
		if (!same(base?.[k], cur[k])) return true;
	}
	return false;
}

/** Grobe Geräteart für Texte („vom iPad“), ohne Kennung des Geräts. iPadOS meldet sich als Mac mit Touch. */
export function deviceLabel(ua = '', touchPoints = 0) {
	if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'iPad';
	if (/iPhone|iPod/.test(ua)) return 'iPhone';
	if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android-Handy' : 'Android-Tablet';
	return 'Computer';
}

/** „vom iPad“, gleiche Art wie hier: „von deinem anderen iPhone“, unbekannt: „von einem anderen Gerät“. */
export function fromDevice(label, own) {
	if (!label) return 'von einem anderen Gerät';
	if (label === own) return `von deinem anderen ${label}`;
	return `vom ${label}`;
}

/** „auf dem iPad“, gleiche Art: „auf deinem anderen iPhone“. */
export function onDevice(label, own) {
	if (!label) return 'auf einem anderen Gerät';
	if (label === own) return `auf deinem anderen ${label}`;
	return `auf dem ${label}`;
}

/** Uhrzeit „12:43“ (de-AT) eines ISO- bzw. PocketBase-Zeitpunkts, sonst ''. */
export function clockOf(at) {
	const t = +serverDate(at);
	if (Number.isNaN(t)) return '';
	return new Date(t).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Wo und wann eine Einheit anderswo endete (L-E21): „Auf deinem iPhone um 16:41 gespeichert.“; `saved` null =
 * unbekannt (älteres Gerät): „gespeichert oder verworfen“.
 */
export function endedText({ device = '', own = '', at = '', saved = null } = {}) {
	const where = !device ? 'Auf einem anderen Gerät' : device === own ? `Auf deinem anderen ${device}` : `Auf deinem ${device}`;
	const what = saved === true ? 'gespeichert' : saved === false ? 'verworfen' : 'gespeichert oder verworfen';
	return `${where}${at ? ` um ${at}` : ''} ${what}.`;
}

/** Unter „Einheit fortsetzen“ ab dieser Zeit ohne Abgleich: das andere Gerät hat vielleicht mehr (G, L-E21). */
export const QUIET_MS = 2 * 60 * 1000;

/**
 * Zeile unter „Einheit fortsetzen“ (L-E21), nur wenn ein anderes Gerät den Stand zuletzt geschrieben hat:
 * { line: „Zuletzt am iPhone · 16:03 · 2 Sätze“, more: „Am iPhone ist vielleicht mehr eingetragen.“ | '' }.
 * `more` nur, wenn seit über 2 min nichts kam und die Einheit läuft (das andere Gerät ist dann vielleicht ohne Netz).
 */
export function fromLine(from, s, { own = '', now = Date.now() } = {}) {
	if (!from || from.mine || !s || s.ended || from.sid !== s.sid) return null;
	const at = +serverDate(from.at);
	const where = !from.device ? 'auf einem anderen Gerät' : from.device === own ? `am anderen ${from.device}` : `am ${from.device}`;
	const n = setCount(s);
	const line = [`Zuletzt ${where}`, clockOf(from.at), n ? `${n} ${n === 1 ? 'Satz' : 'Sätze'}` : ''].filter(Boolean).join(' · ');
	const quiet = Number.isFinite(at) && now - at > QUIET_MS && !!s.clock?.since;
	const More = where[0].toUpperCase() + where.slice(1);
	return { line, more: quiet ? `${More} ist vielleicht mehr eingetragen.` : '' };
}

/** Titel, wenn die Einheit anderswo endete: nach `saved` (unbekannt = „gespeichert“, wie bisher). */
export const endedTitle = (saved) => (saved === false ? 'Einheit schon verworfen' : 'Einheit schon gespeichert');

const setsWord = (n) => `${n} ${n === 1 ? 'Satz' : 'Sätze'}`;
/** Anzahl erfasster Sätze eines Stands der laufenden Einheit. */
export const setCount = (s) => Object.values(s?.sets || {}).reduce((a, l) => a + (Array.isArray(l) ? l.length : 0), 0);
const inParens = (name, sets) => {
	const parts = [name ? `„${name}“` : '', sets == null ? '' : setsWord(sets)].filter(Boolean);
	return parts.length ? ` (${parts.join(', ')})` : '';
};
const hereLine = (name, sets) => [name ? `„${name}“` : '', sets == null ? '' : setsWord(sets)].filter(Boolean).join(', ') || 'die Einheit, die du gerade siehst';

/**
 * Übungen, deren Sätze sich in zwei Ständen derselben Einheit unterscheiden (Prüfung 23. 12. 2026, E-030):
 * [{ name, there, here }], `there` = Sätze am anderen Gerät. Namen aus dem Plan bzw. den hinzugefügten Übungen.
 */
export function setDiffs(there, here, conflicts = null) {
	const names = {};
	for (const s of [there, here]) {
		for (const it of [...(s?.plan?.blocks || []).flatMap((b) => b?.items || []), ...Object.values(s?.added || {})]) if (it?.id && it.name) names[it.id] = it.name;
	}
	const list = (s, id) => (Array.isArray(s?.sets?.[id]) ? s.sets[id] : []);
	return [...new Set([...Object.keys(there?.sets || {}), ...Object.keys(here?.sets || {})])]
		.filter((id) => names[id] && (!conflicts || conflicts.some((c) => c === `sets.${id}` || c.startsWith(`sets.${id}.`))) && !same(list(there, id), list(here, id)))
		.map((id) => ({ name: names[id], there: list(there, id).length, here: list(here, id).length }));
}

/**
 * Texte des Konflikt-Sheets je Art (`both` | `ended` | `other`). `sets`/`here`/`hereSets` (nur `other`): Sätze der
 * anderen Einheit, Name und Sätze der Einheit auf diesem Gerät.
 */
export function conflictText(kind, { device = '', own = '', at = '', name = '', saved = null, sets = null, here = '', hereSets = null, diffs = [] } = {}) {
	const from = fromDevice(device, own);
	const on = onDevice(device, own);
	const when = at ? ` (${at})` : '';
	if (kind === 'ended') {
		const first = saved == null ? `Diese Einheit wurde ${on}${when} gespeichert oder verworfen.` : endedText({ device, own, at, saved });
		// dort verworfen: Es gibt keine gespeicherte Einheit, der etwas fehlen könnte, und keine zweite
		if (saved === false) {
			return {
				title: endedTitle(saved),
				text: `${first} Behältst du sie hier, speicherst du sie mit allen Sätzen von hier.`,
				primary: 'Einheit hier verwerfen',
				secondary: 'Einheit hier behalten'
			};
		}
		return {
			title: endedTitle(saved),
			text: `${first} Was du hier seither eingetragen hast, fehlt dort. Behältst du sie hier, entsteht eine zweite Einheit mit allen Sätzen von hier.`,
			primary: 'Einheit hier verwerfen',
			secondary: 'Als zweite Einheit behalten'
		};
	}
	if (kind === 'other') {
		return {
			title: 'Zwei Einheiten laufen',
			// Beide Seiten beim Namen (Prüfung 23. 12. 2026, E-006): „die andere“ hieß im Satz die nicht gewählte, im Knopf die vom iPad
			text: `${on[0].toUpperCase()}${on.slice(1)} läuft${at ? ` seit ${at}` : ''} auch eine Einheit${inParens(name, sets)}. Auf diesem Gerät: ${hereLine(here, hereSets)}. Nur eine kann laufen, die nicht gewählte wird verworfen.`,
			// Hauptknopf = die Einheit auf dem Gerät in der Hand (Lukas 24. 12. 2026); `first` sagt dem Sheet, welche Wahl er trifft
			primary: 'Einheit von diesem Gerät fortsetzen',
			secondary: `Einheit ${from} fortsetzen`,
			first: 'local'
		};
	}
	// höchstens drei Übungen beim Namen, sonst wird das Sheet zur Liste
	const lines = diffs.slice(0, 3).map((d) => `${d.name}: ${d.there === d.here ? `beide ${setsWord(d.here)}, andere Werte` : `${on} ${setsWord(d.there)}, hier ${setsWord(d.here)}`}`);
	if (diffs.length > 3) lines.push(`und ${diffs.length - 3} weitere`);
	return {
		title: 'Auf zwei Geräten geändert',
		...(lines.length ? { lines } : {}),
		text: `Diese Einheit wurde ohne Netz auch ${on}${when} geändert, teils ${lines.length ? 'dieselben Sätze' : 'an denselben Übungen'}. Alles andere ist schon zusammengeführt.`,
		primary: `Stand ${from} nehmen`,
		secondary: 'Stand von diesem Gerät behalten'
	};
}

/**
 * Abgleich entscheiden (rein): `local` = laufende Einheit hier (oder null), `m` = `tl-live-sync`, `cur` = Stand am
 * Server (GET /api/live bzw. `current` eines 409). → { do, kind?, state?, meta? }
 *   none | adopt (Stand des anderen Geräts übernehmen) | drop (dort beendet, hier nichts eingetragen: still entfernen)
 *   | push (hochladen auf `cur.rev`) | merged (zusammengeführt: `state` übernehmen, `meta.dirty` → hochladen)
 *   | conflict (`kind` both | ended | other: fragen).
 * `meta` = Änderung an `tl-live-sync`, die vorher gilt (z. B. eigener Schreibvorgang kam an, nur die Antwort nicht).
 */
export function planSync(local, m, cur, now = Date.now()) {
	const ended = Array.isArray(cur?.ended) ? cur.ended : [];
	const stale = Array.isArray(cur?.stale) ? cur.stale : [];
	let meta = null;
	let mm = m;
	if (m.pending && cur.wid === m.pending.wid && cur.sid === m.sid) {
		meta = { rev: cur.rev, base: m.pending.state, pending: null, dirty: !same(m.pending.state, local) };
		mm = { ...m, ...meta };
	}
	const out = (r) => (meta ? { ...r, meta: { ...meta, ...(r.meta || {}) } } : r);
	if (!local) {
		const known = [...(mm.ended || []), ...(mm.gone || [])];
		const age = now - Date.parse(cur.state?.startedAt || '');
		const fresh = cur.state && cur.sid && !ended.includes(cur.sid) && !known.includes(cur.sid) && age < ADOPT_MAX_MS;
		return out({ do: fresh ? 'adopt' : 'none' });
	}
	const mine = mm.sid === local.sid;
	const base = mine ? mm.base : null;
	// Auf einem älteren Stand beendet (`stale`): Was hier steht, fehlt der gespeicherten Einheit womöglich → fragen.
	if (ended.includes(local.sid)) return out(stale.includes(local.sid) || dataChanged(base, local) ? { do: 'conflict', kind: 'ended' } : { do: 'drop' });
	if (cur.state && cur.sid === local.sid) {
		if (mine && cur.rev === mm.rev) return out({ do: mm.dirty ? 'push' : 'none' });
		// Übernehmen nur ohne eigene Eingaben seit dem letzten Abgleich (auch nicht gemeldete, z. B. ein Feld mit Fokus)
		if (mine && !mm.dirty && !dataChanged(base, local)) return out({ do: 'adopt' });
		const merged = mergeLive(base, local, cur.state);
		if (merged.conflicts.length) return out({ do: 'conflict', kind: 'both', conflicts: merged.conflicts });
		return out({ do: 'merged', state: merged.state, meta: { sid: local.sid, rev: cur.rev, base: cur.state, dirty: !same(merged.state, cur.state) } });
	}
	if (cur.state && cur.sid) return out({ do: 'conflict', kind: 'other' });
	return out({ do: 'push' });
}
