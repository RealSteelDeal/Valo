<script>
	// Drop-Satz erfassen oder ändern: gehört zum vorherigen Arbeitssatz, kein eigener geplanter Satz, keine Pause.
	import { untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import NumStepper from './NumStepper.svelte';
	import { LIMIT, validKg, validReps } from './edit.js';

	/** view: { title, name, kg, reps, failure, assisted, step?, edit } (kg/reps als Text, step = kleinster Gewichtsschritt der Übung, sonst 2,5); onsave({ kg, reps, failure }). */
	let { open = false, view = null, onsave, ondelete, onclose } = $props();

	let kg = $state('');
	let reps = $state('');
	let failure = $state(false);
	let err = $state('');
	$effect.pre(() => {
		const v = view;
		untrack(() => {
			if (!v) return;
			kg = v.kg;
			reps = v.reps;
			failure = !!v.failure;
			err = '';
		});
	});
	const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
	function save() {
		const k = num(kg);
		const r = Math.round(num(reps));
		if (!validKg(k)) { err = `Gewicht zwischen 0 und ${LIMIT.kg} kg eintragen.`; return; }
		if (!validReps(r) || !(r > 0)) { err = `Wiederholungen zwischen 1 und ${LIMIT.reps} eintragen.`; return; }
		onsave?.({ kg: k, reps: r, failure });
	}
</script>

<BottomSheet {open} {onclose} title={view?.title ?? ''}>
	{#if view}
		<p class="mute">{view.name}</p>
		<div class="two">
			<NumStepper bind:value={kg} step={view.step || 2.5} max={500} label={view.assisted ? 'Gegengewicht (kg)' : 'Gewicht (kg)'} name="Gewicht Drop-Satz" onchange={() => (err = '')} />
			<NumStepper bind:value={reps} step={1} max={100} decimal={false} label="Wiederholungen" name="Wiederholungen Drop-Satz" onchange={() => (err = '')} />
		</div>
		<label class="tgl"><span>Bis Muskelversagen</span><input type="checkbox" role="switch" class="switch" bind:checked={failure} /></label>
		{#if err}<p class="err" role="alert">{err}</p>{/if}
		<button class="primary" onclick={save}>{view.edit ? 'Speichern' : 'Erfassen'}</button>
		{#if view.edit}<button class="danger-out" onclick={() => ondelete?.()}>Drop-Satz löschen</button>{/if}
		<button onclick={() => onclose?.()}>Abbrechen</button>
	{/if}
</BottomSheet>

<style>
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	.tgl { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-size: var(--fs-lg); cursor: pointer; }
	.err { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.danger-out { color: var(--destructive-ink); background: transparent; }
	p { margin: 0; }
</style>
