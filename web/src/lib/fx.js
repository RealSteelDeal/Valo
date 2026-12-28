// Funken und Konfetti (Lukas 18. 12. 2026): eigene Datei, damit sie erst mit der Einheit laden (Budget Erstaufruf).
import { reducedMotion, play, glowOnce, drawIcon, EASE_OUT, POP_MS } from './motion.js';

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

/**
 * b3 (28. 12. 2026, ersetzt B1 c): Der erfasste Satz dreht sich vom Wert auf den Haken um (340 ms), zeigt ihn kurz und
 * gibt dann den Wert wieder frei. Nur ein Blatt über dem Knopf: Zustand, Name und Maße des Knopfs stehen sofort wie am
 * Ende. Wird der Satz währenddessen zurückgenommen, verschwindet das Blatt. Gibt die Dauer des Umdrehens zurück.
 */
export const FLIP_MS = 340;
const FLIP_HOLD = 420;
const FLIP_OUT = 220;
export function flipSet(btn) {
	if (!btn || reducedMotion() || typeof btn.animate !== 'function') return 0;
	btn.querySelector(':scope > .tl-flip')?.remove();
	const doc = btn.ownerDocument;
	const make = (cls) => { const e = doc.createElement('span'); e.className = cls; return e; };
	const wrap = make("tl-flip"), leaf = make('leaf'), front = make('front'), rear = make('rear');
	wrap.setAttribute('aria-hidden', 'true');
	front.textContent = btn.querySelector('.sv')?.textContent.trim() ?? '';
	const icon = btn.querySelector('svg.setok')?.cloneNode(true);
	if (icon) rear.append(icon);
	leaf.append(front, rear);
	wrap.append(leaf);
	btn.append(wrap);
	const mo = new MutationObserver(() => { if (btn.getAttribute('aria-pressed') !== 'true') end(); });
	const end = () => { mo.disconnect(); wrap.remove(); };
	mo.observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
	drawIcon(icon, { ms: 200, delay: 180 });
	play(leaf, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(196deg)', offset: 0.72 }, { transform: 'rotateX(180deg)' }], { duration: FLIP_MS, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'forwards' });
	const out = play(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: FLIP_OUT, delay: FLIP_MS + FLIP_HOLD, fill: 'forwards' });
	if (out) out.finished.then(end, end); else end();
	return FLIP_MS;
}

/** b8: Medaille bzw. Haken dreht sich wie eine geworfene Münze herein und landet (1,3 s). Reduziert: 0. */
export const COIN_MS = 1300;
export function coinIn(el) {
	if (!el || reducedMotion()) return 0;
	return play(el, [
		{ transform: 'perspective(500px) translateY(-46px) rotateY(-900deg) scale(.5)', opacity: 0 },
		{ opacity: 1, offset: 0.25 },
		{ transform: 'perspective(500px) translateY(0) rotateY(18deg) scale(1.06)', opacity: 1, offset: 0.82 },
		{ transform: 'perspective(500px) translateY(0) rotateY(0deg) scale(1)', opacity: 1 }
	], { duration: COIN_MS, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' }) ? COIN_MS : 0;
}

/** b9: Vorder- und Rückansicht der Körperkarte drehen sich gegenläufig herein, sobald sie zu sehen sind (einmal). */
export function turnFigures(node) {
	if (reducedMotion() || typeof IntersectionObserver !== 'function') return {};
	const io = new IntersectionObserver((list) => {
		if (!list.some((e) => e.isIntersecting)) return;
		io.disconnect();
		[...node.querySelectorAll('figure')].forEach((f, i) => {
			const at = (deg, more) => ({ transform: `perspective(600px) rotateY(${i ? -deg : deg}deg)`, ...more });
			play(f, [at(180, { opacity: 0.2 }), at(-14, { opacity: 1, offset: 0.75 }), at(0, { opacity: 1 })], { duration: 950, delay: i * 140, easing: EASE_OUT, fill: 'backwards' });
		});
	}, { threshold: 0.4 });
	io.observe(node);
	return { destroy: () => io.disconnect() };
}

/** b10: Die ersten Fotos fächern vom ersten Platz aus wie ein Stapel Abzüge auf (einmal beim Erscheinen der Liste). */
export const FAN_MAX = 6;
export function fanOut(node) {
	const tiles = reducedMotion() ? [] : [...node.querySelectorAll('.tile:not(.add)')].slice(0, FAN_MAX);
	if (tiles.length < 2) return {};
	const rects = tiles.map((t) => t.getBoundingClientRect());
	tiles.forEach((t, i) => {
		const zIndex = 9 - i;
		play(t, [
			{ transform: `perspective(900px) translate(${rects[0].left - rects[i].left + i * 4}px, ${rects[0].top - rects[i].top + i * 3}px) rotate(${(i % 2 ? 1 : -1) * (3 + i)}deg) rotateY(-24deg)`, zIndex },
			{ transform: 'perspective(900px) translate(0px, 0px) rotate(0deg) rotateY(0deg)', zIndex }
		], { duration: 620, delay: 120 + i * 60, easing: 'cubic-bezier(.3, 1.2, .4, 1)', fill: 'backwards' });
	});
	return {};
}
