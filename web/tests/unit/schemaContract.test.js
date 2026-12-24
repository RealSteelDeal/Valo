// Code-Review 23. 12. 2026 (TEST-06 Stufe 1): Vertrag Client ↔ Schema. Die Feldliste kommt aus den Migrationen
// (tests/helpers/schema.js). Geprüft wird, was der Client benennt: Collections, Kontofelder (`userField`) und ihre
// verschlüsselten Gegenstücke, Felder in `fields`- und `sort`-Angaben. Der E2E-Mock verwirft mit derselben Liste
// unbekannte Felder wie der Server (mock-api.js), damit ein Feld ohne Migration nicht grün bleibt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSchema } from '../helpers/schema.js';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const files = [];
(function walk(d) {
	for (const f of readdirSync(d)) {
		const p = path.join(d, f);
		if (statSync(p).isDirectory()) walk(p);
		else if (/\.(js|svelte)$/.test(f)) files.push({ p: path.relative(SRC, p), src: readFileSync(p, 'utf8') });
	}
})(SRC);
const { schema, failed } = loadSchema();

test('Schema aus den Migrationen: alle Collections gelesen, nur zwei bekannte Migrationen laufen im Nachbau nicht', () => {
	// cardio_alternatives (nur Daten) und users_auth_hardening (nur Optionen) ändern keine Felder
	assert.deepEqual(failed.map((f) => f.split(':')[0]), ['1796227200_cardio_alternatives.js', '1797264300_users_auth_hardening.js']);
	for (const c of ['users', 'exercises', 'templates', 'sessions', 'set_logs', 'cardio_logs', 'activities', 'body_photos', 'hr_imports', 'passkeys', 'live_sessions']) assert.ok(schema[c]?.length > 5, c);
	assert.ok(schema.sessions.includes('client_id') && schema.set_logs.includes('unsure') && schema.users.includes('enc_break_notes'));
});

test('jede Collection, die der Client anspricht, gibt es', () => {
	const used = new Set();
	for (const { src } of files) for (const m of src.matchAll(/\.collection\(\s*['"`]([a-z_]+)['"`]\s*\)/g)) used.add(m[1]);
	assert.ok(used.size >= 6, [...used].join(','));
	for (const c of used) assert.ok(schema[c], `Collection ${c} fehlt in den Migrationen`);
});

test('jedes Kontofeld (userField) ist ein Feld von users; geheime haben ihr enc_-Feld', () => {
	const found = [];
	for (const { p, src } of files) {
		for (const m of src.matchAll(/userField\(\s*'([a-z_]+)'([^\n]*)/g)) found.push({ p, name: m[1], secret: /secret:\s*true/.test(m[2]) });
	}
	assert.ok(found.length >= 15, `${found.length} Kontofelder gefunden`);
	for (const f of found) {
		assert.ok(schema.users.includes(f.name), `${f.p}: users.${f.name} fehlt (Migration?)`);
		if (f.secret) assert.ok(schema.users.includes(`enc_${f.name}`), `${f.p}: users.enc_${f.name} fehlt`);
	}
});

test('Felder in `fields:` und `sort:` der Datensatz-Abrufe gibt es in der genannten Collection', () => {
	let checked = 0;
	for (const { p, src } of files) {
		// je Aufruf `.collection('x')…` bis zum Ende der Anweisung
		for (const m of src.matchAll(/\.collection\(\s*'([a-z_]+)'\s*\)(?=([\s\S]{0,400}?);)/g)) {
			const cols = schema[m[1]];
			if (!cols) continue;
			// der Ausschnitt endet am nächsten Abruf (mehrere in einem Promise.all)
			const own = m[2].split('.collection(')[0];
			for (const part of own.matchAll(/\b(fields|sort):\s*'([^']+)'/g)) {
				for (const raw of part[2].split(',')) {
					const name = raw.trim().replace(/^[-+]/, '');
					if (!name || name === '*' || name.startsWith('expand') || name.startsWith('@')) continue;
					const [head, tail] = name.split('.');
					assert.ok(cols.includes(head), `${p}: ${m[1]}.${head} (${part[1]}) fehlt im Schema`);
					if (tail && head === 'session') assert.ok(schema.sessions.includes(tail), `${p}: sessions.${tail} fehlt`);
					checked++;
				}
			}
		}
	}
	assert.ok(checked >= 10, `${checked} Feldangaben geprüft`);
});
