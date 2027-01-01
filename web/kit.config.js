// Optionen für das SvelteKit-Plugin in vite.config.js (seit SvelteKit 3 gibt es keine svelte.config.js mehr); eigene Datei,
// damit csp.spec.js die Hashes prüfen kann, ohne die Vite-Plugins zu laden.
import adapter from '@sveltejs/adapter-static';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Eigene Inline-Skripte in app.html (Startskript Darstellung, Startanimation): SvelteKit hasht im Modus „hash“ nur
// seine eigenen Skripte, diese hier kommen als sha256 dazu (Prüfung A1, 13. 12. 2026; Test csp.spec.js).
export const inlineHashes = (html) =>
	[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `sha256-${createHash('sha256').update(m[1]).digest('base64')}`);
const APP_HASHES = inlineHashes(readFileSync(new URL('./src/app.html', import.meta.url), 'utf8'));

// Kurze Klassen für die Stile der Komponenten (`v-k3f9` statt `svelte-1crlpjj`): stehen tausendfach in Skripten und Stilen.
// Aus dem Pfad abgeleitet, damit Server- und Browser-Bau dieselbe Klasse ergeben; gleiche Kürzel bekommen eine Stelle mehr.
const shortHash = (() => {
	const taken = new Map();
	return ({ filename }) => {
		const file = String(filename).replace(/\\/g, '/').replace(/^.*\/(src|node_modules)\//, '$1/');
		const full = BigInt(`0x${createHash('sha256').update(file).digest('hex')}`).toString(36);
		for (let n = 4; ; n++) {
			const id = full.slice(0, n);
			if (!taken.has(id)) taken.set(id, file);
			if (taken.get(id) === file) return `v-${id}`;
		}
	};
})();

export default {
	compilerOptions: { cssHash: shortHash },
	adapter: adapter(),
	serviceWorker: { register: true },
	// PocketBase liefert für unbekannte Pfade die Start-index.html aus (SPA-Fallback).
	// Mit relativen Pfaden (./_app) fänden verschachtelte Routen wie /einheiten/bearbeiten
	// beim direkten Aufruf ihre Skripte nicht.
	paths: { relative: false },
	// Content-Security-Policy als <meta> in jeder vorgerenderten Seite (auch in der iPhone-App). frame-ancestors
	// kann ein <meta> nicht, das setzt der Server als Header (backend/static). connect-src: in der App ist die API
	// absolut (platform.js). Stile inline: Svelte setzt style-Attribute, das Startskript den Farb-Cache.
	csp: {
		mode: 'hash',
		directives: {
			'default-src': ['self'],
			'script-src': ['self', ...APP_HASHES],
			'style-src': ['self', 'unsafe-inline'],
			'img-src': ['self', 'data:', 'blob:', 'https://training.schuetters.at'],
			'font-src': ['self'],
			'connect-src': ['self', 'https://training.schuetters.at'],
			'media-src': ['self', 'data:', 'blob:'],
			'worker-src': ['self'],
			'manifest-src': ['self'],
			'object-src': ['none'],
			'base-uri': ['self'],
			'form-action': ['self']
		}
	}
};
