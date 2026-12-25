// Läuft die App in der iPhone-App (Capacitor)? Die native Hülle setzt window.Capacitor.
export const isNative = () => globalThis.Capacitor?.isNativePlatform?.() === true;

// Bringt die App das Plugin mit? Nur dann @capacitor/core laden: Das Paket ersetzt window.Capacitor,
// wo die native Hülle fehlt oder das Plugin nicht kennt, und die App hielte sich danach für eine Web-App.
export const hasPlugin = (name, w = globalThis) => {
	const cap = w.Capacitor;
	return cap?.isNativePlatform?.() === true && !!(cap?.PluginHeaders?.some?.((h) => h?.name === name) || cap?.isPluginAvailable?.(name));
};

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
