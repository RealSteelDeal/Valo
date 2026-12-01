import { pb } from './pb.js';
import { baseKey, ownKey } from './data.js';

// Vorlagen selbst anpassen: Formularmodell ↔ Vorlage (templates.blocks/phases), Prüfung, Speichern
// als eigene Kopie (ersetzt die Standardvorlage, siehe planTemplates), Zurücksetzen löscht die Kopie.

export const GROUPS = ['', 'A', 'B', 'C', 'D', 'E', 'F'];
const PHASE_SETS = 'phase.sets';

const itemKind = (it, exKind) => (it.seconds != null && it.seconds !== '' ? 'timer' : exKind === 'kraft' ? 'sets' : 'check');

export function toForm(tpl, exercises) {
	const kindOf = Object.fromEntries(exercises.map((e) => [e.key, e.kind]));
	return {
		name: tpl.name,
		phases: (tpl.phases || []).map((p) => ({ key: p.key, label: p.label, sets: String(p.sets), kraft_min: String(p.kraft_min), cardio_min: String(p.cardio_min) })),
		blocks: tpl.blocks.map((b) => ({
			id: b.id,
			name: b.name,
			hint: b.hint || '',
			minutes: typeof b.minutes === 'string' ? b.minutes : String(b.minutes ?? ''),
			items: b.items.map((it) => {
				const kind = itemKind(it, kindOf[it.exercise]);
				return {
					kind,
					exercise: it.exercise,
					group: it.group || '',
					sets: it.sets === PHASE_SETS ? 'phase' : String(it.sets ?? 1),
					reps: it.reps || '',
					rest: String(it.rest ?? 0),
					seconds: typeof it.seconds === 'string' ? it.seconds : it.seconds != null ? String(Math.round(it.seconds / 60)) : ''
				};
			})
		}))
	};
}

const num = (v) => Number(String(v).replace(',', '.'));
const phaseLinked = (v) => typeof v === 'string' && v.startsWith('phase.');

export function fromForm(form) {
	return {
		name: form.name.trim(),
		phases: form.phases.map((p) => ({ key: p.key, label: p.label.trim(), sets: num(p.sets), kraft_min: num(p.kraft_min), cardio_min: num(p.cardio_min) })),
		blocks: form.blocks.map((b) => ({
			id: b.id,
			name: b.name.trim(),
			...(b.hint ? { hint: b.hint } : {}),
			minutes: phaseLinked(b.minutes) ? b.minutes : num(b.minutes) || 0,
			items: b.items.map((it) => {
				if (it.kind === 'timer') return { exercise: it.exercise, seconds: phaseLinked(it.seconds) ? it.seconds : Math.round(num(it.seconds) * 60) };
				const out = { exercise: it.exercise, sets: it.sets === 'phase' ? PHASE_SETS : num(it.sets), reps: it.reps.trim() };
				if (it.kind === 'sets') {
					if (it.group) out.group = it.group;
					if (num(it.rest) > 0) out.rest = num(it.rest);
				}
				return out;
			})
		}))
	};
}

/** Fehlertexte nach Pfad, z. B. { 'blocks.2.items.1.reps': 'Wiederholungen fehlen' }; leer = gültig. */
export function validatePlan(form, exercises) {
	const err = {};
	const keys = new Set(exercises.map((e) => e.key));
	const between = (v, a, b) => Number.isFinite(num(v)) && num(v) >= a && num(v) <= b;
	if (!form.name.trim()) err.name = 'Name fehlt';
	form.phases.forEach((p, i) => {
		if (!between(p.sets, 1, 10)) err[`phases.${i}.sets`] = '1–10';
		if (!between(p.kraft_min, 5, 120)) err[`phases.${i}.kraft_min`] = '5–120';
		if (!between(p.cardio_min, 0, 120)) err[`phases.${i}.cardio_min`] = '0–120';
	});
	let count = 0;
	form.blocks.forEach((b, bi) => {
		if (!b.name.trim()) err[`blocks.${bi}.name`] = 'Name fehlt';
		if (!phaseLinked(b.minutes) && !between(b.minutes, 0, 180)) err[`blocks.${bi}.minutes`] = '0–180';
		b.items.forEach((it, ii) => {
			count++;
			const p = `blocks.${bi}.items.${ii}`;
			if (!keys.has(it.exercise)) err[`${p}.exercise`] = 'Übung wählen';
			if (it.kind === 'timer') {
				if (!phaseLinked(it.seconds) && !between(it.seconds, 1, 180)) err[`${p}.seconds`] = '1–180 min';
				return;
			}
			if (it.sets !== 'phase' && !between(it.sets, 1, 10)) err[`${p}.sets`] = '1–10';
			if (!it.reps.trim() || it.reps.length > 20) err[`${p}.reps`] = 'z. B. 12–15';
			if (it.kind === 'sets' && !between(it.rest || 0, 0, 600)) err[`${p}.rest`] = '0–600 s';
			if (!GROUPS.includes(it.group)) err[`${p}.group`] = 'A–F';
		});
	});
	if (!count) err.blocks = 'Mindestens eine Übung';
	return err;
}

export function moveItem(list, i, dir) {
	const j = i + dir;
	if (j < 0 || j >= list.length) return list;
	const out = [...list];
	[out[i], out[j]] = [out[j], out[i]];
	return out;
}

/** Speichern: eigene Kopie anlegen oder aktualisieren. Braucht Netz. */
export async function savePlan(tpl, form) {
	const uid = pb.authStore.record?.id;
	if (!uid) throw new Error('Nicht angemeldet');
	const data = fromForm(form);
	if (tpl.user) return pb.collection('templates').update(tpl.id, data);
	return pb.collection('templates').create({ ...data, key: ownKey(baseKey(tpl.key), uid), kind: tpl.kind, sort: tpl.sort || 0, user: uid });
}

/** Zurück zur Standardvorlage: eigene Kopie löschen. */
export const resetPlan = (tpl) => (tpl.user ? pb.collection('templates').delete(tpl.id) : Promise.resolve());
