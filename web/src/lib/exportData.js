// Datenexport „alles von mir“ als JSON (Freunde-Paket F4, Konzept docs/konzepte/freunde.md 3.8, D17; Art. 20 DSGVO).
// Der Server liefert den Strom (`GET /api/account/export`, backend/account/export.go); hier nur der Weg im Client:
// vorher hochladen, Fortschritt aus der vorab gezählten Zahl der Einheiten und dem gelesenen Strom (G), Abbrechen,
// Wartendes vom Gerät mit `pending: true` dazu, verschlüsselte Angaben auf einem entsperrten Gerät entschlüsselt
// (`openAccount` aus vault.js, freunde-e2e.md 7.10). Nie in Mitteilungen, CSV oder Health.
import { pb } from './pb.js';
import { openAccount } from './vault.js';
import { loadVaultKey } from './vaultKey.js';
import { readOutbox } from './outbox.js';
import { readActivityQueue } from './activityOutbox.js';
import { uploadAll } from './accountApi.js';
import { pendingSecretValues } from './userField.js';

export const EXPORT_FORMAT = 'trainingslog-export';

/** Dateiname wie `Content-Disposition` des Servers, mit dem Datum des Geräts. */
export const exportFileName = (d = new Date()) => `valo-export-${d.toLocaleDateString('sv-SE')}.json`;

/** Größe für die Anzeige: „840 kB“, „2,3 MB“. */
export function fileSize(bytes) {
	if (bytes < 1000) return `${bytes} B`;
	if (bytes < 1e6) return `${Math.round(bytes / 1000)} kB`;
	return `${(bytes / 1e6).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB`;
}

// Jede Einheit im Strom hat genau einen Schlüssel `cardio_logs` (Go schreibt Map-Schlüssel sortiert). In einem
// JSON-Text stünde davor ein Backslash, deshalb zählt nur der echte Schlüssel.
const MARK = 'cardio_logs":';

/** Zähler über die Stücke des Stroms: `feed(text)` → bisher gelesene Einheiten (auch über Stückgrenzen). */
export function sessionCounter() {
	let n = 0;
	let tail = '';
	return (chunk) => {
		const s = tail + chunk;
		let i = s.indexOf(MARK);
		while (i !== -1) {
			n++;
			i = s.indexOf(MARK, i + MARK.length);
		}
		tail = s.slice(-(MARK.length - 1));
		return n;
	};
}

/**
 * Wartende Einheiten und Aktivitäten vom Gerät im Format des Exports, markiert mit `pending: true`. Ist die Einheit
 * schon am Server angelegt (Upload abgebrochen, `sessionId`), trägt sie deren `id`, damit `completeExport` sie mit der
 * Server-Fassung zusammenführt statt sie doppelt anzuhängen.
 */
export function pendingParts(outbox = [], activities = []) {
	const sessions = outbox.map((it) => ({
		...(it.session || {}),
		...(it.sessionId ? { id: it.sessionId } : {}),
		client_id: it.client_id,
		set_logs: (it.sets || []).map(({ key, ...s }) => ({ ...s, exercise_key: key })),
		cardio_logs: it.cardio || [],
		pending: true
	}));
	const acts = activities.map(({ busy, error, ...a }) => ({ ...a, pending: true }));
	return { sessions, activities: acts };
}

/**
 * Export ergänzen: Wartendes anhängen, verschlüsselte Angaben einsetzen, wenn ein Schlüssel da ist (`decrypted: true`);
 * ohne Schlüssel bleiben `crypt`/`enc_*` wie vom Server (`decrypted: false`). Unlesbare Felder lassen den Chiffretext
 * stehen statt den Export scheitern zu lassen. `local(account)` → [{ field, value }]: Kontofelder, die nur auf dem
 * Gerät stehen (neues Konto ohne eingerichtete Verschlüsselung, offline geändert); sie ersetzen den Serverwert und
 * stehen in `account_pending` (wie `pending: true` bei Einheiten).
 */
export async function completeExport(data, { outbox = [], activities = [], key = null, local = () => [] } = {}) {
	const out = { ...data };
	const extra = pendingParts(outbox, activities);
	if (extra.sessions.length) out.sessions = mergeSessions(data.sessions || [], extra.sessions);
	if (extra.activities.length) out.activities = [...(data.activities || []), ...extra.activities];
	if (data.account?.e2e_on) {
		out.decrypted = false;
		if (key) {
			try {
				out.account = await openAccount(data.account, key, data.account.id);
				out.decrypted = true;
			} catch { /* falscher Schlüssel oder unlesbar: Chiffretext bleibt */ }
		}
	}
	const onDevice = out.account ? local(out.account) : [];
	if (onDevice.length) {
		out.account = { ...out.account, ...Object.fromEntries(onDevice.map((x) => [x.field, x.value])) };
		out.account_pending = onDevice.map((x) => x.field);
	}
	return out;
}

/**
 * Server-Einheiten und wartende zusammen: Eine wartende Einheit, die am Server schon (teilweise) angelegt ist (gleiche
 * `id` bzw. `client_id`), ersetzt deren Eintrag an derselben Stelle – Sätze und Cardio der Outbox gewinnen, weil der
 * Server erst einen Teil hat; Felder nur vom Server (z. B. `created`) bleiben. Übrige wartende kommen ans Ende.
 */
export function mergeSessions(server, pending) {
	const used = new Set();
	const match = (s) => pending.findIndex((p, i) => !used.has(i) && ((p.id && p.id === s.id) || (p.client_id && p.client_id === s.client_id)));
	const merged = server.map((s) => {
		const i = match(s);
		if (i === -1) return s;
		used.add(i);
		return { ...s, ...pending[i], id: s.id };
	});
	return [...merged, ...pending.filter((_, i) => !used.has(i))];
}

/** Ist der Export lesbar und vollständig? (Ein abgerissener Strom endet ohne schließende Klammer.) */
export function parseExport(text) {
	let data;
	try { data = JSON.parse(text); } catch { return null; }
	return data?.format === EXPORT_FORMAT && Array.isArray(data.sessions) ? data : null;
}

export class ExportError extends Error {
	constructor(code, text) {
		super(text);
		this.code = code;
	}
}

const ERRORS = {
	offline: 'Keine Verbindung – mit Netz noch einmal versuchen.',
	limit: 'Höchstens 3 Exporte je Stunde – in einer Stunde noch einmal versuchen.',
	broken: 'Der Export kam nicht vollständig an. Noch einmal versuchen.',
	auth: 'Anmeldung abgelaufen – bitte neu anmelden.',
	server: 'Export gerade nicht möglich – in ein paar Minuten noch einmal versuchen.'
};

/**
 * Ganzer Ablauf: hochladen, zählen, Strom lesen (`onProgress({ done, total, bytes })`), prüfen, ergänzen. Ergebnis
 * `{ blob, name, size, pending, decrypted }`. `signal` bricht ab (AbortError). Fehler als `ExportError`.
 */
export async function runExport({ onProgress = () => {}, signal, fetchFn = globalThis.fetch, now = new Date() } = {}) {
	const uid = pb.authStore.record?.id;
	await uploadAll();
	if (signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
	let total = null;
	try { total = (await pb.send('/api/account/export', { query: { count: 1 }, signal }))?.sessions ?? null; } catch (e) {
		if (signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
		if (e?.status === 0) throw new ExportError('offline', ERRORS.offline);
	}
	onProgress({ done: 0, total, bytes: 0 });
	let res;
	try {
		res = await fetchFn(pb.buildURL('/api/account/export'), { headers: { Authorization: pb.authStore.token }, signal, cache: 'no-store' });
	} catch (e) {
		if (e?.name === 'AbortError') throw e;
		throw new ExportError('offline', ERRORS.offline);
	}
	if (!res.ok) throw new ExportError(res.status === 429 ? 'limit' : res.status === 401 ? 'auth' : 'server', res.status === 429 ? ERRORS.limit : res.status === 401 ? ERRORS.auth : ERRORS.server);
	const count = sessionCounter();
	const decoder = new TextDecoder();
	const parts = [];
	let bytes = 0;
	try {
		const reader = res.body.getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			bytes += value.byteLength;
			const text = decoder.decode(value, { stream: true });
			parts.push(text);
			onProgress({ done: count(text), total, bytes });
		}
		parts.push(decoder.decode());
	} catch (e) {
		if (e?.name === 'AbortError') throw e;
		throw new ExportError('broken', ERRORS.broken);
	}
	const data = parseExport(parts.join(''));
	if (!data) throw new ExportError('broken', ERRORS.broken);
	const key = data.account?.e2e_on && uid ? await loadVaultKey(uid).catch(() => null) : null;
	const outbox = readOutbox();
	const activities = readActivityQueue();
	const full = await completeExport(data, { outbox, activities, key, local: pendingSecretValues });
	const blob = new Blob([JSON.stringify(full, null, 1)], { type: 'application/json' });
	return { blob, name: exportFileName(now), size: blob.size, pending: outbox.length + activities.length, localFields: full.account_pending?.length ?? 0, decrypted: full.decrypted ?? null };
}
