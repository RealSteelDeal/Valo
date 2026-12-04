<!--
	„Warum?“ zu einem Hinweis: was die App sieht (data.lines, data.note) und die Grundlage (Quellen mit Link,
	Setzungen der App ausdrücklich ohne Beleg). Kein Autofokus.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';
	import { sourceOf } from './plancheck.js';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	let { item = null, onclose } = $props();
	const keep = holder();
	const view = $derived(keep(item));
	const BASIS = {
		G: 'Setzung der App, ohne Beleg',
		F: 'Faustregel, ohne Beleg',
		regel: 'Bisherige Regel der App',
		eigen: 'Deine Angabe im Trainingsprofil',
		none: 'Ohne Beleg'
	};
</script>

<BottomSheet open={!!item} {onclose} title={view?.title || ''}>
	{#if view}
		<div class="why">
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
								<span><b>{src.short}</b> · {src.type}</span>
								<a href={src.url} target="_blank" rel="noopener">Quelle öffnen<ExternalLink aria-hidden="true" /></a>
							</li>
						{:else if BASIS[s]}
							<li><span>{BASIS[s]}</span></li>
						{/if}
					{/each}
				</ul>
			</section>
		</div>
	{/if}
</BottomSheet>

<style>
	.why { display: grid; gap: 16px; }
	h3 { margin: 0 0 6px; font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.seen li { font-size: 15px; line-height: 1.4; overflow-wrap: anywhere; }
	.note { margin: 6px 0 0; font-size: 15px; line-height: 1.4; }
	.src li { display: grid; gap: 2px; padding: 6px 0; border-top: 1px solid var(--line); font-size: 15px; }
	.src li:first-child { border-top: 0; }
	.src a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; color: var(--sup); font-weight: 600; }
	.src a :global(svg) { width: 16px; height: 16px; }
</style>
