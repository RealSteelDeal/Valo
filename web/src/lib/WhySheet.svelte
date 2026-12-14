<!--
	„Warum?“ zu einem Hinweis oder Tipp: was die App sieht (data.lines, data.note) und die Grundlage (Quellen mit
	Evidenzart und Link, Setzungen der App ausdrücklich ohne Beleg; Prüfstand wie „nur Zusammenfassung geprüft“ aus sources.js). Bei Tipps (onok/onnever) „Verstanden“ und
	„Nicht mehr zeigen“, bei „Plan aktualisieren“ mit eigenen Beschriftungen („Nicht jetzt“ / „Nicht mehr vorschlagen“). Kein Autofokus.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';
	import { sourceOf, EVIDENCE_HINT } from './sources.js';
	import { Button } from './components/ui/button';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	// lead: den Text des Hinweises oben noch einmal ganz zeigen (Tipp-Zeile der Übungskarte kürzt ihn auf zwei Zeilen)
	let { item = null, onclose, onok = null, onnever = null, okLabel = 'Verstanden', neverLabel = 'Nicht mehr zeigen', lead = false } = $props();
	const keepLead = holder();
	const showLead = $derived(keepLead(item ? lead : null));
	const keep = holder();
	const view = $derived(keep(item));
	// Aktionen und Beschriftungen gehören zum Inhalt: beim Ausblenden (item = null) bleibt der Fuß stehen, auch wenn
	// die Seite sie am Live-Wert festmacht (sonst wechselt der gerade angetippte Knopf sichtbar seine Beschriftung)
	const keepActs = holder();
	const acts = $derived(keepActs(item ? { onok, onnever, okLabel, neverLabel } : null));
	const BASIS = {
		G: 'Von der App festgelegt, ohne Studie',
		F: 'Faustregel, ohne Beleg',
		regel: 'Bisherige Regel der App',
		eigen: 'Deine Angabe im Trainingsprofil',
		none: 'Ohne Beleg'
	};
</script>

<BottomSheet open={!!item} {onclose} title={view?.title || ''}>
	{#if view}
		<div class="why">
			{#if showLead && view.text}<p class="lead">{view.text}</p>{/if}
			{#if view.data?.lines?.length || view.data?.note}
				<section>
					<h3>Was die App sieht</h3>
					{#if view.data?.lines?.length}
						<ul class="seen">{#each view.data.lines as l, i (i)}<li>{l}</li>{/each}</ul>
					{/if}
					{#if view.data?.note}<p class="note">{view.data.note}</p>{/if}
				</section>
			{/if}
			<section>
				<h3>Grundlage</h3>
				<ul class="src">
					{#each view.sources || [] as s (s)}
						{@const src = typeof s === 'number' ? sourceOf(s) : null}
						{#if src}
							<li>
								<span><b>{src.short}</b> · {src.type}{#if src.note}{' · '}{src.note}{/if}</span>
								{#if EVIDENCE_HINT[src.type]}<small>{EVIDENCE_HINT[src.type]}</small>{/if}
								<a href={src.url} target="_blank" rel="noopener">Quelle öffnen<ExternalLink aria-hidden="true" /></a>
							</li>
						{:else if BASIS[s]}
							<li><span>{BASIS[s]}</span></li>
						{/if}
					{/each}
				</ul>
			</section>
			{#if acts?.onok || acts?.onnever}
				<div class="acts">
					{#if acts.onok}<Button variant="outline" class="h-11" onclick={() => acts.onok(view)}>{acts.okLabel}</Button>{/if}
					{#if acts.onnever}<button type="button" class="tl-textbtn never" onclick={() => acts.onnever(view)}>{acts.neverLabel}</button>{/if}
				</div>
			{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	.why { display: grid; gap: 16px; }
	.lead { margin: 0; font-size: var(--fs-lg); line-height: 1.45; overflow-wrap: anywhere; }
	h3 { margin: 0 0 6px; font: 600 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.seen li { font-size: var(--fs-base); line-height: 1.4; overflow-wrap: anywhere; }
	.note { margin: 6px 0 0; font-size: var(--fs-base); line-height: 1.4; }
	.src li { display: grid; gap: 2px; padding: 6px 0; border-top: 1px solid var(--line); font-size: var(--fs-base); }
	.src li:first-child { border-top: 0; }
	.src a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; color: var(--info-ink); font-weight: 600; }
	.src a :global(svg) { width: 16px; height: 16px; }
	.src small { font-size: var(--fs-md); color: var(--mute); }
	.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.never { justify-content: center; }
</style>
