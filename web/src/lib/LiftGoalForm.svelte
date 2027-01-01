<!--
	Formular „Ziel: <Übung>“ (Kraftziel, Lukas 1. 1. 2027, Wahl 1 B): ersetzt den Inhalt der Übungsseite, kein zweites
	Sheet. Felder je Erfassungsart: Gewicht und Wdh, bei Eigengewicht Wdh, bei Zeit Sekunden. Ein schon geschafftes Ziel
	wird abgelehnt. onsave(goal | null), null = entfernt; bind:dirty für die Rückfrage des Sheets.
-->
<script>
	import { onMount } from 'svelte';
	import NumStepper from './NumStepper.svelte';
	import { trackingOf } from './exercises.js';
	import { loadUnit, defaultStepFor } from './loadRef.js';
	import { loadStep } from './loadsteps.js';
	import { cachedCatalog, routines } from './data.js';
	import { numDe } from './num.js';
	import { shortDay } from './summary.js';
	import { OLD_KG, bestSetOf, goalFits, goalRule, goalSince, goalState, goalText, parseGoal, routineReps, suggestGoal } from './liftGoal.js';

	let { ex, entries = [], goal = null, dirty = $bindable(false), onsave } = $props();

	// Das Formular lebt nur, solange es offen ist: Startwerte einmal beim Öffnen
	const tracking = trackingOf(ex);
	const unit = loadUnit(ex, tracking);
	const since = goalSince(entries, ex);
	const step = loadStep(ex.key, { def: defaultStepFor(ex, tracking) });
	const current = goalFits(goal, tracking) ? goal : null;
	const done = !!current && !!goalState(current, entries, ex.key, tracking, { since }).doneAt;
	const best = bestSetOf(entries, ex.key, tracking, { since });
	const preset = current && !done ? current : suggestGoal({ entries, key: ex.key, tracking, step, since, reps: current?.reps ?? routineReps(ex.key, routines(cachedCatalog().templates)) });
	const text = (v) => (v == null ? '' : numDe(v));
	const initial = { kg: text(preset.kg), reps: text(preset.reps), sec: text(preset.sec) };
	let v = $state({ ...initial });
	// Fehler erst nach dem Verlassen des Felds, einem Schritt oder „Speichern“, nicht beim Tippen
	let checked = $state('');
	const typed = $derived(JSON.stringify(v));
	const check = () => (checked = typed);
	let root = $state();

	$effect(() => { dirty = Object.keys(initial).some((k) => String(v[k]) !== initial[k]); });
	const parsed = $derived(parseGoal(v, tracking));
	const reachedAt = $derived(parsed.goal ? goalState(parsed.goal, entries, ex.key, tracking, { since }).doneAt : null);
	const error = $derived(parsed.error || (reachedAt ? `Das hast du am ${shortDay(reachedAt.toISOString())} schon geschafft. Wähle ein Ziel, das noch vor dir liegt.` : ''));
	// Der Kopf des Sheets nennt das Ziel; der Fokus bleibt beim Wechsel im Formular, ohne die Tastatur zu öffnen
	onMount(() => root?.focus({ preventScroll: true }));

	function save() {
		check();
		if (!error) onsave?.(parsed.goal);
	}
</script>

<form class="lgform" novalidate tabindex="-1" aria-label="Ziel: {ex.name}" bind:this={root} onsubmit={(e) => { e.preventDefault(); save(); }} data-testid="lift-goal-form">
	{#if best}<p class="mute">Dein Bestwert: {goalText(best, tracking)}</p>{/if}
	<div class="fields" class:two={tracking === 'weight_reps' || tracking === 'assisted'}>
		{#if tracking === 'time'}
			<NumStepper onchange={check} bind:value={v.sec} step={5} min={1} max={3600} decimal={false} label="Sekunden" />
		{:else}
			{#if tracking !== 'bodyweight'}<NumStepper onchange={check} bind:value={v.kg} {step} max={1000} label={unit} name={unit === 'kg' ? 'Gewicht in kg' : unit} />{/if}
			<NumStepper onchange={check} bind:value={v.reps} min={1} max={200} decimal={false} label="Wdh" />
		{/if}
	</div>
	{#if since}<p class="mute">{OLD_KG}</p>{/if}
	{#if error && checked === typed}<p class="err" role="alert">{error}</p>
	{:else if parsed.goal}<p class="mute" data-goal-rule>{goalRule(parsed.goal, tracking, unit)}</p>{/if}
	<button type="submit" class="primary">Speichern</button>
	{#if goal}<button type="button" class="tl-textbtn rm" onclick={() => onsave?.(null)}>Ziel entfernen</button>{/if}
</form>

<style>
	.lgform { display: grid; gap: 14px; outline: none; }
	.fields { display: grid; gap: 12px; }
	.fields.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.mute { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.err { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--destructive-ink); }
	.rm { justify-self: center; color: var(--destructive-ink); }
</style>
