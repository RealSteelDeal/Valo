import { test, expect, devices } from '@playwright/test';
import { mockApi, login, startRoutine, endTraining, openSummaryMore, presetRoutines } from '../helpers/mock-api.js';

// Kleine Hinweise (29. 12. 2026): Die App sagt, warum etwas anders ausging als erwartet, und nennt den nächsten Schritt.
const { defaultBrowserType, ...iphone12 } = devices['iPhone 12'];
test.use({ ...iphone12, timezoneId: 'Europe/Vienna', locale: 'de-AT' });

test('Server lehnt ein Löschen ab: Hinweis, und die Einheit steht wieder in der Liste', async ({ page }) => {
	const started = new Date(Date.now() - 86400000).toISOString();
	const db = await mockApi(page);
	db.sessions.push({ id: 'sx1', user: db.user.id, client_id: 'x1', kind: 'kraft', title: 'Bleibt da', started, ended: started, duration_min: 50, created: started, updated: started });
	await page.route('**/api/collections/sessions/records/sx1*', (route) => (route.request().method() === 'DELETE'
		? route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ status: 403, message: 'Forbidden.', data: {} }) })
		: route.fallback()));
	await login(page);
	await page.evaluate(() => localStorage.setItem('tl-delete-wait', JSON.stringify({ wait: [{ kind: 'session', id: 'sx1', due: Date.now() + 1500 }], gone: [] })));
	await page.goto('/verlauf?tab=einheiten');
	await expect(page.locator('.toast', { hasText: 'Einheit nicht gelöscht' })).toHaveText(/Der Server hat es abgelehnt, der Eintrag ist wieder da\./);
	await expect(page.locator('.list')).toContainText('Bleibt da');
});

test('Wartende Einheit mit unbekannter Übung: eigener Grund, Tauschen und Speichern lädt sie hoch', async ({ page }) => {
	const db = await mockApi(page);
	await login(page);
	await page.evaluate(() => {
		const started = new Date(Date.now() - 3600000).toISOString();
		localStorage.setItem('tl-outbox', JSON.stringify([{
			client_id: 'unk-1', tplKey: 'gk', session: { kind: 'kraft', phase: '', title: 'Fremde Übung', started, ended: started, duration_min: 40, volume_kg: 0, shoulder: 1, note: '', prep_done: [], sets_planned: 1 },
			sets: [{ key: 'gibt_es_nicht', set_no: 1, kg: 20, reps: 10 }], cardio: [], sessionId: null, doneSets: 0, doneCardio: 0, error: '', sent: false
		}]));
	});
	await page.goto('/einheiten/bearbeiten?pending=unk-1&von=verlauf');
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tl-outbox'))[0].errorCode)).toBe('exercise');
	await page.reload();
	await expect(page.locator('.rejbox')).toHaveText('Nicht hochgeladen: Eine Übung dieser Einheit kennt die App hier nicht. Auf „Bearbeiten“ tippen, die Übung tauschen und speichern.');
	expect(db.sessions).toHaveLength(0);
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
	await page.getByRole('button', { name: /^Tauschen: / }).click();
	const picker = page.getByRole('dialog');
	await picker.getByRole('searchbox').fill('Beinpresse');
	await picker.getByRole('button', { name: /^Beinpresse/ }).first().click();
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect.poll(() => db.set_logs.length).toBe(1);
	await expect(page.locator('.rejbox')).toHaveCount(0);
});

test('Pulsgurt antwortet beim Speichern nicht: Einheit gespeichert, Zusammenfassung nennt den fehlenden Puls', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem('tl-hr-device', JSON.stringify({ id: 'H10-1', name: 'Polar H10' }));
		window.__tlHeartRate = {
			scan: async () => ({ devices: [] }), connect: async () => {}, disconnect: async () => {},
			addListener: async () => ({ remove: () => {} }), startRecording: async () => {},
			getSamples: () => new Promise(() => {}), stopRecording: async () => ({ t: [], bpm: [] }),
			status: async () => ({ state: 'connected', recording: true, count: 0 })
		};
	});
	const db = await mockApi(page);
	await login(page);
	await startRoutine(page);
	await endTraining(page);
	await page.getByRole('button', { name: 'Speichern', exact: true }).click();
	await openSummaryMore(page);
	await expect(page.getByTestId('hr-missed')).toHaveText('Ohne Puls gespeichert: Die Messwerte vom Pulsgurt ließen sich nicht lesen.');
	await expect.poll(() => db.sessions.length).toBe(1);
	await expect(page.getByTestId('hr-line')).toHaveCount(0);
});

test('Rest kürzen gibt es auch, wenn nur noch angehängte Sätze offen sind', async ({ page }) => {
	await mockApi(page, { preset: presetRoutines({ phase: 'b' }) });
	await login(page);
	await startRoutine(page);
	await expect(page).toHaveURL(/\/einheit$/);
	await expect(page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ })).toBeVisible();
	// alles Geplante als erledigt eintragen, offen bleibt der angehängte Satz
	await page.evaluate(() => {
		const s = JSON.parse(localStorage.getItem('tl-live'));
		const at = new Date().toISOString();
		for (const b of s.plan.blocks) for (const it of b.items) {
			if (b.type === 'sets') { (s.sets ||= {})[it.id] = Array.from({ length: Number(it.sets) }, () => ({ kg: 20, reps: 10, at })); }
			else s.checks[it.id] = true;
		}
		const hyp = s.plan.blocks.flatMap((b) => b.items).find((it) => it.name === 'Hyperextension');
		s.more = { [hyp.id]: 1 };
		localStorage.setItem('tl-live', JSON.stringify(s));
	});
	await page.reload();
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click();
	await expect(page.getByRole('dialog', { name: 'Übersicht' }).getByRole('button', { name: 'Rest kürzen' })).toBeVisible();
});
