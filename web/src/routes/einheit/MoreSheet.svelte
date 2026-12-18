<script>
	// „Mehr“ zu einer Übung der Einheit: Notiz, Hilfe, Verlauf, Scheiben und Gewicht (aus +page.svelte gelöst, Prüfung B4);
	// dazu im Wechsel mit der nächsten Übung (L-E13), „Heute weglassen“ und „Nicht mehr in meinen Routinen“ (L-E11).
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Message from '$lib/Message.svelte';
	import Info from '@lucide/svelte/icons/info';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Disc from '@lucide/svelte/icons/disc';
	import Link from '@lucide/svelte/icons/link';
	import Unlink from '@lucide/svelte/icons/unlink';
	import CircleSlash from '@lucide/svelte/icons/circle-slash';
	import ListX from '@lucide/svelte/icons/list-x';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Layers from '@lucide/svelte/icons/layers';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';

	/**
	 * view: Übung ({ key, name, hint, type }); gear: Eintrag „Scheiben und Gewicht“ (Sheet „Gewicht“, L-Z01);
	 * pairName: Name der nächsten Übung für „Mit nächster Übung im Wechsel“ ('' = keiner), paired: im spontanen Wechsel;
	 * canDrop: „Heute weglassen“ möglich (kein Arbeitssatz), prepWarn: Warnung vor dem Weglassen (Vorbereitung)
	 * onplus/onswap: Aufwärm-/Drop-Satz bzw. Tauschen (ruhige Karte 18. 12. 2026: von der Karte hierher); plusWhy: warum
	 * gerade kein Aufwärm-/Drop-Satz geht (statt Knopf ein Satz)
	 * Ausdauer-Teil (ruhige Karte 18. 12. 2026, von der Karte hierher): ondone/doneOn „Ohne Timer erledigt“, onaddsec
	 * „Weiteres Gerät“, onswitchdev „Gerät wechseln“, onrmsec „Entfernen“
	 * blockSkip/onskipblock: den ganzen Block heute weglassen bzw. nach dem ersten Haken den Rest (Lukas 18. 12. 2026: von der Karte hierher)
	 */
	let { open = false, view = null, note = '', noteLocked = false, gear = false, pairName = '', paired = false, canDrop = false, prepWarn = '', plusWhy = '', onplus, onswap, ondone, doneOn = false, onaddsec, onswitchdev, onrmsec, onhelp, onhistory, ongear, onnote, onpair, onunpair, ondrop, blockSkip = null, onskipblock, onremove, onclose } = $props();
	const sets = $derived(view?.type === 'sets');
	// L-E25: Notiz oben im Sheet, speichert beim Schließen (Ausnahme von „Änderungen verwerfen?“, M-05)
	let draft = $state('');
	let warn = $state(false); // Rückfrage vor dem Weglassen der Vorbereitung (Nie verstecken)
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) { draft = note || ''; warn = false; }
		wasOpen = open;
	});
	function close() {
		if (sets && !noteLocked && draft !== (note || '')) onnote?.(draft);
		onclose();
	}
	function leave(fn) {
		if (sets && !noteLocked && draft !== (note || '')) onnote?.(draft);
		fn();
	}
	const short = (n) => String(n || '').split(',')[0];
</script>

<BottomSheet {open} onclose={close} onback={warn ? () => (warn = false) : undefined} title={view?.name ?? ''}>
	{#if view && warn}
		<Message kind="warning" box class="prepwarn" text={prepWarn} />
		<button class="secondary" onclick={() => leave(ondrop)}>{short(view.name)} heute weglassen</button>
	{:else if view}
		{#if view.hint}<p class="mute">{view.hint}</p>{/if}
		{#if sets}
			{#if noteLocked}{#if note}<p class="mnote"><NotebookPen aria-hidden="true" />{note}</p>{/if}
			{:else}<label class="mfield">Notiz zu {view.name}<textarea rows="2" bind:value={draft} maxlength="500"></textarea></label>{/if}
		{/if}
		<div class="morelist">
			<button class="secondary" aria-label="Anleitung: {view.name}" onclick={() => leave(onhelp)}><Info aria-hidden="true" />Anleitung</button>
			{#if sets}
				<button class="secondary" aria-label="Verlauf und Notiz zu {view.name}" onclick={() => leave(() => onhistory(''))}><NotebookPen aria-hidden="true" />Verlauf und Notiz</button>
			{/if}
			{#if gear}
				<button class="secondary" onclick={() => leave(() => ongear?.())}><Disc aria-hidden="true" />Scheiben und Gewicht</button>
			{/if}
			{#if onplus}
				<button class="secondary" aria-label="Aufwärm-/Drop-Satz zu {view.name}" onclick={() => leave(onplus)}><Layers aria-hidden="true" />Aufwärm-/Drop-Satz</button>
			{:else if plusWhy}
				<p class="mute why"><Layers aria-hidden="true" />{plusWhy}</p>
			{/if}
			{#if onswap}
				<button class="secondary" aria-label="Übung tauschen: Alternative für {view.name}" onclick={() => leave(onswap)}><ArrowLeftRight aria-hidden="true" />Übung tauschen</button>
			{/if}
			{#if ondone}
				<button class="secondary" aria-label="{doneOn ? 'Doch nicht erledigt' : 'Ohne Timer erledigt'}: {view.name}" onclick={() => leave(ondone)}><Check aria-hidden="true" />{doneOn ? 'Doch nicht erledigt' : 'Ohne Timer erledigt'}</button>
			{/if}
			{#if onswitchdev}
				<button class="secondary" onclick={() => leave(onswitchdev)}><ArrowLeftRight aria-hidden="true" />Gerät wechseln</button>
			{:else if onaddsec}
				<button class="secondary" onclick={() => leave(onaddsec)}><Plus aria-hidden="true" />Weiteres Gerät</button>
			{/if}
			{#if onrmsec}
				<button class="secondary" aria-label="Entfernen: {view.name}" onclick={() => leave(onrmsec)}><Trash2 aria-hidden="true" />Entfernen</button>
			{/if}
			{#if paired}
				<button class="secondary" onclick={() => leave(onunpair)}><Unlink aria-hidden="true" />Wechsel aufheben</button>
			{:else if pairName}
				<button class="secondary sub" onclick={() => leave(onpair)}><Link aria-hidden="true" /><span><b>Mit nächster Übung im Wechsel</b><small>mit {short(pairName)}, nur heute</small></span></button>
			{/if}
			{#if blockSkip}
				<button class="secondary" onclick={() => leave(() => onskipblock(blockSkip))}><CircleSlash aria-hidden="true" />{blockSkip.omit ? 'Rest weglassen' : `${blockSkip.name} heute weglassen`}</button>
			{:else if canDrop}
				<button class="secondary" onclick={() => (prepWarn ? (warn = true) : leave(ondrop))}><CircleSlash aria-hidden="true" />Heute weglassen</button>
			{/if}
			{#if onremove}
				<button class="secondary" onclick={() => leave(onremove)}><ListX aria-hidden="true" />Nicht mehr in meinen Routinen</button>
			{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	.mnote { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
	.mnote :global(svg) { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
	.morelist { display: grid; gap: 8px; }
	.why { display: flex; gap: 10px; align-items: flex-start; margin: 4px 0; }
	.why :global(svg) { width: 20px; height: 20px; flex: none; }
	.mfield { display: grid; gap: 4px; font-size: var(--fs-md); color: var(--mute); }
	.mfield textarea { color: var(--ink); }
	.morelist button { justify-content: flex-start; gap: 10px; text-align: left; }
	.morelist button :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.sub { min-height: var(--row-min-sub); padding-block: 6px; }
	.sub span { display: grid; gap: 1px; min-width: 0; }
	.sub small { font-size: var(--fs-sm); color: var(--mute); font-weight: 400; }
</style>
