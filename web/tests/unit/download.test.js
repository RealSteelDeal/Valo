import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csvName } from '../../src/lib/download.js';

// Korrektur A44: Beide CSV-Dateien tragen den Kalendertag in Ortszeit, nicht das UTC-Datum.
test('CSV-Dateiname: Kalendertag in Ortszeit (00:30 in Wien)', () => {
	const tz = process.env.TZ;
	process.env.TZ = 'Europe/Vienna';
	try {
		const now = new Date('2026-12-06T23:30:00Z'); // 7. 12., 00:30 in Wien
		assert.equal(csvName('valo', now), 'valo-2026-12-07.csv');
		assert.equal(csvName('koerper', now), 'koerper-2026-12-07.csv');
	} finally {
		if (tz === undefined) delete process.env.TZ;
		else process.env.TZ = tz;
	}
	const src = readFileSync(new URL('../../src/lib/DataExport.svelte', import.meta.url), 'utf8');
	assert.doesNotMatch(src, /toISOString\(\)\.slice\(0, 10\)/);
	assert.match(src, /csvName\('valo'\)/);
	assert.match(src, /csvName\('koerper'\)/);
});
