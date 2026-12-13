// Startanimation „Puls“ (13. 12. 2026, Wahl des Nutzers: Variante A aus drei Vorschlägen). Steht wörtlich in
// src/app.html: INTRO_STYLE und INTRO_HEAD im <head> nach dem Startskript der Darstellung, INTRO_BODY im <body> nach
// %sveltekit.body% (außerhalb des Svelte-Ziels, die App fasst es nie an). Reines CSS mit zwei kleinen Skripten, wartet
// auf nichts: die App lädt und rendert darunter.
//
// Ablauf: Das Bild beginnt genau wie das statische iOS-Startbild (scripts/brand.mjs: Studio dunkel #141413, Bildmarke A
// mittig mit 30 % der kurzen Kante), damit nichts springt. Ein oranger Puls läuft einmal durch die Linie (100–620 ms),
// die Marke schlägt einmal (480–780 ms), dann blendet die Fläche aus (800–1100 ms) und wird entfernt. Antippen
// überspringt. „Bewegung reduzieren“: nur die Fläche blendet aus (250 ms), nichts bewegt sich.
//
// Nur beim Kaltstart der installierten Web-App: Anzeige als eigenständige App (display-mode standalone bzw.
// navigator.standalone unter iOS) und einmal je Sitzung (sessionStorage, übersteht Neuladen nach einem Update, ein
// neuer Start beginnt eine neue Sitzung). Im Browser-Tab und in der iPhone-App (WKWebView, eigenes Startbild) nie.
// Regeln wie überall (CLAUDE.md „Bewegung“): nur transform, opacity, stroke-dashoffset, einmalig, `backwards`.
// Test: tests/unit/intro.test.js (gleich mit app.html, vm, Bewegungsregeln), tests/e2e/intro.spec.js.

export const INTRO_ID = 'tl-intro';
/** Schlüssel in sessionStorage: gesetzt, sobald die Animation in dieser Sitzung einmal gezeigt wurde. */
export const INTRO_KEY = 'tl-intro';
/** Gesamtdauer in ms (Ausblenden endet); danach entfernt sich die Fläche spätestens über den Sicherheits-Timer. */
export const INTRO_MS = 1100;
export const INTRO_SAFETY_MS = 2500;

// Bildmarke A aus design/logo/a-app-icon.svg (Farben des App-Icons, wie im Startbild), Ausschnitt = MARK_BOX.
const LINE = 'M320 512H404L452 400L528 640L580 512H704';
const STROKE = 'fill="none" stroke-width="56" stroke-linecap="round" stroke-linejoin="round"';
const MARK =
	'<g fill="#f97d14"><rect x="168" y="412" width="56" height="200" rx="22"/><rect x="232" y="352" width="88" height="320" rx="28"/>' +
	'<rect x="704" y="352" width="88" height="320" rx="28"/><rect x="800" y="412" width="56" height="200" rx="22"/></g>' +
	`<path d="${LINE}" stroke="#f7f7f7" ${STROKE}/>` +
	`<path class="r" d="${LINE}" stroke="#f97d14" pathLength="100" stroke-dasharray="22 200" ${STROKE}/>`;

export const INTRO_STYLE =
	`#${INTRO_ID}{display:none}` +
	`[data-intro] #${INTRO_ID}{display:flex;position:fixed;inset:0;z-index:2147483000;align-items:center;justify-content:center;background:#141413;opacity:0;animation:tl-intro-out .3s ease-in .8s backwards}` +
	`#${INTRO_ID} svg{width:30vmin;overflow:visible;transform:scale(.92);animation:tl-intro-mark 1.1s linear backwards}` +
	`#${INTRO_ID} .r{stroke-dashoffset:-100;animation:tl-intro-run .52s cubic-bezier(.45,0,.25,1) .1s backwards}` +
	'@keyframes tl-intro-out{from{opacity:1}to{opacity:0}}' +
	'@keyframes tl-intro-mark{0%,43%{transform:scale(1);animation-timing-function:cubic-bezier(.3,0,.3,1)}57%{transform:scale(1.07);animation-timing-function:cubic-bezier(.3,0,.3,1)}71%{transform:scale(1);animation-timing-function:ease-in}100%{transform:scale(.92)}}' +
	'@keyframes tl-intro-run{from{stroke-dashoffset:22}to{stroke-dashoffset:-100}}' +
	`@media (prefers-reduced-motion:reduce){[data-intro] #${INTRO_ID}{animation:tl-intro-out .25s linear .3s backwards}#${INTRO_ID} svg,#${INTRO_ID} .r{animation:none}#${INTRO_ID} svg{transform:none}}`;

/** Im <head>: entscheidet vor dem ersten Rendern, ob die Animation läuft (Attribut data-intro am <html>). */
export const INTRO_HEAD = `(function(w,d){try{var s=w.sessionStorage;if((w.matchMedia('(display-mode: standalone)').matches||w.navigator.standalone===true)&&!s.getItem('${INTRO_KEY}')){s.setItem('${INTRO_KEY}','1');d.documentElement.setAttribute('data-intro','')}}catch(e){}})(window,document)`;

/** Im <body>: die Fläche und das Aufräumen (nach dem Ausblenden, beim Antippen, spätestens nach INTRO_SAFETY_MS). */
export const INTRO_BODY =
	`<div id="${INTRO_ID}" aria-hidden="true"><svg viewBox="168 352 688 320">${MARK}</svg></div>` +
	`<script>(function(d){var e=d.getElementById('${INTRO_ID}'),h=d.documentElement;function x(){e&&e.remove();e=null;h.removeAttribute('data-intro')}if(!h.hasAttribute('data-intro'))return x();e.addEventListener('animationend',function(v){v.animationName=="tl-intro-out"&&x()});e.addEventListener('pointerdown',x);setTimeout(x,${INTRO_SAFETY_MS})})(document)</script>`;
