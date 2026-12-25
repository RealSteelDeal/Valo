// Läuft die App in der iPhone-App (Capacitor)? Die native Hülle setzt window.Capacitor.
export const isNative = () => globalThis.Capacitor?.isNativePlatform?.() === true;

// In der App liegt das Frontend unter capacitor://localhost, das Backend bleibt der Server.
export const SERVER = 'https://training.schuetters.at';
export const apiBase = () => (isNative() ? SERVER : '/');

let system = null;
/** Natives Modul „System“ der iPhone-App (Einstellungen öffnen, Schlüssel für Mitteilungen); Tests setzen `__tlSystem`. */
export async function systemPlugin() {
	if (globalThis.__tlSystem) return globalThis.__tlSystem;
	if (!isNative()) return null;
	system ||= (await import('@capacitor/core')).registerPlugin('System');
	return system;
}
