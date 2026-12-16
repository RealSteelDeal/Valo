<script>
	// Aufwärm- oder Drop-Satz zu einer Übung hinzufügen (aus +page.svelte gelöst, Prüfung B4)
	// L-E25: „Drop-Satz“ klappt im selben Sheet auf (keine gestapelten Sheets), Gewicht vorbelegt (dropLoad, G),
	// Hauptaktion „Drop-Satz erfassen“; Ändern eines erfassten Drop-Satzes bleibt im DropSheet.
	import { untrack } from 'svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import NumStepper from '$lib/NumStepper.svelte';
	import { LIMIT, validKg, validReps } from '$lib/edit.js';
	import Plus from '@lucide/svelte/icons/plus';

	/**
	 * view: { it, opts: plusOptions(…), warm: Text der Aufwärmsätze, after: Satznummer,
	 *   drop?: { kg, reps, assisted, step } (aufgeklappt) }; onsavedrop({ kg, reps, failure })
	 */
	let { open = false, view = null, onwarm, ondrop, onsavedrop, onclose } = $props();

	let kg = $state('');
	let reps = $state('');
	let failure = $state(false);
	let err = $state('');
	$effect.pre(() => {
		const d = view?.drop;
		untrack(() => {
			if (!d) return;
			kg = d.kg;
			reps = d.reps;
			failure = false;
			err = '';
		});
	});
	const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
	function save() {
		const k = num(kg);
		const r = Math.round(num(reps));
		if (!validKg(k)) { err = `Gewicht zwischen 0 und ${LIMIT.kg}\u00a0kg eintragen.`; return; }
		if (!validReps(r) || !(r > 0)) { err = `Wiederholungen zwischen 1 und ${LIMIT.reps} eintragen.`; return; }
		onsavedrop?.({ kg: k, reps: r, failure });
	}
</script>

<BottomSheet {open} {onclose} title={view?.drop ? `Drop-Satz nach Satz ${view.after}` : 'Aufwärm- oder Drop-Satz'}>
	{#if view?.drop}
		<p class="mute">{view.it.name}</p>
		<div class="two">
			<NumStepper bind:value={kg} step={view.drop.step || 2.5} max={500} label={view.drop.assisted ? 'Gegengewicht (kg)' : 'Gewicht (kg)'} name="Gewicht Drop-Satz" onchange={() => (err = '')} />
			<NumStepper bind:value={reps} step={1} max={100} decimal={false} label="Wiederholungen" name="Wiederholungen Drop-Satz" onchange={() => (err = '')} />
		</div>
		<label class="tgl"><span>Bis Muskelversagen</span><input type="checkbox" role="switch" class="switch" bind:checked={failure} /></label>
		{#if err}<p class="err" role="alert">{err}</p>{/if}
		<button class="primary" onclick={save}>Drop-Satz erfassen</button>
		<button class="tl-textbtn mclose" onclick={onclose}>Abbrechen</button>
	{:else if view}
		{@const o = view.opts}
		<p class="mute">{view.it.name}</p>
		<div class="morelist">
			{#if o.warm}
				<button class="secondary plusopt" disabled={!o.warm.ok} onclick={onwarm}><Plus aria-hidden="true" /><span><b>Aufwärmsätze</b><small>{o.warm.ok ? view.warm : o.warm.why}</small></span></button>
			{/if}
			<button class="secondary plusopt" disabled={!o.drop.ok} onclick={ondrop}><Plus aria-hidden="true" /><span><b>Drop-Satz</b><small>{o.drop.ok ? `nach Satz ${view.after}` : o.drop.why}</small></span></button>
		</div>
		<button class="tl-textbtn mclose" onclick={onclose}>Abbrechen</button>
	{/if}
</BottomSheet>

<style>
	.morelist { display: grid; gap: 8px; }
	.morelist button { justify-content: flex-start; gap: 10px; text-align: left; }
	.morelist button :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	/* Auswahlzeile mit Untertitel (N1): --row-min-sub statt 44 px (Korrektur B2, B26) */
	.plusopt { min-height: var(--row-min-sub); padding-block: 6px; }
	.plusopt span { display: grid; gap: 1px; min-width: 0; }
	.plusopt small { font-size: var(--fs-sm); color: var(--mute); font-weight: 400; }
	/* Gesperrt: nur Titel und Icon gedimmt, der Grund bleibt voll lesbar (wie .tl-choice:disabled) */
	.plusopt:disabled { opacity: 1; cursor: not-allowed; }
	.plusopt:disabled b, .plusopt:disabled > :global(svg) { opacity: .45; }
	.mclose { justify-self: center; }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	.tgl { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-size: var(--fs-lg); cursor: pointer; }
	.err { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
</style>
