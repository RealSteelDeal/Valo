// Legt über die App-Store-Connect-API ein eigenes Zertifikat „Apple Distribution“ und je Bundle ein App-Store-Profil an.
// Aufruf: node store-certificate.mjs <Ordner mit request.csr> <Bundle-ID>…; schreibt distribution.cer und <Bundle-ID>.mobileprovision.
// Der private Schlüssel stirbt mit dem Rechner, deshalb widerruft jeder Lauf zuerst, was der vorige angelegt hat (erkannt am
// Namen der Profile, Fremdes bleibt). Absichtlich erst dann: Direkt nach dem Upload prüft Apple den Bau noch.
// Gibt nie Namen oder Inhalte aus Apples Antworten aus, das Log ist öffentlich.
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PREFIX = 'Valo CI ';
const { ASC_API = 'https://api.appstoreconnect.apple.com', ASC_KEY_FILE, ASC_KEY_ID, ASC_ISSUER_ID, GITHUB_RUN_ID = 'lokal' } = process.env;
const [dir, ...identifiers] = process.argv.slice(2);

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function token() {
	const now = Math.floor(Date.now() / 1000);
	const head = `${b64({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
	const key = createPrivateKey(readFileSync(ASC_KEY_FILE));
	return `${head}.${sign('sha256', Buffer.from(head), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

async function api(method, path, data) {
	const res = await fetch(`${ASC_API}/v1/${path}`, {
		method,
		headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
		body: data ? JSON.stringify({ data }) : undefined
	});
	if (res.status === 204 || (method === 'DELETE' && res.status === 404)) return {};
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(`${method} ${path.split(/[/?]/)[0]}: ${res.status} ${(body.errors || []).map((e) => e.code).join(', ')}`);
	return body;
}

async function revokePrevious() {
	const { data } = await api('GET', 'profiles?limit=200&include=certificates');
	const own = data.filter((p) => p.attributes.name.startsWith(PREFIX));
	const certificates = new Set(own.flatMap((p) => (p.relationships?.certificates?.data || []).map((c) => c.id)));
	// Profile zuletzt: Bricht der Widerruf ab, findet der nächste Lauf das Zertifikat noch.
	for (const id of certificates) await api('DELETE', `certificates/${id}`);
	for (const p of own) await api('DELETE', `profiles/${p.id}`);
	console.log(`Aufgeräumt: ${certificates.size} Zertifikate, ${own.length} Profile früherer Läufe`);
}

async function create() {
	const { data: bundles } = await api('GET', 'bundleIds?limit=200');
	const ids = identifiers.map((identifier) => {
		const found = bundles.find((b) => b.attributes.identifier === identifier);
		if (!found) throw new Error(`App-ID ${identifier} fehlt im Apple-Konto`);
		return { identifier, id: found.id };
	});
	const { data: certificate } = await api('POST', 'certificates', {
		type: 'certificates',
		attributes: { certificateType: 'DISTRIBUTION', csrContent: readFileSync(join(dir, 'request.csr'), 'utf8') }
	});
	try {
		writeFileSync(join(dir, 'distribution.cer'), Buffer.from(certificate.attributes.certificateContent, 'base64'));
		for (const { identifier, id } of ids) {
			const { data: profile } = await api('POST', 'profiles', {
				type: 'profiles',
				attributes: { name: `${PREFIX}${GITHUB_RUN_ID} ${identifier}`, profileType: 'IOS_APP_STORE' },
				relationships: {
					bundleId: { data: { type: 'bundleIds', id } },
					certificates: { data: [{ type: 'certificates', id: certificate.id }] }
				}
			});
			writeFileSync(join(dir, `${identifier}.mobileprovision`), Buffer.from(profile.attributes.profileContent, 'base64'));
		}
	} catch (e) {
		// Ohne Profil fände der nächste Lauf das Zertifikat nicht wieder, und Apple erlaubt nur wenige je Konto.
		await api('DELETE', `certificates/${certificate.id}`);
		throw e;
	}
	console.log(`Angelegt: 1 Zertifikat, ${ids.length} Profile`);
}

try {
	await revokePrevious();
	await create();
} catch (e) {
	console.log(`::error::App Store Connect: ${e.message}`);
	process.exitCode = 1;
}
