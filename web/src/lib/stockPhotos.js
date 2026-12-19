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
export function heroSet(kind, { turn = 0, device = '' } = {}) {
	const k = kindOf(kind);
	const t = Math.max(0, Math.floor(Number(turn) || 0));
	const pick = (s) => {
		const all = pool(k, s);
		const fit = k === 'ausdauer' && device ? all.filter((x) => PHOTOS[x].device === device) : [];
		const keys = fit.length ? fit : all;
		return keys.length ? PHOTOS[keys[t % keys.length]] : null;
	};
	return { f: pick('f'), m: pick('m') };
}

/** Das Foto zum Geschlecht; ohne Angabe wechseln Frau und Mann von Einheit zu Einheit. */
export function heroPhoto(kind, sex, opts = {}) {
	const set = heroSet(kind, opts);
	const t = Math.max(0, Math.floor(Number(opts.turn) || 0));
	return set[sexOf(sex) || (t % 2 ? 'f' : 'm')];
}

/** Festes Foto je Routinen-Art (Plan), ohne Angabe zum Geschlecht gemischt bzw. neutral. */
export const routinePhoto = (kind, sex) => PHOTOS[`routine_${kindOf(kind)}_${sexOf(sex) || 'x'}`] || null;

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
 * Adressen für Heute-Karte, Einheit und Zusammenfassung: immer die Fotos aller Geschlechter derselben Wahl (`heroSet`),
 * gleich ob das Profil eins nennt, damit die Anfragen an den Server nicht verraten, was im Körperprofil steht.
 */
export const heroSrcs = (kind, opts) => Object.values(heroSet(kind, opts)).filter(Boolean).map((p) => p.src);

/** Lädt die Geschwister-Fotos im Hintergrund (Service Worker legt sie in den Medien-Cache). */
export function loadSiblings(photos, srcs = []) {
	if (typeof Image === 'undefined') return;
	const seen = new Set();
	for (const src of [...photos.flatMap((p) => siblingSrcs(p)), ...srcs]) {
		if (seen.has(src)) continue;
		seen.add(src);
		const img = new Image();
		img.decoding = 'async';
		img.src = src;
	}
}
