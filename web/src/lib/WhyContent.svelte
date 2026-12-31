<!--
	Inhalt einer Begründung (Muster L-T00/M-03): Aussage (lead), „Was die App sieht“, „Grundlage“ mit Quellen, bei Tipps
	„Verstanden“ und „Nicht mehr zeigen“. Außerhalb von Sheets im WhySheet; in einem offenen Sheet ersetzt es dessen Inhalt
	(BottomSheet onback = „Zurück“), damit nie ein zweites Sheet darüber steht. view = Tipp bzw. Hinweis
	({ title, text, data: { lines, note }, sources }); acts = { onok, onnever, okLabel, neverLabel } oder null.
-->
<script>
	import { sourceOf, EVIDENCE_HINT } from './sources.js';
	import Disclosure from './Disclosure.svelte';
	import { Button } from './components/ui/button';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	let { view, lead = false, head = false, acts = null } = $props();
	const showLead = $derived(lead);
	const BASIS = {
		G: 'Von der App festgelegt, ohne Studie',
		F: 'Faustregel, ohne Beleg',
		regel: 'Bisherige Regel der App',
		eigen: 'Deine Angabe im Trainingsprofil',
		none: 'Ohne Beleg'
	};
	const basis = $derived((view?.sources || []).filter((s) => typeof s !== 'number' && BASIS[s]));
	// Quellen zugeklappt (E-015, Lukas 31. 12. 2026): sonst stehen sie vor „Verstanden“; „ohne Beleg“ bleibt offen sichtbar
	const sources = $derived((view?.sources || []).filter((s) => typeof s === 'number').map(sourceOf).filter(Boolean));
	const count = $derived(sources.length === 1 ? '1\u00a0Quelle' : `${sources.length}\u00a0Quellen`);
</script>

{#if view}
	<div class="why">
	{#if head}<p class="lead"><b>{view.title}</b></p>{/if}
	{#if showLead && view.text && view.text !== view.title}<p class="lead">{view.text}</p>{/if}
	{#if view.data?.lines?.length || view.data?.note}
		<section>
			<h3>Was die App sieht</h3>
			{#if view.data?.lines?.length}
				<ul class="seen">{#each view.data.lines as l, i (i)}<li>{l}</li>{/each}</ul>
			{/if}
			{#if view.data?.note}<p class="note">{view.data.note}</p>{/if}
		</section>
	{/if}
	{#if sources.length}{#key view}<Disclosure summary="Grundlage: {count}">
		<ul class="src">
			{#each sources as src, i (i)}
				<li>
					<span><b>{src.short}</b> · {src.type}{#if src.note}{' · '}{src.note}{/if}</span>
					{#if EVIDENCE_HINT[src.type]}<small>{EVIDENCE_HINT[src.type]}</small>{/if}
					<a href={src.url} target="_blank" rel="noopener">Quelle öffnen<ExternalLink aria-hidden="true" /></a>
				</li>
			{/each}
		</ul>
	</Disclosure>{/key}{/if}
	{#if basis.length}<section>
		{#if !sources.length}<h3>Grundlage</h3>{/if}
		<ul class="src">{#each basis as s (s)}<li>{BASIS[s]}</li>{/each}</ul>
	</section>{/if}
	{#if acts?.onok || acts?.onnever}
		<div class="tl-sheet-foot acts">
			{#if acts.onok}<Button variant="outline" class="h-11" onclick={() => acts.onok(view)}>{acts.okLabel}</Button>{/if}
			{#if acts.onnever}<button type="button" class="tl-textbtn never" onclick={() => acts.onnever(view)}>{acts.neverLabel}</button>{/if}
		</div>
	{/if}
	</div>
{/if}

<style>
	.why { display: grid; gap: 16px; }
	.lead { margin: 0; font-size: var(--fs-lg); line-height: 1.45; overflow-wrap: anywhere; }
	h3 { margin: 0 0 6px; font: 600 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--muted-foreground); }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.seen li { font-size: var(--fs-base); line-height: 1.4; overflow-wrap: anywhere; }
	.note { margin: 6px 0 0; font-size: var(--fs-base); line-height: 1.4; }
	.src li { display: grid; gap: 2px; padding: 6px 0; border-top: 1px solid var(--border); font-size: var(--fs-base); }
	.src li:first-child { border-top: 0; }
	.src a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; color: var(--info-ink); font-weight: 600; }
	.src a :global(svg) { width: 16px; height: 16px; }
	.src small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.never { justify-content: center; }
</style>
