// Kopie von resolveTemplate aus dem Stand vor den Routinen (Format 1): So sieht ein alter Client
// eine Vorlage in der Einheit. Nicht anpassen – die Tests prüfen damit die Verträglichkeit.

export function resolveValue(v, phase) {
	if (typeof v !== 'string' || !v.startsWith('phase.')) return v;
	const m = /^phase\.([a-z_]+)(?:\*(\d+(?:\.\d+)?))?$/.exec(v);
	if (!m || !phase || !(m[1] in phase)) return null;
	return Number(phase[m[1]]) * (m[2] ? Number(m[2]) : 1);
}

/** Vorlage für eine Phase in konkrete Blöcke und Items übersetzen. */
export function resolveTemplate(tpl, phaseKey, exercises) {
	const phase = (tpl.phases || []).find((p) => p.key === phaseKey) || (tpl.phases || [])[0] || null;
	const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));
	const blocks = tpl.blocks.map((b) => ({
		id: b.id,
		name: b.name,
		hint: b.hint || '',
		minutes: resolveValue(b.minutes, phase) ?? 0,
		items: b.items.map((it, i) => {
			const ex = byKey[it.exercise] || { key: it.exercise, name: it.exercise, kind: 'kraft', hint: '' };
			const seconds = resolveValue(it.seconds, phase);
			const sets = resolveValue(it.sets, phase);
			const type = seconds ? 'timer' : ex.kind === 'kraft' ? 'sets' : 'check';
			return {
				id: `${b.id}-${it.exercise}-${i}`,
				block: b.id,
				key: ex.key,
				name: ex.name,
				hint: ex.hint || '',
				type,
				group: it.group || '',
				sets: sets || 1,
				reps: it.reps || '',
				rest: it.rest || 0,
				seconds: seconds || 0
			};
		})
	}));
	return { phase, blocks, totalMin: blocks.reduce((a, b) => a + (Number(b.minutes) || 0), 0) };
}
