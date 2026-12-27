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

const NO_THEN = { get: (plugin, prop) => (prop === 'then' ? undefined : plugin[prop]) };
/**
 * Capacitors Modul-Objekte beantworten jede Eigenschaft mit einer nativen Methode, auch `then`. Gibt eine
 * async-Funktion so ein Objekt zurück, hält JavaScript es für ein Promise und wartet für immer. Deshalb kommt jedes
 * Modul nur ohne `then` aus diesem Baustein (Fund am ersten TestFlight-Build, 27. 12. 2026).
 */
export const awaitable = (plugin) => new Proxy(plugin, NO_THEN);

const plugins = {};
/** Eigenes natives Modul der iPhone-App; nur aufrufen, wenn die App es mitbringt (`hasPlugin` bzw. `isNative`). */
export async function nativePlugin(name) {
	plugins[name] ||= awaitable((await import('@capacitor/core')).registerPlugin(name));
	return plugins[name];
}

/** Natives Modul „System“ der iPhone-App (Einstellungen öffnen, Schlüssel für Mitteilungen); Tests setzen `__tlSystem`. */
export async function systemPlugin() {
	if (globalThis.__tlSystem) return globalThis.__tlSystem;
	if (!isNative()) return null;
	return nativePlugin('System');
}
