// Bild-Dateien der Marke (R6, design.md 2.2): Quellen in design/logo, Ziele in web/static. Rein, auch vom Test gelesen.

/** Name der App (Entscheidung 6. 12. 2026); technische Kennungen (Domain, Bundle-ID, tl-*, Export-Format) bleiben. */
export const APP_NAME = 'Valo';

/** Hintergrund von App-Icon und Startbild = Studio dunkel (`--background`), wie das Manifest. */
export const ICON_BG = '#141413';

/** Fertige Bilder: Ziel (unter web/static), Quelle (unter design/logo), Kantenlänge. */
export const ICONS = [
	{ file: 'icon-192.png', src: 'a-app-icon.svg', size: 192 },
	{ file: 'icon-512.png', src: 'a-app-icon.svg', size: 512 },
	// Maskable: dieselbe Quelle wie die übrigen App-Icons (Fläche bis zum Rand); das Zeichen muss ganz im
	// Sicherheitskreis liegen (r = 40 % der Kante). brand.mjs prüft das über MARK_BOX vor dem Rendern und bricht
	// sonst ab, statt neu zu skalieren (das App-Icon soll in allen Größen gleich aussehen); der Unit-Test misst am Pixel.
	{ file: 'icon-maskable-192.png', src: 'a-app-icon.svg', size: 192, maskable: true },
	{ file: 'icon-maskable-512.png', src: 'a-app-icon.svg', size: 512, maskable: true },
	{ file: 'apple-touch-icon.png', src: 'a-app-icon.svg', size: 180 },
	// unter 24 px die kleine Variante (design.md 2.1)
	{ file: 'favicon-16.png', src: 'a-klein-favicon.svg', size: 16, transparent: true },
	{ file: 'favicon-32.png', src: 'a-klein-favicon.svg', size: 32, transparent: true },
	// Mitteilungs-Badge (Android): einfarbig, nur der Alphakanal zählt
	{ file: 'badge-96.png', src: 'a-klein-einfarbig.svg', size: 96, transparent: true, color: '#ffffff' }
];

/** iOS-AppIcon der iPhone-App: 1024 px ohne Alphakanal, in design/logo und byte-gleich im Xcode-Projekt (`IOS_APP_ICON`). */
export const APP_ICON_1024 = { file: 'a-app-icon-1024.png', src: 'a-app-icon.svg', size: 1024 };

/** Ziele im Xcode-Projekt (unter web/), seit der iOS-Phase 25. 12. 2026 von `npm run brand` geschrieben. */
export const IOS_APP_ICON = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png';

/**
 * Startbild der iPhone-App: ein Quadrat, das `LaunchScreen.storyboard` füllend zuschneidet (`scaleAspectFill`),
 * dreimal dieselbe Datei (1x/2x/3x, wie von Capacitor angelegt). `ref` ist die Gerätegröße, an der das Zeichen
 * bemessen wird: auf dem iPhone 12 ist es so breit wie im Startbild der Web-App (30 % der kurzen Kante), damit
 * beide Starts gleich aussehen. Die Startanimation setzt dort an (INTRO_NATIVE_U in `intro.js`, seit 29. 12. 2026).
 */
export const IOS_SPLASH = {
	dir: 'ios/App/App/Assets.xcassets/Splash.imageset',
	files: ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'],
	size: 2732,
	ref: { w: 390, h: 844 }
};
/** Breite des Zeichens im quadratischen Startbild der iPhone-App, in Pixeln. */
export const iosSplashMark = ({ size, ref } = IOS_SPLASH) => 0.3 * size * (Math.min(ref.w, ref.h) / Math.max(ref.w, ref.h));

/**
 * Startbilder der installierten Web-App auf dem iPhone (`apple-touch-startup-image`, nur Hochformat wie das
 * Manifest): Fläche Studio dunkel, Bildmarke mittig mit 30 % der kurzen Kante, kein Text (design.md 2.2).
 * CSS-Größe und Pixeldichte je Gerätegröße; Geräte ohne Eintrag (iPad) zeigen ohne Startbild die leere Fläche.
 */
export const SPLASH = [
	{ w: 375, h: 667, dpr: 2 }, // SE 2./3., 8
	{ w: 414, h: 736, dpr: 3 }, // 8 Plus
	{ w: 375, h: 812, dpr: 3 }, // X, XS, 11 Pro
	{ w: 360, h: 780, dpr: 3 }, // 12 mini, 13 mini
	{ w: 414, h: 896, dpr: 2 }, // XR, 11
	{ w: 414, h: 896, dpr: 3 }, // XS Max, 11 Pro Max
	{ w: 390, h: 844, dpr: 3 }, // 12, 13, 14, 16e
	{ w: 428, h: 926, dpr: 3 }, // 12/13 Pro Max, 14 Plus
	{ w: 393, h: 852, dpr: 3 }, // 14 Pro, 15, 15 Pro, 16
	{ w: 430, h: 932, dpr: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
	{ w: 402, h: 874, dpr: 3 }, // 16 Pro, 17, 17 Pro
	{ w: 420, h: 912, dpr: 3 }, // Air
	{ w: 440, h: 956, dpr: 3 } // 16 Pro Max, 17 Pro Max
];

export const splashFile = ({ w, h, dpr }) => `splash/splash-${w * dpr}x${h * dpr}.png`;
export const splashMedia = ({ w, h, dpr }) =>
	`(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`;

/** Die Links für app.html (zwischen den Markierungen `startbild`). */
export const splashLinks = (indent = '\t\t') =>
	SPLASH.map((d) => `${indent}<link rel="apple-touch-startup-image" href="%sveltekit.assets%/${splashFile(d)}" media="${splashMedia(d)}" />`).join('\n');

/** Bildmarke A im 1024er Raster (a-app-icon.svg): Begrenzung des Zeichens samt Strichbreite. */
export const MARK_BOX = { x: 168, y: 352, w: 688, h: 320 };

/** Sicherheitskreis maskierbarer Icons (W3C Manifest: Radius 40 % der Kantenlänge, Mitte des Bilds). */
export const SAFE_RADIUS = 0.4;

/** Liegt ein Zeichen (Begrenzung im Raster `size`) ganz im Sicherheitskreis? Geprüft an der fernsten Ecke. */
export function inSafeZone(box = MARK_BOX, size = 1024) {
	const c = size / 2;
	const dx = Math.max(Math.abs(box.x - c), Math.abs(box.x + box.w - c));
	const dy = Math.max(Math.abs(box.y - c), Math.abs(box.y + box.h - c));
	return Math.hypot(dx, dy) <= SAFE_RADIUS * size;
}

/** Kopf der Mails: Zeichen und Wortmarke (design/logo/wortmarke-a.svg, 578 × 160), in der Mail 144 × 40 CSS-Pixel. */
export const MAIL_HEAD = { file: 'mail/kopf.png', w: 144, h: 40 };
