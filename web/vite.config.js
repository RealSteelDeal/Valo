import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { Features } from 'lightningcss';
import { fileURLToPath } from 'node:url';
import kitConfig from './kit.config.js';

// ANALYZE=1 npm run build schreibt die Baumkarte der Bundles nach build-stats/bundle.html (CI: Artefakt)
const analyze = !!process.env.ANALYZE;

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit(kitConfig),
		analyze && visualizer({ filename: 'build-stats/bundle.html', template: 'treemap', gzipSize: true, brotliSize: true })
	],
	// SvelteKit 3 bringt `$lib` nicht mehr mit; für den Editor und svelte-check steht der Pfad auch in jsconfig.json
	resolve: { alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) } },
	// Vite 8 verkleinert Stile mit Lightning CSS und schreibt sie für die Zielbrowser um. Mit der Vorgabe
	// (Safari 16.4) würde aus `max-width` die Bereichs-Schreibweise und `-webkit-appearance` fiele weg:
	// die Web-App läuft ab iOS 15 (die iPhone-App ab 16). Farben (oklch) bleiben, wie sie in den Tokens stehen.
	build: {
		cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari15', 'ios15'],
		// Symbole, die mehrere Seiten brauchen, in eine Datei statt je Symbol eine (1. 1. 2027): gepackt 25 kB weniger
		// Skripte und 10 kB weniger beim Erstaufruf, 66 Dateien weniger zu laden
		rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'symbole', test: /@lucide/, minShareCount: 2 }] } } }
	},
	css: { lightningcss: { exclude: Features.Colors } },
	server: { proxy: { '/api': 'http://127.0.0.1:8090', '^/_/': 'http://127.0.0.1:8090' } }
});
