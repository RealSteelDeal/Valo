<script>
	// „In die Routine übernehmen“ (L-E12): Vorschau der Routine mit den markierten Abweichungen der Einheit, Speichern
	// nur mit Netz (Muster M-06, kein Vormerken). „Als neue Routine speichern“ legt eine Kopie mit den Änderungen an
	// (Name vorbelegt „<Routine> (Kopie)“). Aus dem Abschluss der Einheit und aus der Leseansicht im Verlauf.
	import BottomSheet from './BottomSheet.svelte';
	import { routineLabel, goneText } from './routineName.js';
	import NetOnly from './NetOnly.svelte';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import { net } from './net.svelte.js';
	import { openEdits, takeChanges, takeLine } from './liveEdit.js';
	import { saveRoutineChanges } from './planActions.js';
	import { createRoutine } from './routine.js';
	import { failReason } from './safeSend.js';
	import Dots from './Dots.svelte';
	import { keepRange } from './format.js';

	/**
	 * routine: eigene Routine der Einheit (Katalog, isOwnRoutine), edits: traceEdits(…), templates/exercises: Katalog.
	 * asCopy: gleich „Als neue Routine speichern“ (Leseansicht).
	 * ondone({ kind: 'saved' | 'copy', name, undo }) nach dem Speichern; die Seite zeigt den Hinweis mit Rückgängig.
	 */
	let { open = false, routine = null, edits = [], asCopy = false, templates = [], exercises = [], ondone, onclose } = $props();

	const exByKey = $derived(Object.fromEntries(exercises.map((e) => [e.key, e])));
	const view = $derived(open && routine ? openEdits(routine, edits, exercises) : { edits: [], routine: null, marks: {} });
	let copy = $state(false);
	let name = $state('');
	let busy = $state(false);
	let error = $state('');
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) { copy = asCopy; name = `${routineLabel(routine?.name || 'Routine')} (Kopie)`.slice(0, 60); error = ''; busy = false; }
		wasOpen = open;
	});
	const blockName = (b) => b.name || { sets: 'Kraft', cardio: 'Ausdauer', check: 'Vorbereitung', stretch: 'Dehnen' }[b.type] || 'Block';
	const pairLetter = (b, it) => {
		const pair = it.group ? b.items.filter((x) => x.group === it.group) : [];
		return pair.length > 1 ? String.fromCharCode(65 + pair.indexOf(it)) : '';
	};
	// die geänderte Zeile steht oft weiter unten im Rollkasten: beim Öffnen dorthin
	let pv = $state(null);
	$effect(() => {
		const first = pv?.querySelector('[data-changed]');
		if (first) pv.scrollTop = Math.max(0, first.offsetTop - pv.offsetTop - 40);
	});
	const canSave = $derived(net.online && !busy && !!view.routine && (!copy || name.trim().length > 0));

	async function save() {
		busy = true;
		error = '';
		try {
			if (copy) {
				const rec = await createRoutine({ name, kind: routine.kind, blocks: $state.snapshot(view.routine.blocks) }, templates.filter((t) => t.user && !t.archived));
				templates.push(rec);
				ondone?.({ kind: 'copy', name: rec.name, undo: null });
			} else {
				// Stand am Server zählt: jede Änderung prüft ihren Ausgangswert (schon übernommen = nichts zu tun)
				const res = await saveRoutineChanges({ ...routine, updated: '' }, takeChanges(routine.id, $state.snapshot(view.edits)), { templates, exercises });
				if (!res.ok) {
					error = res.reason === 'draft'
						? `„${routineLabel(routine.name)}“ hat einen offenen Entwurf. Erst die Routine öffnen und ihn speichern oder verwerfen.`
						: res.reason === 'gone' ? goneText(routine.name)
						: res.reason === 'invalid' ? 'Die Routine wäre so nicht gültig – im Plan bearbeiten.' : 'Die Routine hat sich inzwischen geändert – nichts mehr zu übernehmen.';
					busy = false;
					return;
				}
				ondone?.({ kind: 'saved', name: routine.name, undo: res.undo });
			}
		} catch (e) {
			error = failReason(e);
		}
		busy = false;
	}
</script>

<BottomSheet {open} {onclose} title={copy ? 'Als neue Routine speichern' : 'In die Routine übernehmen'} class="takesheet">
	{#if routine}
		<p class="tk-name">{routineLabel(routine.name).replace(/ · /g, '\u00a0·\u00a0')}</p>
		{#if !view.routine}
			<p class="mute">Schon in der Routine, nichts mehr zu übernehmen.</p>
		{:else}
			<p class="what">Heute anders: {view.edits.map((e) => e.text).join(', ')}</p>
			<!-- nur Blöcke mit Zeilen: die übrigen ändern sich nicht (V-018); Buchstaben nur für die Übungen eines Wechsels (E-020) -->
			<ol class="pv" aria-label="Vorschau der Routine" bind:this={pv}>
				{#each view.routine.blocks.filter((b) => b.type === 'sets' && b.items.length) as b (b.id)}
					<li class="pb"><b>{blockName(b)}</b>
							<ul>
								{#each b.items as it (it.id)}
									{@const m = view.marks[it.id]}
									<li class="pi" class:pair={!!pairLetter(b, it)} class:chg={!!m} data-changed={m ? '' : undefined}>
										<span class="pl">{#if pairLetter(b, it)}<span class="grp">{pairLetter(b, it)}</span>{/if}<Dots text={keepRange(takeLine(it, exByKey[it.exercise]))} /></span>
										{#if m}<small><PencilLine aria-hidden="true" />{m.join(', ')}</small>{/if}
									</li>
								{/each}
							</ul>
					</li>
				{/each}
			</ol>
			<label class="tgl"><span>Als neue Routine speichern<small>{routineLabel(routine.name)} bleibt, wie sie ist</small></span><input type="checkbox" role="switch" class="switch" bind:checked={copy} /></label>
			{#if copy}
				<label class="nm"><span>Name</span><input type="text" bind:value={name} maxlength="60" autocomplete="off" /></label>
			{/if}
			<NetOnly verb="Routinen ändern" />
			{#if error}<p class="err" role="alert">{error}</p>{/if}
			<button class="primary" disabled={!canSave} onclick={save}>{busy ? 'Speichert …' : copy ? 'Als neue Routine speichern' : 'In die Routine übernehmen'}</button>
		{/if}
	{/if}
</BottomSheet>

<style>
	.tk-name { margin: 0; font-weight: 600; font-size: var(--fs-lg); }
	.what { margin: 0; font-size: var(--fs-base); }
	.pv { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; max-height: 42vh; overflow-y: auto; }
	.pb > b { font-size: var(--fs-md); color: var(--muted-foreground); }
	.pb ul { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 2px; }
	.pi { display: grid; gap: 2px; padding: 8px 10px; border-radius: var(--radius-control); font-size: var(--fs-base); }
	.pi.pair { border-left: 3px solid var(--border); border-radius: 0; }
	.pi.chg { background: var(--muted); border-left: 3px solid var(--primary); }
	.pb small { display: flex; align-items: center; gap: 4px; font-size: var(--fs-sm); color: var(--primary-ink); }
	.pb small :global(svg) { width: 14px; height: 14px; flex: none; }
	.pl { display: flex; align-items: baseline; min-width: 0; }
	.pl :global(.tl-dots) { flex: 1; }
	.grp { flex: none; display: inline-block; min-width: 20px; margin-right: 6px; font-weight: 700; color: var(--muted-foreground); }
	.tgl { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; }
	.tgl span { display: grid; gap: 2px; }
	.tgl small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.nm { display: grid; gap: 4px; }
	.nm span { font-size: var(--fs-md); color: var(--muted-foreground); }
	.nm input { font-size: var(--fs-lg); min-height: var(--control-h); }
	.err { margin: 0; color: var(--destructive-ink); font-size: var(--fs-md); }
	.mute { margin: 0; color: var(--muted-foreground); font-size: var(--fs-md); }
</style>
