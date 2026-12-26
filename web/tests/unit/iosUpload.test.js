// iPhone-App: was ein Upload zu TestFlight bzw. die Prüfung für den App Store voraussetzt (25. 12. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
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

test('Signatur und Bau: automatisch, HealthKit im Entitlement, Upload nur von main mit Xcode 26', () => {
	assert.match(pbx, /CODE_SIGN_STYLE = Automatic;/);
	assert.match(pbx, /CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/);
	assert.match(read('ios/App/App/App.entitlements'), /<key>com\.apple\.developer\.healthkit<\/key>\s*<true\/>/);
	const yml = readFileSync(join(WEB, '../.github/workflows/ios.yml'), 'utf8');
	assert.match(yml, /options: \[macos-26, macos-26-intel\]\s+default: macos-26\n/);
	assert.match(yml, /runs-on: \$\{\{ inputs\.runner \}\}/);
	assert.match(yml, /if: github\.ref == 'refs\/heads\/main'/);
	assert.match(yml, /<key>method<\/key><string>app-store-connect<\/string>/);
	assert.match(yml, /-allowProvisioningUpdates/);
});
