<!--
	Sheet „Gewicht: <Übung>“ (L-Z01, Muster M-08; zusammengelegt mit L-T13/L-T14): ein Baustein für Einstellungen
	(Akkordeon „Scheiben und Gewichte“), Routine-Editor und Einheit. Wie wird beladen? „Scheiben | Fester Schritt“.
	- Scheiben (users.plates.ex[key] = { base, sides }): Leergewicht mit Vorgabe nach Gerät (plateDefault, (F)), Beladen
	  beide Seiten | eine Seite, Zeile „Kleinster Schritt: … (aus deinen Scheiben)“.
	- Fester Schritt (users.load_steps[key]): Chips „Kleinster Gewichtsschritt“, Feldhilfe sichtbar, Begründung hinter
	  Info „Wozu?“ (Blase im Sheet, M-03).
	Speicherart M-05 (b): jede Wahl speichert sofort am Konto (userField, ohne Netz vorgemerkt), deshalb nur × im Kopf,
	kein Fuß. „Einrichtung entfernen“ setzt auf den Standard zurück, mit Rückgängig (5 s nach Uhrzeit, M-01).
	Alte Clients: Gewichtsschritte nur in users.load_steps, nie in plates; plates.ex behält { base, sides }.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import NumStepper from './NumStepper.svelte';
	import Segment from './Segment.svelte';
	import Chip from './Chip.svelte';
	import InfoButton from './InfoButton.svelte';
	import UndoToast from './UndoToast.svelte';
	import { toaster } from './toast.svelte.js';
	import { holder } from './gesture.js';
	import { radioGroup } from './radioGroup.js';
	import { plates, plateSetup, setPlateSetup, plateDefault } from './plates.js';
	import { loadSteps, loadStep, setLoadStep, STEP_CHOICES, DEFAULT_STEP } from './loadsteps.js';
	import { gearSummary } from './gearSetup.js';
	import { loadUnit, loadRefOf, defaultStepFor } from './loadRef.js';
	import { trackingOf } from './exercises.js';

	/** ex: Übung aus dem Katalog ({ key, name, tracking, … }); tracking 'assisted' kennt nur den festen Schritt. */
	let { open = false, ex = null, onclose } = $props();

	const keep = holder();
	const view = $derived(keep(open && ex ? ex : null));
	let plateCfg = $state(plates.get());
	let stepCfg = $state(loadSteps.get());
	let why = $state(false);
	const toast = toaster();

	$effect(() => {
		if (!open) return;
		plateCfg = plates.get();
		stepCfg = loadSteps.get();
		const a = plates.on((v) => (plateCfg = v));
		const b = loadSteps.on((v) => (stepCfg = v));
		return () => { a(); b(); };
	});

	const MODES = [{ key: 'plates', label: 'Scheiben' }, { key: 'step', label: 'Fester Schritt' }];
	const SIDES = [{ key: 2, label: 'Beide Seiten' }, { key: 1, label: 'Eine Seite' }];
	const fmtKg = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
	const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

	const canPlates = $derived(view?.tracking !== 'assisted');
	const setup = $derived(view ? plateSetup(view.key, plateCfg) : null);
	const mode = $derived(setup ? 'plates' : 'step');
	// Bezug (M-08): Schritt und Standard gelten wie am Feld der Einheit, z. B. „2 kg je Hantel“ (defaultStepFor, G)
	const unit = $derived(view ? loadUnit(view, trackingOf(view)) : 'kg');
	const REF_TEXT = { per_dumbbell: 'Das Gewicht gilt je Hantel („kg je Hantel“).', total: 'Das Gewicht zählt mit Stange („kg mit Stange“).', added: 'Eingetragen wird nur das Zusatzgewicht („kg extra“).', assist: 'Eingetragen wird das Gegengewicht („kg Gegengewicht“).' };
	const refText = $derived(view ? REF_TEXT[loadRefOf(view, trackingOf(view))] || '' : '');
	const def = $derived(view ? defaultStepFor(view, trackingOf(view)) : DEFAULT_STEP);
	const step = $derived(view ? (plateSetup(view.key, plateCfg) || view.key in stepCfg ? loadStep(view.key, { plates: plateCfg, steps: stepCfg }) : def) : DEFAULT_STEP);
	const custom = $derived(!!view && (!!setup || view.key in stepCfg));

	function pickMode(m) {
		if (m === mode) return;
		plateCfg = setPlateSetup(view.key, m === 'plates' ? plateDefault(view) : null);
	}
	const setBase = (v) => (plateCfg = setPlateSetup(view.key, { ...setup, base: Math.min(300, Math.max(0, num(v))) }));
	const setSides = (n) => (plateCfg = setPlateSetup(view.key, { ...setup, sides: n }));
	const pickStep = (kg) => (stepCfg = setLoadStep(view.key, kg, def));

	function remove() {
		const key = view.key;
		const prevSetup = setup ? { ...setup } : null;
		const prevStep = stepCfg[key] ?? null;
		plateCfg = setPlateSetup(key, null);
		stepCfg = setLoadStep(key, null);
		toast.show('Einrichtung entfernt', () => {
			if (prevSetup) plateCfg = setPlateSetup(key, prevSetup);
			if (prevStep != null) stepCfg = setLoadStep(key, prevStep);
		});
	}
	const shortName = (name) => String(name || '').split(',')[0];
</script>

<BottomSheet {open} {onclose} title={view ? `Gewicht: ${shortName(view.name)}` : ''} class="gearsheet">
	{#if view}
		<p class="mute now" data-gear-summary>{gearSummary(view.key, { plates: plateCfg, steps: stepCfg }, { unit, def })}</p>
		{#if refText}<p class="mute" data-gear-ref>{refText}</p>{/if}
		{#if canPlates}
			<div class="fld">
				<span class="lbl" id="gear-mode">Wie wird beladen?</span>
				<Segment options={MODES} value={mode} labelledby="gear-mode" onchange={pickMode} />
			</div>
		{/if}
		{#if mode === 'plates' && setup}
			<NumStepper value={fmtKg(setup.base)} step={2.5} clamp max={300} label="Leergewicht (Stange oder Schlitten, kg)" name="Leergewicht {view.name}" onchange={setBase} />
			<p class="mute">Zählst du Stange oder Schlitten nicht mit, 0.</p>
			<div class="fld">
				<span class="lbl" id="gear-sides">Beladen</span>
				<Segment options={SIDES} value={setup.sides} labelledby="gear-sides" onchange={setSides} />
			</div>
			<p class="mute" data-gear-step>Kleinster Schritt: {fmtKg(step)}&nbsp;{unit} (aus deinen Scheiben)</p>
		{:else}
			<div class="fld">
				<span class="lblrow"><span class="lbl" id="gear-step">Kleinster Gewichtsschritt ({unit})</span><InfoButton small kind="info" title="Wozu?" controls="gear-why" bind:open={why} /></span>
				{#if why}<p id="gear-why" class="tl-bubble"><b class="tl-bubble-title">Wozu?</b>Danach richtet sich der Steigerungsvorschlag.</p>{/if}
				<div class="stepchips" role="radiogroup" use:radioGroup={{ follow: false }} aria-labelledby="gear-step">
					{#each STEP_CHOICES as c (c)}
						<Chip glow={false} checked={step === c} label={`${fmtKg(c)}\u00a0${unit}${c === def ? ' (Standard)' : ''}`} onclick={() => pickStep(c)}>{fmtKg(c)}</Chip>
					{/each}
				</div>
				<p class="mute">Steckgewicht oder Hantelsprung am Gerät.</p>
			</div>
		{/if}
		{#if custom}<button type="button" class="tl-textbtn remove" onclick={remove}>Einrichtung entfernen</button>{/if}
	{/if}
</BottomSheet>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<style>
	p { margin: 0; }
	.now { font-size: var(--fs-md); }
	.fld { display: grid; gap: 6px; }
	.lbl { font-weight: 600; font-size: var(--fs-base); }
	.lblrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.stepchips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
	.stepchips :global(.tl-chip) { padding: 0 4px; font-variant-numeric: tabular-nums; }
	.mute { color: var(--muted-foreground); font-size: var(--fs-md); }
	.remove { justify-self: start; color: var(--destructive-ink); }
</style>
