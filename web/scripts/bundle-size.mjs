// Bundle-Größe nach `npm run build` (CI): gzip-Größen gegen bundle-budget.json. Gemessen werden alle Skripte und
// Stile unter _app/immutable, der Erstaufruf (was build/index.html vorlädt) und die größte einzelne Datei.
// Ausführlich als Baumkarte: ANALYZE=1 npm run build → build-stats/bundle.html (rollup-plugin-visualizer).
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = new URL('..', import.meta.url).pathname;
const build = join(root, 'build');
const budget = JSON.parse(readFileSync(join(root, 'bundle-budget.json'), 'utf8'));
const gz = (file) => gzipSync(readFileSync(file), { level: 9 }).length;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

const files = walk(join(build, '_app/immutable')).map((f) => ({ f: relative(build, f), size: gz(f) }));
const sum = (list) => list.reduce((s, x) => s + x.size, 0);
const html = readFileSync(join(build, 'index.html'), 'utf8');
const initial = new Set([...html.matchAll(/(?:href|src)="\/(_app\/immutable\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]));
const largest = files.filter((x) => x.f.endsWith('.js')).sort((a, b) => b.size - a.size)[0];

const rows = [
	['Skripte gesamt (gzip)', sum(files.filter((x) => x.f.endsWith('.js'))), budget.jsTotalKb],
	['Stile gesamt (gzip)', sum(files.filter((x) => x.f.endsWith('.css'))), budget.cssTotalKb],
	['Erstaufruf (gzip)', sum(files.filter((x) => initial.has(x.f))), budget.initialKb],
	[`Größte Datei (${largest.f})`, largest.size, budget.largestJsKb]
];
const kb = (b) => (b / 1024).toFixed(1);
// Ohne Budget, nur zur Ansicht (Code-Review 23. 12. 2026, TEST-13): Der Service Worker liegt außerhalb von
// _app/immutable und Schriften sind schon gepackt (gzip sagt dort nichts, also die Dateigröße); beides lädt der
// Erstaufruf mit, die Messungen oben sahen es nicht.
const raw = (file) => readFileSync(file).length;
const fonts = walk(build).filter((f) => /\.(woff2?|ttf|otf)$/.test(f));
const sw = walk(build).filter((f) => /(^|\/)service-worker\.js$/.test(f));
const info = [
	['Service Worker (gzip)', sw.reduce((a, f) => a + gz(f), 0)],
	[`Schriften (${fonts.length} Dateien, ungepackt)`, fonts.reduce((a, f) => a + raw(f), 0)]
];
const lines = ['| Messung | kB | Budget kB |', '| --- | ---: | ---: |', ...rows.map(([n, b, max]) => `| ${n} | ${kb(b)} | ${max} |`), ...info.map(([n, b]) => `| ${n} | ${kb(b)} | ohne |`)];
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Bundle-Größe\n\n${lines.join('\n')}\n`);

const over = rows.filter(([, b, max]) => b / 1024 > max);
for (const [n, b, max] of over) console.error(`::error::${n}: ${kb(b)} kB über dem Budget von ${max} kB (bundle-budget.json)`);
if (over.length) process.exit(1);
