import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell } from '../../src/lib/csv.js';

test('csvCell: Trenner, Anführungszeichen und Zeilenumbruch', () => {
	assert.equal(csvCell('Bankdrücken'), 'Bankdrücken');
	assert.equal(csvCell('a;b'), '"a;b"');
	assert.equal(csvCell('5 "schwer"'), '"5 ""schwer"""');
	assert.equal(csvCell(null), '');
	assert.equal(csvCell(0), '0');
});

test('csvCell: Freitext, der wie eine Formel beginnt, bekommt ein Hochkomma (LOG2-11)', () => {
	assert.equal(csvCell('=SUMME(A1:A9)'), "'=SUMME(A1:A9)");
	assert.equal(csvCell('+49 664'), "'+49 664");
	assert.equal(csvCell('@heim'), "'@heim");
	assert.equal(csvCell('-leicht'), "'-leicht");
	assert.equal(csvCell('=1;2'), `"'=1;2"`);
	assert.equal(csvCell('\tx'), "'\tx");
});

test('csvCell: Zahlen bleiben Zahlen, auch negative und mit Komma', () => {
	for (const v of ['-0,5', '-2', '+1.5', -3, 12.5, '80,25']) assert.equal(csvCell(v), String(v));
});
