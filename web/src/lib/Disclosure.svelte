<!--
	Aufklapp-Bereich (details/summary). Chevron rechts wie in iOS-Listen: Er zeigt nach unten und dreht sich
	beim Öffnen, damit man sieht, dass sich die Zeile aufklappen lässt. Die ganze Zeile ist tippbar.
	summary: Text oder Snippet; trail: optionaler Zusatz vor dem Chevron (z. B. „Ändern“).
	variant: 'default' (fett, Textfarbe), 'info' (Erklärung, 14 px in --info-ink) oder 'teaser' (Akkordeon mit Stand,
	Verschlanken N8): title (bzw. summary) 16/600, darunter teaser (Text oder Snippet, Werte in <b>) in 13 px, höchstens
	2 Zeilen, keine Frage; optional icon (Lucide-Komponente) links und flags = [{ text, tone: 'avoid' | 'ask' }] –
	„Nie verstecken“-Inhalte nur mit Markierung im Teaser (N9), die nie abgeschnitten wird. Mehrere dürfen offen sein.
	Ein Anker auf die id (#id beim Laden oder später) und ein Feldfehler (invalid) im Inhalt öffnen den Bereich.
	Nie darin: Hauptaktion, Fehler, Rückfragen, Upload-Status. A3 b: Beim Öffnen von Hand blendet der Inhalt mit 10 px Weg
	ein (220 ms), die Höhe springt; Schließen sofort. Reduziert, beim Laden offen, per Anker und Feldfehler: sofort.
-->
<script>
	import { onMount } from 'svelte';
	import { EASE_OUT, play, reducedMotion } from './motion.js';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';

	let {
		summary, title, teaser, icon: Icon, flags = [], level, trail, children, open = $bindable(), variant = 'default',
		class: cls = '', id, ...rest
	} = $props();

	const isTeaser = $derived(variant === 'teaser');
	const heading = $derived(title ?? summary);

	let el = $state();
	let tapped = false; // nur ein Öffnen von Hand (Tipp, Enter/Leertaste, Feldfehler) blendet ein
	function toggled() {
		const run = tapped;
		tapped = false;
		if (!run || !el?.open || reducedMotion()) return;
		for (const c of el.children) {
			if (c.tagName !== 'SUMMARY') play(c, [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE_OUT });
		}
	}

	onMount(() => {
		if (!id) return;
		const check = () => { if (location.hash === `#${id}`) open = true; };
		check();
		addEventListener('hashchange', check);
		return () => removeEventListener('hashchange', check);
	});
</script>

{#snippet text(value)}{#if typeof value === 'function'}{@render value()}{:else}{value}{/if}{/snippet}

<details {...rest} {id} class={['disclosure', cls]} data-variant={variant} bind:this={el} bind:open ontoggle={toggled} oninvalidcapture={() => (open = true)}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (summary ist selbst bedienbar; Enter/Leertaste lösen click aus) -->
	<summary onclick={() => (tapped = true)}>
		{#if isTeaser}
			{#if Icon}<span class="dc-icon" aria-hidden="true"><Icon /></span>{/if}
			<span class="dc-body">
				<span class="dc-title" role={level ? 'heading' : undefined} aria-level={level}>{@render text(heading)}</span>
				{#if teaser}<span class="dc-teaser">{@render text(teaser)}</span>{/if}
				{#if flags.length}
					<span class="tl-flags">
						{#each flags as f (f.text)}
							<span class="tl-flag tl-flag--{f.tone === 'ask' ? 'ask' : 'avoid'}">
								{#if f.tone === 'ask'}<ShieldQuestionMark aria-hidden="true" />{:else}<ShieldExclamationPoint aria-hidden="true" />{/if}{f.text}
							</span>
						{/each}
					</span>
				{/if}
			</span>
		{:else}
			<span class="dc-label">{@render text(summary)}</span>
		{/if}
		{#if trail}{@render trail()}{/if}
		<ChevronDown class="dc-chev" aria-hidden="true" />
	</summary>
	{#if isTeaser}<div class="dc-content">{@render children?.()}</div>{:else}{@render children?.()}{/if}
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
		summary:hover .dc-label, summary:hover .dc-title { text-decoration: underline; text-underline-offset: 3px; }
	}
	@media (prefers-reduced-motion: reduce) {
		summary :global(.dc-chev) { transition: none; }
	}

	/* Akkordeon mit Teaser (N8): Zeile ≥ --acc-row-min als eigene Fläche; in .tl-acc ohne Rand, mit Trennlinie (app.css) */
	[data-variant='teaser'] {
		background: var(--card);
		border: var(--card-border-width) solid var(--line);
		border-radius: var(--card-radius);
		box-shadow: var(--card-shadow);
	}
	[data-variant='teaser'] > summary {
		min-height: var(--acc-row-min);
		gap: 12px;
		padding: 10px 14px;
		font-weight: 400;
		border-radius: var(--card-radius);
	}
	.dc-icon { flex: none; display: grid; place-items: center; width: 32px; color: var(--icon); }
	.dc-icon :global(svg) { width: var(--acc-icon); height: var(--acc-icon); }
	.dc-body { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.dc-title { margin: 0; font: var(--acc-title-font); color: var(--foreground); text-transform: none; letter-spacing: normal; font-stretch: normal; }
	.dc-teaser {
		font-size: var(--acc-teaser-size);
		line-height: 1.35;
		color: var(--muted-foreground);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	.dc-teaser :global(b) { font-weight: 700; color: var(--foreground); }
	.dc-content { padding: 0 14px 14px; }
</style>
