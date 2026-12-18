// Stockfotos von Menschen beim Training (Nutzerentscheidung 18. 12. 2026, Konzept docs/konzepte/fotos.md).
// Fotos sind Stimmung, keine Information: `alt=""`, Nachweis auf der Seite „Bildnachweise“. Geschlecht aus dem
// Körperprofil ('f' | 'm'); ohne Angabe wechselt die Heute-Karte wöchentlich zwischen Frau und Mann, die Routinen
// zeigen ein gemischtes bzw. neutrales Foto (G).
import { PHOTOS } from './stockPhotos.data.js';

const KINDS = ['kraft', 'ausdauer'];
const kindOf = (kind) => (KINDS.includes(kind) ? kind : 'kraft');
const sexOf = (sex) => (sex === 'f' || sex === 'm' ? sex : '');

/** Laufende Wochennummer seit 1970 (Montag als Wochenanfang, lokale Zeit): gleiche Zahl von Mo bis So. */
export function weekIndex(now = new Date()) {
	const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const monday = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
	return Math.floor((monday / 86400000 + 3) / 7);
}

const pool = (kind, sex) => Object.keys(PHOTOS).filter((k) => k.startsWith(`hero_${kind}_${sex}_`)).sort();

/** Foto der Heute-Karte: je Art und Geschlecht ein Pool, jede Woche das nächste Foto (G: Abwechslung). */
export function heroPhoto(kind, sex, now = new Date()) {
	const w = weekIndex(now);
	const known = sexOf(sex);
	const s = known || (w % 2 ? 'f' : 'm');
	const keys = pool(kindOf(kind), s);
	// Ohne Angabe wechselt das Geschlecht jede Woche; der Index nur jede zweite, sonst sähe man je Pool nur die Hälfte.
	const i = known ? w : Math.floor(w / 2);
	return keys.length ? PHOTOS[keys[i % keys.length]] : null;
}

/** Festes Foto je Routinen-Art (Plan), ohne Angabe zum Geschlecht gemischt bzw. neutral. */
export const routinePhoto = (kind, sex) => PHOTOS[`routine_${kindOf(kind)}_${sexOf(sex) || 'x'}`] || null;

/** Feste Fotos je Stelle: Anmelden, Willkommen, Verlauf ohne Einheit. */
export const placePhoto = (key) => PHOTOS[key] || null;

const keyOf = (photo) => Object.keys(PHOTOS).find((k) => PHOTOS[k] === photo);

/**
 * Adressen, die zusammen mit einem Foto geladen werden: dasselbe Foto für die anderen Geschlechter. So verrät die
 * Anfrage an den Server nicht, was im (verschlüsselten) Körperprofil steht (Gesundheitsangabe, CLAUDE.md).
 */
export function siblingSrcs(photo) {
	const key = photo && keyOf(photo);
	if (!key) return [];
	const hero = key.match(/^hero_(\w+?)_[fm]_(\d+)$/);
	const variants = hero
		? ['f', 'm'].map((x) => `hero_${hero[1]}_${x}_${hero[2]}`)
		: /^routine_\w+?_[fmx]$/.test(key)
			? ['f', 'm', 'x'].map((x) => key.replace(/_[fmx]$/, `_${x}`))
			: [];
	return variants.filter((k) => k !== key && PHOTOS[k]).map((k) => PHOTOS[k].src);
}

/** Lädt die Geschwister-Fotos im Hintergrund (Service Worker legt sie in den Medien-Cache). */
export function loadSiblings(photos) {
	if (typeof Image === 'undefined') return;
	const seen = new Set();
	for (const p of photos) for (const src of siblingSrcs(p)) {
		if (seen.has(src)) continue;
		seen.add(src);
		const img = new Image();
		img.decoding = 'async';
		img.src = src;
	}
}
