// Öffentliche Angaben des Servers (/api/about) und Stand der App. Getrennt von privacy.js, weil das Melde-Sheet und
// „Passwort vergessen?“ im Erstaufruf stecken; sonst lüden sie die ganze Datenschutzerklärung mit.
import { pb } from './pb.js';

export const PENDING = 'Angaben folgen';

/** Stand der App aus der SvelteKit-Version (Build-Zeitpunkt in ms) als „5.12.2026, 14:03“, sonst der Wert selbst. */
export function appBuild(v) {
	const s = String(v ?? '').trim();
	if (!/^\d{12,14}$/.test(s)) return s || PENDING;
	const d = new Date(Number(s));
	const p = (n) => String(n).padStart(2, '0');
	return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Öffentliche Angaben vom Server (ohne Anmeldung); null, wenn sie nicht erreichbar sind (offline). */
export async function loadAbout() {
	try {
		const raw = await pb.send('/api/about', { method: 'GET' });
		return raw && typeof raw === 'object' ? raw : null;
	} catch {
		return null;
	}
}

/** Adresse der Kontaktangabe des Betreibers, wenn sie eine E-Mail-Adresse ist (sonst ''). */
export const contactMailOf = (contact) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(contact || '').trim()) ? String(contact).trim() : '');
