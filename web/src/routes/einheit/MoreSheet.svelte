<script>
	// „Mehr“ zu einer Übung der Einheit: Anleitung, Verlauf und Notiz, Scheiben und Gewicht (aus +page.svelte gelöst, Prüfung B4);
	// dazu im Wechsel mit der nächsten Übung (L-E13), „Heute weglassen“ und „Nicht mehr in meinen Routinen“ (L-E11).
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Message from '$lib/Message.svelte';
	import Info from '@lucide/svelte/icons/info';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Disc from '@lucide/svelte/icons/disc';
	import Link from '@lucide/svelte/icons/link';
	import Unlink from '@lucide/svelte/icons/link-broken';
	import CircleSlash from '@lucide/svelte/icons/circle-slash';
	import ListX from '@lucide/svelte/icons/list-x';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Layers from '@lucide/svelte/icons/layers';
	import Timer from '@lucide/svelte/icons/timer';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash';

	/**
	 * view: Übung ({ key, name, type }); gear: Eintrag „Scheiben und Gewicht“ (Sheet „Gewicht“, L-Z01); plates/onplates: Zeile
	 * „Scheiben“ mit der Beladung rechts („je Seite 5 + 1,25“), öffnet den Scheibenrechner (Skizze komplett-08: nicht mehr auf der Karte)
	 * pairName: Name der nächsten Übung für „Mit nächster Übung im Wechsel“ ('' = keiner), paired: im spontanen Wechsel;
	 * canDrop: „Heute weglassen“ möglich (kein Arbeitssatz), prepWarn: Warnung vor dem Weglassen (Vorbereitung)
	 * onplus/onswap: Aufwärm-/Drop-Satz bzw. Tauschen (ruhige Karte 18. 12. 2026: von der Karte hierher); plusWhy: warum
	 * gerade kein Aufwärm-/Drop-Satz geht (statt Knopf ein Satz)
	 * Ausdauer-Teil (ruhige Karte 18. 12. 2026, von der Karte hierher): ondone/doneOn „Ohne Timer erledigt“, onaddsec
	 * „Weiteres Gerät“, onswitchdev „Rest auf anderem Gerät“, onrmsec „Entfernen“,
	 * interval: Link zum Intervall-Timer (1. 1. 2027; die Einheit läuft weiter)
	 * blockHint: Hinweis des Blocks („Kraft: …“), seit die Zeile „Kraft · 7 min“ über der Karte fehlt (Skizze komplett-05)
	 * blockSkip/onskipblock: den ganzen Block heute weglassen bzw. nach dem ersten Haken den Rest (Lukas 18. 12. 2026: von der Karte hierher)
	 */
	let { open = false, view = null, gear = false, plates = '', onplates, pairName = '', paired = false, canDrop = false, prepWarn = '', plusWhy = '', onplus, onswap, ondone, doneOn = false, onaddsec, onswitchdev, onrmsec, interval = false, onhelp, onhistory, ongear, onpair, onunpair, ondrop, blockSkip = null, onskipblock, onremove, blockHint = '', onclose } = $props();
	const sets = $derived(view?.type === 'sets');
	// Skizze komplett-08 (Lukas 18. 12. 2026): Liste ohne Notizfeld und Hinweis oben; die Notiz steht unter „Verlauf und Notiz“,
	// der Übungshinweis in der Anleitung
	let warn = $state(false); // Rückfrage vor dem Weglassen der Vorbereitung (Nie verstecken)
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) warn = false;
		wasOpen = open;
	});
	const short = (n) => String(n || '').split(',')[0];
</script>

<BottomSheet {open} {onclose} onback={warn ? () => (warn = false) : undefined} title={view?.name ?? ''}>
	{#if view && warn}
		<Message kind="warning" box class="prepwarn" text={prepWarn} />
		<button class="secondary" onclick={() => ondrop()}>{short(view.name)} heute weglassen</button>
	{:else if view}
		<div class="morelist">
			<button class="secondary" aria-label="Anleitung: {view.name}" onclick={() => onhelp()}><Info aria-hidden="true" /><span>Anleitung</span>{#if sets}<small>Bilder, Technik</small>{/if}</button>
			{#if sets}
				<button class="secondary" aria-label="Verlauf und Notiz zu {view.name}" onclick={() => onhistory()}><NotebookPen aria-hidden="true" />Verlauf und Notiz</button>
			{/if}
			{#if plates && onplates}
				<button class="secondary" aria-label="Scheiben: {plates}" onclick={() => onplates()}><Disc aria-hidden="true" /><span>Scheiben</span><small>{plates}</small></button>
			{/if}
			{#if gear}
				<button class="secondary" onclick={() => ongear?.()}><Disc aria-hidden="true" />Scheiben und Gewicht</button>
			{/if}
			{#if onplus}
				<button class="secondary" aria-label="Aufwärm-/Drop-Satz zu {view.name}" onclick={() => onplus()}><Layers aria-hidden="true" />Aufwärm-/Drop-Satz</button>
			{:else if plusWhy}
				<p class="mute why"><Layers aria-hidden="true" />{plusWhy}</p>
			{/if}
			{#if onswap}
				<button class="secondary" aria-label="Übung tauschen: Alternative für {view.name}" onclick={() => onswap()}><ArrowLeftRight aria-hidden="true" />Übung tauschen</button>
			{/if}
			{#if ondone}
				<button class="secondary" aria-label="{doneOn ? 'Doch nicht erledigt' : 'Ohne Timer erledigt'}: {view.name}" onclick={() => ondone()}><Check aria-hidden="true" />{doneOn ? 'Doch nicht erledigt' : 'Ohne Timer erledigt'}</button>
			{/if}
			{#if onswitchdev}
				<button class="secondary" onclick={() => onswitchdev()}><ArrowLeftRight aria-hidden="true" />Rest auf anderem Gerät</button>
			{:else if onaddsec}
				<button class="secondary" onclick={() => onaddsec()}><Plus aria-hidden="true" />Weiteres Gerät</button>
			{/if}
			{#if interval}
				<a href="/intervall?von=einheit" onclick={() => onclose?.()}><Timer aria-hidden="true" /><span>Intervall-Timer</span><small>Einheit läuft weiter</small></a>
			{/if}
			{#if onrmsec}
				<button class="secondary" aria-label="Entfernen: {view.name}" onclick={() => onrmsec()}><Trash2 aria-hidden="true" />Entfernen</button>
			{/if}
			{#if paired}
				<button class="secondary" onclick={() => onunpair()}><Unlink aria-hidden="true" />Wechsel aufheben</button>
			{:else if pairName}
				<button class="secondary sub" onclick={() => onpair()}><Link aria-hidden="true" /><span><b>Mit nächster Übung im Wechsel</b><small>mit {short(pairName)}, nur heute</small></span></button>
			{/if}
			<!-- Prüfung 18. 12. 2026 (C1): die Übung und der Block lassen sich getrennt weglassen, wenn beides geht -->
			{#if canDrop}
				<button class="secondary" onclick={() => (prepWarn ? (warn = true) : ondrop())}><CircleSlash aria-hidden="true" />Heute weglassen</button>
			{/if}
			{#if blockSkip}
				<button class="secondary" onclick={() => onskipblock(blockSkip)}><CircleSlash aria-hidden="true" />{blockSkip.omit ? 'Rest weglassen' : `${blockSkip.name} heute weglassen`}</button>
			{/if}
			{#if onremove}
				<button class="secondary" onclick={() => onremove()}><ListX aria-hidden="true" />Nicht mehr in meinen Routinen</button>
			{/if}
			{#if blockHint}<p class="mute why bhint"><Info aria-hidden="true" />{blockHint}</p>{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	/* Liste wie in der Skizze: Zeilen mit Symbol, Text und leisem Detail rechts, Trennlinie statt Rahmen */
	.morelist { display: grid; }
	.morelist a, .morelist button { display: flex; align-items: center; justify-content: flex-start; gap: 10px; text-align: left; min-height: var(--row-min, 52px); border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: transparent; box-shadow: none; padding-inline: 2px; font-weight: 500; }
	.morelist a { color: var(--foreground); font-size: var(--fs-lg); text-decoration: none; }
	.morelist :is(button, a) > span { flex: 1; min-width: 0; }
	.bhint { margin-top: 8px; }
	.morelist :is(button, a) > small { flex: none; font-size: var(--fs-md); font-weight: 400; color: var(--muted-foreground); }
	.why { display: flex; gap: 10px; align-items: flex-start; margin: 4px 0; }
	.why :global(svg) { width: 20px; height: 20px; flex: none; }
	.morelist :is(button, a) :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.sub { min-height: var(--row-min-sub); padding-block: 6px; }
	.sub span { display: grid; gap: 1px; min-width: 0; }
	.sub small { font-size: var(--fs-sm); color: var(--muted-foreground); font-weight: 400; }
	.morelist .sub > span { flex: 1; }
</style>
