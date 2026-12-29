<script>
	import { routineLabel } from '$lib/routineName.js';
	import Share from '@lucide/svelte/icons/share';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import SheetAsk from '$lib/SheetAsk.svelte';
	import Copy from '@lucide/svelte/icons/copy';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trash from '@lucide/svelte/icons/trash';
	import Play from '@lucide/svelte/icons/play';
	import { live } from '$lib/live.svelte.js';
	import Segment from '$lib/Segment.svelte';
	import { useEditor } from './context.js';

	// Sheet der Routine: Art, Starten, Kopieren, Teilen, Verwerfen, Löschen.
	const ed = useEditor();
	const { KIND_OPTS, askRemove, copy, discard, openShare, remove, start } = ed;
	const routine = $derived(ed.routine);
	const form = $derived(ed.form);
	const online = $derived(ed.online);
	const dirty = $derived(ed.dirty);
	const menu = $derived(ed.menu);
	const delAsk = $derived(ed.delAsk);
	const delText = $derived(ed.delText);
</script>

<BottomSheet open={menu} onclose={() => (ed.menu = false)} close={!delAsk} title={delAsk ? 'Routine löschen?' : routineLabel(form?.name) || 'Routine'}>
	{#if form && delAsk}
		<SheetAsk text={delText} label="Routine löschen" onconfirm={remove} oncancel={() => (ed.delAsk = false)} />
	{:else if form}
		<div class="sheetform">
			<div class="fld">
				<span class="lbl" id="kind-l">Art</span>
				<Segment options={KIND_OPTS} value={form.kind} labelledby="kind-l" onchange={(k) => (form.kind = k)} />
			</div>
			<div class="acts">
				{#if routine?.id}<button onclick={start} disabled={dirty || !!live.s}><Play aria-hidden="true" />Starten</button>{/if}
				<button onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
				{#if form.blocks.length}<button onclick={openShare} aria-haspopup="dialog"><Share aria-hidden="true" />Teilen</button>{/if}
				<button onclick={discard} disabled={!dirty}><RotateCcw aria-hidden="true" />Änderungen verwerfen</button>
				{#if routine?.user}<button class="danger-text" onclick={askRemove}><Trash aria-hidden="true" />Löschen</button>{/if}
			</div>
			{#if routine?.id && dirty}<p class="mute">Starten geht nach dem Speichern.</p>{/if}
			{#if !online}<p class="mute">Kopieren und Löschen gehen nur mit Netz.</p>{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	.sheetform { display: grid; gap: 16px; }
	.fld { display: grid; gap: 6px; }
	.lbl { font-weight: 600; }
	.acts { display: grid; gap: 6px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: var(--fs-lg); }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger-text { color: var(--destructive-ink); }
</style>
