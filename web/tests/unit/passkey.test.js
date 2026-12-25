import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { b64url, creationOptions, requestOptions, credentialJSON, deviceName, cancelled, passkeyError, passkeyRows, passkeySupported, addPasskey, passkeyAuth, nativeCreation, nativeRequest, nativeError } from '../../src/lib/passkey.js';

const buf = (...b) => Uint8Array.from(b).buffer;
const bytes = (ab) => [...new Uint8Array(ab)];

test('base64url hin und zurück, ohne Füllzeichen', () => {
	const raw = buf(251, 255, 0, 1, 2);
	const s = b64url.enc(raw);
	assert.equal(s, '-_8AAQI');
	assert.deepEqual(bytes(b64url.dec(s)), [251, 255, 0, 1, 2]);
});

test('Optionen des Servers werden zu Puffern, der Rest bleibt', () => {
	const c = creationOptions({ publicKey: { challenge: 'AQI', rp: { id: 'x' }, user: { id: 'AwQ', name: 'a' }, excludeCredentials: [{ type: 'public-key', id: 'BQ' }] } });
	assert.deepEqual(bytes(c.challenge), [1, 2]);
	assert.deepEqual(bytes(c.user.id), [3, 4]);
	assert.equal(c.user.name, 'a');
	assert.deepEqual(bytes(c.excludeCredentials[0].id), [5]);
	assert.equal(c.rp.id, 'x');
	const r = requestOptions({ publicKey: { challenge: 'AQI', rpId: 'x' } });
	assert.deepEqual(bytes(r.challenge), [1, 2]);
	assert.deepEqual(r.allowCredentials, []);
});

test('Antwort des Geräts als JSON wie toJSON', () => {
	const reg = credentialJSON({
		id: 'id1', rawId: buf(1), type: 'public-key',
		response: { clientDataJSON: buf(2), attestationObject: buf(3), getTransports: () => ['internal', 'hybrid'] },
		getClientExtensionResults: () => ({ credProps: { rk: true } })
	});
	assert.deepEqual(reg, { id: 'id1', rawId: 'AQ', type: 'public-key', response: { clientDataJSON: 'Ag', attestationObject: 'Aw', transports: ['internal', 'hybrid'] }, clientExtensionResults: { credProps: { rk: true } } });
	const log = credentialJSON({ id: 'id1', rawId: buf(1), type: 'public-key', response: { clientDataJSON: buf(2), authenticatorData: buf(4), signature: buf(5), userHandle: buf(6) } });
	assert.deepEqual(log.response, { clientDataJSON: 'Ag', authenticatorData: 'BA', signature: 'BQ', userHandle: 'Bg' });
	assert.deepEqual(log.clientExtensionResults, {});
});

test('Name des Geräts ohne Versionen', () => {
	assert.equal(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)'), 'iPhone');
	assert.equal(deviceName('Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X)'), 'iPad');
	assert.equal(deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'Mac');
	assert.equal(deviceName('Mozilla/5.0 (Linux; Android 15)'), 'Android');
	assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Windows');
	assert.equal(deviceName(''), 'Gerät');
});

test('Abbrechen bleibt still, Fehler auf Deutsch', () => {
	assert.ok(cancelled({ name: 'NotAllowedError' }));
	assert.ok(cancelled({ name: 'AbortError' }));
	assert.equal(passkeyError({ name: 'NotAllowedError' }), '');
	assert.match(passkeyError({ name: 'InvalidStateError' }), /schon einen Passkey/);
	assert.equal(passkeyError({ status: 0 }), 'Keine Verbindung – mit Netz noch einmal versuchen.');
	assert.equal(passkeyError({ status: 400, url: 'https://x/api/passkey/login/finish', response: { message: 'Diesen Passkey kennt Valo nicht oder nicht mehr.' } }), 'Diesen Passkey kennt Valo nicht oder nicht mehr.');
	assert.equal(passkeyError({ status: 404, url: 'https://x/api/collections/passkeys/records/a', response: { message: "The requested resource wasn't found." } }), 'Nicht mehr vorhanden – bitte neu laden.');
	assert.match(passkeyError({ status: 500, message: 'Internal' }), /noch einmal versuchen/);
	assert.match(passkeyError(new TypeError('x')), /noch einmal versuchen/);
});

test('Zeilen der Einstellungen: zuletzt benutzt bzw. angelegt', () => {
	assert.deepEqual(passkeyRows(null), []);
	assert.deepEqual(passkeyRows([
		{ id: 'a', name: 'iPhone', last_used: '2026-12-13 08:00:00.000Z', created: '2026-12-01 08:00:00.000Z' },
		{ id: 'b', name: '', last_used: '', created: '2026-12-02 08:00:00.000Z' }
	]), [
		{ id: 'a', title: 'iPhone', sub: 'Zuletzt benutzt am 13.12.2026' },
		{ id: 'b', title: 'Passkey', sub: 'Angelegt am 2.12.2026, noch nicht benutzt' }
	]);
});

test('Unterstützt mit WebAuthn im Browser bzw. über das native Modul in der iPhone-App', () => {
	assert.equal(passkeySupported({ navigator: {} }), false);
	assert.equal(passkeySupported({ navigator: {}, __tlPasskey: {} }), true);
	assert.equal(passkeySupported({ PublicKeyCredential: function () {}, navigator: { credentials: { get() {} } } }), true);
});

test('Ablauf: Beginn, Gerät, Abschluss mit derselben Sitzung', async () => {
	const calls = [];
	const client = {
		send: async (path, { body }) => {
			calls.push([path, body]);
			if (path.endsWith('/begin')) return { session: 's1', options: { publicKey: { challenge: 'AQ', user: { id: 'Ag' }, rpId: 'x' } } };
			return { ok: true };
		}
	};
	const dev = { id: 'k', rawId: buf(9), type: 'public-key', response: { clientDataJSON: buf(1), attestationObject: buf(2), authenticatorData: buf(3), signature: buf(4) } };
	const w = { navigator: { credentials: { create: async (o) => { assert.deepEqual(bytes(o.publicKey.challenge), [1]); return dev; }, get: async (o) => { assert.equal(o.publicKey.rpId, 'x'); return dev; } } } };
	await addPasskey('Mac', { client, w });
	await passkeyAuth({ client, w });
	assert.deepEqual(calls.map((c) => c[0]), ['/api/passkey/register/begin', '/api/passkey/register/finish', '/api/passkey/login/begin', '/api/passkey/login/finish']);
	assert.equal(calls[1][1].session, 's1');
	assert.equal(calls[1][1].name, 'Mac');
	assert.equal(calls[1][1].credential.rawId, 'CQ');
	assert.equal(calls[3][1].session, 's1');
});

test('iPhone-App: Aufrufe des nativen Moduls bleiben base64url und tragen nur, was iOS braucht', () => {
	const reg = nativeCreation({ publicKey: { challenge: 'AQI', rp: { id: 'training.schuetters.at', name: 'Valo' }, user: { id: 'AwQ', name: 'a@b.c', displayName: 'A' }, excludeCredentials: [{ type: 'public-key', id: 'BQ' }] } });
	assert.deepEqual(reg, { rpId: 'training.schuetters.at', challenge: 'AQI', userId: 'AwQ', userName: 'a@b.c', exclude: ['BQ'] });
	assert.deepEqual(nativeRequest({ publicKey: { challenge: 'AQI', rpId: 'x' } }), { rpId: 'x', challenge: 'AQI', allow: [] });
	assert.deepEqual(nativeRequest({ challenge: 'AQI', rpId: 'x', allowCredentials: [{ id: 'BQ' }] }).allow, ['BQ']);
});

test('iPhone-App: Fehlercodes des Moduls werden zu denselben Fällen wie im Browser', () => {
	assert.equal(passkeyError(nativeError({ code: 'cancelled', message: 'x' })), '');
	assert.match(passkeyError(nativeError({ code: 'exists' })), /schon einen Passkey/);
	assert.match(passkeyError(nativeError({ code: 'domain' })), /noch nicht eingerichtet/);
	assert.match(passkeyError(nativeError({ code: 'failed', message: 'The operation couldn’t be completed.' })), /noch einmal versuchen/);
	assert.doesNotMatch(passkeyError(nativeError({ code: 'failed', message: 'The operation couldn’t be completed.' })), /operation/);
});

test('iPhone-App: Ablauf über das native Modul, die Antwort geht unverändert an den Server', async () => {
	const calls = [];
	const client = {
		send: async (path, { body }) => {
			calls.push([path, body]);
			if (path.endsWith('/register/begin')) return { session: 's1', options: { publicKey: { challenge: 'AQ', rp: { id: 'x' }, user: { id: 'Ag', name: 'n' } } } };
			if (path.endsWith('/login/begin')) return { session: 's2', options: { publicKey: { challenge: 'Aw', rpId: 'x' } } };
			return { ok: true };
		}
	};
	const seen = [];
	const w = {
		__tlPasskey: {
			create: async (o) => { seen.push(['create', o]); return { credential: { id: 'k', rawId: 'k', type: 'public-key', response: { clientDataJSON: 'c', attestationObject: 'a' } } }; },
			get: async (o) => { seen.push(['get', o]); return { credential: { id: 'k', rawId: 'k', type: 'public-key', response: { clientDataJSON: 'c', authenticatorData: 'd', signature: 's', userHandle: 'u' } } }; }
		}
	};
	await addPasskey('iPhone', { client, w });
	await passkeyAuth({ client, w, mediation: 'conditional' });
	assert.deepEqual(seen[0], ['create', { rpId: 'x', challenge: 'AQ', userId: 'Ag', userName: 'n', exclude: [] }]);
	assert.deepEqual(seen[1], ['get', { rpId: 'x', challenge: 'Aw', allow: [] }]);
	assert.equal(calls[1][1].credential.response.attestationObject, 'a');
	assert.equal(calls[3][1].session, 's2');
	assert.equal(calls[3][1].credential.response.signature, 's');
	await assert.rejects(addPasskey('x', { client, w: { __tlPasskey: { create: async () => { throw { code: 'cancelled' }; } } } }), { name: 'NotAllowedError' });
});
