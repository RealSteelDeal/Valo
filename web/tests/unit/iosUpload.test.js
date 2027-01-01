// iPhone-App: was ein Upload zu TestFlight bzw. die Prüfung für den App Store voraussetzt (25. 12. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { generateKeyPairSync, createPrivateKey } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WEB = new URL('../../', import.meta.url).pathname;
const APP = join(WEB, 'ios/App/App');
const read = (p) => readFileSync(join(WEB, p), 'utf8');
const plist = read('ios/App/App/Info.plist');
const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
const swift = readdirSync(APP).filter((f) => f.endsWith('.swift')).map((f) => readFileSync(join(APP, f), 'utf8')).join('\n');

test('Datenschutz-Datei der App: im Bundle, ohne Tracking, Gründe für alle genutzten Pflicht-APIs', () => {
	const manifest = read('ios/App/App/PrivacyInfo.xcprivacy');
	assert.match(pbx, /PrivacyInfo\.xcprivacy in Resources \*\/ = \{isa = PBXBuildFile/);
	assert.match(pbx, /PBXResourcesBuildPhase[\s\S]*?PrivacyInfo\.xcprivacy in Resources \*\/,[\s\S]*?runOnlyForDeploymentPostprocessing/);
	assert.match(manifest, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
	assert.match(manifest, /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
	// Apple verlangt je genutzter Kategorie einen Grund (developer.apple.com, „Describing use of required reason API“)
	const REQUIRED = {
		NSPrivacyAccessedAPICategoryUserDefaults: /UserDefaults/,
		NSPrivacyAccessedAPICategoryFileTimestamp: /creationDate|modificationDate|contentModificationDateKey|attributesOfItem|\bstat\(/,
		NSPrivacyAccessedAPICategorySystemBootTime: /systemUptime|mach_absolute_time/,
		NSPrivacyAccessedAPICategoryDiskSpace: /volumeAvailableCapacity|systemFreeSize|systemSize/,
		NSPrivacyAccessedAPICategoryActiveKeyboards: /activeInputModes/
	};
	for (const [category, uses] of Object.entries(REQUIRED)) {
		assert.equal(manifest.includes(`<string>${category}</string>`), uses.test(swift), category);
	}
	assert.match(manifest, /NSPrivacyAccessedAPICategoryUserDefaults<\/string>\s*<key>NSPrivacyAccessedAPITypeReasons<\/key>\s*<array>\s*<string>CA92\.1<\/string>/);
	// die App Group (Widget, Schlüssel für Mitteilungen) liest die App über UserDefaults(suiteName:): eigener Grund 1C8F.1
	assert.match(read('ios/App/Shared/AppGroup.swift'), /UserDefaults\(suiteName:/);
	assert.match(manifest, /<string>CA92\.1<\/string>\s*<string>1C8F\.1<\/string>/);
	// Erhobene Daten: alle mit dem Konto verknüpft, nie zum Tracking, nur für die Funktion der App
	const types = [...manifest.matchAll(/<string>NSPrivacyCollectedDataType([A-Za-z]+)<\/string>/g)].map((m) => m[1]).filter((t) => !t.startsWith('Purpose'));
	assert.deepEqual(types, ['Name', 'EmailAddress', 'Health', 'Fitness', 'PhotosorVideos', 'OtherUserContent', 'UserID', 'DeviceID']);
	assert.equal((manifest.match(/<key>NSPrivacyCollectedDataTypeTracking<\/key>\s*<false\/>/g) || []).length, types.length);
	assert.equal((manifest.match(/NSPrivacyCollectedDataTypePurposeAppFunctionality/g) || []).length, types.length);
});

test('Erlaubnis-Texte: Kamera für die Bildauswahl (sonst beendet iOS die App), Bluetooth und Health', () => {
	// <input type="file" accept="image/*"> bietet in WKWebView „Foto aufnehmen“ an
	assert.match(read('src/routes/koerper/fotos/+page.svelte'), /type="file" accept="image\/\*"/);
	for (const key of ['NSCameraUsageDescription', 'NSBluetoothAlwaysUsageDescription', 'NSHealthShareUsageDescription', 'NSHealthUpdateUsageDescription']) {
		const m = plist.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`));
		assert.ok(m, key);
		assert.doesNotMatch(m[1], /!/, key);
	}
});

test('Verschlüsselung: nur über das System (Web Crypto, HTTPS), deshalb ITSAppUsesNonExemptEncryption false', () => {
	assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
	const deps = Object.keys(JSON.parse(read('package.json')).dependencies);
	assert.deepEqual(deps.filter((d) => /crypto|noble|argon|scrypt|sodium|forge|openpgp|tweetnacl/i.test(d)), []);
	assert.match(read('src/lib/vault.js'), /crypto\.subtle|subtle\(\)/);
});

test('Signatur und Bau: automatisch, HealthKit im Entitlement, Upload nur von main mit Xcode 27', () => {
	assert.match(pbx, /CODE_SIGN_STYLE = Automatic;/);
	assert.match(pbx, /CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/);
	assert.match(read('ios/App/App/App.entitlements'), /<key>com\.apple\.developer\.healthkit<\/key>\s*<true\/>/);
	const yml = readFileSync(join(WEB, '../.github/workflows/ios.yml'), 'utf8');
	assert.match(yml, /options: \[xcode-27\]\s+default: xcode-27\n/);
	assert.match(yml, /runs-on: \$\{\{ inputs\.runner \}\}/);
	const step = (name) => yml.slice(yml.indexOf(`- name: ${name}`)).split(/\n {6}(?:- |# )/)[0];
	assert.match(yml, /- name: Zu TestFlight hochladen\n\s+#.*\n\s+if: [^\n]*&& github\.ref == 'refs\/heads\/main'/);
	assert.equal((yml.match(/altool --upload-app/g) || []).length, 1);
	assert.doesNotMatch(yml, /<string>upload<\/string>/);
	// Archiv ohne Entwickler-Signatur (kein registriertes Gerät nötig): Dann müssen die Entitlements jedes Ziels von Hand hinein.
	assert.match(step('Archivieren'), /CODE_SIGNING_ALLOWED=NO archive/);
	const targets = [...pbx.matchAll(/CODE_SIGN_ENTITLEMENTS = (\w+)\//g)].map((m) => m[1]);
	for (const name of new Set(targets)) assert.ok(step('Archivieren').includes(name), name);
	assert.match(step('Für den App Store signieren'), /resign\.sh[\s\S]*ipa-signature\.sh/);
	assert.match(step('Von Apple prüfen lassen'), /altool --validate-app/);
	// Umlaut im Zertifikatsnamen: Die Bedingung der Signatur hängt an der Team-ID, geprüft wie bei Apple (nur mit --verbose)
	assert.match(read('ios/signing/resign.sh'), /certificate leaf\[subject\.OU\]/);
	// Ohne Ordner Frameworks (seit Capacitor 9) bleibt das Muster selbst stehen: überspringen statt abbrechen.
	assert.match(read('ios/signing/resign.sh'), /Frameworks\/\*\.framework; do\n\t\[ -d "\$framework" \] \|\| continue/);
	assert.match(read('ios/checks/ipa-signature.sh'), /\[ -d "\$code" \] \|\| continue/);
	assert.match(read('ios/checks/ipa-signature.sh'), /--verify --strict --verbose=4[^\n]*satisfies its Designated Requirement/);
	assert.match(yml, /<key>method<\/key><string>app-store-connect<\/string>/);
	assert.match(yml, /-allowProvisioningUpdates/);
});

test('Schlüssel für den Upload: jede übliche Einfüge-Form wird gültiges PEM, Falsches bricht ab, nie Inhalt in der Ausgabe', () => {
	const pem = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' });
	const body = pem.split('\n').filter((l) => l && !l.includes('-----')).join('\n');
	const dir = mkdtempSync(join(tmpdir(), 'asc-'));
	const out = join(dir, 'AuthKey.p8');
	const run = (key) => {
		rmSync(out, { force: true });
		return spawnSync('bash', [join(WEB, 'ios/checks/asc-key.sh'), out], { env: { ...process.env, ASC_KEY_P8: key }, encoding: 'utf8' });
	};
	const forms = { original: pem, crlf: pem.replaceAll('\n', '\r\n'), eineZeile: pem.replaceAll('\n', ' '), escaped: pem.replaceAll('\n', '\\n'), nurInhalt: body };
	for (const [name, key] of Object.entries(forms)) {
		const r = run(key);
		assert.equal(r.status, 0, name);
		assert.equal(createPrivateKey(readFileSync(out)).export({ type: 'pkcs8', format: 'pem' }), pem, name);
		assert.ok(!(r.stdout + r.stderr).includes(body.slice(0, 20)), name);
	}
	for (const key of ['', 'ABC123DEFG', pem.slice(0, 90)]) {
		assert.notEqual(run(key).status, 0);
		assert.equal(existsSync(out), false);
	}
	rmSync(dir, { recursive: true });
});

test('Eigenes Zertifikat: widerruft nur, was frühere Läufe angelegt haben, räumt bei Fehlern auf, keine Namen im Log', async () => {
	const dir = mkdtempSync(join(tmpdir(), 'cert-'));
	const key = join(dir, 'AuthKey.p8');
	writeFileSync(key, generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' }));
	writeFileSync(join(dir, 'request.csr'), 'CSR');
	const profile = (id, name, cert) => ({ id, attributes: { name }, relationships: { certificates: { data: [{ type: 'certificates', id: cert }] } } });
	let calls;
	let failProfiles = false;
	const server = createServer(async (req, res) => {
		let body = '';
		for await (const part of req) body += part;
		const path = req.url.replace('/v1/', '').split('?')[0];
		calls.push(`${req.method} ${path}`);
		const reply = (status, json) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(json && JSON.stringify(json));
		if (req.method === 'DELETE') return reply(204);
		if (req.method === 'GET' && path === 'profiles') return reply(200, { data: [profile('p1', 'Valo CI 1 app', 'c1'), profile('p2', 'Valo CI 1 widget', 'c1'), profile('p3', 'Eigenes Profil', 'c9')] });
		if (req.method === 'GET') return reply(200, { data: [{ id: 'b2', attributes: { identifier: 'app.x' } }, { id: 'b1', attributes: { identifier: 'app' } }] });
		const { data } = JSON.parse(body);
		if (path === 'certificates') {
			assert.equal(data.attributes.certificateType, 'DISTRIBUTION');
			return reply(201, { data: { id: 'neu', attributes: { name: 'GEHEIMER NAME', certificateContent: btoa('CERT') } } });
		}
		if (failProfiles) return reply(409, { errors: [{ code: 'ENTITY_ERROR', detail: 'GEHEIMER NAME' }] });
		assert.deepEqual(data.relationships.certificates.data, [{ type: 'certificates', id: 'neu' }]);
		return reply(201, { data: { id: 'x', attributes: { profileContent: btoa(data.relationships.bundleId.data.id) } } });
	}).listen(0, '127.0.0.1');
	await once(server, 'listening');
	const run = async (...ids) => {
		calls = [];
		const child = spawn(process.execPath, [join(WEB, 'ios/signing/store-certificate.mjs'), dir, ...ids], {
			env: { ...process.env, ASC_API: `http://127.0.0.1:${server.address().port}`, ASC_KEY_FILE: key, ASC_KEY_ID: 'KEY', ASC_ISSUER_ID: 'ISS' }
		});
		let out = '';
		child.stdout.on('data', (d) => (out += d));
		child.stderr.on('data', (d) => (out += d));
		const [status] = await once(child, 'close');
		assert.doesNotMatch(out, /GEHEIM/);
		return { status, out };
	};
	try {
		const ok = await run('app', 'app.x');
		assert.equal(ok.status, 0, ok.out);
		assert.deepEqual(calls.filter((c) => c.startsWith('DELETE')), ['DELETE certificates/c1', 'DELETE profiles/p1', 'DELETE profiles/p2']);
		assert.equal(readFileSync(join(dir, 'distribution.cer'), 'utf8'), 'CERT');
		assert.equal(readFileSync(join(dir, 'app.mobileprovision'), 'utf8'), 'b1');
		assert.equal(readFileSync(join(dir, 'app.x.mobileprovision'), 'utf8'), 'b2');
		const missing = await run('fehlt');
		assert.equal(missing.status, 1);
		assert.ok(!calls.includes('POST certificates'));
		failProfiles = true;
		assert.equal((await run('app')).status, 1);
		assert.equal(calls.at(-1), 'DELETE certificates/neu');
	} finally {
		server.close();
		rmSync(dir, { recursive: true });
	}
});
