import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';

// ANALYZE=1 npm run build schreibt die Baumkarte der Bundles nach build-stats/bundle.html (CI: Artefakt)
const analyze = !!process.env.ANALYZE;

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit(),
		analyze && visualizer({ filename: 'build-stats/bundle.html', template: 'treemap', gzipSize: true, brotliSize: true })
	],
	server: { proxy: { '/api': 'http://127.0.0.1:8090', '^/_/': 'http://127.0.0.1:8090' } }
});
