import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { resetPassword } from '../../src/lib/accountApi.js';
import { deviceOwner } from '../../src/lib/account.js';
import {
	CODE_ALPHABET, normalizeCode, formatCode, spellCode, validText, inviteLink, shareText, lockReasons, canInvite, freeText,
	showInvites, inviteTeaser, inviteRows, inviteError, resetError, RESET_SAVED
} from '../../src/lib/invite.js';

const goCodes = readFileSync(new URL('../../../backend/account/codes.go', import.meta.url), 'utf8');

test('Alphabet und Länge wie backend/account/codes.go', () => {
	assert.ok(goCodes.includes(`"${CODE_ALPHABET}"`));
	assert.match(goCodes, /codeLen\s*=\s*8/);
	for (const c of ['0', 'O', '1', 'I', 'L', 'U']) assert.ok(!CODE_ALPHABET.includes(c), c);
});

test('normalizeCode: tolerant bei Klein-, Leer- und Bindestrichen, streng beim Alphabet', () => {
	assert.deepEqual(normalizeCode(' 7kq4-m2xd '), { code: '7KQ4M2XD', ok: true });
	assert.deepEqual(normalizeCode('7KQ4 – M2XD'), { code: '7KQ4M2XD', ok: true });
	assert.equal(normalizeCode('7KQ4-M2X').ok, false);
	assert.equal(normalizeCode('7KQ4-M2X0').ok, false, '0 gibt es nicht');
	assert.equal(normalizeCode('').ok, false);
	assert.equal(formatCode('7KQ4M2XD'), '7KQ4-M2XD');
	assert.equal(spellCode('7KQ4-M2XD'), 'Code 7 K Q 4 M 2 X D');
});

test('Link mit dem Code im Fragment, Teilen ohne Namen der App', () => {
	assert.equal(inviteLink('7KQ4-M2XD'.replace('-', ''), 'https://example.org/'), 'https://example.org/registrieren#code=7KQ4-M2XD');
	const exp = '2026-12-20T10:00:00Z';
	const t = shareText('invite', '7KQ4M2XD', exp);
	assert.match(t, /#code=7KQ4-M2XD/);
	assert.doesNotMatch(t, /Trainingslog|Valo/i);
	assert.match(shareText('reset', '7KQ4M2XD', exp), /Passwort vergessen\?/);
	assert.match(validText('invite', exp), /^Gültig bis 20\.12\. · einmal verwendbar$/);
	assert.match(validText('reset', exp), /^Gültig bis \d\d:\d\d · einmal verwendbar$/);
});

const list = (x = {}) => ({ quota: 5, free: 5, can_reset: true, open: false, operator_ok: false, invites: [], resets: [], ...x });

test('Sperrgründe: Registrierung zu, Betreiberangaben fehlen, Kontingent leer, offline', () => {
	assert.equal(lockReasons(list()).length, 2);
	assert.match(lockReasons(list())[0], /noch nicht registrieren/);
	assert.match(lockReasons(list({ open: true }))[0], /Betreiberangaben/);
	assert.deepEqual(lockReasons(list({ open: true, operator_ok: true })), []);
	assert.match(lockReasons(list({ open: true, operator_ok: true, free: 0 }))[0], /Keine Einladung mehr frei/);
	assert.deepEqual(lockReasons(list(), false), ['Braucht Netz.']);
	assert.equal(canInvite(list({ open: true, operator_ok: true })), true);
	assert.equal(canInvite(list({ open: true, operator_ok: true, quota: 0, free: 0 })), false);
	assert.equal(canInvite(null), false);
	assert.equal(freeText(1), '1 Einladung frei');
	assert.equal(freeText(3), '3 Einladungen frei');
});

test('Akkordeon nur mit Kontingent, Einladungen bzw. ohne Stand beim Bestandskonto', () => {
	assert.equal(showInvites(null, true), true);
	assert.equal(showInvites(null, false), false);
	assert.equal(showInvites(list({ quota: 0, free: 0 }), true), false);
	assert.equal(showInvites(list({ quota: 0, free: 0, invites: [{ id: 'a', state: 'used' }] }), false), true);
	assert.equal(inviteTeaser(list()), 'Einladen noch nicht freigeschaltet');
	assert.equal(inviteTeaser(list({ open: true, free: 2, invites: [{ state: 'used' }] })), '2 Einladungen frei · 1 eingeladen');
	assert.match(inviteTeaser(null, false), /braucht Netz/);
});

test('Zeilen: offen, abgelaufen, angenommen mit Reset-Code, gelöschtes Konto', () => {
	const now = new Date('2026-12-06T10:00:00Z');
	const rows = inviteRows(list({
		invites: [
			{ id: 'i1', state: 'open', expires: '2026-12-20T10:00:00Z' },
			{ id: 'i2', state: 'expired', expires: '2026-12-01T10:00:00Z' },
			{ id: 'i3', state: 'used', used_at: '2026-12-02T10:00:00Z', user: { id: 'u2', name: 'Freundin', email: 'f@example.at' } },
			{ id: 'i4', state: 'used', used_at: '2026-12-02T10:00:00Z', user: null }
		],
		resets: [
			{ id: 'r2', target: 'u2', state: 'open', expires: '2026-12-06T10:20:00Z' },
			{ id: 'r1', target: 'u2', state: 'open', expires: '2026-12-06T09:50:00Z' }
		]
	}), now);
	assert.equal(rows[0].revoke, true);
	assert.match(rows[0].sub, /gültig bis 20\.12\./);
	assert.equal(rows[1].title, 'Abgelaufen');
	assert.equal(rows[2].title, 'Freundin');
	assert.match(rows[2].sub, /f@example\.at · angenommen am 2\.12\./);
	assert.equal(rows[2].reset.id, 'r2', 'nur der jüngste noch gültige');
	assert.equal(rows[3].title, 'Konto gelöscht');
	assert.equal(rows[3].canReset, undefined);
	// ohne Reset-Recht kein Knopf
	assert.equal(inviteRows(list({ can_reset: false, invites: [{ id: 'i3', state: 'used', used_at: '2026-12-02T10:00:00Z', user: { id: 'u2', email: 'f@example.at' } }] }))[0].canReset, false);
});

const err = (status, data = {}, message = '') => Object.assign(new Error(message), { status, response: { status, message, data } });

test('Fehlertexte: Codes des Servers, Limit, offline', () => {
	assert.equal(inviteError(err(0)), 'Keine Verbindung – mit Netz nochmal versuchen.');
	assert.equal(inviteError(err(409, { invite: { code: 'invite_quota' } })), 'Keine Einladung mehr frei.');
	assert.match(inviteError(err(409, { invite: { code: 'invite_closed' } }, 'Eingeladene können sich noch nicht registrieren')), /registrieren/);
	assert.match(inviteError(err(404, { user: { code: 'reset_target' } })), /eingeladen/);
	assert.match(inviteError(err(429, {}, 'Zu viele Codes – in einer Stunde erneut versuchen.')), /Zu viele/);
	assert.deepEqual(resetError(err(400, { code: { code: 'reset_code' } })), { field: 'code', text: 'Code oder E-Mail stimmt nicht.' });
	assert.equal(resetError(err(400, { code: { code: 'reset_expired' } })).text, 'Der Code ist abgelaufen – frag nach einem neuen.');
	assert.equal(resetError(err(400, { password: { code: 'reset_password', message: 'Mindestens 10 Zeichen.' } })).field, 'password');
	assert.equal(resetError(err(0)).field, null);
	assert.equal(resetError(err(429)).field, null);
	assert.equal(resetError(err(0)).saved, undefined, 'ohne Netz: nichts gespeichert');
});

test('resetError: abgerissene 2xx-Antwort heißt gespeichert, nicht „keine Verbindung“', () => {
	const lost = Object.assign(new Error(''), { status: 0, response: { status: 0, data: {} }, originalError: { bodyLost: true, status: 200 } });
	assert.deepEqual(resetError(lost), { field: null, text: RESET_SAVED, saved: true });
	assert.match(RESET_SAVED, /schon gespeichert/);
	const lost500 = Object.assign(new Error(''), { status: 0, response: { status: 0, data: {} }, originalError: { bodyLost: true, status: 500 } });
	assert.equal(resetError(lost500).saved, undefined);
});

test('resetPassword: Anmeldung erst mit commit(), Rückfrage bei Wartendem eines anderen Kontos (D24)', async () => {
	localStorage.clear();
	localStorage.setItem('tl-owner', 'u0');
	localStorage.setItem('tl-outbox', '[{"client_id":"c1"}]');
	const calls = [];
	const client = { send: async (path, opts) => { calls.push([path, opts.method, opts.body]); return { token: 'tok-u2', record: { id: 'u2', email: 'f@example.at' } }; } };
	const r = await resetPassword({ email: ' f@example.at ', code: '7KQ4M2XD', password: 'neues-passwort' }, { client, pending: async () => ({ waiting: 1 }), exists: async () => true });
	assert.deepEqual(calls, [['/api/account/reset', 'POST', { email: 'f@example.at', code: '7KQ4M2XD', password: 'neues-passwort' }]]);
	assert.equal(r.decision, 'ask');
	assert.equal(pb.authStore.token, '');
	assert.equal(deviceOwner(), 'u0');
	assert.equal(await r.commit(), true);
	assert.equal(pb.authStore.token, 'tok-u2');
	assert.equal(localStorage.getItem('tl-outbox'), null);
	pb.authStore.clear();
	localStorage.clear();
});

test('Datenschutz: Codes gehen nie in Speicher, Mitteilungen, CSV oder Health', () => {
	const src = readFileSync(new URL('../../src/lib/invite.js', import.meta.url), 'utf8');
	assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB/);
	for (const f of ['push.js', 'localNotify.js', 'stats.js', 'health.js', 'csv.js']) {
		assert.doesNotMatch(readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8'), /invite\.js|\/api\/invite/, f);
	}
});
