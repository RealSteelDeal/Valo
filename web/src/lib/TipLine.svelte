<!--
	Tipp als Zeile in der Einheit (nur „stagnation“, höchstens eine je Einheit): Kante --tip-edge links in --info
	(Verschlanken N11), Glühbirne, Text, rechts der Info-Knopf (WhySheet, „Warum: <Titel>“). „Verstanden“ und „Nicht
	mehr zeigen“ im Warum-Sheet. Nie modal, keine Haptik.
	compact: Hinweiszeile der Übungskarte (Verschlanken N18): Text auf zwei Zeilen gekürzt, ganz im Warum-Sheet.
	tip.short (L-T10): kürzere Fassung für die Zeile; der ganze Text steht dann oben im Warum-Sheet.
-->
<script>
	import WhySheet from './WhySheet.svelte';
	import InfoButton from './InfoButton.svelte';
	import { tipsState, markShown, acknowledge, never, stillShown } from './tips.js';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';

	let { tip = null, compact = false } = $props();
	let tv = $state(tipsState.get());
	let why = $state(null);
	const visible = $derived(stillShown(tip, tv));

	$effect(() => tipsState.on((v) => (tv = v)));
	$effect(() => { if (tip) markShown(tip.key); });
</script>

{#if tip && visible}
	<div class="tipline" class:compact data-tip={tip.id}>
		<Lightbulb aria-hidden="true" />
		<p><b>{tip.title}.</b> {tip.short || tip.text}</p>
		<InfoButton label="Warum: {tip.title}" open={why === tip} onclick={() => (why = tip)} />
	</div>
{/if}

<WhySheet lead={compact || !!why?.short} item={why} onclose={() => (why = null)} onok={(t) => { why = null; acknowledge(t.key); }} onnever={(t) => { why = null; never(t.key); }} />

<style>
	.tipline {
		display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; gap: 8px; align-items: center; margin-top: 8px; padding: 2px 0 2px 10px;
		border-left: var(--tip-edge) solid var(--info);
	}
	.tipline > :global(svg) { width: 16px; height: 16px; align-self: start; margin-top: 3px; color: var(--info-ink); }
	p { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); overflow-wrap: anywhere; }
	p b { color: var(--foreground); font-weight: 600; }
	.compact { margin-top: 0; }
	.compact p { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
</style>
