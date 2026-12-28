import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	depthOn, drawOn, scrollProgress, riseFor, blockStyle, parallaxStyle, headStyle, parseCount, formatCount, firstVisit, resetVisits,
	fallProgress, FALL, TILT_MAX, RISE, SHIFT_MAX, OPACITY_MIN, PARALLAX_MAX, HEAD_FADE
} from '../../src/lib/depth.js';

test('Geltungsbereich: Tab-Seiten und Lesestellen ja, Einheit und Formulare nein (Entscheidung 18. 12. 2026)', () => {
	for (const p of ['/', '/plan', '/verlauf', '/verlauf/', '/koerper', '/einstellungen', '/datenschutz', '/ueber', '/einstellungen/training', '/einstellungen/sicherheit']) assert.ok(depthOn(p), p);
	for (const p of ['/einheit', '/plan/routine', '/koerper/aktivitaet', '/nachtragen', '/plan/routine', '/willkommen', '/registrieren']) assert.ok(!depthOn(p), p);
	assert.ok(drawOn('/verlauf'));
	assert.ok(!drawOn('/'));
});

test('Scrollen: Block unter dem Rand steht tiefer und blasser, ganz drin ohne Stil', () => {
	assert.equal(scrollProgress(800, 800), 0);
	assert.equal(scrollProgress(800 - RISE / 2, 800), 0.5);
	assert.equal(scrollProgress(0, 800), 1);
	// am Seitenende kürzere Strecke: der letzte Block ist ganz da, wenn nicht weiter gescrollt werden kann
	const rise = riseFor(1500, 760, 800);
	assert.equal(rise, 60);
	assert.equal(scrollProgress(1500 - 800, 760, rise), 1);
	assert.equal(riseFor(300, 760, 0), RISE);
	assert.deepEqual(blockStyle(0), { transform: `perspective(900px) translateY(${SHIFT_MAX.toFixed(1)}px) rotateX(-${TILT_MAX.toFixed(2)}deg)`, opacity: OPACITY_MIN.toFixed(3), transformOrigin: '50% 0' });
	assert.deepEqual(blockStyle(1), { transform: '', opacity: '', transformOrigin: '' });
	// Kippen (28. 12. 2026): oben hinaus kippt der Block nach hinten weg
	assert.equal(fallProgress(300), 0);
	assert.equal(fallProgress(80 - FALL), 1);
	assert.deepEqual(blockStyle(1, 1), { transform: `perspective(900px) translateZ(-24.0px) rotateX(${TILT_MAX.toFixed(2)}deg)`, opacity: '0.600', transformOrigin: '50% 100%' });
	assert.doesNotMatch(blockStyle(0.3).transform, /scale/, 'Blöcke skalieren nicht (44-px-Ziele)');
});

test('Parallaxe: Foto gleitet langsamer und wächst mit, begrenzt; ohne Scrollen nichts', () => {
	assert.equal(parallaxStyle(0, 200), '');
	assert.equal(parallaxStyle(10, 200), 'translateY(3.0px) scale(1.0375)');
	assert.equal(parallaxStyle(10_000, 200), `translateY(${(200 * PARALLAX_MAX).toFixed(1)}px) scale(1.2000)`);
});

test('Kopf blendet beim Scrollen weg, oben unverändert', () => {
	assert.deepEqual(headStyle(0), { transform: '', opacity: '', pointerEvents: '' });
	assert.equal(headStyle(HEAD_FADE * 2).opacity, '0.000');
	assert.equal(headStyle(HEAD_FADE * 2).pointerEvents, 'none', 'unsichtbar nicht antippbar');
	assert.equal(headStyle(10).pointerEvents, '');
});

test('Zählen: Zahlen in de-AT lesen und schreiben', () => {
	assert.deepEqual(parseCount('1.234 min'), { value: 1234, digits: 0, rest: ' min' });
	assert.deepEqual(parseCount('62,5 kg'), { value: 62.5, digits: 1, rest: ' kg' });
	assert.equal(parseCount('–'), null);
	assert.equal(formatCount(62.5, 1), '62,5');
});

test('Eingang nur beim ersten Öffnen je Seite', () => {
	resetVisits();
	assert.ok(firstVisit('/verlauf'));
	assert.ok(!firstVisit('/verlauf/'));
	assert.ok(firstVisit('/plan'));
});

test('Bewegung nur über transform und opacity, Eingang mit backwards', () => {
	const src = readFileSync(new URL('../../src/lib/depth.js', import.meta.url), 'utf8');
	assert.doesNotMatch(src, /fill: '(both|forwards)'/);
	assert.doesNotMatch(src, /iterations/);
	assert.doesNotMatch(src, /scale\(0\./, 'nichts verkleinert (44-px-Ziele)');
	assert.match(src, /reducedMotion\(\)/);
});
