<script>
	// „Satz ändern“ beim Bearbeiten (L-E24): dieselbe Bedienung wie in der Einheit – Gewicht und Wdh (bzw. Sekunden) mit
	// −/+, Satzart Arbeitssatz | Aufwärmen | Drop, „Bis Muskelversagen“ (nicht bei Aufwärmen), Reserve (nur Arbeitssatz,
	// nicht bei Zeit) und „Satz löschen“. Das Sheet ändert einen eigenen Entwurf; „Fertig“ übernimmt ihn ins Formular
	// (gespeichert wird erst mit „Änderungen speichern“), Schließen mit Änderungen fragt nach (Muster B0).
	import BottomSheet from './BottomSheet.svelte';
	import RirPicker from './RirPicker.svelte';
	import NumStepper from './NumStepper.svelte';
	import Segment from '$lib/Segment.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { setErrors, numIn } from './edit.js';
	import { RIR_ASK } from './cardline.js';

	/**
	 * view: { title, name, tracking, unit („kg mit Stange“), step (kg-Schritt) } (bleibt beim Ausblenden stehen),
	 * set: Satz des Formulars { kg, reps, seconds, type, failure, rpe }, onsave(werte), ondelete(), onclose().
	 */
	let { open = false, view = null, set = null, onsave, ondelete, onclose } = $props();

	const TYPES = [{ key: '', label: 'Arbeitssatz' }, { key: 'warmup', label: 'Aufwärmen' }, { key: 'drop', label: 'Drop' }];
	const pick = (x) => ({ kg: numIn(x?.kg ?? ''), reps: String(x?.reps ?? ''), seconds: String(x?.seconds ?? ''), type: x?.type || '', failure: !!x?.failure, rpe: Number(x?.rpe) || 0 });

	let draft = $state(null);
	let start = '';
	let tried = $state(false);
	let seen = null;
	// Neuer Entwurf je Öffnen (view wechselt mit jedem Tipp auf einen Satz)
	$effect.pre(() => {
		if (open && view && set && view !== seen) {
			seen = view;
			draft = pick(set);
			start = JSON.stringify(draft);
			tried = false;
		}
		if (!open) seen = null;
	});
	const t = $derived(view?.tracking || 'weight_reps');
	const errs = $derived(draft ? setErrors(draft, t) : {});
	const dirty = $derived(!!draft && open && JSON.stringify(draft) !== start);

	// Aufwärmsatz: nie Versagen, ohne Reserve. Drop: Versagen möglich, Reserve nicht.
	function setType(type) {
		const failure = type !== 'warmup' && draft.failure;
		Object.assign(draft, { type, failure, rpe: type ? 0 : failure ? 10 : Number(draft.rpe) || 0 });
	}
	function setFailure(on) {
		Object.assign(draft, { failure: on, rpe: draft.type ? 0 : on ? 10 : 0 });
	}
	function done() {
		tried = true;
		if (Object.keys(errs).length) return;
		onsave?.($state.snapshot(draft));
	}
	const kgLabel = $derived(t === 'time' ? 'Zusatzgewicht' : t === 'assisted' ? 'Gegengewicht' : 'Gewicht');
</script>

<BottomSheet {open} {onclose} {dirty} title={view?.title ?? ''} class="setsheet">
	{#if view && draft}
		<p class="mute exname">{view.name}</p>
		<div class="steps" class:one={t === 'bodyweight'}>
			{#if t === 'time'}
				<div class="cell">
					<NumStepper bind:value={draft.seconds} step={5} min={0} max={3600} decimal={false} label="Sekunden" name="Sekunden {view.title}" />
					{#if tried && errs.seconds}<small class="err" role="alert">{errs.seconds}</small>{/if}
				</div>
			{/if}
			{#if t !== 'bodyweight'}
				<div class="cell">
					<NumStepper bind:value={draft.kg} step={view.step || 2.5} min={0} max={1000} label="{kgLabel} ({view.unit || 'kg'})" name="{kgLabel} {view.title}" />
					{#if tried && errs.kg}<small class="err" role="alert">{errs.kg}</small>{/if}
				</div>
			{/if}
			{#if t !== 'time'}
				<div class="cell">
					<NumStepper bind:value={draft.reps} step={1} min={0} max={200} decimal={false} label="Wdh" name="Wiederholungen {view.title}" />
					{#if tried && errs.reps}<small class="err" role="alert">{errs.reps}</small>{/if}
				</div>
			{/if}
		</div>
		<div class="field">
			<span class="lbl" id="setsheet-type">Art</span>
			<Segment class="seg3" options={TYPES} value={draft.type} labelledby="setsheet-type" onchange={(v) => setType(v)} />
		</div>
		{#if draft.type === 'warmup'}
			<p class="mute">Zählt nicht zu Sätzen, Bestwerten und Volumen.</p>
		{:else}
			<SettingRow class="tgl" title="Bis Muskelversagen" checked={draft.failure} onchange={(e) => setFailure(e.currentTarget.checked)} />
			{#if draft.type === 'drop'}<p class="mute">Gehört zum Arbeitssatz davor und zählt nur zum Volumen.</p>{/if}
		{/if}
		{#if !draft.type && t !== 'time'}
			<RirPicker title={RIR_ASK} label="Wiederholungen in Reserve, {view.title}" rpe={draft.rpe} failure={draft.failure} withFailure={false} onpick={(v) => Object.assign(draft, v)} />
		{/if}
		<button class="primary" onclick={done}>Fertig</button>
		<button type="button" class="tl-textbtn danger-text" onclick={() => ondelete?.()}><Trash2 aria-hidden="true" />Satz löschen</button>
	{/if}
</BottomSheet>

<style>
	.exname { margin: 0; }
	.steps { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.steps.one { grid-template-columns: 1fr; }
	.cell { display: grid; gap: 4px; align-content: start; min-width: 0; }
	.err { color: var(--destructive-ink); font-size: var(--fs-sm); }
	.field { display: grid; gap: 6px; }
	.lbl { font-size: var(--fs-xs); color: var(--muted-foreground); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
	p { margin: 0; font-size: var(--fs-md); }
	.danger-text { color: var(--destructive-ink); justify-self: center; display: inline-flex; align-items: center; gap: 6px; }
	.danger-text :global(svg) { width: 18px; height: 18px; }
</style>
