<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import { routineLabel } from '$lib/routineName.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { asksShoulder, coach } from '$lib/coach';
	import { SvelteMap } from 'svelte/reactivity';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { leaveGuard } from '$lib/leaveGuard.svelte.js';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import { pb } from '$lib/pb';
	import { reachedServer, noConnection, failReason } from '$lib/safeSend';
	import { loadCatalog, routines, sessionPlan, cachedLastValues, rememberLastValues } from '$lib/data';
	import { readOutbox, changePending, flush, enqueue, newClientId, updateUploaded, splitOff, FULL_TEXT } from '$lib/outbox';
	import { loadServerForm, pendingToForm, validate, buildChanges, saveServer, applyToPending, volumeOf, formExercise, emptySet, prefilled, setsLine, CARDIO_TYPES, cardioType, setCardioType, backfillForm, buildBackfillEntry, toLocalInput, fromLocalInput, num } from '$lib/edit';
	import { isWarmup, effortText } from '$lib/sets';
	import { planSeconds } from '$lib/budget';
	import { readNotify } from '$lib/notify';
	import { routineFor, planOn } from '$lib/schedule';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { healthSupported, healthEnabled, writeSession } from '$lib/health';
	import { holder } from '$lib/gesture';
	import SetDetailSheet from '$lib/SetDetailSheet.svelte';
	import { recentKeys } from '$lib/exercises';
	import { cachedStatsData, knownEntries } from '$lib/stats';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import { cancelPush, scheduleUploadCheck, uploadRef, refreshPush } from '$lib/push';
	import { ACTIVITIES, activityLabel, editFields, detailLabel, DETAIL_FIELDS } from '$lib/cardio';
	import { isBriskCardio } from '$lib/brisk';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import { rpeLabel } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { hrZones, seenMax, zoneMinutes } from '$lib/hr';
	import { readProfile, profileValues } from '$lib/profile';
	import { canFetchHealth, hrSourceOf, importInfo, syncHrImports, onHrImports, applyTo, discardImport, buildHr, sessionWindow, clearServer, clearPending, nearbyText, NO_HR_TEXT } from '$lib/hrImport';
	import HealthHrButton from '$lib/HealthHrButton.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import ShareSheet from '$lib/ShareSheet.svelte';
	import { fileOutMode } from '$lib/fileOut';
	import { shareDataOf, checkText } from '$lib/edit';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { toaster, passToast, showHandoff } from '$lib/toast.svelte.js';
	import { backOf } from '$lib/backTarget.js';
	import { readDraft, clearDraft, draftWriter, draftText, pruneDrafts } from '$lib/editDraft.js';
	import { scheduleDelete, deleteWaitingSession } from '$lib/deleteWait.js';
	import { deletedHere } from '$lib/deleteHidden.js';
	import { uploadErrorText } from '$lib/banner.js';
	import { setRows, cardioRead, plannedLine, fillPlanned, withoutEmpty, droppedText, exEmpty, cardioEmpty, lastMissedDay, dayChoices, dayKey, setTileText, swapExercise } from '$lib/edit';
	import { loadLabel, loadUnit, defaultStepFor } from '$lib/loadRef.js';
	import { loadStep, loadSteps } from '$lib/loadsteps.js';
	import { plates as platesField, plateSetup } from '$lib/plates.js';
	import { trackingOf } from '$lib/exercises';
	import { unit } from '$lib/format.js';
	import { net } from '$lib/net.svelte.js';
	import { netOnly, WORD_KEEP_EDITING, WORD_CANCEL, UNDO_NOTE } from '$lib/words.js';
	import InfoButton from '$lib/InfoButton.svelte';
	import RoutineTakeSheet from '$lib/RoutineTakeSheet.svelte';
	import { readPlanTrace } from '$lib/plantrace.js';
	import { traceEdits, openEdits } from '$lib/liveEdit.js';
	import { isOwnRoutine } from '$lib/planentry.js';
	import { readUploaded } from '$lib/outbox';
	const toast = toaster();
	// Herkunft (L-V03): Zurück, nach dem Löschen und nach dem Nachtragen geht es dorthin, nie über history.back()
	let backTo = $state(backOf(typeof location !== 'undefined' ? location.search : ''));
	// Teilen (P56-2): gespeicherter Stand; mit ungespeicherten Änderungen gesperrt (E21), ohne Weg zum Weitergeben kein Einstieg
	const shareOk = typeof File !== 'undefined' && !!fileOutMode(new File([''], 'x.png', { type: 'image/png' }));
	let shareData = $state(null);
	function openShare() {
		try { shareData = shareDataOf($state.snapshot(original), knownEntries(cachedStatsData(), catalog)); } catch { shareData = null; }
	}
	const profile = profileValues(readProfile());
	const zones = hrZones(profile, seenMax());
	let hrInfo = $state(null);
	const hrOf = (x) => (x?.hr_avg ? { avg: x.hr_avg, max: x.hr_max, zones: zoneMinutes(x.hr_series, zones), source: hrSourceOf(x), meta: x.hr_series?.meta || null } : null);
	// Puls aus Apple Health: Zeitraum der gespeicherten Einheit, offene Rückfrage (Gurt-Puls vorhanden), Hinweise.
	let hrSession = $state(null);
	let hrAsk = $state(null); // { imp, target, info, avg }
	let hrMsg = $state('');
	let hrClear = $state(false);
	let hrBusy = $state(false);
	const healthBtn = $derived(mode !== 'new' && !hrInfo && canFetchHealth());
	// Ansicht: zügige Teile (brisk.js) mit Wert und Marke, darunter wie sie fürs Soll zählen
	const cardioView = $derived(form ? form.cardio.map((c) => { const n = { ...c, minutes: num(c.minutes), speed_kmh: num(c.speed_kmh), incline_pct: num(c.incline_pct), watts: num(c.watts), spm: num(c.spm) }; return { ...n, brisk: isBriskCardio(n) }; }) : []);
	const cardioMin = $derived(cardioView.reduce((a, c) => a + (c.minutes || 0), 0));
	const briskMin = $derived(cardioView.reduce((a, c) => a + (c.brisk ? c.minutes || 0 : 0), 0));
	const energy = $derived(form && valid ? sessionEnergy({ kind: form.kind, duration_min: Number(form.duration_min), ...(Array.isArray(form.prepDone) ? { prep_done: form.prepDone } : {}), cardio: form.cardio.map((c) => ({ ...c, minutes: num(c.minutes), speed_kmh: num(c.speed_kmh), incline_pct: num(c.incline_pct), watts: num(c.watts) })) }, profile) : null);
	const fk = (v) => Math.round(v).toLocaleString('de-AT');
	// L-V11: Profil fehlt (nennt die fehlenden Angaben) bzw. Dauer ungültig (letzte gültige Zahl grau)
	const PROFILE_NAMES = { sex: 'Geschlecht', birth_year: 'Jahrgang', weight_kg: 'Gewicht' };
	const missingList = Object.keys(PROFILE_NAMES).filter((k) => !profile?.[k]).map((k) => PROFILE_NAMES[k]);
	const profileReady = missingList.length === 0;
	const missingProfile = missingList.length > 1 ? `${missingList.slice(0, -1).join(', ')} und ${missingList.at(-1)}` : missingList[0] || '';
	let lastEnergy = $state(null);
	$effect(() => { if (energy?.parts.length) lastEnergy = energy; });
	let askProfile = $state(false);
	function toProfile() {
		if (dirty || mode === 'new') { askProfile = true; return; }
		goto('/einstellungen#koerperprofil');
	}
	async function saveThenProfile() {
		askProfile = false;
		await save();
		if (!msg) { leaving = true; goto('/einstellungen#koerperprofil'); }
	}

	const deviceOptions = (current) => [['', 'Gerät wählen'], ...ACTIVITIES.map((a) => [a.key, a.label]), ...(current && !ACTIVITIES.some((a) => a.key === current) ? [[current, activityLabel(current)]] : [])];

	let catalog = $state(null);
	let mode = $state(null); // 'server' | 'pending' | 'new' (nachtragen)
	// Wartende Einheit, die der Server abgewiesen hat: „neu speichern“ geht dann auch ohne Änderung (Prüfung 23. 12. 2026, V-001)
	let rejected = $state(false);
	// Abweisung genauer (Gegenprüfung 24. 12. 2026): Kopf schon am Server (`rejPartial`: nur neu hochladen oder löschen,
	// nicht ändern), Status der Antwort für den Satz (401/429/5xx sind keine Abweisung der Angaben), nach Erfolg `sent`.
	let rejPartial = $state(false);
	let rejStatus = $state(0);
	let sent = $state(false);
	let noUndo = $state(false); // Kopf schon am Server: Löschen geht dort sofort, ohne Rückgängig (deleteWait.js)
	const REJECT_PARTIAL = 'Der Server hat einen Teil dieser Einheit nicht angenommen. Erneut hochladen oder die Einheit löschen; ändern lässt sie sich nicht mehr.';
	const softStatus = (st) => st === 401 || st === 429 || st >= 500;
	const rejectText = (status, again = false) => {
		const st = Number(status) || 0;
		if (softStatus(st)) return `Noch nicht hochgeladen: ${uploadErrorText(st)}`;
		if (rejPartial) return REJECT_PARTIAL;
		return `Der Server hat ${again ? 'die Einheit wieder' : 'diese Einheit'} nicht angenommen. Angaben prüfen und erneut hochladen, oder die Einheit löschen.`;
	};
	// Eine gespeicherte Einheit öffnet erst als Leseansicht, das Formular erst über „Bearbeiten“ (UX-Prüfung G-W15):
	// wer nur nachsehen will, ändert nichts aus Versehen (z. B. mit einem Wisch über den Schulter-Schieber)
	let editing = $state(false);
	const viewing = $derived(mode !== 'new' && !!form && !editing);
	const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
	function whenText(v) {
		const d = new Date(v);
		if (Number.isNaN(+d)) return '';
		const year = d.getFullYear() === new Date().getFullYear() ? '' : String(d.getFullYear());
		return `${WD[d.getDay()]}., ${d.getDate()}.${d.getMonth() + 1}.${year}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
	}
	// Zeile der Leseansicht, von der aus bearbeitet wird (L-V04): „Abbrechen“ kehrt dorthin zurück
	let editFrom = '';
	/** In den Bearbeiten-Modus; `target` = data-edit der angetippten Zeile (Übung `ex:<key>`, Ausdauer `cardio:<i>`). */
	async function startEdit(target = '') {
		if (offlineAt) return;
		editFrom = target;
		editing = true;
		await tick();
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const el = target ? document.querySelector(`main [data-edit="${target}"]`) : null;
		if (el) {
			el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
			// erstes Gewichtsfeld der Übung (bzw. Minuten des Ausdauer-Teils)
			el.querySelector('button.tile, input')?.focus({ preventScroll: true });
			return;
		}
		scrollTo({ top: 0 });
		// der Knopf verschwindet, der Fokus bliebe sonst am body: an den Titel (kein Feld, sonst öffnet iOS die Tastatur)
		const h = document.querySelector('main h1');
		h?.setAttribute('tabindex', '-1');
		h?.focus({ preventScroll: true });
	}
	/** „Abbrechen“ im Bearbeiten-Modus: zurück zur Leseansicht an derselben Stelle; mit Änderungen erst nachfragen. */
	let askCancel = $state(false);
	let shoulderWhy = $state(false);
	// Schulter nur mit Schulter-Einschränkung im Profil oder wenn die Einheit schon einen Wert hat (19. 12. 2026)
	let coachV = $state(coach.get());
	$effect(() => coach.on((v) => (coachV = v)));
	let hadShoulder = $state(false);
	$effect(() => { if (form?.shoulder !== '' && form?.shoulder != null) hadShoulder = true; });
	const showShoulder = $derived(asksShoulder(coachV) || hadShoulder);
	async function cancelEdit(force = false) {
		if (dirty && !force) { askCancel = true; return; }
		askCancel = false;
		form = structuredClone($state.snapshot(original));
		clearDraft(ref);
		editing = false;
		left = {};
		tried = false;
		msg = '';
		await tick();
		const el = editFrom ? document.querySelector(`main [data-view="${editFrom}"]`) : null;
		el?.scrollIntoView({ block: 'center' });
		el?.focus({ preventScroll: true });
	}

	// ---------- Entwurf (L-V05): 300 ms nach jeder Änderung lokal, beim Öffnen „Weiter bearbeiten“ ----------
	let draft = $state(null); // gefundener Entwurf { at, form, pick?, step? }
	let writer = null;
	$effect(() => {
		if (!form || !original || !writer || draft) return;
		const snap = $state.snapshot(form);
		const step = mode === 'new' ? { pick: $state.snapshot(pick), routineId: newRoutine?.id || '' } : {};
		if (JSON.stringify(snap) === JSON.stringify(original)) { writer.cancel(); clearDraft(draftRef()); return; }
		writer.schedule({ form: snap, orig: $state.snapshot(original), ...step });
	});
	const draftRef = () => (mode === 'new' ? '' : ref);
	function resumeDraft() {
		const d = draft;
		draft = null;
		if (mode === 'new') {
			if (d.pick) Object.assign(pick, d.pick);
			newRoutine = routineList.find((t) => t.id === d.routineId) || null;
			newPlan = planOf(newRoutine, new Date(d.pick?.started || Date.now()));
			original = d.orig || structuredClone(d.form);
			exOpen = Object.fromEntries(d.form.exercises.map((x) => [x.key, true]));
		}
		form = d.form;
		editing = true;
	}
	function dropDraft() {
		const d = draft;
		const key = draftRef();
		draft = null;
		clearDraft(key);
		toast.show('Änderungen verworfen.', () => { draft = d; });
	}
	let ref = $state('');
	let form = $state(null);
	let original = $state(null);
	let loadError = $state('');
	let loadRetry = $state(false); // Ladefehler mit „Erneut versuchen“ (Netz, Server), sonst „Zur Liste“ (V14)
	let saving = $state(false);
	// Letzter Speicherversuch ohne jede Antwort (Status 0): ob der Batch ausgeführt ist, ist offen (Korrektur A3)
	let unsure = false;
	let msg = $state('');
	let tried = $state(false);
	let confirm = $state(false);
	let leaving = false;

	const errors = $derived(form ? validate(form, Date.now(), { backfill: mode === 'new' }) : {});
	const valid = $derived(!Object.keys(errors).length);
	const dirty = $derived(!!form && JSON.stringify(form) !== JSON.stringify(original));
	let picking = $state(false);
	let recent = $state([]);
	// Fehler erst nach dem ersten Speicherversuch bzw. nach Verlassen des Feldes; Datum und Dauer sofort
	// (sonst wären beim Nachtragen alle vorbelegten, noch leeren Sätze von Anfang an rot).
	let left = $state({});
	const LIVE = ['started', 'duration_min'];
	const show = (k) => (tried || left[k] || LIVE.includes(k)) && errors[k];
	const leave = (e) => { const k = e.target?.dataset?.field; if (k) left[k] = true; };
	const discardText = () => (mode === 'new' ? 'Eingaben verwerfen?' : 'Änderungen verwerfen?');

	// Verlassen mit Änderungen: Rückfrage als Sheet (R7, statt window.confirm)
	const guard = leaveGuard(() => dirty && !leaving);
	let askOther = $state(false); // „Routine ändern“ mit Eingaben

	// Satzart und Reserve je Satz (Sheet). Beschriftung: Arbeitssätze zählen „Satz 1…n“, Aufwärmsätze und Drops eigen.
	function rowLabels(sets) {
		let work = 0, warm = 0, drop = 0;
		return sets.map((x) => (x.type === 'warmup' ? { short: `Aufw. ${++warm}`, long: `Aufwärmen ${warm}` } : x.type === 'drop' ? { short: 'Drop', long: `Drop ${++drop}` } : { short: `Satz ${++work}`, long: `Satz ${work}` }));
	}
	// „Satz ändern“ (L-E24): dasselbe Sheet wie in der Einheit, Bezug (M-08) und Schritt der Übung
	let setFor = $state(null); // { i, j, title, name, tracking, unit, step }
	const keepSet = holder();
	const setView = $derived(keepSet(setFor));
	const catEx = (key) => catalog?.exercises.find((x) => x.key === key) || null;
	function kgStep(key) {
		const ex = catEx(key);
		return plateSetup(key, platesField.get()) || loadSteps.get()?.[key] ? loadStep(key) : defaultStepFor(ex, ex ? trackingOf(ex) : undefined);
	}
	const unitOf = (ex) => loadUnit(catEx(ex.key) || { key: ex.key }, ex.tracking);
	const openSet = (ex, i, j, label) => (setFor = { i, j, title: `${label} ändern`, name: ex.name, tracking: ex.tracking, unit: unitOf(ex), step: kgStep(ex.key) });
	function changeSet(v) {
		const x = form?.exercises[setFor?.i]?.sets[setFor?.j];
		if (x) Object.assign(x, v);
	}
	function saveSet(v) {
		changeSet(v);
		setFor = null;
	}
	function deleteFromSheet() {
		const { i, j } = setFor;
		setFor = null;
		removeSet(i, j);
	}
	/** Neuer Satz (Werte vom letzten) öffnet gleich „Satz ändern“. */
	function addSetAndOpen(ex, i) {
		addSet(ex);
		const j = ex.sets.length - 1;
		openSet(ex, i, j, rowLabels(ex.sets)[j].short);
	}

	// ---------- Übung tauschen (L-E24, L-E05): Sätze bleiben, nur die Übung wechselt ----------
	let swapFor = $state(null); // { i, name, key }
	function openSwap(ex, i) {
		try { recent = recentKeys(knownEntries(cachedStatsData(), catalog)); } catch { recent = []; }
		swapFor = { i, name: ex.name, key: ex.key };
	}
	function doSwap(keys) {
		const at = swapFor;
		swapFor = null;
		const next = catEx(keys?.[0]);
		if (!at || !next || !form) return;
		left = {};
		const before = $state.snapshot(form.exercises);
		const owner = form;
		if (swapExercise(form, at.i, next) < 0) return;
		toast.show(`Getauscht: ${next.name} statt ${at.name}`, () => {
			if (form !== owner) return;
			form.exercises = before;
			left = {};
		});
	}

	// ---------- Nachtragen (?neu): Schritt 1 Routine, Zeit, Dauer; Schritt 2 dasselbe Formular wie beim Bearbeiten ----------
	// Nachtragen: welche Übung aufgeklappt ist (Key → bool); mit Fehler nach dem Speicherversuch immer offen
	let exOpen = $state({});
	// „Anstrengung und Puls“ je Ausdauer-Eintrag: offen, sobald ein Wert gesetzt ist; einmal offen bzw. von Hand
	// umgeschaltet, bleibt es so (sonst klappte es beim Wechsel der Aktivität oder beim Leeren eines Felds unter dem Finger zu)
	const cdetOpen = new SvelteMap();
	const hasDetail = (c) => DETAIL_FIELDS.some((f) => f !== 'avg_hr' && String(c[f] ?? '').trim() !== '' && Number(String(c[f]).replace(',', '.')) !== 0);
	const exErrKeys = (i) => Object.keys(errors).filter((k) => /^(kg|reps|sec)\./.test(k) && k.split('.')[1] === String(i));
	const exErr = (i) => exErrKeys(i).length > 0;
	// Nennt die erlaubten Bereiche statt nur rot zu rahmen (UX-Prüfung E47)
	const exErrText = (i) => [...new Set(exErrKeys(i).filter(show).map((k) => errors[k]))].join(' · ');
	const isOpen = (ex, i) => mode !== 'new' || !!exOpen[ex.key] || (!!tried && exErr(i));
	let pick = $state({ routineId: '', kind: 'kraft', started: '', duration: '' });
	let pickTried = $state(false);
	let touched = { started: false, duration: false };
	let newRoutine = null;
	let newPlan = null;
	let toHealth = $state(true);
	const healthOn = healthSupported() && healthEnabled();
	const routineList = $derived(catalog ? routines(catalog.templates) : []);
	const picked = $derived(routineList.find((t) => t.id === pick.routineId) || null);
	const nowInput = () => toLocalInput(new Date().toISOString());
	const planOf = (r, date) => (r ? sessionPlan(r, catalog.exercises, phaseAt(cachedPhaseLog(), date)) : null);
	const estimate = (r) => (r ? Math.max(1, Math.round(planSeconds(planOf(r, new Date()).blocks) / 60)) : 60);
	const pickErrors = $derived(validate({ started: pick.started, duration_min: pick.duration, exercises: [], cardio: [] }, Date.now(), { backfill: true }));
	// Vorgabe: Dauer aus der Routine, Start = jetzt minus Dauer, auf 5 min abgerundet (solange nicht selbst geändert).
	// Tag-Chips (L-V07): Heute · Gestern · letzter ausgefallener Plantag; Routine und Uhrzeit folgen dem Tag
	let days = $state([]);
	const pickDay = $derived(pick.started ? dayKey(new Date(pick.started)) : '');
	function chooseDay(date) {
		const plan = readNotify().plan;
		const entry = planOn(plan, date).find((e) => e.kind === 'kraft') || planOn(plan, date)[0] || null;
		const r = routineFor(entry, routineList);
		if (r) {
			pick.routineId = r.id;
			pick.kind = r.kind === 'ausdauer' ? 'ausdauer' : 'kraft';
		}
		const d = new Date(date);
		const [h, m] = /^\d{1,2}:\d{2}$/.test(entry?.time || '') ? entry.time.split(':').map(Number) : [17, 0];
		d.setHours(h, m, 0, 0);
		// heute nie in der Zukunft: jetzt minus Dauer (pickDefaults)
		touched.started = d.getTime() <= Date.now() - 60000 * Math.max(1, num(pick.duration) || estimate(picked));
		if (touched.started) pick.started = toLocalInput(d.toISOString());
		pickDefaults();
	}
	function pickDefaults() {
		const dur = estimate(picked);
		if (!touched.duration) pick.duration = String(dur);
		const d = num(pick.duration) > 0 ? num(pick.duration) : dur;
		if (!touched.started) pick.started = toLocalInput(new Date(Math.floor((Date.now() - d * 60000) / 300000) * 300000).toISOString());
	}
	function safeHistory() {
		try { return knownEntries(cachedStatsData(), catalog); } catch { return []; }
	}
	function readCardioLast() {
		try { return JSON.parse(localStorage.getItem('tl-cardio-last')) || {}; } catch { return {}; }
	}
	function next() {
		pickTried = true;
		if (Object.keys(pickErrors).length) return;
		const date = new Date(pick.started);
		newRoutine = picked;
		newPlan = planOf(picked, date);
		form = backfillForm({ routine: newRoutine, plan: newPlan, kind: pick.kind, started: date, duration_min: Math.round(num(pick.duration)), last: cachedLastValues(), cardioLast: readCardioLast(), exercises: catalog.exercises, history: safeHistory() });
		original = structuredClone($state.snapshot(form));
		// Kurzzeilen (Einfach 3.3): vorbelegte Übungen zugeklappt, ohne Vorwert offen
		exOpen = Object.fromEntries(form.exercises.map((x) => [x.key, !prefilled(x)]));
		toast.clear(); // ein Rückgängig gehört zum vorigen Formular
		tried = false;
		left = {};
		msg = '';
		scrollTo({ top: 0 });
	}
	function otherRoutine(force = false) {
		if (dirty && !force) { askOther = true; return; }
		askOther = false;
		toast.clear(); // sonst holte „Rückgängig“ eine Übung der alten Routine ins neue Formular
		form = null;
		original = null;
		scrollTo({ top: 0 });
	}

	/** Ohne Netz (L-V05/L-V13): Leseansicht aus dem Auswertungs-Cache, Bearbeiten geht erst mit Netz. */
	function cachedForm(id) {
		const data = cachedStatsData();
		const e = knownEntries(data, catalog).find((x) => x.id === id && !x.pending);
		const raw = (data.sessions || []).find((x) => x.id === id);
		if (!e || !raw) return null;
		const entry = { tplId: raw.template, tplKey: '', session: { ...raw, title: raw.title || '' }, sets: e.sets, cardio: e.cardio };
		return { form: pendingToForm(entry, catalog), at: data.at };
	}
	let offlineAt = $state('');
	// L-E12: „Anders als die Routine“ – Abweichungen der Einheit (plan_trace) später in die eigene Routine übernehmen
	let takeSrc = $state(null); // { tpl, trace }
	let take = $state(null); // { asCopy }
	const takeRoutine = $derived(takeSrc?.tpl && catalog ? catalog.templates.find((t) => t.id === takeSrc.tpl && t.user && !t.archived && isOwnRoutine(t)) || null : null);
	const takeEdits = $derived(takeRoutine ? openEdits(takeRoutine, traceEdits(takeSrc.trace, takeRoutine.blocks, (k) => catalog.exercises.find((e) => e.key === k)?.name || k), catalog.exercises).edits : []);
	const offlineText = (at) => {
		const d = new Date(at);
		return `Stand vom ${d.getDate()}.${d.getMonth() + 1}., ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
	};

	async function load() {
		const q = new URLSearchParams(location.search);
		backTo = backOf(location.search);
		catalog = await loadCatalog();
		pruneDrafts();
		if (q.has('neu')) {
			mode = 'new';
			writer = draftWriter('');
			const d = readDraft('');
			if (d) draft = d;
			// ?neu&tag=YYYY-MM-DD (aus „Woche umplanen“, Kalender): Routine und Planzeit dieses Tags (UX-Prüfung G-W12).
			// Sonst (L-V07) der letzte ausgefallene Plantag, ohne ihn Gestern.
			const tag = /^\d{4}-\d{2}-\d{2}$/.test(q.get('tag') || '') ? new Date(`${q.get('tag')}T12:00:00`) : null;
			const missed = lastMissedDay(readNotify().plan, safeHistory(), planOn);
			const day = tag && !Number.isNaN(+tag) ? tag : missed || dayChoices()[1].date;
			days = dayChoices(new Date(), day);
			chooseDay(day);
			return;
		}
		if (q.get('pending')) {
			ref = q.get('pending');
			const entry = readOutbox().find((o) => o.client_id === ref);
			if (!entry) { loadError = deletedHere(ref) ? 'Diese Einheit wurde gelöscht.' : 'Diese Einheit wurde inzwischen hochgeladen oder gelöscht.'; return; }
			mode = 'pending';
			// teilweise hochgeladen (`sessionId`) lässt sich nicht ändern, aber neu hochladen oder löschen
			rejected = !!entry.error;
			rejPartial = rejected && !!entry.sessionId;
			rejStatus = Number(entry.errorStatus) || 0;
			noUndo = !!entry.sessionId;
			form = pendingToForm(entry, catalog);
			takeSrc = { tpl: entry.tplId || entry.session?.template || '', trace: readPlanTrace(entry.session?.plan_trace) };
			hrInfo = hrOf(entry.session);
			hrSession = entry.session;
		} else {
			ref = q.get('id') || '';
			try {
				const loaded = await loadServerForm(ref, catalog);
				mode = 'server';
				hrInfo = hrOf(loaded.session);
				hrSession = loaded.session;
				takeSrc = { tpl: loaded.session.template || '', trace: readPlanTrace(loaded.session.plan_trace) };
				form = loaded.form;
			} catch (e) {
				const cached = e?.status !== 404 && (noConnection(e) || !navigator.onLine) ? cachedForm(ref) : null;
				if (cached) {
					mode = 'server';
					form = cached.form;
					offlineAt = cached.at;
				} else {
					loadRetry = e?.status !== 404;
					// L-V26: „gelöscht“ nur, wenn es auf diesem Gerät gelöscht wurde
					loadError = e?.status === 404 ? (deletedHere(ref) ? 'Diese Einheit wurde gelöscht.' : 'Diese Einheit gibt es nicht (mehr).')
						: noConnection(e) || !navigator.onLine ? 'Ohne Netz lässt sich die Einheit nicht laden. Mit Netz noch einmal versuchen.'
						: `Die Einheit lädt gerade nicht. ${failReason(e)}`;
					return;
				}
			}
		}
		original = structuredClone($state.snapshot(form));
		if (!offlineAt) {
			writer = draftWriter(ref);
			const d = readDraft(ref);
			if (d && JSON.stringify(d.form) !== JSON.stringify(original)) draft = d;
		}
	}

	function addSet(ex) {
		const last = ex.sets.at(-1);
		ex.sets.push({ ...emptySet(ex.tracking, last), id: null });
	}
	function openPicker() {
		try { recent = recentKeys(knownEntries(cachedStatsData(), catalog)); } catch { recent = []; }
		picking = true;
	}
	function addExercises(keys) {
		for (const key of keys) {
			const ex = catalog.exercises.find((x) => x.key === key);
			if (!ex || form.exercises.some((x) => x.key === key)) continue;
			form.exercises.push(formExercise(ex));
			const added = form.exercises.at(-1); // erst nach dem Einfügen lesen (Proxy)
			added.sets.push(emptySet(added.tracking));
			// beim Nachtragen offen: ohne Werte gibt es nichts zusammenzufassen
			if (mode === 'new') exOpen[key] = true;
		}
		picking = false;
	}
	function removeSet(i, j) {
		left = {}; // Feldschlüssel hängen am Index; nach dem Entfernen gelten sie nicht mehr
		const ex = form.exercises[i];
		if (ex.sets.length > 1) {
			// Jedes Löschen mit 5 s Rückgängig (L-E24, M-01)
			const label = rowLabels(ex.sets)[j].long;
			const [gone] = ex.sets.splice(j, 1);
			const owner = form;
			const key = ex.key;
			toast.show(`${label} gelöscht`, () => {
				const back = form === owner && form.exercises.find((x) => x.key === key);
				if (!back) return;
				back.sets.splice(Math.min(j, back.sets.length), 0, gone);
				left = {};
			});
			return;
		}
		// Letzte Satzzeile: die Übung verschwindet – nicht still, sondern mit 5 s Rückgängig (Einfach 3.3)
		dropExercise(i, `${ex.name} entfernt`);
	}
	const dropped = $derived(mode === 'new' && form ? withoutEmpty(form).dropped : []);
	function showDropped() {
		const el = document.querySelector('main .dropping, main [data-edit^="cardio:"].dropping');
		el?.scrollIntoView({ block: 'center' });
	}
	/** „Wie geplant“ (L-V06): Sätze mit dem Vorwert füllen, 5 s Rückgängig. */
	function usePlanned(i) {
		const ex = form.exercises[i];
		const before = $state.snapshot(ex.sets);
		const owner = form;
		if (!fillPlanned(ex)) return;
		toast.show(`${ex.name}: wie geplant`, () => {
			if (form !== owner || !form.exercises[i]) return;
			form.exercises[i].sets = before;
		});
	}
	/** „Nicht gemacht“ bzw. letzte Satzzeile gelöscht: Übung aus dem Formular, 5 s Rückgängig. */
	function dropExercise(i, text) {
		left = {};
		const removed = $state.snapshot(form.exercises[i]);
		const owner = form;
		form.exercises.splice(i, 1);
		toast.show(text, () => {
			if (!form || form !== owner || form.exercises.some((x) => x.key === removed.key)) return;
			form.exercises.splice(Math.min(i, form.exercises.length), 0, removed);
			left = {};
		});
	}
	/** Ausdauer-Teil löschen, 5 s Rückgängig (L-E24). */
	function removeCardio(i) {
		left = {};
		const owner = form;
		const [gone] = form.cardio.splice(i, 1);
		toast.show('Ausdauer-Teil gelöscht', () => {
			if (form !== owner) return;
			form.cardio.splice(Math.min(i, form.cardio.length), 0, gone);
			left = {};
		});
	}
	const addCardio = () => form.cardio.push({ id: null, role: 'main', phase: 'ausdauer', device: '', minutes: '', ...Object.fromEntries(DETAIL_FIELDS.map((f) => [f, ''])) });

	function fail(e) {
		const m = e?.message || '';
		msg = e?.code === 'full' ? FULL_TEXT
			: m === 'busy' ? 'Wird gerade hochgeladen – in ein paar Sekunden noch einmal versuchen.'
			: m === 'partial' ? 'Diese Einheit ist schon teilweise hochgeladen und lässt sich hier nicht mehr ändern – nur löschen.'
			: m === 'missing' ? 'Diese Einheit ist inzwischen hochgeladen – bitte in der Liste neu öffnen.'
			: reachedServer(e) ? 'Gespeichert – die Antwort kam aber nicht ganz an. Bitte neu laden und prüfen.'
			: noConnection(e) || !navigator.onLine ? 'Keine Verbindung – nichts gespeichert. Mit Netz noch einmal versuchen.'
			: `Nicht gespeichert: ${failReason(e)}`;
	}

	/** Nach einem erfolglosen Speicherversuch das erste markierte Feld zeigen: vorher ist nichts rot, die Meldung allein hilft nicht. */
	async function showFirstError() {
		// Nachtragen (L-V06, G08 C): Anzahl der zu prüfenden Sätze, Sprung zum ersten Fehler
		const setKeys = new Set(Object.keys(errors).filter((k) => /^(kg|reps|sec)\./.test(k)).map((k) => k.split('.').slice(1).join('.')));
		const onlySets = setKeys.size && Object.keys(errors).every((k) => /^(kg|reps|sec|type|rpe)\./.test(k));
		msg = mode === 'new' && onlySets ? `Bitte ${setKeys.size === 1 ? '1 Satz' : `${setKeys.size} Sätze`} prüfen.` : checkText(errors, form) || 'Bitte die markierten Felder prüfen.';
		await tick();
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const first = document.querySelector('main [aria-invalid="true"], main [data-invalid]');
		first?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
		first?.focus?.({ preventScroll: true });
	}

	/** Nachgetragene Einheit wie eine gespeicherte über die Outbox (offline zuerst). */
	async function saveNew() {
		// Doppeltipp: Bis goto() die Seite ersetzt, bleibt der Knopf bedienbar. Ein zweiter Eintrag hätte eine
		// neue client_id und ergäbe eine zweite Einheit und ein zweites Health-Workout.
		if (saving || leaving) return;
		tried = true;
		msg = '';
		if (!valid) return showFirstError();
		saving = true;
		const f = $state.snapshot(form);
		const started = fromLocalInput(f.started);
		const entry = buildBackfillEntry(f, { routine: newRoutine, plan: newPlan, clientId: newClientId(started) });
		// „Letztes Mal“ nur übernehmen, wenn es keine neuere Einheit mit dieser Übung gibt (Nachtrag vom letzten Monat).
		const past = knownEntries(cachedStatsData(), catalog);
		const t = Date.parse(started);
		const newest = entry.sets.filter((x) => !past.some((e) => Date.parse(e.started) > t && e.sets.some((y) => y.key === x.key && !isWarmup(y))));
		try {
			enqueue(entry);
		} catch (e) {
			saving = false;
			fail(e); // Speicher voll (A5): nichts abgelegt, das Formular bleibt
			return;
		}
		if (newest.length) rememberLastValues(newest);
		scheduleUploadCheck(started);
		if (healthOn && toHealth) writeSession(entry, profile).catch(() => {});
		leaving = true;
		writer?.cancel();
		clearDraft('');
		refreshPush();
		// L-V03: schon am Server → Leseansicht der neuen Einheit, sonst die Liste
		await Promise.race([flush().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
		const up = readUploaded().find((u) => u.client_id === entry.client_id);
		if (!up?.sessionId) { goto('/verlauf?tab=einheiten&nachgetragen'); return; }
		// gleiche Seite, andere Adresse: SvelteKit baut sie nicht neu auf, also selbst neu laden
		await goto(`/einheiten/bearbeiten?id=${encodeURIComponent(up.sessionId)}&von=${backTo.key}`, { replaceState: true });
		mode = null;
		form = null;
		original = null;
		editing = false;
		tried = false;
		left = {};
		saving = false;
		leaving = false;
		await load();
		toast.show('Einheit nachgetragen.', null, { kind: 'info' });
	}

	/** Server-ID einer inzwischen hochgeladenen wartenden Einheit (über die client_id); null, wenn es sie nicht gibt. */
	async function uploadedId(clientId) {
		try {
			return (await pb.collection('sessions').getFirstListItem(pb.filter('client_id = {:c}', { c: clientId }))).id;
		} catch (e) {
			if (e?.status === 404) return null;
			throw e;
		}
	}

	/** Nach dem Löschen des Fehlers: einmal hochladen und sagen, wie es ausging (Prüfung 23. 12. 2026, V-001). */
	async function afterRetry() {
		await Promise.race([flush().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
		const left = readOutbox().find((o) => o.client_id === ref);
		saving = false;
		if (left?.error) {
			rejected = true;
			rejPartial = !!left.sessionId;
			rejStatus = Number(left.errorStatus) || 0;
			noUndo = rejPartial;
			editing = false;
			msg = rejectText(rejStatus, true);
			return;
		}
		refreshPush();
		editing = false;
		rejPartial = false;
		sent = !left;
		toast.show(left ? 'Die Einheit wartet aufs Hochladen.' : 'Einheit hochgeladen.', null, { kind: 'info' });
	}
	/** „Erneut hochladen“ aus der Leseansicht (Lukas 24. 12. 2026): der Eintrag bleibt, wie er ist, nur der Fehler fällt. */
	async function retryUpload() {
		if (saving || !rejected) return;
		const entry = readOutbox().find((o) => o.client_id === ref);
		// inzwischen von selbst hochgeladen (z. B. als das Netz zurückkam)
		if (!entry) { rejected = false; sent = true; toast.show('Einheit hochgeladen.', null, { kind: 'info' }); return; }
		msg = '';
		saving = true;
		try {
			// teilweise hochgeladen: der Eintrag bleibt unberührt (`changePending` ließe ihn nicht ändern), der Upload setzt fort
			if (!entry.sessionId) changePending(ref, (x) => ({ ...x, error: '', errorStatus: 0 }));
			rejected = false;
			await afterRetry();
		} catch (e) {
			saving = false;
			fail(e);
		}
	}

	async function save() {
		if (mode === 'new') return saveNew();
		if (saving) return;
		tried = true;
		msg = '';
		if (!valid) return showFirstError();
		saving = true;
		try {
			const f = $state.snapshot(form);
			if (mode === 'server') {
				const exIdByKey = Object.fromEntries(catalog.exercises.map((e) => [e.key, e.id]));
				// Ein Batch ist ganz oder gar nicht ausgeführt: Kam nach 2xx nur die Antwort nicht an, ist alles gespeichert.
				// Ein zweites Speichern legte neue Sätze doppelt an bzw. scheiterte an schon gelöschten. Fehlte die Antwort
				// beim letzten Versuch ganz (Status 0), rechnet dieser gegen den frischen Stand am Server (A3).
				const base = unsure ? (await loadServerForm(ref, catalog)).form : original;
				const ops = buildChanges(ref, base, f, exIdByKey);
				await saveServer(ops).catch((e) => {
					if (reachedServer(e)) return;
					if (e?.status === 0 && !e?.isAbort) unsure = true;
					throw e;
				});
				// Neu angelegte Sätze und Teile haben im Formular keine Server-ID: das nächste Speichern rechnet gegen den
				// Stand am Server und ersetzt sie in einem Schritt, statt sie doppelt anzulegen (EINHEIT-01)
				unsure = ops.some((o) => o.op === 'create');
				updateUploaded(ref, (u) => applyToPending(u, f));
			} else if (!readOutbox().some((o) => o.client_id === ref)) {
				// Während der Bearbeitung hochgeladen (A13): als Server-Einheit speichern, gegen ihren frischen Stand. Die
				// Sätze des Formulars haben keine Server-IDs; der Batch ersetzt sie in einem Schritt, nichts doppelt.
				// als eigene zweite Einheit abgespalten: unter dieser Kennung steht am Server die des anderen Geräts
				const id = splitOff(ref) ? null : await uploadedId(ref);
				if (!id) throw new Error('missing');
				const exIdByKey = Object.fromEntries(catalog.exercises.map((e) => [e.key, e.id]));
				const { form: base } = await loadServerForm(id, catalog);
				await saveServer(buildChanges(id, base, f, exIdByKey)).catch((e) => { if (!reachedServer(e)) throw e; });
				updateUploaded(id, (u) => applyToPending(u, f));
			} else {
				const before = readOutbox().find((o) => o.client_id === ref)?.session.started;
				// reiner Neuversuch: der Eintrag bleibt, wie er ist (nichts geht über das Formular verloren), nur der Fehler fällt
				const retry = rejected && !dirty;
				changePending(ref, (entry) => ({ ...(retry ? entry : applyToPending(entry, f)), error: '', errorStatus: 0 }));
				rejected = false;
				if (retry) {
					await afterRetry();
					return;
				}
				const after = readOutbox().find((o) => o.client_id === ref)?.session.started;
				if (before && after !== before) {
					cancelPush(uploadRef(before));
					scheduleUploadCheck(after);
				}
				flush();
			}
			refreshPush();
			// L-V03: nach dem Speichern in der Leseansicht bleiben
			writer?.cancel();
			clearDraft(ref);
			original = structuredClone(f);
			editing = false;
			tried = false;
			left = {};
			toast.show('Änderungen gespeichert.', null, { kind: 'info' });
			await tick();
			scrollTo({ top: 0 });
		} catch (e) {
			fail(e);
		}
		saving = false;
	}

	/** Löschen mit Rückgängig (L-W05, G03 A): nach der Rückfrage weg, 5 s zurückholbar, am Server danach. */
	async function remove() {
		saving = true;
		msg = '';
		let undo = null;
		try {
			if (mode === 'server') {
				undo = scheduleDelete('session', ref);
			} else {
				const removeServer = async (id) => {
					await pb.collection('sessions').delete(id).catch((e) => { if (!reachedServer(e) && e?.status !== 404) throw e; });
					updateUploaded(id, null);
				};
				const pending = readOutbox().find((o) => o.client_id === ref);
				if (pending) {
					// Schon teilweise am Server: die Einheit dort mit löschen (A4, ohne Rückgängig); während eines Uploads 'busy'
					if (pending.session?.started) cancelPush(uploadRef(pending.session.started));
					undo = await deleteWaitingSession(ref, removeServer);
				} else {
					// Während der Bearbeitung hochgeladen (A13)
					const serverId = splitOff(ref) ? null : await uploadedId(ref);
					if (!serverId) throw new Error('missing');
					undo = scheduleDelete('session', serverId);
				}
			}
			confirm = false;
			leaving = true;
			writer?.cancel();
			clearDraft(ref);
			refreshPush();
			passToast('Einheit gelöscht.', undo ? () => { undo(); refreshPush(); } : null);
			goto(backTo.href);
		} catch (e) {
			confirm = false;
			fail(e);
		}
		saving = false;
	}

	/**
	 * Puls neu lesen (nach Abholen, Ersetzen oder Entfernen). Die übrigen Eingaben bleiben, nur der Ø je Cardio-Teil
	 * folgt dem Import (refreshCardioHr), sonst überschriebe das nächste Speichern den importierten Wert.
	 */
	async function reloadHr() {
		if (mode === 'pending') {
			const entry = readOutbox().find((o) => o.client_id === ref);
			if (entry) hrSession = entry.session;
			else {
				// Inzwischen hochgeladen (z. B. während des Kurzbefehls): Puls der Server-Einheit zeigen.
				try { hrSession = await pb.collection('sessions').getFirstListItem(pb.filter('client_id = {:c}', { c: ref })); } catch { /* bleibt */ }
			}
		} else if (mode === 'server') {
			try { hrSession = await pb.collection('sessions').getOne(ref); } catch { return; }
		}
		hrInfo = hrOf(hrSession);
		await refreshCardioHr();
	}
	/** Ø je Cardio-Teil aus der Quelle in Formular und Ausgangsstand übernehmen, solange das Feld nicht selbst geändert ist. */
	async function refreshCardioHr() {
		if (!form || !original) return;
		let fresh;
		if (mode === 'server') {
			try {
				const list = await pb.collection('cardio_logs').getFullList({ filter: pb.filter('session = {:id}', { id: ref }) });
				fresh = new Map(list.filter((c) => c.session === ref).map((c) => [c.id, c.avg_hr ? String(c.avg_hr) : '']));
			} catch { return; }
		} else if (mode === 'pending') {
			const entry = readOutbox().find((o) => o.client_id === ref);
			if (!entry) return;
			fresh = new Map(entry.cardio.map((c, i) => [i, c.avg_hr ? String(c.avg_hr) : '']));
		} else return;
		const keyOf = (c) => (mode === 'server' ? c.id : c.src);
		for (const o of original.cardio) {
			const k = keyOf(o);
			if (k == null || !fresh.has(k)) continue;
			const v = fresh.get(k);
			const f = form.cardio.find((c) => keyOf(c) === k);
			if (f && f.avg_hr === o.avg_hr) f.avg_hr = v;
			o.avg_hr = v;
		}
	}
	// Server-Einheit: Treffer über die id; wartende: über die client_id (ref), auch wenn sie inzwischen am Server ist.
	const isMine = (r) => (mode === 'server' ? r.target?.session?.id === ref : r.target?.ref === ref);
	async function hrResult(list) {
		hrMsg = '';
		if (!list) { hrMsg = 'Abholen hat nicht geklappt – in ein paar Minuten noch einmal versuchen.'; return; }
		await reloadHr();
		const ask = list.find((r) => r.state === 'ask' && isMine(r));
		hrAsk = ask ? { ...ask, avg: buildHr(ask.imp, sessionWindow(ask.target.session))?.avg } : null;
		const done = list.find((r) => r.state === 'applied' && isMine(r));
		if (done) hrMsg = `Übernommen: ${importInfo(done.info)}.`;
		else if (!ask && !hrInfo) hrMsg = list.some((r) => r.state === 'busy' && isMine(r)) ? 'Wird gerade hochgeladen – gleich noch einmal öffnen.' : nearbyText(list, hrSession) || NO_HR_TEXT;
	}
	async function replaceHr() {
		hrBusy = true;
		try {
			await applyTo(hrAsk.target, hrAsk.imp);
			hrAsk = null;
			// Löscht den Import, sobald alle passenden Einheiten bedient sind.
			await syncHrImports().catch(() => {});
			await reloadHr();
			hrMsg = 'Ersetzt.';
		} catch (e) { fail(e); }
		hrBusy = false;
	}
	async function dropHr() {
		hrBusy = true;
		try { await discardImport(hrAsk.imp.id); hrAsk = null; hrMsg = 'Verworfen – die Gurt-Werte bleiben.'; } catch (e) { fail(e); }
		hrBusy = false;
	}
	/** Importierten Puls entfernen (falsche Zuordnung): Einheit und importierte Ø je Cardio-Teil, Batch bzw. Outbox. */
	async function clearHr() {
		hrBusy = true;
		try {
			if (mode === 'server' || hrSession?.id) await clearServer(hrSession);
			else clearPending(ref);
			hrClear = false;
			await reloadHr();
			hrMsg = 'Puls entfernt.';
		} catch (e) {
			hrClear = false;
			fail(e);
		}
		hrBusy = false;
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		showHandoff(toast);
		load().then(() => { if (mode === 'server' || mode === 'pending') syncHrImports().then(hrResultQuiet).catch(() => {}); });
		// Auch ein Abgleich von anderswo (Layout bei „online“) kann diese Einheit bedienen.
		return onHrImports((list) => { if (list.some((r) => r.state === 'applied' && isMine(r))) reloadHr(); });
	});
	// Beim Öffnen nur still abgleichen: Übernommenes zeigen, Rückfrage anbieten, keine „noch nichts“-Meldung.
	async function hrResultQuiet(list) {
		await reloadHr();
		const ask = list.find((r) => r.state === 'ask' && isMine(r));
		if (ask) hrAsk = { ...ask, avg: buildHr(ask.imp, sessionWindow(ask.target.session))?.avg };
	}
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Message from '$lib/Message.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import TakeCard from '$lib/TakeCard.svelte';
	import Segment from '$lib/Segment.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import ShoulderField from '$lib/ShoulderField.svelte';
	import EffortField from '$lib/EffortField.svelte';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Activity from '@lucide/svelte/icons/activity';
	import Flame from '@lucide/svelte/icons/flame';
	import Footprints from '@lucide/svelte/icons/footprints';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	const COUNTS_AS = [{ key: 'kraft', label: 'Kraft' }, { key: 'ausdauer', label: 'Ausdauer' }];
</script>

{#snippet routineSub()}
	<!-- „Ändern“ (Name „Routine ändern“, enthält den sichtbaren Text, WCAG 2.5.3) im Untertitel statt als eingerückter Link (Einfach 3.3) -->
	<p class="tl-page-sub sub routinesub">{routineLabel(form.tplName)}{' · '}<button class="tl-textbtn subbtn" aria-label="Ändern: Routine" onclick={() => otherRoutine()}>Ändern</button></p>
{/snippet}

<main onfocusout={leave}>
	<PageHeader title={mode === 'new' ? 'Einheit nachtragen' : viewing || !form ? 'Einheit' : 'Einheit bearbeiten'} back={backTo.href} backText={backTo.text} backLabel="zurück" sub={form && mode !== 'new' ? `${form.tplName}${original && !viewing ? ` · ${whenText(original.started)}` : ''}${mode === 'pending' && !sent ? (rejected && viewing && !softStatus(rejStatus) ? ' · nicht hochgeladen' : ' · noch nicht hochgeladen') : ''}${offlineAt ? ` · ${offlineText(offlineAt)}` : ''}` : undefined} extra={mode === 'new' && form ? routineSub : undefined} />

	{#if draft && !loadError}
		<!-- Entwurf gefunden (L-V05): weiter oder verwerfen (5 s Rückgängig) -->
		<div class="card draftbox" role="status" data-draft="">
			<p>{draftText(draft.at)}</p>
			<div class="row-btns">
				<button class="secondary" onclick={resumeDraft}>{WORD_KEEP_EDITING}</button>
				<button class="tl-textbtn" onclick={dropDraft}>Änderungen verwerfen</button>
			</div>
		</div>
	{/if}

	{#if loadError}
		<div class="card errbox" role="alert">
			<p>{loadError}</p>
			{#if loadRetry}<button class="secondary" onclick={() => { loadError = ''; load(); }}>Erneut versuchen</button>{:else}<a class="btn" href="/verlauf?tab=einheiten">Zu deinen Einheiten</a>{/if}
		</div>
	{:else if mode === 'new' && !form}
		<section class="card fields">
			<h2 class="what tl-card-title">Was hast du gemacht?</h2>
			<!-- Auswahlkarte im Look von ChoiceCard (E9, koerper-p4.md 3.1.1); ein Link, weil sie in ein eigenes Formular führt -->
			<a class="tl-choice outside" href="/koerper/aktivitaet?neu&von=einheiten"><Footprints aria-hidden="true" /><span class="tl-choice-body"><b>Sonstige Aktivität</b><small>z.&nbsp;B. Radfahren, Wandern, Schwimmen</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
			{#if routineList.length}
			<label>Routine
				<select bind:value={pick.routineId} onchange={() => { pick.kind = picked?.kind === 'ausdauer' ? 'ausdauer' : pick.kind; pickDefaults(); }}>
					<option value="">Ohne Routine</option>
					{#each routineList as r (r.id)}<option value={r.id}>{routineLabel(r.name)}</option>{/each}
				</select>
			</label>
			{/if}
			{#if picked}
				<p class="mute counts">Art: {picked.kind === 'ausdauer' ? 'Ausdauer' : 'Kraft'}</p>
			{:else}
				<div class="field">
					<span>Art</span>
					<Segment options={COUNTS_AS} value={pick.kind} label="Art" onchange={(k) => (pick.kind = k)} />
				</div>
			{/if}
			<div class="field">
				<span id="day-q">Tag</span>
				<div class="daychips" role="radiogroup" aria-labelledby="day-q" use:radioGroup>
					{#each days as c (c.key)}
						<button type="button" role="radio" aria-checked={pickDay === c.key} onclick={() => chooseDay(c.date)}>{c.label}</button>
					{/each}
				</div>
			</div>
			<label>Datum und Startzeit
				<input type="datetime-local" max={nowInput()} bind:value={pick.started} oninput={() => (touched.started = true)} aria-invalid={pickTried && !!pickErrors.started} />
				{#if pickTried && pickErrors.started}<small class="err">{pickErrors.started}</small>{/if}
			</label>
			<label>Dauer (Minuten)
				<input inputmode="numeric" bind:value={pick.duration} oninput={() => (touched.duration = true)} aria-invalid={pickTried && !!pickErrors.duration_min} />
				{#if pickTried && pickErrors.duration_min}<small class="err">{pickErrors.duration_min}</small>{/if}
			</label>
			<button class="primary next" onclick={next}>Weiter</button>
		</section>
	{:else if !form}
		<Skeleton kind="form" rows={3} label="Einheit wird geladen …" testid="form-skeleton" class="fskel" />
	{:else}
		{#if viewing}
		{#if rejected}<Message kind="error" box class="rejbox" role="status" text={rejectText(rejStatus)} />{/if}
		<section class="card fields readview" data-testid="session-view">
			<dl class="rvlist">
				<div><dt>Datum und Startzeit</dt><dd>{whenText(form.started)}</dd></div>
				<div><dt>Dauer</dt><dd>{form.duration_min === '' || form.duration_min == null ? 'keine Angabe' : `${form.duration_min}\u00a0min`}</dd></div>
				{#if showShoulder}<div class="rvshoulder"><dt>Schulter<InfoButton title="Schulter" controls="rv-why" bind:open={shoulderWhy} /></dt><dd>{form.shoulder === '' || form.shoulder == null ? 'nicht angegeben' : `${form.shoulder} von 10`}</dd></div>{/if}
				<div><dt>Anstrengung</dt><dd>{form.rpe ? `${form.rpe}/10 · ${rpeLabel(form.rpe)}` : 'keine Angabe'}</dd></div>
				{#if String(form.note || '').trim()}<div class="rvnote"><dt>Notiz</dt><dd>{form.note}</dd></div>{/if}
			</dl>
			{#if shoulderWhy}<p class="tl-bubble rvwhy" id="rv-why"><b class="tl-bubble-title">Schulter</b>Der Wert (0 = keine, 10 = stark) zeigt Veränderungen über Wochen – im Verlauf unter „Schulter“ und als Hinweis, wenn er steigt. Keine Diagnose.</p>{/if}
					{#if takeEdits.length && !offlineAt}
				<TakeCard testid="anders-als-routine" title="Anders als die Routine" edits={takeEdits} ontake={() => (take = { asCopy: false })} oncopy={() => (take = { asCopy: true })} offline={netOnly('Routinen ändern')} />
			{/if}
		</section>
		{#if form.exercises.length || form.kind === 'kraft'}
			<SectionTitle icon={Dumbbell} title="Sätze" class="sec" />
			<section class="card ex rvsets">
				{#each form.exercises as ex (ex.key)}
					{@const r = setRows(ex)}
					<!-- L-V04: ganze Zeile öffnet das Bearbeiten an dieser Übung -->
					<button type="button" class="rvex rvbtn" data-view="ex:{ex.key}" aria-label="{ex.name}: bearbeiten" disabled={!!offlineAt} onclick={() => startEdit(`ex:${ex.key}`)}>
						<span class="rvbody">
							<span class="rvhead"><b>{ex.name}</b><small>{r.head}</small></span>
							{#if r.rows}
								<span class="rvrows">{#each r.rows as row, k (k)}<span class="rvrow {row.kind}">{row.text}</span>{/each}</span>
							{:else}
								<span class="rvline">{r.line}</span>
							{/if}
						</span>
						{#if !offlineAt}<ChevronRight class="rvchev" aria-hidden="true" />{/if}
					</button>
				{:else}
					<p class="mute none">Keine Übung erfasst.</p>
				{/each}
				{#if volumeOf(form) > 0}<p class="vol">Volumen: {unit(volumeOf(form).toLocaleString('de-AT'), 'kg')}</p>{/if}
			</section>
		{/if}
		{#if form.cardio.length}
			<SectionTitle icon={HeartPulse} title="Ausdauer" class="sec" />
			<section class="card ex rvsets">
				{#each form.cardio as c, i (i)}
					{@const cr = cardioRead(c)}
					{@const cv = cardioView[i]}
					<button type="button" class="rvex rvbtn" data-view="cardio:{i}" aria-label="{cr.title}: bearbeiten" disabled={!!offlineAt} onclick={() => startEdit(`cardio:${i}`)}>
						<span class="rvbody">
							<span class="rvhead"><b>{cr.title}</b></span>
							<span class="rvline" class:mute={!cr.values}>{cr.values || 'Keine Werte eingetragen'}{#if cv?.brisk}<span class="brisk-mark">zügig ×2</span>{/if}</span>
						</span>
						{#if !offlineAt}<ChevronRight class="rvchev" aria-hidden="true" />{/if}
					</button>
				{/each}
				{#if briskMin}<p class="vol">Zählt für dein Soll als {cardioMin + briskMin}&nbsp;min: {briskMin}&nbsp;min zügig doppelt.</p>{/if}
			</section>
		{/if}
		{:else}
		<section class="card fields">
			<label>Datum und Startzeit
				<input type="datetime-local" max={mode === 'new' ? nowInput() : undefined} bind:value={form.started} aria-invalid={!!show('started')} />
				{#if show('started')}<small class="err">{errors.started}</small>{/if}
			</label>
			<label>Dauer (Minuten)
				<input inputmode="numeric" bind:value={form.duration_min} aria-invalid={!!show('duration_min')} />
				{#if show('duration_min')}<small class="err">{errors.duration_min}</small>{/if}
			</label>
			{#if showShoulder}<ShoulderField bind:value={form.shoulder} />{/if}
			<!-- wie im Abschluss: Regler mit Zahl und Ankerwort (19. 12. 2026; vorher Raster, Korrektur B2, B27) -->
			<EffortField bind:value={form.rpe} class="field" />
			<label>Notiz <textarea rows="2" maxlength="1000" bind:value={form.note}></textarea></label>
		</section>

		{#if form.exercises.length || form.kind === 'kraft' || mode === 'new'}
			<SectionTitle icon={Dumbbell} title="Sätze" class="sec" />
			{#each form.exercises as ex, i (ex.key)}
				{@const labels = rowLabels(ex.sets)}
				{@const opened = isOpen(ex, i)}
				<section class="card ex" data-ex={ex.key} data-edit="ex:{ex.key}" class:dropping={mode === 'new' && exEmpty(ex)}>
					{#if mode === 'new'}
						<!-- Kurzzeile (Einfach 3.3): Knopf mit aria-expanded blendet die Satzzeilen ein (N12) -->
						<div class="exhead">
							<button class="extoggle" aria-expanded={opened} aria-controls="ex-{i}" onclick={() => (exOpen[ex.key] = !opened)}>
								<span class="extx"><b>{ex.name}</b>{#if exEmpty(ex)}<small class="dropmark">wird weggelassen</small>{:else if !opened}<small class="exline">{setsLine(ex)}</small>{/if}</span>
								<ChevronDown class="exchev" aria-hidden="true" />
							</button>
							<button class="tl-textbtn notdone" onclick={() => dropExercise(i, `${ex.name}: nicht gemacht`)}>Nicht gemacht</button>
						</div>
					{:else}
						<!-- L-E24/L-E05: Bezug der Übung (M-08) unter dem Namen, „Tauschen“ bucht die Sätze auf eine andere Übung um -->
						{@const ref = loadLabel(catEx(ex.key) || { key: ex.key }, ex.tracking)}
						<div class="exhead edithead">
							<div class="extx"><h3>{ex.name}</h3>{#if ref}<small class="loadref">{ref}</small>{/if}</div>
							<button type="button" class="tl-textbtn swapbtn" aria-label="Tauschen: {ex.name}" onclick={() => openSwap(ex, i)}>Tauschen</button>
						</div>
					{/if}
					{#if opened && mode !== 'new'}
					<!-- L-E24: Sätze als Kacheln wie in der Einheit; Tipp öffnet „Satz ändern“ -->
					<div class="exsets tiles" id="ex-{i}">
						{#each ex.sets as s, j (j)}
							{@const lb = labels[j]}
							{@const effort = effortText(s)}
							{@const bad = ['kg', 'reps', 'sec'].some((f) => show(`${f}.${i}.${j}`))}
							<button type="button" class="tile" class:typed={!!s.type} class:warm={s.type === 'warmup'} data-invalid={bad ? '' : undefined} aria-label="{lb.short} · {setTileText(s, ex.tracking)}{effort ? ` · ${effort}` : ''}: ändern, {ex.name}" onclick={() => openSet(ex, i, j, lb.short)}>
								<b>{lb.short}</b>
								<span class="tv">{setTileText(s, ex.tracking)}</span>
								{#if effort}<small>{effort.replace(' in ', ' in\u00a0')}</small>{/if}
							</button>
						{/each}
					</div>
					{#if exErrKeys(i).some(show)}<p class="err exerr" id="exerr-{i}">{exErrText(i)}</p>{/if}
					{#if ex.sets[0]?.type === 'drop'}<p class="mute hint">Ein Drop-Satz gehört hinter einen Arbeitssatz.</p>{/if}
					<button class="add" onclick={() => addSetAndOpen(ex, i)}><Plus aria-hidden="true" />Satz</button>
					{:else if opened}
					<div class="exsets" id="ex-{i}">
					{#if mode === 'new' && ex.planned}
						<!-- L-V06: Plan als Zeile statt grauer Vorwerte; „Wie geplant“ füllt die Werte von zuletzt (5 s Rückgängig) -->
						<p class="planned"><span>{plannedLine(ex)}</span>{#if ex.planned.set}<button type="button" class="tl-textbtn" aria-label="Wie geplant: {ex.name}" onclick={() => usePlanned(i)}>Wie geplant</button>{/if}</p>
					{/if}
					{#each ex.sets as s, j (j)}
						{@const lb = labels[j]}
						{@const effort = effortText(s)}
						<div class="set" class:timed={ex.tracking === 'time'}>
							<button class="no" class:typed={!!s.type} aria-label="{lb.short}{effort ? ` · ${effort}` : ''}: Art und Reserve ändern, {lb.long === lb.short ? '' : `${lb.long}, `}{ex.name}" onclick={() => openSet(ex, i, j, lb.short)}><span>{lb.short}<ChevronRight class="nochev" aria-hidden="true" /></span>{#if effort}<small>{effort.replace(' in ', ' in\u00a0')}</small>{/if}</button>
							{#if ex.tracking === 'time'}
								<input inputmode="numeric" bind:value={s.seconds} aria-label="Sekunden {ex.name} {lb.long}" data-field={`sec.${i}.${j}`} aria-invalid={!!show(`sec.${i}.${j}`)} />
								<span class="unit">s +</span>
								<input inputmode="decimal" bind:value={s.kg} aria-label="Zusatzgewicht {ex.name} {lb.long}" data-field={`kg.${i}.${j}`} aria-invalid={!!show(`kg.${i}.${j}`)} />
								<span class="unit">kg</span>
							{:else if ex.tracking === 'bodyweight'}
								<input class="wide" inputmode="numeric" bind:value={s.reps} aria-label="Wiederholungen {ex.name} {lb.long}" data-field={`reps.${i}.${j}`} aria-invalid={!!show(`reps.${i}.${j}`)} />
								<span class="unit">Wdh</span>
							{:else}
								<input inputmode="decimal" bind:value={s.kg} aria-label="{ex.tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'} {ex.name} {lb.long}" data-field={`kg.${i}.${j}`} aria-invalid={!!show(`kg.${i}.${j}`)} />
								<span class="unit">kg ×</span>
								<input inputmode="numeric" bind:value={s.reps} aria-label="Wiederholungen {ex.name} {lb.long}" data-field={`reps.${i}.${j}`} aria-invalid={!!show(`reps.${i}.${j}`)} />
							{/if}
							<button class="rm" aria-label="{lb.long} {ex.name} löschen" onclick={() => removeSet(i, j)}><X /></button>
						</div>
					{/each}
					{#if exErrKeys(i).some(show)}<p class="err exerr" id="exerr-{i}">{exErrText(i)}</p>{/if}
					{#if ex.sets[0]?.type === 'drop'}<p class="mute hint">Ein Drop-Satz gehört hinter einen Arbeitssatz.</p>{/if}
					<button class="add" onclick={() => addSet(ex)}><Plus aria-hidden="true" />Satz</button>
					</div>
					{/if}
				</section>
			{:else}
				<p class="mute none">Keine Übung erfasst.</p>
			{/each}
			<button class="add addex" onclick={openPicker}><Plus aria-hidden="true" />Übung hinzufügen</button>
			<!-- Volumen als Kontrollzeile am Ende der Sätze, ohne Werte nicht (Einfach 3.3) -->
			{#if volumeOf(form) > 0}<p class="vol">Volumen: {volumeOf(form).toLocaleString('de-AT')}&nbsp;kg</p>{/if}
		{/if}

		<SectionTitle icon={HeartPulse} title="Ausdauer" class="sec" />
		<section class="card ex">
			{#each form.cardio as c, i (i)}
				{@const type = cardioType(c)}
				{@const fields = editFields(c.device, c)}
				<div class="cardio" data-edit="cardio:{i}" class:dropping={mode === 'new' && cardioEmpty(c)}>
					<Segment class="seg4" size="sm" cols={3} options={CARDIO_TYPES} value={type} label="Art Eintrag {i + 1}" onchange={(k) => setCardioType(c, k)} />
					<!-- Natives Auswahlfeld (kompakt, 8 Werte plus Altwerte); das Piktogramm der gewählten Aktivität steht davor -->
					<span class="dsel" data-device={c.device}>
						{#if c.device}<ActivityIcon key={c.device} />{/if}
						<select bind:value={c.device} aria-label="Aktivität Eintrag {i + 1}" class:withicon={!!c.device}>
							{#each deviceOptions(c.device) as [v, l] (v)}<option value={v}>{l}</option>{/each}
						</select>
					</span>
					<!-- × am Zeilenende, weg vom Segment (L-E24); Löschen mit Rückgängig -->
					<button class="rm" aria-label="Ausdauer-Eintrag {i + 1} löschen" onclick={() => removeCardio(i)}><X /></button>
					<!-- „geplant 28 min“ steht hier statt im Platzhalter: der schnitt bei 360 px auf „geplant 2“ ab (Prüfung 23. 12. 2026, V-003) -->
					{#if c.plannedMin || (c.from && c.device)}<small class="from mute">{#if c.plannedMin}geplant {c.plannedMin}&nbsp;min{/if}{#if c.plannedMin && c.from && c.device}{' · '}{/if}{#if c.from && c.device}wie am {new Date(c.from).getDate()}.{new Date(c.from).getMonth() + 1}.{/if}</small>{/if}
					<label class="min"><input inputmode="decimal" bind:value={c.minutes} placeholder={c.plannedMin ? String(c.plannedMin) : undefined} aria-label="Minuten Eintrag {i + 1}" data-field={`minutes.${i}`} aria-invalid={!!show(`minutes.${i}`)} />min</label>
					<!-- Ø Puls in der Hauptzeile wie auf der Timer-Karte (L-E03), daneben die Minuten -->
					<label class="min hr"><input inputmode="numeric" bind:value={c.avg_hr} placeholder="Ø Puls" aria-label="Ø Puls Eintrag {i + 1}" />/min</label>
					<!-- „Gerätewerte“ (L-V14, seit der Puls in der Hauptzeile steht): meist leer, deshalb zu; offen, sobald ein Wert gesetzt ist -->
					{#if fields.length}
					<Disclosure class="cdet" summary="Gerätewerte" bind:open={() => (cdetOpen.has(c) ? cdetOpen.get(c) : hasDetail(c)), (v) => cdetOpen.set(c, v)}>
						<div class="details">
							{#each fields as f (f)}
								<label>{detailLabel(f, c.device)}<input inputmode="decimal" bind:value={c[f]} aria-label="{detailLabel(f, c.device)} Eintrag {i + 1}" placeholder="–" /></label>
							{/each}
						</div>
					</Disclosure>
					{/if}
				</div>
			{:else}
				<p class="mute none">Kein Ausdauer-Eintrag.</p>
			{/each}
			<button class="add" onclick={addCardio}><Plus aria-hidden="true" />Ausdauer-Eintrag</button>
		</section>
		{/if}

		{#if hrInfo || (healthBtn && !viewing) || hrAsk || hrMsg}
			<SectionTitle icon={Activity} title="Puls" class="sec" />
			<section class="card hrinfo">
				{#if hrInfo}
					<p class="big"><b>Ø {hrInfo.avg} · max {hrInfo.max} /min</b>{#if zones}<small>Ausdauer-Puls ({zones.z2[0]}–{zones.z2[1]}): {hrInfo.zones.z2}&nbsp;min · darüber {hrInfo.zones.above}&nbsp;min · darunter {hrInfo.zones.below}&nbsp;min</small>{/if}</p>
					{#if hrInfo.source === 'health'}
						<p class="mute src">Aus Apple Health übernommen{hrInfo.meta?.source ? ` (Quelle: ${hrInfo.meta.source})` : ''}, nicht änderbar.</p>
						{#if hrInfo.meta}<p class="mute src">{importInfo(hrInfo.meta)}{hrInfo.meta.filled ? ' · Lücken bis 60\u00a0s mit dem letzten Wert gefüllt' : ''}</p>{/if}
						{#if !viewing}<button class="danger-out hrclear" disabled={hrBusy} onclick={() => (hrClear = true)}>Puls entfernen</button>{/if}
					{:else}
						<p class="mute src">Vom Pulsgurt aufgezeichnet, nicht änderbar.</p>
					{/if}
				{:else if healthBtn && !viewing}
					<HealthHrButton session={hrSession} onresult={hrResult} />
				{/if}
				{#if hrAsk}
					<div class="hrask" role="status">
						<p>Puls aus Apple Health liegt vor{hrAsk.avg ? ` (Ø ${hrAsk.avg})` : ''} · {importInfo(hrAsk.info)}. Den Puls vom Gurt damit ersetzen?</p>
						<div class="row-btns">
							<button class="primary" disabled={hrBusy} onclick={replaceHr}>Puls ersetzen</button>
							<button disabled={hrBusy} onclick={dropHr}>Gurt-Werte behalten</button>
						</div>
					</div>
				{/if}
				{#if hrMsg}<p class="src" role="status">{hrMsg}</p>{/if}
			</section>
		{/if}

		<SectionTitle icon={Flame} title="Energie" class="sec" />
		<section class="card energy">
			{#if !profileReady}
				<!-- L-V11 Zustand 1: Profil fehlt – nennt, was fehlt, mit „Ergänzen“ (mit Eingaben erst nachfragen) -->
				<p class="mute">Für kcal fehlen {missingProfile}.</p>
				<button type="button" class="tl-textbtn proflink" onclick={toProfile}>Ergänzen</button>
			{:else if !energy || !energy.parts.length}
				<!-- L-V11 Zustand 2: Dauer leer oder ungültig; mit ungültiger Eingabe die letzte gültige Zahl grau -->
				{#if lastEnergy}
					<p class="big stale"><b>{unit(fk(lastEnergy.active), 'kcal aktiv', { approx: true })}</b><small>rechnet nach gültiger Eingabe</small></p>
				{:else}
					<p class="mute">kcal erscheinen, sobald die Dauer stimmt.</p>
				{/if}
			{:else if energy}
				<p class="big"><b>{unit(fk(energy.active), 'kcal aktiv', { approx: true })}</b><small>Bereich {fk(energy.low)}–{unit(fk(energy.high), 'kcal')}</small></p>
				<!-- Teile, MET und Quellen auf Ebene 2 (V13; Ebene-1-Regel 4) -->
				<Disclosure class="ecalc" summary="Wie wird gerechnet?">
					<ul class="eparts">
						{#each energy.parts as p, i (i)}
							<li><span>{p.label}{#if p.assumed}{' (angenommen)'}{/if}{' · '}<span class="nobr">{fk(p.minutes)}&nbsp;min</span>{' · '}<span class="nobr">{String(p.met).replace('.', ',')} MET</span>{#if p.low !== p.high}{' '}<span class="nobr">({String(p.low).replace('.', ',')}–{String(p.high).replace('.', ',')})</span>{/if}</span><b>{fk(p.active)}&nbsp;kcal</b></li>
						{/each}
					</ul>
					<p class="mute src">Aktiv = MET-Wert × Gewicht × Dauer minus Grundumsatz in dieser Zeit; mit Grundumsatz ≈ {fk(energy.gross)}&nbsp;kcal. MET-Werte: 2024 Adult Compendium (Codes {[...new Set(energy.parts.flatMap((p) => p.codes))].join(', ')}). Grundumsatz: Schofield (FAO/WHO/UNU 2004).</p>
				</Disclosure>
			{/if}
		</section>

		{#if mode === 'new'}
			{#if healthOn}
				<section class="card healthrow">
					<SettingRow title="In Apple Health eintragen" help="Aus, wenn eine Uhr die Einheit schon aufgezeichnet hat." bind:checked={toHealth} />
				</section>
			{/if}
		{:else}
			{#if shareOk}
				<button type="button" class="tl-textbtn sharebtn" disabled={dirty} onclick={openShare} data-share-open><Share2 aria-hidden="true" />Als Bild teilen</button>
				{#if dirty}<p class="mute sharehint">Erst speichern, dann teilen.</p>{/if}
			{/if}
			<button class="danger-out" onclick={() => (confirm = true)}>Einheit löschen</button>
		{/if}

		<div class="savebar">
			{#if msg}<p class="msg" role="alert">{msg}</p>{/if}
			{#if viewing}
				{#if offlineAt || !net.online}<p class="mute netonly">{netOnly(rejected ? 'Hochladen' : 'Bearbeiten')}</p>{/if}
				{#if rejected}
					<!-- abgewiesen: schon beim Ansehen erkennbar und von hier neu hochzuladen (Lukas 24. 12. 2026) -->
					<div class="editbtns">
						{#if rejPartial}<button type="button" class="danger-out" disabled={saving} onclick={() => (confirm = true)}>Einheit löschen</button>{:else}<button type="button" class="secondary" disabled={saving} onclick={() => startEdit()}>Bearbeiten</button>{/if}
						<button class="primary" disabled={saving || !net.online} aria-busy={saving} onclick={retryUpload}>{saving ? 'Lädt hoch …' : 'Erneut hochladen'}</button>
					</div>
				{:else}
					<button class="primary" disabled={!!offlineAt} onclick={() => startEdit()}><Pencil class="size-5" aria-hidden="true" />Bearbeiten</button>
				{/if}
			{:else if mode === 'new'}
				{#if dropped.length}
					<!-- L-V06 (G20 A): leere Übungen fallen weg, angekündigt, mit „Ansehen“ -->
					<p class="mute dropnote tl-dots" data-dropped=""><span class="tl-dots-in"><span class="tl-dot">{droppedText(dropped.length)}</span><span class="tl-dot"><span class="tl-dot-sep">{' · '}</span><button type="button" class="tl-textbtn inl" onclick={showDropped}>Ansehen</button></span></span></p>
				{/if}
				<button class="primary" disabled={saving} onclick={save}>Einheit speichern</button>
			{:else}
				<div class="editbtns">
					<button type="button" class="secondary" onclick={() => cancelEdit()}>{WORD_CANCEL}</button>
					<button class="primary" disabled={saving || (!dirty && !rejected)} onclick={save}>{saving ? 'Speichert …' : dirty ? 'Änderungen speichern' : rejected ? 'Erneut hochladen' : 'Keine Änderungen'}</button>
				</div>
			{/if}
		</div>
	{/if}
</main>

<ConfirmSheet open={guard.open} title={discardText()} text={mode === 'new' ? 'Die nachgetragene Einheit ist noch nicht gespeichert.' : 'Deine Änderungen an der Einheit sind noch nicht gespeichert.'} confirmLabel={mode === 'new' ? 'Eingaben verwerfen' : 'Änderungen verwerfen'} cancelLabel={WORD_KEEP_EDITING} onconfirm={guard.confirm} onclose={guard.close} />
<ConfirmSheet open={askCancel} title="Änderungen verwerfen?" text="Deine Änderungen an der Einheit sind noch nicht gespeichert." confirmLabel="Änderungen verwerfen" cancelLabel={WORD_KEEP_EDITING} onconfirm={() => cancelEdit(true)} onclose={() => (askCancel = false)} />
<ConfirmSheet open={askProfile} title="Erst speichern?" text={mode === 'new' ? 'Die nachgetragene Einheit ist noch nicht gespeichert.' : 'Deine Änderungen an der Einheit sind noch nicht gespeichert.'} confirmLabel="Speichern und weiter" danger={false} onconfirm={saveThenProfile} onclose={() => (askProfile = false)} />
<ConfirmSheet open={askOther} title="Eingaben verwerfen?" text="Mit einer anderen Routine beginnt das Formular neu." confirmLabel="Eingaben verwerfen" cancelLabel={WORD_KEEP_EDITING} onconfirm={() => otherRoutine(true)} onclose={() => (askOther = false)} />

<UndoToast toast={toast.current} bottom={96} onundo={() => toast.undo()} />

{#if catalog && form}
	<ExercisePicker
		open={picking}
		mode="add"
		exercises={catalog.exercises}
		uid={pb.authStore.record?.id || ''}
		{recent}
		kind="kraft"
		exclude={form.exercises.map((x) => x.key)}
		oncreated={async () => { catalog = await loadCatalog(); }}
		onpick={(keys) => addExercises(keys)}
		onclose={() => (picking = false)}
	/>
	<!-- Übung tauschen (L-E24): die Sätze bleiben und gehören danach zur gewählten Übung -->
	<ExercisePicker
		open={!!swapFor}
		mode="replace"
		title={swapFor ? `Statt ${swapFor.name}` : ''}
		exercises={catalog.exercises}
		uid={pb.authStore.record?.id || ''}
		{recent}
		kind="kraft"
		exclude={swapFor ? [swapFor.key] : []}
		oncreated={async () => { catalog = await loadCatalog(); }}
		onpick={(keys) => doSwap(keys)}
		onclose={() => (swapFor = null)}
	/>
{/if}

<SetDetailSheet open={!!setFor} view={setView} set={setView && form?.exercises[setView.i]?.sets[setView.j]} onsave={saveSet} ondelete={deleteFromSheet} onclose={() => (setFor = null)} />

<ConfirmSheet open={hrClear} onclose={() => (hrClear = false)} title="Puls entfernen?" text="Der geholte Puls verschwindet aus dieser Einheit. Selbst eingetragene Werte bleiben, und du kannst den Puls neu holen." confirmLabel="Puls entfernen" busy={hrBusy} onconfirm={clearHr} class="delsheet" />

{#if takeRoutine}<RoutineTakeSheet open={!!take} asCopy={!!take?.asCopy} routine={takeRoutine} edits={takeEdits} templates={catalog.templates} exercises={catalog.exercises} ondone={({ kind, name, undo }) => { take = null; toast.show(kind === 'copy' ? `Neue Routine „${name}“ angelegt` : `In „${name}“ übernommen`, undo ? () => undo().catch(() => {}) : null); }} onclose={() => (take = null)} />{/if}
{#if shareOk}<ShareSheet open={!!shareData} data={shareData} onclose={() => (shareData = null)} />{/if}
<ConfirmSheet open={confirm} onclose={() => (confirm = false)} title="Einheit löschen?" text="Die Einheit wird mit allen Sätzen und Ausdauer-Teilen gelöscht. {noUndo ? 'Das lässt sich nicht rückgängig machen.' : UNDO_NOTE}" confirmLabel="Einheit löschen" busy={saving} onconfirm={remove} class="delsheet" />

<style>
	.errbox { margin-top: 20px; display: grid; gap: 10px; justify-items: start; }
	.errbox p { margin: 0; }
	.fields { display: grid; gap: 14px; margin-top: 18px; }
	label, .field { display: grid; gap: 6px; font-size: var(--fs-base); }
	label input, label textarea { width: 100%; }
	.err { color: var(--destructive-ink); font-size: var(--fs-sm); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	:global(.tl-section-head.sec) { margin: var(--section-gap) 0 var(--section-head-gap); }
	.vol { margin: 10px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.exhead { display: flex; align-items: center; gap: 4px; }
	.extoggle { flex: 1; min-width: 0; min-height: 48px; justify-content: space-between; gap: 8px; padding: 2px 0; border: 0; background: transparent; text-align: left; }
	.extx { display: grid; min-width: 0; gap: 1px; }
	.extx b { font-size: var(--fs-xl); font-weight: 600; overflow-wrap: anywhere; }
	.exline { font-size: var(--fs-md); color: var(--muted-foreground); font-weight: 400; overflow-wrap: anywhere; }
	.extoggle :global(.exchev) { flex: none; width: 20px; height: 20px; color: var(--muted-foreground); transition: transform 200ms var(--ease-out); }
	.extoggle[aria-expanded='true'] :global(.exchev) { transform: rotate(180deg); }
	.notdone { flex: none; font-size: var(--fs-md); padding: 0 6px; }
	.exsets { display: grid; gap: 8px; }
	.routinesub { display: flex; flex-wrap: wrap; align-items: center; column-gap: 0; }
	.subbtn { min-height: 44px; padding: 0 4px; font-size: inherit; }
	.nolink { margin: 0; font-size: var(--fs-md); }
	.no span { display: inline-flex; align-items: center; gap: 2px; }
	.no :global(.nochev) { width: 14px; height: 14px; flex: none; }
	.cardio :global(.cdet) { grid-column: 1 / -1; }
	.ex { margin-top: 10px; display: grid; gap: 8px; }
	.ex h3 { margin: 0 0 2px; font-size: var(--fs-xl); }
	.set { display: grid; grid-template-columns: 70px minmax(0, 1fr) auto minmax(0, 1fr) 44px; gap: 6px; align-items: center; }
	.set input { width: 100%; text-align: center; font-weight: 600; }
	.no { display: grid; align-content: center; justify-items: start; gap: 0; min-height: 44px; padding: 0 4px; border: 0; border-radius: var(--radius-control); background: var(--muted); color: var(--muted-foreground); text-align: left; line-height: 1.15; min-width: 0; }
	.no span { font-size: var(--fs-md); font-weight: 600; white-space: nowrap; }
	.no.typed span { color: var(--foreground); }
	/* „4+ in Reserve“ bricht nur vor „in Reserve“ um (geschütztes Leerzeichen im Markup); drei Zeilen passen in 44 px */
	.no small { font-size: var(--fs-xs); max-width: 100%; }
	.hint { margin: 0; font-size: var(--fs-sm); }
	.what { margin: 0; }
	.daychips { display: flex; flex-wrap: wrap; gap: 8px; }
	.daychips button { min-height: 44px; padding: 0 14px; border-radius: 22px; font-size: var(--fs-base); }
	.daychips button[aria-checked='true'] { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); box-shadow: inset 0 0 0 1px var(--primary); }
	.counts { margin: -6px 0 0; font-size: var(--fs-md); }
	.outside { text-decoration: none; color: inherit; min-height: 56px; }
	.outside :global(svg) { width: 22px; height: 22px; flex: none; color: var(--icon); }
	.outside :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); }
	.next { min-height: var(--btn-height); font-size: var(--fs-xl); }
	label select { width: 100%; }
	.healthrow { margin-top: 24px; padding: 4px 14px; }
	.unit { font-size: var(--fs-md); color: var(--muted-foreground); }
	.rm { width: 44px; padding: 0; background: transparent; color: var(--muted-foreground); }
	.rm :global(svg) { width: 20px; height: 20px; }
	.add { background: transparent; border-style: dashed; gap: 6px; }
	.add :global(svg) { width: 18px; height: 18px; }
	.addex { margin-top: 12px; width: 100%; }
	.set input.wide { grid-column: 2 / 4; }
	.set.timed { grid-template-columns: 70px minmax(0, 1fr) auto minmax(0, 1fr) auto 44px; }
	.cardio { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; gap: 8px; align-items: center; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
	.cardio :global(.seg4) { grid-column: 1 / -1; }
	/* zwei Zeilen à zwei Feldern: „Aufwärmen“ passt in vier Spalten bei 360–390 px nicht ohne Trennung (Konzept 7) */
	/* Aktivität in einer eigenen Zeile: Mit Piktogramm passen lange Namen („Laufen (draußen)“) bei 360 px sonst nicht */
	.dsel { position: relative; display: block; min-width: 0; grid-column: 1 / 3; }
	.dsel select { width: 100%; }
	.dsel select.withicon { padding-left: 38px; }
	.dsel :global(.act-ico) { position: absolute; left: 10px; top: 50%; translate: 0 -50%; width: 20px; height: 20px; pointer-events: none; color: var(--foreground); }
	.min { display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); grid-column: 1; min-width: 0; }
	.min.hr { grid-column: 2 / -1; }
	.min input { flex: 1; min-width: 0; text-align: center; font-weight: 600; }
	/* Satzkacheln wie in der Einheit (L-E24) */
	.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; }
	.tile { display: grid; justify-items: center; align-content: center; gap: 1px; min-height: 56px; padding: 6px 4px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); color: var(--foreground); line-height: 1.2; text-align: center; min-width: 0; }
	.tile b { font-size: var(--fs-md); font-weight: 600; }
	.tile .tv { font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
	.tile small { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.tile.warm b, .tile.warm .tv { color: var(--muted-foreground); }
	.tile[data-invalid] { border: 2px solid var(--destructive); }
	.edithead { justify-content: space-between; }
	.edithead h3 { margin: 0; }
	.loadref { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.swapbtn { flex: none; }
	.details { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
	.details label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.details input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	.none { margin: 4px 0; }
	.energy, .hrinfo { margin-top: 10px; display: grid; gap: 8px; }
	.energy .big, .hrinfo .big { margin: 0; display: grid; }
	.energy .big b, .hrinfo .big b { font-size: var(--fs-3xl); }
	.energy .big small, .hrinfo .big small, .src { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.eparts { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: var(--fs-md); }
	.eparts li { display: flex; justify-content: space-between; gap: 10px; }
	/* Zahl und Einheit bzw. MET-Bereich nie getrennt umbrechen */
	.eparts li b, .eparts .nobr { white-space: nowrap; }
	.eparts li b { flex-shrink: 0; }
	.src { margin: 0; }
	.sharebtn { display: inline-flex; align-items: center; gap: 8px; margin-top: 24px; }
	.sharebtn :global(svg) { width: 18px; height: 18px; }
	.sharehint { margin: 0; font-size: var(--fs-md); }
	.danger-out { width: 100%; margin-top: 28px; color: var(--destructive-ink); background: transparent; }
	.hrclear { margin-top: 4px; }
	.hrask { display: grid; gap: 8px; border-top: 1px solid var(--border); padding-top: 10px; }
	.hrask p { margin: 0; font-size: var(--fs-base); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.rvlist { margin: 0; display: grid; gap: 10px; }
	.rvlist > div { display: flex; justify-content: space-between; gap: 12px; font-size: var(--fs-base); }
	.rvlist dt { color: var(--muted-foreground); }
	.rvlist dd { margin: 0; text-align: end; font-weight: 600; }
	.rvlist .rvnote { display: grid; gap: 2px; }
	.rvlist .rvnote dd { text-align: start; font-weight: 400; white-space: pre-wrap; }
	.rvsets { display: grid; gap: 4px; }
	.rvbtn { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 48px; padding: 6px 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: transparent; color: inherit; text-align: left; scroll-margin-top: 80px; }
	.rvbtn:last-of-type { border-bottom: 0; }
	.rvbtn:disabled { opacity: 1; }
	.rvbody { display: grid; gap: 2px; min-width: 0; }
	.rvhead { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; }
	.rvhead b { font-size: var(--fs-base); overflow-wrap: anywhere; }
	.rvhead small, .rvline { font-size: var(--fs-md); color: var(--muted-foreground); }
	.rvline:not(.mute) { color: var(--foreground); }
	.rvrows { display: grid; gap: 1px; font-size: var(--fs-md); }
	.rvrow.warmup { color: var(--muted-foreground); }
	.rvrow.drop { padding-left: 14px; }
	.rvbtn :global(.rvchev) { flex: none; width: 20px; height: 20px; color: var(--muted-foreground); }
	.rvwhy { margin: 0; }
	.rvshoulder dt { display: inline-flex; align-items: center; gap: 2px; }
	[data-edit] { scroll-margin-top: 80px; }
	.draftbox { margin-top: 14px; display: grid; gap: 10px; }
	:global(.rejbox) { margin-top: 14px; }
	.draftbox p { margin: 0; font-weight: 600; }
	.planned { margin: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.dropmark { font-size: var(--fs-md); color: var(--muted-foreground); font-style: italic; }
	.dropping { opacity: 0.75; }
	.from { grid-column: 1 / -1; font-size: var(--fs-sm); margin-top: -4px; }
	.stale b { color: var(--muted-foreground); }
	.netonly, .dropnote { margin: 0; font-size: var(--fs-md); }
	.dropnote :global(.tl-dot) { vertical-align: middle; }
	.inl { min-height: 44px; padding: 0 4px; font-size: inherit; }
	.editbtns { display: grid; grid-template-columns: 1fr 2fr; gap: 8px; }
	.brisk-mark { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 999px; font-size: var(--fs-xs); font-weight: 700; vertical-align: middle; background: var(--primary-soft); color: var(--primary-ink); }
	.savebar {
		position: sticky; bottom: 0; margin: 20px calc(-1 * max(4vw, 16px)) 0; padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--background) 90%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); border-top: 1px solid var(--border);
		display: grid; gap: 8px;
	}
	.savebar button { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.savebar button:disabled { background: var(--muted); color: var(--muted-foreground); opacity: 1; }
	.msg { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	:global(.delsheet) p { margin: 0 0 6px; }
	:global(.delsheet) button { min-height: var(--btn-height); font-size: var(--fs-xl); }
</style>
