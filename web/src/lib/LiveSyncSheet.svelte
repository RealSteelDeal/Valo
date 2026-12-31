<!--
	Laufende Einheit geräteübergreifend (Konzept docs/konzepte/einheit-geraete.md): Rückfrage, wenn beide Geräte dieselbe
	Stelle ohne Netz verschieden geändert haben bzw. die Einheit anderswo schon gespeichert wurde, und der Hinweis, wenn
	eine hier geöffnete Einheit anderswo gespeichert wurde. Einmal im Layout. Hauptaktion = der neuere bzw. sichere Stand, bei zwei verschiedenen Einheiten die des Geräts in der Hand (`view.first`, Lukas 24. 12. 2026)
	(G); Schließen ohne Wahl fragt beim nächsten Vordergrund erneut (`snoozeConflict`), nichts geht verloren.
-->
<script>
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';
	import { live } from './live.svelte.js';
	import { liveSync, resolveConflict, snoozeConflict, ownDevice } from './liveSync.svelte.js';
	import { routineLabel } from './routineName.js';
	import { conflictText, setCount, clockOf, setDiffs, endedText, endedTitle } from './liveMerge.js';

	let busy = $state(false);
	const keep = holder();
	const keepGone = holder();
	const c = $derived(liveSync.conflict && !liveSync.snoozed ? liveSync.conflict : null);
	// L-E21: beim Ende Gerät, gespeichert/verworfen und Zeit des beendenden Geräts (lastEnd), sonst der letzte Stand
	const endOf = (c) => (c.kind === 'ended' && c.cur?.lastEnd && c.cur.lastEnd.sid === live.s?.sid ? c.cur.lastEnd : null);
	const view = $derived(keep(c ? (() => {
		const le = endOf(c);
		return conflictText(c.kind, { device: le ? le.device : c.cur?.device, own: ownDevice(), at: clockOf(le ? le.at : c.cur?.updated), name: routineLabel(c.cur?.state?.plan?.name || ''), saved: le ? !!le.saved : null, ...(c.kind === 'other' ? { sets: setCount(c.cur?.state), here: routineLabel(live.s?.plan?.name || ''), hereSets: setCount(live.s) } : {}), ...(c.kind === 'both' ? { diffs: setDiffs(c.cur?.state, live.s, c.conflicts) } : {}) });
	})() : null));
	// Nur auf der Einheit-Seite: dort verschwindet die Einheit unter den Fingern; anderswo genügt die Startseite.
	const gone = $derived(liveSync.endedElsewhere && page.url.pathname.startsWith('/einheit') ? liveSync.endedElsewhere : null);
	const goneView = $derived(keepGone(gone ? { text: endedText({ device: gone.device, own: ownDevice(), at: gone.at, saved: gone.saved ?? null }) } : null));

	async function choose(choice) {
		busy = true;
		try { await resolveConflict(choice); } finally { busy = false; }
		if (!live.s && page.url.pathname.startsWith('/einheit')) goto('/');
	}
	function leave() {
		liveSync.endedElsewhere = null;
		goto('/');
	}
	$effect(() => {
		// Hinweis gilt nur für den Moment: außerhalb der Einheit-Seite verfällt er.
		if (liveSync.endedElsewhere && !page.url.pathname.startsWith('/einheit')) liveSync.endedElsewhere = null;
	});
</script>

<BottomSheet open={!!c} onclose={snoozeConflict} title={view?.title || ''} class="tl-confirm">
	{#if view}
		<p class="text">{view.text}</p>
		{#if view.lines}<ul class="diffs">{#each view.lines as l (l)}<li>{l}</li>{/each}</ul>{/if}
		{@const first = view.first === 'local' ? 'local' : 'remote'}
		<button class="primary" disabled={busy} onclick={() => choose(first)} data-live={first}>{view.primary}</button>
		<button class="secondary" disabled={busy} onclick={() => choose(first === 'local' ? 'remote' : 'local')} data-live={first === 'local' ? 'remote' : 'local'}>{view.secondary}</button>
	{/if}
</BottomSheet>

<BottomSheet open={!!gone && !c} onclose={leave} title={endedTitle(gone?.saved)} class="tl-confirm">
	{#if goneView}
		<p class="text">{goneView.text}</p>
		<button class="primary" onclick={leave}>Zum Start</button>
	{/if}
</BottomSheet>

<style>
	.diffs { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; font-weight: 600; }
	.text { margin: 0; font-size: var(--fs-lg); line-height: 1.45; }
</style>
