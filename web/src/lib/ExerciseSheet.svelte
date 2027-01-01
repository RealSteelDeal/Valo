<!--
	Gemeinsame Übungsseite (Variante A, Lukas 18. 12. 2026): ein Sheet mit den Reitern Anleitung · Verlauf · Bestwerte,
	das überall gleich aufgeht – Einheit („Letztes Mal Satz n: …“ und ⋯ „Verlauf und Notiz“ öffnen Verlauf mit der Notiz, ⋯ „Anleitung“
	und das Bild am Namen die Anleitung), Plan ▸ Übungen,
	Routinen-Editor, Einheit bearbeiten und nachtragen (Bild am Namen) und Verlauf ▸ Übungen. Ersetzt ExerciseHelp und das Sheet „Verlauf und Notiz“ der Einheit.
	Cardio und Einträge ohne Katalog-Übung zeigen nur die Anleitung (keine Reiter).
	ex: Übung aus dem Katalog (in der Einheit mit swapIt/altNames/device) oder null; tab: Reiter beim Öffnen;
	history(): bekannte Einheiten (Auswertungs-Cache plus Outbox, geht ohne Netz); onnote(key, text): speichert die
	geänderte Notiz beim Schließen (mit Rückgängig-Hinweis der Seite), sonst speichert das Sheet still; onreview(key):
	„Alte Einträge prüfen“ (L-E05) im Reiter Verlauf, nur wo die Übung Kandidaten hat.
	Seit 1. 1. 2027 steht über den Bestwerten die Ziel-Karte; ihr Formular ersetzt den Inhalt des Sheets (links oben „Zurück“).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import ExerciseInfo from './ExerciseInfo.svelte';
	import ExerciseTrend from './ExerciseTrend.svelte';
	import ExerciseRecords from './ExerciseRecords.svelte';
	import LiftGoalCard from './LiftGoalCard.svelte';
	import LiftGoalForm from './LiftGoalForm.svelte';
	import UndoToast from './UndoToast.svelte';
	import { toaster } from './toast.svelte.js';
	import { liftGoals, setLiftGoal } from './liftGoals.js';
	import LockedNote from './LockedNote.svelte';
	import { tick } from 'svelte';
	import { space } from './motion.js';
	import { holder } from './gesture.js';
	import { nextIndex } from './radioGroup.js';
	import { trackingOf } from './exercises.js';
	import { exNotes, noteFor, setNote, exerciseHistory, historyLine } from './exNotes.js';
	import { reviewCandidates } from './loadRefReview.js';
	import { isWork } from './sets.js';

	let { ex: current = null, tab = 'anleitung', history = () => [], onswap = null, onnote = null, onreview = null, onclose } = $props();

	const TABS = [['anleitung', 'Anleitung'], ['verlauf', 'Verlauf'], ['bestwerte', 'Bestwerte']];
	// Beim Ausblenden bleibt der Inhalt der zuletzt gezeigten Übung stehen.
	const keep = holder();
	const ex = $derived(keep(current));
	// Reiter nur für Kraft: Dehnen, Mobilität und Cardio haben keine Sätze mit Werten
	const tabbed = $derived(!!ex?.key && ex.kind === 'kraft');
	let active = $state('anleitung');
	let note = $state('');
	let locked = $state(false);
	let goals = $state(liftGoals.get());
	let goalEdit = $state(false);
	let goalDirty = $state(false);
	const toast = toaster();
	$effect(() => liftGoals.on((v) => (goals = v)));
	const goal = $derived(goals[ex?.key] ?? null);
	async function closeGoal() {
		goalEdit = false;
		goalDirty = false;
		await tick();
		(document.querySelector('#ex-panel [data-goal-edit]') ?? document.getElementById('ex-tab-bestwerte'))?.focus({ preventScroll: true });
	}
	function saveGoal(next) {
		const { key } = ex;
		const prev = goal;
		goals = setLiftGoal(key, next);
		if (next) toast.clear();
		else toast.show('Ziel entfernt', () => (goals = setLiftGoal(key, prev)));
		closeGoal();
	}
	let wasOpen = null;
	$effect(() => {
		const key = current?.key ?? null;
		// gleiche Übung aus einem nachgeladenen Katalog: offenes Formular, Reiter und Notiz bleiben
		const id = current ? current.key || current.name : null;
		if (!current) toast.clear();
		if (current && wasOpen !== id) {
			active = TABS.some(([id]) => id === tab) && current.key && current.kind === 'kraft' ? tab : 'anleitung';
			note = current.key ? noteFor(key) : '';
			locked = exNotes.locked();
			goalEdit = false;
			goalDirty = false;
		}
		wasOpen = id;
	});
	// reaktiv: im Verlauf kommen die Daten erst nach dem Öffnen über `u=` an
	const entries = $derived(ex?.key ? history() || [] : []);
	const past = $derived(ex?.key ? exerciseHistory(entries, ex.key) : []);
	const worked = $derived(past.some((h) => h.sets.some(isWork)));
	const review = $derived(!!onreview && !!ex?.key && reviewCandidates(entries, [ex]).length > 0);

	// Notiz sichern, bevor das Sheet zugeht – auch wenn die Seite es selbst schließt (Tauschen, Alte Einträge prüfen)
	function keepNote() {
		if (ex?.key && !locked && note !== noteFor(ex.key)) {
			if (onnote) onnote(ex.key, note);
			else setNote(ex.key, note);
		}
	}
	function close() {
		keepNote();
		onclose?.();
	}
	// b5: der Inhalt blättert in Richtung des Reiters um
	function show(id) {
		const at = (x) => TABS.findIndex(([k]) => k === x);
		const dir = Math.sign(at(id) - at(active));
		active = id;
		if (dir) tick().then(() => space.turn?.(document.getElementById('ex-panel'), dir));
	}
	function tabKey(e) {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const j = nextIndex(e.key, TABS.findIndex(([id]) => id === active), TABS.length);
		if (j < 0) return;
		e.preventDefault();
		show(TABS[j][0]);
		document.getElementById(`ex-tab-${active}`)?.focus();
	}
	const dayText = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
</script>

<BottomSheet open={!!current} onclose={close} title={goalEdit ? `Ziel: ${ex?.name ?? ''}` : (ex?.name ?? '')} onback={goalEdit ? closeGoal : undefined} dirty={goalEdit && goalDirty} backAsks class="exsheet">
	{#if ex && goalEdit}
		<LiftGoalForm {ex} {entries} {goal} bind:dirty={goalDirty} onsave={saveGoal} />
	{:else if ex}
		{#if tabbed}
			<div class="extabs" role="tablist" aria-label="Übung">
				{#each TABS as [id, label] (id)}
					<button role="tab" id="ex-tab-{id}" aria-selected={active === id} aria-controls="ex-panel" tabindex={active === id ? 0 : -1} onclick={() => show(id)} onkeydown={tabKey}>{label}</button>
				{/each}
			</div>
		{/if}
		<div id="ex-panel" role={tabbed ? 'tabpanel' : undefined} aria-labelledby={tabbed ? `ex-tab-${active}` : undefined} data-tab={active}>
			{#if active === 'anleitung' || !tabbed}
				<ExerciseInfo {ex} onswap={onswap && ex.swapIt ? () => { keepNote(); onswap(ex.swapIt); } : null} />
			{:else if active === 'verlauf'}
				{#if review}<p class="review" data-review="">Gewichte von vor dem 17.12.: <button type="button" class="tl-textbtn" onclick={() => { keepNote(); onreview(ex.key); }}>Alte Einträge prüfen</button></p>{/if}
				<ExerciseTrend {ex} {entries} />
				<!-- Erst das Gesuchte (letzte Einheiten), dann die Notiz (UX-Prüfung E18) -->
				<h3 class="sec">Letzte Einheiten</h3>
				{#if past.length}
					<ol class="hist">
						{#each past as h, i (i)}
							<li><b>{dayText(h.date)}{h.pending ? ' · nicht hochgeladen' : ''}</b><small>{historyLine(h.sets, trackingOf(ex))}</small></li>
						{/each}
					</ol>
				{:else}
					<p class="mute">Noch keine früheren Sätze.</p>
				{/if}
				{#if locked}
					<LockedNote text="Notizen zu Übungen sind verschlüsselt und auf diesem Gerät noch gesperrt." />
				{:else}
					<label class="notefield" id="ex-note">Notiz zur Übung
						<textarea rows="2" maxlength="300" bind:value={note} placeholder="z.&nbsp;B. Sitz Stufe&nbsp;4, Griff weit"></textarea>
					</label>
				{/if}
			{:else if worked}
				<LiftGoalCard {ex} {entries} {goal} onedit={() => (goalEdit = true)} />
				<ExerciseRecords {ex} {entries} />
			{:else}
				{#if goal}<LiftGoalCard {ex} {entries} {goal} onedit={() => (goalEdit = true)} />{/if}
				<p class="mute">Noch keine Bestwerte. Nach der ersten Einheit mit {ex.name} stehen sie hier.</p>
			{/if}
		</div>
	{/if}
</BottomSheet>
<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<style>
	.extabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; margin: 0 0 14px; padding: 4px; background: var(--muted); border-radius: var(--radius-control); }
	.extabs button { border: 0; background: transparent; padding: 0; min-width: 0; font-size: var(--fs-md); }
	.extabs button[aria-selected='true'] { background: var(--card); color: var(--foreground); font-weight: 700; box-shadow: inset 0 0 0 1px var(--control-border), 0 1px 3px var(--shadow-color); }
	.sec { margin: 20px 0 8px; font-size: var(--fs-lg); }
	.hist { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.hist li { display: grid; gap: 2px; padding: 8px 10px; background: var(--muted); border-radius: var(--radius-control); }
	.hist small { color: var(--muted-foreground); font-size: var(--fs-sm); }
	.notefield { display: grid; gap: 4px; margin-top: 16px; font-size: var(--fs-base); }
	.review { margin: 0 0 10px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.mute { margin: 0; color: var(--muted-foreground); font-size: var(--fs-md); }
	/* Tabellen und Kachel-Beschriftung der Reiter Verlauf und Bestwerte (ExerciseTrend, ExerciseRecords) einmal hier */
	#ex-panel :global(.tablewrap) { overflow-x: auto; }
	#ex-panel :global(table) { width: 100%; border-collapse: collapse; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	#ex-panel :global(th) { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-sm); padding: 6px 6px 6px 0; border-bottom: 1px solid var(--border); }
	#ex-panel :global(td) { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
	#ex-panel :global(.k) { font-size: var(--fs-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--muted-foreground); }
</style>
