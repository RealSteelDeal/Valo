<script>
	import { listIn, listOut, listFlip } from '$lib/motion';
	import Disclosure from '$lib/Disclosure.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import List from '@lucide/svelte/icons/list';
	import { useBody } from './context.js';

	// „Einträge“ als Akkordeon (V14 a): je Tag eine Zeile, Tipp öffnet das Bearbeiten.
	const bd = useBody();
	const { entryText, fmtDay, lastLabel, openEdit } = bd;
	const days = $derived(bd.days);
	const showAll = $derived(bd.showAll);
</script>

{#if days.length}
	<!-- Einträge als Akkordeon (V14 a): „9 Einträge · letzter heute“ -->
	{#snippet entriesTeaser()}<b>{days.length}</b>{' '}{days.length === 1 ? 'Eintrag' : 'Einträge'}{' · '}letzter {lastLabel(days.at(-1).date)}{/snippet}
	<Disclosure variant="teaser" class="entries" id="eintraege" icon={List} title="Einträge" teaser={entriesTeaser}>
		<ul class="list">
			{#each [...days].reverse().slice(0, showAll ? undefined : 20) as e (e.date)}
				<li in:listIn out:listOut animate:listFlip>
					<button onclick={() => openEdit(e)} aria-label="{fmtDay(e.date, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })}: Eintrag bearbeiten">
						<span class="txt"><b>{fmtDay(e.date, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })}</b><span>{entryText(e)}</span></span>
						<ChevronRight class="chev" aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
		{#if days.length > 20}<button class="all" onclick={() => (bd.showAll = !showAll)}>{showAll ? 'Nur die letzten 20 anzeigen' : `Alle ${days.length} Einträge anzeigen`}</button>{/if}
		<p class="csvlink mute"><a href="/einstellungen/daten#export">CSV-Export in den Einstellungen</a></p>
	</Disclosure>
{/if}

<style>
	:global(details.entries) .list { margin: 0 -14px; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: transparent; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--border); }
	.list button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px var(--card-pad); min-height: var(--row-min); border: 0; border-radius: 0; background: transparent; color: var(--foreground); text-align: left; font: inherit; font-size: var(--fs-base); }
	.list button:active { background: var(--muted); }
	.txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.txt span { color: var(--muted-foreground); font-size: var(--fs-md); overflow-wrap: anywhere; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.all { width: 100%; margin-top: 10px; gap: 8px; }
	.csvlink { margin: 8px 0 0; font-size: var(--fs-md); }
	.csvlink a { display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); }
	.all :global(svg), button :global(svg) { width: 18px; height: 18px; }
</style>
