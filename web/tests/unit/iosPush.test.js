import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Server-Mitteilungen in der iPhone-App (25. 12. 2026): Das Xcode-Projekt ist von Hand gepflegt und wird hier nicht
// gebaut. Der Test hält fest, was zusammenpassen muss, damit Anmeldung und Entschlüsseln am Gerät funktionieren.
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
const phase = (id) => pbx.match(new RegExp(`${id} /\\* Sources \\*/ = \\{[^}]*files = \\(([^)]*)\\)`))[1];

test('App: Berechtigung für Apples Push-Dienst, Geräteadresse geht an das Capacitor-Modul', () => {
	assert.match(read('ios/App/App/App.entitlements'), /<key>aps-environment<\/key>\s*<string>development<\/string>/);
	const app = read('ios/App/App/AppDelegate.swift');
	assert.match(app, /didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data\) \{\s*NotificationCenter\.default\.post\(name: \.capacitorDidRegisterForRemoteNotifications, object: deviceToken\)/);
	assert.match(app, /didFailToRegisterForRemoteNotificationsWithError error: Error\) \{\s*NotificationCenter\.default\.post\(name: \.capacitorDidFailToRegisterForRemoteNotifications, object: error\)/);
});

test('Capacitor-Modul PushNotifications: exakt gepinnt, im Swift-Paket, Mitteilungen auch bei offener App', () => {
	const pkg = JSON.parse(read('package.json'));
	assert.match(pkg.dependencies['@capacitor/push-notifications'], /^\d+\.\d+\.\d+$/);
	const spm = read('ios/App/CapApp-SPM/Package.swift');
	assert.match(spm, /\.package\(name: "CapacitorPushNotifications", path: "\.\.\/\.\.\/\.\.\/node_modules\/@capacitor\/push-notifications"\)/);
	assert.match(spm, /\.product\(name: "CapacitorPushNotifications", package: "CapacitorPushNotifications"\)/);
	assert.deepEqual(JSON.parse(read('capacitor.config.json')).plugins.PushNotifications.presentationOptions, ['banner', 'list', 'sound']);
});

test('Schlüssel des Geräts: System.pushKey liefert ihn, App und Erweiterung lesen denselben Eintrag der App Group', () => {
	const sys = read('ios/App/App/SystemPlugin.swift');
	assert.match(sys, /CAPPluginMethod\(name: "pushKey", returnType: CAPPluginReturnPromise\)/);
	assert.match(sys, /call\.resolve\(\["key": key\.base64EncodedString\(\)\]\)/);
	// Ausschalten und Abmelden verwerfen ihn (ein liegen gebliebenes Abo zeigt dann nur den Ersatztext)
	assert.match(sys, /CAPPluginMethod\(name: "dropPushKey", returnType: CAPPluginReturnPromise\)/);
	assert.match(sys, /func dropPushKey\(_ call: CAPPluginCall\) \{\s*PushKey\.delete\(\)/);
	assert.match(read('src/lib/apnsPush.js'), /\.dropPushKey\?\.\(\)/);
	const key = read('ios/App/Shared/PushKey.swift');
	assert.match(key, /kSecAttrAccessGroup as String: AppGroup\.id/);
	// nur auf diesem Gerät, nicht in Sicherungen; lesbar bei gesperrtem iPhone nach dem ersten Entsperren
	assert.match(key, /kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly/);
	const group = read('ios/App/Shared/AppGroup.swift').match(/static let id = "([^"]+)"/)[1];
	for (const f of ['ios/App/App/App.entitlements', 'ios/App/ValoNotify/ValoNotify.entitlements']) assert.ok(read(f).includes(`<string>${group}</string>`), f);
	// die App fragt genau diese Methode und dieses Feld ab
	assert.match(read('src/lib/apnsPush.js'), /\.pushKey\(\)\)\?\.key/);
});

test('Erweiterung ValoNotify: eigenes Ziel, in die App eingebettet, mit Schlüssel und Entschlüsselung', () => {
	assert.match(pbx, /C1B2C3D40000000000000060 \/\* ValoNotify \*\/ = \{\s*isa = PBXNativeTarget;[^}]*productType = "com\.apple\.product-type\.app-extension";/);
	assert.match(pbx, /Embed Foundation Extensions \*\/ = \{[^}]*ValoNotify\.appex in Embed Foundation Extensions/);
	assert.match(pbx, /504EC3031FED79650016851F \/\* App \*\/ = \{\s*isa = PBXNativeTarget;[^}]*dependencies = \([^)]*C1B2C3D40000000000000071/);
	const ext = phase('C1B2C3D40000000000000061');
	for (const f of ['AppGroup.swift', 'PushCrypto.swift', 'PushKey.swift', 'NotificationService.swift']) assert.ok(ext.includes(`${f} in Sources`), `${f} fehlt in der Erweiterung`);
	// AppGroup.swift (UserDefaults der App Group) ist mitkompiliert: eigene Datenschutz-Datei mit dem Grund 1C8F.1
	assert.match(pbx, /C1B2C3D40000000000000063 \/\* Resources \*\/ = \{[^}]*C1B2C3D40000000000000024 \/\* PrivacyInfo\.xcprivacy in Resources \*\//);
	assert.match(read('ios/App/ValoNotify/PrivacyInfo.xcprivacy'), /NSPrivacyAccessedAPICategoryUserDefaults<\/string>[\s\S]*<string>1C8F\.1<\/string>/);
	const app = phase('504EC3001FED79650016851F');
	for (const f of ['PushCrypto.swift', 'PushKey.swift', 'SystemPlugin.swift']) assert.ok(app.includes(`${f} in Sources`), `${f} fehlt in der App`);
	const configs = [...pbx.matchAll(/C1B2C3D4000000000000008[12] \/\* (?:Debug|Release) \*\/ = \{[\s\S]*?\n\t\t\};/g)].map((m) => m[0]);
	assert.equal(configs.length, 2);
	// die Erweiterung läuft überall, wo die App läuft, und trägt dieselbe Version (sonst lehnt App Store Connect ab)
	const appTarget = pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = at\.schuetters\.trainingslog;[\s\S]*?\};/)[0];
	const appBlock = pbx.slice(pbx.lastIndexOf('buildSettings = {', pbx.indexOf(appTarget)), pbx.indexOf(appTarget) + appTarget.length);
	for (const c of configs) {
		assert.match(c, /PRODUCT_BUNDLE_IDENTIFIER = at\.schuetters\.trainingslog\.NotificationService;/);
		assert.match(c, /INFOPLIST_FILE = ValoNotify\/Info\.plist;/);
		assert.match(c, /CODE_SIGN_ENTITLEMENTS = ValoNotify\/ValoNotify\.entitlements;/);
		for (const k of ['IPHONEOS_DEPLOYMENT_TARGET', 'MARKETING_VERSION', 'CURRENT_PROJECT_VERSION']) {
			const of = (s) => s.match(new RegExp(`${k} = ([^;]+);`))[1];
			assert.equal(of(c), of(appBlock), k);
		}
	}
	const plist = read('ios/App/ValoNotify/Info.plist');
	assert.match(plist, /<string>com\.apple\.usernotifications\.service<\/string>/);
	assert.match(plist, /<string>\$\(PRODUCT_MODULE_NAME\)\.NotificationService<\/string>/);
	const svc = read('ios/App/ValoNotify/NotificationService.swift');
	assert.match(svc, /final class NotificationService: UNNotificationServiceExtension/);
	assert.match(svc, /userInfo\["enc"\] as\? String, let key = PushKey\.read\(\), let message = PushCrypto\.open\(enc, key: key\)/);
	assert.match(svc, /info\["url"\] = message\.url/);
});

test('Format der Verschlüsselung: Server und Erweiterung prüfen denselben Vektor', () => {
	const go = read('../backend/push/apns_test.go').match(/const apnsVector = "([^"]+)"/)[1];
	assert.ok(read('ios/checks/main.swift').includes(`let pushEnc = "${go}"`));
	assert.match(read('../.github/workflows/ios.yml'), /ios\/App\/Shared\/PushCrypto\.swift ios\/checks\/main\.swift/);
	// Felder, die der Server verschlüsselt, sind die, die die App erwartet
	assert.match(read('../backend/push/apns.go'), /map\[string\]string\{"title": m\.Title, "body": m\.Body, "url": m\.URL, "tag": m\.Tag\}/);
	assert.match(read('ios/App/Shared/PushCrypto.swift'), /let title: String\s+let body: String\s+let url: String\s+let tag: String/);
});
