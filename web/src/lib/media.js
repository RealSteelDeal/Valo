// Übungsbilder (Paket Übungsmedien, Teil 1): Zuordnung aus media.data.js (erzeugt von scripts/media.mjs),
// Kurz-Nachweis unter dem Bild, Alt-Text, Laden der SVGs (inline, damit sie die Textfarbe der App erben).
// Rein bis auf `loadSvg` (fetch, offline über den Service-Worker-Cache bzw. in der App aus dem Bundle).
import { MEDIA_ITEMS, MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_GAPS, MEDIA_SOURCES } from './media.data.js';
import { ACTIVITIES } from './cardio.js';

export { MEDIA_ITEMS, MEDIA_BY_KEY, MEDIA_BY_ACTIVITY, MEDIA_GAPS, MEDIA_SOURCES };

export const MEDIA_BASE = '/media/';

/** URL eines Bilds; `v` (Prüfsumme) im Query, damit ein geändertes Bild nie aus einem alten Cache kommt. */
export const mediaUrl = (frame) => `${MEDIA_BASE}${frame.file}?v=${frame.v}`;

const withItem = (ref) => (ref && MEDIA_ITEMS[ref.dir] ? { ...ref, item: MEDIA_ITEMS[ref.dir] } : null);

/** Bilder einer Übung (Key) bzw. Cardio-Aktivität: { dir, fit, note?, item } oder null. */
export const mediaOf = (key) => withItem(MEDIA_BY_KEY[key]);
export const activityMediaOf = (key) => withItem(MEDIA_BY_ACTIVITY[key]);
// Altwert „laufband“ (ohne gehen/laufen, ältere Einträge) zeigt das Laufband im Gehen; „gemischt“ und draußen haben kein Bild.
const ACTIVITY_ALIAS = { laufband: 'laufband_gehen' };
/** Bild einer Aktivität inkl. Altwerte → wie `activityMediaOf` oder null. */
export const activityMediaFor = (key) => activityMediaOf(ACTIVITY_ALIAS[key] || key);

/**
 * Vorschaubild auf der Timer-Karte: erstes Bild der Folge des gewählten Geräts → { media, frame, url } bzw. null
 * (keine Aktivität gewählt oder Aktivität ohne Bild, z. B. draußen: dann nur das Piktogramm).
 */
export function activityThumb(key) {
	const media = key ? activityMediaFor(key) : null;
	if (!media) return null;
	const frame = media.item.frames[0];
	return { media, frame, url: mediaUrl(frame) };
}

/** Vorschaubild einer Übung auf der Karte der Einheit (18. 12. 2026): erstes Bild der Folge → { media, frame, url } | null (Lücke). */
export function exerciseThumb(key) {
	const media = key ? mediaOf(key) : null;
	if (!media) return null;
	const frame = media.item.frames[0];
	return { media, frame, url: mediaUrl(frame) };
}

/**
 * Name der Fläche des Vorschaubilds (deutsch). state: 'bild' (Zeichnung geladen) | 'offline' | 'missing' | 'laden' |
 * 'piktogramm' (Aktivität ohne Bild). Bis das Bild da ist bzw. ohne Netz steht das Piktogramm in der Fläche.
 */
export function thumbAlt(label, state, note = '') {
	if (state === 'bild') return `${label}: Strichzeichnung${note ? ` – ${note}` : ''}`;
	if (state === 'offline') return `${label}: Piktogramm, Bild noch nicht geladen – es braucht einmal Netz.`;
	if (state === 'missing') return `${label}: Piktogramm, Bild gerade nicht verfügbar.`;
	return `${label}: Piktogramm`;
}

/**
 * Anleitung aus der Einheit (Bild am Namen eines Ausdauer-Teils): das gewählte Gerät vorauswählen (gleicher Ordner), sonst das Bild
 * der Übung. → id aus `mediaChoices`
 */
export function initialChoice(choices, device) {
	const dir = device ? activityMediaFor(device)?.dir : '';
	return (dir && choices.find((c) => c.dir === dir)?.id) || choices[0]?.id || 'own';
}

/** Globale Übung ohne passendes Bild (bewusste Lücke laut Auswahl). */
export const isMediaGap = (key) => MEDIA_GAPS.includes(key);

/**
 * Auswahl in der Anleitung: das Bild der Übung; bei Cardio-Übungen (Aufwärmen, Ausdauer) zusätzlich je Gerät,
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
	if (src.local) return ownCreditLine(src);
	let who = `Bild: ${src.author} (${src.name})`;
	if (frame?.up) who += `, nach ${src.upstream.name} (${src.upstream.author})`;
	if (item.ai) who += ', KI-generiert';
	return [who, 'CC BY-SA 4.0', item.src === 'oea' ? 'unverändert' : 'Farben geändert'].join(' · ');
}

/**
 * Eigene Zeichnung der App (Quelle `local`, seit 18. 12. 2026): kein fremder Urheber, KI-erzeugt und nachbearbeitet.
 * Bewusst ein anderes Wort als „KI-generiert“: das gibt nur die Angabe einer fremden Quelle wieder (Open Exercise Art).
 */
const ownCreditLine = (src) => [`Bild: ${src.name}, KI-erzeugt`, src.license, 'nachbearbeitet'].join(' · ');

/**
 * Kurz-Nachweis einer ganzen Bildfolge (L-E36): bleibt beim Abspielen stehen, statt je Bild zu wechseln. Stammen nur
 * einzelne Bilder aus einer Vorlage, nennt die Zeile deren Nummern („Bild 1 nach Everkinetic …“).
 */
export function sequenceCreditLine(item) {
	const frames = item?.frames || [];
	const ups = frames.map((f, i) => (f.up ? i + 1 : 0)).filter(Boolean);
	if (!ups.length || ups.length === frames.length) return creditLine(item, frames[0]);
	const src = MEDIA_SOURCES[item.src];
	const nums = ups.length === 1 ? String(ups[0]) : `${ups.slice(0, -1).join(', ')} und ${ups.at(-1)}`;
	let who = `Bild: ${src.author} (${src.name}), Bild ${nums} nach ${src.upstream.name} (${src.upstream.author})`;
	if (item.ai) who += ', KI-generiert';
	return [who, 'CC BY-SA 4.0', item.src === 'oea' ? 'unverändert' : 'Farben geändert'].join(' · ');
}

/**
 * Bildfolgen laufen von selbst hin und zurück (1 → 2 → 3 → 2 → 1, Lukas 18. 12. 2026, Variante B): so lange steht jede
 * Stellung (G), der Wechsel blendet in `FADE_MS` weich über. Vorher (L-E36) 1 s im Kreis mit hartem Sprung von 3 auf 1.
 */
export const FRAME_MS = 600;
export const FADE_MS = 200;

/** Nächste Stellung hin und zurück → [Bild, Richtung] (1 vorwärts, −1 rückwärts); an den Enden kehrt sie um. */
export function bounceFrame(i, count, dir = 1) {
	if (!(count > 1)) return [0, 1];
	const at = Math.min(Math.max(i, 0), count - 1);
	let d = dir < 0 ? -1 : 1;
	if (at + d < 0 || at + d > count - 1) d = -d;
	return [at + d, d];
}

/**
 * Unsere Änderungen in Alltagssprache: ohne den technischen Begriff „currentColor“ (in `LICENSES.md` und den
 * Metadaten der Dateien bleibt er stehen).
 */
export const plainChanges = (text) => String(text ?? '').replace(/\s*\(currentColor[^)]*\)/g, '').replace(/,\s*currentColor\)/g, ')');

/** Welches Bild der Quelle: leer, wenn Bild n auch dort Bild n ist; sonst „Originalbild 2“ bzw. der Dateiname. */
export function originalOf(frame, index, item) {
	if (item && MEDIA_SOURCES[item.src]?.local) return '';
	const m = /^frame-(\d+)$/.exec(frame?.frame || '');
	if (m) return Number(m[1]) === index + 1 ? '' : `Originalbild ${m[1]}`;
	return frame?.frame ? `Datei „${frame.frame}“` : '';
}

/** Vermerk der Vorlage: bei Workout Guide wörtlich aus deren Nachweis (englisch), deshalb als Zitat gekennzeichnet. */
export const upstreamNoteLabel = (src) => (src === 'wg' ? 'Änderungsvermerk der Vorlage (englisch)' : 'Hinweis der Quelle');

/**
 * Nachweis eines einzelnen Bilds (aufklappbar im Sheet, ohne Seitenwechsel): Urheber, Titel, Quelle, ggf. Vorlage,
 * Lizenz und unsere Änderungen. → { author, source, title, ai, original, url, license, licenseUrl, up, changes }
 */
export function frameCredit(item, frame) {
	const src = MEDIA_SOURCES[item.src];
	const index = Math.max(0, item.frames.indexOf(frame));
	if (src.local) return { author: src.name, source: 'eigene Zeichnung der App', title: item.title, ai: true, local: true, original: '', url: '', license: src.license, licenseUrl: src.licenseUrl, up: null, style: src.upstream?.author || '', changes: plainChanges(src.changes) };
	const up = frame?.up && src.upstream ? { file: frame.up.title, url: frame.up.url, name: src.upstream.name, author: src.upstream.author, license: src.upstream.license } : null;
	return {
		author: src.author, source: src.name, title: item.title, ai: !!item.ai, original: originalOf(frame, index),
		url: frame?.url || src.repo, license: src.license, licenseUrl: src.licenseUrl, up, changes: plainChanges(src.changes)
	};
}

/** Alt-Text: Name, Art der Darstellung und Stellung bzw. Bildnummer. */
export function altText(name, item, frame) {
	const kind = item.frames.length > 1 ? `${frame.label}` : 'Einzelbild';
	return `${name}: Strichzeichnung, ${kind}`;
}

/** Nur eigene, unbedenkliche SVGs einsetzen: Wurzel <svg>, kein Skript, keine Ereignisse, keine fremden Verweise. */
export function safeSvg(text) {
	const svg = String(text ?? '').replace(/^\s*<\?xml[^>]*>\s*/, '').trim();
	// Prüfung C4 (13. 12. 2026): Verweise in jeder Schreibweise (", ', ohne Anführung, xlink:), Links, Animationen
	// (können Attribute nachträglich setzen) und javascript:/data: nirgends. Code-Review 23. 12. 2026 (BAUST-05):
	// Ereignis-Attribute auch ohne Leerzeichen davor (`"onload=`), CSS-Verweise nach außen (`url(…)` außer `#…`, `@import`, `image-set(`);
	// Zeichen-Verweise (`&#`) und CSS-Escapes (`\\`) gar nicht, sie würden jede dieser Prüfungen umgehen.
	if (!svg.startsWith('<svg') || /<script|<foreignObject|<iframe|<embed|<object|<a[\s>]|<animate|<set[\s>]|<handler|(?:^|[\s/"'])on\w+\s*=|(?:href|src)\s*=\s*(?!["']?#)|url\(\s*(?!["']?#)|@import|image-set\(|&#|\\|javascript:|data:/i.test(svg)) return '';
	return svg
		.replace(/<title>[\s\S]*?<\/title>/g, '')
		.replace(/^<svg\b/, '<svg aria-hidden="true" focusable="false"');
}

const cache = new Map();
/**
 * SVG-Text eines Bilds; Ergebnisse bleiben für die Sitzung im Speicher. Ohne Netz (und ohne Cache) bleibt der
 * Fehler von fetch (TypeError); fehlt das Bild oder ist es ungültig, ein Fehler mit `missing` (`loadProblem`).
 */
export async function loadSvg(url, fetcher = globalThis.fetch) {
	if (cache.has(url)) return cache.get(url);
	const res = await fetcher(url);
	if (!res.ok) throw Object.assign(new Error(`Bild ${res.status}`), { missing: true });
	const svg = safeSvg(await res.text());
	if (!svg) throw Object.assign(new Error('Bild ungültig'), { missing: true });
	cache.set(url, svg);
	return svg;
}
export const cachedSvg = (url) => cache.get(url) || '';
/** Fehler von `loadSvg` → 'missing' (Bild fehlt/ungültig) oder 'offline' (kein Netz, noch nicht im Cache). */
export const loadProblem = (err) => (err?.missing ? 'missing' : 'offline');

/**
 * Nachweis-Seite: je Ordner die Verwendung (Übungsnamen aus dem Katalog, sonst Key; Cardio-Aktivitäten mit Namen).
 * → [{ dir, item, source, users: [Name], frames }]
 */
export function creditEntries(names = {}) {
	return Object.entries(MEDIA_ITEMS).map(([dir, item]) => {
		const users = [
			...Object.entries(MEDIA_BY_KEY).filter(([, v]) => v.dir === dir).map(([k]) => names[k] || k),
			...Object.entries(MEDIA_BY_ACTIVITY).filter(([, v]) => v.dir === dir).map(([k]) => `Ausdauer: ${ACTIVITIES.find((a) => a.key === k)?.label || k}`)
		];
		return { dir, item, source: MEDIA_SOURCES[item.src], users };
	});
}

const initialOf = (text) => {
	const c = (text || '').trim().charAt(0).toUpperCase().normalize('NFD').charAt(0);
	return /[A-Z]/.test(c) ? c : '#';
};

/** Nachweis-Seite: Karten nach Verwendung sortiert (deutsch), dazu die Sprungliste je Anfangsbuchstabe (erster Ordner). */
export function creditIndex(entries) {
	const head = (e) => e.users.join(', ');
	const sorted = [...entries].sort((a, b) => head(a).localeCompare(head(b), 'de'));
	const letters = [];
	for (const e of sorted) {
		const letter = initialOf(head(e));
		if (letters.at(-1)?.letter !== letter) letters.push({ letter, dir: e.dir });
	}
	return { sorted, letters };
}
