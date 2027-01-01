// Prüfkatalog J1 und J2 maschinell (Prüfskripte des Abgleichs vom 23. 12. 2026): Jede Datei, die CLAUDE.md und
// docs/referenz/ nennen, gibt es, und jede Datei steht in der Referenz. Kennungen (Funktionen, Klassen) prüft weiter der
// Abgleich von Hand, sie stehen dort oft verkürzt oder mit Absicht als früherer Name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKIP = new Set(['node_modules', 'build', 'build-stats', '.svelte-kit', '.git', 'test-results', 'playwright-report', 'pb_data', 'DerivedData']);
const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
	const path = dir ? `${dir}/${e.name}` : e.name;
	if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(path);
	return e.isFile() ? [path] : [];
});
const FILES = walk('');
const REF = [...FILES.filter((f) => /^docs\/referenz\/.*\.md$/.test(f)), 'CLAUDE.md'];
const text = Object.fromEntries(REF.map((f) => [f, readFileSync(join(ROOT, f), 'utf8')]));
const ALL = Object.values(text).join('\n');

const EXT = 'js|mjs|svelte|go|md|json|yml|yaml|css|html|ts|toml|swift|txt|sh|svg|png|webp|plist';
/** Genannt, aber keine Datei im Repo: erzeugt der Build, die App oder das iPhone, liegt am Server, oder ein früherer Name. */
const ELSEWHERE = [
	/(^|\/)version\.json$/, /^(build\/)?index\.html$/, /^build-stats\//, /^valo-/, /^hr-recording\.json$/, /^registry\//,
	/^\.svelte\.js$/, // Endung, keine Datei
	/^ExerciseHelp\.svelte$/, /^svelte\.config\.js$/ // „ersetzt …“, „vorher …“
];

test('J1: jede in der Referenz genannte Datei gibt es', () => {
	const names = new Set(FILES.map((f) => basename(f)));
	const missing = [];
	for (const [doc, body] of Object.entries(text)) {
		for (const [, raw] of body.matchAll(new RegExp(`\`([^\`\\s]*?[\\w\\-+\\[\\].]+\\.(?:${EXT}))\``, 'g'))) {
			if (/[*<>…{|]|^https?:|\/512\.png$|-16\/32\.png$/.test(raw)) continue; // Muster und Kurzformen
			const path = raw.replace(/^\/|^(\.\.?\/)+/, '');
			if (ELSEWHERE.some((r) => r.test(path))) continue;
			const known = path.includes('/') ? existsSync(join(ROOT, path)) || FILES.some((f) => f.endsWith(`/${path}`)) : names.has(path);
			if (!known) missing.push(`${doc}: ${raw}`);
		}
	}
	assert.deepEqual([...new Set(missing)], []);
});

test('J2: jede Datei steht in der Referenz (shadcn-Bausteine, Inventar und Landkarte als Ordner, Go je Paket)', () => {
	const own = FILES.filter((f) => /^(web\/(src\/lib|scripts|tests)|backend|tools)\//.test(f)
		&& !/\/components\/ui\/|^web\/scripts\/media\/valo\/|^web\/tests\/(inventar|atlas)\/|go\.sum$|\.(png|webp|jpg|snap)$/.test(f)
		&& !(/\.go$/.test(f) && !/_test\.go$/.test(f)));
	assert.ok(own.length > 300, 'Dateien gefunden');
	assert.deepEqual(own.filter((f) => !ALL.includes(basename(f))), []);
	for (const dir of ['web/src/lib/components/ui/', 'web/tests/inventar/', 'web/tests/atlas/']) assert.ok(ALL.includes(dir), dir);
	const packages = [...new Set(FILES.filter((f) => /^backend\/.+\/.*\.go$/.test(f)).map((f) => `${dirname(f)}/`))];
	assert.deepEqual(packages.filter((p) => !ALL.includes(p)), []);
});

test('J2: jede Seite steht in der Referenz', () => {
	const routes = FILES.filter((f) => /^web\/src\/routes\/.*\+page\.svelte$/.test(f)).map((f) => dirname(f).replace('web/src/routes', '') || '/');
	assert.ok(routes.length > 25, 'Seiten gefunden');
	const doc = text['docs/referenz/struktur-web-routes.md'];
	const settings = doc.split('\n').find((l) => l.startsWith('web/src/routes/einstellungen/*/')) || '';
	const known = (r) => doc.includes(r === '/' ? 'web/src/routes/+page.svelte' : r) || (r.startsWith('/einstellungen/') && settings.includes(`\`${r.slice('/einstellungen/'.length)}\``));
	assert.deepEqual(routes.filter((r) => !known(r)), []);
});

/** In der Referenz ausdrücklich als früherer Name genannt („ersetzt …“, „gibt es nicht mehr“) oder von außen (iOS, Hostinger, PocketBase, Browser). */
const FORMER = [
	'lastWeekOption', 'pauseLastWeek', 'pauseState', 'startPause', 'extendPause', 'endPause', 'canEnd', 'planSentence', 'weekOpenSentence', 'fillFrom',
	'cardFields', 'RESULT_FIELDS', 'ariaLabel', 'weekIndex', 'loadSessionStats'
];
const FOREIGN = ['logIP', 'NSPrivacyCollectedDataTypeDeviceID', 'HTMLImageElement', 'vps_docker_update'];

test('J1: jede in der Referenz genannte Funktion, Konstante und Kennung steht im Code', () => {
	// Nur zusammengesetzte Namen (camelCase, mit Unterstrich) und Aufrufe: einfache Wörter sagen nichts aus
	const self = 'web/tests/unit/referenz.test.js';
	const code = FILES.filter((f) => (/\.(js|mjs|svelte|go|css|swift|html|yml|sh|json|plist|toml)$|Dockerfile$/.test(f)) && !/package-lock|static\/(media|fotos)\//.test(f) && f !== self);
	const words = new Set(code.flatMap((f) => readFileSync(join(ROOT, f), 'utf8').match(/[A-Za-z_$][\w$]*/g) || []));
	const named = new Map();
	for (const [doc, body] of Object.entries(text)) {
		for (const [, raw] of body.matchAll(/`([^`\n]+)`/g)) {
			const name = raw.match(/^([A-Za-z_$][\w$]*)(\(.*\))?$/)?.[1];
			if (name && /[a-z][A-Z]|_|\(/.test(raw)) named.set(name, doc);
		}
	}
	assert.ok(named.size > 1500, 'Kennungen gefunden');
	const known = new Set([...FORMER, ...FOREIGN]);
	assert.deepEqual([...named].filter(([n]) => !words.has(n) && !known.has(n)).map(([n, doc]) => `${doc}: ${n}`), []);
	// Was wieder im Code steht, ist kein früherer Name mehr
	assert.deepEqual([...known].filter((n) => !named.has(n)), []);
});
