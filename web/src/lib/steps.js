// Fokus-Ansicht der Einheit: Der Plan wird in Schritte zerlegt, die einzeln angezeigt werden.
// Ein Supersatz (gleiche Gruppe im Block) ist ein Schritt, eine Checkliste oder ein Dehnblock (Haken)
// ist ein Schritt, jeder Timer (Cardio-Block) und jede Einzelübung ist ein eigener Schritt.

export function buildSteps(blocks) {
	const steps = [];
	for (const b of blocks) {
		const base = { blockId: b.id, blockName: b.name, blockType: b.type || '', optional: !!b.optional, minutes: b.minutes, hint: b.hint || '' };
		let checks = null;
		for (const it of b.items) {
			const prev = steps.at(-1);
			if (it.type === 'check') {
				if (!checks) steps.push((checks = { ...base, id: `${b.id}:check`, kind: 'check', items: [] }));
				checks.items.push(it);
			} else if (it.type === 'sets' && it.group && prev?.blockId === b.id && prev.kind === 'sets' && prev.group === it.group) {
				prev.items.push(it);
			} else {
				steps.push({ ...base, id: `${b.id}:${it.id}`, kind: it.type, group: it.type === 'sets' ? it.group || '' : '', items: [it] });
			}
		}
	}
	return steps;
}

/** Erster Schritt mit offener Übung; alles erledigt: der letzte. */
export function firstOpenStep(steps, isDone) {
	const i = steps.findIndex((st) => st.items.some((it) => !isDone(it)));
	return i < 0 ? Math.max(0, steps.length - 1) : i;
}

/** Kurzname eines Schritts für Navigation und Übersicht. */
export const stepTitle = (st) =>
	st.kind === 'check' ? st.blockName : st.kind === 'timer' ? st.blockName : st.items.map((it) => it.name.split(',')[0]).join(' + ');
