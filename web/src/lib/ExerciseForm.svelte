<script>
	import { radioGroup } from './radioGroup.js';
	// Eigene Übung anlegen oder ändern (im Picker oder auf /plan/uebungen). Speichern nur online.
	import OkText from './OkText.svelte';
	import { onMount } from 'svelte';
	import { KIND_LABELS, TRACKING, KRAFT_PATTERNS, PATTERN_STRESS, emptyExerciseForm, exerciseToForm, validateExercise, saveExercise, shoulderWarning, stressWarning, patternFromMuscle } from './exercises.js';
	import { tick } from 'svelte';
	import InfoButton from './InfoButton.svelte';
	import { MUSCLES, muscleLabel } from './muscles.js';
	import { coach, STRESS_TAGS } from './coach.js';
	import { GEAR } from './gear.js';
	// Reihenfolge der Pflichtfelder für den Sprung zum ersten Fehler (L-S10)
	const ORDER = ['name', 'kind', 'muscles', 'primary', 'pattern', 'tracking', 'gear', 'hint', 'steps'];
	import { failedText } from './safeSend.js';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import Message from '$lib/Message.svelte';

	let { exercise = null, name = '', kind = 'kraft', onsaved, oncancel } = $props();

	const KINDS = [
		{ key: 'kraft', label: 'Kraft' },
		{ key: 'schulter', label: 'Mobilität' },
		{ key: 'dehnen', label: 'Dehnen' },
		{ key: 'cardio', label: 'Cardio' }
	];
	// Startwerte nur einmal beim Öffnen; danach gehört das Formular der Eingabe.
	const initial = () => (exercise ? exerciseToForm(exercise) : emptyExerciseForm(name, KIND_LABELS[kind] ? kind : 'kraft'));
	let form = $state(initial());
	let tried = $state(false);
	let saving = $state(false);
	let msg = $state('');
	let root = $state(null);
	const err = $derived(validateExercise(form));
	const show = (k) => (tried ? err[k] : '');
	// Spiegel des Trainingsprofils (userField ist nicht reaktiv)
	let coachV = $state(coach.get());
	onMount(() => coach.on((v) => (coachV = v)));
	const warnings = $derived([shoulderWarning(form.name), ...stressWarning(form.stress, coachV)].filter(Boolean));
	const showPrimary = $derived(form.kind === 'kraft' && form.muscles.length >= 2);
	// L-S10: Bewegung aus der Muskelgruppe vorbelegt, bis man sie selbst wählt; bei einer bestehenden Übung gilt ihre
	let patternOwn = $state(!!exercise?.pattern);
	let moveOpen = $state(false);
	let stressOpen = $state(false);
	const missing = $derived(tried ? Object.keys(err).length : 0);
	function prefillPattern() {
		if (patternOwn || form.kind !== 'kraft') return;
		const p = patternFromMuscle(form.primary || form.muscles[0]);
		if (p && p !== form.pattern) applyPattern(p);
		else if (!p) form.pattern = '';
	}

	function setKind(k) {
		if (k === 'dehnen' && form.kind !== 'dehnen') form.tracking = 'time';
		form.kind = k;
		prefillPattern();
	}
	// Auswahlreihenfolge bleibt erhalten: die erste Auswahl ist die Vorgabe für den Hauptmuskel.
	function toggleMuscle(m) {
		form.muscles = form.muscles.includes(m) ? form.muscles.filter((x) => x !== m) : [...form.muscles, m];
		if (!form.muscles.includes(form.primary)) form.primary = form.muscles[0] || '';
		prefillPattern();
	}
	function setPrimary(m) {
		form.primary = m;
		prefillPattern();
	}
	function applyPattern(p) {
		form.pattern = p;
		for (const t of PATTERN_STRESS[p] || []) if (!form.stress.includes(t)) form.stress = [...form.stress, t];
	}
	function setPattern(p) {
		patternOwn = true;
		applyPattern(p);
	}
	function toggleStress(t) {
		form.stress = form.stress.includes(t) ? form.stress.filter((x) => x !== t) : [...form.stress, t];
	}
	// Ausrüstung: nichts gewählt = unbekannt (Feld nicht gesetzt), „Ohne Gerät“ = [], sonst alles davon nötig
	function toggleGear(k) {
		const cur = form.gear || [];
		const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
		form.gear = next.length ? next : null;
	}
	const noGear = () => (form.gear = Array.isArray(form.gear) && !form.gear.length ? null : []);

	async function save() {
		tried = true;
		msg = '';
		if (Object.keys(err).length) {
			// L-S10: zum ersten fehlenden Feld scrollen und es fokussieren; im Fuß steht, wie viele Angaben fehlen
			await tick();
			const first = ORDER.find((k) => err[k]);
			const el = root?.querySelector(`[data-field="${first}"]`);
			const target = el?.matches('input, textarea') ? el : el?.querySelector('input, textarea, [role=radio][tabindex="0"], [role=radio], button');
			el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
			target?.focus({ preventScroll: true });
			return;
		}
		if (typeof navigator !== 'undefined' && navigator.onLine === false) {
			msg = exercise ? 'Kein Netz – Änderung nicht gespeichert. Mit Netz noch einmal versuchen.' : 'Kein Netz – Übung nicht angelegt. Mit Netz noch einmal versuchen.';
			return;
		}
		saving = true;
		try {
			const rec = await saveExercise($state.snapshot(form), exercise);
			onsaved?.(rec);
		} catch (e) {
			msg = failedText(exercise ? 'Änderung nicht gespeichert' : 'Übung nicht angelegt', e);
		}
		saving = false;
	}
</script>

<div class="xform" bind:this={root}>
	<label class="field" data-field="name">Name (Pflicht)
		<input bind:value={form.name} maxlength="60" autocomplete="off" enterkeyhint="done" aria-invalid={!!show('name')} placeholder="z. B. Plank seitlich" />
		{#if show('name')}<small class="perr">{show('name')}</small>{/if}
	</label>
	{#if warnings.length}
		<Message class="warn" kind="warning" box role="status">{#each warnings as w (w)}<p>{w}</p>{/each}</Message>
	{/if}

	<div class="field" data-field="kind">
		<span id="xf-kind">Art (Pflicht)</span>
		<Segment options={KINDS} value={form.kind} labelledby="xf-kind" size="sm" onchange={(k) => setKind(k)} />
	</div>

	<div class="field" data-field="muscles">
		<span id="xf-muscles">Muskelgruppen{form.kind === 'kraft' ? ' (Pflicht)' : ' (optional)'}</span>
		<div class="mchips" role="group" aria-labelledby="xf-muscles">
			{#each MUSCLES as m (m.key)}
				<Chip class="mchip" check pressed={form.muscles.includes(m.key)} onclick={() => toggleMuscle(m.key)}>{m.label}</Chip>
			{/each}
		</div>
		{#if show('muscles')}<small class="perr">{show('muscles')}</small>{/if}
	</div>

	{#if showPrimary}
		<div class="field" data-field="primary">
			<span id="xf-primary">Hauptmuskel</span>
			<small class="help">zählt bei „Sätze je Muskelgruppe“ ganz, die anderen halb</small>
			<div class="mchips" role="radiogroup" use:radioGroup aria-labelledby="xf-primary">
				{#each form.muscles as m (m)}
					<Chip class="mchip" checked={form.primary === m} onclick={() => setPrimary(m)}>{muscleLabel(m)}</Chip>
				{/each}
			</div>
			{#if show('primary')}<small class="perr">{show('primary')}</small>{/if}
		</div>
	{/if}

	{#if form.kind === 'kraft'}
		<div class="field" data-field="pattern">
			<span class="lblrow"><span id="xf-pattern">Bewegung (Pflicht)</span><InfoButton small kind="info" title="Bewegung" controls="xf-move" bind:open={moveOpen} /></span>
			{#if moveOpen}<p class="tl-bubble" id="xf-move"><b class="tl-bubble-title">Bewegung</b>Wie die Übung arbeitet: drücken, ziehen, beugen oder strecken, waagrecht oder senkrecht. Damit prüft die App, ob dein Plan ausgewogen ist. Vorbelegt aus der Muskelgruppe (von der App festgelegt); du kannst es ändern.</p>{/if}
			<div class="mchips" role="radiogroup" use:radioGroup aria-labelledby="xf-pattern">
				{#each KRAFT_PATTERNS as p (p.key)}
					<Chip class="mchip" checked={form.pattern === p.key} onclick={() => setPattern(p.key)}>{p.label}</Chip>
				{/each}
			</div>
			{#if show('pattern')}<small class="perr">{show('pattern')}</small>{/if}
		</div>
	{/if}

	{#if form.kind !== 'cardio'}
		<div class="field" data-field="tracking">
			<span id="xf-track">Erfassung</span>
			<div class="tcards" role="radiogroup" use:radioGroup aria-labelledby="xf-track">
				{#each TRACKING as t (t.key)}
					<ChoiceCard class="tcard" title={t.label} hint={t.hint} checked={form.tracking === t.key} onclick={() => (form.tracking = t.key)} />
				{/each}
			</div>
		</div>
	{/if}

	<div class="field">
		<span class="lblrow"><span id="xf-stress">Besondere Belastung (optional)</span><InfoButton small kind="info" title="Besondere Belastung" controls="xf-stress-why" bind:open={stressOpen} /></span>
		{#if stressOpen}<div class="tl-bubble" id="xf-stress-why"><b class="tl-bubble-title">Besondere Belastung</b>Damit erkennt die App Übungen, die zu deinen Einschränkungen passen müssen.{#each STRESS_TAGS.filter((x) => x.why) as x (x.key)}<p class="why">„{x.plain || x.label}“: {x.why}</p>{/each}</div>{/if}
		<div class="mchips" role="group" aria-labelledby="xf-stress">
			{#each STRESS_TAGS as t (t.key)}
				<Chip class="mchip" check pressed={form.stress.includes(t.key)} onclick={() => toggleStress(t.key)}>{t.plain || t.label}</Chip>
			{/each}
		</div>
	</div>

	{#if form.kind !== 'cardio'}
		<div class="field" data-field="gear">
			<span id="xf-gear">Gerät (optional)</span>
			<small class="help">alles Gewählte ist nötig; ohne Angabe gilt die Übung überall als machbar</small>
			<div class="mchips" role="group" aria-labelledby="xf-gear">
				<Chip class="mchip" check pressed={Array.isArray(form.gear) && !form.gear.length} onclick={noGear}>Ohne Gerät</Chip>
				{#each GEAR as g (g.key)}
					<Chip class="mchip" check pressed={!!form.gear?.includes(g.key)} onclick={() => toggleGear(g.key)}>{g.name}</Chip>
				{/each}
			</div>
			{#if show('gear')}<small class="perr">{show('gear')}</small>{/if}
		</div>
	{/if}

	<label class="field" data-field="hint">Hinweis (optional)
		<input bind:value={form.hint} maxlength="300" autocomplete="off" placeholder="z. B. Sitz auf Stufe 4" aria-invalid={!!show('hint')} />
		{#if show('hint')}<small class="perr">{show('hint')}</small>{/if}
	</label>
	<label class="field" data-field="steps">Ausführung (optional, ein Schritt je Zeile)
		<textarea rows="3" bind:value={form.steps} aria-invalid={!!show('steps')}></textarea>
		{#if show('steps')}<small class="perr">{show('steps')}</small>{/if}
	</label>

	{#if msg}<p class="msg" role="alert"><OkText text={msg} /></p>{/if}
	<div class="acts">
		{#if missing || oncancel}
			<p class="actline">
				{#if missing}<span class="miss" role="alert">{missing === 1 ? '1 Angabe fehlt' : `${missing} Angaben fehlen`}</span>{/if}
				{#if oncancel}<button type="button" class="tl-textbtn cancel" onclick={() => oncancel()}>Abbrechen</button>{/if}
			</p>
		{/if}
		<button type="button" class="primary" disabled={saving} onclick={save}>{saving ? 'Speichert …' : exercise ? 'Speichern' : 'Anlegen'}</button>
	</div>
</div>

<style>
	.xform { display: grid; gap: 14px; }
	.field { display: grid; gap: 6px; font-size: var(--fs-base); font-weight: 600; }
	.field > span { font-weight: 600; }
	.field input, .field textarea { width: 100%; font-weight: 400; }
	.mchips { display: flex; flex-wrap: wrap; gap: 6px; }
	.mchips :global(.mchip) { max-width: 100%; min-height: 44px; height: auto; padding: 6px 12px; font-size: var(--fs-md); text-align: left; line-height: 1.25; }
	:global(.warn) p { margin: 0; }
	:global(.warn) p + p { margin-top: 6px; }
	.help { font-size: var(--fs-sm); font-weight: 400; color: var(--mute); margin-top: -4px; }
	.tcards { display: grid; gap: 6px; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-sm); font-weight: 400; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.msg { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	/* Hauptaktion fest unten im Sheet (Ebene 2, Korrektur B3): das Formular ist höher als das Sheet; wie .pbar im Picker */
	.acts {
		position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); z-index: 1;
		display: grid; gap: 4px;
		margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
		background: var(--card); border-top: 1px solid var(--line);
	}
	.acts .primary { width: 100%; min-height: var(--btn-height); font-size: var(--fs-xl); white-space: nowrap; }
	.actline { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 0; font-size: var(--fs-md); }
	.miss { color: var(--destructive-ink); font-weight: 600; }
	.cancel { margin-left: auto; min-height: 44px; }
	.lblrow { display: flex; align-items: center; gap: 2px; }
	.why { margin: 6px 0 0; font-weight: 400; }
</style>
