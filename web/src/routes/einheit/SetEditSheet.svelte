<script>
	import RirPicker from '$lib/RirPicker.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { live } from '$lib/live.svelte.js';
	import { formatSet } from '$lib/exercises';
	import { validKg, validReps, validSeconds } from '$lib/edit';
	import { RIR_ASK } from '$lib/cardline';
	import { dropLabel } from '$lib/loadRef.js';
	import { useSession } from './context.js';
	import StepperCol from './StepperCol.svelte';

	// Sheet „Satz n ändern“: Werte, Reserve, Drop-Sätze, Speichern und Löschen; die Frage zu einem auffälligen Satz
	// (M-12) steht oben. Zustand und Abläufe kommen aus der Seite (context.js).
	const e = useSession();
	const { confirmSet, deleteDrop, deleteEdit, editDrop, exByKey, num, saveEdit, stepEdit } = e;
	const s = $derived(live.s);
	const editView = $derived(e.editView);


</script>

<BottomSheet open={e.editOpen} onclose={() => (e.editSet = null)} title={editView ? `${editView.kind === 'warm' ? 'Aufwärmsatz' : 'Satz'}\u00a0${editView.i + 1} ändern` : ''}>
	{#if editView}
			{@const t = editView.it.tracking}
			<p class="mute">{editView.it.name}</p>
			{#if editView.check}
				<!-- M-12: Frage zum auffälligen Satz oben, „Stimmt“ bestätigt ohne Änderung -->
				<div class="checkq" role="note"><p>{editView.check}</p><button onclick={() => { confirmSet(editView.it, editView.i); e.editSet = null; }}>Stimmt</button></div>
			{/if}
			<!-- Wie die Karte (Prüfung 18. 12. 2026, E3): Beschriftung unter dem Feld, Gewicht mit Bezug („Gewicht je Hantel (kg)“) -->
			<div class="steppers" class:one={t === 'bodyweight'}>
				{#if t === 'time'}
					<StepperCol inputmode="numeric" bind:value={editView.sec} oninput={() => (editView.err = '')} aria-invalid={!!editView.err && !validSeconds(Math.round(num(editView.sec)))} aria-label="Sekunden Satz {editView.i + 1}" minus="Sekunden weniger" plus="Sekunden mehr" onstep={(d) => stepEdit('sec', d)} cap="Sekunden" />
				{/if}
				{#if t !== 'bodyweight'}
					<StepperCol inputmode="decimal" bind:value={editView.kg} oninput={() => (editView.err = '')} aria-invalid={!!editView.err && !validKg(num(editView.kg))} aria-label="Gewicht Satz {editView.i + 1}" aria-describedby="edit-kg-cap" minus="Gewicht weniger" plus="Gewicht mehr" onstep={(d) => stepEdit('kg', d)} cap={dropLabel(exByKey[editView.it.key] ?? editView.it, t)} capId="edit-kg-cap" />
				{/if}
				{#if t !== 'time'}
					<StepperCol inputmode="numeric" bind:value={editView.reps} oninput={() => (editView.err = '')} aria-invalid={!!editView.err && !validReps(Math.round(num(editView.reps)))} aria-label="Wiederholungen Satz {editView.i + 1}" minus="Wiederholungen weniger" plus="Wiederholungen mehr" onstep={(d) => stepEdit('reps', d)} cap="Wiederholungen" />
				{/if}
			</div>
			{#if editView.kind === 'work' && t !== 'time'}
				<RirPicker title="Satz {editView.i + 1}: {RIR_ASK}" label="Wiederholungen in Reserve, Satz {editView.i + 1} {editView.it.name}" rpe={editView.rpe} failure={editView.failure} onpick={(v) => Object.assign(editView, v)} />
			{/if}
			{#if editView.kind === 'work'}
				{@const drops = s.sets[editView.it.id]?.[editView.i]?.drops || []}
				{#if drops.length}
					<h3 class="sec tl-card-title">Drop-Sätze</h3>
					<ul class="drops">
						{#each drops as d, j (j)}
							<li>
								<span>Drop{'\u00a0'}{j + 1}: {formatSet(d, t)}{d.failure ? ' · Versagen' : ''}</span>
								<button onclick={() => editDrop(editView.it, editView.i, j)} aria-label="Ändern: Drop {j + 1}">Ändern</button>
								<button class="danger-out" onclick={() => deleteDrop(editView.it, editView.i, j)} aria-label="Löschen: Drop {j + 1}">Löschen</button>
							</li>
						{/each}
					</ul>
				{/if}
			{/if}
			{#if editView.err}<p class="err" role="alert">{editView.err}</p>{/if}
			<button class="primary" onclick={saveEdit}>Speichern</button>
			<button class="danger-out" onclick={deleteEdit}>Satz löschen</button>
		
	{/if}
</BottomSheet>

<style>
	.steppers { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
	.steppers.one { grid-template-columns: 1fr; }
	.sec { margin: 8px 0 0; font-size: var(--fs-lg); }
	/* Frage zum auffälligen Satz im Sheet „Satz ändern“ (dieselbe Fläche wie im Abschluss, FinishView) */
	.checkq { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 12px; border: 1px solid var(--warning); border-radius: var(--radius-control); }
	.checkq p { margin: 0; flex: 1 1 100%; font-size: var(--fs-md); }
	.checkq button { min-height: 44px; }
	.drops { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.drops li { display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 10px; background: var(--muted); border-radius: var(--radius-control); font-size: var(--fs-base); }
	.drops li span { flex: 1; min-width: 0; }
	.drops button { flex: none; padding: 0 10px; }
	.danger-out { color: var(--destructive-ink); background: transparent; }
	.err { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
</style>
