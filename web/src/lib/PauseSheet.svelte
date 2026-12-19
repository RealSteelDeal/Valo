<!--
	„Pause einlegen“ (L-S07, Gruppe G15, ganze Wochen): Urlaub oder krank. Dieselbe Pause wie „Serie pausieren“ im
	Verlauf (`users.progress.pauses`, Regeln in progressField.js: ab Montag dieser Woche, höchstens 4 Wochen, danach eine
	Woche Wartezeit), kein Grund-Feld (wäre eine Gesundheitsangabe). Wirkung: keine Erinnerungen (Go `slotOpen`, lokal
	`planNotifications`), Serie bleibt stehen. Nur im Tab Plan, nicht im Tag-Sheet. Speichert lokal zuerst (Kontofeld,
	offline nachgereicht); die Seite zeigt den Hinweis mit Rückgängig (`ondone(text, undo)`).
	Nachträglich (L-S07 Variante B, G15): `missed` = Kraft-Soll der Vorwoche nicht erreicht; dann bietet das Sheet einmal
	zusätzlich den Chip „Letzte Woche“ (nur die Vorwoche, Wartezeit gilt, `lastWeekOption`).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import { radioGroup } from './radioGroup.js';
	import { progress, pauseState, startPause, extendPause, endPause, changePauses, revertPauses, weekdayDay, lastWeekOption, pauseLastWeek } from './progressField.js';

	let { open = false, missed = false, onclose, ondone } = $props();

	let prog = $state(progress.get());
	$effect(() => progress.on((v) => (prog = v)));
	const st = $derived(pauseState(prog, new Date()));
	let weeks = $state(null);
	$effect(() => {
		if (open) weeks = null;
	});
	const last = $derived(st.mode === 'free' ? lastWeekOption(prog, missed, new Date()) : null);
	const opts = $derived(st.mode === 'free' ? st.options : st.mode === 'paused' ? st.extend : []);
	const picked = $derived(weeks === 'last' && last ? { weeks: 'last', to: last.to } : opts.find((o) => o.weeks === weeks) || null);

	function save(fn, text) {
		const at = new Date();
		const change = changePauses((p) => fn(p, at));
		if (!change) return;
		onclose?.();
		ondone?.(text(pauseState(progress.get(), at)), () => revertPauses(change));
	}
	// Text vorher festhalten: nach dem Speichern bietet das Sheet „Letzte Woche“ nicht mehr an (`picked` wird null)
	const lastText = (to) => () => `Letzte Woche pausiert, bis ${weekdayDay(to)}`;
	const go = () =>
		picked && (picked.weeks === 'last'
			? save((p, at) => pauseLastWeek(p, missed, at), lastText(picked.to))
			: st.mode === 'free'
			? save((p, at) => startPause(p, picked.weeks, at), (s) => `Pause bis ${weekdayDay(s.current.to)}`)
			: save((p, at) => extendPause(p, picked.weeks, at), (s) => `Pause verlängert bis ${weekdayDay(s.current.to)}`));
	const end = () => save((p, at) => endPause(p, at), (s) => `Pause endet am ${weekdayDay(s.current.to)}`);
</script>

<BottomSheet {open} {onclose} title="Pause einlegen">
	<div class="psheet" data-testid="pause-sheet">
		{#if st.mode === 'wait'}
			<p class="plead">Nächste Pause ab {weekdayDay(st.next)}. Nach einer Pause kommt erst eine Woche ohne.</p>
		{:else}
			{#if st.mode === 'paused'}<p class="plead">Pause bis {weekdayDay(st.current.to)}.{#if opts.length}{' '}Verlängern?{/if}</p>{/if}
			{#if opts.length}
				<p class="tl-group-label" id="pause-until">Bis wann?</p>
				<div class="pchips" role="radiogroup" aria-labelledby="pause-until" use:radioGroup>
					{#if last}
						<button type="button" role="radio" class="pchip" aria-checked={weeks === 'last'} onclick={() => (weeks = 'last')} data-testid="pause-last">
							<b>Letzte Woche</b>{' '}<small>bis {weekdayDay(last.to)}</small>
						</button>
					{/if}
					{#each opts as o (o.weeks)}
						<button type="button" role="radio" class="pchip" aria-checked={weeks === o.weeks} aria-label="{o.weeks === 1 ? 'Diese Woche' : `${o.weeks} Wochen`}, bis {weekdayDay(o.to)}" onclick={() => (weeks = o.weeks)}>
							<b>{o.weeks === 1 ? 'Diese Woche' : `${o.weeks} Wochen`}</b><small>bis {weekdayDay(o.to)}</small>
						</button>
					{/each}
				</div>
			{/if}
			<p class="tl-group-label">In der Pause</p>
			<ul class="plist">
				<li>Keine Erinnerungen</li>
				<li>Serie bleibt stehen</li>
			</ul>
			{#if weeks === 'last'}<p class="pnote">Die verpasste Woche bricht deine Serie dann nicht. Danach kommt erst eine Woche ohne Pause.</p>{/if}
			{#if st.mode === 'paused' && st.canEnd}
				<button type="button" class="secondary" onclick={end}>Pause beenden</button>
			{/if}
			{#if opts.length}
				<div class="pbar">
					{#if !picked}<p class="pnote">Wähle, wie lange.</p>{/if}
					<button type="button" class="primary" disabled={!picked} onclick={go}>{picked?.weeks === 'last' ? 'Letzte Woche pausieren' : picked ? `Pause bis ${weekdayDay(picked.to)}` : 'Pause einlegen'}</button>
				</div>
			{/if}
		{/if}
	</div>
</BottomSheet>

<style>
	.psheet { display: grid; gap: 12px; }
	.plead { margin: 0; font-size: var(--fs-base); line-height: 1.4; }
	.pchips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pchip { min-height: 56px; display: grid; justify-items: start; align-content: center; gap: 2px; padding: 6px 12px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); text-align: left; }
	.pchip b { font-size: var(--fs-lg); font-weight: 600; }
	.pchip small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.pchip[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.pchip[aria-checked='true'] small { color: var(--primary-ink); }
	.plist { margin: 0; padding-left: 20px; font-size: var(--fs-md); color: var(--muted-foreground); line-height: 1.6; }
	.pbar { position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); display: grid; gap: 8px; margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom)); background: var(--card); border-top: 1px solid var(--border); }
	.pbar .primary { width: 100%; }
	.pnote { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
</style>
