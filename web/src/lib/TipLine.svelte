<!--
	Tipp als Zeile in der Einheit (nur „stagnation“, höchstens eine je Einheit): Glühbirne, Text, rechts „Warum?“.
	„Verstanden“ und „Nicht mehr zeigen“ im Warum-Sheet. Nie modal, keine Haptik.
-->
<script>
	import WhySheet from './WhySheet.svelte';
	import { tipsState, markShown, acknowledge, never, stillShown } from './tips.js';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';

	let { tip = null } = $props();
	let tv = $state(tipsState.get());
	let why = $state(null);
	const visible = $derived(stillShown(tip, tv));

	$effect(() => tipsState.on((v) => (tv = v)));
	$effect(() => { if (tip) markShown(tip.key); });
</script>

{#if tip && visible}
	<div class="tipline" data-tip={tip.id}>
		<Lightbulb aria-hidden="true" />
		<p><b>{tip.title}.</b> {tip.text}</p>
		<button class="tl-why" aria-label="Warum: {tip.title}" onclick={() => (why = tip)}>Warum?</button>
	</div>
{/if}

<WhySheet item={why} onclose={() => (why = null)} onok={(t) => { why = null; acknowledge(t.key); }} onnever={(t) => { why = null; never(t.key); }} />

<style>
	.tipline { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; gap: 8px; align-items: start; margin-top: 8px; padding: 6px 0 0; border-top: 1px solid var(--line); }
	.tipline > :global(svg) { width: 16px; height: 16px; margin-top: 3px; color: var(--info-ink); }
	p { margin: 0; font-size: 14px; line-height: 1.4; color: var(--mute); overflow-wrap: anywhere; }
	p b { color: var(--ink); font-weight: 600; }
	.tl-why { min-width: 44px; min-height: 44px; margin-top: -12px; padding: 0 6px; border: 0; background: transparent; color: var(--info-ink); font-weight: 500; }
</style>
