import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as privacy from '../../src/lib/privacy.js';
import { CONSENT_TEXTS, POLICY_VERSION } from '../../src/lib/consent.js';

// Der Server speichert je Konto nur die Nummer der Fassung. Damit sie belegt, welchen Text jemand gesehen hat, gehört
// zu jeder Nummer genau ein Wortlaut (1. 1. 2027; ohne die Tabelle „Auf deinem Gerät“, sie folgt dem Code). Schlägt der Test fehl: Inhalt geändert → `POLICY_VERSION` (JS und Go),
// `POLICY_DATE` und `POLICY_CHANGES` erhöhen und hier eine Zeile anhängen; ältere Zeilen nie ändern. Nur ein Tippfehler
// ohne anderen Sinn → den Wert der laufenden Fassung ersetzen und im Protokoll nennen.
const WORDING = {
	22: 'b8c883541a98df8c',
	23: 'dd6d1910fc990e6a',
	24: 'a44569159e03ad43'
};

const plain = (x) => (typeof x === 'function' ? String(x) : x);
const page = (file) => readFileSync(new URL(`../../src/routes/${file}`, import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
const wording = () => createHash('sha256').update(JSON.stringify([
	Object.entries(privacy).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([k, v]) => [k, plain(v)]),
	CONSENT_TEXTS, page('datenschutz/+page.svelte')
], (_, v) => plain(v))).digest('hex').slice(0, 16);

test('Datenschutzerklärung: jede Fassung hat genau einen Wortlaut', () => {
	assert.equal(wording(), WORDING[POLICY_VERSION], 'Wortlaut geändert: siehe Kommentar oben');
});
