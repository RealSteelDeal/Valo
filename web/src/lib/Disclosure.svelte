<!--
	Aufklapp-Bereich (details/summary). Chevron rechts wie in iOS-Listen: Er zeigt nach unten und dreht sich
	beim Öffnen, damit man sieht, dass sich die Zeile aufklappen lässt. Die ganze Zeile ist tippbar.
	summary: Text oder Snippet; trail: optionaler Zusatz vor dem Chevron (z. B. „Ändern“).
	variant: 'default' (fett, Textfarbe) oder 'info' (Erklärung, 14 px in --sup).
-->
<script>
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	import { play, reducedMotion } from './motion.js';

	let { summary, trail, children, open = $bindable(), variant = 'default', class: cls = '', ontoggle = undefined, ...rest } = $props();
	let el = $state();
	let closing = null;

	// A3 b: Inhalt blendet beim Öffnen mit 10 px Weg ein (220 ms), beim Schließen aus (150 ms), dann erst zu.
	// Reduziert: nur Deckkraft. Ohne Web Animations sofort wie bisher.
	const parts = () => [...(el?.children ?? [])].filter((c) => c.tagName !== 'SUMMARY');
	function toggled(e) {
		ontoggle?.(e);
		if (!el?.open || closing) return;
		const dy = reducedMotion() ? 0 : -10;
		for (const c of parts()) play(c, [{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
	}
	function clicked(e) {
		if (!el?.open || closing) return;
		const runs = parts().map((c) => play(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' })).filter(Boolean);
		if (!runs.length) return;
		e.preventDefault();
		closing = Promise.all(runs.map((r) => r.finished.catch(() => {}))).then(() => {
			open = false;
			if (el) el.open = false;
			for (const r of runs) r.cancel();
			closing = null;
		});
	}
</script>

<details {...rest} bind:this={el} class={['disclosure', cls]} data-variant={variant} bind:open ontoggle={toggled}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (summary ist selbst bedienbar; Enter/Leertaste lösen click aus) -->
	<summary onclick={clicked}>
		<span class="dc-label">{#if typeof summary === 'function'}{@render summary()}{:else}{summary}{/if}</span>
		{#if trail}{@render trail()}{/if}
		<ChevronDown class="dc-chev" aria-hidden="true" />
	</summary>
	{@render children?.()}
</details>

<style>
	summary {
		list-style: none;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: var(--dc-min, 44px);
		font-weight: 600;
		font-size: var(--dc-size, inherit);
		color: var(--ink);
		cursor: pointer;
		border-radius: var(--radius-control);
		-webkit-user-select: none;
		user-select: none;
	}
	summary::-webkit-details-marker { display: none; }
	summary::marker { content: ''; }
	summary:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
	[data-variant='info'] > summary { font-size: var(--dc-size, 14px); color: var(--info-ink); }
	.dc-label { flex: 1; min-width: 0; }
	summary :global(.dc-chev) {
		flex: none;
		width: 20px;
		height: 20px;
		color: var(--info-ink);
		transition: transform 200ms var(--ease-out);
	}
	details[open] > summary :global(.dc-chev) { transform: rotate(180deg); }
	@media (hover: hover) and (pointer: fine) {
		summary:hover .dc-label { text-decoration: underline; text-underline-offset: 3px; }
	}
	@media (prefers-reduced-motion: reduce) {
		summary :global(.dc-chev) { transition: none; }
	}
</style>
