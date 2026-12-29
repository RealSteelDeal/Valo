<script>
	import { routineLabel } from '$lib/routineName.js';
	import { removeQuestion } from '$lib/planActions';
	import { LIVE_BLOCKED, netOnly } from '$lib/words.js';
	import { live } from '$lib/live.svelte.js';
	import Timer from '@lucide/svelte/icons/timer';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import SheetAsk from '$lib/SheetAsk.svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Copy from '@lucide/svelte/icons/copy';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash from '@lucide/svelte/icons/trash';
	import { usePlan } from './context.js';

	// Sheet einer Routine (Kürzer, Umbenennen, Kopieren, Reihenfolge, Löschen) und „Umbenennen“.
	const pl = usePlan();
	const { askRemove, copy, doRename, moveBy, openBudget, remove, startRename } = pl;
	const online = $derived(pl.online);
	const unplanned = $derived(pl.unplanned);
	const menuFor = $derived(pl.menuFor);
	const menu = $derived(pl.menu);
	const renaming = $derived(pl.renaming);
	const newName = $derived(pl.newName);
	const renameView = $derived(pl.renameView);
	const delAsk = $derived(pl.delAsk);
	const delDays = $derived(pl.delDays);
</script>

<BottomSheet open={!!menuFor} onclose={() => (pl.menuFor = null)} close={!delAsk} title={delAsk ? 'Routine löschen?' : routineLabel(menu?.name)}>
	{#if menu && delAsk}
		<SheetAsk text={removeQuestion(routineLabel(menu.name), delDays)} label="Routine löschen" onconfirm={remove} oncancel={() => (pl.delAsk = false)} />
	{:else if menu}
		<div class="acts">
			<button onclick={openBudget} disabled={!!live.s} aria-label={live.s ? `Kürzer: Einheit kürzen – ${LIVE_BLOCKED}` : 'Kürzer: Einheit kürzen'}><Timer aria-hidden="true" />Kürzer</button>
			{#if live.s}<p class="mute blockedm">{LIVE_BLOCKED}.</p>{/if}
			<button onclick={startRename}><Pencil aria-hidden="true" />Umbenennen</button>
			<button onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
			{#if unplanned.length > 1 && unplanned.some((x) => x.id === menu.id)}
				<!-- Nur in „Nicht im Wochenplan“: geplante Routinen stehen nach Wochentag -->
				<button onclick={() => moveBy(-1)} disabled={unplanned[0]?.id === menu.id}><ArrowUp aria-hidden="true" />Nach oben</button>
				<button onclick={() => moveBy(1)} disabled={unplanned.at(-1)?.id === menu.id}><ArrowDown aria-hidden="true" />Nach unten</button>
			{/if}
			<button class="danger-text" onclick={askRemove}><Trash aria-hidden="true" />Löschen</button>
		</div>
		{#if !online}<p class="mute">{netOnly('Routinen ändern')}</p>{/if}
	{/if}
</BottomSheet>

<BottomSheet open={!!renaming} onclose={() => (pl.renaming = null)} title="Umbenennen">
	{#if renameView}
		<form class="rform" onsubmit={(e) => { e.preventDefault(); doRename(); }}>
			<label>Name <input bind:value={() => newName, (v) => (pl.newName = v)} maxlength="60" enterkeyhint="done" aria-invalid={!newName.trim()} /></label>
			<button class="primary">Speichern</button>
		</form>
	{/if}
</BottomSheet>

<style>
	.blockedm { margin: 8px 2px 0; font-size: var(--fs-md); }
	.acts { display: grid; gap: 6px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: var(--fs-lg); }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger-text { color: var(--destructive-ink); }
	.rform { display: grid; gap: 14px; }
	.rform label { display: grid; gap: 6px; font-weight: 600; }
	.rform input { width: 100%; font-weight: 400; }
	.rform .primary { min-height: var(--btn-height); font-size: var(--fs-xl); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
