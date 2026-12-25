import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distanceM, placeState, placeFrom, readStudio, setStudioOn, savePlace, forgetPlace, dismissToday, dismissedToday, startHint, shouldAskEnd, accuracyText, studioStatus, RECENT_END_MS } from '../../src/lib/studio.js';
import { placeAuth, locate, locateForSave, checkStudio, resetStudioCheck, requestPlace, placeSupported } from '../../src/lib/place.js';
import { DEVICE_KEYS, clearAccountData } from '../../src/lib/account.js';

// Testpunkte ohne Bezug zu einem echten Studio: Äquator bzw. 47° N
const P = { lat: 47, lon: 13 };
const north = (m) => ({ lat: 47 + m / 111195, lon: 13 });

test('Abstand: ein Grad am Äquator, ein Grad Breite, null', () => {
	assert.ok(Math.abs(distanceM({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) - 111195) < 5);
	assert.ok(Math.abs(distanceM({ lat: 46, lon: 13 }, { lat: 47, lon: 13 }) - 111195) < 5);
	assert.equal(distanceM(P, P), 0);
	assert.ok(Math.abs(distanceM(P, north(150)) - 150) < 0.5);
});

test('Im Studio, weg, unklar: Grenzen 150 m, 450 m und 200 m Genauigkeit', () => {
	assert.equal(placeState(P, { ...north(149), accuracy: 0 }), 'inside');
	assert.equal(placeState(P, { ...north(151), accuracy: 0 }), 'unknown');
	assert.equal(placeState(P, { ...north(300), accuracy: 160 }), 'inside');
	assert.equal(placeState(P, { ...north(449), accuracy: 0 }), 'unknown');
	assert.equal(placeState(P, { ...north(452), accuracy: 0 }), 'away');
	assert.equal(placeState(P, { ...north(600), accuracy: 160 }), 'unknown');
	assert.equal(placeState(P, { ...north(5000), accuracy: 200 }), 'away');
	assert.equal(placeState(P, { ...north(10), accuracy: 201 }), 'unknown');
	assert.equal(placeState(P, { ...north(10), accuracy: NaN }), 'unknown');
	assert.equal(placeState(P, null), 'unknown');
	assert.equal(placeState(null, { ...P, accuracy: 5 }), 'unknown');
	assert.equal(placeState(P, { lat: 'x', lon: 13, accuracy: 5 }), 'unknown');
});

test('Merken: gerundet auf 4 Stellen, nur bis 100 m Genauigkeit', () => {
	const now = new Date('2026-12-25T10:00:00Z');
	assert.deepEqual(placeFrom({ lat: 47.123456, lon: 13.987654, accuracy: 34.6 }, now), { v: 1, lat: 47.1235, lon: 13.9877, acc: 35, at: '2026-12-25T10:00:00.000Z' });
	assert.equal(placeFrom({ lat: 47, lon: 13, accuracy: 101 }, now), null);
	assert.equal(placeFrom({ lat: 47, lon: 13 }, now), null);
	assert.equal(placeFrom(null, now), null);
});

test('Speicher: Schalter und Ort getrennt änderbar, Vergessen lässt den Schalter stehen', () => {
	localStorage.clear();
	assert.deepEqual(readStudio(), { on: false, place: null });
	setStudioOn(true);
	assert.deepEqual(readStudio(), { on: true, place: null });
	savePlace({ v: 1, lat: 47.1, lon: 13.2, acc: 20, at: '2026-12-25T10:00:00.000Z' });
	assert.deepEqual(readStudio(), { on: true, place: { v: 1, lat: 47.1, lon: 13.2, acc: 20, at: '2026-12-25T10:00:00.000Z' } });
	forgetPlace();
	assert.deepEqual(readStudio(), { on: true, place: null });
	localStorage.setItem('tl-studio', '{kaputt');
	assert.deepEqual(readStudio(), { on: false, place: null });
});

test('Der Studio-Ort gehört zum Konto: nicht in den Gerätedaten, weg beim Abmelden', () => {
	localStorage.clear();
	setStudioOn(true);
	savePlace({ v: 1, lat: 47.1, lon: 13.2, acc: 20, at: 'x' });
	dismissToday(new Date(2026, 11, 25));
	assert.equal(DEVICE_KEYS.has('tl-studio'), false);
	assert.equal(DEVICE_KEYS.has('tl-studio-later'), false);
	clearAccountData();
	assert.equal(localStorage.getItem('tl-studio'), null);
	assert.equal(localStorage.getItem('tl-studio-later'), null);
});

test('„Nicht jetzt“ gilt nur heute', () => {
	localStorage.clear();
	dismissToday(new Date(2026, 11, 25, 8));
	assert.equal(dismissedToday(new Date(2026, 11, 25, 22)), true);
	assert.equal(dismissedToday(new Date(2026, 11, 26, 8)), false);
});

test('Hinweis auf Start: Zeile mit Termin, Karte ohne, sonst nichts', () => {
	const now = Date.UTC(2026, 11, 25, 10);
	assert.equal(startHint({ state: 'inside', plannedToday: true, now }), 'line');
	assert.equal(startHint({ state: 'inside', now }), 'card');
	assert.equal(startHint({ state: 'inside', dismissed: true, now }), '');
	assert.equal(startHint({ state: 'inside', plannedToday: true, dismissed: true, now }), 'line');
	assert.equal(startHint({ state: 'inside', running: true, now }), '');
	assert.equal(startHint({ state: 'inside', doneToday: true, plannedToday: true, now }), '');
	assert.equal(startHint({ state: 'inside', setup: true, now }), '');
	assert.equal(startHint({ state: 'inside', lastEnd: now - RECENT_END_MS + 1000, now }), '');
	assert.equal(startHint({ state: 'inside', lastEnd: now - RECENT_END_MS - 1000, now }), 'card');
	assert.equal(startHint({ state: 'away', now }), '');
	assert.equal(startHint({ state: 'unknown', plannedToday: true, now }), '');
});

test('Frage in der Einheit: nur weit weg, nach 20 min, einmal', () => {
	assert.equal(shouldAskEnd({ state: 'away', elapsedSec: 1200 }), true);
	assert.equal(shouldAskEnd({ state: 'away', elapsedSec: 1199 }), false);
	assert.equal(shouldAskEnd({ state: 'away', elapsedSec: 5000, asked: true }), false);
	assert.equal(shouldAskEnd({ state: 'away', elapsedSec: 5000, ended: true }), false);
	assert.equal(shouldAskEnd({ state: 'unknown', elapsedSec: 5000 }), false);
	assert.equal(shouldAskEnd({ state: 'inside', elapsedSec: 5000 }), false);
});

test('Statuszeile und Genauigkeit', () => {
	const place = { v: 1, lat: 47, lon: 13, acc: 20, at: '2026-12-04T10:00:00.000Z' };
	assert.equal(accuracyText(34.6), '±\u00a035\u00a0m');
	assert.equal(studioStatus({ on: false, place, auth: 'granted' }), '');
	assert.equal(studioStatus({ on: true, place: null, auth: 'granted' }), 'Noch kein Ort gemerkt');
	assert.equal(studioStatus({ on: true, place, auth: 'granted' }), 'Ort gemerkt am 4.12.');
	assert.equal(studioStatus({ on: true, place, auth: 'denied' }), 'Ortsfreigabe aus – Studio-Erkennung pausiert');
	assert.equal(studioStatus({ on: true, place, auth: 'granted', precise: false, native: true }), 'Genauer Standort aus – die Erkennung braucht ihn');
	assert.equal(studioStatus({ on: true, place, auth: 'prompt' }), 'In diesem Browser nicht automatisch möglich');
	assert.equal(studioStatus({ on: true, place, auth: 'prompt', native: true }), 'Ort gemerkt am 4.12.');
});

test('Datenschutz: kein Server, kein Kontofeld, kein Protokoll in studio.js und place.js', () => {
	for (const f of ['studio.js', 'place.js']) {
		const src = readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8');
		assert.doesNotMatch(src, /from '\.\/(pb|userField|safeSend|outbox|push|localNotify|health)\.js'/, f);
		assert.doesNotMatch(src, /console\.|fetch\(|localStorage\.setItem\([^)]*(fix|pos)/, f);
	}
});

const geo = (state, fix, calls = []) => ({
	navigator: {
		permissions: { query: async () => ({ state }) },
		geolocation: { getCurrentPosition: (ok, fail, opts) => { calls.push(opts); fix ? ok({ coords: { latitude: fix.lat, longitude: fix.lon, accuracy: fix.accuracy } }) : fail({ code: 1 }); } }
	}
});

test('Browser: ohne erteilte Freigabe keine Abfrage, also nie ein Dialog beim Laden', async () => {
	const calls = [];
	assert.equal(await locate({ w: geo('prompt', { ...P, accuracy: 10 }, calls) }), null);
	assert.equal(await locate({ w: geo('denied', { ...P, accuracy: 10 }, calls) }), null);
	assert.equal(await locate({ w: { navigator: { geolocation: { getCurrentPosition: () => calls.push('x') } } } }), null);
	assert.equal(calls.length, 0);
	assert.deepEqual(await locate({ w: geo('granted', { ...P, accuracy: 10 }, calls) }), { ...P, accuracy: 10 });
	assert.equal(calls[0].enableHighAccuracy, false);
	assert.deepEqual(await locate({ ask: true, precise: true, w: geo('prompt', { ...P, accuracy: 10 }, calls) }), { ...P, accuracy: 10 });
	assert.equal(calls[1].enableHighAccuracy, true);
	assert.equal(await locate({ ask: true, w: geo('prompt', null) }), null);
	assert.deepEqual(await placeAuth({ navigator: {} }), { auth: 'unknown', precise: true });
	assert.equal(placeSupported({ navigator: {} }), false);
});

test('Prüfung beim Öffnen: zwei gleichzeitige Fragen holen nur einen Standort', async () => {
	localStorage.clear();
	resetStudioCheck();
	setStudioOn(true);
	savePlace({ v: 1, ...P, acc: 10, at: 'x' });
	const calls = [];
	const w = geo('granted', { ...north(20), accuracy: 15 }, calls);
	const t = Date.UTC(2026, 11, 25, 10);
	assert.deepEqual(await Promise.all([checkStudio({ w, now: t }), checkStudio({ w, now: t })]), ['inside', 'inside']);
	assert.equal(calls.length, 1);
	resetStudioCheck();
	localStorage.clear();
});

test('Prüfung beim Öffnen: Schalter, Ort und Freigabe nötig; höchstens alle 5 Minuten', async () => {
	localStorage.clear();
	resetStudioCheck();
	const calls = [];
	const w = geo('granted', { ...north(20), accuracy: 15 }, calls);
	assert.equal(await checkStudio({ w }), 'unknown');
	setStudioOn(true);
	assert.equal(await checkStudio({ w }), 'unknown');
	savePlace({ v: 1, ...P, acc: 10, at: 'x' });
	assert.equal(calls.length, 0);
	const t = Date.UTC(2026, 11, 25, 10);
	assert.equal(await checkStudio({ w, now: t }), 'inside');
	assert.equal(await checkStudio({ w: geo('granted', { ...north(9000), accuracy: 15 }, calls), now: t + 60000 }), 'inside');
	assert.equal(calls.length, 1);
	assert.equal(await checkStudio({ w: geo('granted', { ...north(9000), accuracy: 15 }, calls), now: t + 6 * 60000 }), 'away');
	resetStudioCheck();
	assert.equal(await checkStudio({ w: geo('prompt', { ...P, accuracy: 5 }, calls), now: t }), 'unknown');
	assert.equal(calls.length, 2);
});

test('iPhone-App: Modul „Place“ liefert Freigabe und Standort; Merken nimmt den ersten genauen Wert', async () => {
	const fixes = [{ lat: 47, lon: 13, accuracy: 480 }, { lat: 47, lon: 13, accuracy: 260 }, { lat: 47, lon: 13, accuracy: 35 }];
	let n = 0;
	const asked = [];
	globalThis.__tlPlace = {
		status: async () => ({ auth: 'whenInUse', precise: false }),
		request: async () => ({ auth: 'denied', precise: true }),
		locate: async (o) => { asked.push(o.precise); return fixes[n++] || Promise.reject(new Error('x')); }
	};
	try {
		assert.deepEqual(await placeAuth(), { auth: 'granted', precise: false });
		assert.deepEqual(await requestPlace(), { auth: 'denied', precise: true });
		const r = await locateForSave({ max: 100 });
		assert.equal(r.fix.accuracy, 35);
		assert.deepEqual(asked, [true, true, true]);
		n = 0;
		const bad = await locateForSave({ max: 100, tries: 2 });
		assert.equal(bad.fix, null);
		assert.equal(bad.best.accuracy, 260);
		n = 99;
		assert.deepEqual(await locateForSave({ max: 100 }), { fix: null, best: null });
		let tick = 0;
		n = 0;
		assert.equal((await locateForSave({ max: 100, budgetMs: 10, clock: () => (tick += 20) })).fix, null);
	} finally {
		delete globalThis.__tlPlace;
	}
});
