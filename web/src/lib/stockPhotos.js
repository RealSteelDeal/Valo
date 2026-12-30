// Stockfotos von Menschen beim Training (Nutzerentscheidung 18. 12. 2026, Konzept docs/konzepte/fotos.md).
// Fotos sind Stimmung, keine Information: `alt=""`, Nachweis auf der Seite „Bildnachweise“. Geschlecht aus dem
// Körperprofil ('f' | 'm'); ohne Angabe wechselt die Heute-Karte von Einheit zu Einheit zwischen Frau und Mann, die Routinen
// zeigen ein gemischtes bzw. neutrales Foto (G).
import { PHOTOS } from './stockPhotos.data.js';

const KINDS = ['kraft', 'ausdauer'];
const kindOf = (kind) => (KINDS.includes(kind) ? kind : 'kraft');
const sexOf = (sex) => (sex === 'f' || sex === 'm' ? sex : '');

const num = (k) => Number(k.slice(k.lastIndexOf('_') + 1));
const pool = (kind, sex) => Object.keys(PHOTOS).filter((k) => k.startsWith(`hero_${kind}_${sex}_`)).sort((a, b) => num(a) - num(b));

/**
 * Fotos für Heute-Karte, Schritt 1 der Einheit und Zusammenfassung, je Geschlecht: Nach jeder gespeicherten Einheit
 * (`turn`, photoTurn.js) kommt das nächste Foto des Pools (G: Abwechslung). Ausdauer-Fotos tragen ihr Gerät; ist das
 * Gerät bekannt und gibt es Fotos dazu, wählt die App nur unter ihnen, sonst aus dem ganzen Pool (Wunsch Lukas 19. 12. 2026:
 * das Foto passt zur Einheit).
 */
const turnOf = (turn) => Math.max(0, Math.floor(Number(turn) || 0));

function pickAt(kind, sex, i, device) {
	const all = pool(kind, sex);
	const fit = kind === 'ausdauer' && device ? all.filter((x) => PHOTOS[x].device === device) : [];
	const keys = fit.length ? fit : all;
	return keys.length ? PHOTOS[keys[i % keys.length]] : null;
}

export function heroSet(kind, { turn = 0, device = '' } = {}) {
	const k = kindOf(kind);
	const t = turnOf(turn);
	return { f: pickAt(k, 'f', t, device), m: pickAt(k, 'm', t, device) };
}

/**
 * Das Foto zum Geschlecht. Ohne Angabe wechseln Frau und Mann von Einheit zu Einheit, der Index im Pool nur jede zweite
 * Einheit, sonst sähe man bei gerader Poolgröße je Geschlecht nur die Hälfte.
 */
export function heroPhoto(kind, sex, opts = {}) {
	const s = sexOf(sex);
	if (s) return heroSet(kind, opts)[s];
	const t = turnOf(opts.turn);
	return pickAt(kindOf(kind), t % 2 ? 'f' : 'm', Math.floor(t / 2), opts.device || '');
}

/** Festes Foto je Routinen-Art (Plan), ohne Angabe zum Geschlecht gemischt bzw. neutral. */
export const routinePhoto = (kind, sex) => PHOTOS[`routine_${kindOf(kind)}_${sexOf(sex) || 'x'}`] || null;

/**
 * Pausen-Karte auf Start (Lukas 30. 12. 2026): ein Mensch beim Ausruhen, je Geschlecht fest, ohne Angabe nach Zähler.
 * Hängt nie vom Grund der Pause ab: Die Anfrage würde sonst z. B. „krank“ verraten.
 */
export const pausePhoto = (sex, { turn = 0 } = {}) => PHOTOS[`pause_${sexOf(sex) || (turnOf(turn) % 2 ? 'f' : 'm')}`];
export const pauseSrcs = () => [PHOTOS.pause_f.src, PHOTOS.pause_m.src];

/** Feste Fotos je Stelle: Anmelden, Willkommen, Verlauf ohne Einheit. */
export const placePhoto = (key) => PHOTOS[key] || null;

const keyOf = (photo) => Object.keys(PHOTOS).find((k) => PHOTOS[k] === photo);

/**
 * Adressen, die zusammen mit einem Routinen-Foto geladen werden: dasselbe Foto für die anderen Geschlechter. So verrät die
 * Anfrage an den Server nicht, was im (verschlüsselten) Körperprofil steht (Gesundheitsangabe, CLAUDE.md).
 */
export function siblingSrcs(photo) {
	const key = photo && keyOf(photo);
	if (!key) return [];
	const variants = /^routine_\w+?_[fmx]$/.test(key) ? ['f', 'm', 'x'].map((x) => key.replace(/_[fmx]$/, `_${x}`)) : [];
	return variants.filter((k) => k !== key && PHOTOS[k]).map((k) => PHOTOS[k].src);
}

/**
 * Adressen für Heute-Karte, Einheit und Zusammenfassung: immer die Fotos, die Frau, Mann und „ohne Angabe“ bei dieser
 * Wahl sehen würden, gleich ob das Profil ein Geschlecht nennt, damit die Anfragen an den Server es nicht verraten.
 */
export function heroSrcs(kind, opts = {}) {
	const t = turnOf(opts.turn);
	const half = { ...opts, turn: Math.floor(t / 2) };
	const all = [...Object.values(heroSet(kind, opts)), ...Object.values(heroSet(kind, half))].filter(Boolean).map((p) => p.src);
	return [...new Set(all)];
}

/**
 * Alle Adressen, die zu diesem Foto geladen werden (es selbst und seine Geschwister), in fester Reihenfolge: Nicht nur
 * die Menge, auch die Reihenfolge der Anfragen darf nicht vom Geschlecht abhängen (Code-Review 23. 12. 2026, KRYPT-03).
 */
export function photoGroup(photo, srcs = []) {
	if (!photo?.src) return [];
	return [...new Set([photo.src, ...siblingSrcs(photo), ...srcs])].sort();
}

/** Lädt die Geschwister-Fotos im Hintergrund (Service Worker legt sie in den Medien-Cache), in fester Reihenfolge. */
export function loadSiblings(photos, srcs = []) {
	if (typeof Image === 'undefined') return;
	const all = new Set([...photos.flatMap((p) => photoGroup(p)), ...srcs]);
	for (const src of [...all].sort()) {
		const img = new Image();
		img.decoding = 'async';
		img.src = src;
	}
}

/**
 * Aktion für ein Foto, das vom Geschlecht abhängt: `use:photoSrc={{ photo, srcs }}` statt `src`. Erst gehen alle
 * Varianten in fester Reihenfolge los, dann bekommt das Bild seine Adresse; so fragt das sichtbare Foto nie als erstes
 * (und nie als einziges, kein `loading="lazy"`) beim Server an.
 */
export function photoSrc(node, arg) {
	const set = (a) => {
		const photo = a?.photo;
		if (!photo?.src) { node.removeAttribute('src'); return; }
		if (node.getAttribute('src') === photo.src) return;
		loadSiblings([photo], a.srcs || []);
		node.src = photo.src;
	};
	set(arg);
	return { update: set };
}
