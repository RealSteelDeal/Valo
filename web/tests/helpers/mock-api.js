// Simuliert die PocketBase-API im Browser-Test. Gibt das In-Memory-„db“ zurück.
import { loadSeed, fakeApp, runMigration } from './seed.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ id: 'u1', type: 'auth', collectionId: '_pb_users_auth_', exp: Math.floor(Date.now() / 1000) + 86400 })}.sig`;
const pbNow = () => new Date().toISOString().replace('T', ' ');
const user = { id: 'u1', email: 'test@example.at', collectionId: '_pb_users_auth_', collectionName: 'users' };

// `db` aus einem früheren Aufruf übergeben, um ein zweites Gerät mit demselben Konto zu simulieren.
// templates.blocks ist in PocketBase ein Pflicht-JSON-Feld: [] oder null gilt als leer.
const blankBlocks = (c, body) => c === 'templates' && 'blocks' in body && (!Array.isArray(body.blocks) || !body.blocks.length);
const BLANK_BLOCKS = { message: 'Failed to create record.', data: { blocks: { code: 'validation_required', message: 'Cannot be blank.' } } };

export async function mockApi(page, { offline = () => false, failWrites = () => false, preset = {}, db: shared = null } = {}) {
	const seed = loadSeed();
	const db = shared || { sessions: [], set_logs: [], cardio_logs: [], templates: [], exercises: [], user: { ...user, phase_log: [] }, patches: [], push: [], batches: [], ...structuredClone(preset) };
	const list = (items) => ({ page: 1, perPage: 500, totalItems: items.length, totalPages: 1, items });
	await page.route(/\/api\//, async (route) => {
		if (offline()) return route.abort('internetdisconnected');
		const req = route.request();
		const url = req.url();
		if (/auth-with-password|auth-refresh/.test(url)) return route.fulfill({ json: { token, record: db.user } });
		const p = /\/api\/push\/([a-z]+)/.exec(url)?.[1];
		if (p) {
			if (p === 'key') return route.fulfill({ json: { publicKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U' } });
			db.push.push({ path: p, body: JSON.parse(req.postData() || '{}') });
			if (p === 'test') return route.fulfill({ json: { sent: 1 } });
			return route.fulfill({ json: { ok: true } });
		}
		if (/\/api\/batch/.test(url)) {
			if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
			// Multipart mit @jsonPayload, wie es das SDK sendet
			const raw = req.postData() || '';
			const json = /name="@jsonPayload"\r\n\r\n([\s\S]*?)\r\n--/.exec(raw)?.[1] || '{}';
			db.batches.push(JSON.parse(json).requests);
			const out = [];
			for (const r of JSON.parse(json).requests) {
				const [, col, id] = /collections\/([a-z_]+)\/records(?:\/([^/?]+))?/.exec(r.url);
				if (r.method === 'DELETE') db[col] = db[col].filter((x) => x.id !== id);
				else if (r.method === 'PATCH') Object.assign(db[col].find((x) => x.id === id), r.body);
				else db[col].push({ ...r.body, id: `${col}_new_${db[col].length}` });
				out.push({ status: r.method === 'DELETE' ? 204 : 200, body: {} });
			}
			return route.fulfill({ json: out });
		}
		const [, c, rid] = /\/collections\/([a-z_]+)\/records(?:\/([^/?]+))?/.exec(url) || [];
		if (!c) return route.fulfill({ status: 404, json: {} });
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
			if (req.method() === 'PATCH' && blankBlocks(c, JSON.parse(req.postData()))) return route.fulfill({ status: 400, json: BLANK_BLOCKS });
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
				db.patches.push(d);
				Object.assign(db.user, d);
			}
			return route.fulfill({ json: db.user });
		}
		if (req.method() === 'POST') {
			if (failWrites()) return route.fulfill({ status: 503, json: { message: 'Wartung' } });
			const body = JSON.parse(req.postData());
			if (blankBlocks(c, body)) return route.fulfill({ status: 400, json: BLANK_BLOCKS });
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
		return route.fulfill({ json: list([...(db[c] || [])].reverse()) });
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

export async function login(page) {
	await page.goto('/');
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'x');
	await page.click('button:has-text("Anmelden")');
	await page.waitForSelector('text=Ganzkörper · Krafttag');
	// Neues Konto: die Startseite legt die Standardroutinen an und lädt neu; erst danach starten.
	await page.waitForLoadState('networkidle');
}

/** Routine auf der Startseite starten (Heute-Karte oder „Weitere Routinen“). */
export async function startRoutine(page, name = 'Ganzkörper · Krafttag') {
	await page.getByRole('button', { name: `${name} starten`, exact: true }).click();
}

/** Training über die Steuerung (Uhr) beenden und die Sicherheitsfrage bestätigen. */
export async function endTraining(page) {
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('dialog', { name: 'Training' }).getByRole('button', { name: 'Training beenden' }).click();
	await page.getByRole('dialog', { name: 'Training beenden?' }).getByRole('button', { name: 'Ja, beenden' }).click();
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
}

/** Fokus-Ansicht: über die Übersicht zum Schritt springen, dessen Titel `text` enthält. */
export async function goToStep(page, text) {
	await page.getByRole('button', { name: /^Übersicht/ }).click();
	await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow', { hasText: text }).first().click();
	await page.getByRole('heading', { level: 2, name: new RegExp(text) }).first().waitFor();
	await page.waitForFunction(() => !document.body.style.overflow); // Sheet gibt die Scroll-Sperre kurz nach dem Schließen frei
}

/** Abschluss speichern, Zusammenfassung abwarten und mit „Fertig“ zur Startseite. */
export async function saveSession(page) {
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.getByRole('link', { name: 'Fertig' }).click();
	await page.waitForURL(/\/$/);
}

/** Echte Touch-Geste über CDP (Chromium): Start, gleichmäßige Bewegung über `ms`, Loslassen. */
export async function touchDrag(page, { x, y, dx = 0, dy = 0, steps = 10, ms = 200 }) {
	const cdp = await page.context().newCDPSession(page);
	const point = (i) => [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps, id: 1 }];
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
	for (let i = 1; i <= steps; i++) {
		await page.waitForTimeout(ms / steps);
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i) });
	}
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await cdp.detach();
}
