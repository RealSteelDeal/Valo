<!--
	Hinweise des Plan-Checks als Liste: Icon, Titel, Text, rechts der Info-Knopf (WhySheet, „Warum: <Titel>“, N10); optional Aktion (volle Breite),
	Link und „Ausblenden“. Neutral: nur der Hinweis auf eine eigene Meiden-Angabe ist in --destructive.
-->
<script>
	import InfoButton from './InfoButton.svelte';
	import Info from '@lucide/svelte/icons/info';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Scale from '@lucide/svelte/icons/scale';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';

	let { items = [], onwhy, onaction = null, onhide = null } = $props();
	const ICONS = { info: Info, lightbulb: Lightbulb, 'heart-pulse': HeartPulse, scale: Scale, 'shield-exclamation-point': ShieldExclamationPoint, 'shield-question-mark': ShieldQuestionMark };
</script>

<ul class="ck">
	{#each items as it (it.key)}
		{@const Icon = ICONS[it.icon] || Info}
		<li class="ck-row" data-check={it.id}>
			<span class="ck-ico" class:avoid={it.id === 'avoid_tag'} aria-hidden="true"><Icon /></span>
			<div class="ck-body">
				<b class="ck-title">{it.title}</b>
				<p class="ck-text">{it.text}</p>
				{#if it.link}<a class="ck-link" href={it.link.href}>{it.link.label}<ChevronRight aria-hidden="true" /></a>{/if}
				{#if it.action && onaction}<button class="ck-act" onclick={() => onaction(it)}>{it.action.label}</button>{/if}
				{#if it.hideable && onhide}<button class="ck-hide" onclick={() => onhide(it)}>Ausblenden</button>{/if}
			</div>
			<InfoButton class="ck-why" label="Warum: {it.title}" onclick={() => onwhy?.(it)} />
		</li>
	{/each}
</ul>

<style>
	.ck { list-style: none; margin: 0; padding: 0; display: grid; }
	.ck-row { display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; column-gap: 10px; align-items: start; padding: 10px 0; border-top: 1px solid var(--border); }
	.ck-row:first-child { border-top: 0; }
	.ck-ico { padding-top: 2px; color: var(--info-ink); }
	.ck-ico :global(svg) { width: 20px; height: 20px; display: block; }
	.ck-ico.avoid { color: var(--destructive-ink); }
	.ck-body { display: grid; gap: 4px; min-width: 0; }
	.ck-title { font-size: var(--fs-base); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
	.ck-text { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); white-space: pre-line; overflow-wrap: anywhere; }
	.ck-link :global(svg) { width: 16px; height: 16px; flex: none; }
	.ck-link { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; width: fit-content; color: var(--info-ink); font-size: var(--fs-base); font-weight: 600; }
	.ck-act { width: 100%; margin-top: 4px; background: transparent; }
	.ck-hide { justify-self: start; padding: 0 4px; border: 0; background: transparent; color: var(--info-ink); font-weight: 500; }
	.ck-row > :global(.ck-why) { margin-top: -11px; }
</style>
