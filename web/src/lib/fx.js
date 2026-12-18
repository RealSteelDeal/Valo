// Funken und Konfetti (Lukas 18. 12. 2026): eigene Datei, damit sie erst mit der Einheit laden (Budget Erstaufruf).
import { reducedMotion, play, glowOnce, EASE_OUT, POP_MS } from './motion.js';

/**
 * B2 d mit Funken (Lukas 18. 12. 2026): Bestwert-Satz. Pokal wächst 0,6 → 1 (300 ms), aus dem Knopf springen Funken
 * (`sparks`), der Knopf leuchtet in --record (700 ms). Für den Moment `bestwert`; reduziert nur ein kurzer Schein.
 * Gibt die Dauer zurück.
 */
export const RECORD_MS = 700;
export function recordShine(el, icon) {
	if (!el) return 0;
	if (reducedMotion() || typeof el.animate !== 'function') { glowOnce(el, { tone: 'record', ms: 400 }); return 400; }
	play(icon, [{ transform: 'scale(0.6)', opacity: 0.5 }, { transform: 'scale(1)', opacity: 1 }], { duration: POP_MS, easing: EASE_OUT });
	sparks(el, { glow: false });
	glowOnce(el, { tone: 'record', ms: RECORD_MS });
	return RECORD_MS;
}

/**
 * Funken (Bereich fertig, Ziel am Timer, Bestwert; Lukas 18. 12. 2026, Vorschlag 3): 14 Funken springen einmal aus der
 * Mitte des Elements nach außen und verblassen, dazu eine Welle in --success (620 ms). Nur Weg und Ausblenden, kein
 * Blinken (Prinzip 11). Reduziert: nur ein kurzer grüner Schein. Gibt die Dauer zurück.
 */
export const SPARK_MS = 620;
const SPARK_TONES = ['var(--success)', 'var(--record)', 'var(--primary)', 'var(--foreground)'];
export function sparks(el, { n = 14, glow = true } = {}) {
	if (!el) return 0;
	if (reducedMotion() || typeof el.animate !== 'function') { if (glow) glowOnce(el, { tone: 'ok', ms: 400 }); return glow ? 400 : 0; }
	const doc = el.ownerDocument;
	const layer = doc.createElement('span');
	layer.className = "tl-sparks";
	layer.setAttribute('aria-hidden', 'true');
	el.classList.add("tl-fxhost");
	el.append(layer);
	const r = Math.max(14, Math.min(120, (el.offsetWidth || 52) / 2));
	const wave = doc.createElement('span');
	wave.className = "tl-spark-wave";
	Object.assign(wave.style, { left: `${-r}px`, top: `${-r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
	layer.append(wave);
	play(wave, [{ opacity: 0.8, transform: 'scale(0.7)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 520, easing: EASE_OUT, fill: 'backwards' });
	for (let i = 0; i < n; i++) {
		const k = doc.createElement('i');
		k.className = "tl-spark";
		k.style.background = SPARK_TONES[i % SPARK_TONES.length];
		layer.append(k);
		const a = (i * 360) / n + (i % 2 ? 8 : 0);
		play(k, [
			{ opacity: 1, transform: `rotate(${a}deg) translateY(${-(r * 0.85)}px) scaleY(1.5)` },
			{ opacity: 0, transform: `rotate(${a}deg) translateY(${-(r * 0.85 + 32)}px) scaleY(0.3)` }
		], { duration: SPARK_MS, easing: EASE_OUT, fill: 'backwards' });
	}
	setTimeout(() => { layer.remove(); if (!el.querySelector?.(':scope > .tl-fxclip, :scope > .tl-sparks')) el.classList.remove("tl-fxhost"); }, SPARK_MS + 80);
	return SPARK_MS;
}

/**
 * Konfetti bei „Einheit fertig“ (Lukas 18. 12. 2026, Vorschlag 2; Revision von C1 d/Paket 3, die Konfetti ausschlossen):
 * einmal 44 Stücke in Valo-Farben fallen über den Bildschirm (1,3–1,9 s), danach weg. Nur Weg und Ausblenden, kein
 * Blinken. Reduziert bzw. ohne Web Animations: nichts. Gibt die Dauer zurück.
 */
export const CONFETTI_MS = 2200;
const CONFETTI_TONES = ['var(--primary)', 'var(--record)', 'var(--foreground)', 'var(--success)', 'var(--primary-ink)'];
export function confetti(doc = globalThis.document, { n = 44, seed = 7 } = {}) {
	if (!doc?.body || reducedMotion()) return 0;
	const layer = doc.createElement('div');
	layer.className = "tl-confetti";
	layer.setAttribute('aria-hidden', 'true');
	if (typeof layer.animate !== 'function') return 0;
	doc.body.append(layer);
	let x = seed;
	const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
	const h = (doc.defaultView?.innerHeight || 844) + 40;
	for (let i = 0; i < n; i++) {
		const k = doc.createElement('i');
		k.className = i % 3 ? "tl-confetto" : "tl-confetto tl-confetto--round";
		k.style.left = `${(4 + rnd() * 92).toFixed(1)}%`;
		k.style.background = CONFETTI_TONES[i % CONFETTI_TONES.length];
		layer.append(k);
		const dx = Math.round((rnd() - 0.5) * 140), rot = Math.round((rnd() - 0.5) * 900);
		play(k, [
			{ opacity: 1, transform: 'translate(0, 0) rotate(0deg)' },
			{ opacity: 1, transform: `translate(${dx * 0.8}px, ${h * 0.8}px) rotate(${rot * 0.8}deg)`, offset: 0.8 },
			{ opacity: 0, transform: `translate(${dx}px, ${h}px) rotate(${rot}deg)` }
		], { duration: 1300 + Math.round(rnd() * 600), delay: Math.round(rnd() * 260), easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)', fill: 'backwards' });
	}
	setTimeout(() => layer.remove(), CONFETTI_MS + 100);
	return CONFETTI_MS;
}
