<script>
	import InfoButton from '$lib/InfoButton.svelte';
	import Message from '$lib/Message.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import TakeCard from '$lib/TakeCard.svelte';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { volumeOf, hasDumbbells, setRows, cardioRead } from '$lib/edit';
	import { rpeLabel } from '$lib/metrics';
	import { unit } from '$lib/format.js';
	import { netOnly } from '$lib/words.js';
	import { VOLUME_WHY } from '$lib/loadRef.js';
	import { useEdit } from './context.js';

	// Leseansicht einer Einheit: Kopfdaten, Sätze und Ausdauer-Teile ohne Felder. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useEdit();
	const { rejectText, startEdit, whenText } = st;
	const rejected = $derived(st.rejected);
	const rejStatus = $derived(st.rejStatus);
	const form = $derived(st.form);
	const dumbbells = $derived(hasDumbbells(form));
	let volHelp = $state(false);
	const showShoulder = $derived(st.showShoulder);
	const shoulderWhy = $derived(st.shoulderWhy);
	const takeEdits = $derived(st.takeEdits);
	const offlineAt = $derived(st.offlineAt);
	const cardioView = $derived(st.cardioView);
	const briskMin = $derived(st.briskMin);
	const cardioMin = $derived(st.cardioMin);


</script>

{#if rejected}<Message kind="error" box class="rejbox" role="status" text={rejectText(rejStatus)} />{/if}
<section class="card fields readview" data-testid="session-view">
	<dl class="rvlist">
		<div><dt>Datum und Startzeit</dt><dd>{whenText(form.started)}</dd></div>
		<div><dt>Dauer</dt><dd>{form.duration_min === '' || form.duration_min == null ? 'keine Angabe' : `${form.duration_min}\u00a0min`}</dd></div>
		{#if showShoulder}<div class="rvshoulder"><dt>Schulter<InfoButton title="Schulter" controls="rv-why" bind:open={() => shoulderWhy, (v) => (st.shoulderWhy = v)} /></dt><dd>{form.shoulder === '' || form.shoulder == null ? 'nicht angegeben' : `${form.shoulder} von 10`}</dd></div>{/if}
		<div><dt>Anstrengung</dt><dd>{form.rpe ? `${form.rpe}/10 · ${rpeLabel(form.rpe)}` : 'keine Angabe'}</dd></div>
		{#if String(form.note || '').trim()}<div class="rvnote"><dt>Notiz</dt><dd>{form.note}</dd></div>{/if}
	</dl>
	{#if shoulderWhy}<p class="tl-bubble rvwhy" id="rv-why"><b class="tl-bubble-title">Schulter</b>Der Wert (0 = keine, 10 = stark) zeigt Veränderungen über Wochen – im Verlauf unter „Schulter“ und als Hinweis, wenn er steigt. Keine Diagnose.</p>{/if}
			{#if takeEdits.length && !offlineAt}
		<TakeCard testid="anders-als-routine" title="Anders als die Routine" edits={takeEdits} ontake={() => (st.take = { asCopy: false })} oncopy={() => (st.take = { asCopy: true })} offline={netOnly('Routinen ändern')} />
	{/if}
</section>
{#if form.exercises.length || form.kind === 'kraft'}
	<SectionTitle icon={Dumbbell} title="Sätze" class="sec" />
	<section class="card ex rvsets">
		{#each form.exercises as ex (ex.key)}
			{@const r = setRows(ex)}
			<!-- L-V04: ganze Zeile öffnet das Bearbeiten an dieser Übung -->
			<button type="button" class="rvex rvbtn" data-view="ex:{ex.key}" aria-label="{ex.name}: bearbeiten" disabled={!!offlineAt} onclick={() => startEdit(`ex:${ex.key}`)}>
				<span class="rvbody">
					<span class="rvhead"><b>{ex.name}</b><small>{r.head}</small></span>
					{#if r.rows}
						<span class="rvrows">{#each r.rows as row, k (k)}<span class="rvrow {row.kind}">{row.text}</span>{/each}</span>
					{:else}
						<span class="rvline">{r.line}</span>
					{/if}
				</span>
				{#if !offlineAt}<ChevronRight class="rvchev" aria-hidden="true" />{/if}
			</button>
		{:else}
			<p class="mute none">Keine Übung erfasst.</p>
		{/each}
		{#if volumeOf(form) > 0}<p class="vol">Volumen: {unit(volumeOf(form).toLocaleString('de-AT'), 'kg')}{#if dumbbells}<InfoButton small kind="info" title="So wird das Volumen gerechnet" controls="vol-help" bind:open={volHelp} />{/if}</p>{#if dumbbells && volHelp}<p class="tl-bubble" id="vol-help"><b class="tl-bubble-title">So wird das Volumen gerechnet</b>{VOLUME_WHY}</p>{/if}{/if}
	</section>
{/if}
{#if form.cardio.length}
	<SectionTitle icon={HeartPulse} title="Ausdauer" class="sec" />
	<section class="card ex rvsets">
		{#each form.cardio as c, i (i)}
			{@const cr = cardioRead(c)}
			{@const cv = cardioView[i]}
			<button type="button" class="rvex rvbtn" data-view="cardio:{i}" aria-label="{cr.title}: bearbeiten" disabled={!!offlineAt} onclick={() => startEdit(`cardio:${i}`)}>
				<span class="rvbody">
					<span class="rvhead"><b>{cr.title}</b></span>
					<span class="rvline" class:mute={!cr.values}>{cr.values || 'Keine Werte eingetragen'}{#if cv?.brisk}<span class="brisk-mark">zügig ×2</span>{/if}</span>
				</span>
				{#if !offlineAt}<ChevronRight class="rvchev" aria-hidden="true" />{/if}
			</button>
		{/each}
		{#if briskMin}<p class="vol">Zählt zum Soll mit {cardioMin + briskMin}&nbsp;min: {briskMin}&nbsp;min zügig doppelt.</p>{/if}
	</section>
{/if}

<style>
	.fields { display: grid; gap: 14px; margin-top: 18px; }
	.vol { margin: 10px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.ex { margin-top: 10px; display: grid; gap: 8px; }
	.none { margin: 4px 0; }
	.rvlist { margin: 0; display: grid; gap: 10px; }
	.rvlist > div { display: flex; justify-content: space-between; gap: 12px; font-size: var(--fs-base); }
	.rvlist dt { color: var(--muted-foreground); }
	.rvlist dd { margin: 0; text-align: end; font-weight: 600; }
	.rvlist .rvnote { display: grid; gap: 2px; }
	.rvlist .rvnote dd { text-align: start; font-weight: 400; white-space: pre-wrap; }
	.rvsets { display: grid; gap: 4px; }
	.rvbtn { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 48px; padding: 6px 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: transparent; color: inherit; text-align: left; scroll-margin-top: 80px; }
	.rvbtn:last-of-type { border-bottom: 0; }
	.rvbtn:disabled { opacity: 1; }
	.rvbody { display: grid; gap: 2px; min-width: 0; }
	.rvhead { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; }
	.rvhead b { font-size: var(--fs-base); overflow-wrap: anywhere; }
	.rvhead small, .rvline { font-size: var(--fs-md); color: var(--muted-foreground); }
	.rvline:not(.mute) { color: var(--foreground); }
	.rvrows { display: grid; gap: 1px; font-size: var(--fs-md); }
	.rvbtn :global(.rvchev) { flex: none; width: 20px; height: 20px; color: var(--muted-foreground); }
	.rvwhy { margin: 0; }
	.rvshoulder dt { display: inline-flex; align-items: center; gap: 2px; }
	.brisk-mark { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 999px; font-size: var(--fs-xs); font-weight: 700; vertical-align: middle; background: var(--primary-soft); color: var(--primary-ink); }
	.rvrow.warmup { color: var(--muted-foreground); }
	.rvrow.drop { padding-left: 14px; }
</style>
