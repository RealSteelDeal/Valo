// Name der App (R6, Entscheidung 6. 12. 2026: „Valo“, lat. valere = stark und gesund sein). Rein, ohne Importe.
// Technische Kennungen bleiben „trainingslog“ (Domain, Bundle-ID, tl-*-Schlüssel, Export-Format, Caches,
// Collections, Repo, Image), damit Konten, Geräte und alte Clients unverändert weiterlaufen.

export const APP_NAME = 'Valo';

/**
 * Anzeigename der iPhone-App, wie ihn iOS in Einstellungen und Health zeigt (CFBundleDisplayName). Er wechselt
 * erst mit der iOS-Phase (Web zuerst); bis dahin nennen Texte, die nur die App betreffen, diesen Namen.
 */
export const NATIVE_APP_NAME = 'Trainingslog';
