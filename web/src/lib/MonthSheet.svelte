<!--
	Sheet „Monatsaufgabe“ (Erfolge EF-5, Konzept erfolge.md Abschnitt „EF-5“): ohne Wahl die Vorschläge des Monats aus
	dem eigenen Plan als Radio-Karten und „Übernehmen“ fest unten; mit Wahl die Aufgabe, ihr Stand (neutral, ohne
	„verfehlt“) und „Andere Aufgabe wählen“ bzw. „Aufgabe beenden“. Speichern macht die Seite (Rückgängig-Hinweis).
-->
<script>
	import { radioGroup } from './radioGroup.js';
	import BottomSheet from './BottomSheet.svelte';
	import ChoiceCard from './ChoiceCard.svelte';
	import InfoButton from './InfoButton.svelte';
	import { holder } from './gesture.js';
	import Check from '@lucide/svelte/icons/check';

	let { open = false, row = null, offers = [], onchoose, onclose } = $props();
	const keep = holder();
	const view = $derived(keep(open && row ? { row, offers } : null));
	let picking = $state(false);
	let whyOpen = $state(false);
	let pick = $state('');
	// ohne Wahl immer die Vorschläge; mit Wahl erst nach „Andere Aufgabe wählen“
	const choosing = $derived(!!view && (picking || view.row.state === 'choose'));

	$effect(() => {
		if (open) pick = row?.task?.id || offers[0]?.id || '';
		else picking = false;
	});
	function take() {
		if (pick) onchoose?.(pick);
	}
</script>

<BottomSheet {open} {onclose} title={view ? `Monatsaufgabe ${view.row.name}` : 'Monatsaufgabe'}>
	{#if view}
		<div class="mt" data-month-sheet>
			{#if choosing}
				<!-- L-T37: der erste Satz stand schon im Teaser der Zeile; die Herleitung der Zahlen hinter dem Info-Knopf -->
				<p class="lead leadline">Ohne Folgen, wenn du sie nicht schaffst.<InfoButton small kind="info" title="Woher kommen die Zahlen?" controls="month-why" bind:open={whyOpen} /></p>
				{#if whyOpen}<div class="tl-bubble" id="month-why"><b class="tl-bubble-title">Woher kommen die Zahlen?</b>So viele wie dein Wochenplan in diesem Monat vorsieht.</div>{/if}
				<div class="cards" role="radiogroup" use:radioGroup aria-label="Aufgabe">
					{#each view.offers as t (t.id)}
						<ChoiceCard checked={pick === t.id} title={t.title} hint={t.hint} onclick={() => (pick = t.id)} data-task={t.id} />
					{/each}
				</div>
				<div class="bar">
					<button class="primary" disabled={!pick} onclick={take}>Übernehmen</button>
				</div>
			{:else}
				<div class="cur" data-state={view.row.state}>
					<b>{view.row.task.title}</b>
					<p class="mute">{view.row.task.hint}</p>
					{#if view.row.state === 'done'}
						<p class="ok"><Check aria-hidden="true" />Geschafft</p>
					{:else if view.row.progress}
						<p class="prog">Bisher: {view.row.progress.text}</p>
					{/if}
				</div>
				{#if view.row.state !== 'done'}
					<button type="button" class="secondary" onclick={() => (picking = true)}>Andere Aufgabe wählen</button>
					<button type="button" class="tl-textbtn" onclick={() => onchoose?.(null)}>Aufgabe beenden</button>
				{/if}
			{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	.mt { display: grid; gap: 12px; }
	.lead { margin: 0; font-size: var(--fs-base); line-height: 1.45; }
	.leadline { display: flex; align-items: center; gap: 2px; }
	.cards { display: grid; gap: 8px; }
	.cur { display: grid; gap: 4px; }
	.cur b { font-size: var(--fs-xl); }
	.cur p { margin: 0; font-size: var(--fs-md); }
	.ok { display: inline-flex; align-items: center; gap: 6px; color: var(--success-ink); font-weight: 600; }
	.ok :global(svg) { width: 18px; height: 18px; }
	.prog { color: var(--foreground); }
	.mt .tl-textbtn { justify-self: center; }
	.bar {
		position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); z-index: 1;
		margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
		background: var(--card); border-top: 1px solid var(--border);
	}
	.bar .primary { width: 100%; }
</style>
