<script>
	import { radioGroup } from './radioGroup.js';
	// Eigene Übung anlegen oder ändern (im Picker oder auf /plan/uebungen). Speichern nur online.
	import OkText from './OkText.svelte';
	import { onMount } from 'svelte';
	import { KIND_LABELS, TRACKING, KRAFT_PATTERNS, PATTERN_STRESS, emptyExerciseForm, exerciseToForm, validateExercise, saveExercise, shoulderWarning, stressWarning, patternFromMuscle, patternLabel, trackingLabel } from './exercises.js';
	import { tick } from 'svelte';
	import InfoButton from './InfoButton.svelte';
	import { MUSCLES, MUSCLE_GROUPS, muscleLabel } from './muscles.js';
	import { coach, STRESS_TAGS, stressShort } from './coach.js';
	import { GEAR } from './gear.js';
	// Reihenfolge der Pflichtfelder für den Sprung zum ersten Fehler (L-S10)
	const ORDER = ['name', 'kind', 'muscles', 'primary', 'pattern', 'tracking', 'gear', 'hint', 'steps'];
	import { failedText } from './safeSend.js';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import Message from '$lib/Message.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import ExerciseThumb from '$lib/ExerciseThumb.svelte';
	import SettingLink from '$lib/SettingLink.svelte';
	import { EX_SECTIONS } from './exerciseSections.js';

	// `step` (bindbar) und `prev()` gehören dem Sheet: „Zurück“ zum vorigen Schritt steht im Sheet-Kopf (`onback`, M-05),
	// nicht mehr im Fuß des Formulars (Landkarte 19. 12. 2026). Beim Bearbeiten ist 1 die Übersicht, 2 ein geöffnetes Feld.
	let { exercise = null, name = '', kind = 'kraft', onsaved, ondirty, step = $bindable(1) } = $props();

	const KINDS = [
		{ key: 'kraft', label: 'Kraft' },
		{ key: 'schulter', label: 'Mobilität' },
		{ key: 'dehnen', label: 'Dehnen' },
		{ key: 'cardio', label: 'Ausdauer' }
	];
	// Startwerte nur einmal beim Öffnen; danach gehört das Formular der Eingabe.
	const initial = () => (exercise ? exerciseToForm(exercise) : emptyExerciseForm(name, KIND_LABELS[kind] ? kind : 'kraft'));
	let form = $state(initial());
	// Ungespeicherte Eingaben melden, damit das Sheet vor dem Schließen fragt (in Schritt 2 und 3 steht kein Textfeld mehr im Bild)
	const startJson = JSON.stringify(form);
	const changed = $derived(JSON.stringify(form) !== startJson);
	$effect(() => ondirty?.(changed));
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
	const KRAFT_KEYS = KRAFT_PATTERNS.map((p) => p.key); // „Dehnen“ u. Ä. aus einer anderen Art zählt nicht als eigene Wahl
	let patternOwn = $state(KRAFT_KEYS.includes(exercise?.pattern));
	let moveOpen = $state(false);
	let stressOpen = $state(false);
	const missing = $derived(!tried ? 0 : exercise || step === STEPS ? Object.keys(err).length : stepErr.length);
	function prefillPattern() {
		if (patternOwn || form.kind !== 'kraft') return;
		const p = patternFromMuscle(form.primary || form.muscles[0]);
		if (p && p !== form.pattern) applyPattern(p);
		else if (!p) applyPattern('');
	}

	// „Neue Übung“ in drei Schritten (Wahl Lukas 18. 12. 2026, Variante B): 1 Name und Art, 2 Muskelgruppe,
	// 3 Gerät; Bewegung, Erfassung, Belastung, Hinweis und Ausführung vorbelegt unter „Genauer einstellen“.
	// Bearbeiten: Übersicht mit einer Zeile je Angabe (unten, `rows`).
	const STEPS = 3;
	const STEP_FIELDS = [['name', 'kind'], ['muscles'], ['primary', 'pattern', 'tracking', 'gear', 'hint', 'steps']];
	const MORE_FIELDS = ['primary', 'pattern', 'tracking', 'hint', 'steps'];
	let moreOpen = $state(false);
	// Ohne Vorbelegung (z. B. Ganzkörper) steht die Pflichtangabe „Bewegung“ in Schritt 3 offen statt im Akkordeon
	let patternUp = $state(false);
	let trackingOwn = $state(!!exercise);
	const repOf = Object.fromEntries(EX_SECTIONS.map((x) => [x.key, x]));
	// Gewählte Muskelgruppe: aus dem ersten Muskel (Rumpf und Rücken teilen „unterer Rücken“; dann gilt die Wahl)
	let group = $state(MUSCLE_GROUPS.find((g) => g.muscles.includes(form.muscles[0]))?.key || '');
	const groupDef = $derived(MUSCLE_GROUPS.find((g) => g.key === group));
	const parts = $derived(groupDef && groupDef.muscles.length > 1 ? groupDef.muscles : []);
	function pickGroup(k) {
		group = k;
		const g = MUSCLE_GROUPS.find((x) => x.key === k);
		form.muscles = g.muscles.length === 1 ? [...g.muscles] : [];
		form.primary = form.muscles[0] || '';
		prefillPattern();
	}
	const moreTeaser = $derived([
		form.kind === 'kraft' ? patternLabel(form.pattern) || 'Bewegung offen' : '',
		form.kind !== 'cardio' ? trackingLabel(form.tracking) : '',
		form.stress.length ? `${form.stress.length} Belastung${form.stress.length === 1 ? '' : 'en'}` : ''
	].filter(Boolean).join(' · '));
	const inMore = (k) => MORE_FIELDS.includes(k) && !(k === 'pattern' && patternUp);
	const moreFlags = $derived(tried && Object.keys(err).some(inMore) ? [{ text: 'Angabe fehlt', tone: 'error' }] : []);
	const stepErr = $derived(STEP_FIELDS[step - 1].filter((k) => err[k]));
	async function next() {
		if (stepErr.length) {
			tried = true;
			await jumpToError(stepErr);
			return;
		}
		tried = false;
		step++;
		if (step === STEPS) patternUp = form.kind === 'kraft' && !form.pattern;
		await tick();
		toTop();
	}
	export async function prev() {
		if (!exercise) tried = false;
		msg = '';
		step--;
		await tick();
		toTop();
		if (exercise) root?.querySelector(`[data-row="${openRow}"]`)?.focus({ preventScroll: true });
	}

	// „Übung bearbeiten“ (Wahl Lukas 1. 1. 2027, Variante A): Name und je Angabe eine Zeile mit dem Stand; ein Tipp öffnet
	// nur diese Angabe im selben Sheet. „Speichern“ steht auf beiden Ansichten, sobald etwas geändert ist.
	let openRow = $state('');
	let seen = $state({}); // Stände beim Öffnen der Angabe: was sich an anderen Zeilen mitändert, nennt die Ansicht
	const names = (list) => list.filter(Boolean).join(', ');
	const OPEN = 'Noch offen'; // leere Pflichtangabe (Wort wie im Trainingsprofil)
	const short = (t) => (t.length > 40 ? `${t.slice(0, 39).trim()}…` : t);
	const stepCount = $derived(form.steps.split('\n').filter((x) => x.trim()).length);
	const gearValue = $derived(!form.gear ? 'Keine Angabe' : names(GEAR.filter((g) => form.gear.includes(g.key)).map((g) => g.name)) || 'Ohne Gerät');
	const rows = $derived([
		{ key: 'kind', title: 'Art', value: KIND_LABELS[form.kind], fields: ['kind'], view: kindField },
		{ key: 'muscles', title: 'Muskeln', value: names([form.primary, ...form.muscles.filter((m) => m !== form.primary)].map(muscleLabel)) || (form.kind === 'kraft' ? OPEN : 'Keine Angabe'), fields: ['muscles', 'primary'], view: muscleFields },
		{ key: 'gear', title: 'Gerät', value: gearValue, fields: ['gear'], view: gearField, hide: form.kind === 'cardio' },
		{ key: 'pattern', title: 'Bewegung', value: KRAFT_KEYS.includes(form.pattern) ? patternLabel(form.pattern) : OPEN, fields: ['pattern'], view: patternField, hide: form.kind !== 'kraft' },
		{ key: 'tracking', title: 'Erfassung', value: trackingLabel(form.tracking), fields: ['tracking'], view: trackingField, hide: form.kind === 'cardio' },
		{ key: 'stress', title: 'Besondere Belastung', value: form.stress.length > 2 ? `${form.stress.length} Belastungen` : names(form.stress.map(stressShort)) || 'Keine', fields: [], view: stressField },
		{ key: 'text', title: 'Hinweis und Ausführung', value: names([short(form.hint.trim()), stepCount && `${stepCount} ${stepCount === 1 ? 'Schritt' : 'Schritte'}`]) || 'Keine Angabe', fields: ['hint', 'steps'], view: textFields }
	].filter((r) => !r.hide));
	const current = $derived(rows.find((r) => r.key === openRow));
	const also = $derived(rows.filter((r) => r.key !== openRow && seen[r.key] !== r.value));
	function showRow(key) {
		openRow = key;
		seen = Object.fromEntries(rows.map((r) => [r.key, r.value]));
		step = key ? 2 : 1;
	}
	async function openField(key) {
		msg = '';
		showRow(key);
		await tick();
		toTop();
		root?.querySelector('[data-open]')?.focus({ preventScroll: true }); // sagt an, welche Angabe offen ist
	}
	// Neuer Schritt beginnt oben: im Sheet scrollt der ganze Inhalt mit Titel (BottomSheet), also das Sheet an den
	// Anfang statt das Formular an die Oberkante (sonst stünde der Sheet-Titel halb abgeschnitten darüber)
	function toTop() {
		const box = root?.closest('.bsheet');
		if (box) box.scrollTop = 0;
		else root?.scrollIntoView({ block: 'start' });
	}
	async function jumpToError(keys) {
		// L-S10: zum ersten fehlenden Feld scrollen und es fokussieren; im Fuß steht, wie viele Angaben fehlen
		const first = ORDER.find((k) => keys.includes(k));
		if (inMore(first)) moreOpen = true;
		await tick();
		const el = root?.querySelector(`[data-field="${first}"]`);
		const target = el?.matches('input, textarea') ? el : el?.querySelector('input, textarea, [role=radio][tabindex="0"], [role=radio], button');
		el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		target?.focus({ preventScroll: true });
	}

	let beforeStretch = '';
	function setKind(k) {
		if (k === 'dehnen' && form.kind !== 'dehnen') {
			beforeStretch = form.tracking;
			form.tracking = 'time';
		} else if (k !== 'dehnen' && form.kind === 'dehnen' && beforeStretch) form.tracking = beforeStretch; // nur ausprobiert: Erfassung wie vorher
		form.kind = k;
		autoTracking(); // zurück zu Kraft: Erfassung wieder aus dem Gerät, solange nicht selbst gewählt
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
	// Belastungen, die die Bewegung vorbelegt hat: ein Wechsel der Bewegung nimmt sie wieder weg, selbst gewählte bleiben
	let autoStress = [];
	function applyPattern(p) {
		form.pattern = p;
		const add = PATTERN_STRESS[p] || [];
		const kept = form.stress.filter((t) => !autoStress.includes(t) || add.includes(t));
		const fresh = add.filter((t) => !kept.includes(t));
		form.stress = [...kept, ...fresh];
		autoStress = [...autoStress.filter((t) => add.includes(t) && kept.includes(t)), ...fresh];
	}
	function setPattern(p) {
		patternOwn = true;
		applyPattern(p);
	}
	function toggleStress(t) {
		autoStress = autoStress.filter((x) => x !== t);
		form.stress = form.stress.includes(t) ? form.stress.filter((x) => x !== t) : [...form.stress, t];
	}
	// Ausrüstung: nichts gewählt = unbekannt (Feld nicht gesetzt), „Ohne Gerät“ = [], sonst alles davon nötig
	function toggleGear(k) {
		const cur = form.gear || [];
		const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
		form.gear = next.length ? next : null;
		autoTracking();
	}
	function noGear() {
		form.gear = Array.isArray(form.gear) && !form.gear.length ? null : [];
		autoTracking();
	}
	// Erfassung folgt dem Gerät, bis man sie selbst wählt (G): ohne Gerät „Nur Wiederholungen“, sonst „Gewicht × Wdh“
	function autoTracking() {
		if (trackingOwn || form.kind !== 'kraft') return;
		form.tracking = Array.isArray(form.gear) && !form.gear.length ? 'bodyweight' : 'weight_reps';
	}
	function setTracking(t) {
		trackingOwn = true;
		form.tracking = t;
	}

	async function save() {
		tried = true;
		msg = '';
		const keys = Object.keys(err);
		if (keys.length) {
			// Fehlt im Schritt-Ablauf etwas aus einem früheren Schritt, dorthin zurück
			if (exercise) {
				// Zeile der ersten fehlenden Angabe öffnen; der Name steht in der Übersicht
				const first = ORDER.find((k) => err[k]);
				const key = rows.find((r) => r.fields.includes(first))?.key || '';
				if (step === 1 || key !== openRow) showRow(key);
			} else {
				const at = STEP_FIELDS.findIndex((f) => f.some((k) => err[k]));
				if (at >= 0 && at + 1 !== step) step = at + 1;
			}
			await tick();
			await jumpToError(keys);
			return;
		}
		if (typeof navigator !== 'undefined' && navigator.onLine === false) {
			msg = exercise ? 'Keine Verbindung – Änderung nicht gespeichert. Mit Netz noch einmal versuchen.' : 'Keine Verbindung – Übung nicht angelegt. Mit Netz noch einmal versuchen.';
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

{#snippet nameField()}
	<label class="field" data-field="name">Name{exercise ? ' (Pflicht)' : ''}
		<input bind:value={form.name} maxlength="60" autocomplete="off" enterkeyhint="done" aria-invalid={!!show('name')} placeholder="z.&nbsp;B. Plank seitlich" />
		{#if show('name')}<small class="perr">{show('name')}</small>{/if}
	</label>
{/snippet}
{#snippet warnBox()}
	{#if warnings.length}
		<Message class="warn" kind="warning" box role="status">{#each warnings as w (w)}<p>{w}</p>{/each}</Message>
	{/if}
{/snippet}
{#snippet kindField()}
	<div class="field" data-field="kind">
		<span id="xf-kind">Art{exercise ? ' (Pflicht)' : ''}</span>
		<Segment options={KINDS} value={form.kind} labelledby="xf-kind" size="sm" onchange={(k) => setKind(k)} />
	</div>
{/snippet}
{#snippet musclesField()}
	<div class="field" data-field="muscles">
		<span id="xf-muscles">{exercise ? `Muskeln${form.kind === 'kraft' ? ' (Pflicht)' : ' (optional)'}` : 'Weitere Muskeln'}</span>
		<div class="mchips" role="group" aria-labelledby="xf-muscles">
			{#each MUSCLES as m (m.key)}
				<Chip class="mchip" check pressed={form.muscles.includes(m.key)} onclick={() => toggleMuscle(m.key)}>{m.label}</Chip>
			{/each}
		</div>
		{#if exercise && show('muscles')}<small class="perr">{show('muscles')}</small>{/if}
	</div>
{/snippet}
{#snippet muscleFields()}
	{@render musclesField()}
	{@render primaryField()}
{/snippet}
{#snippet primaryField()}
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
{/snippet}
{#snippet patternField()}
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
{/snippet}
{#snippet trackingField()}
	{#if form.kind !== 'cardio'}
		<div class="field" data-field="tracking">
			<span id="xf-track">Erfassung</span>
			<div class="tcards" role="radiogroup" use:radioGroup aria-labelledby="xf-track">
				{#each TRACKING as t (t.key)}
					<ChoiceCard class="tcard" title={t.label} hint={t.hint} checked={form.tracking === t.key} onclick={() => setTracking(t.key)} />
				{/each}
			</div>
		</div>
	{/if}
{/snippet}
{#snippet stressField()}
	<div class="field">
		<span class="lblrow"><span id="xf-stress">Besondere Belastung (optional)</span><InfoButton small kind="info" title="Besondere Belastung" controls="xf-stress-why" bind:open={stressOpen} /></span>
		{#if stressOpen}<div class="tl-bubble" id="xf-stress-why"><b class="tl-bubble-title">Besondere Belastung</b>Damit erkennt die App Übungen, die zu deinen Einschränkungen passen müssen.{#each STRESS_TAGS.filter((x) => x.why) as x (x.key)}<p class="why">„{x.plain || x.label}“: {x.why}</p>{/each}</div>{/if}
		<div class="mchips" role="group" aria-labelledby="xf-stress">
			{#each STRESS_TAGS as t (t.key)}
				<Chip class="mchip" check pressed={form.stress.includes(t.key)} onclick={() => toggleStress(t.key)}>{t.plain || t.label}</Chip>
			{/each}
		</div>
	</div>
{/snippet}
{#snippet gearField()}
	{#if form.kind !== 'cardio'}
		<div class="field" data-field="gear">
			{#if exercise}
				<span id="xf-gear">Gerät (optional)</span>
				<small class="help">alles Gewählte ist nötig; ohne Angabe gilt die Übung überall als machbar</small>
			{/if}
			<div class="mchips" role="group" aria-labelledby="xf-gear">
				<Chip class="mchip" check pressed={Array.isArray(form.gear) && !form.gear.length} onclick={noGear}>Ohne Gerät</Chip>
				{#each GEAR as g (g.key)}
					<Chip class="mchip" check pressed={!!form.gear?.includes(g.key)} onclick={() => toggleGear(g.key)}>{g.name}</Chip>
				{/each}
			</div>
			{#if show('gear')}<small class="perr">{show('gear')}</small>{/if}
		</div>
	{/if}
{/snippet}
{#snippet textFields()}
	<label class="field" data-field="hint">Hinweis (optional)
		<input bind:value={form.hint} maxlength="300" autocomplete="off" placeholder="z.&nbsp;B. Sitz auf Stufe 4" aria-invalid={!!show('hint')} />
		{#if show('hint')}<small class="perr">{show('hint')}</small>{/if}
	</label>
	<label class="field" data-field="steps">Ausführung (optional, ein Schritt je Zeile)
		<textarea rows="3" bind:value={form.steps} aria-invalid={!!show('steps')}></textarea>
		{#if show('steps')}<small class="perr">{show('steps')}</small>{/if}
	</label>
{/snippet}

<div class="xform" bind:this={root}>
	{#if exercise}
		{#if step === 1 || !current}
			{@render nameField()}
			{@render warnBox()}
			<div class="tl-acc">
				{#each rows as r (r.key)}
					<SettingLink title={r.title} value={r.value} data-row={r.key} flags={tried && r.fields.some((k) => err[k]) ? [{ text: 'Angabe fehlt', tone: 'error' }] : []} onclick={() => openField(r.key)} />
				{/each}
			</div>
		{:else}
			<h3 class="sr-only" tabindex="-1" data-open>{current.title}: {form.name}</h3>
			{@render current.view()}
			<div role="status">{#if also.length}<p class="help also">Ändert auch {also.map((r) => `${r.title}: ${r.value}`).join(' · ')}</p>{/if}</div>
			{@render warnBox()}
		{/if}
	{:else}
		<div class="prog" aria-hidden="true">{#each { length: STEPS } as _, i (i)}<i class:on={i < step}></i>{/each}</div>
		<p class="stepno">Schritt {step} von {STEPS}</p>
		{#if step === 1}
			<h3 class="q">Wie heißt die Übung?</h3>
			{@render nameField()}
			{@render warnBox()}
			{@render kindField()}
		{:else if step === 2}
			<h3 class="q" id="xf-group">Welche Muskelgruppe?{form.kind === 'kraft' ? '' : ' (optional)'}</h3>
			<div class="groups" role="radiogroup" aria-labelledby="xf-group" data-field={parts.length ? undefined : 'muscles'} use:radioGroup={{ follow: false }}>
				{#each MUSCLE_GROUPS as g (g.key)}
					<button type="button" role="radio" aria-checked={group === g.key} class="gtile" onclick={() => pickGroup(g.key)}>
						<ExerciseThumb ex={{ key: repOf[g.key]?.rep }} at={repOf[g.key]?.frame || 0} />
						<span>{g.label}</span>
					</button>
				{/each}
			</div>
			{#if parts.length}
				<div class="field" data-field="muscles">
					<span id="xf-parts">Welcher Teil?</span>
					<div class="mchips" role="group" aria-labelledby="xf-parts">
						{#each parts as m (m)}
							<Chip class="mchip" check pressed={form.muscles.includes(m)} onclick={() => toggleMuscle(m)}>{muscleLabel(m)}</Chip>
						{/each}
					</div>
				</div>
			{/if}
			{#if show('muscles')}<small class="perr">{!group ? 'Muskelgruppe wählen' : parts.length ? 'Teil wählen' : show('muscles')}</small>{/if}
		{:else}
			<h3 class="q" id="xf-gear">{form.kind === 'cardio' ? 'Fast fertig' : 'Womit? (optional)'}</h3>
			{@render gearField()}
			{#if patternUp}{@render patternField()}{/if}
			{@render warnBox()}
			<Disclosure variant="teaser" title="Genauer einstellen" teaser={moreTeaser} flags={moreFlags} bind:open={moreOpen} class="more">
				<div class="moreinner">
					{#if !patternUp}{@render patternField()}{/if}
					{@render trackingField()}
					{@render stressField()}
					{@render musclesField()}
					{@render primaryField()}
					{@render textFields()}
				</div>
			</Disclosure>
		{/if}
	{/if}

	{#if !exercise || changed}
	<div class="tl-sheet-foot acts">
		{#if msg}<p class="msg" role="alert"><OkText text={msg} /></p>{/if}
		{#if missing}
			<p class="actline">
				<span class="miss" role="alert">{missing === 1 ? '1 Angabe fehlt' : `${missing} Angaben fehlen`}</span>
			</p>
		{/if}
		{#if !exercise && step < STEPS}
			<button type="button" class="primary" onclick={next}>Weiter</button>
		{:else}
			<button type="button" class="primary" disabled={saving} onclick={save}>{saving ? 'Speichert …' : exercise ? 'Speichern' : 'Anlegen'}</button>
		{/if}
	</div>
	{/if}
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
	.help { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); margin-top: -4px; }
	.tcards { display: grid; gap: 6px; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-sm); font-weight: 400; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.msg { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	/* Hauptaktion fest unten im Sheet (Ebene 2, Korrektur B3): das Formular ist höher als das Sheet; wie .pbar im Picker */
	.acts { gap: 4px; }
	.acts .primary { width: 100%; min-height: var(--btn-height); font-size: var(--fs-xl); white-space: nowrap; }
	.actline { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 0; font-size: var(--fs-md); }
	.miss { color: var(--destructive-ink); font-weight: 600; }
	.lblrow { display: flex; align-items: center; gap: 2px; }
	.prog { display: flex; gap: 6px; }
	.prog i { flex: 1; height: 4px; border-radius: var(--radius-control); background: var(--border); }
	.prog i.on { background: var(--primary); }
	.stepno { margin: -6px 0 -10px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.q { margin: 0; font-size: var(--fs-xl); font-weight: 700; }
	.groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.gtile { display: grid; justify-items: center; align-content: start; gap: 6px; min-height: 108px; padding: 8px 4px; border: 1px solid var(--control-border); border-radius: var(--card-radius); background: var(--card); font-size: var(--fs-md); font-weight: 600; text-align: center; line-height: 1.2; }
	.gtile[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.moreinner { display: grid; gap: 14px; padding-top: 8px; }
	.also { margin: 0; }
	.why { margin: 6px 0 0; font-weight: 400; }
</style>
