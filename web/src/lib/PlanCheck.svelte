<!--
	Karte „Plan-Check“ auf /plan: Sätze je Woche (Sheet mit Tabelle), die ersten 3 Hinweise, „Alle Hinweise“.
	result aus planCheck (plancheck.js); Aktionen und Ausblenden erledigt die Seite (onaction, onhide).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import VolumeTable from './VolumeTable.svelte';
	import CheckItems from './CheckItems.svelte';
	import WhySheet from './WhySheet.svelte';
	import Disclosure from './Disclosure.svelte';
	import { volumeRows, volumeLine } from './volume.js';
	import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { result, onaction, onhide } = $props();
	const SHOWN = 3;
	let volOpen = $state(false);
	let allOpen = $state(false);
	let why = $state(null);
	const items = $derived(result?.items || []);
	const rows = $derived(volumeRows({ soll: result?.volume }));
	const allGood = $derived((result?.volume?.kraftDays || 0) >= 2);
	// Aus dem Sheet „Alle Hinweise“ heraus: erst schließen, dann das Warum-Sheet (keine gestapelten Sheets)
	function openWhy(it) {
		allOpen = false;
		why = it;
	}
	function act(it) {
		allOpen = false;
		onaction?.(it);
	}
</script>

<section class="pc" aria-labelledby="pc-h">
	<h2 class="sec" id="pc-h"><ClipboardCheck aria-hidden="true" />Plan-Check</h2>
	<div class="card pc-card">
		<button class="pc-vol" onclick={() => (volOpen = true)}>
			<span class="pc-voltx"><b>Sätze je Woche</b><span>{volumeLine(result?.volume?.groups)}</span></span>
			<ChevronRight aria-hidden="true" />
		</button>
		{#if items.length}
			<CheckItems items={items.slice(0, SHOWN)} onwhy={(it) => (why = it)} {onaction} {onhide} />
			{#if items.length > SHOWN}
				<button class="pc-all" onclick={() => (allOpen = true)}>Alle Hinweise ({items.length})</button>
			{/if}
		{:else}
			<p class="pc-ok"><Check aria-hidden="true" />{allGood ? 'Keine Hinweise. Bein, Zug und Druck sind dabei, jede große Gruppe kommt an 2 Tagen dran.' : 'Keine Hinweise.'}</p>
		{/if}
	</div>
</section>

<BottomSheet open={volOpen} onclose={() => (volOpen = false)} title="Sätze je Gruppe">
	<div class="pc-sheet">
		<p class="mute">Soll pro Woche aus deinem Wochenplan (ohne Bonus-Tage).</p>
		<VolumeTable {rows} cols={['soll', 'sollDays']} labels={{ name: 'Gruppe', soll: 'Sätze', sollDays: 'Tage' }} />
		<Disclosure class="info" variant="info" summary="Wie wird gezählt?">
			<p class="mute small">
				Gezählt werden die geplanten Sätze der Übungsblöcke. Der Hauptmuskel einer Übung bekommt einen ganzen Satz, jeder weitere beteiligte Muskel einen halben – das ist eine Setzung der App, keine Messung.
				Muskelaufbau profitiert von etwa 10 oder mehr Sätzen je Muskelgruppe und Woche, über etwa 20 bringt es laut ACSM kaum mehr [ACSM 2026].
				Für die Gesundheit reicht weniger: zwei Tage pro Woche mit allen großen Muskelgruppen [WHO 2020].
			</p>
		</Disclosure>
	</div>
</BottomSheet>

<BottomSheet open={allOpen} onclose={() => (allOpen = false)} title="Alle Hinweise">
	<CheckItems {items} onwhy={openWhy} onaction={act} {onhide} />
</BottomSheet>

<WhySheet item={why} onclose={() => (why = null)} />

<style>
	.pc { margin-top: 24px; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; display: flex; align-items: center; gap: 6px; }
	.sec :global(svg) { width: 15px; height: 15px; color: var(--icon); }
	.pc-card { display: grid; gap: 4px; padding: 6px 14px; }
	.pc-vol { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 56px; padding: 6px 0; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; background: transparent; text-align: left; justify-content: space-between; }
	.pc-vol :global(svg) { width: 20px; height: 20px; flex: none; color: var(--mute); }
	.pc-voltx { display: grid; gap: 2px; min-width: 0; }
	.pc-voltx b { font-size: 15px; }
	.pc-voltx span { font-size: 14px; font-weight: 400; color: var(--mute); overflow-wrap: anywhere; }
	.pc-all { width: 100%; margin: 4px 0 8px; background: transparent; }
	.pc-ok { display: flex; align-items: flex-start; gap: 8px; margin: 10px 0; font-size: 15px; line-height: 1.4; }
	.pc-ok :global(svg) { width: 20px; height: 20px; flex: none; color: var(--success-ink); }
	.pc-sheet { display: grid; gap: 10px; }
	.pc-sheet .mute { margin: 0; }
	.small { font-size: 14px; line-height: 1.45; margin: 0 0 8px; }
</style>
