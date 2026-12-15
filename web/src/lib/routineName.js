// Routinenname in Sätzen und Titeln der App (Muster M-13): Der Name bleibt ein Eigenname; die Vorlagen-Endung
// „· Krafttag“/„· Ausdauertag“ heißt wie in der Wortliste „· Kraft“/„· Ausdauer“ bzw. fällt weg, wenn die Art schon im
// Satz steht. Gespeichert wird nichts (alte Clients und die Datenbank behalten den Namen).

export const TEMPLATE_SHORT = { Krafttag: 'Kraft', Ausdauertag: 'Ausdauer' };
const SEP = ' · ';

/**
 * Anzeigename: „Ganzkörper · Krafttag“ → „Ganzkörper · Kraft“; mit { kind: false } (Art steht schon im Satz)
 * → „Ganzkörper“. Ein Name nur aus der Endung („Krafttag“) wird zu „Kraft“.
 */
export function routineLabel(name = '', { kind = true } = {}) {
	const s = String(name || '').trim();
	const i = s.lastIndexOf(SEP);
	const tail = i >= 0 ? s.slice(i + SEP.length).trim() : s;
	const short = TEMPLATE_SHORT[tail];
	if (!short) return s;
	if (i < 0) return short;
	return kind ? `${s.slice(0, i)}${SEP}${short}` : s.slice(0, i);
}
