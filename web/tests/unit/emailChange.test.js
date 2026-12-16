import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailChangeHref, contactMailOf } from '../../src/lib/privacy.js';

test('L-N03: Mail an den Betreiber mit Betreff, im Text nur die bisherige Adresse', () => {
	const href = emailChangeHref(' betrieb@example.org ', 'lena@example.org');
	assert.match(href, /^mailto:betrieb@example\.org\?subject=E-Mail-Adresse%20%C3%A4ndern&body=/);
	const body = decodeURIComponent(href.split('&body=')[1]);
	assert.match(body, /Bisherige Adresse: lena@example\.org/);
	assert.doesNotMatch(body, /id|Passwort|Code/i);
	assert.equal(emailChangeHref('Telefon 0664 123', 'a@b.at'), '');
	assert.equal(contactMailOf('x'), '');
});
