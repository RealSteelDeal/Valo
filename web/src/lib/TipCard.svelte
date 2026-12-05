<!--
	Tipp als Karte (Startseite, Zusammenfassung, Auswertung): Kategorie-Icon, Titel, Text, Fußzeile „Warum?“ ·
	„Verstanden“ (Textknopf in --info-ink, Verschlanken N6) · weitere Optionen („Nicht mehr zeigen“, „Tipps einstellen“). Die Fläche wählt den Tipp einmal
	(pickTips) und hält ihn; die Karte markiert ihn beim Anzeigen und verschwindet, sobald Schalter, Kategorie
	oder Zustand ihn ausblenden (Spiegel von users.tips).
-->
<script>
	import WhySheet from './WhySheet.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import { Button } from './components/ui/button';
	import { tipsState, markShown, acknowledge, never, stillShown } from './tips.js';
	import Shield from '@lucide/svelte/icons/shield';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Settings from '@lucide/svelte/icons/settings';

	let { tip = null, compact = false, class: cls = '' } = $props();
	const ICONS = { sicherheit: Shield, plan: ClipboardCheck, leistung: TrendingUp, alltag: Footprints, motivation: Sparkles };
	let tv = $state(tipsState.get());
	let why = $state(null);
	let more = $state(false);
	const visible = $derived(stillShown(tip, tv));
	const Icon = $derived(ICONS[tip?.cat] || Sparkles);

	$effect(() => tipsState.on((v) => (tv = v)));
	$effect(() => { if (tip) markShown(tip.key); });

	const ok = (t) => { why = null; acknowledge(t.key); };
	const hideTip = (t) => { why = null; more = false; never(t.key); };
</script>

{#if tip && visible}
	<article class="card tipcard {cls}" class:compact data-tip={tip.id} aria-label="Tipp: {tip.title}">
		<div class="tc-head">
			<span class="tc-ico" aria-hidden="true"><Icon /></span>
			<b class="tc-title">{tip.title}</b>
		</div>
		<p class="tc-text">{tip.text}</p>
		{#if tip.link}<a class="tc-link" href={tip.link.href}>{tip.link.label}</a>{/if}
		<div class="tc-foot">
			<Button variant="ghost" class="tc-why h-11" onclick={() => (why = tip)}>Warum?</Button>
			<button class="tc-ok tl-textbtn tl-textbtn--info" onclick={() => ok(tip)}>Verstanden</button>
			<button class="tc-more" aria-label="Weitere Optionen zum Tipp" onclick={() => (more = true)}><Ellipsis aria-hidden="true" /></button>
		</div>
	</article>
{/if}

<WhySheet item={why} onclose={() => (why = null)} onok={ok} onnever={hideTip} />

<BottomSheet open={more} onclose={() => (more = false)} title="Optionen zum Tipp">
	<div class="tc-opts">
		<button class="tc-opt" onclick={() => hideTip(tip)}><EyeOff aria-hidden="true" />Nicht mehr zeigen</button>
		<a class="tc-opt" href="/einstellungen#tipps" onclick={() => (more = false)}><Settings aria-hidden="true" />Tipps einstellen</a>
	</div>
</BottomSheet>

<style>
	.tipcard { display: grid; gap: 6px; padding: 14px 16px 8px; text-align: left; }
	.tc-head { display: flex; align-items: flex-start; gap: 10px; }
	.tc-ico { flex: none; padding-top: 1px; color: var(--info-ink); }
	.tc-ico :global(svg) { width: 20px; height: 20px; display: block; }
	.tc-title { font-size: 16px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
	.tc-text { margin: 0; font-size: 15px; line-height: 1.45; color: var(--mute); overflow-wrap: anywhere; }
	.compact .tc-text { font-size: 14px; }
	.tc-link { display: inline-flex; align-items: center; min-height: 44px; width: fit-content; color: var(--info-ink); font-size: 15px; font-weight: 600; }
	.tc-foot { display: flex; align-items: center; gap: 8px; }
	.tc-foot :global(.tc-why) { min-width: 88px; }
	.tc-ok { padding: 0 8px; }
	.tc-more { flex: none; margin-left: auto; width: 44px; height: 44px; min-height: 44px; padding: 0; display: grid; place-items: center; border: 0; background: transparent; color: var(--mute); }
	.tc-more :global(svg) { width: 20px; height: 20px; }
	.tc-opts { display: grid; gap: 4px; }
	.tc-opt { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 4px; border: 0; background: transparent; color: var(--ink); font-size: 16px; font-weight: 500; text-decoration: none; text-align: left; }
	.tc-opt + .tc-opt { border-top: 1px solid var(--line); border-radius: 0; }
	.tc-opt :global(svg) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
