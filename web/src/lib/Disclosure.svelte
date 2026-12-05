<!--
	Aufklapp-Bereich (details/summary). Chevron rechts wie in iOS-Listen: Er zeigt nach unten und dreht sich
	beim Öffnen, damit man sieht, dass sich die Zeile aufklappen lässt. Die ganze Zeile ist tippbar.
	summary: Text oder Snippet; trail: optionaler Zusatz vor dem Chevron (z. B. „Ändern“).
	variant: 'default' (fett, Textfarbe) oder 'info' (Erklärung, 14 px in --sup).
-->
<script>
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let { summary, trail, children, open = $bindable(), variant = 'default', class: cls = '', ...rest } = $props();
</script>

<details {...rest} class={['disclosure', cls]} data-variant={variant} bind:open>
	<summary>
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
