import { test } from 'node:test';
import assert from 'node:assert/strict';
import { velocity, commits, settleMs, rubber, sample, holder, sheetDrag } from '../../src/lib/gesture.js';

test('Tempo aus den letzten 100 ms', () => {
	const s = [{ t: 0, x: 0 }, { t: 50, x: 10 }, { t: 150, x: 60 }, { t: 200, x: 110 }];
	assert.equal(velocity(s, 'x'), 1); // 150 → 200 ms: 50 px / 50 ms, ältere Punkte zählen nicht
	assert.equal(velocity([{ t: 0, x: 0 }], 'x'), 0);
});

test('Wechsel nach Weg oder Tempo', () => {
	assert.equal(commits(100, 360, 0, { ratio: 0.25 }), true);
	assert.equal(commits(60, 360, 0.1, { ratio: 0.25 }), false);
	assert.equal(commits(60, 360, 0.8, { ratio: 0.25 }), true);
	assert.equal(commits(8, 360, 2, { ratio: 0.25 }), false); // Zucken ist kein Wisch
});

test('Auslaufdauer begrenzt, Widerstand ein Fünftel', () => {
	assert.equal(settleMs(300, 3), 120);
	assert.equal(settleMs(300, 0.1), 300);
	assert.equal(rubber(100), 20);
	const list = [];
	for (const t of [0, 100, 200, 300]) sample(list, { t, x: t });
	assert.deepEqual(list.map((p) => p.t), [200, 300]);
});

test('holder behält den letzten Wert für das Ausblenden', () => {
	const keep = holder();
	assert.equal(keep(null), null);
	const a = { n: 1 };
	assert.equal(keep(a), a);
	assert.equal(keep(null), a);
	assert.equal(keep('end'), 'end');
});

/** Sheet-Attrappe: schwebt ab 640 px 16 px über dem Rand (bottom = innerHeight − 16). */
function fakeSheet({ height = 400, bottom }) {
	const on = {};
	const node = {
		style: {}, scrollTop: 0, offsetHeight: height, previousElementSibling: null,
		addEventListener: (type, fn) => { on[type] = fn; },
		removeEventListener: (type) => { delete on[type]; },
		getBoundingClientRect: () => {
			const off = parseFloat(/translateY\((-?[\d.]+)px\)/.exec(node.style.transform ?? '')?.[1] ?? 0);
			return { bottom: bottom + off };
		}
	};
	const touch = (type, y, timeStamp, { target = {}, fingers = 1 } = {}) =>
		on[type]({ type, timeStamp, cancelable: true, preventDefault() {}, target, touches: y === null ? [] : Array.from({ length: fingers }, () => ({ clientX: 200, clientY: y })) });
	return { node, touch };
}

test('Sheet nach unten ziehen: gleitet ganz hinaus und bleibt dabei sichtbar (auch ab 640 px)', () => {
	globalThis.innerHeight = 768;
	const { node, touch } = fakeSheet({ bottom: 752 });
	let closed = 0;
	const stop = sheetDrag(node, () => closed++);
	touch('touchstart', 300, 0);
	for (let i = 1; i <= 8; i++) touch('touchmove', 300 + i * 25, i * 30);
	assert.equal(node.style.transform, 'translateY(175px)'); // ab dem ersten Schritt über 8 px
	touch('touchend', null, 270);
	assert.equal(closed, 1);
	assert.equal(node.style.transform, 'translateY(416px)'); // Höhe 400 + Abstand zum Rand 16
	// data-ending-style setzt ab 640 px opacity 0; inline 1 hält das Sheet sichtbar, bis es draußen ist.
	assert.equal(node.style.opacity, '1');
	assert.match(node.style.transition, /^transform \d+ms /);
	stop();
	delete globalThis.innerHeight;
});

test('Sheet: kurzer Zug federt zurück und ändert die Deckkraft nicht', () => {
	globalThis.innerHeight = 844;
	const { node, touch } = fakeSheet({ bottom: 844 });
	let closed = 0;
	sheetDrag(node, () => closed++);
	touch('touchstart', 500, 0);
	for (let i = 1; i <= 4; i++) touch('touchmove', 500 + i * 10, i * 150);
	touch('touchend', null, 700);
	assert.equal(closed, 0);
	assert.equal(node.style.transform, '');
	assert.equal(node.style.opacity, undefined);
	delete globalThis.innerHeight;
});

/** Weiter, schneller Zug nach unten, der ohne Hindernis schließt; `end` beendet ihn. */
function pull({ touch }, { end = 'touchend', ...opts } = {}) {
	touch('touchstart', 300, 0, opts);
	for (let i = 1; i <= 8; i++) touch('touchmove', 300 + i * 25, i * 30);
	touch(end, null, 270);
}

// Test-Lücken BAUST-18: Abbruch, zweiter Finger, Start im Eingabefeld, ungespeicherte Eingaben
test('Sheet: Zug vom System abgebrochen, ungespeicherte Eingaben, zweiter Finger, Start im Feld – schließt nie', () => {
	globalThis.innerHeight = 844;
	const field = { closest: (sel) => (/input/.test(sel) ? {} : null) };
	for (const [why, opts, dismiss] of [
		['touchcancel', { end: 'touchcancel' }, undefined],
		['ungespeicherte Eingaben', {}, () => false],
		['zwei Finger', { fingers: 2 }, undefined],
		['Start im Eingabefeld', { target: field }, undefined]
	]) {
		const sheet = fakeSheet({ bottom: 844 });
		let closed = 0;
		sheetDrag(sheet.node, () => closed++, dismiss);
		pull(sheet, opts);
		assert.equal(closed, 0, why);
		assert.ok(!sheet.node.style.transform, `${why}: Sheet steht wieder an seinem Platz`);
	}
	const plain = fakeSheet({ bottom: 844 });
	let closed = 0;
	sheetDrag(plain.node, () => closed++);
	pull(plain);
	assert.equal(closed, 1, 'Gegenprobe: derselbe Zug ohne Hindernis schließt');
	delete globalThis.innerHeight;
});

test('Sheet: ist der Inhalt gescrollt, bleibt der Zug Scrollen', () => {
	globalThis.innerHeight = 844;
	const sheet = fakeSheet({ bottom: 844 });
	sheet.node.scrollTop = 40;
	let closed = 0;
	sheetDrag(sheet.node, () => closed++);
	pull(sheet);
	assert.equal(closed, 0);
	assert.equal(sheet.node.style.transform, undefined);
	delete globalThis.innerHeight;
});

test('Sheet: ein zweiter Finger während des Zugs lässt es nicht verschoben stehen (BAUST-02)', () => {
	globalThis.innerHeight = 844;
	const { node, touch } = fakeSheet({ bottom: 844 });
	let closed = 0;
	const stop = sheetDrag(node, () => closed++);
	touch('touchstart', 500, 0);
	for (let i = 1; i <= 4; i++) touch('touchmove', 500 + i * 10, i * 150);
	touch('touchstart', 540, 650, { fingers: 2 });
	assert.notEqual(node.style.transform, '', 'folgt weiter');
	const before = node.style.transform;
	touch('touchend', 700, 660); // der erste Finger geht, der zweite liegt woanders
	touch('touchmove', 700, 680);
	assert.equal(node.style.transform, before, 'kein Sprung');
	touch('touchend', null, 1200);
	assert.equal(node.style.transform, '', 'federt zurück');
	assert.equal(closed, 0);
	stop();
	delete globalThis.innerHeight;
});
