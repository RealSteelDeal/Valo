// Routinenname in Sätzen und Titeln der App (Muster M-13): Der Name bleibt ein Eigenname; die Vorlagen-Endung
// „· Krafttag“/„· Ausdauertag“ heißt wie in der Wortliste „· Kraft“/„· Ausdauer“ bzw. fällt weg, wenn die Art schon im
// Satz steht. Gespeichert wird nichts (alte Clients und die Datenbank behalten den Namen).

export const TEMPLATE_SHORT = { Krafttag: 'Kraft', Ausdauertag: 'Ausdauer' };
const SEP = ' · ';

const KIND_TAILS = new Set(Object.values(TEMPLATE_SHORT));

/**
 * Anzeigename: „Ganzkörper · Krafttag“ → „Ganzkörper · Kraft“; mit { kind: false } (Art steht schon im Satz)
 * → „Ganzkörper“, ebenso bei schon kurzer Endung („Mittwoch · Ausdauer“ → „Mittwoch“). Ein Name nur aus der Endung
 * („Krafttag“) wird zu „Kraft“. Mit { day: 'Mittwoch' } (der Tag steht schon daneben) fällt ein Namensteil weg, der
 * genau dieser Wochentag ist; bleibt nichts übrig, ist das Ergebnis '' (der Aufrufer nennt dann die Art).
 */
export function routineLabel(name = '', { kind = true, day = '' } = {}) {
	const s = String(name || '').trim();
	const i = s.lastIndexOf(SEP);
	const tail = i >= 0 ? s.slice(i + SEP.length).trim() : s;
	const short = TEMPLATE_SHORT[tail];
	let out = s;
	if (short) out = i < 0 ? short : kind ? `${s.slice(0, i)}${SEP}${short}` : s.slice(0, i);
	else if (!kind && i >= 0 && KIND_TAILS.has(tail)) out = s.slice(0, i);
	if (!day) return out;
	return out
		.split(SEP)
		.filter((p) => p.trim() !== day)
		.join(SEP);
}

/** Übernehmen in eine Routine, die ein anderes Gerät inzwischen gelöscht hat (saveRoutineChanges, `gone`). */
export const goneText = (name) => `„${routineLabel(name)}“ gibt es nicht mehr, sie wurde auf einem anderen Gerät gelöscht.`;
