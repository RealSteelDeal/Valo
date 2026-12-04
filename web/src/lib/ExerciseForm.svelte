<script>
	// Eigene Übung anlegen oder ändern (im Picker oder auf /plan/uebungen). Speichern nur online.
	import OkText from './OkText.svelte';
	import { onMount } from 'svelte';
	import { KIND_LABELS, TRACKING, KRAFT_PATTERNS, PATTERN_STRESS, emptyExerciseForm, exerciseToForm, validateExercise, saveExercise, shoulderWarning, stressWarning } from './exercises.js';
	import { MUSCLES, muscleLabel } from './muscles.js';
	import { coach, STRESS_TAGS } from './coach.js';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	let { exercise = null, name = '', kind = 'kraft', onsaved, oncancel } = $props();

	const KINDS = [
		['kraft', 'Kraft'],
		['schulter', 'Mobilität'],
		['dehnen', 'Dehnen'],
		['cardio', 'Cardio']
	];
	// Startwerte nur einmal beim Öffnen; danach gehört das Formular der Eingabe.
	const initial = () => (exercise ? exerciseToForm(exercise) : emptyExerciseForm(name, KIND_LABELS[kind] ? kind : 'kraft'));
	let form = $state(initial());
	let tried = $state(false);
	let saving = $state(false);
	let msg = $state('');
	const err = $derived(validateExercise(form));
	const show = (k) => (tried ? err[k] : '');
	// Spiegel des Trainingsprofils (userField ist nicht reaktiv)
	let coachV = $state(coach.get());
	onMount(() => coach.on((v) => (coachV = v)));
	const warnings = $derived([shoulderWarning(form.name), ...stressWarning(form.stress, coachV)].filter(Boolean));
	const showPrimary = $derived(form.kind === 'kraft' && form.muscles.length >= 2);

	function setKind(k) {
		if (k === 'dehnen' && form.kind !== 'dehnen') form.tracking = 'time';
		form.kind = k;
	}
	// Auswahlreihenfolge bleibt erhalten: die erste Auswahl ist die Vorgabe für den Hauptmuskel.
	function toggleMuscle(m) {
		form.muscles = form.muscles.includes(m) ? form.muscles.filter((x) => x !== m) : [...form.muscles, m];
		if (!form.muscles.includes(form.primary)) form.primary = form.muscles[0] || '';
	}
	function setPattern(p) {
		form.pattern = p;
		for (const t of PATTERN_STRESS[p] || []) if (!form.stress.includes(t)) form.stress = [...form.stress, t];
	}
	function toggleStress(t) {
		form.stress = form.stress.includes(t) ? form.stress.filter((x) => x !== t) : [...form.stress, t];
	}

	async function save() {
		tried = true;
		msg = '';
		if (Object.keys(err).length) {
			msg = 'Bitte die markierten Felder prüfen.';
			return;
		}
		if (typeof navigator !== 'undefined' && navigator.onLine === false) {
			msg = exercise ? 'Kein Netz – Änderung wird nicht gespeichert' : 'Kein Netz – Übung wird nicht angelegt';
			return;
		}
		saving = true;
		try {
			const rec = await saveExercise($state.snapshot(form), exercise);
			onsaved?.(rec);
		} catch (e) {
			msg = !e?.status ? (exercise ? 'Kein Netz – Änderung wird nicht gespeichert' : 'Kein Netz – Übung wird nicht angelegt') : `Nicht gespeichert: ${e?.response?.message || e?.message || 'Fehler'}`;
		}
		saving = false;
	}
</script>

<div class="xform">
	<label class="field">Name
		<input bind:value={form.name} maxlength="60" autocomplete="off" enterkeyhint="done" aria-invalid={!!show('name')} placeholder="z. B. Plank seitlich" />
		{#if show('name')}<small class="perr">{show('name')}</small>{/if}
	</label>
	{#if warnings.length}
		<div class="warn" role="status">
			<TriangleAlert aria-hidden="true" />
			<div>{#each warnings as w (w)}<p>{w}</p>{/each}</div>
		</div>
	{/if}

	<div class="field">
		<span id="xf-kind">Art</span>
		<div class="seg" role="radiogroup" aria-labelledby="xf-kind">
			{#each KINDS as [k, l] (k)}
				<button type="button" role="radio" aria-checked={form.kind === k} onclick={() => setKind(k)}>{l}</button>
			{/each}
		</div>
	</div>

	<div class="field">
		<span id="xf-muscles">Muskelgruppen{form.kind === 'kraft' ? '' : ' (optional)'}</span>
		<div class="mchips" role="group" aria-labelledby="xf-muscles">
			{#each MUSCLES as m (m.key)}
				<button type="button" class="mchip" aria-pressed={form.muscles.includes(m.key)} onclick={() => toggleMuscle(m.key)}><span>{m.label}</span></button>
			{/each}
		</div>
		{#if show('muscles')}<small class="perr">{show('muscles')}</small>{/if}
	</div>

	{#if showPrimary}
		<div class="field">
			<span id="xf-primary">Hauptmuskel</span>
			<small class="help">zählt bei „Sätze je Gruppe“ ganz, die anderen halb</small>
			<div class="mchips" role="radiogroup" aria-labelledby="xf-primary">
				{#each form.muscles as m (m)}
					<button type="button" role="radio" class="mchip" aria-checked={form.primary === m} onclick={() => (form.primary = m)}><span>{muscleLabel(m)}</span></button>
				{/each}
			</div>
			{#if show('primary')}<small class="perr">{show('primary')}</small>{/if}
		</div>
	{/if}

	{#if form.kind === 'kraft'}
		<div class="field">
			<span id="xf-pattern">Muster</span>
			<div class="mchips" role="radiogroup" aria-labelledby="xf-pattern">
				{#each KRAFT_PATTERNS as p (p.key)}
					<button type="button" role="radio" class="mchip" aria-checked={form.pattern === p.key} onclick={() => setPattern(p.key)}><span>{p.label}</span></button>
				{/each}
			</div>
			{#if show('pattern')}<small class="perr">{show('pattern')}</small>{/if}
		</div>
	{/if}

	{#if form.kind !== 'cardio'}
		<div class="field">
			<span id="xf-track">Erfassung</span>
			<div class="tcards" role="radiogroup" aria-labelledby="xf-track">
				{#each TRACKING as t (t.key)}
					<button type="button" role="radio" class="tcard" aria-checked={form.tracking === t.key} onclick={() => (form.tracking = t.key)}>
						<span class="dot" aria-hidden="true"></span>
						<span class="tx"><b>{t.label}</b><small>{t.hint}</small></span>
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<div class="field">
		<span id="xf-stress">Besondere Belastung (optional)</span>
		<div class="mchips" role="group" aria-labelledby="xf-stress">
			{#each STRESS_TAGS as t (t.key)}
				<button type="button" class="mchip" aria-pressed={form.stress.includes(t.key)} onclick={() => toggleStress(t.key)}><span>{t.label}</span></button>
			{/each}
		</div>
	</div>

	<label class="field">Hinweis (optional)
		<input bind:value={form.hint} maxlength="300" autocomplete="off" placeholder="z. B. Sitz auf Stufe 4" aria-invalid={!!show('hint')} />
		{#if show('hint')}<small class="perr">{show('hint')}</small>{/if}
	</label>
	<label class="field">Ausführung (optional, ein Schritt je Zeile)
		<textarea rows="3" bind:value={form.steps} aria-invalid={!!show('steps')}></textarea>
		{#if show('steps')}<small class="perr">{show('steps')}</small>{/if}
	</label>

	{#if msg}<p class="msg" role="alert"><OkText text={msg} /></p>{/if}
	<div class="acts">
		{#if oncancel}<button type="button" onclick={() => oncancel()}>Abbrechen</button>{/if}
		<button type="button" class="primary" disabled={saving} onclick={save}>{saving ? 'Speichert …' : exercise ? 'Speichern' : 'Übung anlegen'}</button>
	</div>
</div>

<style>
	.xform { display: grid; gap: 14px; }
	.field { display: grid; gap: 6px; font-size: 15px; font-weight: 600; }
	.field > span { font-weight: 600; }
	.field input, .field textarea { width: 100%; font-weight: 400; }
	.seg { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; padding: 3px; background: var(--soft); border-radius: 12px; }
	.seg button { border: 0; background: transparent; min-height: 44px; padding: 0 4px; font-size: 14px; }
	.seg button[aria-checked='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px var(--shadow-color); }
	.mchips { display: flex; flex-wrap: wrap; gap: 0 6px; }
	.mchip { min-height: 44px; max-width: 100%; padding: 0; border: 0; background: transparent; }
	.mchip span { display: inline-flex; align-items: center; height: 36px; padding: 0 12px; border-radius: 18px; border: 1px solid var(--control-border); background: var(--card); font-size: 14px; font-weight: 500; }
	.mchip span { min-height: 36px; height: auto; padding: 6px 12px; text-align: left; line-height: 1.25; }
	.mchip[aria-pressed='true'], .mchip[aria-checked='true'] { background: transparent; color: inherit; }
	.mchip[aria-pressed='true'] span, .mchip[aria-checked='true'] span { background: var(--ink); color: var(--bg); border-color: var(--ink); }
	.help { font-size: 13px; font-weight: 400; color: var(--mute); margin-top: -4px; }
	.tcards { display: grid; gap: 6px; }
	.tcard { justify-content: flex-start; gap: 12px; min-height: 64px; text-align: left; padding: 8px 14px; font-weight: 400; }
	.tcard .dot { flex: none; width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--control-border); }
	.tcard[aria-checked='true'] { border-color: var(--primary); border-width: 2px; }
	.tcard[aria-checked='true'] .dot { border: 7px solid var(--primary); }
	.tx { display: grid; }
	.tx b { font-size: 16px; font-weight: 600; }
	.tx small { font-size: 13px; color: var(--mute); }
	.warn { display: flex; gap: 8px; align-items: flex-start; margin: 0; padding: 10px 12px; border-radius: 12px; background: var(--destructive-soft); font-size: 14px; }
	.warn p { margin: 0; }
	.warn p + p { margin-top: 6px; }
	.warn :global(svg) { width: 18px; height: 18px; flex: none; color: var(--destructive-ink); margin-top: 2px; }
	.perr { color: var(--destructive-ink); font-size: 13px; font-weight: 400; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.msg { margin: 0; font-size: 14px; color: var(--destructive-ink); }
	.acts { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 8px; }
	.acts button { min-height: 52px; font-size: 17px; }
</style>
