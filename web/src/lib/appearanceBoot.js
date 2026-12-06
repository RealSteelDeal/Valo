// Startskript der Darstellung (Redesign R3/R4, Konzept 15.3). Steht wörtlich als Inline-Skript in src/app.html vor
// %sveltekit.head% und läuft vor dem ersten Rendern, damit nichts aufblitzt – auch offline aus dem Service Worker
// (gleiche HTML-Datei). Es liest tl-appearance (Gerätedaten), löst „Automatisch“ über prefers-color-scheme auf,
// setzt data-theme/data-mode am <html> und die eine theme-color-Meta und folgt einem Systemwechsel live. Übergänge
// schaltet es nur bei einem Wechsel für einen Frame ab (data-theme-switching), beim Start ist noch nichts gemalt.
// Schnittstelle für die App: window.__tlAppearance = { set(mode, theme?) → aufgelöster Modus, pref() → gewählter Modus,
// theme() → gewähltes Theme }; nach jeder Änderung das Ereignis „tl-mode“ am window. Test: tests/unit/appearance.test.js
// (gleich mit app.html, vm, unter 1 KB).

/** theme-color je Theme und Modus = Hex von --background (Tabelle 4.3; Test gegen den Token-Generator). */
export const THEME_COLORS = {
	studio: { light: '#fcfcfc', dark: '#141413' },
	puls: { light: '#f6f6fb', dark: '#0c0d19' },
	klar: { light: '#f7f8fa', dark: '#0f1112' }
};

// Im Skript je Theme ein String „hellhex + dunkelhex“ ohne #, damit es unter 1 KB bleibt.
const packed = Object.fromEntries(Object.entries(THEME_COLORS).map(([k, c]) => [k, c.light.slice(1) + c.dark.slice(1)]));

export const BOOT = `(function(w,d){var C=${JSON.stringify(packed)},h=d.documentElement,S='data-theme-switching',a,q,m,t='studio',R=w.requestAnimationFrame;function A(k,v){h.setAttribute(k,v)}try{a=JSON.parse(localStorage.getItem('tl-appearance'))}catch(e){}a=a||{};try{q=w.matchMedia('(prefers-color-scheme: dark)')}catch(e){}function s(p,n){if(C.hasOwnProperty(n))t=n;m=p=='light'||p=='dark'?p:'auto';var r=m=='auto'?q&&q.matches?'dark':'light':m,x=d.querySelectorAll('meta[name=theme-color]'),i=x.length,z=h.hasAttribute('data-mode');z&&A(S,'');A('data-theme',t);A('data-mode',r);while(i-->1)x[i].remove();x[0]&&(x[0].setAttribute('content','#'+C[t].substr(r<'e'?6:0,6)),x[0].removeAttribute('media'));z&&R(function(){R(function(){h.removeAttribute(S)})});w.dispatchEvent(new Event('tl-mode'));return r}s(a.mode,a.theme);q&&q.addEventListener&&q.addEventListener('change',function(){m=='auto'&&s(m)});w.__tlAppearance={set:s,pref:function(){return m},theme:function(){return t}}})(window,document)`;
