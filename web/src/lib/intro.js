// Startanimation „Glut“ (13. 12. 2026, Wahl des Nutzers: zuerst Variante A „Puls“ aus drei Vorschlägen, dann daraus
// „Glut“ aus drei Verfeinerungen mit Licht, Schatten, Namen und Ladezeile). Steht wörtlich in src/app.html: INTRO_STYLE
// und INTRO_HEAD im <head> nach dem Startskript der Darstellung, INTRO_BODY im <body> nach %sveltekit.body% (außerhalb
// des Svelte-Ziels, die App fasst es nie an). Reines CSS mit zwei kleinen Skripten, wartet auf nichts: die App lädt und
// rendert darunter.
//
// Ablauf: Das Bild beginnt genau wie das statische iOS-Startbild (scripts/brand.mjs: Studio dunkel #141413, Bildmarke A
// mittig mit 30 % der kurzen Kante), damit nichts springt. Dann blenden feste Ebenen ein: Vignette, Schatten unter der
// Marke, Scheiben mit Tiefe und Lichtkante. Ein glühender Puls mit Lichtschweif läuft einmal durch die Linie (120–740 ms),
// die Scheiben leuchten auf, wo er ein- und austritt, die Marke schlägt einmal, ein warmer Schein bleibt dahinter.
// Darunter steigt die Wortmarke VALO auf, darunter die Ladezeile: sie nennt, was die App gerade wirklich tut
// (`introTrack`: Anmeldung prüfen, Daten abgleichen, Plan für heute laden; ohne offenen Schritt „Bereit“), der Balken
// darunter wächst mit jedem erledigten Schritt. Jeder gemeldete Schritt steht der Reihe nach (INTRO_STEP) mindestens
// INTRO_READ_MS da und steigt beim Wechsel auf, auch wenn die App schneller fertig ist (14. 12. 2026: beim Start aus dem
// Cache waren alle Schritte vorbei, bevor die Zeile lesbar war, am iPhone stand nur „Bereit“). Die Fläche bleibt im Endbild stehen, bis die App bereit ist (14. 12. 2026,
// Wahl des Nutzers: vorher fest 1,7 s, die Schritte huschten nur vorbei): frühestens nach INTRO_MIN_MS, jeder Text
// mindestens INTRO_READ_MS lesbar, spätestens nach INTRO_MAX_MS; dann blendet sie aus (350 ms) und wird entfernt.
// „Bereit“ heißt: kein Schritt offen und das Layout hat seine Start-Schritte gemeldet (`introBooted`). Antippen
// überspringt. Solange sie steht, ist theme-color (Statusleiste) #141413 wie das Startbild, danach wieder die der
// Darstellung. „Bewegung reduzieren“: alles steht im Endbild still, nur die Fläche blendet aus (250 ms).
//
// Nur beim Kaltstart der installierten Web-App: Anzeige als eigenständige App (display-mode standalone bzw.
// navigator.standalone unter iOS) und einmal je Sitzung (sessionStorage, übersteht Neuladen nach einem Update, ein
// neuer Start beginnt eine neue Sitzung). Im Browser-Tab nie.
//
// iPhone-App (29. 12. 2026, Lukas): genauso, erkannt am Nachrichtenkanal INTRO_BRIDGE, den MainViewController.swift
// anlegt. iOS nimmt sein Startbild weg, bevor die WebView etwas gezeichnet hat; deshalb liegt dort dasselbe Bild
// darüber, bis die Seite „shown“ meldet. Die App nimmt es dann weg und ruft window.__tlIntroGo; bis dahin steht die
// Animation in ihrem ersten Bild (data-intro-wait). Los geht es erst, wenn zwei Bilder zügig aufeinander folgen: Beim
// Start rechnet die App noch, und der Puls durch die Linie liefe sonst ungesehen ab (gemessen im Simulator). „done“ zu
// Beginn des Ausblendens gibt die Statusleiste (hell auf dem dunklen Bild) zurück, immer nach „shown“.
// Regeln wie überall (CLAUDE.md „Bewegung“): nur transform, opacity, stroke-dashoffset, einmalig, `backwards`; Licht und
// Schatten sind feste Ebenen, die nur ein- und ausblenden.
// Test: tests/unit/intro.test.js (gleich mit app.html, vm, Bewegungsregeln), tests/e2e/intro.spec.js.

export const INTRO_ID = 'tl-intro';
/** Schlüssel in sessionStorage: gesetzt, sobald die Animation in dieser Sitzung einmal gezeigt wurde. */
export const INTRO_KEY = 'tl-intro';
/** Frühestes Ausblenden in ms (die Bewegung des Endbilds ist dann fertig). */
export const INTRO_MIN_MS = 1350;
/** So lange bleibt jeder Text der Ladezeile mindestens stehen (G). */
export const INTRO_READ_MS = 500;
/** Ab hier wechselt die Ladezeile (sie blendet nach 300 ms ein und ist dann lesbar). */
export const INTRO_SHOW_MS = 450;
/** Spätestes Ausblenden, auch wenn noch ein Schritt läuft (G); die App lädt darunter weiter. */
export const INTRO_MAX_MS = 4000;
/** Dauer des Ausblendens; danach entfernt ein Timer die Fläche, falls animationend ausbleibt. */
export const INTRO_OUT_MS = 350;

/** Nachrichtenkanal der iPhone-App (WKScriptMessageHandler in MainViewController.swift): „shown“, „done“. */
export const INTRO_BRIDGE = 'valoIntro';
/** So lange wartet die Animation höchstens auf __tlIntroGo der iPhone-App (G). */
export const INTRO_WAIT_MS = 8000;
/**
 * 1 % der Bezugskante in der iPhone-App: Ihr Startbild ist ein Quadrat, das den Bildschirm füllt (LaunchScreen,
 * IOS_SPLASH in scripts/brand/assets.mjs, am iPhone 12 bemessen); das Zeichen richtet sich dort nach der langen Kante.
 */
export const INTRO_NATIVE_U = 'max(.46209vw,.46209vh)';

/** Text der Ladezeile, bis das Layout seine Start-Schritte gemeldet hat (zählt als offener Schritt), und am Ende. */
export const INTRO_LOADING = 'Wird geladen';
export const INTRO_READY = 'Bereit';
/** Schritte, die die App beim Start meldet (Layout: Anmeldung, Abgleich; Startseite: Plan). */
export const INTRO_STEP = { auth: 'Anmeldung prüfen', sync: 'Daten abgleichen', plan: 'Plan für heute laden' };

/** Meldet einen laufenden Schritt an die Ladezeile, solange `p` offen ist; ohne Startanimation wirkungslos. Gibt `p` zurück. */
export function introTrack(label, p) {
	const f = typeof window !== 'undefined' && window.__tlIntro;
	if (!f) return p;
	f(label, true);
	Promise.resolve(p).finally(() => f(label, false)).catch(() => {});
	return p;
}

/** Das Layout hat seine Start-Schritte gemeldet: ist keiner mehr offen, darf die Fläche ausblenden. */
export function introBooted() {
	const f = typeof window !== 'undefined' && window.__tlIntro;
	if (f) f(INTRO_LOADING, false);
}

// Bildmarke A aus design/logo/a-app-icon.svg (Farben des App-Icons, wie im Startbild), Ausschnitt = MARK_BOX. Die
// Linie endet gerade, mit 8 Einheiten Abstand zu den inneren Scheiben wie die Fuge zwischen den Scheiben (13. 12. 2026);
// der Puls läuft darunter und wird von den Scheiben verdeckt.
const LINE = 'M328 512H404L452 400L528 640L580 512H696';
const STROKE = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
const PLATES_L = '<rect x="168" y="412" width="56" height="200" rx="22"/><rect x="232" y="352" width="88" height="320" rx="28"/>';
const PLATES_R = '<rect x="704" y="352" width="88" height="320" rx="28"/><rect x="800" y="412" width="56" height="200" rx="22"/>';
const RUN = (cls, w, color, op) =>
	`<path class="r ${cls}" d="${LINE}" stroke="${color}" stroke-width="${w}"${op ? ` stroke-opacity="${op}"` : ''} pathLength="100" stroke-dasharray="22 200" ${STROKE}/>`;
const MARK =
	'<defs><linearGradient id="tl-intro-p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset=".45" stop-color="#f98a28"/><stop offset="1" stop-color="#c85a05"/></linearGradient>' +
	`<clipPath id="tl-intro-c">${PLATES_L}${PLATES_R}</clipPath></defs>` +
	// Startbild: flach, Linie mit Abstand zu den Scheiben
	`<path d="${LINE}" stroke="#f7f7f7" stroke-width="56" fill="none" stroke-linecap="butt" stroke-linejoin="round"/>` +
	// Puls mit Lichtschweif (drei Breiten), läuft unter den Scheiben heraus und wieder hinein
	RUN('r3', 170, '#f97d14', '.1') + RUN('r2', 110, '#f97d14', '.25') + RUN('r1', 56, '#ffd2a6') +
	`<g fill="#f97d14">${PLATES_L}${PLATES_R}</g>` +
	// Tiefe: Verlauf und Lichtkante oben, blendet nach dem ersten Bild ein
	`<g class="d"><g fill="url(#tl-intro-p)">${PLATES_L}${PLATES_R}</g><rect clip-path="url(#tl-intro-c)" x="168" y="352" width="688" height="26" fill="#fff" fill-opacity=".28"/></g>` +
	// Aufleuchten, wo der Puls ein- und austritt
	`<g class="fl" fill="#ffd9b0">${PLATES_L}</g><g class="fr" fill="#ffd9b0">${PLATES_R}</g>`;

const WORD =
	'<svg class="w" viewBox="0 -700 1850 700"><path fill="#f7f7f7" d="M166 -11 23 -687 22 -691Q22 -700 33 -700H162Q174 -700 175 -689L244 -249Q245 -245 247.0 -245.0Q249 -245 250 -249L317 -689Q318 -700 330 -700H455Q468 -700 465 -687L321 -11Q319 0 308 0H179Q168 0 166 -11ZM758 -11 742 -107Q742 -112 736 -112H609Q603 -112 603 -107L587 -11Q586 0 574 0H457Q444 0 447 -13L594 -689Q596 -700 607 -700H742Q753 -700 755 -689L901 -13L902 -9Q902 0 891 0H771Q759 0 758 -11ZM627 -221H717Q722 -221 721 -226L674 -499Q673 -502 671.0 -502.0Q669 -502 668 -499L623 -226Q623 -221 627 -221ZM979 -12V-688Q979 -693 982.5 -696.5Q986 -700 991 -700H1108Q1113 -700 1116.5 -696.5Q1120 -693 1120 -688V-126Q1120 -121 1125 -121H1335Q1340 -121 1343.5 -117.5Q1347 -114 1347 -109V-12Q1347 -7 1343.5 -3.5Q1340 0 1335 0H991Q986 0 982.5 -3.5Q979 -7 979 -12ZM1411 -190V-510Q1411 -600 1466.0 -654.0Q1521 -708 1613 -708Q1705 -708 1760.5 -654.0Q1816 -600 1816 -510V-190Q1816 -100 1760.5 -46.0Q1705 8 1613 8Q1521 8 1466.0 -46.0Q1411 -100 1411 -190ZM1675 -184V-516Q1675 -548 1658.0 -567.5Q1641 -587 1613 -587Q1585 -587 1568.5 -567.5Q1552 -548 1552 -516V-184Q1552 -152 1568.5 -132.5Q1585 -113 1613 -113Q1641 -113 1658.0 -132.5Q1675 -152 1675 -184Z"/></svg>';

const I = `#${INTRO_ID}`;
// Mitte und Maß wie das Startbild: iOS zeichnet es über den ganzen Bildschirm, die Web-App beginnt (Statusleiste
// „default“) erst unter der Statusleiste. INTRO_HEAD misst deshalb vor dem ersten Bild und setzt am <html>
// --tl-intro-dy (halbe Statusleiste nach oben) und --tl-intro-u (1 % der kurzen Bildschirmkante); ohne Messung gelten
// Mitte und vmin des Fensters.
const ABS = 'position:absolute;left:50%;top:calc(50% + var(--dy))';
const unit = (css) => css.replace(/(-?[\d.]+)vmin/g, (_, n) => `calc(${n}*var(--u))`);
export const INTRO_STYLE =
	`${I}{display:none;--u:var(--tl-intro-u,1vmin);--dy:var(--tl-intro-dy,0px)}html[data-intro]{background:#141413}` +
	unit(
	`[data-intro] ${I}{display:block;position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:#141413}[data-intro] ${I}.o{opacity:0;animation:tl-intro-out ${INTRO_OUT_MS / 1000}s ease-in backwards}` +
	`[data-intro-wait] ${I} *{animation-play-state:paused!important}` +
	`${I} .v{position:absolute;inset:0;background:radial-gradient(120% 70% at 50% 50%,#1f1d1a 0%,#141413 45%,#090909 100%);animation:tl-intro-in .4s ease-out backwards}` +
	`${I} .a{${ABS};width:92vmin;height:77vmin;margin:-38.5vmin 0 0 -46vmin;border-radius:50%;background:radial-gradient(closest-side,rgba(249,125,20,.45),transparent);opacity:.35;animation:tl-intro-amb 1.35s linear backwards}` +
	`${I} .s{${ABS};width:38vmin;height:7vmin;margin:8.5vmin 0 0 -19vmin;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.85),transparent);animation:tl-intro-in .3s ease-out backwards}` +
	`${I} .m{${ABS};width:30vmin;margin:-6.98vmin 0 0 -15vmin;display:block;overflow:visible;animation:tl-intro-mark 1.35s linear backwards}` +
	`${I} .r{stroke-dashoffset:-100;animation:tl-intro-run .62s cubic-bezier(.45,0,.25,1) .12s backwards}` +
	`${I} .d{animation:tl-intro-in .28s ease-out .04s backwards}` +
	`${I} .fl,${I} .fr{opacity:0}${I} .fl{animation:tl-intro-flash .42s ease-out .1s backwards}${I} .fr{animation:tl-intro-flash .52s ease-out .64s backwards}` +
	`${I} .w{${ABS};width:20vmin;height:7.57vmin;margin:11.8vmin 0 0 -10vmin;display:block;animation:tl-intro-up .42s cubic-bezier(.2,.8,.2,1) .38s backwards}` +
	`${I} .t{${ABS};width:60vmin;margin:24vmin 0 0 -30vmin;text-align:center;font:600 max(12px,3vmin)/1.4 system-ui,-apple-system,sans-serif;letter-spacing:.02em;color:#a3a39e;animation:tl-intro-in .3s ease-out .3s backwards}` +
	`${I} .k0,${I} .k1{display:inline-block}${I} .k0{animation:tl-intro-k0 .3s cubic-bezier(.2,.8,.2,1) backwards}${I} .k1{animation:tl-intro-k1 .3s cubic-bezier(.2,.8,.2,1) backwards}${I} .y{color:#f7f7f7}` +
	`${I} .b{display:block;width:24vmin;height:2px;margin:2vmin auto 0;border-radius:1px;background:#2e2e2b;overflow:hidden}` +
	`${I} .b i{display:block;height:100%;background:#f97d14;transform-origin:0 50%;transform:scaleX(.08);transition:transform .4s cubic-bezier(.3,0,.2,1)}` +
	'@keyframes tl-intro-out{from{opacity:1}to{opacity:0}}' +
	'@keyframes tl-intro-in{from{opacity:0}to{opacity:1}}' +
	'@keyframes tl-intro-up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}' +
	'@keyframes tl-intro-k0{from{opacity:0;transform:translateY(.7em)}to{opacity:1;transform:none}}' +
	'@keyframes tl-intro-k1{from{opacity:0;transform:translateY(.7em)}to{opacity:1;transform:none}}' +
	'@keyframes tl-intro-amb{0%,10%{opacity:0}45%{opacity:1}60%{opacity:.75}100%{opacity:.35}}' +
	'@keyframes tl-intro-mark{0%,46%{transform:scale(1);animation-timing-function:cubic-bezier(.3,0,.3,1)}56%{transform:scale(1.08);animation-timing-function:cubic-bezier(.3,0,.3,1)}72%,100%{transform:scale(1)}}' +
	'@keyframes tl-intro-run{from{stroke-dashoffset:22}to{stroke-dashoffset:-100}}' +
	'@keyframes tl-intro-flash{0%{opacity:0}25%{opacity:.85}100%{opacity:0}}' +
	`@media (prefers-reduced-motion:reduce){[data-intro] ${I}.o{animation:tl-intro-out .25s linear backwards}${I} *{animation:none!important;transition:none!important}}`
);

/**
 * Im <head>: entscheidet vor dem ersten Rendern, ob die Animation läuft (Attribut data-intro am <html>, Wert = bisherige
 * theme-color), färbt die Statusleiste wie das Startbild und misst Mitte und Maß des Startbilds (siehe ABS; in der
 * iPhone-App deckt die WebView den ganzen Bildschirm, dort genügt INTRO_NATIVE_U).
 */
export const INTRO_HEAD = `(function(w,d){try{var s=w.sessionStorage,h=d.documentElement,m=d.querySelector('meta[name=theme-color]'),n=w.webkit?.messageHandlers?.${INTRO_BRIDGE};if((n||w.matchMedia('(display-mode: standalone)').matches||w.navigator.standalone===true)&&!s.getItem('${INTRO_KEY}')){s.setItem('${INTRO_KEY}','1');h.setAttribute('data-intro',m?m.content:'');m&&(m.content='#141413');if(n){h.setAttribute('data-intro-wait','');h.style.setProperty('--tl-intro-u','${INTRO_NATIVE_U}');return}var S=w.screen,W=w.innerWidth,V=w.innerHeight,L=Math.max(S.width,S.height),K=Math.min(S.width,S.height),P=V>=W?[K,L]:[L,K];if(P[0]==W&&P[1]>=V&&P[1]-V<90){h.style.setProperty('--tl-intro-u',Math.min(W,P[1])/100+'px');h.style.setProperty('--tl-intro-dy',(V-P[1])/2+'px')}}}catch(e){}})(window,document)`;

/**
 * Im <body>: die Fläche, die Ladezeile (window.__tlIntro(text, an), über `introTrack`/`introBooted`), das Ausblenden
 * (Klasse `o`, siehe Ablauf) und das Aufräumen (nach dem Ausblenden bzw. INTRO_OUT_MS später, beim Antippen).
 * In der iPhone-App meldet der zweite Frame „shown“; Animation und Uhr laufen erst nach __tlIntroGo los (Funktionen v, U).
 */
export const INTRO_BODY =
	`<div id="${INTRO_ID}" aria-hidden="true"><div class="v"></div><div class="a"></div><div class="s"></div>` +
	`<svg class="m" viewBox="168 352 688 320">${MARK}</svg>${WORD}` +
	`<div class="t"><span>${INTRO_LOADING}</span><span class="b"><i></i></span></div></div>` +
	`<script>(function(w,d){var e=d.getElementById('${INTRO_ID}'),h=d.documentElement,t=e.querySelector('span'),b=e.querySelector('i'),a=['${INTRO_LOADING}'],O=${JSON.stringify(Object.values(INTRO_STEP))},L=[],p=-1,r=0,n=0,N=Date.now,s=N(),c=s+${INTRO_SHOW_MS},q,B=w.webkit?.messageHandlers?.${INTRO_BRIDGE},F=w.requestAnimationFrame,W=h.hasAttribute('data-intro-wait'),Z=0,D=0;function R(l){var i=O.indexOf(l);return i<0?9:i}function E(){D||(D=1,Z&&B.postMessage('done'))}function U(){if(!e||!W)return;W=0;h.removeAttribute('data-intro-wait');s=N();c=s+${INTRO_SHOW_MS};g()}function v(i,u){F(function(t){i<20&&!(t-u<50)?v(i+1,t):U()})}function x(){if(!e)return;var c=h.getAttribute('data-intro'),m=d.querySelector('meta[name=theme-color]');clearTimeout(q);e.remove();e=null;w.__tlIntro=w.__tlIntroGo=void 0;E();c&&m&&m.content=='#141413'&&(m.content=c);h.removeAttribute('data-intro');h.removeAttribute('data-intro-wait');h.style.removeProperty('--tl-intro-u');h.style.removeProperty('--tl-intro-dy')}function y(l,k){t.textContent=l;t.className='k'+(++n%2)+(r?' y':'');b.style.transform='scaleX('+(r?1:(p+1)/(L.length+1))+')';c=k+${INTRO_READ_MS};q=setTimeout(g,${INTRO_READ_MS})}function g(){if(!e||W||q<0)return;var k=N();clearTimeout(q);if(k<s+${INTRO_MAX_MS}){if(k<c){q=setTimeout(g,c-k);return}if(p<L.length-1&&(p<0||a.indexOf(L[p])<0))return y(L[++p],k);if(a.length){q=setTimeout(g,s+${INTRO_MAX_MS}-k);return}if(!r){r=1;return y('${INTRO_READY}',k)}if(k<s+${INTRO_MIN_MS}){q=setTimeout(g,s+${INTRO_MIN_MS}-k);return}}e.classList.add('o');E();q=-1;setTimeout(x,${INTRO_OUT_MS}+150)}B&&F(function(){F(function(){Z=1;B.postMessage('shown');D&&B.postMessage('done')})});if(!h.hasAttribute('data-intro'))return x();w.__tlIntro=function(l,o){var i=a.indexOf(l);if(o){if(i>=0)return;a.push(l);if(l!='${INTRO_LOADING}'&&L.indexOf(l)<0){for(var j=L.length;j>p+1&&R(L[j-1])>R(l);)j--;L.splice(j,0,l);r=0}}else{if(i<0)return;a.splice(i,1)}g()};e.addEventListener('animationend',function(k){k.target==e&&k.animationName=="tl-intro-out"&&x()});e.addEventListener('pointerdown',x);W?(w.__tlIntroGo=function(){v(0)},q=setTimeout(U,${INTRO_WAIT_MS})):g()})(window,document)</script>`;
