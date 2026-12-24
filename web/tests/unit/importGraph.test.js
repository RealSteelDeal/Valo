// Code-Review 23. 12. 2026 (TEST-10): Die Regel „Mitteilungen, Push und Apple Health lesen keine Gesundheitsangaben“
// prüften bisher nur Regex-Tests am Text zweier Dateien. Ein Helfer in einem anderen Modul, der Profildaten in einen
// Text nimmt, bliebe so unbemerkt. Dieser Test prüft die Regel am Import-Graphen: Welche Module mit Gesundheitsangaben
// sind von den Einstiegen aus erreichbar, und über welche Kante. Jede neue Kante braucht hier einen Eintrag mit Grund.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIB = fileURLToPath(new URL('../../src/lib/', import.meta.url));
const name = (p) => path.relative(LIB, p);

function imports(file) {
	const out = [];
	for (const m of readFileSync(file, 'utf8').matchAll(/(?:import|export)\s[^;]*?from\s+'(\.[^']+)'|import\(\s*'(\.[^']+)'\s*\)/g)) {
		let p = path.resolve(path.dirname(file), m[1] || m[2]);
		if (!existsSync(p)) p = [`${p}.js`, `${p}.svelte.js`].find(existsSync);
		if (p && p.endsWith('.js')) out.push(p);
	}
	return out;
}

/** Alle Kanten „Modul → Modul“, die von `entry` aus erreichbar sind. */
function edges(entry) {
	const seen = new Set([entry]);
	const list = [];
	const queue = [entry];
	while (queue.length) {
		const f = queue.shift();
		for (const n of imports(f)) {
			list.push([name(f), name(n)]);
			if (!seen.has(n)) { seen.add(n); queue.push(n); }
		}
	}
	return list;
}

// Module, die Gesundheitsangaben halten (CLAUDE.md „Gesundheitsdaten“)
const HEALTH = ['coach.js', 'profile.js', 'body.js', 'bodyMore.js', 'tips.js', 'exNotes.js', 'breakNotes.js', 'photos.js', 'photoQueue.js'];

// Erlaubte Kanten zu einem solchen Modul, je mit Grund. Der Text der Mitteilungen wird zusätzlich am Ergebnis
// geprüft (localNotify.test.js, push.test.js, bodyMore.test.js, breakNotes.test.js).
const ALLOWED = {
	'exercises.js → coach.js': 'Übungskatalog leitet fehlende Merkmale ab; localNotify braucht aus data.js nur Namen und Zeiten',
	'weighRemind.js → body.js': 'Wiege-Erinnerung liest nur, ob und wann zuletzt gewogen wurde; der Text nennt keinen Wert',
	'body.js → profile.js': 'Körperwerte und Körperprofil gehören zusammen'
};

for (const entry of ['push.js', 'localNotify.js']) {
	test(`${entry}: Gesundheitsmodule nur über begründete Kanten erreichbar`, () => {
		const hits = [...new Set(edges(path.join(LIB, entry)).filter(([, to]) => HEALTH.includes(to)).map(([a, b]) => `${a} → ${b}`))].sort();
		assert.deepEqual(hits, Object.keys(ALLOWED).sort());
	});
}

for (const entry of ['notifyText.js', 'health.js']) {
	test(`${entry}: erreicht kein Modul mit Gesundheitsangaben`, () => {
		const list = edges(path.join(LIB, entry));
		assert.ok(list.length > 0, 'Importe gefunden');
		assert.deepEqual(list.filter(([, to]) => HEALTH.includes(to)), []);
	});
}

test('Probe: der Graph findet eine bekannte Kette', () => {
	const list = edges(path.join(LIB, 'localNotify.js')).map(([a, b]) => `${a} → ${b}`);
	for (const e of ['localNotify.js → data.js', 'data.js → exercises.js', 'exercises.js → coach.js']) assert.ok(list.includes(e), e);
});

test('Der Graph sieht alle Importe: unter src/lib nur relative Importe in einfachen Anführungszeichen', () => {
	// `imports()` erkennt genau diese Form. Ein `$lib`-Alias oder doppelte Anführungszeichen blieben sonst unsichtbar.
	const bad = [];
	for (const f of readdirSync(LIB).filter((x) => x.endsWith('.js'))) {
		const src = readFileSync(path.join(LIB, f), 'utf8');
		if (/(?:from|import\()\s*"[^"]+"|from\s+'\$lib/.test(src)) bad.push(f);
	}
	assert.deepEqual(bad, []);
});
