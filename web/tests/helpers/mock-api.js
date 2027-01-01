import { expect } from '@playwright/test';
// Simuliert die PocketBase-API im Browser-Test. Gibt das In-Memory-„db“ zurück.
import { loadSeed, fakeApp, runMigration } from './seed.js';
import { compileFilter, sortRows, FilterError } from './pbFilter.js';
import { loadSchema } from './schema.js';
import { BLOCK } from '../../src/lib/voice.js';
import { routineLabel } from '../../src/lib/routineName.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
// Token des angemeldeten Kontos (u1 bzw. mit presetFriend() u2).
// `v` = Stand des Passworts: Nach „Passwort ändern“ gelten ältere Token nicht mehr (wie `tokenKey` in PocketBase).
// Gültig 400 Tage: Specs mit fester Uhr (`page.clock.setFixedTime`, z. B. jahr.spec.js im Januar) bleiben angemeldet.
const tokenFor = (id, v = 0) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ id, v, type: 'auth', collectionId: '_pb_users_auth_', exp: Math.floor(Date.now() / 1000) + 400 * 86400 })}.sig`;
const tokenData = (req) => {
	try { return JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1], 'base64url').toString()); } catch { return null; }
};
// Gültige Anmeldung des Kontos im Mock: richtiges Konto, aktueller Passwort-Stand, nicht gelöscht.
// Felder, die das Schema der Collection nicht kennt, verwirft PocketBase beim Schreiben still. Der Mock behielt sie,
// ein Tippfehler im Feldnamen fiel so in keinem Test auf (Code-Review 23. 12. 2026, TEST-04). Hier scheitert der
// Schreibzugriff stattdessen laut (400, `db.unknownFields`), damit der Test die Stelle zeigt. Feldliste aus den
// Migrationen (`schema.js`); Collections ohne Migration bleiben unberührt.
const SCHEMA = loadSchema().schema;
const unknownFields = (db, c, body) => {
	const names = SCHEMA[c];
	if (!names || !body || typeof body !== 'object') return null;
	// `feld+`/`feld-` (Anhängen, Entfernen) und die Passwortfelder kennt PocketBase neben den Schema-Namen
	const bad = Object.keys(body).filter((k) => !names.includes(k.replace(/[+-]$/, '')) && !/^(oldPassword|passwordConfirm)$/.test(k));
	if (!bad.length) return null;
	db.unknownFields = [...(db.unknownFields || []), ...bad.map((k) => `${c}.${k}`)];
	// Schluckt der Client die 400 (Warteschlangen fangen Fehler ab), bliebe der Test sonst grün: hier scheitert er sichtbar
	expect.soft(bad.map((k) => `${c}.${k}`), 'Test-Mock: Feld gibt es im Schema nicht').toEqual([]);
	return { status: 400, json: { status: 400, message: `Test-Mock: Feld gibt es im Schema nicht: ${bad.map((k) => `${c}.${k}`).join(', ')}`, data: {} } };
};

const authOk = (db, req) => {
	const t = tokenData(req);
	return !!t && !db.deleted && t.id === db.user.id && (t.v || 0) === (db.tokenVersion || 0);
};
const UNAUTH = { status: 401, json: { status: 401, message: 'The request requires valid record authorization token.', data: {} } };

/**
 * Datenexport wie backend/account/export.go (Kopf, Konto ohne Zugangsdaten, eigene Daten, Einheiten mit Sätzen und
 * Cardio). `db.exportCut` schneidet den Strom ab (fehlende schließende Klammer), `db.exportLimit` → 429.
 */
function exportBody(db) {
	const exKey = (id) => [...loadSeed().exercises, ...(db.exercises || [])].find((e) => e.id === id)?.key || '';
	const own = (x) => x.user === db.user.id;
	return JSON.stringify({
		format: 'trainingslog-export', v: 1, exported_at: new Date().toISOString(), policy: ABOUT.policy,
		account: Object.fromEntries(Object.entries(db.user).filter(([k]) => !['password', 'tokenKey'].includes(k))),
		inviter: null, hr_key: null,
		consent_log: db.consent,
		templates: db.templates.filter(own), exercises: (db.exercises || []).filter(own),
		activities: db.activities, hr_imports: db.hr_imports,
		body_photos: db.photos.map(({ id, date, pose, width, height, created, updated, enc }) => ({ id, date, pose, width, height, created, updated, encrypted: !!enc })),
		push_subscriptions: [], push_jobs: [], invites: [],
		sessions: db.sessions.map((s) => ({
			...s,
			cardio_logs: db.cardio_logs.filter((c) => c.session === s.id),
			set_logs: db.set_logs.filter((x) => x.session === s.id).map(({ expand, ...x }) => ({ ...x, exercise_key: exKey(x.exercise) }))
		}))
	});
}

/** Konto-Routen von F2/F4: exists (öffentlich), delete und export (angemeldet). */
function accountRoute(db, req, url) {
	if (/\/api\/account\/exists/.test(url)) {
		const id = new URL(url).searchParams.get('id') || '';
		db.existsCalls = [...(db.existsCalls || []), id];
		if (!/^[a-z0-9]{15}$/.test(id) && !/^u\d$/.test(id)) return { status: 400, json: { status: 400, message: 'Ungültige ID.', data: {} } };
		return { json: { exists: (!db.deleted && id === db.user.id) || (db.otherAccounts || []).includes(id) } };
	}
	if (!authOk(db, req)) return UNAUTH;
	if (/\/api\/account\/delete/.test(url)) {
		const b = JSON.parse(req.postData() || '{}');
		if (b.password !== (db.password ?? 'x')) return { status: 400, json: { status: 400, message: 'Das Passwort stimmt nicht.', data: { password: { code: 'account_password', message: 'Das Passwort stimmt nicht.' } } } };
		db.deleted = true;
		return { json: { deleted: true } };
	}
	if (/\/api\/account\/export/.test(url)) {
		if (new URL(url).searchParams.get('count')) return { json: { sessions: db.sessions.length } };
		if (db.exportLimit) return { status: 429, json: { status: 429, message: 'Zu viele Exporte.', data: {} } };
		const body = exportBody(db);
		db.exports = (db.exports || 0) + 1;
		return { status: 200, contentType: 'application/json', headers: { 'Content-Disposition': 'attachment; filename="valo-export.json"', 'Cache-Control': 'no-store' }, body: db.exportCut ? body.slice(0, Math.floor(body.length / 2)) : body };
	}
	return null;
}
/**
 * E-Mail ändern wie backend/account/email.go: `db.mails` = verschickte Codes ({ to, code }), `db.emailTaken` = vergebene
 * Adresse, `db.mailOff` = kein Versand. Der Code ist im Mock immer 246810.
 */
function emailRoute(db, req, url) {
	if (!authOk(db, req)) return UNAUTH;
	const bad = (field, code, message, status = 400) => ({ status, json: { status, message, data: { [field]: { code, message } } } });
	const open = db.emailChange && new Date(db.emailChange.expires) > new Date() ? db.emailChange : null;
	if (req.method() === 'GET') return { json: { email: open?.email || '', expires: open?.expires || '' } };
	const b = JSON.parse(req.postData() || '{}');
	if (/\/confirm/.test(url)) {
		if (!open) return bad('code', 'email_code_gone', 'Der Code gilt nicht mehr – lass dir einen neuen schicken.');
		if (b.code !== '246810') {
			open.tries = (open.tries || 0) + 1;
			if (open.tries < 5) return bad('code', 'email_code', 'Der Code stimmt nicht.');
			db.emailChange = null;
			return bad('code', 'email_code_gone', 'Der Code gilt nicht mehr – lass dir einen neuen schicken.');
		}
		db.emailChange = null;
		db.user.email = open.email;
		db.tokenVersion = (db.tokenVersion || 0) + 1;
		return { json: { token: tokenFor(db.user.id, db.tokenVersion), record: db.user } };
	}
	const email = String(b.email || '').trim();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('email', 'email_invalid', 'Bitte eine gültige E-Mail eingeben.');
	if (email.toLowerCase() === db.user.email.toLowerCase()) return bad('email', 'email_same', 'Das ist schon deine E-Mail-Adresse.');
	if (db.mailOff) return bad('mail', 'email_off', 'Der Server kann gerade keine Mails verschicken – gib dem Betreiber Bescheid.', 409);
	if (b.password !== (db.password ?? 'x')) return bad('password', 'account_password', 'Das Passwort stimmt nicht.');
	if (db.emailTaken?.toLowerCase() === email.toLowerCase()) return bad('email', 'email_taken', 'Mit dieser E-Mail gibt es schon ein Konto.');
	db.emailChange = { email, expires: new Date(Date.now() + 15 * 60000).toISOString() };
	db.mails = [...(db.mails || []), { to: email, code: '246810' }];
	return { json: { email, expires: db.emailChange.expires } };
}
/**
 * Einladungen und Reset-Codes wie backend/account/invite.go und reset.go (Freunde F7). `db.inviteOpen` = Registrierung
 * offen (Vorgabe offen wie `RegistrationOpen` seit F8; `false` = zu), `db.inviter` = Eintrag in `inviters` (sonst Bestandskonto 5 mit
 * Reset, neues Konto 0), `db.invites` = Einladungen und Reset-Codes des Kontos (`code` im Klartext nur im Mock),
 * `db.resetCodes` = Codes, die ein Einladender für dieses Konto erzeugt hat ({ code, expires, used }).
 */
const INVITE_DAY = 86400000;
function inviteRights(db) {
	if (db.inviter) return db.inviter;
	return isLegacyUser(db.user) ? { quota: 5, can_reset: true } : { quota: 0, can_reset: false };
}
const codeState = (r) => (r.used_at ? 'used' : r.revoked ? 'revoked' : new Date(r.expires) <= new Date() ? 'expired' : 'open');
let codeSeq = 0;
const mockCode = () => { codeSeq++; return ('7KQ4M2X' + 'DEFGHJKMNPQRSTVWXYZ'[codeSeq % 19]).toUpperCase(); };
function inviteRoute(db, req, url) {
	if (!authOk(db, req)) return UNAUTH;
	db.invites ||= [];
	const rights = inviteRights(db);
	const mine = db.invites;
	const used = mine.filter((r) => r.kind === 'invite' && (r.used_at || (!r.revoked && new Date(r.expires) > new Date()))).length;
	const free = Math.max(0, rights.quota - used);
	const bad = (status, field, code, message) => ({ status, json: { status, message, data: field ? { [field]: { code, message } } : {} } });
	const body = () => JSON.parse(req.postData() || '{}');
	if (/\/api\/invite\/list/.test(url)) {
		const pub = (r) => ({ id: r.id, state: codeState(r), created: r.created, expires: r.expires, used_at: r.used_at || '' });
		return { json: {
			quota: rights.quota, free, can_reset: rights.can_reset, open: db.inviteOpen !== false, operator_ok: !!db.about.operator_ok,
			invites: mine.filter((r) => r.kind === 'invite' && !r.revoked).reverse().map((r) => ({ ...pub(r), user: r.used_at ? r.user || null : null })),
			resets: mine.filter((r) => r.kind === 'reset' && !r.revoked).reverse().map((r) => ({ ...pub(r), target: r.target }))
		} };
	}
	if (/\/api\/invite\/revoke/.test(url)) {
		const r = mine.find((x) => x.id === body().id);
		if (!r) return bad(404, null, '', 'Nicht gefunden.');
		if (codeState(r) !== 'open') return bad(400, 'id', 'invite_state', 'Der Code ist schon verwendet oder abgelaufen.');
		r.revoked = true;
		return { json: { revoked: true } };
	}
	if (/\/api\/invite\/reset/.test(url)) {
		const target = body().user;
		if (!rights.can_reset) return bad(403, 'user', 'reset_forbidden', 'Dieses Konto kann keine Codes zum Zurücksetzen erzeugen.');
		if (!mine.some((r) => r.kind === 'invite' && r.user?.id === target)) return bad(404, 'user', 'reset_target', 'Nur für Konten, die du eingeladen hast.');
		for (const r of mine) if (r.kind === 'reset' && r.target === target && codeState(r) === 'open') r.revoked = true;
		const r = { id: `rs${mine.length}`, kind: 'reset', target, code: mockCode(), created: new Date().toISOString(), expires: new Date(Date.now() + 30 * 60000).toISOString() };
		mine.push(r);
		return { json: { id: r.id, code: `${r.code.slice(0, 4)}-${r.code.slice(4)}`, expires: r.expires } };
	}
	// POST /api/invite
	if (db.inviteOpen === false) return bad(409, 'invite', 'invite_closed', 'Eingeladene können sich noch nicht registrieren – Einladen geht ab dem nächsten Update.');
	if (!db.about.operator_ok) return bad(409, 'invite', 'invite_operator', 'Einladen geht erst, wenn der Betreiber seine Angaben für die Datenschutzerklärung eingetragen hat.');
	if (!rights.quota) return bad(403, 'invite', 'invite_forbidden', 'Dieses Konto kann nicht einladen.');
	if (!free) return bad(409, 'invite', 'invite_quota', 'Keine Einladung mehr frei.');
	const r = { id: `iv${mine.length}`, kind: 'invite', code: mockCode(), created: new Date().toISOString(), expires: new Date(Date.now() + 14 * INVITE_DAY).toISOString() };
	mine.push(r);
	return { json: { id: r.id, code: `${r.code.slice(0, 4)}-${r.code.slice(4)}`, expires: r.expires, free: free - 1 } };
}

/**
 * Passkeys wie backend/passkey (W2), ohne Kryptografie: Die E2E-Tests ersetzen `navigator.credentials` durch ein
 * Gerät, das die Kennung zurückgibt (`fakeAuthenticator` in passkey.spec.js); die Prüfung der Signatur testet Go.
 * `db.passkeys` = { id, user, cred_id, name, last_used, created }, `db.passkeyCalls` zählt Anfragen.
 */
function passkeyRoute(db, req, url) {
	db.passkeyCalls = (db.passkeyCalls || 0) + 1;
	const body = JSON.parse(req.postData() || '{}');
	const bad = (message) => ({ status: 400, json: { status: 400, message, data: {} } });
	const host = new URL(url).hostname;
	if (/\/register\/begin/.test(url)) {
		if (!authOk(db, req)) return UNAUTH;
		if (consentBlocked(db)) return CONSENT_403;
		return { json: { session: 'reg1', options: { publicKey: { challenge: 'AQID', rp: { id: host, name: 'Valo' }, user: { id: 'dTE', name: db.user.email, displayName: db.user.email }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, excludeCredentials: db.passkeys.map((p) => ({ type: 'public-key', id: p.cred_id })) } } } };
	}
	if (/\/register\/finish/.test(url)) {
		if (!authOk(db, req)) return UNAUTH;
		if (consentBlocked(db)) return CONSENT_403;
		if (body.session !== 'reg1' || db.passkeys.some((p) => p.cred_id === body.credential?.id)) return bad('Passkey anlegen hat nicht geklappt.');
		const p = { id: `pk${db.passkeys.length + 1}`, user: db.user.id, cred_id: body.credential.id, name: body.name, last_used: '', created: pbNow() };
		db.passkeys.push(p);
		return { json: { id: p.id, name: p.name, created: p.created } };
	}
	if (/\/login\/begin/.test(url)) return { json: { session: 'log1', options: { publicKey: { challenge: 'BAUG', rpId: host, userVerification: 'required' } } } };
	if (/\/login\/finish/.test(url)) {
		if (body.session !== 'log1') return bad('Zu lange gewartet – bitte noch einmal versuchen.');
		const p = db.passkeys.find((x) => x.cred_id === body.credential?.id);
		if (!p || db.deleted) return bad('Diesen Passkey kennt Valo nicht oder nicht mehr. Melde dich mit dem Passwort an.');
		p.last_used = pbNow();
		return { json: { token: tokenFor(db.user.id, db.tokenVersion || 0), record: db.user } };
	}
	return { status: 404, json: { message: 'Not found' } };
}

/**
 * Registrierung wie backend/account/redeem.go (Freunde F8): `db.regCodes` = gültige Einladungscodes für einen
 * unangemeldeten Besucher ({ code, inviter, expires, used }), `db.regCalls` zählt Anfragen. `redeem` legt das Konto als
 * neues Konto `u4` an (ab dem Stichtag, Einwilligung A mit Quelle `register`) und ersetzt `db.user` – wie eine
 * Anmeldung mit diesem Konto. `db.emailTaken` = E-Mail, die es schon gibt.
 */
function registerRoute(db, req, url) {
	const b = JSON.parse(req.postData() || '{}');
	db.regCalls = (db.regCalls || 0) + 1;
	const bad = (status, field, code, message) => ({ status, json: { status, message, data: field ? { [field]: { code, message } } : {} } });
	if (db.inviteOpen === false) return bad(409, 'invite', 'invite_closed', 'Die Registrierung ist noch nicht offen.');
	if (!db.about.operator_ok) return bad(409, 'invite', 'invite_operator', 'Die Registrierung ist gerade nicht möglich – die Angaben zum Betreiber fehlen.');
	const norm = String(b.code || '').toUpperCase().replace(/[\s-]/g, '');
	const redeem = /redeem/.test(url);
	if (redeem) {
		if (!b.consent?.a || !['a1', 'a2'].includes(b.consent.text)) return bad(400, 'consent', 'consent_required', 'Ohne Einwilligung kann die App nichts speichern.');
		if (b.consent.policy !== db.about.policy) return bad(400, 'consent', 'consent_policy_outdated', 'Die Datenschutzerklärung wurde inzwischen geändert.');
		if (!/^\S+@\S+$/.test(String(b.email || '').trim())) return bad(400, 'email', 'email_invalid', 'Bitte eine gültige E-Mail eingeben.');
		if (String(b.password || '').length < 10) return bad(400, 'password', 'password_short', 'Mindestens 10 Zeichen.');
	}
	const r = (db.regCodes || []).find((x) => x.code === norm);
	if (!r || r.used) return bad(400, 'code', 'invite_code', 'Code nicht gefunden oder schon verwendet.');
	if (new Date(r.expires) <= new Date()) return bad(400, 'code', 'invite_expired', 'Der Code ist abgelaufen – frag nach einem neuen.');
	if (!redeem) return { json: { ok: true, inviter: r.inviter || '', expires: r.expires } };
	const email = String(b.email).trim();
	if (db.emailTaken && db.emailTaken.toLowerCase() === email.toLowerCase()) return bad(400, 'email', 'email_taken', 'Mit dieser E-Mail gibt es schon ein Konto.');
	r.used = true;
	const now = new Date();
	db.user = { id: 'u4', email, name: String(b.name || '').trim(), collectionId: '_pb_users_auth_', collectionName: 'users', created: now.toISOString().replace('T', ' '), phase_log: [] };
	db.password = b.password;
	db.tokenVersion = 0;
	db.consent = [{ kind: 'a', given: true, text: b.consent.text, policy: db.about.policy, source: 'register', at: now.toISOString() }];
	db.registered = { email, name: db.user.name };
	return { json: { token: tokenFor('u4', 0), record: db.user } };
}

/**
 * POST /api/account/reset/mail wie backend/account/reset_mail.go: gleiche Antwort mit und ohne Konto; `db.mails` =
 * verschickte Codes, `db.mailOff` = kein Versand. Der erste Code ist 2345-MAPA, der nächste 2345-MAPB usw.
 */
function resetMailRoute(db, req) {
	const email = String(JSON.parse(req.postData() || '{}').email || '').trim();
	const bad = (status, field, code, message) => ({ status, json: { status, message, data: field ? { [field]: { code, message } } : {} } });
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(400, 'email', 'email_invalid', 'Bitte eine gültige E-Mail eingeben.');
	if (db.mailOff) return bad(409, 'mail', 'email_off', 'Der Server kann gerade keine Mails verschicken – gib dem Betreiber Bescheid.');
	db.resetMailCalls = (db.resetMailCalls || 0) + 1;
	if (db.resetMailCalls > 5) return bad(429, '', '', 'Zu viele Codes – in einer Stunde noch einmal versuchen.');
	if (!db.deleted && email.toLowerCase() === db.user.email.toLowerCase()) {
		const code = `2345MAP${'ABCDE'[db.resetMailCalls - 1]}`;
		db.resetCodes = [...(db.resetCodes || []), { mail: true, code, expires: new Date(Date.now() + 30 * 60000).toISOString() }];
		db.mails = [...(db.mails || []), { to: db.user.email, code }];
	}
	return { json: { minutes: 30 } };
}

/** POST /api/account/reset wie backend/account/reset.go: gleicher Fehler für unbekannte E-Mail und falschen Code. */
function resetRoute(db, req) {
	const b = JSON.parse(req.postData() || '{}');
	db.resetCalls = (db.resetCalls || 0) + 1;
	const bad = (field, code, message) => ({ status: 400, json: { status: 400, message, data: { [field]: { code, message } } } });
	if (String(b.password || '').length < 10) return bad('password', 'reset_password', 'Mindestens 10 Zeichen.');
	const code = String(b.code || '').toUpperCase().replace(/[\s-]/g, '');
	const okMail = !db.deleted && String(b.email || '').trim().toLowerCase() === db.user.email.toLowerCase();
	const r = okMail ? (db.resetCodes || []).find((x) => x.code === code) : null;
	if (!r || r.used || r.revoked) return bad('code', 'reset_code', 'Code oder E-Mail stimmt nicht.');
	if (new Date(r.expires) <= new Date()) return bad('code', 'reset_expired', 'Der Code ist abgelaufen – fordere einen neuen an.');
	r.used = true;
	db.password = b.password;
	db.tokenVersion = (db.tokenVersion || 0) + 1;
	return { json: { token: tokenFor(db.user.id, db.tokenVersion), record: db.user } };
}
const pbNow = () => new Date().toISOString().replace('T', ' ');
// Geheime Kontofelder (vault.js SECRET_FIELDS): bei e2e_on nur als enc_<feld>
const VAULT_FIELDS = ['coach', 'profile', 'body_log', 'ex_notes', 'tips', 'body_more', 'break_notes'];
// Nie als Klartext, auch bei Bestandskonten ohne Verschlüsselung (backend/vault encryptedOnly)
const ENCRYPTED_ONLY = ['break_notes'];
// created vor dem Stichtag LEGACY_BEFORE (coach.js): Bestandskonto mit Meiden-Rückfall und Schulter-Vorschlag.
// `onboarding.privacy` = Fassung, zu der die App schon gefragt hat (Freunde F6): Das Bestandskonto sieht „Deine Daten“
// sonst beim ersten Start; Tests dafür nehmen presetAskPrivacy().
const user = { id: 'u1', email: 'test@example.at', collectionId: '_pb_users_auth_', collectionName: 'users', created: '2025-11-27 09:00:00.000Z', onboarding: { v: 1, privacy: 10 } }; // privacy = eine frühere Fassung, zu der schon gefragt wurde (nicht ABOUT.policy)

// `db` aus einem früheren Aufruf übergeben, um ein zweites Gerät mit demselben Konto zu simulieren.
// templates.blocks ist in PocketBase ein Pflicht-JSON-Feld: [] oder null gilt als leer.
const blankBlocks = (c, body) => c === 'templates' && 'blocks' in body && (!Array.isArray(body.blocks) || !body.blocks.length);
const BLANK_BLOCKS = { message: 'Failed to create record.', data: { blocks: { code: 'validation_required', message: 'Cannot be blank.' } } };
// set_logs: Satztyp (Select, leer erlaubt), Versagen (Bool) und rpe (0–10) prüfen wie PocketBase; fehlende Felder sind erlaubt.
function badSetLog(c, body) {
	if (c !== 'set_logs') return null;
	const err = {};
	if ('type' in body && !['', 'warmup', 'drop'].includes(body.type)) err.type = { code: 'validation_invalid_value', message: 'Invalid value.' };
	if ('failure' in body && typeof body.failure !== 'boolean') err.failure = { code: 'validation_invalid_bool', message: 'Must be a bool.' };
	if ('rpe' in body && !(typeof body.rpe === 'number' && body.rpe >= 0 && body.rpe <= 10)) err.rpe = { code: 'validation_invalid_number', message: 'Must be between 0 and 10.' };
	return Object.keys(err).length ? { message: 'Failed to save record.', data: err } : null;
}

// sessions.plan_trace: JSON-Feld mit maxSize 10000 (1797005000_session_plan_trace.js); fehlt es, bleibt es leer.
function badSession(c, body) {
	if (c !== 'sessions' || !('plan_trace' in body)) return null;
	if (Buffer.byteLength(JSON.stringify(body.plan_trace ?? null)) <= 10000) return null;
	return { message: 'Failed to save record.', data: { plan_trace: { code: 'validation_json_size_limit', message: 'The maximum allowed JSON size is 10000 bytes.' } } };
}

const CLOSED = ['invites', 'inviters', 'consent_log'];
// Sperre ohne Einwilligung A wie backend/account/guard.go (Freunde F6): Konto ab dem Stichtag ohne erteilte A darf nichts
// anlegen oder ändern (Collections unten und jedes Kontofeld außer den Anmeldefeldern, seit 24. 12. 2026); Bestandskonten frei.
const CONSENT_GUARDED = ['sessions', 'set_logs', 'cardio_logs', 'templates', 'exercises', 'activities', 'body_photos'];
/** Push-Routen, die Einwilligung A verlangen (`consentDenied` in backend/push); Abbestellen und Absagen bleiben frei. */
const PUSH_GUARDED = ['subscribe', 'apns', 'schedule'];
const USER_PLAIN = ['password', 'oldPassword', 'passwordConfirm', 'emailVisibility', 'email'];
const CONSENT_403 = { status: 403, json: { status: 403, message: 'Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen.', data: { consent: { code: 'consent_required', message: 'Einwilligung fehlt' } } } };
/** Unveränderter Wert (leer = fehlend): sperrt auch der Server nicht (`accountDataChanged` in guard.go). */
const sameField = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
function consentBlocked(db) {
	if (photoLegacy(db)) return false;
	return !db.consent.filter((x) => x.kind === 'a').at(-1)?.given;
}
// GET /api/about wie backend/account ohne Umgebungswerte (Betreiberangaben fehlen → „Freund einladen“ gesperrt).
const ABOUT = { operator: { name: '', contact: '', place: '' }, operator_ok: false, server_location: '', policy: 22, backups: { cron: '17 2 * * *', keep: 7, last: '', verified: '', offsite: '', offsite_last: '', offsite_verified: '' }, host_backup_days: null, ip_header: true, version: 'test' };
const CONSENT_TEXTS = { a1: 'a', a2: 'a', b1: 'b' };
const CONSENT_SOURCES = ['onboarding', 'settings', 'policy'];

/** /api/account/consent wie backend/account/consent.go: jüngster Eintrag je Art, nur anhängen, A nicht widerrufbar. */
function consentRoute(db, req) {
	const state = () => {
		const last = (kind) => {
			const e = db.consent.filter((x) => x.kind === kind).at(-1);
			return e ? { given: e.given, text: e.text, policy: e.policy, source: e.source, at: e.at } : null;
		};
		return { policy: ABOUT.policy, a: last('a'), b: last('b') };
	};
	if (req.method() !== 'POST') return { json: state() };
	const b = JSON.parse(req.postData() || '{}');
	const bad = (field, code = `consent_${field}`) => ({ status: 400, json: { status: 400, message: 'Ungültig', data: { [field]: { code, message: 'Ungültig' } } } });
	if (!['a', 'b'].includes(b.kind)) return bad('kind');
	if (typeof b.given !== 'boolean' || (b.kind === 'a' && !b.given)) return bad('given');
	if (CONSENT_TEXTS[b.text] !== b.kind) return bad('text');
	// Nur die aktuelle Fassung (policyCode in consent.go); eine ältere = veraltet.
	if (!Number.isInteger(b.policy) || b.policy < 1 || b.policy > ABOUT.policy) return bad('policy');
	if (b.policy < ABOUT.policy) return bad('policy', 'consent_policy_outdated');
	if (!CONSENT_SOURCES.includes(b.source)) return bad('source');
	const prev = state()[b.kind];
	if (!prev || prev.given !== b.given || prev.text !== b.text || prev.policy !== b.policy) {
		db.consent.push({ kind: b.kind, given: b.given, text: b.text, policy: b.policy, source: b.source, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') });
	}
	return { json: state() };
}

// ——— Fortschrittsfotos (P4-6): body_photos multipart wie backend/photos, geschützte Dateien mit Datei-Token ———
const PHOTO_IDS = ['Exif\0', 'http://ns.adobe.com/xap/1.0/\0', 'http://ns.adobe.com/xmp/extension/\0', 'Photoshop 3.0\0'].map((x) => Buffer.from(x, 'latin1'));
/** Marker der Kopf-Segmente eines JPEG bis SOS (für Tests: hochgeladene Bytes ohne APP1/APP13). */
export function jpegMarkers(b) {
	const out = [];
	let i = 2;
	while (i + 4 <= b.length && b[i] === 0xff) {
		const m = b[i + 1];
		if (m === 0xff) { i++; continue; }
		out.push(m);
		if (m === 0xda || m === 0xd9) break;
		if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { i += 2; continue; }
		i += 2 + b.readUInt16BE(i + 2);
	}
	return out;
}
/** Unabhängige Prüfung (nicht der Code aus photos.js): irgendwo eine Exif-, XMP- oder IPTC-Kennung? */
export const photoHasMeta = (b) => PHOTO_IDS.some((id) => b.includes(id));
function parseMultipart(buf, type) {
	const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(type || '');
	const fields = {};
	const files = {};
	const types = {};
	if (!boundary || !buf) return { fields, files, types };
	const sep = Buffer.from(`--${boundary[1] || boundary[2]}`);
	let at = buf.indexOf(sep);
	while (at >= 0) {
		const next = buf.indexOf(sep, at + sep.length);
		if (next < 0) break;
		const part = buf.subarray(at + sep.length + 2, next - 2);
		const head = part.indexOf('\r\n\r\n');
		const headers = part.subarray(0, head).toString('latin1');
		const body = part.subarray(head + 4);
		const name = /name="([^"]+)"/.exec(headers)?.[1];
		if (name) {
			if (/filename="/.test(headers)) {
				files[name] = Buffer.from(body);
				types[name] = /content-type:\s*([^\r\n;]+)/i.exec(headers)?.[1] || '';
			} else fields[name] = body.toString('utf8');
		}
		at = next;
	}
	return { fields, files, types };
}
const LEGACY_BEFORE_MS = Date.parse('2026-12-04T00:00:00Z');
const PHOTO_FIELDS = ['id', 'collectionId', 'collectionName', 'user', 'client_id', 'date', 'pose', 'file', 'thumb', 'width', 'height', 'enc', 'created'];
const photoErr = (field, code, status = 400) => ({ status, json: { status, message: 'Failed to create record.', data: { [field]: { code, message: 'Ungültig' } } } });

// Umschlag wie vault.ValidPhotoEnc (unabhängig nachgebaut, nicht photoCrypt.js): Länge der Base64url-Werte in Byte.
const b64Bytes = (s) => (typeof s === 'string' && /^[A-Za-z0-9_-]*$/.test(s) ? Buffer.from(s, 'base64url').length : -1);
const okWrap = (w) => !!w && typeof w === 'object' && b64Bytes(w.iv) === 12 && b64Bytes(w.ct) === 48;
const isSealed = (e) => !!e && typeof e === 'object' && Object.keys(e).length > 0;
function validEnc(e, kid, prev = null) {
	if (!isSealed(e) || e.v !== 1 || e.kid !== kid || !/^[0-9a-f]{16}$/.test(e.kid) || !okWrap(e.wk)) return false;
	if (b64Bytes(e.iv_file) !== 12 || b64Bytes(e.iv_thumb) !== 12) return false;
	if (e.next != null && !(/^[0-9a-f]{16}$/.test(e.next.kid || '') && okWrap(e.next.wk))) return false;
	return !prev || (prev.iv_file === e.iv_file && prev.iv_thumb === e.iv_thumb);
}
const photoLegacy = (db) => !db.user.created || Date.parse(String(db.user.created).replace(' ', 'T')) < LEGACY_BEFORE_MS;
/** Ändern wie backend/photos checkUpdate: nur date, pose und bei verschlüsselten `enc` (Kennung des Kontos, IVs gleich). */
function photoPatch(db, rec, d) {
	if (Object.keys(d).some((k) => !['date', 'pose', 'enc'].includes(k))) return photoErr('file', 'photo_fixed');
	if ('enc' in d && JSON.stringify(d.enc) !== JSON.stringify(rec.enc)) {
		if (!isSealed(d.enc) || !isSealed(rec.enc) || !db.user.e2e_on || !db.user.crypt?.kid) return photoErr('enc', 'photo_state');
		if (!validEnc(d.enc, db.user.crypt.kid, rec.enc)) return photoErr('enc', 'photo_form');
	}
	db.photoPatches = [...(db.photoPatches || []), { id: rec.id, keys: Object.keys(d) }];
	Object.assign(rec, d);
	return null;
}
function dropPhoto(db, id) {
	const i = db.photos.findIndex((x) => x.id === id);
	if (i < 0) return false;
	const [gone] = db.photos.splice(i, 1);
	delete db.photoFiles[gone.file];
	delete db.photoFiles[gone.thumb];
	db.photoDeletes = [...(db.photoDeletes || []), gone.client_id];
	return true;
}

/**
 * body_photos: Anlegen (multipart), Liste (Filter client_id, Sortierung -date,-created, fields), Ändern (JSON), Löschen.
 * Wie der Hook (P4-7): Konten, die verschlüsseln müssen (neu oder e2e_on), nur mit `enc` und ohne JPEG-Kennung;
 * Bestandskonten ohne e2e_on nur JPEG ohne `enc`. `db.photoParts` merkt Typ der Dateien und `enc` je Anlegen.
 */
/** Batch-Anfrage an body_photos vorab prüfen (eine Transaktion: ein Fehler, nichts geändert). */
function badPhoto(db, col, r) {
	if (col !== 'body_photos') return null;
	const id = /records\/([^/?]+)/.exec(r.url)?.[1];
	const rec = db.photos.find((x) => x.id === id);
	if (!rec) return { status: 404, message: 'Not found' };
	const d = r.body || {};
	if (Object.keys(d).some((k) => !['date', 'pose', 'enc'].includes(k))) return { status: 400, message: 'photo_fixed' };
	if ('enc' in d && JSON.stringify(d.enc) !== JSON.stringify(rec.enc) && !(isSealed(d.enc) && isSealed(rec.enc) && db.user.e2e_on && validEnc(d.enc, db.user.crypt?.kid, rec.enc))) return { status: 400, message: 'photo_form' };
	return null;
}

function photoRoute(db, req, url, rid) {
	const m = req.method();
	if (m === 'POST') {
		const { fields: f, files, types } = parseMultipart(req.postDataBuffer(), req.headers()['content-type']);
		db.photoPosts = (db.photoPosts || 0) + 1;
		const enc = f.enc ? JSON.parse(f.enc) : null;
		db.photoParts = [...(db.photoParts || []), { client_id: f.client_id, file: types.file, thumb: types.thumb, enc }];
		if (db.photoLimit && db.photos.length >= db.photoLimit) return photoErr('file', 'photo_limit');
		const must = !photoLegacy(db) || db.user.e2e_on;
		if (f.user !== db.user.id) return photoErr('user', 'validation_invalid');
		if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '') || !['vorne', 'seite', 'hinten'].includes(f.pose)) return photoErr('date', 'photo_meta');
		if (must) {
			if (!db.user.e2e_on || !db.user.crypt?.kid) return photoErr('enc', 'photo_state');
			if (!isSealed(enc)) return photoErr('enc', 'photo_plain');
			if (!validEnc(enc, db.user.crypt.kid)) return photoErr('enc', 'photo_form');
			for (const k of ['file', 'thumb']) {
				const b = files[k];
				if (!b || !b.length) return photoErr(k, 'validation_required');
				if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return photoErr(k, 'photo_plain');
			}
		} else {
			if (isSealed(enc)) return photoErr('enc', 'photo_state');
			for (const k of ['file', 'thumb']) {
				const b = files[k];
				if (!b || b[0] !== 0xff || b[1] !== 0xd8) return photoErr(k, 'photo_format');
				if (b.length > (k === 'file' ? 3146752 : 262144)) return photoErr(k, 'photo_size');
				if (photoHasMeta(b)) return photoErr(k, 'photo_meta');
			}
		}
		if (f.client_id && db.photos.some((x) => x.client_id === f.client_id)) return photoErr('client_id', 'validation_not_unique');
		const id = `photo${String(db.photos.length + (db.photoSeq = (db.photoSeq || 0) + 1)).padStart(10, '0')}`;
		const ext = must ? 'bin' : 'jpg';
		const rec = { id, collectionId: 'pbc_body_photos', collectionName: 'body_photos', user: f.user, client_id: f.client_id, date: f.date, pose: f.pose, width: Number(f.width), height: Number(f.height), file: `foto_${id}.${ext}`, thumb: `vorschau_${id}.${ext}`, enc: must ? enc : null, created: pbNow() };
		db.photos.push(rec);
		db.photoFiles[rec.file] = files.file;
		db.photoFiles[rec.thumb] = files.thumb;
		// Abgerissene Antwort nachstellen: angelegt, aber der Client sieht nur einen Netzfehler
		if (db.cutPhotoUploads > 0) { db.cutPhotoUploads--; return 'abort'; }
		return { json: rec };
	}
	if (rid) {
		const i = db.photos.findIndex((x) => x.id === rid);
		if (i < 0) return { status: 404, json: { message: 'Not found' } };
		if (m === 'DELETE') {
			dropPhoto(db, rid);
			return { status: 204 };
		}
		if (m === 'PATCH') {
			const bad = photoPatch(db, db.photos[i], JSON.parse(req.postData() || '{}'));
			if (bad) return bad;
		}
		return { json: db.photos[i] };
	}
	const q = new URL(url).searchParams;
	const f = /client_id="([^"]*)"/.exec(q.get('filter') || '')?.[1];
	const items = db.photos.filter((x) => f === undefined || x.client_id === f).sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : String(b.created).localeCompare(String(a.created))));
	const per = Number(q.get('perPage')) || 30;
	const page = Number(q.get('page')) || 1;
	const fields = q.get('fields')?.split(',');
	const pick = (x) => (fields ? Object.fromEntries(fields.filter((k) => k in x).map((k) => [k, x[k]])) : Object.fromEntries(PHOTO_FIELDS.map((k) => [k, x[k]])));
	const slice = items.slice((page - 1) * per, page * per);
	return { json: { page, perPage: per, totalItems: items.length, totalPages: Math.ceil(items.length / per), items: slice.map(pick) } };
}

// Laufende Einheit geräteübergreifend (backend/live): ein Stand je Konto mit Versionszähler wie die Go-Route.
// `db.live` = { sid, rev, state, ended, device, wid, updated }; `db.liveCalls` zählt PUT/end (Tests).
function liveRoute(db, req, url) {
	const cur = () => ({ sid: '', rev: 0, state: null, ended: [], device: '', wid: '', updated: '', ...(db.live || {}) });
	const m = req.method();
	if (m === 'GET') return { json: cur() };
	if (consentBlocked(db)) return CONSENT_403;
	const b = JSON.parse(req.postData() || '{}');
	const c = cur();
	const sidOk = /^[0-9A-Za-z-]{1,40}$/.test(b.sid || '');
	if (!sidOk) return { status: 400, json: { status: 400, message: 'Der Stand der Einheit ist ungültig.', data: {} } };
	db.liveCalls = [...(db.liveCalls || []), { m, url: new URL(url).pathname, sid: b.sid, base: b.base }];
	if (/\/api\/live\/end/.test(url)) {
		if (c.ended.includes(b.sid)) return { json: { rev: c.rev } };
		const ended = [...c.ended, b.sid].slice(-20);
		// L-E21: Gerät, gespeichert/verworfen und Zeitpunkt des Endes (ältere Clients ohne Gerät: kein lastEnd)
		const lastEnd = b.device ? { sid: b.sid, device: b.device, saved: !!b.saved, at: b.at && Date.parse(b.at) <= Date.now() ? new Date(b.at).toISOString().replace(/\.\d{3}Z$/, 'Z') : new Date().toISOString().replace(/\.\d{3}Z$/, 'Z') } : c.lastEnd;
		db.live = { ...c, ended, state: c.sid === b.sid ? null : c.state, rev: c.rev + 1, updated: pbNow(), ...(lastEnd ? { lastEnd } : {}) };
		return { json: { rev: db.live.rev } };
	}
	if (c.ended.includes(b.sid)) return { status: 409, json: { code: 'live_ended', message: 'Die Einheit wurde auf einem anderen Gerät beendet.', current: c } };
	if (c.rev !== b.base) return { status: 409, json: { code: 'live_conflict', message: 'Die Einheit wurde auf einem anderen Gerät geändert.', current: c } };
	const ended = c.sid && c.sid !== b.sid && c.state ? [...c.ended, c.sid].slice(-20) : c.ended;
	db.live = { sid: b.sid, rev: c.rev + 1, state: b.state, ended, device: b.device || '', wid: b.wid, updated: pbNow() };
	return { json: { rev: db.live.rev } };
}

export async function mockApi(page, { offline = () => false, failWrites = () => false, preset = {}, db: shared = null } = {}) {
	const seed = loadSeed();
	const db = shared || { sessions: [], set_logs: [], cardio_logs: [], templates: [], exercises: [], user: { ...user, phase_log: [] }, patches: [], push: [], batches: [], hr_imports: [], activities: [], photos: [], photoFiles: {}, fileTokens: [], hrKey: null, consent: [], passkeys: [], about: ABOUT, ...structuredClone(preset) };
	// Bestandskonten eigener Presets: „Deine Daten“ schon gefragt (F6), außer der Test will den Bildschirm (presetAskPrivacy)
	if (!shared && !db.askPrivacy && isLegacyUser(db.user) && !db.user.onboarding?.privacy) db.user.onboarding = { ...(db.user.onboarding || {}), v: 1, privacy: ABOUT.policy };
	const list = (items) => ({ page: 1, perPage: 500, totalItems: items.length, totalPages: 1, items });
	tabAwareFill(page);
	await page.route(/\/api\//, async (route) => {
		if (offline()) return route.abort('internetdisconnected');
		const req = route.request();
		const url = req.url();
		// Anmelden prüft das Passwort (Vorgabe 'x'); ein gelöschtes Konto meldet sich nicht mehr an.
		if (/auth-with-password/.test(url)) {
			const b = JSON.parse(req.postData() || '{}');
			if (db.deleted || b.password !== (db.password ?? 'x')) return route.fulfill({ status: 400, json: { status: 400, message: 'Failed to authenticate.', data: {} } });
			return route.fulfill({ json: { token: tokenFor(db.user.id, db.tokenVersion || 0), record: db.user } });
		}
		if (/auth-refresh/.test(url)) {
			if (!authOk(db, req)) return route.fulfill(UNAUTH);
			return route.fulfill({ json: { token: tokenFor(db.user.id, db.tokenVersion || 0), record: db.user } });
		}
		if (/\/api\/passkey\//.test(url)) return route.fulfill(passkeyRoute(db, req, url));
		if (/\/api\/live(\/end)?(\?|$)/.test(url)) {
			if (!authOk(db, req)) return route.fulfill(UNAUTH);
			return route.fulfill(liveRoute(db, req, url));
		}
		if (/\/api\/account\/(exists|delete|export)/.test(url)) return route.fulfill(accountRoute(db, req, url));
		if (/\/api\/account\/email/.test(url)) return route.fulfill(emailRoute(db, req, url));
		if (/\/api\/account\/reset\/mail/.test(url)) return route.fulfill(resetMailRoute(db, req));
		if (/\/api\/account\/reset/.test(url)) return route.fulfill(resetRoute(db, req));
		if (/\/api\/invite\/(check|redeem)/.test(url)) return route.fulfill(registerRoute(db, req, url));
		if (/\/api\/invite(\/|$|\?)/.test(url)) return route.fulfill(inviteRoute(db, req, url));
		// Melden (backend/report): Meldung annehmen wie die Route (Art, Text, context mit festen Schlüsseln, Limit).
		// `db.reports` = angenommene Meldungen { kind, text, context, image (Bytes) }, `db.reportFail` = Status erzwingen.
		if (/\/api\/report(\?|$)/.test(url)) {
			if (!authOk(db, req)) return route.fulfill(UNAUTH);
			if (consentBlocked(db)) return route.fulfill(CONSENT_403);
			if (db.reportFail) return route.fulfill({ status: db.reportFail, json: { status: db.reportFail, message: 'Something went wrong.', data: {} } });
			const raw = req.postDataBuffer()?.toString('latin1') || '';
			const part = (name) => { const m = new RegExp(`name="${name}"(?:; filename="[^"]*")?\\r\\n(?:Content-Type: [^\\r]*\\r\\n)?\\r\\n([\\s\\S]*?)\\r\\n--`).exec(raw); return m ? m[1] : null; };
			const utf8 = (v) => (v == null ? '' : Buffer.from(v, 'latin1').toString('utf8'));
			const kind = utf8(part('kind'));
			const text = utf8(part('text')).trim();
			const ctxRaw = utf8(part('context'));
			const bad = (field, code, message) => route.fulfill({ status: 400, json: { status: 400, message, data: { [field]: { code, message } } } });
			if (!['bug', 'idea'].includes(kind)) return bad('kind', 'report_kind', 'Bitte „Fehler“ oder „Idee“ wählen.');
			if (!text || [...text].length > 2000) return bad('text', 'report_text', 'Bitte kurz beschreiben, worum es geht (höchstens 2000 Zeichen).');
			let context = null;
			if (ctxRaw) {
				try { context = JSON.parse(ctxRaw); } catch { context = undefined; }
				if (!context || typeof context !== 'object' || Array.isArray(context) || ctxRaw.length > 20000 || Object.keys(context).some((k) => !['tech', 'errors', 'state'].includes(k))) return bad('context', 'report_context', 'Die technischen Angaben sind ungültig.');
			}
			const img = part('image');
			const image = img == null ? null : Buffer.from(img, 'latin1');
			if (image && !(image[0] === 0xff && image[1] === 0xd8)) return bad('image', 'report_image', 'Nur ein JPEG-Bild bis 1,5 MB.');
			db.reports = [...(db.reports || []), { kind, text, context, image }];
			if (db.reports.length > 10) { db.reports.pop(); return route.fulfill({ status: 429, json: { status: 429, message: 'Höchstens 10 Meldungen je Stunde – in einer Stunde noch einmal versuchen.', data: {} } }); }
			return route.fulfill({ json: { id: `rep${db.reports.length}`, created: pbNow() } });
		}
		// Freunde-Paket (backend/account): öffentliche Angaben und Einwilligungsprotokoll
		if (/\/api\/about/.test(url)) return route.fulfill({ json: db.about });
		if (/\/api\/account\/consent/.test(url)) return route.fulfill(consentRoute(db, req));
		const p = /\/api\/push\/([a-z]+)/.exec(url)?.[1];
		if (p) {
			if (p === 'key') return route.fulfill({ json: { publicKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U' } });
			if (!authOk(db, req)) return route.fulfill(UNAUTH); // alle Routen außer `key` nur angemeldet (backend/push/routes.go)
			if (PUSH_GUARDED.includes(p) && consentBlocked(db)) { db.consentBlocks = (db.consentBlocks || 0) + 1; return route.fulfill(CONSENT_403); }
			db.push.push({ path: p, body: JSON.parse(req.postData() || '{}') });
			if (p === 'test') {
				db.pushTests = [...(db.pushTests || []), req.postDataJSON()];
				return db.pushTestError ? route.fulfill({ status: 400, json: { status: 400, message: db.pushTestError, data: {} } }) : route.fulfill({ json: db.pushTestReply || { sent: 1, device: true } });
			}
			return route.fulfill({ json: { ok: true } });
		}
		// Import-Schlüssel für den Puls-Kurzbefehl wie backend/hrimport: GET ohne Geheimnis, POST liefert ihn einmal
		if (/\/api\/hr\/key/.test(url)) {
			if (failWrites() && req.method() !== 'GET') return route.fulfill({ status: 503, json: { message: 'Wartung' } });
			if (req.method() === 'POST') {
				db.hrKey = { created: pbNow(), last_used: '' };
				return route.fulfill({ json: { key: `tlhr_0123456789abcdef_${'x'.repeat(43)}` } });
			}
			if (req.method() === 'DELETE') { db.hrKey = null; return route.fulfill({ json: { ok: true } }); }
			return route.fulfill({ json: db.hrKey ? { exists: true, ...db.hrKey } : { exists: false } });
		}
		if (/\/api\/batch/.test(url)) {
			if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
			// Multipart mit @jsonPayload, wie es das SDK sendet
			const raw = req.postData() || '';
			const json = /name="@jsonPayload"\r\n\r\n([\s\S]*?)\r\n--/.exec(raw)?.[1] || '{}';
			if (consentBlocked(db) && JSON.parse(json).requests.some((r) => r.method !== 'DELETE' && CONSENT_GUARDED.includes(/collections\/([a-z_]+)\/records/.exec(r.url)?.[1]))) {
				db.consentBlocks = (db.consentBlocks || 0) + 1;
				return route.fulfill({ status: 400, json: { message: 'Batch transaction failed.', data: { requests: { 0: { code: 'batch_request_failed', message: 'Forbidden', response: CONSENT_403.json } } } } });
			}
			if (!authOk(db, req)) return route.fulfill(UNAUTH);
			for (const r of JSON.parse(json).requests) {
				const unknown = r.method === 'DELETE' ? null : unknownFields(db, /collections\/([a-z_]+)\/records/.exec(r.url)?.[1], r.body || {});
				if (unknown) return route.fulfill(unknown);
			}
			db.batches.push(JSON.parse(json).requests);
			for (const r of JSON.parse(json).requests) {
				const col = /collections\/([a-z_]+)\/records/.exec(r.url)?.[1];
				const bad = r.method !== 'DELETE' && (badSetLog(col, r.body || {}) || badSession(col, r.body || {}) || badPhoto(db, col, r));
				if (bad) return route.fulfill({ status: 400, json: { message: 'Batch transaction failed.', data: { requests: { 0: { code: 'batch_request_failed', message: bad.message, response: bad } } } } });
			}
			// Ein Batch ist eine Transaktion: eine unbekannte ID bzw. eine vergebene `client_id` lässt alles scheitern (TEST-04)
			const batchFail = (i, status, message, data = {}) => route.fulfill({ status: 400, json: { message: 'Batch transaction failed.', data: { requests: { [i]: { code: 'batch_request_failed', message, response: { status, message, data } } } } } });
			const seenCids = new Set(db.sessions.map((x) => x.client_id).filter(Boolean));
			for (const [i, r] of JSON.parse(json).requests.entries()) {
				const [, col, id] = /collections\/([a-z_]+)\/records\/?([^/?]*)/.exec(r.url) || [];
				if (!col || col === 'body_photos') continue;
				if (r.method !== 'POST' && !(db[col] || []).some((x) => x.id === id)) return batchFail(i, 404, "The requested resource wasn't found.");
				if (r.method === 'POST' && col === 'sessions' && r.body?.client_id) {
					if (seenCids.has(r.body.client_id)) return batchFail(i, 400, 'Failed to create record.', { client_id: { code: 'validation_not_unique', message: 'Value must be unique.' } });
					seenCids.add(r.body.client_id);
				}
			}
			const out = [];
			for (const r of JSON.parse(json).requests) {
				const [, col, id] = /collections\/([a-z_]+)\/records(?:\/([^/?]+))?/.exec(r.url);
				if (col === 'body_photos') {
					// Fotos (P4-7): Schlüsselwechsel bzw. Zurücksetzen in Batches; Regeln wie der Hook (badPhoto vorab)
					if (r.method === 'DELETE') dropPhoto(db, id);
					else photoPatch(db, db.photos.find((x) => x.id === id), r.body || {});
					out.push({ status: r.method === 'DELETE' ? 204 : 200, body: {} });
					continue;
				}
				if (r.method === 'DELETE') db[col] = db[col].filter((x) => x.id !== id);
				else if (r.method === 'PATCH') Object.assign(db[col].find((x) => x.id === id), r.body);
				else db[col].push({ ...r.body, id: `${col}_new_${db[col].length}` });
				out.push({ status: r.method === 'DELETE' ? 204 : 200, body: {} });
			}
			return route.fulfill({ json: out });
		}
		// Datei-Token und geschützte Dateien (Fortschrittsfotos): nur mit gültigem Token, sonst 404 wie PocketBase
		if (/\/api\/files\/token/.test(url)) {
			const token = `ft_${db.fileTokens.length + 1}`;
			db.fileTokens.push(token);
			return route.fulfill({ json: { token } });
		}
		const fm = /\/api\/files\/[^/]+\/([^/]+)\/([^/?]+)/.exec(url);
		if (fm) {
			const token = new URL(url).searchParams.get('token');
			const bytes = db.photoFiles[decodeURIComponent(fm[2])];
			db.fileReads = [...(db.fileReads || []), decodeURIComponent(fm[2])];
			if (db.slowFiles) await new Promise((r) => setTimeout(r, db.slowFiles)); // Fortschritt beim Umladen sichtbar machen
			if (!bytes || !db.fileTokens.includes(token) || (db.expiredTokens || []).includes(token)) return route.fulfill({ status: 404, json: { message: 'Not found' } });
			return route.fulfill({ status: 200, contentType: /\.bin$/.test(fm[2]) ? 'application/octet-stream' : 'image/jpeg', body: bytes });
		}
		if (/\/collections\/body_photos\/records/.test(url)) {
			if (failWrites() && req.method() !== 'GET') return route.fulfill({ status: 503, json: { message: 'Wartung' } });
			if (consentBlocked(db) && (req.method() === 'POST' || req.method() === 'PATCH')) { db.consentBlocks = (db.consentBlocks || 0) + 1; return route.fulfill(CONSENT_403); }
			const out = photoRoute(db, req, url, /\/records\/([^/?]+)/.exec(url)?.[1]);
			return out === 'abort' ? route.abort('connectionreset') : route.fulfill(out);
		}
		const [, c, rid] = /\/collections\/([a-z_]+)\/records(?:\/([^/?]+))?/.exec(url) || [];
		if (!c) return route.fulfill({ status: 404, json: {} });
		// Ohne API-Regeln: nur Superuser bzw. Go-Routen (Migrationen invites, inviters, consent_log)
		if (CLOSED.includes(c)) return route.fulfill({ status: 403, json: { status: 403, message: 'Only superusers can perform this action.', data: {} } });
		if (consentBlocked(db) && (req.method() === 'POST' || req.method() === 'PATCH')) {
			const body = req.method() === 'PATCH' && c === 'users' ? JSON.parse(req.postData() || '{}') : {};
			if (CONSENT_GUARDED.includes(c) || (c === 'users' && Object.keys(body).some((k) => !USER_PLAIN.includes(k) && !sameField(db.user[k], body[k])))) {
				db.consentBlocks = (db.consentBlocks || 0) + 1;
				return route.fulfill(CONSENT_403);
			}
		}
		if (req.method() !== 'GET') {
			// Schreiben nur angemeldet (API-Regeln `@request.auth.id != ""`): Anlegen 400, Ändern und Löschen 404 wie PocketBase
			if (!authOk(db, req)) return route.fulfill(req.method() === 'POST' ? { status: 400, json: { status: 400, message: 'Failed to create record.', data: {} } } : { status: 404, json: { status: 404, message: "The requested resource wasn't found.", data: {} } });
			const unknown = req.method() === 'DELETE' ? null : unknownFields(db, c, JSON.parse(req.postData() || '{}'));
			if (unknown) return route.fulfill(unknown);
		}
		if (rid && c !== 'users' && db[c]) {
			const i = db[c].findIndex((x) => x.id === rid);
			if (i < 0) return route.fulfill({ status: 404, json: { message: 'Not found' } });
			if (req.method() === 'DELETE' && c === 'templates' && db[c][i].format === 2) return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
			if (req.method() === 'DELETE') {
				if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
				const [gone] = db[c].splice(i, 1);
				if (c === 'sessions') for (const k of ['set_logs', 'cardio_logs']) db[k] = db[k].filter((x) => x.session !== gone.id);
				return route.fulfill({ status: 204 });
			}
			// API-Regeln für Routinen nachgebaut: Format 2 nur mit `format: 2` ändern, nie löschen
			if (c === 'templates' && db[c][i].format === 2) {
				if (req.method() === 'PATCH' && JSON.parse(req.postData()).format !== 2) return route.fulfill({ status: 400, json: { message: 'Failed to update record.', data: {} } });
			}
			// `user` nicht umschreibbar (USER_FIXED; sessions seit 1797782400_sessions_user_fixed.js): Regel greift wie in PocketBase als 404
			if (req.method() === 'PATCH' && 'user' in JSON.parse(req.postData()) && JSON.parse(req.postData()).user !== db[c][i].user) return route.fulfill({ status: 404, json: { message: 'The requested resource wasn\'t found.' } });
			if (req.method() === 'PATCH' && blankBlocks(c, JSON.parse(req.postData()))) return route.fulfill({ status: 400, json: BLANK_BLOCKS });
			if (req.method() === 'PATCH' && badSetLog(c, JSON.parse(req.postData()))) return route.fulfill({ status: 400, json: badSetLog(c, JSON.parse(req.postData())) });
			if (req.method() === 'PATCH' && badSession(c, JSON.parse(req.postData()))) return route.fulfill({ status: 400, json: badSession(c, JSON.parse(req.postData())) });
			if (req.method() === 'PATCH') {
				if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
				Object.assign(db[c][i], JSON.parse(req.postData()), c === 'templates' ? { updated: pbNow() } : {});
			}
			return route.fulfill({ json: db[c][i] });
		}
		if (c === 'users') {
			if (req.method() === 'PATCH') {
				if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
				const d = JSON.parse(req.postData());
				// Passwort ändern wie PocketBase: altes Passwort prüfen, neues ab 10 Zeichen, danach gelten alte Token nicht mehr.
				if ('password' in d || 'oldPassword' in d) {
					if (!authOk(db, req)) return route.fulfill(UNAUTH);
					if (d.oldPassword !== (db.password ?? 'x')) return route.fulfill({ status: 400, json: { status: 400, message: 'Failed to update record.', data: { oldPassword: { code: 'validation_invalid_old_password', message: 'Missing or invalid old password.' } } } });
					if (typeof d.password !== 'string' || d.password.length < 10 || d.password !== d.passwordConfirm) return route.fulfill({ status: 400, json: { status: 400, message: 'Failed to update record.', data: { password: { code: 'validation_length_out_of_range', message: 'Must be at least 10 character(s).' } } } });
					db.password = d.password;
					db.tokenVersion = (db.tokenVersion || 0) + 1;
					db.passwordChanges = (db.passwordChanges || 0) + 1;
					return route.fulfill({ json: db.user });
				}
				// Vault-Hook (backend/vault): mit e2e_on und (seit F-E4, guardNewAccounts) bei neuen Konten kein Klartext in
				// den geheimen Feldern; Einschalten nur mit Schlüsseldaten, Ausschalten nur als Zurücksetzen (crypt und enc_* leer).
				const vaultErr = (field, code) => route.fulfill({ status: 400, json: { status: 400, message: 'Failed to update record.', data: { [field]: { code, message: 'Nur verschlüsselt.' } } } });
				const filled = (f) => d[f] != null && d[f] !== '' && !(typeof d[f] === 'object' && !Object.keys(d[f]).length);
				const plainSecret = ((db.user.e2e_on || d.e2e_on === true || !photoLegacy(db)) && VAULT_FIELDS.find(filled)) || ENCRYPTED_ONLY.find(filled);
				if (plainSecret) {
					db.vaultRejects = (db.vaultRejects || 0) + 1;
					return vaultErr(plainSecret, 'vault_plain');
				}
				if (d.e2e_on === true && !db.user.e2e_on && !d.crypt?.kid) return vaultErr('crypt', 'vault_state');
				if (d.e2e_on === false && db.user.e2e_on && (d.crypt || VAULT_FIELDS.some((f) => d[`enc_${f}`]))) return vaultErr('e2e_on', 'vault_off');
				const kid = d.crypt?.kid || db.user.crypt?.kid;
				const badBlob = VAULT_FIELDS.find((f) => d[`enc_${f}`] && (d[`enc_${f}`].kid !== kid || !(db.user.e2e_on || d.e2e_on)));
				if (badBlob) return vaultErr(`enc_${badBlob}`, 'vault_form');
				// Endzustand wie der Hook: ein neuer Schlüssel (andere kid) nur zusammen mit allen enc_* (F-E5, Schlüssel neu)
				const after = { ...db.user, ...d };
				const stale = after.e2e_on && after.crypt?.kid && VAULT_FIELDS.find((f) => after[`enc_${f}`] && after[`enc_${f}`].kid !== after.crypt.kid);
				if (stale) return vaultErr(`enc_${stale}`, 'vault_form');
				db.patches.push(d);
				Object.assign(db.user, d);
			}
			return route.fulfill({ json: db.user });
		}
		if (req.method() === 'POST') {
			if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
			const body = JSON.parse(req.postData());
			if (blankBlocks(c, body)) return route.fulfill({ status: 400, json: BLANK_BLOCKS });
			if (badSetLog(c, body)) return route.fulfill({ status: 400, json: badSetLog(c, body) });
			if (badSession(c, body)) return route.fulfill({ status: 400, json: badSession(c, body) });
			// activities und sessions: client_id je Konto eindeutig (Index in 1797177600_activities.js bzw. idx_sessions_client)
			if ((c === 'activities' || c === 'sessions') && body.client_id && db[c].some((x) => x.client_id === body.client_id)) {
				return route.fulfill({ status: 400, json: { message: 'Failed to create record.', data: { client_id: { code: 'validation_not_unique', message: 'Value must be unique.' } } } });
			}
			if ((c === 'templates' || c === 'exercises') && body.key && [...seed[c], ...db[c]].some((x) => x.key === body.key)) {
				return route.fulfill({ status: 400, json: { message: 'Failed to create record.', data: { key: { code: 'validation_not_unique', message: 'Value must be unique.' } } } });
			}
			const d = { ...body, id: c in seed ? `${c}_own_${db[c].length}` : `${c}_${db[c].length}`, created: new Date().toISOString(), ...(c === 'templates' ? { updated: pbNow() } : {}) };
			db[c].push(d);
			return route.fulfill({ json: d });
		}
		if (c === 'templates') return route.fulfill({ json: list([...seed.templates, ...db.templates]) }); // eigene Kopien dazu
		if (c === 'exercises') return route.fulfill({ json: list([...seed.exercises, ...(db.exercises || [])]) }); // eigene Übungen dazu
		if (c in seed) return route.fulfill({ json: list(seed[c]) });
		if (c === 'activities') {
			// Filter nur nach client_id (Wiederfinden nach abgerissener Antwort), sortiert nach Start absteigend
			const f = /client_id="([^"]*)"/.exec(new URL(url).searchParams.get('filter') || '')?.[1];
			const items = db.activities.filter((x) => f === undefined || x.client_id === f).sort((a, b) => String(b.started).localeCompare(String(a.started)));
			const per = Number(new URL(url).searchParams.get('perPage')) || 500;
			// `fields` wie PocketBase: nur die genannten Felder (die Auswertung lädt die Notiz nie)
			const fields = new URL(url).searchParams.get('fields')?.split(',');
			const pick = (x) => (fields ? Object.fromEntries(fields.filter((k) => k in x).map((k) => [k, x[k]])) : x);
			db.activityReads = [...(db.activityReads || []), new URL(url).searchParams.get('fields') || ''];
			return route.fulfill({ json: { ...list(items.slice(0, per).map(pick)), perPage: per, totalItems: items.length } });
		}
		// set_logs mit expand wie die echte API (loadLastValues liest Übung und Einheit daraus)
		const exKey = (id) => [...seed.exercises, ...(db.exercises || [])].find((e) => e.id === id)?.key;
		const withExpand = (x) => (c !== 'set_logs' || x.expand ? x : { ...x, expand: { exercise: { key: exKey(x.exercise) }, session: db.sessions.find((y) => y.id === x.session) } });
		// cardio_logs mit `fields` wie PocketBase: nur die genannten Felder (fehlt ein Feld, das die Regel „zügig“ braucht, fällt es auf)
		const fields = c === 'cardio_logs' ? new URL(url).searchParams.get('fields')?.split(',') : null;
		const pick = (x) => (fields ? Object.fromEntries(fields.filter((k) => k in x).map((k) => [k, x[k]])) : x);
		// Filter, Sortierung und Seiten wie der Server (Code-Review 23. 12. 2026, TEST-03): Vorher kamen immer alle
		// Datensätze zurück, `getFirstListItem('client_id="…"')` lieferte so die zuletzt angelegte Einheit, auch wenn
		// keine passte. Ein nicht lesbarer Filter gibt 400. Ohne `sort` bleibt die Reihenfolge „neueste zuerst“.
		const q = new URL(url).searchParams;
		const rel = (field, id) => (field === 'session' ? db.sessions.find((y) => y.id === id) : field === 'exercise' ? [...seed.exercises, ...(db.exercises || [])].find((y) => y.id === id) : null);
		let rows;
		try {
			rows = [...(db[c] || [])].reverse().filter(compileFilter(q.get('filter'), { rel, fields: SCHEMA[c] || null }));
			rows = sortRows(rows, q.get('sort'), { rel, fields: SCHEMA[c] || null });
		} catch (e) {
			if (!(e instanceof FilterError)) throw e;
			db.badFilters = [...(db.badFilters || []), `${c}: ${q.get('filter') || ''} / ${q.get('sort') || ''}`];
			// Schluckt der Client die 400, bliebe der Test sonst grün: hier scheitert er sichtbar (`db.allowBadFilters` für Tests, die das prüfen)
			if (!db.allowBadFilters) expect.soft(`${c}: ${q.get('filter') || ''} / ${q.get('sort') || ''}`, `Test-Mock: Filter oder Sortierung, die der Server ablehnt (${e.message})`).toBe('');
			return route.fulfill({ status: 400, json: { message: 'Something went wrong while processing your request. Invalid filter.', data: {} } });
		}
		const perPage = Math.max(1, Number(q.get('perPage')) || 30);
		const pageNo = Math.max(1, Number(q.get('page')) || 1);
		const items = rows.slice((pageNo - 1) * perPage, pageNo * perPage).map(withExpand).map(pick);
		return route.fulfill({ json: { page: pageNo, perPage, totalItems: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / perPage)), items } });
	});
	return db;
}

/**
 * Konto wie nach der Daten-Migration auf Routinen: eigene Kraft- und Ausdauer-Routine im Format 2
 * (Sätze und Zone 2 der Phase `phase`), goal_log und Wochenplan mit Routinen. Als `preset` für mockApi.
 */
export function presetRoutines({ phase = 'a', notify } = {}) {
	const out = loadSeed();
	out.users = [{ ...user, phase_log: phase === 'a' ? [] : [{ phase, from: '2000-01-03' }], ...(notify ? { notify } : {}) }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	const ids = {};
	const templates = out.templates.filter((t) => t.user === user.id).map((t) => {
		ids[t.id] = `own_${t.key.split('.')[0]}`;
		return { ...t, id: ids[t.id], updated: '2026-01-01 00:00:00.000Z' };
	});
	const u = out.users[0];
	const plan = (u.notify?.plan || []).map((e) => (e && ids[e.routine] ? { ...e, routine: ids[e.routine] } : e));
	return { templates, user: { ...u, notify: { ...u.notify, plan } } };
}

/**
 * Variante „neues Konto“ (Konzept Einfach & Onboarding, Testgrundlage): `created` nach dem Stichtag LEGACY_BEFORE,
 * keine eigenen Routinen, keine Einheiten, kein Trainingsprofil. Als `preset` für mockApi. Seit E7 führt die Startseite
 * ein solches Konto ins Onboarding (/willkommen); `onboarding` setzt einen Stand (z. B. { state: 'later' }), `standard`
 * belegt die Standardroutinen samt Wochenplan vor (Konto hat im Onboarding den Standardplan gewählt).
 */
export function presetNewAccount({ onboarding, standard = false, consent = true } = {}) {
	const base = standard ? presetRoutines() : {};
	const state = onboarding || (standard ? { state: 'standard' } : null);
	const { onboarding: _o, ...plain } = base.user || user;
	return {
		...base,
		user: { ...plain, created: '2026-12-04 10:00:00.000Z', phase_log: [], ...(state ? { onboarding: { v: 1, ...state } } : {}) },
		// Seit F6 kommt ein neues Konto mit Einwilligung A (Registrierung, F8); consent: false = im Dashboard angelegt
		consent: consent ? [{ kind: 'a', given: true, text: 'a2', policy: ABOUT.policy, source: 'register', at: '2026-12-04T10:00:00Z' }] : []
	};
}

/**
 * Drittes Konto `u3` (Freunde-Paket 9, ab F6): nach dem Stichtag im Dashboard angelegt, ohne Einwilligung A, ohne
 * Routinen. Sieht den Pflichtbildschirm „Deine Daten“; bis zur Einwilligung lädt die App nichts hoch.
 */
export function presetDashboard(opts = {}) {
	const p = presetNewAccount({ ...opts, consent: false });
	return { ...p, user: { ...p.user, id: 'u3', email: 'neu@example.at' } };
}

/** Bestandskonto `u1`, das „Deine Daten“ noch nie gesehen hat (F6: einmal, freiwillig, D10). */
export function presetAskPrivacy(preset = {}) {
	const { onboarding: _o, ...plain } = preset.user || user;
	return { ...preset, askPrivacy: true, user: { ...plain, phase_log: plain.phase_log || [] } };
}
/** Bestandskonto wie isLegacyAccount (legacy.js): `created` vor dem Stichtag oder unbekannt. */
function isLegacyUser(u) {
	const t = Date.parse(String(u?.created || '').replace(' ', 'T'));
	return !Number.isFinite(t) || t < Date.parse('2026-12-04T00:00:00Z');
}

/** Anmelden ohne Warten auf die Startseite (neues Konto: Weiterleitung ins Onboarding). */
export async function loginOnly(page) {
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.click('button:text-is("Anmelden")');
}

/**
 * Zweites Konto „Freund“ (Freunde-Paket, Testgrundlage F1): `u2`, `created` nach dem Stichtag LEGACY_BEFORE, mit
 * Einwilligung A aus der Registrierung, ohne Routinen und Einheiten. Als `preset` für mockApi; `u1` bleibt Bestandskonto.
 */
export function presetFriend() {
	return {
		user: { ...user, id: 'u2', email: 'freund@example.at', created: '2026-12-05 09:00:00.000Z', phase_log: [] },
		consent: [{ kind: 'a', given: true, text: 'a2', policy: ABOUT.policy, source: 'register', at: '2026-12-05T09:00:00Z' }]
	};
}

/**
 * Server-Einheiten zum Vorbelegen (`preset`): presetSessions([{ started, kind, title, plan_trace?, sets: [{ key, kg, reps,
 * seconds?, type?, rpe?, failure? }], cardio?: [{ phase, role, device, minutes }] }]) → { sessions, set_logs,
 * cardio_logs }. Übungs-IDs aus den Startdaten, set_no fortlaufend je Übung und Einheit.
 */
export function presetSessions(list) {
	const exId = Object.fromEntries(loadSeed().exercises.map((e) => [e.key, e.id]));
	const out = { sessions: [], set_logs: [], cardio_logs: [] };
	list.forEach(({ sets = [], cardio = [], ...s }, i) => {
		const id = `ps${i}`;
		out.sessions.push({ id, user: user.id, template: '', title: '', kind: 'kraft', phase: '', duration_min: 60, shoulder: 0, rpe: 0, sets_planned: 0, volume_kg: 0, note: '', prep_done: [], client_id: `preset-${i}`, hr_avg: 0, hr_max: 0, plan_trace: null, ...s });
		const n = {};
		sets.forEach(({ key, ...x }, j) => {
			n[key] = (n[key] || 0) + 1;
			// expand wie die echte API für loadLastValues („Letztes Mal“ und Vorbelegung)
			out.set_logs.push({ id: `psl${i}_${j}`, session: id, exercise: exId[key], set_no: n[key], kg: 0, reps: 0, seconds: 0, rpe: 0, type: '', failure: false, created: s.started, ...x, expand: { exercise: { key }, session: { id, started: s.started } } });
		});
		cardio.forEach((c, j) => out.cardio_logs.push({ id: `psc${i}_${j}`, session: id, phase: 'ausdauer', role: 'main', device: '', minutes: 0, speed_kmh: 0, incline_pct: 0, watts: 0, avg_hr: 0, ...c }));
	});
	return out;
}

export async function login(page) {
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.click('button:text-is("Anmelden")');
	// Ist die heute geplante Einheit schon gespeichert, steht die Routine nur noch an „Nochmal starten“ (Heute erledigt).
	const name = 'Ganzkörper · Kraft'; // Anzeigename (M-13) von „Ganzkörper · Kraft“
	// Seit dem Refresh (7. 12.) steht nicht jede Routine auf Start; geladen ist der Katalog, sobald die Zeile „Andere Routine starten“ steht.
	await page.getByText(name).or(page.getByRole('button', { name: `Nochmal starten: ${name}`, exact: true })).or(page.getByTestId('other-routine')).filter({ visible: true }).first().waitFor(); // nur Sichtbares: der Anzeigename steht auch in verborgenen Elementen
	// Neues Konto: die Startseite legt die Standardroutinen an und lädt neu; erst danach starten.
	await page.waitForLoadState('networkidle');
}

/** Routine starten: auf Start (Heute-Karte, „Nochmal starten“), sonst im Tab „Plan“. */
export async function startRoutine(page, stored = 'Ganzkörper · Kraft') {
	const name = routineLabel(stored); // angezeigt wird der Anzeigename nach M-13 („Ganzkörper · Kraft“)
	// Auf Start steht nur die Routine des Tages (Heute bzw. Nochmal); alle anderen startet der Tab „Plan“ (Refresh 7. 12.)
	// Start: „Starten: <Name>“ bzw. „Nochmal starten: <Name>“; steht der Test schon im Tab „Plan“, dessen Knopf „<Name> starten“
	const here = page.getByRole('button', { name: `Starten: ${name}`, exact: true }).or(page.getByRole('button', { name: `Nochmal starten: ${name}`, exact: true })).or(page.locator('#routinen').getByRole('button', { name: `${name} starten`, exact: true })).first();
	await here.or(page.getByTestId('other-routine')).first().waitFor();
	if (await here.isVisible()) return here.click();
	await page.locator('nav a[href="/plan"]').first().click();
	await page.locator('#routinen').getByRole('button', { name: `Starten: ${name}`, exact: true }).click();
}

/** „Kürzer“ einer Routine, die nicht heute dran ist: im Tab „Plan“ über das Menü „⋯“ (Refresh 7. 12.). */
export async function openBudget(page, stored) {
	const name = routineLabel(stored);
	await page.locator('nav a[href="/plan"]').first().click();
	await page.getByRole('button', { name: `Mehr zu ${name}`, exact: true }).click();
	await page.getByRole('dialog', { name }).getByRole('button', { name: 'Kürzer: Einheit kürzen' }).click();
}

/** Training über die Steuerung (Uhr) beenden und die Sicherheitsfrage bestätigen. */
/** Einheit verwerfen (M-04): „Beenden“ → „Einheit verwerfen“ → Rückfrage „Einheit verwerfen“. */
export async function discardTraining(page) {
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
	const end = page.getByRole('dialog', { name: 'Einheit beenden?' });
	const ask = page.getByRole('dialog', { name: 'Einheit verwerfen?' });
	await expect(end.or(ask).first()).toBeVisible();
	if (await end.isVisible()) await end.getByRole('button', { name: 'Einheit verwerfen' }).click();
	await ask.getByRole('button', { name: 'Einheit verwerfen', exact: true }).click();
}

export async function endTraining(page) {
	// L-E23: „Beenden“ in der Kopfzeile; alles erledigt → „Einheit beenden“ im Panel „Geschafft“ (L-E01);
	// ohne zählenden Satz fragt das Sheet zuerst nach dem Verwerfen (M-04 Zustand 2) → „Trotzdem speichern“
	const head = page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true });
	const panel = page.locator('.rest.show').getByRole('button', { name: 'Einheit beenden' });
	await expect(head.or(panel).first()).toBeVisible();
	if (await panel.isVisible()) await panel.click();
	else {
		await head.click();
		const end = page.getByRole('dialog', { name: 'Einheit beenden?' }).getByRole('button', { name: 'Einheit beenden', exact: true });
		const keep = page.getByRole('dialog', { name: 'Einheit verwerfen?' }).getByRole('button', { name: 'Trotzdem speichern' });
		await end.or(keep).first().click();
	}
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
}

/** Name des Menüknopfs: „Mehr zu <Übung>“ am Titel, „<Übung>: Mehr“ an einer Dehn-/Vorbereitungszeile (Skizze komplett-02). */
export const moreName = (name) => {
	const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return new RegExp(`^(Mehr zu ${esc}|${esc}.*: Mehr$)`);
};

/**
 * Übungskarte (Verschlanken N18): Hilfe, Verlauf und Notiz, Scheiben und Gewichtsschritt liegen im Menü ⋯ „Mehr zu …“.
 * action = Name des Knopfs im Menü („Anleitung: Beinpresse“, „Verlauf und Notiz zu Beinpresse“, „Scheibenrechner“ …).
 */
export async function cardMenu(page, name, action) {
	await showTab(page, name);
	await page.getByRole('button', { name: moreName(name) }).first().click();
	await page.getByRole('dialog', { name }).getByRole('button', { name: action }).click();
	// Menü und Ziel heißen beide wie die Übung: warten, bis das Menü ausgeblendet ist (keine gestapelten Sheets)
	await page.waitForFunction(() => !document.querySelector('[data-slot="sheet-content"][data-ending-style]'));
}

/** Abschluss (N19): Cardio-Teil bzw. „Notiz“ aufklappen (Akkordeon mit Teaser, zugeklappt nach „Training beenden“). */
export async function openPart(page, title) {
	const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const details = page.locator('.fin details.part').filter({ has: page.locator('summary .dc-title', { hasText: new RegExp(`^${esc}$`) }) }).first();
	// L-E20: mehrere nicht gemachte Teile stehen als eine Zeile; „Eintragen“ zeigt sie einzeln
	const none = page.getByRole('button', { name: 'Eintragen: Ausdauer' });
	await details.or(none).first().waitFor();
	if (await none.isVisible()) await none.click();
	if (!(await details.evaluate((d) => d.open))) await details.locator('summary').click();
	return details;
}

/** Im Abschluss stehen zwei Hauptwerte des Geräts offen (Lukas 31. 12. 2026); die übrigen hinter „Weitere Werte“. */
export const moreValues = (part) => part.getByRole('button', { name: /^Weitere Werte/ }).click();

/**
 * Timer-Karte der Einheit: Auswahl der Aktivität. Ohne Vorwahl steht erst „Gerät wählen“ (UX-Prüfung E6), die acht
 * Knöpfe kommen auf Wunsch; diese Hilfe klappt sie bei Bedarf auf und gibt die Gruppe zurück.
 */
export async function actGroup(page, label) {
	const group = page.getByRole('radiogroup', { name: `Aktivität ${label}`, exact: true });
	const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	// L-E18: mit vorbelegtem Gerät steht die Wahl zugeklappt als „Ändern“ da
	const open = page.getByRole('button', { name: `Gerät wählen: ${label}`, exact: true })
		.or(page.getByRole('button', { name: new RegExp(`^(Aktivität ändern|Gerät ändern|Ändern): Aktivität ${esc}, `) }));
	await group.or(open).first().waitFor();
	if (!(await group.isVisible())) await open.first().click();
	return group;
}

/** Gerät wählen (L-E18): ist es schon vorbelegt, bleibt es gewählt (ein zweiter Tipp würde die Wahl aufheben). */
export async function chooseAct(page, label, name) {
	const r = (await actGroup(page, label)).getByRole('radio', { name });
	if ((await r.getAttribute('aria-checked')) !== 'true') await r.click();
}

/** Menü ⋯ einer Übung der Einheit öffnen (ruhige Einheit 18. 12. 2026: Tauschen, Aufwärm-/Drop-Satz liegen dort). */
export async function openMore(page, name) {
	await showTab(page, name);
	await page.getByRole('button', { name: moreName(name) }).first().click();
	const dlg = page.getByRole('dialog').last();
	await dlg.waitFor();
	return dlg;
}

/** Skizze komplett-08: Scheiben nur im Menü ⋯. Liefert den Text der Zeile „Scheiben“ ('' ohne Zeile) und schließt das Menü wieder. */
export async function platesText(page, name) {
	const menu = await openMore(page, name);
	const row = menu.getByRole('button', { name: /^Scheiben: / });
	const text = (await row.count()) ? (await row.locator('small').textContent()).trim() : '';
	await page.keyboard.press('Escape');
	await menu.waitFor({ state: 'detached' });
	await page.waitForFunction(() => !document.body.style.overflow);
	return text;
}

/** Zeile „Scheiben“ im Menü ⋯ antippen (öffnet den Scheibenrechner). */
export async function openPlates(page, name) {
	const menu = await openMore(page, name);
	await menu.getByRole('button', { name: /^Scheiben: / }).click();
}

/** Eintrag im Menü ⋯ einer Übung antippen, z. B. „Alternative für X“ (Tauschen) oder „Aufwärm-/Drop-Satz zu X“. */
export async function moreAction(page, name, action) {
	const dlg = await openMore(page, name);
	await dlg.getByRole('button', { name: action }).click();
}

/** „+“ am Satzraster: option = „Aufwärmsätze“ oder „Drop-Satz“. */
export async function plusMenu(page, name, option) {
	await moreAction(page, name, `Aufwärm-/Drop-Satz zu ${name}`);
	await page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' }).getByRole('button', { name: new RegExp(`^${option}`) }).click();
}

/** „+“ am Satzraster: was gerade geht → { warm, drop } (true = antippbar; ohne „+“ beides false). Schließt das Sheet wieder. */
export async function plusOffers(page, name) {
	// seit der ruhigen Einheit im Menü ⋯; geht gerade nichts, steht dort statt des Knopfs ein Satz mit dem Grund
	const more = await openMore(page, name);
	const btn = more.getByRole('button', { name: `Aufwärm-/Drop-Satz zu ${name}` });
	if (!(await btn.count())) {
		await page.keyboard.press('Escape');
		await more.waitFor({ state: 'detached' });
		await page.waitForFunction(() => !document.body.style.overflow);
		return { warm: false, drop: false };
	}
	await btn.click();
	const sheet = page.getByRole('dialog', { name: 'Aufwärm- oder Drop-Satz' });
	const state = async (label) => {
		const b = sheet.getByRole('button', { name: new RegExp(`^${label}`) });
		await sheet.waitFor();
		return (await b.count()) > 0 && (await b.isEnabled());
	};
	const res = { warm: await state('Aufwärmsätze'), drop: await state('Drop-Satz') };
	await sheet.getByRole('button', { name: 'Schließen' }).click();
	await sheet.waitFor({ state: 'detached' });
	await page.waitForFunction(() => !document.body.style.overflow);
	return res;
}

/** Ruhige Einheit (Lukas 18. 12. 2026): den Block des Schritts über ⋯ im Titel weglassen (ganz bzw. nach dem ersten Haken den Rest). */
export async function skipBlock(page) {
	await page.locator('section.step .thead .more').click();
	const sheet = page.getByRole('dialog').last();
	await sheet.getByRole('button', { name: /( heute weglassen|^Rest weglassen)$/ }).click();
	await sheet.waitFor({ state: 'detached' });
	await page.waitForFunction(() => !document.body.style.overflow);
}

/** Steht „… heute weglassen“ bzw. „Rest weglassen“ im ⋯ des Schritts? Schließt das Menü wieder. */
export async function blockSkippable(page) {
	const more = page.locator('section.step .thead .more');
	if (!(await more.count())) return false;
	await more.click();
	const sheet = page.getByRole('dialog').last();
	await sheet.waitFor();
	const n = await sheet.getByRole('button', { name: /( heute weglassen|^Rest weglassen)$/ }).count();
	await page.keyboard.press('Escape');
	await sheet.waitFor({ state: 'detached' });
	await page.waitForFunction(() => !document.body.style.overflow);
	return n > 0;
}

/** Fokus-Ansicht: über die Übersicht zum Schritt springen, dessen Titel `text` enthält. */
export async function goToStep(page, text) {
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	// Übersicht nach Skizze komplett-10: Zeilen nennen nur den kurzen Namen („Bizeps-Curls“ für „Bizeps-Curls am Kabel“)
	const rows = page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow');
	await rows.first().waitFor();
	const titles = await rows.locator('.ovtxt b').allTextContents();
	const fits = (t) => t.includes(text) || t.split(' + ').some((p) => text.startsWith(p) && /^($|[ ,(])/.test(text.slice(p.length)));
	const i = titles.findIndex(fits);
	await (i >= 0 ? rows.nth(i) : rows.filter({ hasText: text }).first()).click();
	// Supersatz: der Titel heißt „Supersatz A“, die Namen stehen auf den Karten (UX-Prüfung E1)
	await page.locator('section.step', { hasText: text }).first().waitFor();
	await page.waitForFunction(() => !document.body.style.overflow); // Sheet gibt die Scroll-Sperre kurz nach dem Schließen frei
	await showTab(page, text);
}

/**
 * Supersatz (ruhige Einheit 18. 12. 2026): nur die Übung des gewählten Reiters hat Felder. `page.fill` auf ein Feld der
 * Einheit („Gewicht X“, „Wiederholungen X“ …) wählt vorher den Reiter von X, wie es ein Mensch auch täte.
 */
function tabAwareFill(page) {
	if (page.__tabFill) return;
	page.__tabFill = true;
	const fill = page.fill.bind(page);
	page.fill = async (selector, value, opts) => {
		const m = /aria-label\^?="(?:Gewicht|Wiederholungen|Sekunden|Gegengewicht|Zusatzgewicht) ([^"]+)"/.exec(String(selector));
		if (m && /\/einheit/.test(page.url())) await showTab(page, m[1]);
		return fill(selector, value, opts);
	};
	const proto = Object.getPrototypeOf(page.locator('body'));
	if (proto.__tabClick) return;
	proto.__tabClick = true;
	const click = proto.click;
	for (const name of ['click', 'fill']) {
		const orig = proto[name];
		proto[name] = async function (...args) {
			await revealInTab(this, click);
			return orig.apply(this, args);
		};
	}
}

/** Steht das Ziel in einem verdeckten Reiter eines Supersatzes, die Reiter der Reihe nach wählen, bis es da ist. */
async function revealInTab(loc, click) {
	const page = loc.page();
	const shown = async () => (await loc.count()) > 0 && (await loc.first().isVisible());
	if (!/\/einheit/.test(page.url()) || (await loc.count()) === 0 || (await shown())) return;
	// nur Karten eines Supersatzes (verdeckter Reiter), nie Elemente in Sheets oder während einer Animation
	if (!(await loc.first().evaluate((e) => !!e.closest('section.step article.it[hidden]')).catch(() => false))) return;
	const tabs = page.locator('section.step .grptabs button');
	const n = await tabs.count();
	if (!n) return;
	let start = -1;
	for (let i = 0; i < n; i++) if ((await tabs.nth(i).getAttribute('aria-pressed')) === 'true') start = i;
	for (let i = 0; i < n; i++) {
		if (i === start) continue;
		await click.call(tabs.nth(i));
		if (await shown()) return;
	}
	if (start >= 0) await click.call(tabs.nth(start));
}

/** Supersatz (ruhige Einheit 18. 12. 2026): nur die Übung des gewählten Reiters steht da; passt `text` zu einem Reiter, ihn wählen. */
export async function showTab(page, text) {
	const tabs = page.locator('section.step .grptabs button');
	// Name ohne den Buchstaben A/B im Kreis (`.gl`, Skizze komplett-05)
	const names = await tabs.evaluateAll((bs) => bs.map((b) => b.querySelector(':scope > span')?.textContent || ''));
	const i = names.findIndex((n) => n.trim() && (text.startsWith(n.trim()) || n.trim().startsWith(text)));
	if (i >= 0 && (await tabs.nth(i).getAttribute('aria-pressed')) !== 'true') await tabs.nth(i).click();
}

/** Einen Arbeitssatz erfassen (erster offener Satz von `name`): ohne Satz zählt eine Kraft-Einheit nicht als Kraft. */
export async function logSet(page, name = 'Beinpresse') {
	await goToStep(page, name);
	await page.locator('section.step .it', { hasText: name }).locator('.set.next').first().click();
}

/** Abschluss speichern, Zusammenfassung abwarten und mit „Fertig“ zur Startseite. */
export async function saveSession(page) {
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await page.locator('main.done h1').waitFor();
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.waitForURL(/\/$/);
}

/** Echte Touch-Geste über CDP (Chromium): Start, gleichmäßige Bewegung über `ms`, Loslassen (`end: 'touchCancel'`: vom System abgebrochen). */
export async function touchDrag(page, { x, y, dx = 0, dy = 0, steps = 10, ms = 200, end = 'touchEnd' }) {
	const cdp = await page.context().newCDPSession(page);
	const point = (i) => [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps, id: 1 }];
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
	for (let i = 1; i <= steps; i++) {
		await page.waitForTimeout(ms / steps);
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i) });
	}
	await cdp.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] });
	await cdp.detach();
}

/** Gespeicherte Einheit öffnet als Leseansicht (UX-Prüfung G-W15): „Bearbeiten“ zeigt das Formular. */
export async function startEditing(page) {
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.getByRole('heading', { level: 1, name: 'Einheit bearbeiten' }).waitFor();
}

/**
 * Zeile im Pausen-Panel nach einem fertigen Schritt: „Geschafft: <Schritt>“ bzw. bei einem ganzen Bereich mit Feier ein
 * Trainersatz der Art (`voice.js` BLOCK, Lukas 18. 12. 2026); Zahlen als \d+.
 */
export function doneLine(kind, name) {
	const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '\\d+');
	return new RegExp(`^(Geschafft: ${esc(name)}|${(BLOCK[kind] || []).map(esc).join('|')})`);
}
/** Übungs-Picker (seit 18. 12. 2026): Filter über den Knopf „Filter“, Wahl in der Ansicht im selben Sheet, dann zurück zur Liste. */
export async function pickerFilter(sheet, group, label) {
	await sheet.getByRole('button', { name: /Filter ändern$/ }).click();
	await sheet.getByRole('radiogroup', { name: group }).getByRole('radio', { name: label, exact: true }).click();
	await sheet.getByRole('button', { name: /Übungen? zeigen$/ }).click();
}

/** Regler „Anstrengung“ bzw. „Schulter“ (ScaleSlider, 19. 12. 2026) über das versteckte Range-Feld setzen. */
export const effortSlider = (scope) => scope.getByRole('slider', { name: 'Wie anstrengend war die Einheit?' });
export const shoulderSlider = (scope) => scope.getByRole('slider', { name: 'Schulter (0 = keine, 10 = stark)' });
export async function setEffort(scope, v) {
	await effortSlider(scope).fill(String(v));
}
export async function setShoulder(scope, v) {
	await shoulderSlider(scope).fill(String(v));
}

/** Zusammenfassung „Ein Blick“ (19. 12. 2026): Akkordeon „Alles zur Einheit“ öffnen. */
export async function openSummaryMore(page) {
	const d = page.locator('main.done details.more');
	if (!(await d.evaluate((el) => el.open))) await d.locator('summary').click();
}
/** Abschluss: Akkordeon „Notiz“ bzw. „Notiz und mehr“ öffnen. */
export async function openNoteMore(page) {
	const d = page.locator('.fin details.notepart');
	if (!(await d.evaluate((el) => el.open))) await d.locator('summary').click();
}
