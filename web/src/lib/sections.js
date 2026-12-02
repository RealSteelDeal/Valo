// Cardio-Teile einer Einheit: jeder Timer (Aufwärmen, Zone 2, weitere Geräte) ist ein eigener Teil
// mit Aktivität, frei einstellbarer Dauer und optionalen Details. Weitere Geräte hängt der Nutzer
// in der Einheit an den Ausdauer-Block an (s.extra), Dauer-Änderungen liegen in s.dur (Item-ID → s).

export const EXTRA_SECONDS = 15 * 60;
export const MIN_SECONDS = 60;
export const MAX_SECONDS = 180 * 60;
export const CARDIO_BLOCK = 'cardio';

const phaseOf = (blockId) => (blockId === 'warm' ? 'aufwaermen' : 'ausdauer');

/** Weglassen erlaubt: am Ausdauertag Aufwärmen und Schulter-Vorbereitung. */
export const skippable = (kind, blockId) => kind === 'ausdauer' && (blockId === 'warm' || blockId === 'prep');

export function extraItem(id, seconds = EXTRA_SECONDS) {
	return { id, block: CARDIO_BLOCK, key: 'z2', name: 'Weiteres Gerät', hint: '', type: 'timer', group: '', sets: 1, reps: '', rest: 0, seconds, extra: true };
}

/** Weitere Geräte an den Ausdauer-Block hängen (ohne Ausdauer-Block: neuer Block am Ende). */
export function withExtras(blocks, extra = []) {
	if (!extra.length) return blocks;
	const items = extra.map((id) => extraItem(id));
	if (!blocks.some((b) => b.id === CARDIO_BLOCK)) return [...blocks, { id: CARDIO_BLOCK, name: 'Ausdauer', hint: '', minutes: 0, items }];
	return blocks.map((b) => (b.id === CARDIO_BLOCK ? { ...b, items: [...b.items, ...items] } : b));
}

/** Teile in Plan-Reihenfolge: { id, block, phase, label }. */
export function cardioSections(items) {
	const n = {};
	return items
		.filter((it) => it.type === 'timer')
		.map((it) => {
			const phase = phaseOf(it.block);
			n[phase] = (n[phase] || 0) + 1;
			const base = phase === 'aufwaermen' ? 'Aufwärmen' : 'Zone 2';
			return { id: it.id, block: it.block, phase, label: n[phase] > 1 ? `${base} · ${n[phase]}` : base, extra: !!it.extra };
		});
}

export const nextExtraId = (extra = []) => `${CARDIO_BLOCK}-x-${extra.reduce((m, id) => Math.max(m, Number(id.split('-').pop()) || 0), 0) + 1}`;

export const clampSeconds = (sec) => Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(sec)));

/** Ältere laufende Einheiten hatten Teile je Block ('warm', 'cardio'): auf den ersten Teil der Phase übertragen. */
export function migrateParts(parts, sections) {
	if (!parts || !('warm' in parts || 'cardio' in parts)) return parts;
	const out = {};
	for (const sec of sections) {
		const old = sec.phase === 'aufwaermen' ? parts.warm : parts.cardio;
		if (old && !Object.values(out).includes(old)) out[sec.id] = old;
	}
	return out;
}
