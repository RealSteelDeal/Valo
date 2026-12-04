// Übungsbilder (Paket Übungsmedien, Teil 1): Zuordnung aus media.data.js (erzeugt von scripts/media.mjs),
// Kurz-Nachweis unter dem Bild, Alt-Text, Laden der SVGs (inline, damit sie die Textfarbe der App erben).
// Rein bis auf `loadSvg` (fetch, offline über den Service-Worker-Cache bzw. in der App aus dem Bundle).
import { MEDIA_ITEMS, MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_GAPS, MEDIA_SOURCES } from './media.data.js';
import { ACTIVITIES } from './cardio.js';

export { MEDIA_ITEMS, MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_GAPS, MEDIA_SOURCES };

export const MEDIA_BASE = '/media/';
/** Seite mit allen Nachweisen; je Ordner ein Anker `m-<ordner>`. */
export const CREDITS_PATH = '/einstellungen/bildnachweise';
export const creditsHref = (dir) => `${CREDITS_PATH}#m-${dir}`;

/** URL eines Bilds; `v` (Prüfsumme) im Query, damit ein geändertes Bild nie aus einem alten Cache kommt. */
export const mediaUrl = (frame) => `${MEDIA_BASE}${frame.file}?v=${frame.v}`;

const withItem = (ref) => (ref && MEDIA_ITEMS[ref.dir] ? { ...ref, item: MEDIA_ITEMS[ref.dir] } : null);

/** Bilder einer Übung (Key) bzw. Cardio-Aktivität: { dir, fit, note?, item } oder null. */
export const mediaOf = (key) => withItem(MEDIA_BY_KEY[key]);
export const activityMediaOf = (key) => withItem(MEDIA_BY_ACTIVITY[key]);
/** Globale Übung ohne passendes Bild (bewusste Lücke laut Auswahl). */
export const isMediaGap = (key) => MEDIA_GAPS.includes(key);

/**
 * Auswahl in der Übungshilfe: das Bild der Übung; bei Cardio-Übungen (Aufwärmen, Zone 2) zusätzlich je Gerät,
 * weil dort erst in der Einheit feststeht, welches Gerät es wird. Gleiche Ordner erscheinen nur einmal.
 * → [{ id, label, dir, fit, note?, item }]
 */
export function mediaChoices(ex) {
	const own = mediaOf(ex?.key);
	const list = own ? [{ id: 'own', label: ownLabel(ex, own), ...own }] : [];
	if (ex?.kind === 'cardio' && own) {
		for (const a of ACTIVITIES) {
			const m = activityMediaOf(a.key);
			if (m && !list.some((c) => c.dir === m.dir)) list.push({ id: a.key, label: a.label, ...m });
		}
	}
	return list;
}

function ownLabel(ex, own) {
	if (own.label) return own.label;
	const act = Object.entries(MEDIA_BY_ACTIVITY).find(([, v]) => v.dir === own.dir);
	return ACTIVITIES.find((a) => a.key === act?.[0])?.label || ex?.name || '';
}

/** Kurz-Nachweis unter dem Bild: Urheber (Quelle), Vorlage, Lizenz, Änderung; Einzelheiten auf der Nachweis-Seite. */
export function creditLine(item, frame) {
	const src = MEDIA_SOURCES[item.src];
	let who = `Bild: ${src.author} (${src.name})`;
	if (frame?.up) who += `, nach ${src.upstream.name} (${src.upstream.author})`;
	if (item.ai) who += ', KI-generiert';
	return [who, 'CC BY-SA 4.0', item.src === 'oea' ? 'unverändert' : 'Farben geändert'].join(' · ');
}

/** Alt-Text: Name, Art der Darstellung und Stellung bzw. Bildnummer. */
export function altText(name, item, frame) {
	const kind = item.frames.length > 1 ? `${frame.label}` : 'Einzelbild';
	return `${name}: Strichzeichnung, ${kind}`;
}

/** Nur eigene, unbedenkliche SVGs einsetzen: Wurzel <svg>, kein Skript, keine Ereignisse, keine fremden Verweise. */
export function safeSvg(text) {
	const svg = String(text ?? '').replace(/^\s*<\?xml[^>]*>\s*/, '').trim();
	if (!svg.startsWith('<svg') || /<script|<foreignObject|\son\w+\s*=|(?:href|src)\s*=\s*"(?!#)/i.test(svg)) return '';
	return svg
		.replace(/<title>[\s\S]*?<\/title>/g, '')
		.replace(/^<svg\b/, '<svg aria-hidden="true" focusable="false"');
}

const cache = new Map();
/** SVG-Text eines Bilds; Ergebnisse bleiben für die Sitzung im Speicher. */
export async function loadSvg(url, fetcher = globalThis.fetch) {
	if (cache.has(url)) return cache.get(url);
	const res = await fetcher(url);
	if (!res.ok) throw new Error(`Bild ${res.status}`);
	const svg = safeSvg(await res.text());
	if (!svg) throw new Error('Bild ungültig');
	cache.set(url, svg);
	return svg;
}
export const cachedSvg = (url) => cache.get(url) || '';

/**
 * Nachweis-Seite: je Ordner die Verwendung (Übungsnamen aus dem Katalog, sonst Key; Cardio-Aktivitäten mit Namen).
 * → [{ dir, item, source, users: [Name], frames }]
 */
export function creditEntries(names = {}) {
	return Object.entries(MEDIA_ITEMS).map(([dir, item]) => {
		const users = [
			...Object.entries(MEDIA_BY_KEY).filter(([, v]) => v.dir === dir).map(([k]) => names[k] || k),
			...Object.entries(MEDIA_BY_ACTIVITY).filter(([, v]) => v.dir === dir).map(([k]) => `Cardio: ${ACTIVITIES.find((a) => a.key === k)?.label || k}`)
		];
		return { dir, item, source: MEDIA_SOURCES[item.src], users };
	});
}
