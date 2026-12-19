<script>
	// „Als Routine speichern“ nach einer Einheit ohne Routine (Lukas 18. 12. 2026): Name, Vorschau der Übungen mit den
	// gemachten Sätzen, Speichern nur mit Netz (Muster M-06, wie „In die Routine übernehmen“). Die Seite zeigt danach den
	// Hinweis „Neue Routine … angelegt“ mit Rückgängig (archiviert die Routine).
	import BottomSheet from './BottomSheet.svelte';
	import NetOnly from './NetOnly.svelte';
	import { net } from './net.svelte.js';
	import { takeLine } from './liveEdit.js';
	import { createRoutine, archiveRoutine } from './routine.js';
	import { failReason } from './safeSend.js';

	/** blocks: freeRoutineBlocks(…), started: Start der Einheit (ISO), templates/exercises: Katalog. */
	let { open = false, blocks = null, started = '', templates = [], exercises = [], ondone, onclose } = $props();

	const exByKey = $derived(Object.fromEntries(exercises.map((e) => [e.key, e])));
	const items = $derived(blocks?.[0]?.items || []);
	let name = $state('');
	let busy = $state(false);
	let error = $state('');
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) {
			const d = started ? new Date(started) : new Date();
			name = `Routine vom ${d.getDate()}.${d.getMonth() + 1}.`;
			error = '';
			busy = false;
		}
		wasOpen = open;
	});
	const canSave = $derived(net.online && !busy && items.length > 0 && name.trim().length > 0);

	async function save() {
		busy = true;
		error = '';
		try {
			const rec = await createRoutine({ name, kind: 'kraft', blocks: $state.snapshot(blocks) }, templates.filter((t) => t.user && !t.archived));
			templates.push(rec);
			// den Proxy in templates markieren, nicht das rohe rec (sonst bliebe die Routine im Plan sichtbar)
			const archive = () => { const t = templates.find((x) => x.id === rec.id); if (t) t.archived = true; };
			ondone?.({ name: rec.name, undo: () => archiveRoutine(rec).then(archive) });
		} catch (e) {
			error = failReason(e);
		}
		busy = false;
	}
</script>

<BottomSheet {open} {onclose} title="Als Routine speichern" class="freesheet">
	<label class="nm"><span>Name</span><input type="text" bind:value={name} maxlength="60" autocomplete="off" /></label>
	<ul class="pv" aria-label="Übungen der Routine">
		{#each items as it (it.id)}
			<li>{#if it.group}<span class="grp">{it.group}</span>{/if}{takeLine(it, exByKey[it.exercise])}</li>
		{/each}
	</ul>
	<p class="mute">Ändern kannst du sie danach im Plan.</p>
	<NetOnly verb="Routinen anlegen" />
	{#if error}<p class="err" role="alert">{error}</p>{/if}
	<button class="primary" disabled={!canSave} onclick={save}>{busy ? 'Speichert …' : 'Als Routine speichern'}</button>
</BottomSheet>

<style>
	.nm { display: grid; gap: 4px; }
	.nm span { font-size: var(--fs-md); color: var(--muted-foreground); }
	.nm input { font-size: var(--fs-lg); min-height: var(--control-h); }
	.pv { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; max-height: 42vh; overflow-y: auto; }
	.pv li { padding: 8px 10px; border-radius: var(--radius-control); background: var(--muted); font-size: var(--fs-base); }
	.grp { display: inline-block; min-width: 20px; margin-right: 6px; font-weight: 700; color: var(--muted-foreground); }
	.err { margin: 0; color: var(--destructive-ink); font-size: var(--fs-md); }
	.mute { margin: 0; color: var(--muted-foreground); font-size: var(--fs-md); }
</style>
