<script>
	// Hinweis unten am Bildschirm, optional mit „Rückgängig“. Statt Rückfragen: erst handeln, dann
	// eine Frist, es zurückzunehmen (Muster M-01: 5 s, nach dem Erfassen eines Satzes bis zur nächsten Handlung, höchstens
	// 30 s; nach Uhrzeit, toaster() in toast.svelte.js). Der Restzeit-Balken läuft über toast.ms und beginnt bei toast.at.
	// Ist ein Sheet offen, steht der Hinweis über dessen Oberkante, damit er keinen Knopf im Sheet verdeckt
	// (z. B. „Einheit verwerfen“ in der Steuerung); „Rückgängig“ bleibt dabei bedienbar.
	import { fade } from 'svelte/transition';
	import { backOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import Trophy from '@lucide/svelte/icons/trophy';

	/** toast: { text, undo?, action?: { label, withUndo? }, tone?: 'record' } | null (action ersetzt „Rückgängig“ durch einen eigenen Knopf, onaction;
	 *  mit withUndo stehen beide, z. B. „Kopie angelegt · Umbenennen · Rückgängig“ (L-S03);
	 *  tone 'record' = Bestwert (Erfolge D2, Animationen M2): Fläche --record mit Schrift --on-record und Pokal);
	 *  up: über ein Panel am unteren Rand angehoben; bottom: Abstand in px über dem Safe-Area-Rand;
	 *  top: px ab oberem Rand – der Hinweis steht oben, z. B. wenn er unten den nächsten Knopf verdecken würde. */
	let { toast = null, up = false, bottom = 84, top = null, onundo, onaction } = $props();

	// Restzeit-Balken: Dauer der Frist und bereits verstrichene Zeit (beim Zurückkommen aus dem Hintergrund)
	const undoMs = $derived(Number(toast?.ms) > 0 ? toast.ms : 5000);
	const undoDelay = $derived(toast?.at ? -Math.min(undoMs, Math.max(0, Date.now() - toast.at)) : 0);

	// b13 (28. 12. 2026): Der Hinweis klappt vom Bildschirmrand her auf, an dem er steht
	const grow = (_node, { up: top }) => ({
		duration: prefersReducedMotion.current ? 0 : 380,
		easing: backOut,
		css: (t) => `transform: perspective(600px) scale(${0.72 + 0.28 * t}) rotateX(${(1 - t) * (top ? 38 : -38)}deg); opacity: ${Math.min(1, t * 1.6)}; transform-origin: 50% ${top ? 0 : 100}%`
	});

	let lift = $state(null); // Abstand vom unteren Rand bis über das offene Sheet, sonst null
	let height = $state(0);
	$effect(() => {
		if (!toast) return;
		let id = 0;
		// Folgt dem Sheet auch beim Ein-/Ausblenden und Ziehen. Gemessen wird nur, solange ein Sheet offen ist
		// (Code-Review 23. 12. 2026, BAUST-08): Vorher lief die Messung jeden Frame, bei der 30-s-Frist nach einem Satz
		// also bis zu 30 s lang, auch ohne Sheet. Ein MutationObserver meldet, wenn eines aufgeht.
		const tick = () => {
			const sheet = document.querySelector('[data-slot="sheet-content"][data-state="open"]');
			if (!sheet) {
				lift = null;
				id = 0;
				return;
			}
			const top = sheet.getBoundingClientRect().top;
			lift = top < innerHeight ? Math.round(innerHeight - top + 8) : null;
			id = requestAnimationFrame(tick);
		};
		const start = () => { if (!id) tick(); };
		const mo = new MutationObserver(start);
		mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
		start();
		return () => {
			mo.disconnect();
			cancelAnimationFrame(id);
		};
	});
</script>

{#if toast}
	{@const atTop = top != null && lift == null}
	<div class="toast" class:record={toast.tone === 'record'} class:up={up && lift == null && !atTop} class:over={lift != null} class:attop={atTop} role="status" data-undo-toast bind:offsetHeight={height} style:--toast-bottom="{bottom}px" style:--toast-top={atTop ? `${top}px` : undefined} style:--toast-lift={lift != null ? `${lift}px` : undefined} style:--toast-h="{height}px" style:--undo-ms="{undoMs}ms" style:--undo-delay="{undoDelay}ms" in:grow={{ up: atTop }} out:fade={{ duration: 150 }}>
		{#if toast.tone === 'record'}<Trophy class="trophy" size={18} aria-hidden="true" />{/if}
		<span>{toast.text}</span>
		<!-- E9 b: Restzeit für „Rückgängig“ (Frist des Hinweises, linear, scaleX); ein neuer Hinweis beginnt von vorn -->
		{#if toast.undo || toast.action}{#key toast}<i class="left" aria-hidden="true"></i>{/key}{/if}
		{#if toast.action}<button onclick={() => onaction?.()}>{toast.action.label}</button>{/if}
		{#if toast.undo && (!toast.action || toast.action.withUndo)}<button onclick={() => onundo?.()}>Rückgängig</button>{/if}
	</div>
{/if}

<style>
	.toast {
		position: fixed; left: calc(16px + var(--nav-w, 0px)); right: 16px; bottom: calc(var(--toast-bottom) + var(--banner-lift, 0px) + env(safe-area-inset-bottom)); z-index: 60; /* über der Hinweisleiste (AppBanner) */
		max-width: 560px; margin: 0 auto;
		display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 14px; border-radius: var(--card-radius);
		background: var(--foreground); color: var(--background); box-shadow: 0 8px 24px var(--shadow-strong); font-size: var(--fs-base);
		transition: translate 200ms var(--ease-out);
		/* Ein offenes Sheet (bits-ui Dialog) setzt am body pointer-events: none; „Rückgängig“ muss trotzdem gehen. */
		pointer-events: auto;
	}
	/* über der Oberkante des offenen Sheets, aber nie unter die Statusleiste (sehr hohes Sheet: dann über dessen Titel) */
	.toast.over { bottom: min(var(--toast-lift), calc(100dvh - env(safe-area-inset-top) - 8px - var(--toast-h))); }
	/* über dem Pausen-Panel der Einheit, gleiche Bewegung wie das Panel (222 − 84 px) */
	.toast.attop { bottom: auto; top: var(--toast-top); }
	.toast.up { translate: 0 -138px; transition-duration: 300ms; transition-timing-function: var(--ease-sheet); }
	@media (min-width: 1024px) { .toast { left: var(--float-left, 16px); max-width: var(--float-w, 560px); margin: 0 auto 0 var(--float-margin, auto); } }
	.toast span { flex: 1; min-width: 0; }
	/* Gegenfarbe des Hinweises statt --primary: Orange hat auf der Umkehrfläche nur etwa 2,5 : 1 (themeColor.test.js) */
	.toast { overflow: hidden; }
	.left { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--background); transform-origin: left center; animation: undo-left var(--undo-ms, 5s) linear var(--undo-delay, 0ms) both; }
	@keyframes undo-left { from { transform: scaleX(1); } to { transform: scaleX(0); } }
	.toast button { flex: none; background: transparent; color: var(--background); border: 0; font-weight: 700; min-height: 44px; text-decoration: underline; text-underline-offset: 3px; }
	/* Bestwert: Goldfläche mit eigener Schriftfarbe (Vierer-Rolle --record); Restzeit und Knopf in derselben Schrift */
	.toast.record { background: var(--record); color: var(--on-record); }
	.toast.record .left { background: var(--on-record); }
	.toast.record button { color: var(--on-record); }
	.toast :global(.trophy) { flex: none; }
	@media (prefers-reduced-motion: reduce) {
		.toast, .toast.up { transition: none; }
		/* Restzeit bleibt: sie ist Information (wie lange „Rückgängig“ noch geht), kein Schmuck (E9 b reduziert gleich) */
		.left { animation-timing-function: linear; }
	}
</style>
