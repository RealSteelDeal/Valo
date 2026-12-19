// Zustände für die Landkarte, die nur mit vorbereiteten Daten oder angehaltener Bewegung zu sehen sind (19. 12. 2026):
// gesperrter Tresor (Testvektoren wie sicherheit.spec.js), zweites Gerät (eigener Kontext), Web Push als vorhanden
// gemeldet, verzögerte Antworten (Ladegerüst) und mitten in der Bewegung angehaltene Animationen.
import { readFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetNewAccount } from '../helpers/mock-api.js';

export const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
export const blobOf = (field) => VEC.fields.find((f) => f.field === field).blob;
export const NEW_AT = '2026-12-05 09:00:00.000Z';
export const LEGACY_AT = '2025-11-27 09:00:00.000Z';

/** Neues Konto mit eigenen Routinen (Testvektoren); `user` überschreibt Felder, z. B. e2e_on und enc_*. */
export function vaultPreset(user = {}, base = presetRoutines()) {
	const templates = base.templates.map((t) => ({ ...t, user: VEC.uid }));
	return { ...base, templates, consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: base.user?.notify, id: VEC.uid, created: NEW_AT, onboarding: { v: 1, state: 'later', hide: true }, ...user } };
}
/** Verschlüsselt, auf diesem Gerät gesperrt (Trainingsprofil, Körperprofil, Körperwerte). */
export const LOCKED = () => ({ e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile'), enc_body_log: blobOf('body_log') });

/** Mock-API mit Tresor-Modul und Anmeldung (wie sicherheit.spec.js). */
export async function vaultLogin(page, preset, opts = {}) {
	const db = await mockApi(page, { preset, ...opts });
	await page.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await login(page);
	return db;
}
/** Gerät entsperren: Schlüssel ablegen wie „Entsperren“. */
export const unlock = (page, kid = VEC.kid) => page.evaluate(async ({ uid, kid, dek }) => {
	const v = await import('/__vault/vault.js');
	const key = await v.importDek(new Uint8Array(dek.match(/../g).map((x) => parseInt(x, 16))));
	await v.keyStore().put(uid, { kid, key });
}, { uid: VEC.uid, kid, dek: VEC.hex.dek });

export const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
export const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
/** Weiteres Gerät als eigener Kontext mit den Einstellungen des Projekts (hell/dunkel). */
export async function device(browser, ti, db, ua, flag = null) {
	const ctx = await browser.newContext({ ...ti.project.use, userAgent: ua, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: ti.project.use.colorScheme, serviceWorkers: 'block', baseURL: 'http://127.0.0.1:4173', timezoneId: 'Europe/Vienna', locale: 'de-AT' });
	const page = await ctx.newPage();
	await mockApi(page, { db, ...(flag ? { offline: () => flag.off } : {}) });
	return { ctx, page };
}

/** Web Push als vorhanden melden (die Landkarte sperrt den Service Worker, Chromium ohne Push-Dienst). */
export const fakePush = (page) => page.addInitScript(() => {
	if (!('PushManager' in window)) window.PushManager = function PushManager() {};
	if (!('serviceWorker' in navigator)) Object.defineProperty(navigator, 'serviceWorker', { value: { ready: new Promise(() => {}), register: () => new Promise(() => {}), getRegistration: async () => undefined, addEventListener() {} } });
});

/** Antworten einer Collection um `ms` verzögern (Ladegerüst sichtbar). Nach mockApi aufrufen. */
export const slow = (page, collection, ms = 8000) => page.route(new RegExp(`/api/collections/${collection}/records`), async (route) => {
	await new Promise((r) => setTimeout(r, ms));
	await route.fallback().catch(() => {});
});

/**
 * Laufende Animationen anhalten, sobald eine läuft, bei `at` (0–1) ihrer Dauer; der Zwischenstand wird als Stil
 * festgeschrieben, damit das Bild (animations: 'disabled') ihn zeigt statt des Endzustands.
 */
export async function freezeMid(page, at = 0.45, timeout = 6000) {
	await page.waitForFunction(() => document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout });
	return page.evaluate((at) => {
		let n = 0;
		for (const a of document.getAnimations()) {
			const t = a.effect?.getTiming();
			if (!t || t.iterations === Infinity || a.playState !== 'running') continue;
			const dur = Number(t.duration) || 0;
			a.pause();
			a.currentTime = (Number(t.delay) || 0) + dur * at;
			try { a.commitStyles(); } catch { /* Pseudo-Element: bleibt angehalten */ }
			a.cancel();
			n++;
		}
		return n;
	}, at);
}
