import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contactMailOf } from '../../src/lib/privacy.js';
import { emailError, emailPending, loadEmailChange, requestEmailChange } from '../../src/lib/accountApi.js';

test('Kontakt des Betreibers: nur eine E-Mail-Adresse wird zum Link', () => {
	assert.equal(contactMailOf(' betrieb@example.org '), 'betrieb@example.org');
	assert.equal(contactMailOf('Telefon 0664 123'), '');
});

test('E-Mail ändern: Anfrage ohne Leerraum, offener Wechsel nur mit Adresse und Frist', async () => {
	const calls = [];
	const client = { send: async (url, o) => { calls.push([url, o.method, o.body]); return { email: 'neu@example.at', expires: '2027-01-01T10:15:00Z' }; } };
	assert.deepEqual(await requestEmailChange({ email: ' neu@example.at ', password: ' p ' }, client), { email: 'neu@example.at', expires: '2027-01-01T10:15:00Z' });
	assert.deepEqual(calls, [['/api/account/email', 'POST', { email: 'neu@example.at', password: ' p ' }]]);
	assert.equal(await loadEmailChange({ send: async () => ({ email: '', expires: '' }) }), null);
	assert.equal(await loadEmailChange({ send: async () => { throw new Error('404'); } }), null); // älterer Server
	const p = { email: 'a@b.at', expires: '2027-01-01T10:15:00Z' };
	assert.equal(emailPending(p, Date.parse('2027-01-01T10:14:59Z')), true);
	assert.equal(emailPending(p, Date.parse('2027-01-01T10:15:00Z')), false);
	assert.equal(emailPending(null), false);
});

test('E-Mail ändern: Fehler am richtigen Feld, abgelaufener Code braucht einen neuen', () => {
	const err = (status, data = {}, message = '') => ({ status, response: { status, message, data } });
	assert.deepEqual(emailError(err(400, { email: { code: 'email_taken', message: 'Mit dieser E-Mail gibt es schon ein Konto.' } })), { field: 'email', text: 'Mit dieser E-Mail gibt es schon ein Konto.' });
	assert.equal(emailError(err(400, { password: { code: 'account_password', message: 'Das Passwort stimmt nicht.' } })).field, 'password');
	assert.deepEqual(emailError(err(400, { code: { code: 'email_code_gone', message: 'Weg.' } })), { field: 'code', text: 'Weg.', gone: true });
	assert.deepEqual(emailError(err(409, { mail: { code: 'email_off', message: 'Keine Mails.' } })), { field: null, text: 'Keine Mails.' });
	assert.equal(emailError(err(429, {}, 'Zu viele Codes – in einer Stunde noch einmal versuchen.')).text, 'Zu viele Codes – in einer Stunde noch einmal versuchen.');
});
