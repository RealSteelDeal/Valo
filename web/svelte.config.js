import adapter from '@sveltejs/adapter-static';

export default {
	kit: {
		adapter: adapter(),
		serviceWorker: { register: true },
		// PocketBase liefert für unbekannte Pfade die Start-index.html aus (SPA-Fallback).
		// Mit relativen Pfaden (./_app) fänden verschachtelte Routen wie /einheiten/bearbeiten
		// beim direkten Aufruf ihre Skripte nicht.
		paths: { relative: false }
	}
};
