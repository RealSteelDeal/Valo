import { test } from 'node:test';
import assert from 'node:assert/strict';
import { move, targetIndex, shiftOf, autoScroll, keyTarget } from '../../src/lib/reorder.js';

const rects = [0, 60, 120, 180].map((top) => ({ top, height: 60 }));

test('move: Element wandert an die Zielposition, Eingabe bleibt', () => {
	const list = ['a', 'b', 'c', 'd'];
	assert.deepEqual(move(list, 0, 2), ['b', 'c', 'a', 'd']);
	assert.deepEqual(move(list, 3, 0), ['d', 'a', 'b', 'c']);
	assert.deepEqual(move(list, 1, 9), ['a', 'c', 'd', 'b']);
	assert.equal(move(list, 2, 2), list);
	assert.equal(move(list, 7, 0), list);
	assert.deepEqual(list, ['a', 'b', 'c', 'd']);
});

test('targetIndex: Ziel nach den Mitten der übrigen Zeilen', () => {
	assert.equal(targetIndex(30, rects, 0), 0);
	assert.equal(targetIndex(89, rects, 0), 0, 'noch nicht über der Mitte von b');
	assert.equal(targetIndex(91, rects, 0), 1);
	assert.equal(targetIndex(260, rects, 0), 3);
	assert.equal(targetIndex(-50, rects, 3), 0);
	assert.equal(targetIndex(140, rects, 3), 2);
	assert.equal(targetIndex(210, rects, 3), 3);
});

test('shiftOf: übrige Zeilen weichen aus', () => {
	assert.deepEqual([0, 1, 2, 3].map((i) => shiftOf(i, 0, 2, 60)), [0, -60, -60, 0]);
	assert.deepEqual([0, 1, 2, 3].map((i) => shiftOf(i, 3, 1, 60)), [0, 60, 60, 0]);
	assert.deepEqual([0, 1, 2, 3].map((i) => shiftOf(i, 1, 1, 60)), [0, 0, 0, 0]);
});

test('autoScroll: am Rand bis 12 px je Frame', () => {
	assert.equal(autoScroll(400, 0, 800), 0);
	assert.equal(autoScroll(0, 0, 800), -12);
	assert.equal(autoScroll(28, 0, 800), -6);
	assert.equal(autoScroll(800, 0, 800), 12);
	assert.equal(autoScroll(900, 0, 800), 12);
});

test('keyTarget: Pfeiltasten, Pos1/Ende, an den Enden stehen bleiben', () => {
	assert.equal(keyTarget(0, 'ArrowUp', 4), 0);
	assert.equal(keyTarget(0, 'ArrowDown', 4), 1);
	assert.equal(keyTarget(3, 'ArrowDown', 4), 3);
	assert.equal(keyTarget(2, 'Home', 4), 0);
	assert.equal(keyTarget(1, 'End', 4), 3);
	assert.equal(keyTarget(1, 'x', 4), 1);
});
