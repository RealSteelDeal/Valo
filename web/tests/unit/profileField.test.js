import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileSavable, unsavedFieldsText, weightShown, validateProfile } from '../../src/lib/profile.js';
import { MED_QUESTION, MED_EXAMPLES } from '../../src/lib/coach.js';

const NOW = new Date('2026-12-15T10:00:00');
const blank = { sex: '', birth_year: '', weight_kg: '', body_fat_pct: '', hr_rest: '', hr_max: '', height_cm: '', goal_kg: '' };

test('L-Z03: Feld für Feld – ein ungültiges Geburtsjahr hält nur sich selbst zurück', () => {
	const saved = { ...blank, birth_year: '1985', height_cm: '180' };
	const typed = { ...saved, birth_year: '80', height_cm: '181' };
	const err = validateProfile(typed, NOW);
	assert.deepEqual(Object.keys(err), ['birth_year']);
	const out = profileSavable(typed, err, saved);
	assert.equal(out.birth_year, '1985');
	assert.equal(out.height_cm, '181');
});

test('L-Z03: Rückfrage nennt das Feld bzw. die Felder', () => {
	assert.equal(unsavedFieldsText({ birth_year: 'x' }), 'Geburtsjahr ist nicht gespeichert.');
	assert.equal(unsavedFieldsText({ birth_year: 'x', height_cm: 'y' }), 'Geburtsjahr und Größe sind nicht gespeichert.');
	assert.equal(unsavedFieldsText({}), '');
});

test('L-Z02: Gewicht als Anzeige mit Datum des neuesten Eintrags, sonst aus dem Profil', () => {
	const log = [{ date: '2026-12-01', kg: 93 }, { date: '2026-12-14', kg: 92.1 }, { date: '2026-12-15', waist: 90 }];
	assert.equal(weightShown({ weight_kg: '95' }, log), '92,1 kg · eingetragen am 14.12.');
	assert.equal(weightShown({ weight_kg: '95' }, []), '95 kg');
	assert.equal(weightShown({}, []), '');
});

test('L-T71: Frage zur ärztlichen Klärung ohne Klammer, Beispiele als Unterzeile', () => {
	assert.equal(MED_QUESTION, 'Muss vor anstrengenden Einheiten etwas ärztlich geklärt werden?');
	assert.doesNotMatch(MED_QUESTION, /\(|Training/);
	assert.match(MED_EXAMPLES, /^z\. B\. Herz, Blutdruck, Stoffwechsel, Beschwerden\.$/);
});
