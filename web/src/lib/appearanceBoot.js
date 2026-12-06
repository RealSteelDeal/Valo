// Startskript der Darstellung (Redesign R3/R4, Konzept 15.3). Steht wörtlich als Inline-Skript in src/app.html vor
// %sveltekit.head% und läuft vor dem ersten Rendern, damit nichts aufblitzt – auch offline aus dem Service Worker
// (gleiche HTML-Datei). Es liest tl-appearance (Gerätedaten), löst „Automatisch“ über prefers-color-scheme auf,
// setzt data-theme/data-mode am <html> und die eine theme-color-Meta und folgt einem Systemwechsel live. Übergänge
// schaltet es nur bei einem Wechsel für einen Frame ab (data-theme-switching), beim Start ist noch nichts gemalt.
// Dazu fügt es den Cache der eigenen Farben ein (R5, siehe unten). Schnittstelle für die App: window.__tlAppearance = { set(mode, theme?) → aufgelöster Modus, pref() → gewählter Modus,
// theme() → gewähltes Theme }; nach jeder Änderung das Ereignis „tl-mode“ am window. Test: tests/unit/appearance.test.js
// (gleich mit app.html, vm, unter 1 KB).

/** theme-color je Theme und Modus = Hex von --background (Tabelle 4.3; Test gegen den Token-Generator). */
export const THEME_COLORS = {
	studio: { light: '#fcfcfc', dark: '#141413' },
	puls: { light: '#f6f6fb', dark: '#0c0d19' },
	klar: { light: '#f7f8fa', dark: '#0f1112' }
};

// Im Skript je Theme ein String „hellhex + dunkelhex“ ohne #, damit es unter 1 KB bleibt.
const packed = Object.entries(THEME_COLORS).map(([k, c]) => `${k}:'${c.light.slice(1) + c.dark.slice(1)}'`).join(',');

// Eigene Farben (R5): fertiger CSS-Text aus tl-appearance-css (Gerätedaten, erzeugt von lib/color.js beim Wählen) als
// <style id="tl-colors"> ohne @layer – gewinnt so gegen @layer tokens; das Skript rechnet nichts. Die Selektoren hängen an
// data-theme/data-mode, damit gilt auch ein Wechsel von Theme oder Modus ohne Neuladen.
export const COLORS_STYLE_ID = "tl-colors";
export const BOOT = `(function(w,d){var C={${packed}},h=d.documentElement,S='data-theme-switching',k='tl-appearance',l,a,q,m,t='studio',R=w.requestAnimationFrame,A=(k,v)=>h.setAttribute(k,v),y=d.createElement('style');y.id="${COLORS_STYLE_ID}";try{l=localStorage;y.textContent=l.getItem(k+'-css')||'';a=JSON.parse(l.getItem(k))}catch(e){}d.head.appendChild(y);try{q=w.matchMedia('(prefers-color-scheme: dark)')}catch(e){}function s(p,n){if(C.hasOwnProperty(n))t=n;m=p=='light'||p=='dark'?p:'auto';var r=m=='auto'?q?.matches?'dark':'light':m,x=d.querySelectorAll('meta[name=theme-color]'),i=x.length,z=h.hasAttribute('data-mode');z&&A(S,'');A('data-theme',t);A('data-mode',r);while(i-->1)x[i].remove();if(x=x[0])x.content='#'+C[t].substr(r<'e'?6:0,6),x.removeAttribute('media');z&&R(()=>R(()=>h.removeAttribute(S)));w.dispatchEvent(new Event('tl-mode'));return r}s(a?.mode,a?.theme);q?.addEventListener?.('change',()=>m=='auto'&&s(m));w.__tlAppearance={set:s,pref:()=>m,theme:()=>t}})(window,document)`;
