<!--
	Tipp, abgehoben (Startseite, Zusammenfassung, Auswertung; Verschlanken N11, G): keine Kartenfläche, sondern auf
	--background mit Kante --tip-edge links in --info, Überzeile „Tipp · <Kategorie>“ (Glühbirne, --info-ink), Kategorie-
	Icon in einer Kachel --tip-icon in --info/--on-info, Titel mit Info-Knopf (WhySheet, Name „Warum: <Titel>“), Text in
	--foreground, Fuß „Verstanden“ (Textknopf in --info-ink, N6) · weitere Optionen („Nicht mehr zeigen“, „Tipps
	einstellen“). Keine Warnfarbe, keine Ampel; Sicherheits-Tipps nie zugeklappt. Die Fläche wählt den Tipp einmal
	(pickTips) und hält ihn; die Karte markiert ihn beim Anzeigen und verschwindet, sobald Schalter, Kategorie
	oder Zustand ihn ausblenden (Spiegel von users.tips).
-->
<script>
	import WhySheet from './WhySheet.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import InfoButton from './InfoButton.svelte';
	import { tipsState, markShown, acknowledge, never, stillShown, TIP_CATS } from './tips.js';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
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
	const catLabel = $derived(TIP_CATS.find((c) => c.key === tip?.cat)?.label);

	$effect(() => tipsState.on((v) => (tv = v)));
	$effect(() => { if (tip) markShown(tip.key); });

	const ok = (t) => { why = null; acknowledge(t.key); };
	const hideTip = (t) => { why = null; more = false; never(t.key); };
</script>

{#if tip && visible}
	<article class="tipcard {cls}" class:compact data-tip={tip.id} aria-label="Tipp: {tip.title}">
		<p class="tc-eyebrow"><Lightbulb aria-hidden="true" />Tipp{#if catLabel}{' · '}{catLabel}{/if}</p>
		<div class="tc-head">
			<span class="tc-ico" aria-hidden="true"><Icon /></span>
			<b class="tc-title">{tip.title}</b>
			<InfoButton label="Warum: {tip.title}" open={why === tip} onclick={() => (why = tip)} />
		</div>
		<p class="tc-text">{tip.text}</p>
		{#if tip.link}<a class="tc-link" href={tip.link.href}>{tip.link.label}</a>{/if}
		<div class="tc-foot">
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
	.tipcard {
		display: grid; gap: 6px; padding: 4px 0 0 calc(var(--tip-edge) + 12px); text-align: left;
		background: var(--background); border-left: var(--tip-edge) solid var(--info); border-radius: 0;
	}
	.tc-eyebrow {
		display: flex; align-items: center; gap: 6px; margin: 0;
		font: 700 var(--eyebrow-size)/1.2 var(--font-sans); text-transform: uppercase; letter-spacing: var(--eyebrow-tracking); color: var(--info-ink);
	}
	.tc-eyebrow :global(svg) { width: 16px; height: 16px; flex: none; }
	.tc-head { display: flex; align-items: center; gap: 12px; min-height: var(--touch); }
	.tc-ico { flex: none; display: grid; place-items: center; width: var(--tip-icon); height: var(--tip-icon); border-radius: var(--radius-control); background: var(--info); color: var(--on-info); }
	.tc-ico :global(svg) { width: 18px; height: 18px; display: block; }
	.tc-title { flex: 1; min-width: 0; font-size: var(--fs-xl); font-weight: 600; line-height: 1.3; color: var(--foreground); overflow-wrap: anywhere; }
	.tc-text { margin: 0; font-size: var(--fs-base); line-height: 1.45; color: var(--foreground); overflow-wrap: anywhere; }
	.compact .tc-text { font-size: var(--fs-md); }
	.compact .tc-title { font-size: var(--fs-lg); }
	.tc-link { display: inline-flex; align-items: center; min-height: 44px; width: fit-content; color: var(--info-ink); font-size: var(--fs-base); font-weight: 600; }
	.tc-foot { display: flex; align-items: center; gap: 8px; }
	.tc-ok { padding: 0 4px; }
	.tc-more { flex: none; margin-left: auto; width: 44px; height: 44px; min-height: 44px; padding: 0; display: grid; place-items: center; border: 0; background: transparent; color: var(--muted-foreground); }
	.tc-more :global(svg) { width: 20px; height: 20px; }
	.tc-opts { display: grid; gap: 4px; }
	.tc-opt { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 4px; border: 0; background: transparent; color: var(--foreground); font-size: var(--fs-lg); font-weight: 500; text-decoration: none; text-align: left; }
	.tc-opt + .tc-opt { border-top: 1px solid var(--border); border-radius: 0; }
	.tc-opt :global(svg) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
</style>
