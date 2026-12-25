<!--
	Plan-Check auf /plan als Akkordeon (Verschlanken V18 b, N21): zugeklappt „3 Hinweise · zuerst: …“; Meiden und Mit
	Behandlungsteam klären stehen immer mit Anzahl als Markierung im Teaser (N9). Aufgeklappt alle Hinweise mit Info-Knopf
	(WhySheet), „Zum Soll zählen“ und „Ausblenden“, darunter „Sätze pro Woche“ (Sheet mit Tabelle).
	result aus planCheck (plancheck.js); Aktionen und Ausblenden erledigt die Seite (onaction, onhide).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import VolumeTable from './VolumeTable.svelte';
	import CheckItems from './CheckItems.svelte';
	import WhySheet from './WhySheet.svelte';
	import Disclosure from './Disclosure.svelte';
	import { volumeRows, volumeLines, fmtSets } from './volume.js';
	import { planCheckTeaser } from './plancheck.js';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { result, onaction, onhide } = $props();
	let volOpen = $state(false);
	let why = $state(null);
	const items = $derived(result?.items || []);
	const head = $derived(planCheckTeaser(items));
	const rows = $derived(volumeRows({ soll: result?.volume }));
	const allGood = $derived((result?.volume?.kraftDays || 0) >= 2);
</script>

<section class="pc" data-plancheck>
	<Disclosure variant="teaser" class="pc-acc" id="plan-check" icon={ClipboardCheck} title="Plan-Check" level={2} teaser={head.text} flags={head.flags}>
		{#if items.length}
			<CheckItems {items} onwhy={(it) => (why = it)} {onaction} {onhide} />
		{:else}
			<p class="pc-ok"><Check aria-hidden="true" />{allGood ? 'Keine Hinweise. Beine, Ziehen und Drücken sind dabei, jede große Muskelgruppe kommt an 2 Tagen dran.' : 'Keine Hinweise.'}</p>
		{/if}
		<!-- L-S11: „Sätze pro Woche“ als Zeilenliste (Name links, Zahl rechts), Tabelle je Muskelgruppe im Sheet -->
		<button class="pc-vol" aria-haspopup="dialog" onclick={() => (volOpen = true)}>
			<b>Sätze pro Woche</b>
			<ChevronRight aria-hidden="true" />
		</button>
		<ul class="pc-lines" aria-label="Sätze pro Woche">
			{#each volumeLines(result?.volume) as l (l.key)}<li><span>{l.label}</span><b>{fmtSets(l.sets)}</b></li>{/each}
		</ul>
	</Disclosure>
</section>

<BottomSheet open={volOpen} onclose={() => (volOpen = false)} title="Sätze je Muskelgruppe">
	<div class="pc-sheet">
		<p class="mute">Soll pro Woche aus deinem Wochenplan (ohne Bonus-Tage).</p>
		<VolumeTable {rows} cols={['soll', 'sollDays']} labels={{ name: 'Muskelgruppe', soll: 'Sätze', sollDays: 'Tage' }} />
		<Disclosure class="info" variant="info" summary="Wie wird gezählt?">
			<p class="mute small">
				Gezählt werden die geplanten Sätze der Übungsblöcke. Der Hauptmuskel einer Übung bekommt einen ganzen Satz, jeder weitere beteiligte Muskel einen halben – das hat die App festgelegt, gemessen ist es nicht. Rumpf-Übungen (Bauch, Stütz) zählen ganz und getrennt vom unteren Rücken, wie die Rumpf-Tage im Plan-Check.
				Muskelaufbau profitiert von etwa 10 oder mehr Sätzen je Muskelgruppe und Woche, über etwa 20 bringt es laut ACSM kaum mehr [ACSM 2026].
				Für die Gesundheit reicht weniger: zwei Tage pro Woche mit allen großen Muskelgruppen [WHO 2020].
			</p>
		</Disclosure>
	</div>
</BottomSheet>

<WhySheet item={why} onclose={() => (why = null)} />

<style>
	.pc { margin-top: var(--section-gap); }
	.pc :global(.pc-acc) { padding: 0; }
	.pc :global(.pc-acc .dc-content) { display: grid; gap: 4px; padding: 0 14px 6px; }
	.pc-vol { display: flex; align-items: center; gap: 8px; width: 100%; min-height: var(--row-min-sub); padding: 6px 0; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: transparent; text-align: left; justify-content: space-between; }
	.pc-vol :global(svg) { width: 20px; height: 20px; flex: none; color: var(--muted-foreground); }
	.pc-vol b { font-size: var(--fs-base); }
	.pc-lines { list-style: none; margin: 0 0 6px; padding: 0; display: grid; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	.pc-lines li { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; color: var(--muted-foreground); }
	.pc-lines b { color: var(--foreground); font-weight: 600; }
	.pc-ok { display: flex; align-items: flex-start; gap: 8px; margin: 4px 0 10px; font-size: var(--fs-base); line-height: 1.4; }
	.pc-ok :global(svg) { width: 20px; height: 20px; flex: none; color: var(--success-ink); }
	.pc-sheet { display: grid; gap: 10px; }
	.pc-sheet .mute { margin: 0; }
	.small { font-size: var(--fs-md); line-height: 1.45; margin: 0 0 8px; }
</style>
