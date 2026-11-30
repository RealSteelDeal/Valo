// Läuft die App in der iPhone-App (Capacitor)? Die native Hülle setzt window.Capacitor.
export const isNative = () => globalThis.Capacitor?.isNativePlatform?.() === true;

// In der App liegt das Frontend unter capacitor://localhost, das Backend bleibt der Server.
export const SERVER = 'https://training.schuetters.at';
export const apiBase = () => (isNative() ? SERVER : '/');
