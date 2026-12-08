// Entwurf der Registrierung (Freunde F8, Konzept freunde.md 3.2): Code, Name und E-Mail im `sessionStorage` des Tabs,
// damit „Datenschutzerklärung“ (gleicher Tab) und Neuladen nichts verlieren. Nie das Passwort; gelöscht nach dem
// Anlegen bzw. bei „Abbrechen“, sonst endet er mit dem Tab.
/** Entwurf der Registrierung in `sessionStorage` (Code, Name, E-Mail; nie das Passwort, Konzept 3.2). */
export const REG_DRAFT = 'tl-reg-draft';
export function readRegDraft(store = globalThis.sessionStorage) {
	try {
		const d = JSON.parse(store?.getItem(REG_DRAFT) || 'null');
		if (!d || typeof d !== 'object') return null;
		return { code: String(d.code || ''), name: String(d.name || ''), email: String(d.email || '') };
	} catch {
		return null;
	}
}
export function writeRegDraft({ code = '', name = '', email = '' } = {}, store = globalThis.sessionStorage) {
	try { store?.setItem(REG_DRAFT, JSON.stringify({ code, name, email })); } catch { /* privat/voll */ }
}
export function clearRegDraft(store = globalThis.sessionStorage) {
	try { store?.removeItem(REG_DRAFT); } catch { /* egal */ }
}

