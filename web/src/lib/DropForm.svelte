<script>
	// Felder eines Drop-Satzes (Gewicht, Wiederholungen, bis Muskelversagen) mit Prüfung; ein Baustein für „Drop-Satz“ im
	// Plus-Sheet der Einheit (L-E25) und für Erfassen/Ändern im DropSheet. Das Gewichtsfeld nennt den Bezug der Übung
	// (M-08, `dropLabel`: „Gewicht je Hantel (kg)“, „Gegengewicht (kg)“ …).
	import { untrack } from 'svelte';
	import NumStepper from './NumStepper.svelte';
	import { LIMIT, validKg, validReps } from './edit.js';

	/**
	 * view: { kg, reps, failure?, step?, label } (kg/reps als Text, step = kleinster Gewichtsschritt der Übung, sonst 2,5);
	 * onsave({ kg, reps, failure }); saveText: Text der Hauptaktion; children: weitere Knöpfe unter der Hauptaktion;
	 * bind:dirty: geändert gegenüber dem Vorschlag (das Sheet fragt dann vor dem Schließen nach).
	 */
	let { view, saveText, onsave, children, dirty = $bindable(false) } = $props();

	let kg = $state('');
	let reps = $state('');
	let failure = $state(false);
	let err = $state('');
	let start = $state('');
	$effect.pre(() => {
		const v = view;
		untrack(() => {
			if (!v) return;
			kg = v.kg;
			reps = v.reps;
			failure = !!v.failure;
			err = '';
			start = JSON.stringify([String(kg), String(reps), failure]);
		});
	});
	$effect(() => {
		dirty = !!start && JSON.stringify([String(kg), String(reps), failure]) !== start;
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

<div class="two">
	<NumStepper bind:value={kg} step={view.step || 2.5} max={500} label={view.label || 'Gewicht (kg)'} name="Gewicht Drop-Satz" onchange={() => (err = '')} />
	<NumStepper bind:value={reps} step={1} max={100} decimal={false} label="Wiederholungen" name="Wiederholungen Drop-Satz" onchange={() => (err = '')} />
</div>
<label class="tgl"><span>Bis Muskelversagen</span><input type="checkbox" role="switch" class="switch" bind:checked={failure} /></label>
{#if err}<p class="err" role="alert">{err}</p>{/if}
<button class="primary" onclick={save}>{saveText}</button>
{@render children?.()}

<style>
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	.tgl { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-size: var(--fs-lg); cursor: pointer; }
	.err { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
</style>
