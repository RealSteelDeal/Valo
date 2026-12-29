<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import Flag from '@lucide/svelte/icons/flag';
	import Check from '@lucide/svelte/icons/check';
	import { useBody } from './context.js';

	// „Zwischenziele“ als Akkordeon (V9): erreichte, nächstes und weitere.
	const bd = useBody();
	const { fmt, mileRow } = bd;
	const miles = $derived(bd.miles);
	const mileView = $derived(bd.mileView);
	const mileTeaser = $derived(bd.mileTeaser);
</script>

{#if miles && miles.list.length > 1}
	<!-- Zwischenziele als Akkordeon (V9, Ebene 2): Ring oben ist der Blickfang, die Liste steht bei Bedarf -->
	<section class="milesec tl-acc">
		<Disclosure variant="teaser" id="zwischenziele" level={2} icon={Flag} title="Zwischenziele" teaser={mileTeaser}>
		<ol class="steps top">
			{#each mileView as part (part.type === 'row' ? `${part.m.goal}-${part.m.kg}` : part.type)}
				{#if part.type === 'row'}
					{@render mileLine(part.m)}
				{:else if part.type === 'older'}
					<li class="step done">
						<span class="stepic"><Check aria-hidden="true" /></span>
						<span class="txt"><b>{fmt(part.items[0].kg)}–{fmt(part.items.at(-1).kg)}&nbsp;kg</b><span>{part.items.length} Zwischenziele erreicht</span></span>
					</li>
				{:else}
					<li class="stepmore">
						<Disclosure summary="Weitere Zwischenziele ({part.items.length})" style="--dc-size: var(--fs-base)">
							<ol class="steps">
								{#each part.items as m (m.kg)}{@render mileLine(m)}{/each}
							</ol>
						</Disclosure>
					</li>
				{/if}
			{/each}
		</ol>
		<p class="mute small">Die App setzt alle 2&nbsp;kg ein Zwischenziel bis zu deinem Ziel. Erreicht zählt, sobald Ø 7 Tage den Wert erreicht.</p>
		</Disclosure>
	</section>
{/if}

{#snippet mileLine(x)}
	{@const r = mileRow(x)}
	<li class="step {r.state}">
		<span class="stepic"><r.icon aria-hidden="true" /></span>
		<span class="txt"><b>{fmt(x.kg)}&nbsp;kg</b><span>{r.meta}</span></span>
	</li>
{/snippet}

<style>
	section { margin-top: var(--section-gap); }
	.small { font-size: var(--fs-sm); margin: 0; }
	.txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.txt span { color: var(--muted-foreground); font-size: var(--fs-md); overflow-wrap: anywhere; }
	.steps { list-style: none; margin: 0; padding: 0; display: grid; }
	.step { position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; }
	.step + .step::before { content: ''; position: absolute; left: 17px; top: -12px; height: 24px; width: 2px; background: var(--border); }
	.stepic { position: relative; z-index: 1; display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; background: var(--muted); color: var(--muted-foreground); }
	.stepic :global(svg) { width: 18px; height: 18px; }
	.stepmore { padding-left: 48px; }
	.stepmore .steps { padding-bottom: 4px; }
	.step.done .stepic { background: var(--success); color: var(--on-success); }
	.step.next .stepic { background: var(--primary-soft); color: var(--primary-ink); box-shadow: inset 0 0 0 2px var(--primary-ink); }
</style>
