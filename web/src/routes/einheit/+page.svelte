<script>
	import { isBriskCardio, briskHintField, briskHint, BRISK_MEASURE } from '$lib/brisk';
	import { routineLabel } from '$lib/routineName.js';
	import { cutMin, keepRange } from '$lib/format.js';
	import { radioGroup } from '$lib/radioGroup.js';
	import { onMount, tick, untrack } from 'svelte';
	import { toaster, UNDO_SET_MS } from '$lib/toast.svelte.js';
	import { net } from '$lib/net.svelte.js';
	import { isNative } from '$lib/platform';
	import { sinceText, LIVE_END, WORD_NOT_DONE } from '$lib/words.js';
	import { liveState, lastInput } from '$lib/liveGate.js';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import { goto } from '$app/navigation';
	import { cachedCatalog, cachedLastValues, defaultReps, minReps, rememberLastValues, loadHint, breakHold, warmupSets, dropLoad, routines, sessionPlan } from '$lib/data';
	import { restBlocks, restScale, restOps } from '$lib/restCut.js';
	import { changeText, planSeconds } from '$lib/budget.js';
	import { shownDuration, learnedMinutes } from '$lib/duration.js';
	import BudgetSheet from '$lib/BudgetSheet.svelte';
	import { nextPlanned, nextLine, weekDays, countsFor } from '$lib/today';
	import { parsePbDate } from '$lib/legacy.js';
	import { enqueue, flush, readOutbox, newClientId, readUploaded, recentUploads, FULL_TEXT, onStorageFull, fullTextFor, FULL_HINT_MS } from '$lib/outbox';
	import { routineFingerprint, planTrace } from '$lib/plantrace';
	import { isWork, isWarmup, isDrop, countsToVolume, effortText, setVsLast, effortSuggestion } from '$lib/sets';
	import { live, persist, discardSession, elapsedSec, timerLeft, ensurePlan } from '$lib/live.svelte.js';
	import { pb } from '$lib/pb';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import ActivityThumb from '$lib/ActivityThumb.svelte';
	import { activityThumb, exerciseThumb } from '$lib/media';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import { trackingOf, formatSet, targetText, recentKeys, swapReps, defaultTarget } from '$lib/exercises';
	import { baseOf, targetAt, shiftOf, varies, variesKg, variesReps, planRun, hintForBase } from '$lib/setTargets';
	import { schedulePush, cancelPush, scheduleUploadCheck, uploadRef, refreshPush, pushSupport, deviceEnabled, permission, enablePush } from '$lib/push';
	import { restTitle, timerMessage, countdownMessage, countdownPushes } from '$lib/notifyText.js';
	import Message from '$lib/Message.svelte';
	import { activitiesFor, activityFields, editFields, splitFields, lastWhen, cardioDetails, detailLabel, lastSuggestion, applySuggestion, ROWING_HINT, activityLabel, isOutdoor } from '$lib/cardio';
	import { cardioParts, partsOf, findCardioRecords, lastCardioValues } from '$lib/cardioStats';
	import { cardioFeedback, todayNudge } from '$lib/cardioFeedback';
	import { LIMIT, validKg, validReps, validSeconds } from '$lib/edit';
	import * as hrm from '$lib/hr';
	import { readProfile, profileValues } from '$lib/profile';
	import { writeSession } from '$lib/health';
	import { buildSteps, firstOpenStep, stepTitle, transitionSeconds, nextOpenStep, crumbName, dosedHint, nextAfterRest, restDue } from '$lib/steps';
	import { sessionProgress, progressText, itemWeight } from '$lib/progress';
	import { haptic } from '$lib/haptic';
	import { findRecords, liveRecord, recordSetIndex, prevBestDate } from '$lib/records';
	import { saveSummary, recordValue } from '$lib/summary';
	import { beep, warnDue, endFresh, unlockAudio, say, soundEnabled, restSpeech, timerSpeech as timerSpeechText } from '$lib/sound';
	import { keepAwake } from '$lib/wakeLock';
	import { plates, plateSetup, loadFor, perSideText, snapDown } from '$lib/plates';
	import { loadSteps, loadStep, nextLoad, DEFAULT_STEP } from '$lib/loadsteps';
	import RirPicker from '$lib/RirPicker.svelte';
	import ShoulderField from '$lib/ShoulderField.svelte';
	import EffortField from '$lib/EffortField.svelte';
	import PhotoBackdrop from '$lib/PhotoBackdrop.svelte';
	import { photoTurn, nextPhotoTurn, plannedDevice, photoDevice, cardioLast } from '$lib/photoTurn';
	import WarmupRow from '$lib/WarmupRow.svelte';
	import DropSheet from '$lib/DropSheet.svelte';
	import PlateSheet from '$lib/PlateSheet.svelte';
	import HoldTimer from '$lib/HoldTimer.svelte';
	import GearSheet from '$lib/GearSheet.svelte';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import TrendingDown from '@lucide/svelte/icons/trending-down';
	import Trophy from '@lucide/svelte/icons/trophy';
	import SessionSummary from '$lib/SessionSummary.svelte';
	import LiveBridge from '$lib/LiveBridge.svelte';
	import StudioAsk from '$lib/StudioAsk.svelte';
	import { APP_NAME } from '$lib/brand.js';
	import TipLine from '$lib/TipLine.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import OverviewSheet from './OverviewSheet.svelte';
	import { withFreeItems, freeRoutineBlocks, FREE_BLOCK } from '$lib/freeSession.js';
	import FreeRoutineSheet from '$lib/FreeRoutineSheet.svelte';
	import ControlSheet from './ControlSheet.svelte';
	import MoreSheet from './MoreSheet.svelte';
	import PlusSheet from './PlusSheet.svelte';
	import RemoveSheet from './RemoveSheet.svelte';
	import RoutineTakeSheet from '$lib/RoutineTakeSheet.svelte';
	import { isOwnRoutine } from '$lib/planentry.js';
	import { saveRoutineChanges } from '$lib/planActions.js';
	import { readConsent, bAllowed } from '$lib/consent.js';
	import { failReason, actionError } from '$lib/safeSend.js';
	import { pickTips, readTipContext, tipsState, stillShown, shoulderRise } from '$lib/tips';
	import { RIR_ASK, cardLine, nextSet, lastLabel, lastHint, plusOptions, plusWhy, blockHintParts } from '$lib/cardline';
	import { asksShoulder, coach, exerciseFlag, legacyAccount } from '$lib/coach';
	import { swapSuggestions, swapTargetOk } from '$lib/swap.js';
	import NetOnly from '$lib/NetOnly.svelte';
	import TakeCard from '$lib/TakeCard.svelte';
	import { homeAvailable } from '$lib/gear.js';
	import { withAdded, withPairs, addEntry, splitEntry, addedId, restOf, pairCandidate, traceEdits, openEdits, planWithAdded, stripAdded, removeText, repeatSwap, REPEAT_SWAPS } from '$lib/liveEdit.js';
	import { loadUnit, defaultStepFor, loadRefOf, volumeFactor, dropLabel } from '$lib/loadRef.js';
	import { suspiciousSet } from '$lib/suspicious.js';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import BeltStatus from '$lib/BeltStatus.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import List from '@lucide/svelte/icons/list';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import CircleSlash from '@lucide/svelte/icons/circle-slash';
	import { splitTitle, fitLine } from '$lib/fitLine';
	import Dots from '$lib/Dots.svelte';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Target from '@lucide/svelte/icons/target';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import History from '@lucide/svelte/icons/rotate-ccw-clock';
	import Check from '@lucide/svelte/icons/check';
	import Heart from '@lucide/svelte/icons/heart';
	import HeartOff from '@lucide/svelte/icons/heart-off';
	import Disclosure from '$lib/Disclosure.svelte';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Plus from '@lucide/svelte/icons/plus';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import X from '@lucide/svelte/icons/x';
	import Minus from '@lucide/svelte/icons/minus';
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import Timer from '@lucide/svelte/icons/timer';
	import { exNotes, setNote, exerciseHistory, recentWorkSets } from '$lib/exNotes';
	import { cachedStatsData, loadStatsData, buildEntries, knownEntries, buildActivities, weekSummary, streakFor } from '$lib/stats';
	import { monthLine } from '$lib/monthStats';
	import { readActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { milestoneState, summaryCelebration, milestoneName } from '$lib/milestones';
	import { monthCelebration, planDaysOf } from '$lib/monthTask';
	import { readNotify } from '$lib/notify';
	import { weekMoment, feierLocked, liveFeier, avoidedKeys, showAchievements } from '$lib/achieve';
	import { progress as progressField, pausedOf, pausedDays, breakGoal } from '$lib/progressField';
	import { goalLog, goalOf } from '$lib/goal';
	import { celebrationAllowed, play, moments, glowOnce, fillFrom, drawIcon, pressWave, segmentGlow, REST_END_MS, TIMER_GLOW_MS } from '$lib/motion';
	import { recordShine, sparks } from '$lib/fx';
	import { countPlan, countStage, crossed, hintMarks, clock, kmFromSpeed, HINT_MIN_SEC, ASK_MORE_SEC } from '$lib/countdown';
	import { countdownHint, blockLine, recordLine, lastSetLine } from '$lib/voice';
	import { sessionEnergy } from '$lib/energy';
	import { holder, rubber, velocity, commits, settleMs, sample, reducedMotion, EASE_OUT } from '$lib/gesture';
	import { withExtras, cardioSections, nextExtraId, clampSeconds, MAX_SECONDS, timerRan, timerOver, overQuestion, migrateParts, skippable, partPrefill, prefillDevice, partWindows, phaseOf, roleOf, CARDIO_BLOCK } from '$lib/sections';
	import Chip from '$lib/Chip.svelte';

	const catalog = cachedCatalog();
	// Laufende Einheit eines älteren App-Stands: Plan einmal aus Vorlage und Phase von damals kopieren.
	if (live.s && !live.s.plan) ensurePlan(live.s, catalog);
	const last = cachedLastValues();
	let now = $state(Date.now());
	let compact = $state(false);
	let netOpen = $state(false); // Blase an „Kein Netz“ (L-E02)
	let menu = $state(null); // null | 'menu' | 'end' | 'discard'
	let saving = $state(false);
	// Ablegen gescheitert (Speicher voll, A5): Meldung an der Leiste
	let saveError = $state('');
	let exSheet = $state(null); // gemeinsame Übungsseite (18. 12. 2026): { ex, tab }
	let swapFor = $state(null);
	let swapList = $state(null); // { list, more } beim Öffnen von „Tauschen“ (V19 b)
	let recent = $state([]);
	let overview = $state(false);
	let editSet = $state(null);
	// Hinweis unten mit Frist nach Uhrzeit (Muster M-01, toaster() in toast.svelte.js)
	const toasts = toaster();
	const toast = $derived(toasts.current);
	// SYNC-06: voller Speicher; hier im eigenen Hinweis-Platz mit dem Rang „prüfen“: wartet hinter einem
	// Rückgängig-Hinweis und weicht einem neuen (Rückgängig wird nie verdeckt), kommt nach einer Minute wieder
	onMount(() => onStorageFull((key) => toasts.show(fullTextFor(key), null, { kind: 'check', ms: FULL_HINT_MS }), { page: true }));
	let openParts = $state({});
	let notes = $state(exNotes.get());
	// Sheets blenden animiert aus: Inhalt bis zum Ende mit dem letzten Wert zeigen.
	const keepEdit = holder(), keepSwap = holder(), keepMenu = holder(), keepDrop = holder(), keepPlate = holder(), keepMore = holder(), keepPlus = holder();
	let dropFor = $state(null); // Drop-Satz erfassen/ändern: { it, i (Arbeitssatz), j?, title, name, kg, reps, failure, label, step, edit }
	let plateFor = $state(null); // Scheiben-Sheet: { it, name, kg, setup }
	// Übungskarte (ruhige Einheit 18. 12. 2026): ⋯ „Mehr zu …“ (Anleitung, Verlauf und Notiz, Scheiben und Gewicht, Aufwärm-/Drop-Satz, Tauschen, Weglassen)
	let moreFor = $state(null); // Item
	let blockMore = $state(null); // Block-ID: ⋯ eines Blocks ohne eigene Übung im Titel (Weglassen)
	let plusFor = $state(null); // { it, opts, warm }
	let whyOpen = $state({}); // Blase „Warum“ am Steigerungshinweis je Item
	// wie InfoButton (L-T00): ein Tipp außerhalb der getönten Zeile und ihrer Blase schließt sie (nach der Aktion daneben)
	$effect(() => {
		const ids = Object.keys(whyOpen).filter((k) => whyOpen[k]);
		if (!ids.length) return;
		const outside = (e) => {
			if (e.detail === 0 || !(e.target instanceof Element)) return;
			for (const id of ids) if (!e.target.closest(`[data-why="${id}"]`)) whyOpen[id] = false;
		};
		document.addEventListener('click', outside);
		return () => document.removeEventListener('click', outside);
	});
	let flagOpen = $state({}); // Blase an „Meiden“/„Klären“ je Item
	let bhOpen = $state({}); // Blase mit dem Blockhinweis je Schritt
	// Timer-Karte (E8): Aktivität und Dauer erst nach „Ändern“ bzw. „Anpassen“
	let actsOpen = $state({});
	let moreOpen = $state({}); // L-E18: „Weitere Werte“ je Cardio-Teil aufgeklappt
	let durOpen = $state({});
	// Spiegel der Kontofelder (nicht reaktiv): Markierung Meiden/Klären am Namen, Sichtbarkeit der Tipp-Zeile
	let coachV = $state(coach.get());
	let tipsV = $state(tipsState.get());
	let progV = $state(progressField.get()); // Schalter „Erfolge zeigen“ (Spiegel, userField ist nicht reaktiv)
	let plateCfg = $state(plates.get());
	let stepCfg = $state(loadSteps.get());
	// RIR-Zeile unter dem Satzraster: nur für den zuletzt erfassten Arbeitssatz, nicht in tl-live.
	let rirAsk = $state(null); // { itemId, index }
	const dropView = $derived(keepDrop(dropFor));
	const plateView = $derived(keepPlate(plateFor));
	const editView = $derived(keepEdit(editSet));
	const swapView = $derived(keepSwap(swapFor));
	const menuView = $derived(keepMenu(menu));
	const moreView = $derived(keepMore(moreFor));
	const plusView = $derived(keepPlus(plusFor));
	// Zeilen der Übersicht (OverviewSheet): Name ohne doppelten Bereichsnamen, Fortschritt, Pause bzw. Wechsel zum nächsten Schritt
	// Übersicht wie Skizze komplett-10 (Lukas 18. 12. 2026): Haken bzw. leerer Kreis, kurzer Name, rechts der Stand („4 von 4“,
	// „10 min“, „offen“); Pausen- und Wechselzeilen entfallen (sie laufen weiter wie geplant)
	const ovRows = $derived(steps.map((st, i) => {
		const pr = prog.steps[i];
		const sets = st.items.filter((x) => x.type === 'sets' && !dropped(x));
		const off = st.items.length - st.items.filter((x) => !dropped(x)).length;
		const left = st.items.filter(omitted);
		const done = stepDone(st);
		let status;
		if (pr.skipped) status = 'weggelassen';
		else if (sets.length) {
			const n = sets.reduce((a, x) => a + setsOf(x).length, 0);
			status = n || done ? `${n} von ${sets.reduce((a, x) => a + x.sets, 0)}` : 'offen';
		} else if (st.kind === 'check') {
			const open = st.items.filter((x) => !dropped(x));
			const n = open.filter((x) => !!s.checks[x.id]).length;
			status = n || done ? `${n} von ${open.length}` : 'offen';
		} else status = `${stepMinutes(st)}\u00a0min`;
		// Minuten eines Kraft-Schritts standen früher unter dem Titel (Nichts streichen): jetzt hier als Unterzeile
		const sub = [sets.length && !pr.skipped ? `${stepMinutes(st)}\u00a0min` : '', !pr.skipped && off ? `${off} weggelassen` : '', !pr.skipped && left.length ? `${left.map((x) => splitTitle(x.name).main).join(', ')} ${WORD_NOT_DONE}` : ''].filter(Boolean).join(' · ');
		return {
			id: st.id,
			title: st.kind === 'check' || st.kind === 'timer' ? titleOf(st) : st.items.map((x) => splitTitle(x.name).main).join(' + '),
			sub,
			status,
			state: done ? 'done' : i === stepIdx ? 'cur' : 'open',
			current: i === stepIdx
		};
	}));
	let gearFor = $state(null); // Sheet „Gewicht: <Übung>“ (L-Z01)
	// „Letztes Mal …“ und ⋯ „Verlauf und Notiz“ öffnen die Übungsseite im Reiter Verlauf (Notiz darin, 18. 12. 2026)
	function openHistory(it) {
		moreFor = null; // keine gestapelten Sheets
		const ex = exByKey[it.key];
		exSheet = { ex: ex ? { ...ex, name: it.name } : { key: it.key, name: it.name, tracking: it.tracking, kind: 'kraft' }, tab: 'verlauf' };
	}
	/** L-E25: Notiz speichert beim Schließen, mit „Notiz gespeichert · Rückgängig“ (M-01, 5 s). */
	function keepNote(key, text) {
		if (exNotes.locked() || text === (notes[key] || '')) return;
		const before = notes[key] || '';
		notes = setNote(key, text);
		showToast('Notiz gespeichert', () => { notes = setNote(key, before); });
	}
	let summary = $state(null); // nach dem Speichern: Zusammenfassung statt Einheit
	// Foto auf Schritt 1 und in der Zusammenfassung: dasselbe wie die Heute-Karte (Zähler erst nach dem Speichern weiter)
	const photoTurnNow = photoTurn();
	let toastTop = $state(null); // Hinweis oben statt unten (px ab Bildschirmrand), siehe placeToast
	const TOAST_BOTTOM = 84; // Abstand des Hinweises über dem unteren Rand (über der Schrittnavigation)
	const TOAST_H = 60; // Höhe des Hinweises mit Knopf
	const exByKey = Object.fromEntries(catalog.exercises.map((e) => [e.key, e]));
	// Verlauf beim Laden (tl-stats + Outbox + eben hochgeladene, ohne diese Einheit): Rückstufung und Bestwert live.
	// Ohne geladenen Stand (frisches Gerät, Cache geleert) holt die Einheit ihn einmal nach (`fetchStatsIfMissing`).
	let statsData = $state.raw(cachedStatsData());
	const pastEntries = $derived(knownEntries(statsData, catalog));
	const history = $derived(pastEntries.flatMap((e) => e.sets));
	// Cardio-Werte: Vorschlag „Zuletzt …“ aus dem letzten Teil am selben Gerät (nichts wird still übernommen)
	const pastCardio = $derived(cardioParts(pastEntries));
	const lastCardio = $derived.by(() => (pastCardio, new Map()));
	function lastValuesOf(device) {
		if (!device) return null;
		if (!lastCardio.has(device)) lastCardio.set(device, lastCardioValues(pastCardio, device));
		return lastCardio.get(device);
	}
	function suggestionFor(p, fields) {
		if (!p?.device) return null;
		return lastSuggestion(p.device, p, lastValuesOf(p.device), fields);
	}
	// Anstoß „Ziel heute“ am Hauptteil: aus dem letzten Mal am selben Gerät (G); nicht ohne „Erfolge zeigen“, bei
	// gesperrtem Trainingsprofil oder offener ärztlicher Klärung
	const nudgeQuiet = () => feierLocked() || coachV?.medical_clearance === 'ja';
	const goalFor = (it, p) => (p?.device && roleOf(it) === 'main' && showAchievements(progV) && !nudgeQuiet() ? todayNudge(pastCardio, p.device, plan.kind) : '');
	function takeSuggestion(p, sug) {
		applySuggestion(p, sug);
		persist();
	}
	const recentCache = $derived.by(() => (pastEntries, new Map()));
	function recentOf(key) {
		if (!recentCache.has(key)) recentCache.set(key, recentWorkSets(pastEntries, key));
		return recentCache.get(key);
	}
	const zones = hrm.hrZones(profileValues(readProfile()), hrm.seenMax());
	let hr = $state({ bpm: null, at: 0, state: '' });
	let hrError = $state(null); // Aufzeichnung startete nicht: { text, relink } aus hrm.startErrorOf
	let hrTries = 0;
	let beltOpen = $state(false);
	let hrSum = $state(null);
	const ZONE_LABEL = { below: 'unter dem Ausdauer-Puls', z2: 'Ausdauer-Puls', above: 'über dem Ausdauer-Puls' };

	const s = $derived(live.s);
	// Kopie des Plans vom Start: Änderungen an der Routine während der Einheit wirken nicht.
	const plan = $derived(s?.plan || null);
	// „Rest kürzen“ (s.less: Item-ID → Sätze weniger als geplant, mindestens 1 bleibt); Erfasstes zählt weiter
	const applyLess = (it) => (Number(s?.less?.[it.id]) > 0 ? { ...it, sets: Math.max(1, it.sets - Number(s.less[it.id])) } : it);
	// Getauschte Übungen (s.swaps: Item-ID → Übungs-Key) ersetzen Key, Name, Hinweis und Erfassungsart; Sätze hängen an der Item-ID.
	function applySwap(it) {
		if (it.type !== 'sets') return it;
		const alternatives = exByKey[it.key]?.alternatives || [];
		const alt = s?.swaps?.[it.id] && exByKey[s.swaps[it.id]];
		if (!alt) return { ...it, alternatives };
		const tracking = trackingOf(alt);
		return { ...it, key: alt.key, name: alt.name, hint: alt.hint || '', tracking, reps: swapReps(it, tracking), alternatives, swappedFrom: { key: it.key, name: it.name, reps: it.reps, tracking: it.tracking } };
	}
	// Hinzugefügte Übungen (L-E09) und spontaner Wechsel (L-E13) liegen über der Plan-Kopie (liveEdit.js)
	const blocks = $derived(plan ? withPairs(withAdded(withExtras(plan.blocks, s.extra || []), s.added, exByKey), s.pairs).map((b) => ({ ...b, items: b.items.map(applySwap).map(applyLess) })) : []);
	const items = $derived(blocks.flatMap((b) => b.items));
	// Bilder der laufenden Einheit vorab in den Bilder-Cache (25. 12. 2026, wie `warmToday` auf Start): auch wer eine
	// andere Routine als die von heute startet, tauscht oder ein Gerät wählt, hat die Folgen danach ohne Empfang.
	// Nur mit Netz und aktivem Service Worker, nie im Datensparmodus, nie in der iPhone-App (Bilder im Bundle).
	const warmKey = $derived(s && !s.ended ? items.map((it) => it.key || '').join(',') + '|' + Object.values(s.fin?.parts || {}).map((p) => p?.device || '').join(',') : '');
	$effect(() => {
		if (!warmKey || !net.online || isNative()) return;
		const t = setTimeout(() => untrack(warmSession), 1500);
		return () => clearTimeout(t);
	});
	async function warmSession() {
		if (!navigator.serviceWorker?.controller) return;
		try {
			const m = await import('$lib/mediaWarm.js');
			if (!m.saveData()) await m.warmMedia(m.routineMediaUrls(blocks, cardioLast(), Object.values(s?.fin?.parts || {}).map((p) => p?.device)));
		} catch {
			// kein Netz oder neuer Stand: der nächste Wechsel versucht es wieder
		}
	}
	const steps = $derived(buildSteps(blocks));
	const stepIdx = $derived(s ? Math.min(Math.max(0, s.step ?? 0), Math.max(0, steps.length - 1)) : 0);
	const cur = $derived(steps[stepIdx]);
	const nextStep = $derived(steps[stepIdx + 1]);

	const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
	const kgIn = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
	const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

	// Eingabefelder einmalig beim Laden vorbelegen (nicht während des Renderns). Zeit: Sekunden vom letzten
	// Mal bzw. die Untergrenze, Zusatzgewicht nur, wenn letztes Mal eines dabei war.
	function ensureInput(key, reps, tracking) {
		const L = last[key];
		const W = (L || []).filter(isWork); // Drop- und Aufwärmsätze zählen nicht
		// Sollwerte je Satz (18. 12. 2026): der Regler zeigt Satz 1 vom letzten Mal, kg und Wdh aus demselben Satz
		// (sonst speichert ein Tipp ohne Anpassen Wdh, die so nie gemacht wurden, UX-Prüfung E15); ohne Verlauf das Plan-Ziel.
		const lastReps = W.length ? Number(W[0].reps) || 0 : 0;
		if (!s.inputs[key]) s.inputs[key] = { kg: W.length ? kgIn(W[0].kg) : '', reps: String(lastReps || defaultReps(reps) || '') };
		const inp = s.inputs[key]; // erst nach der Zuweisung lesen (Proxy)
		if (tracking === 'time' && inp.sec == null) {
			const prev = W.length ? W[W.length - 1] : null;
			inp.sec = String(Number(prev?.seconds) || minReps(reps) || defaultReps(reps) || 30);
			inp.addKg = Number(prev?.kg) > 0;
			if (!inp.addKg) inp.kg = '';
		}
	}
	function initInputs() {
		for (const it of items) if (it.type === 'sets') ensureInput(it.key, it.reps, it.tracking);
	}
	if (s && plan) initInputs();
	// Vergessene Einheit (L-G01, 3 h (G)): vor dem ersten persist() prüfen, das `touched` neu setzt
	const forgotAt = live.s && !live.s.ended && liveState(live.s) === 'forgotten' ? lastInput(live.s) : null;
	const dayText = (t) => { const d = new Date(t), n = new Date(); const y = new Date(n); y.setDate(n.getDate() - 1); return d.toDateString() === n.toDateString() ? 'heute' : d.toDateString() === y.toDateString() ? 'gestern' : `${d.getDate()}.${d.getMonth() + 1}.`; };
	const clockText = (t) => new Date(t).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
	// Beenden-Sheet (M-04): ohne zählenden Satz und unter 10 min Ausdauer gleich die Rückfrage zum Verwerfen (L-S02, (G))
	const EMPTY_MIN = 10;
	const cardioMin = $derived(prog?.mins?.done ?? 0);
	const emptySession = $derived(!!s && !items.some((it) => setsOf(it).some(isWork)) && cardioMin < EMPTY_MIN);
	// L-E02 (3): Pausenende auch bei gesperrtem Handy – nur wo das Gerät es direkt einschalten kann, einmal je Gerät
	const PUSH_OFFER = 'tl-push-offer';
	const pushOffered = () => { try { return !!localStorage.getItem(PUSH_OFFER); } catch { return true; } };
	// Als Zeile im ersten Pausen-Panel statt als Hinweis beim Öffnen (Prüfung 23. 12. 2026, E-008: lag dort über START)
	let pushOffer = $state(false);
	function offerPush() {
		if (s.ended || pushSupport() !== 'ok' || deviceEnabled() || permission() === 'denied' || pushOffered()) return;
		try { localStorage.setItem(PUSH_OFFER, '1'); } catch { /* ohne Speicher kommt das Angebot wieder */ }
		pushOffer = true;
	}
	function takePushOffer() {
		pushOffer = false;
		enablePush().then(() => refreshPush()).catch(() => {});
	}
	// Im Abschluss: wo es nicht direkt geht (Safari ohne Home-Bildschirm), führt ein Textknopf zur Anleitung (L-Z08)
	const pushSetup = $derived(!!s?.ended && pushSupport() === 'install');
	function askEnd() {
		menu = emptySession ? 'discard' : 'end';
	}
	const input = (it) => s.inputs[it.key] || { kg: '', reps: '', sec: '' };
	const setsOf = (it) => s.sets[it.id] || [];
	// Sollwerte je Satz (setTargets.js): Grundlage = Arbeitssätze vom letzten Mal
	const baseFor = (it) => baseOf(last[it.key], it.tracking);
	/** Vorschau der offenen Sätze: der nächste mit dem Regler, die weiteren wie letztes Mal, um dieselbe kg-Differenz verschoben. */
	function previewOf(it) {
		const base = baseFor(it);
		const from = setsOf(it).length;
		const n = setCount(it);
		if (!base.length || from >= n || !s.inputs[it.key]) return [];
		const first = setFrom(it, input(it));
		return first ? planRun(base, from, n - 1, first, it.tracking) : [];
	}
	/** „Satz 1 war 2,5 kg schwerer als letztes Mal: die restlichen Sätze auch.“ – nur, wenn die Sätze letztes Mal verschieden waren. */
	function shiftNote(it) {
		if (it.tracking !== 'weight_reps' && it.tracking !== 'assisted') return '';
		const base = baseFor(it);
		const done = setsOf(it);
		if (!done.length || done.length >= setCount(it) || !variesKg(base)) return '';
		const d = shiftOf(base, done, it.tracking);
		if (!d) return '';
		const n = done.length;
		if (it.tracking === 'assisted') return `Satz ${n} hatte ${fmtKg(Math.abs(d))}\u00a0kg ${d > 0 ? 'mehr' : 'weniger'} Gegengewicht als letztes Mal: die restlichen Sätze auch.`;
		return `Satz ${n} war ${fmtKg(Math.abs(d))}\u00a0kg ${d > 0 ? 'schwerer' : 'leichter'} als letztes Mal: die restlichen Sätze auch.`;
	}
	const secOf = (it) => s.dur?.[it.id] ?? it.seconds;
	const timer = (it) => s.timers[it.id] || { left: secOf(it), since: null };
	// Überzeit: Ein Timer zählt über die Sollzeit weiter, auch auf anderen Schritten (Lukas 19. 12. 2026), bis Pause,
	// Erledigt, „Einheit beenden“ oder 180 min; der Abschluss fragt dann „20 statt 15 min?“.
	const ranSec = (it, at = now) => timerRan(s.timers[it.id], secOf(it), at);
	const overSec = (it, at = now) => timerOver(s.timers[it.id], secOf(it), at);
	const overOf = (id) => { const it = itemOf(id); return it && s.timers[it.id] && !skipped(it.block) ? overQuestion(s.timers[it.id], secOf(it), now) : null; };
	/** Antwort auf „20 statt 15 min?“: gemessen ('' = Feld leer) oder geplant; ohne Antwort zählt die gemessene Zeit. */
	function answerOver(id, minutes) {
		s.fin.parts[id].minutes = minutes;
		if (!s.fin.overOk) s.fin.overOk = {};
		s.fin.overOk[id] = true;
		persist();
	}
	function haltTimer(it, at = Date.now()) {
		const t = s.timers[it.id];
		if (!t?.since) return;
		t.left = secOf(it) - timerRan(t, secOf(it), at);
		t.since = null;
		closeRun(t, at);
	}
	const skipped = (blockId) => !!s?.skip?.[blockId];
	// L-E11: einzelne Übung „Heute weglassen“ (s.skip je Item-ID, nur solange kein Arbeitssatz erfasst ist)
	const dropped = (it) => !!s?.skip?.[it.id];
	const isDone = (it) =>
		skipped(it.block) || dropped(it) ? true : it.type === 'sets' ? setsOf(it).length >= it.sets : it.type === 'check' ? !!s.checks[it.id] || omitted(it) : !!s.checks[it.id] || timerLeft(timer(it), now) <= 0;
	// L-E27: „Rest weglassen“ lässt Erledigtes stehen und nur die offenen Haken weg (`s.omit[itemId]`, nicht gemacht)
	const omitted = (it) => !!s?.omit?.[it.id] && !s.checks[it.id];
	const stepDone = (st) => !!st && st.items.every(isDone);
	// Offene Schritte beim Beenden beim Namen nennen statt Items zu zählen (Haken und Timer sind keine Übungen; UX-Prüfung E10)
	// Name beginnt mit dem sichtbaren „Satz n“ und nennt danach, was auf dem Knopf steht (WCAG 2.5.3)
	// Sollwert in der offenen Kachel: kurz und bei 4 Sätzen an 360 px umbrechbar („47,5“ / „× 10“)
	/** Planzeile der ruhigen Karte: „Satz 2 von 3 · 8–12 Wiederholungen“; fertig „3 von 3 Sätzen“. */
	function planLine(it) {
		const n = setCount(it);
		const d = Math.min(n, setsOf(it).filter(isWork).length);
		const side = hintParts.sides.has(it.name) ? ' je Seite' : '';
		if (d >= n) return `${n} von ${n} Sätzen`;
		const what = it.tracking === 'time' || !it.reps ? targetText(it.sets, it.reps, it.tracking).replace(/^\d+\s*×\s*/, '') : `${it.reps} Wiederholungen`;
		return keepRange(`Satz ${d + 1} von ${n} · ${what}${side}`);
	}
	const tileText = (x, tracking) => ((tracking === 'weight_reps' || tracking === 'assisted') && x.kg != null && x.reps ? `${fmtKg(x.kg)} ×\u00a0${x.reps}` : formatSet(x, tracking));
	const sollText = (t, tracking) => (tracking === 'bodyweight' ? formatSet(t, tracking) : `${fmtKg(t.kg)} ×\u00a0${t.reps}`);
	function setAria(it, i, x, best, soll = null) {
		const head = `Satz ${i + 1}${best ? ', neuer Bestwert' : ''}`;
		if (!x) return soll ? `${head}: geplant ${formatSet(soll, it.tracking)}` : head;
		const parts = [formatSet(x, it.tracking), effortText(x), x.drops?.length ? dropLine(x, it.tracking) : ''].filter(Boolean);
		return `${head}: ${parts.join(', ')}`;
	}
	// ✕-Sheet (Skizze komplett-11): nur eine offene, nicht weggelassene Schulter-Vorbereitung wird genannt (Nie verstecken)
	const prepOpen = () => steps.find((st) => st.kind === 'check' && /schulter/i.test(st.blockName || '') && !stepDone(st) && !skipped(st.blockId))?.blockName || '';
	// Schritt begonnen (9. 12. 2026): Timer gelaufen, Satz erfasst oder Haken gesetzt; steuert „Überspringen“ | „Vorschau“ | „Weiter“
	const stepStarted = (st) => !!st && st.items.some((it) => {
		if (st.kind === 'timer') { const t = timer(it); return !!t.since || timerLeft(t, now) < secOf(it); }
		return (s.sets[it.id]?.length ?? 0) > 0 || !!s.checks[it.id];
	});
	const nextMode = $derived(!cur ? 'skip' : stepDone(cur) ? 'next' : stepStarted(cur) ? 'preview' : 'skip');
	const NEXT_LABELS = { skip: 'Überspringen', preview: 'Vorschau', next: 'Weiter' };
	// „Vorschau“ merkt sich den laufenden Schritt; dort führt eine Zeile zurück, solange er nicht fertig ist
	let previewFrom = $state(null);
	const previewStep = $derived(previewFrom && cur && previewFrom !== cur.id ? steps.find((x) => x.id === previewFrom && !stepDone(x)) ?? null : null);
	// Fortschritt: Schritte nach geschätzter Arbeitszeit gewichtet, nur Arbeitssätze, Timer nach Laufzeit, Weggelassenes zählt nicht
	const prog = $derived(s ? sessionProgress(steps, s, now) : null);
	// Balken des laufenden Kraft-Schritts je Satz geteilt (18. 12. 2026): n geplante Sätze, d erfasste Arbeitssätze
	const curSplit = $derived.by(() => {
		if (!s || !cur || cur.kind !== 'sets') return { n: 0, d: 0 };
		const its = cur.items.filter((it) => it.type === 'sets' && !dropped(it));
		const n = its.reduce((a, it) => a + setCount(it), 0);
		const d = its.reduce((a, it) => a + Math.min(setCount(it), setsOf(it).filter(isWork).length), 0);
		return { n, d };
	});
	let restH = $state(0);
	const REST_BASE_H = 122; // Panel ohne „Geschafft“-/„Gleich“-Zeile: darüber hebt UndoToast `up` den Hinweis
	// Minuten des Schritts, nicht des ganzen Blocks (ein Kraft-Block hat mehrere Schritte; UX-Prüfung E9)
	const stepMinutes = (st) => Math.max(1, Math.round(st.items.reduce((a, it) => a + itemWeight(it, s), 0) / 60));
	// D5 c (Animationen M2): Abschluss eines Schritts – sein Segment leuchtet grün, dann das nächste offene in --primary
	// (Moment `schritt`, Rückmeldung, keine Feier; reduziert: nur die Farbe wechselt).
	const segOf = (id) => (id ? document.querySelector(`.prog .seg[data-seg="${CSS.escape(id)}"]`) : null);
	function stepMoment(i, el) {
		const j = nextOpenStep(steps, i, isDone);
		const done = steps[i]?.id;
		const next = j >= 0 ? steps[j].id : null;
		// Bereich fertig (Lukas 18. 12. 2026, Vorschlag 3): Funken am Haken (ohne Haken im Bild, etwa nach dem letzten Satz oder
		// dem Halte-Timer, am Segment), das Segment wechselt nur die Farbe; ohne Feier
		// (Erfolge aus, gedämpft) leuchtet das Segment wie bei jedem Schritt
		if (blockDone(steps[i]?.items[0]?.block) && voiceOn()) moments.add({ kind: 'bereich', play: () => { const a = el?.isConnected ? el : segOf(done); return a ? sparks(a) : 0; }, end: () => {} });
		else moments.add({ kind: 'schritt', play: () => segmentGlow(segOf(done), segOf(next)), end: () => {} });
	}
	// Bereich (Block) fertig: alle seine Schritte erledigt
	const blockDone = (blockId) => !!blockId && steps.filter((st) => st.items.some((x) => x.block === blockId)).every(stepDone);
	// Trainer spricht nur mit „Erfolge zeigen“ und ohne Dämpfung (Wording-Konzept, Wechselregel 1; Prinzip 12)
	const voiceOn = () => liveFeier({ show: showAchievements(progV), known: statsKnown, shoulderRise: riseBefore, locked: feierLocked() });
	/** Satz bei „Bereich fertig“ (voice.js); null, wenn der Trainer schweigt oder nicht alles gemacht ist (Regel 8). */
	function blockPraise(blockId) {
		const b = blocks.find((x) => x.id === blockId);
		if (!b || !voiceOn()) return null;
		const its = b.items.filter((x) => !dropped(x));
		const whole = its.length === b.items.length;
		// je Art die wievielte fertige: zwei Blöcke gleicher Art sagen nicht denselben Satz (keine Wiederholung)
		const nth = blocks.filter((x) => x.type === b.type && x.id !== blockId && blockDone(x.id)).length;
		if (b.type === 'cardio') {
			const role = b.cardio?.role === 'warm' ? 'warm' : b.cardio?.role === 'cool' ? 'cool' : 'cardio';
			const n = items.filter((x) => x.block === blockId && x.type === 'timer' && !dropped(x)).reduce((a, x) => a + timerMinutes(x), 0);
			return n > 0 ? blockLine(role, s.sid, { n }, nth) : null;
		}
		if (b.type === 'sets') {
			const withSets = its.filter((x) => setsOf(x).some(isWork));
			if (!withSets.length) return null;
			return blockLine('kraft', s.sid, { n: withSets.reduce((a, x) => a + setsOf(x).filter(isWork).length, 0), k: withSets.length, whole }, nth);
		}
		if (!its.length || !whole || !its.every((x) => s.checks[x.id])) return null;
		return blockLine(b.type === 'stretch' ? 'stretch' : 'prep', s.sid, { n: its.length }, nth);
	}
	const stepIndexOf = (it) => steps.findIndex((st) => st.items.some((x) => x.id === it.id));
	// Schritte, deren Abschluss schon einen Übergang ausgelöst hat (nur in der Seite): Haken weg und wieder dran
	// startet die Pause nicht noch einmal und ersetzt keine laufende Satzpause.
	const celebrated = new Set();
	/**
	 * Übergangs-Pause nach einem fertigen Schritt: „Pause · gleich: <nächster Schritt>“ (Dauer: transitionSeconds, G).
	 * Nur beim Wechsel von offen zu erledigt (`was` = vorher schon erledigt) und je Schritt einmal. Ersetzt eine
	 * laufende Pause nur, wenn der fertige Schritt der angezeigte ist (ein Timer, der auf einem anderen Schritt
	 * abläuft, lässt die Satzpause stehen). Mitteilung wie bei jeder Pause. Ohne offenen Schritt danach keine Pause.
	 * `quiet`: ein anderer Moment zeigt den Abschluss schon (Bestwert-Satz B2 d, Timer-Ring D12 b), das Segment wechselt
	 * dann nur die Farbe (ein Leuchten je Moment, G).
	 */
	function startTransition(i, was = false, quiet = false, el = null) {
		const st = steps[i];
		if (!st || s.ended || was || celebrated.has(st.id) || !stepDone(st)) return;
		celebrated.add(st.id);
		if (!quiet) stepMoment(i, el);
		// Endet der Schritt mit einem Ausdauer-Timer mit Hinweisen, spricht dort schon „Ziel geschafft“ (ein Satz je Bildschirm)
		const praise = blockDone(st.items[0]?.block) && !st.items.some(hintTimer) ? blockPraise(st.items[0]?.block) : null;
		if (i !== stepIdx && restLeft > 0) return;
		const j = nextOpenStep(steps, i, isDone);
		if (j < 0) return;
		const next = steps[j];
		const sec = transitionSeconds(st, next);
		const body = `Weiter mit ${titleOf(next)}.`;
		// „Nächster Satz“/„Zurück an die Übung“ passen nur vor Sätzen, vor Cardio und Haken der neutrale erste Titel (UX-Prüfung E26)
		const title = next.kind === 'sets' ? restTitle(restCount++) : restTitle(0);
		s.rest = { until: Date.now() + sec * 1000, total: sec, next: titleOf(next), step: next.id, done: titleOf(st), body, title, ...(praise ? { praise } : {}) };
		schedulePush('rest', restRef(), s.rest.until, { title: s.rest.title, body, url: '/einheit' });
	}
	// Laufende Nummern für wechselnde Mitteilungstitel (Pause, Timer); nach einem Neuladen beginnt die Reihe neu.
	let restCount = 0;
	// Trainersätze je Einheit durchzählen (ohne Wiederholung, voice.js): Bestwert-Hinweise und Pausen vor dem letzten Satz
	let timerCount = 0;
	let mainEl = $state(null);
	let stepEl = $state(null);
	let stepAnim = null;
	// Richtungshinweis beim Schrittwechsel: kurz aus der Richtung hereinschieben, aus der der Schritt kommt.
	function enterStep(dir, dist, ms) {
		if (!stepEl || reducedMotion()) return;
		stepAnim = stepEl.animate([{ transform: `translateX(${dir * dist}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: EASE_OUT });
	}
	function go(i, cue = true) {
		const n = Math.max(0, Math.min(steps.length - 1, i));
		if (n === stepIdx) return;
		const dir = Math.sign(n - stepIdx);
		s.step = n;
		rirAsk = null;
		closeToast(); // der Hinweis gehört zum alten Schritt und läge sonst über dem neuen (UX-Prüfung E35, G-W8)
		persist();
		scrollTo({ top: 0 });
		if (cue) enterStep(dir, 24, 180);
	}

	// Wischen zwischen Schritten: Die Karte folgt dem Finger, an den Enden mit Widerstand.
	// Die Richtung entscheidet sich nach 10 px, danach zählt nur noch die Waagrechte
	// (ein gebogener Daumenweg bricht den Wisch nicht ab). Wechsel ab 25 % Breite oder schnellem Wisch.
	let sw = null;
	function swStart(e) {
		if (s.ended || e.touches.length !== 1 || !stepEl || e.target.closest?.('input, textarea, select, .sets, .setrow')) { sw = null; return; }
		stepAnim?.finish();
		const t = e.touches[0];
		sw = { x: t.clientX, y: t.clientY, axis: null, off: 0, samples: [] };
	}
	function swMove(e) {
		if (!sw) return;
		const t = e.touches[0];
		if (!sw.axis) {
			const dx = t.clientX - sw.x, dy = t.clientY - sw.y;
			if (Math.hypot(dx, dy) < 10) return;
			if (Math.abs(dx) <= Math.abs(dy)) { sw = null; return; }
			sw.axis = 'x';
			sw.x = t.clientX;
		}
		if (e.cancelable) e.preventDefault();
		const d = t.clientX - sw.x;
		const edge = (d > 0 && stepIdx === 0) || (d < 0 && stepIdx === steps.length - 1);
		sw.off = edge ? rubber(d) : d;
		sw.edge = edge;
		sample(sw.samples, { x: t.clientX, t: e.timeStamp });
		stepEl.style.transform = `translateX(${sw.off}px)`;
	}
	function swEnd(e) {
		const g = sw;
		sw = null;
		if (!g?.axis || !stepEl) return;
		const dir = g.off < 0 ? 1 : -1;
		const w = stepEl.offsetWidth;
		const v = -dir * velocity(g.samples, 'x');
		stepEl.style.transform = '';
		if (e.type === 'touchend' && !g.edge && commits(Math.abs(g.off), w, v, { ratio: 0.25, minV: 0.4 })) {
			if (reducedMotion()) return go(stepIdx + dir, false);
			stepAnim = stepEl.animate([{ transform: `translateX(${g.off}px)` }, { transform: `translateX(${-dir * w}px)` }], { duration: settleMs(w - Math.abs(g.off), v, 100, 220), easing: EASE_OUT, fill: 'forwards' });
			const out = stepAnim;
			out.onfinish = () => {
				out.cancel();
				go(stepIdx + dir, false);
				enterStep(dir, w * 0.4, 240);
			};
			return;
		}
		stepAnim = stepEl.animate([{ transform: `translateX(${g.off}px)` }, { transform: 'none' }], { duration: 220, easing: EASE_OUT });
	}
	$effect(() => coach.on((v) => (coachV = v)));
	$effect(() => tipsState.on((v) => (tipsV = v)));
	$effect(() => progressField.on((v) => (progV = v)));
	$effect(() => {
		const el = mainEl;
		if (!el) return;
		el.addEventListener('touchstart', swStart, { passive: true });
		el.addEventListener('touchmove', swMove, { passive: false });
		el.addEventListener('touchend', swEnd);
		el.addEventListener('touchcancel', swEnd);
		return () => {
			el.removeEventListener('touchstart', swStart);
			el.removeEventListener('touchmove', swMove);
			el.removeEventListener('touchend', swEnd);
			el.removeEventListener('touchcancel', swEnd);
		};
	});
	// Supersatz als Reiter (18. 12. 2026): sichtbar ist eine Übung, nach jedem Satz die mit den wenigsten Sätzen
	// (Wechsel A, B, A …); ein Tipp auf den Reiter wählt bis zum nächsten Satz selbst
	let grpView = $state({});
	const solo = $derived(soloOf(cur));
	const soloDev = $derived(solo ? devOf(solo) : '');
	const head = $derived(!cur ? '' : solo?.type === 'timer' && soloDev ? activityLabel(soloDev) || titleOf(cur) : cur.group && solo ? cardTitle(solo) : titleOf(cur));
	const headSplit = $derived(splitTitle(head));
	const crumb = $derived(!cur ? '' : solo?.type === 'timer' ? (soloDev ? titleOf(cur) : '') : crumbName(cur, head));
	/** Die eine Übung bzw. der eine Ausdauer-Teil, den der Schritt zeigt (Supersatz: der gewählte Reiter); sonst null */
	function soloOf(st) {
		if (!st || skipped(st.blockId)) return null;
		const it = st.group ? st.items.find((x) => x.id === grpShown(st)) : st.items.length === 1 ? st.items[0] : null;
		return it && (it.type === 'sets' || it.type === 'timer') && !dropped(it) ? it : null;
	}
	function grpShown(st) {
		if (!st?.group) return null;
		const live = st.items.filter((x) => !dropped(x));
		const manual = grpView[st.id];
		if (manual && st.items.some((x) => x.id === manual)) return manual;
		// Reserve-Frage zum eben erfassten Satz: die Übung bleibt stehen, bis sie beantwortet ist (ohne Pause steht die Frage auf der Karte)
		if (rirAsk && !rirInRest && live.some((x) => x.id === rirAsk.itemId)) return rirAsk.itemId;
		const open = live.filter((x) => !isDone(x));
		if (!open.length) return live[0]?.id ?? st.items[0]?.id;
		return open.reduce((a, x) => (setsOf(x).filter(isWork).length < setsOf(a).filter(isWork).length ? x : a)).id;
	}
	const STEP = { kg: DEFAULT_STEP, reps: 1, sec: 5 };
	// kg-Schritt je Übung: Scheiben bzw. „Kleinster Gewichtsschritt“ aus dem Sheet „Gewicht: <Übung>“ (⋯ „Scheiben und Gewicht“; $state-Spiegel, wirkt sofort)
	// Eigener Schritt bzw. Scheiben gehen vor, sonst der Standardschritt je Gewichtsbezug (L-E06, G)
	const stepOf = (key) => (setupOf(key) || stepCfg?.[key] ? loadStep(key, { plates: plateCfg, steps: stepCfg }) : defaultStepFor(exByKey[key]));
	const stepFor = (key, field) => (field === 'kg' ? stepOf(key) : STEP[field]);
	const fmtKg = (v) => String(v).replace('.', ',');
	// Ein Hinweis je Karte: erst Steigerung (letztes Mal), sonst Rückstufung (letzte zwei Einheiten).
	// L-E38 (F) Faustregel, fachlich nicht geprüft: liegt die letzte Einheit der Übung über 14 Tage zurück, statt der
	// Steigerung „Nach 3 Wochen Pause: erst mit 60 kg“ (letztes Gewicht). Ob zurückgestuft wird, entscheidet Lukas mit Quelle.
	const breakDays = (key) => {
		const d = exerciseHistory(pastEntries, key, 1)[0]?.date;
		return d ? Math.floor((Date.now() - d.getTime()) / 86400000) : 0;
	};
	const hintFor = (it) => {
		if (it.type !== 'sets') return null;
		const h = loadHint(last[it.key], recentOf(it.key), it.reps, { tracking: it.tracking, step: stepOf(it.key), next: (from, min) => nextLoad(from, min, { key: it.key, plates: plateCfg, steps: stepCfg, def: defaultStepFor(exByKey[it.key]) }) });
		return hintForBase(breakHold(h, breakDays(it.key)), baseFor(it));
	};
	function applyHint(it, h) {
		const inp = s.inputs[it.key];
		if (h.type === 'time') inp.sec = String(h.seconds);
		else if (h.type === 'reps') {
			if (h.why === 'step') inp.kg = kgIn(h.kg);
			inp.reps = String(h.reps);
		} else {
			inp.kg = kgIn(h.kg);
			inp.reps = String(h.reps);
		}
		persist();
	}
	// Vorschlag schon übernommen? Gegengewicht: weniger ist mehr; Rückstufung andersherum.
	function hintTaken(it, h) {
		const inp = s.inputs[it.key];
		if (!inp) return false;
		if (h.type === 'time') return num(inp.sec) >= h.seconds;
		if (h.type === 'reps') return num(inp.reps) >= h.reps;
		if (inp.kg === '') return false;
		const lower = h.type === 'down' ? !h.assisted : h.assisted;
		return lower ? num(inp.kg) <= h.kg : num(inp.kg) >= h.kg;
	}
	// Titel als Text und Wert: der Wert („Ziel 17“, „27,5 kg“) bricht nie in sich um
	const hintTitle = (h) =>
		h.per != null ? (h.type === 'hold' ? [`Nach ${h.weeks} Wochen Pause: erst mit`, 'den Werten vom letzten Mal'] : [h.type === 'down' ? (h.assisted ? 'Mehr Gegengewicht:' : 'Leichter:') : h.assisted ? 'Weniger Gegengewicht:' : 'Steigern:', `${h.per > 0 ? '+' : '−'}${fmtKg(Math.abs(h.per))}\u00a0kg je Satz`])
		: h.type === 'down' ? [h.assisted ? 'Mehr Gegengewicht:' : 'Leichter:', `${fmtKg(h.kg)}\u00a0kg`]
		: h.type === 'time' ? ['Länger halten:', `${h.seconds}\u00a0s`]
		: h.type === 'reps' ? [h.why === 'step' ? 'Erst mehr Wdh:' : 'Mehr Wdh:', `Ziel ${h.reps}`]
		: h.type === 'hold' ? [`Nach ${h.weeks} Wochen Pause: erst mit`, `${fmtKg(h.kg)}\u00a0kg`]
		: [h.free ? 'Ohne Gegengewicht:' : h.assisted ? 'Weniger Gegengewicht:' : 'Steigern auf', `${fmtKg(h.kg)}\u00a0kg`];
	// ACSM 2009: +2–10 % Last, wenn 1–2 Wdh über der gewünschten Zahl gehen
	const hintWhy = (h) =>
		h.type === 'hold' ? 'Nach längerer Pause erst mit dem letzten Gewicht wieder einsteigen, nicht gleich steigern (allgemeines Trainingswissen, nicht fachlich geprüft).'
		: h.type === 'down' ? `Zweimal in Folge meist unter ${h.bottom}\u00a0Wdh`
		: h.type === 'time' ? `Letztes Mal alle Sätze mindestens ${h.top}\u00a0s gehalten`
		: h.type === 'reps' ? (h.why === 'step' ? `Der kleinste Schritt (${fmtKg(h.step)}\u00a0kg) wäre +${h.pct}\u00a0% – erst Wdh steigern` : `Letztes Mal alle Sätze mit ${h.top}\u00a0Wdh geschafft`)
		: h.assisted ? `Letztes Mal alle Sätze mit mindestens ${h.threshold}\u00a0Wdh`
		: h.big ? `Kleinster Schritt, +${h.pct}\u00a0% – mehr als die empfohlenen 2–10\u00a0%`
		: `Letztes Mal alle Sätze mit mindestens ${h.threshold}\u00a0Wdh · +${h.pct}\u00a0% (Empfehlung 2–10\u00a0%)`;
	const hintValue = (h) => (h.type === 'time' ? `${h.seconds}\u00a0s` : h.type === 'reps' ? `${h.reps}\u00a0Wdh` : `${fmtKg(h.kg)}\u00a0kg`);
	// Übungskarte (Verschlanken N18): genau eine Hinweiszeile, Vorrang in cardLine (Reserve → Steigerung/Rückstufung → Tipp → Letztes Mal)
	const tipOn = (it) => !!lineTip && lineTip.itemId === it.id && lineTip.exKey === it.key && !s.rest && stillShown(lineTip.tip, tipsV);
	const lineOf = (it) => cardLine({ ask: askable(it), hint: hintFor(it), tip: tipOn(it) });
	// Hinweis an der Übung (Lukas 20. 12. 2026, Skizze B2): in den letzten 2 Einheiten der Routine jedes Mal gegen dieselbe
	// Übung getauscht → „Heute tauschen“ bzw. „Immer tauschen“ (in die eigene Routine, nur mit Netz); nur vor dem ersten Satz
	const ownRoutine = $derived(plan?.tplId ? routines(catalog.templates).find((t) => t.id === plan.tplId && isOwnRoutine(t)) || null : null);
	const repeatTo = $derived.by(() => {
		const out = {};
		if (!s || s.ended || !plan?.tplId) return out;
		const opts = { exercises: catalog.exercises, coach: coachV, legacy: legacyAccount(), exclude: items.map((x) => x.key).filter(Boolean), locked: coach.locked(), ...(s.home ? { avail: homeAvail } : {}) };
		for (const it of items) {
			if (it.type !== 'sets' || it.added || it.swappedFrom) continue;
			const to = repeatSwap(pastEntries, { routineId: plan.tplId, itemId: it.id, planKey: it.key });
			// wie die Tausch-Vorschläge: nie gemieden, „Lieber nicht“, ohne Gerät oder mit Klären-Frage
			if (to && swapTargetOk(exByKey[it.key], to, opts)) out[it.id] = to;
		}
		return out;
	});
	const swapHintOf = (it) => (repeatTo[it.id] && !s.swapHint?.[it.id] && !s.swaps?.[it.id] && !setsOf(it).length && !warmOf(it).length && !dropped(it) ? repeatTo[it.id] : '');
	let alwaysBusy = $state(false);
	function closeSwapHint(it, how = 'off') {
		if (!s.swapHint) s.swapHint = {};
		s.swapHint[it.id] = how;
		persist();
	}
	function reopenSwapHint(it) {
		if (s.swapHint?.[it.id]) delete s.swapHint[it.id];
		persist();
	}
	// Hinweis und Tausch in einem persist(): zwei direkt hintereinander verlieren sonst den Tausch
	function swapToday(it, to) {
		if (!s.swapHint) s.swapHint = {};
		s.swapHint[it.id] = 'today';
		swap(it, to);
	}
	async function swapAlways(it, to) {
		const r = ownRoutine;
		if (!r || !net.online || alwaysBusy) return;
		alwaysBusy = true;
		let res;
		// Wechselt die Erfassung zwischen Zeit und Wiederholungen, auch der Zielbereich (wie swapEdit in planupdate.js)
		const time = (k) => trackingOf(exByKey[k]) === 'time';
		const edit = { type: 'swap', blockId: it.block, itemId: it.id, from: it.key, to, ...(time(it.key) !== time(to) ? { reps: defaultTarget(time(to) ? 'time' : '') } : {}) };
		try {
			// Stand am Server zählt (die Änderung prüft ihren Ausgangswert), nicht das `updated` des Katalogs im Gerät
			res = await saveRoutineChanges({ ...r, updated: '' }, [{ key: `keep:${r.id}`, routineId: r.id, edits: [edit] }], { templates: catalog.templates, exercises: catalog.exercises });
		} catch (e) {
			showToast(actionError(e));
			return;
		} finally {
			alwaysBusy = false;
		}
		// Steht die Übung schon in der Routine (Antwort beim ersten Versuch verloren, anderes Gerät), gilt es als erledigt
		const done = !res.ok && res.reason === 'stale' && (res.current?.blocks || []).some((b) => (b.items || []).some((x) => x.id === it.id && x.exercise === to));
		if (!res.ok && !done) {
			showToast(res.reason === 'draft' ? `„${routineLabel(r.name)}“ hat einen offenen Entwurf. Erst die Routine öffnen und ihn speichern oder verwerfen.` : `„${routineLabel(r.name)}“ hat sich inzwischen geändert. Im Plan nachsehen.`);
			return;
		}
		closeSwapHint(it, 'kept');
		swap(it, to);
		takeTick++;
		showToast(`In „${routineLabel(r.name)}“ übernommen`, done ? undefined : async () => {
			// erst die Routine am Server zurück, dann die Einheit: scheitert das ohne Netz, bleibt beides beim Tausch
			try {
				await res.undo();
			} catch (e) {
				showToast(`Rückgängig ging nicht: ${failReason(e)} Mit Netz noch einmal im Plan ändern.`);
				return;
			}
			takeTick++;
			if (!s.ended && !setsOf(it).length && s.swaps?.[it.id] === to) swap(it, null);
			reopenSwapHint(it);
		});
	}
	const flagOf = (it) => (exByKey[it.key] ? exerciseFlag(exByKey[it.key], coachV) : null);
	// Nur der nächste Satz in Supersatz-Reihenfolge trägt „antippen“ und den betonten Rahmen
	const nextUp = $derived(s && cur ? nextSet(cur.items.filter((x) => x.type === 'sets' && !skipped(x.block) && !dropped(x)), (x) => setsOf(x).length) : null);
	const plusOf = (it) => plusOptions({ tracking: it.tracking, warm: s.inputs[it.key] ? warmPlan(it, s.inputs[it.key]) : [], kg: num(s.inputs[it.key]?.kg), work: setsOf(it).length, warmed: warmOf(it).length });
	function openPlus(it) {
		const opts = plusOf(it);
		// Geht gerade nichts, kein Sheet ohne Handlung: der Grund steht im Menü ⋯ statt des Knopfs (Review E8, ruhige Einheit)
		if (opts.none) return;
		closeToast();
		const warm = s.inputs[it.key] ? warmPlan(it, s.inputs[it.key]) : [];
		plusFor = { it, opts: plusOf(it), warm: warm.map((w) => `${fmtKg(w.kg)} kg × ${w.reps}`).join(' · '), after: setsOf(it).length };
	}
	function plusWarm() {
		const it = plusFor.it;
		plusFor = null;
		addWarmups(it);
	}
	// L-E25: Drop-Satz klappt im PlusSheet auf (Werte wie openDrop), Speichern über saveDrop
	function plusDrop() {
		const it = plusFor.it;
		const d = dropStart(it);
		plusFor = { ...plusFor, drop: { kg: d.kg, reps: d.reps, label: dropLabel(exByKey[it.key] ?? it, it.tracking), step: d.step }, i: d.i };
	}
	function plusSaveDrop(v) {
		const { it, i } = plusFor;
		plusFor = null;
		dropFor = { it, i, edit: false };
		saveDrop(v);
	}
	function openMore(it) {
		closeToast();
		moreFor = it;
	}
	// L-E11: „Heute weglassen“ (nur ohne Arbeitssatz); Vorbereitung zeigt vorher dieselbe Warnung wie am Block
	const prepItem = (it) => blocks.find((b) => b.id === it.block)?.type === 'check';
	// Warnung beim Weglassen der Vorbereitung, ein Text für Übung, Menü und Block (Prüfung 18. 12. 2026, C7)
	const prepNameOf = (it) => blocks.find((b) => b.id === it.block)?.name || it.name;
	// Eine einzelne Übung der Vorbereitung: der Block fällt nicht weg, eigener Satz (Prüfung 23. 12. 2026, E-009)
	const prepItemWarn = (it) => (items.filter((x) => x.block === it.block && !dropped(x) && x.id !== it.id).length ? `${shortName(it.name)} gehört zu „${prepNameOf(it)}“. Wenn es zeitlich geht, lieber kurz machen.` : prepWarnText(prepNameOf(it)));
	const prepWarnText = (name) => `${name} fällt heute weg. Sie steht in deinem Plan, weil sie dich auf die Übungen vorbereitet – wenn es zeitlich geht, lieber kurz machen.`;
	const canDrop = (it) => !dropped(it) && !setsOf(it).some(isWork) && !s.checks[it.id];
	function dropItem(it) {
		moreFor = null;
		if (!canDrop(it)) return;
		const i = stepIndexOf(it);
		const was = stepDone(steps[i]);
		if (!s.skip) s.skip = {};
		s.skip[it.id] = true;
		persist();
		// Nur weggelassen ist nicht geschafft: kein Lob und keine Pause, gleich weiter zum nächsten offenen Schritt
		const none = steps[i].items.every((x) => dropped(x));
		const j = none && !was && i === stepIdx && !(restLeft > 0) ? nextOpenStep(steps, i, isDone) : -1;
		if (j >= 0) go(j);
		if (s.rest?.from === it.id || s.rest?.step === steps[i].id) { aimRest(); persist(); }
		showToast(`${shortName(it.name)} heute weggelassen`, () => { undrop(it); if (j >= 0) go(i); });
		if (!none) startTransition(i, was);
	}
	function undrop(it) {
		if (!s.skip?.[it.id]) return;
		delete s.skip[it.id];
		celebrated.delete(steps[stepIndexOf(it)]?.id);
		if (s.rest?.from === it.id) aimRest();
		persist();
	}
	// L-E11: „Nicht mehr in meinen Routinen“ – entfernen bzw. ersetzen in allen eigenen Routinen (nur mit Netz, M-06)
	// L-E12: Abweichungen der beendeten Einheit in die eigene Routine übernehmen (Vorschau im RoutineTakeSheet)
	const takeRoutine = $derived(s?.ended && plan?.tplId ? routines(catalog.templates).find((t) => t.id === plan.tplId && isOwnRoutine(t)) || null : null);
	let takeTick = $state(0); // der Katalog ist nicht reaktiv: nach dem Übernehmen neu prüfen
	const takeEdits = $derived(takeTick >= 0 && takeRoutine ? openEdits(takeRoutine, traceEdits(planTrace($state.snapshot(s)), stripAdded(plan.blocks), (k) => exByKey[k]?.name || k), catalog.exercises).edits : []);
	let takeOpen = $state(false);
	function tookRoutine({ kind, name, undo }) {
		takeOpen = false;
		takeTick++;
		showToast(kind === 'copy' ? `Neue Routine „${name}“ angelegt` : `In „${name}“ übernommen`, undo ? () => undo().then(() => takeTick++, (e) => showToast(`Rückgängig ging nicht: ${failReason(e)}`)) : undefined);
	}
	// „Als Routine speichern?“ nach einer Einheit ohne Routine (18. 12. 2026): Übungen mit Arbeitssätzen
	const freeBlocks = $derived(s?.ended && plan?.free ? freeRoutineBlocks(blocks.find((b) => b.id === FREE_BLOCK), (it) => setsOf(it).filter(isWork).length) : null);
	let freeOpen = $state(false);
	let freeSaved = $state(false);
	function savedFree({ name, undo }) {
		freeOpen = false;
		freeSaved = true;
		showToast(`Neue Routine „${name}“ angelegt`, () => undo().then(() => (freeSaved = false), (e) => showToast(`Rückgängig ging nicht: ${failReason(e)}`)));
	}
	let removeFor = $state(null); // { it, name, routines, suggestions, dislike, disliked }
	const keepRemove = holder();
	const removeView = $derived(keepRemove(removeFor));
	let removeBusy = $state(false);
	let removeErr = $state('');
	const ownWith = (key) => routines(catalog.templates).filter(isOwnRoutine).map((r) => ({ r, hits: r.blocks.flatMap((b) => (b.items || []).filter((x) => x.exercise === key).map((x) => ({ blockId: b.id, itemId: x.id }))) })).filter((x) => x.hits.length);
	function openRemove(it) {
		moreFor = null;
		const key = (it.swappedFrom ?? it).key;
		const sug = suggestFor(it.swappedFrom ? { ...it, key } : it).list.map((x) => ({ key: x.ex.key, name: x.ex.name }));
		const dislike = coach.locked() ? 'locked' : bAllowed(readConsent(), legacyAccount()) ? 'ok' : 'consent';
		removeErr = '';
		removeFor = { it, key, name: shortName(exByKey[key]?.name || it.name), routines: ownWith(key).map((x) => ({ name: x.r.name })), suggestions: sug, dislike, disliked: !!coachV?.prefs?.dislikes?.includes(key) };
	}
	async function saveRemove({ mode, to, dislike }) {
		const { it, key } = removeFor;
		removeBusy = true;
		removeErr = '';
		const undos = [];
		const changed = []; // Routine hat sich inzwischen geändert (schon ohne die Übung): nichts übernommen
		try {
			for (const { r, hits } of ownWith(key)) {
				const edits = hits.map((h) => (mode === 'replace' ? { type: 'swap', blockId: h.blockId, itemId: h.itemId, from: key, to } : { type: 'remove', blockId: h.blockId, itemId: h.itemId, from: key }));
				// Stand am Server zählt (die Änderungen prüfen ihren Ausgangswert), nicht das `updated` des Katalogs im Gerät
				const res = await saveRoutineChanges({ ...r, updated: '' }, [{ key: `out:${r.id}`, routineId: r.id, edits }], { templates: catalog.templates, exercises: catalog.exercises });
				if (res.ok) undos.push(res.undo);
				else if (res.reason === 'draft') throw new Error(`„${routineLabel(r.name)}“ hat einen offenen Entwurf. Erst die Routine öffnen und ihn speichern oder verwerfen.`);
				else if (res.reason === 'invalid') throw new Error(`„${routineLabel(r.name)}“ wäre danach leer – die Routine im Plan bearbeiten.`);
				else changed.push(routineLabel(r.name));
			}
			if (dislike) {
				const before = $state.snapshot(coachV) || {};
				const c = { ...before, prefs: { ...(before.prefs || {}), dislikes: [...new Set([...(before.prefs?.dislikes || []), key])] } };
				coach.set(c);
				undos.push(async () => coach.set(before));
			}
		} catch (e) {
			removeBusy = false;
			removeErr = failReason(e);
			for (const u of undos.reverse()) await u().catch(() => {});
			return;
		}
		removeBusy = false;
		removeFor = null;
		// Heute gleich mit (G): ersetzen tauscht ohne erfassten Satz, sonst „Heute weglassen“
		const today = mode === 'replace' && to && !setsOf(it).length ? 'swap' : mode !== 'none' && canDrop(it) ? 'drop' : '';
		if (today === 'swap') swap(it, to);
		else if (today === 'drop') { if (!s.skip) s.skip = {}; s.skip[it.id] = true; persist(); }
		const n = undos.length - (dislike ? 1 : 0);
		showToast(removeText({ mode, n, changed }), async () => {
			if (today === 'swap') swap(it, null);
			else if (today === 'drop') undrop(it);
			for (const u of undos.reverse()) await u().catch(() => {});
		});
	}
	function moreHelp(it) {
		moreFor = null;
		const dev = devOf(it);
		openHelp(it, exByKey[it.key], dev && activityThumb(dev) ? dev : '');
	}
	// Der Hinweis eines Blocks (z. B. die Supersatz-Erklärung) nur über den Info-Knopf an der Zeile unter dem Titel (ruhige
	// Einheit 18. 12. 2026, vorher im ersten Schritt als Text); „<Übung>: 30 s je Seite.“ steht an der Übung.
	const blockNames = (id) => steps.filter((x) => x.blockId === id).flatMap((x) => x.items.flatMap((i) => [i.name, i.swappedFrom?.name]));
	const hintParts = $derived(cur ? blockHintParts(cur.hint, blockNames(cur.blockId)) : { rest: '', sides: new Set() });
	const bh = $derived(cur && !skipped(cur.blockId) ? hintParts.rest : '');
	function step(it, field, dir) {
		const v = Math.max(0, num(s.inputs[it.key][field]) + dir * stepFor(it.key, field));
		s.inputs[it.key][field] = field === 'kg' ? kgIn(v) : String(Math.round(v * 100) / 100);
		persist();
	}
	// Stoppuhr für Halteübungen: Antippen startet, erneutes Antippen stoppt und übernimmt die Sekunden.
	// Über Zeitstempel, damit sie auch bei gesperrtem Bildschirm oder nach dem Neuladen stimmt.
	function toggleWatch(it) {
		const inp = s.inputs[it.key];
		if (inp.watch) {
			inp.sec = String(Math.max(1, Math.min(LIMIT.seconds, Math.round((Date.now() - inp.watch) / 1000))));
			inp.watch = null;
			haptic('light');
		} else inp.watch = Date.now();
		persist();
	}
	function addKg(it) {
		s.inputs[it.key].addKg = true;
		persist();
	}
	const elapsed = $derived(s ? elapsedSec(s.clock, now) : 0);
	const liveBpm = $derived(hr.bpm && now - hr.at < 10000 ? hr.bpm : null);
	const liveZone = $derived(hrm.zoneOf(liveBpm, zones));
	// Ohne Live-Wert: Warten (Verbinde …) bleibt grau „–“, ein Problem steht rot als „Gurt?“ da (Antippen → Sheet).
	const beltProblem = $derived(!liveBpm && (!!hrError || hrm.beltStatus(hr.state).tone === 'problem'));
	const restLeft = $derived(s?.rest ? Math.max(0, (s.rest.until - now) / 1000) : 0);
	// Muster M-02 (L-E01, L-E28): Nach dem Ende bleibt die Pause als Zustand „vorbei“ stehen, bis zur nächsten Handlung
	// (Tipp irgendwo in der Einheit, siehe onTapCapture). Kein Selbstsprung zur nächsten Übung.
	const restOver = $derived(!!s?.rest && !s.ended && now >= s.rest.until);
	// Vorlauf: letzte 10 s (Fläche --primary-soft); die Anzeige rundet auf und zeigt nie „0:00“, solange Zeit übrig ist
	const REST_PRE_SEC = 10;
	const REMIND_MS = 30000; // zweiter Ton im Zustand „vorbei“ (G)
	const restPre = $derived(restLeft > 0 && restLeft <= REST_PRE_SEC);
	// Alles erledigt (L-E01, L-E23 Zustand 3): Panel „Geschafft“ mit der einzigen Hauptaktion „Einheit beenden“
	const allDone = $derived(!!s && !s.ended && steps.length > 0 && steps.every(stepDone) && steps.some((st) => st.items.some((it) => !skipped(it.block) && !dropped(it))));
	const restStage = $derived(s?.rest && restLeft > 0 ? countStage(countPlan('pause', s.rest.total), restLeft) : 3);
	const restMode = $derived(!s || s.ended ? null : restLeft > 0 ? (restPre ? 'pre' : 'run') : allDone ? 'done' : restOver ? 'over' : null);
	const restShown = $derived(!!restMode);
	// Übergangs-Pause nach einem fertigen Schritt läuft (Panel mit „Gleich: …“)
	const inTransition = $derived(restShown && restMode !== 'done' && !!s?.rest?.step);
	// Genau eine gefüllte Hauptaktion je Moment (N6, Korrektur B1): steht das Pausen-Panel, ist seine Aktion die eine;
	// sonst der Timer, solange er offen ist, und erst danach „Weiter“ bzw. „Beenden“ unten.
	const restOn = $derived(restShown);
	$effect(() => {
		const running = restMode === 'run' || restMode === 'pre';
		untrack(() => { if (running && !pushOffer) offerPush(); else if (!running) pushOffer = false; });
	});
	// Reserve-Frage im Pausen-Panel, solange es da ist (läuft, geschafft; nach abgelaufener Pause gilt der nächste Satz), sonst an der Karte
	const rirInRest = $derived(restShown);
	// Name des nächsten Schritts beim Anzeigen aus dem aktuellen Plan (nach einem Tausch steht der neue Name, L-E28)
	const restStep = $derived(s?.rest?.step ? steps.find((st) => st.id === s.rest.step) ?? null : null);
	const restNextName = $derived.by(() => {
		if (!s?.rest) return '';
		if (restStep) return titleOf(restStep);
		const it = s.rest.from ? items.find((x) => x.id === s.rest.from) : null;
		// Wurde das Ziel der Pause inzwischen weggelassen, nennt sie keine Übung mehr
		if (it && (dropped(it) || skipped(it.block))) return '';
		if (it) return `${shortName(it.name)} · Satz ${setsOf(it).length + 1}`;
		return s.rest.next || '';
	});
	// Skizze komplett-07: steht die Übung schon allein als Titel da, wäre „Gleich: <Übung> · Satz n“ eine Dublette
	const restNextShown = $derived(!!s?.rest?.from && !restStep && solo?.id === s.rest.from);
	// Trainersatz vor dem letzten Satz: gemerkt ist nur die Nummer im Vorrat, der Name kommt aus dem Stand von jetzt
	// (Tausch in der Pause); nur wo die Übung schon als Titel dasteht, sonst bleibt „Gleich: …“
	const restLast = $derived.by(() => {
		if (s?.rest?.last == null || !restNextShown || !restNextName) return null;
		const it = items.find((x) => x.id === s.rest.from);
		return it ? lastSetLine(s.sid, shortName(it.name), s.rest.last) : null;
	});
	const restSince = $derived(restOver ? Math.max(0, (now - s.rest.until) / 1000) : 0);
	// Anzeige der Restzeit: aufrunden, nie „0:00“ solange Zeit übrig ist (L-E01)
	const restClock = (sec) => fmt(Math.max(1, Math.ceil(sec)));
	// Ansage für Screenreader nur bei Start, „noch 10 s“ und Ende (L-E34), nicht jede Sekunde
	const restSay = $derived(restMode === 'run' ? `Pause ${restClock(s.rest.total)} läuft` : restMode === 'pre' ? 'Pause: noch 10\u00a0s' : restMode === 'over' ? `Pause vorbei, los: ${restNextName || 'nächster Satz'}` : restMode === 'done' ? 'Alles erledigt' : '');
	// „Danach“ unter dem Schritt: dasselbe Ziel wie der Übergang (nächster offene, nicht weggelassene Schritt); entfällt,
	// solange das Pausen-Panel genau diesen Schritt schon als „Gleich: …“ zeigt (keine Dublette)
	const thenIdx = $derived(s && cur ? nextOpenStep(steps, stepIdx, isDone) : -1);
	// Supersatz (Prüfung 18. 12. 2026, E5): kommt nach dem nächsten Satz der gezeigten Übung keine Pause, nennt „Danach“
	// die Übung, die dann ohne Pause dran ist (Reihenfolge wie nextSet), mit dem Buchstaben ihres Reiters
	const grpThen = $derived.by(() => {
		if (!s || !cur?.group || solo?.type !== 'sets' || isDone(solo) || s.ended) return null;
		const live = cur.items.filter((x) => x.type === 'sets' && !dropped(x));
		const logged = setsOf(solo).length + 1;
		if (restDue(live, solo, logged, (x) => (x === solo ? logged >= x.sets : isDone(x)))) return null;
		const n = nextSet(live, (x) => setsOf(x).length + (x === solo ? 1 : 0));
		const it = n && n.id !== solo.id ? live.find((x) => x.id === n.id) : null;
		return it ? { it, letter: String.fromCharCode(65 + cur.items.indexOf(it)) } : null;
	});

	function toggleClock() {
		const c = s.clock;
		if (c.since) { c.acc += (Date.now() - c.since) / 1000; c.since = null; } else c.since = Date.now();
		persist();
	}


	// Push-Jobs dieser Einheit beginnen mit startedAt; so lassen sie sich gemeinsam stornieren.
	const restRef = () => `${s.startedAt}|rest`;
	const timerRef = (it) => `${s.startedAt}|timer|${it.id}`;
	const shortName = (name) => name.split(',')[0];
	// Reiter „im Wechsel“ (E-012): der kurze Name aus dem Titel; heißen zwei Übungen kurz gleich, der Name bis zum Komma
	const tabName = (st, g) => { const m = splitTitle(g.name).main; return st.items.filter((x) => splitTitle(x.name).main === m).length > 1 ? shortName(g.name) : m; };

	// Nach der Pause geht es in der eigenen Supersatz-Gruppe weiter, sonst mit der nächsten offenen Übung.


	/**
	 * key = beliebige Katalogübung oder (null) zurück zur Übung aus dem Plan. Mit erfassten Sätzen (L-E09) fragt das
	 * Sheet erst: die Sätze bleiben bei der alten Übung, die neue übernimmt die offenen (`s.added` mit `from`).
	 */
	function swap(it, key) {
		if (setsOf(it).length) {
			if (key && exByKey[key]) swapAsk = { it, key, n: setsOf(it).length };
			swapFor = null;
			return;
		}
		if (!s.swaps) s.swaps = {};
		const plan = it.swappedFrom ?? it;
		if (key && key !== plan.key) {
			s.swaps[it.id] = key;
			const tracking = trackingOf(exByKey[key]);
			ensureInput(key, swapReps(plan, tracking), tracking);
		} else {
			delete s.swaps[it.id];
			ensureInput(plan.key, plan.reps, plan.tracking ?? trackingOf(exByKey[plan.key]));
		}
		if (s.rest?.from === it.id) aimRest();
		persist();
		swapFor = null;
	}
	// L-E39: „Heute ohne Studio“ gilt bis zum Ende der Einheit (s.home, flüchtig), das Profil bleibt unverändert
	const homeAvail = $derived(homeAvailable(coachV));
	function suggestFor(it) {
		const entries = pastEntries;
		const plan = it.swappedFrom ?? it;
		// Alle Übungen der Einheit (auch die laufende, schon getauschte) fallen heraus (G); gesperrtes Profil: keine Vorschläge
		const inSession = items.map((x) => x.key).filter(Boolean);
		return swapSuggestions(exByKey[plan.key], { exercises: catalog.exercises, coach: coachV, entries, now: new Date(), legacy: legacyAccount(), exclude: inSession, locked: coach.locked(), ...(s.home ? { avail: homeAvail } : {}) });
	}
	function openSwap(it) {
		recent = recentKeys(pastEntries);
		swapList = suggestFor(it);
		swapFor = it;
	}
	function setHome(on) {
		s.home = on;
		persist();
		if (swapFor) swapList = suggestFor(swapFor);
	}
	// Hinzugefügte Übungen zusätzlich in die Plan-Kopie (liveEdit.js planWithAdded): Ein älterer App-Stand, der die laufende
	// Einheit übernimmt, kennt `s.added` nicht und speichert sonst ihre Sätze nicht mit.
	function syncAdded() {
		s.plan = planWithAdded($state.snapshot(s.plan), $state.snapshot(s.added) || {}, exByKey);
	}
	// Tausch nach dem ersten Satz (L-E09): Rückfrage im Sheet, dann neue Übung für die offenen Sätze direkt dahinter
	let swapAsk = $state(null); // { it, key, n }
	const keepSwapAsk = holder();
	const swapAskView = $derived(keepSwapAsk(swapAsk));
	/**
	 * Ziel der laufenden Pause nachziehen (Prüfung 23. 12. 2026, E-001/E-002): nach Tausch, „Rest mit …“ und Weglassen
	 * nennen Panel, Ansage und Mitteilung die Übung bzw. den Schritt, der jetzt wirklich folgt. `id`: neues Ziel der Satzpause.
	 */
	function aimRest(id = s.rest?.from) {
		if (!s.rest) return;
		if (s.rest.step) {
			// Übergangspause: ist ihr Schritt inzwischen weggelassen, zeigt sie auf den nächsten offenen
			const i = steps.findIndex((st) => st.id === s.rest.step);
			if (i < 0 || !stepDone(steps[i])) return;
			const j = nextOpenStep(steps, i, isDone);
			if (j < 0) { clearRest(); return; }
			s.rest.step = steps[j].id;
			s.rest.next = titleOf(steps[j]);
			s.rest.body = `Weiter mit ${titleOf(steps[j])}.`;
		} else {
			if (!id) return;
			const to = items.find((x) => x.id === id);
			const gone = !to || dropped(to) || skipped(to.block);
			s.rest.from = id;
			s.rest.next = gone ? '' : `${shortName(to.name)} · Satz ${setsOf(to).length + 1}`;
			s.rest.body = gone ? 'Zeit für den nächsten Satz.' : `Weiter mit ${shortName(to.name)}.`;
		}
		if (!s.rest.rang && s.rest.until > Date.now()) schedulePush('rest', restRef(), s.rest.until, { title: s.rest.title || restTitle(), body: s.rest.body, url: '/einheit' });
	}
	function swapRest() {
		const { it, key, n } = swapAsk;
		swapAsk = null;
		const ex = exByKey[key];
		if (!ex) return;
		if (!s.added) s.added = {};
		const id = addedId(s.added);
		s.added[id] = splitEntry(it, ex, n);
		syncAdded();
		const ni = items.find((x) => x.id === id);
		if (ni) ensureInput(ni.key, ni.reps, ni.tracking);
		// Läuft die Pause noch auf die alte Übung, kündigt sie ab jetzt die neue an (Panel, Ansage, Mitteilung)
		const aimed = s.rest?.from === it.id;
		if (aimed) aimRest(id);
		persist();
		const i = steps.findIndex((st) => st.items.some((x) => x.id === id));
		if (i >= 0 && i !== stepIdx) go(i);
		showToast(`Weiter mit ${shortName(ex.name)}`, () => { delete s.added[id]; syncAdded(); if (aimed && s.rest?.from === id) aimRest(it.id); persist(); });
	}
	// L-E09: Übung hinzufügen – als neuer Schritt nach dem aktuellen, im aktuellen bzw. nächsten Kraft-Block
	let addOpen = $state(false);
	function addTarget() {
		const isSetsBlock = (b) => b?.type === 'sets' || (!b?.type && b?.items.some((x) => x.type === 'sets'));
		const cb = blocks.find((b) => b.id === cur?.blockId);
		if (cur && isSetsBlock(cb)) return { block: cb.id, after: cur.items.at(-1).id };
		const at = blocks.indexOf(cb);
		const next = blocks.find((b, i) => i > at && isSetsBlock(b));
		if (next) return { block: next.id, after: '' };
		const prev = [...blocks].reverse().find(isSetsBlock);
		if (prev) return { block: prev.id, after: prev.items.at(-1)?.id || '' };
		return cb ? { block: cb.id, after: cur.items.at(-1).id } : null;
	}
	function openAdd() {
		recent = recentKeys(pastEntries);
		overview = false;
		addOpen = true;
	}
	// Ein Weg für „Übung hinzufügen“ (Picker, Hinweis mit Rückgängig, Sprung zur neuen Übung). Mit Routine legt sich die
	// Übung als `s.added` über die Plan-Kopie (L-E09, „Heute anders“, In die Routine übernehmen). Ohne Routine (L-S08)
	// gibt es keine Routine, von der die Einheit abweicht: die gewählten Übungen (Mehrfachauswahl) gehören dort in die
	// Plan-Kopie selbst (`withFreeItems`), so sieht auch ein älterer App-Stand sie und speichert ihre Sätze.
	function addExercises(keys) {
		if (plan.free) addFree(keys);
		else if (keys?.[0]) addExercise(keys[0]);
	}
	function addExercise(key) {
		addOpen = false;
		const ex = exByKey[key];
		const t = addTarget();
		if (!ex || !t) return;
		if (!s.added) s.added = {};
		const id = addedId(s.added);
		s.added[id] = addEntry(ex, t);
		syncAdded();
		const ni = items.find((x) => x.id === id);
		if (ni) ensureInput(ni.key, ni.reps, ni.tracking);
		persist();
		const i = steps.findIndex((st) => st.items.some((x) => x.id === id));
		if (i >= 0) go(i);
		showToast(`${shortName(ex.name)} hinzugefügt`, () => {
			delete s.added[id];
			syncAdded();
			if (s.sets[id]) delete s.sets[id];
			s.step = Math.min(stepIdx, steps.length - 1);
			persist();
		});
	}
	// L-E13: mit der nächsten Übung im Wechsel (nur diese Einheit), Pausen wie im Supersatz
	function pairNext(it) {
		const n = pairCandidate(items, it);
		moreFor = null;
		if (!n) return;
		if (!s.pairs) s.pairs = {};
		s.pairs[it.id] = n.id;
		persist();
		const i = steps.findIndex((st) => st.items.some((x) => x.id === it.id));
		if (i >= 0 && i !== stepIdx) go(i);
		showToast(`${shortName(it.name)} und ${shortName(n.name)} im Wechsel`, () => { delete s.pairs[it.id]; persist(); });
	}
	function unpair(it) {
		moreFor = null;
		const a = it.paired ? it.id : it.pairedWith;
		if (!a || !s.pairs?.[a]) return;
		const was = s.pairs[a];
		delete s.pairs[a];
		persist();
		showToast('Wechsel aufgehoben', () => { s.pairs[a] = was; persist(); });
	}
	const swapBase = (it) => (it.swappedFrom ? { name: it.swappedFrom.name, alternatives: it.alternatives } : { name: it.name, alternatives: it.alternatives });
	const dropText = (d, tracking) => formatSet(d, tracking).replace(/[\s\u00a0]kg(?=[\s\u00a0]×)/, '');
	// Arbeitssätze und Drops, ohne Reserve: die Zeile bleibt kurz.
	const lastLine = (key, tracking) => last[key].filter((x) => !isWarmup(x)).map((x) => (isDrop(x) ? `+ Drop ${dropText(x, tracking)}` : formatSet(x, tracking))).join(' · ');
	const lastText = (key) => (last[key]?.length ? lastLine(key, trackingOf(exByKey[key])) : '');

	// Cardio-Teile im Abschluss: Aktivität, Minuten (leer = gemessen), optionale Details.
	const CARDIO_LAST = 'tl-cardio-last';
	// Teile heißen wie ihr Block (wie die Schritte), weitere Geräte „<Block> · 2“ …
	const sections = $derived(cardioSections(items, blocks));
	// „+ Weiteres Gerät“ gehört an einen Zone-2-Block; im Abschluss an den letzten.
	const zone2Block = (it) => phaseOf(it) === 'ausdauer' && (!!it.cardio || it.block === CARDIO_BLOCK);
	const lastZone2Block = $derived(items.filter((it) => it.type === 'timer' && zone2Block(it)).at(-1)?.block ?? CARDIO_BLOCK);
	const sectionLabel = (id) => sections.find((x) => x.id === id)?.label ?? '';
	// Cardio draußen (Planvorschlag ohne Cardiogerät): Titel aus der Aktivität statt des Katalognamens von warm/z2 (Studiogeräte)
	const presetOf = (blockId) => blocks.find((b) => b.id === blockId)?.cardio?.activity || '';
	const outdoorItem = (it) => it.type === 'timer' && isOutdoor(it.cardio?.activity);
	const cardName = (it) => (outdoorItem(it) ? activityLabel(s.fin.parts?.[it.id]?.device || it.cardio.activity) : it.name);
	// Cardio-Karte mit gewähltem Gerät: das Gerät ist der Titel (18. 12. 2026), der Blockname steht schon darüber
	const devOf = (it) => (it.type === 'timer' ? s.fin.parts?.[it.id]?.device || '' : '');
	const cardTitle = (it) => (devOf(it) ? activityLabel(devOf(it)) || cardName(it) : cardName(it));
	// L-E30: Steht der Titel schon am Anfang des Kartennamens, zeigt die Karte nur den Zusatz („enger neutraler Griff“)
	function cardSuffix(it) {
		const n = cardName(it), t = cur && !cur.group ? titleOf(cur) : '';
		if (!t || n === t || !n.startsWith(t)) return '';
		const rest = n.slice(t.length);
		return /^[,\s–(-]/.test(rest) ? rest.replace(/^[,\s–-]+/, '') : '';
	}
	// „Danach“ nur mit dem Namen, die Ergänzung steht im nächsten Schritt unter dem Titel (Lukas 18. 12. 2026)
	// „Danach“ nur mit dem Namen (Lukas 18. 12. 2026); hieße er wie die gezeigte Übung („Bankdrücken“ nach Bankdrücken (Langhantel)), ganz
	const shortTitle = (st) => {
		if (st.kind === 'check' || st.kind === 'timer') return titleOf(st);
		const short = st.items.map((x) => splitTitle(x.name).main).join(' + ');
		return short === headSplit.main ? st.items.map((x) => x.name).join(' + ') : short;
	};
	const titleOf = (st) => (st.kind === 'timer' && st.items[0].extra ? sectionLabel(st.items[0].id) : stepTitle(st));
	// Übungshilfe; aus der Timer-Karte mit dem gewählten Gerät (Bild vorausgewählt); tauschen nur vor dem ersten Satz wie an der Karte
	function openHelp(it, ex, device = '') {
		exSheet = { tab: 'anleitung', ex: ex ? { ...ex, device, swapIt: it.type === 'timer' || setsOf(it).length ? null : it, altNames: (it.swappedFrom ? [] : ex.alternatives || []).map((k) => exByKey[k]?.name).filter(Boolean) } : { name: it.name, hint: it.hint } };
	}
	function initParts() {
		const migrated = migrateParts(s.fin.parts, sections);
		if (migrated !== s.fin.parts) s.fin.parts = migrated;
		if (!s.fin.parts) s.fin.parts = {};
		if (sections.every((x) => s.fin.parts[x.id])) return;
		let lastDev = {};
		try { lastDev = JSON.parse(localStorage.getItem(CARDIO_LAST)) || {}; } catch { /* leer */ }
		// Reihenfolge (L-E18, wie beim Nachtragen): Vorgabe des Blocks, Gerät derselben Rolle aus der letzten Einheit dieser
		// Routine, zuletzt gewählt (tl-cardio-last), zuletzt genutzt in dieser Rolle, sonst leer.
		// s.fin.device/s.fin.cardio stammen aus sehr alten laufenden Einheiten.
		for (const x of sections) {
			if (s.fin.parts[x.id]) continue;
			const first = !sections.some((y) => y.phase === x.phase && sections.indexOf(y) < sections.indexOf(x));
			const pre = partPrefill(itemOf(x.id), lastDev);
			pre.device = prefillDevice(itemOf(x.id), { routineId: plan.tplId, history: pastEntries, last: lastDev }).device;
			if (x.role === 'main' && first && s.fin.device && !itemOf(x.id)?.cardio?.activity) pre.device = s.fin.device;
			s.fin.parts[x.id] = { ...pre, minutes: x.phase === 'ausdauer' && first ? s.fin.cardio ?? '' : '', avg_hr: '' };
		}
	}
	const itemOf = (id) => items.find((x) => x.id === id);
	const partAuto = (id) => (skipped(itemOf(id)?.block) ? 0 : timerMinutes(itemOf(id)));
	// Abgehakt, ohne dass der Timer lief: die Minuten sind geplant, nicht gemessen – das sagt der Teaser (UX-Prüfung E4)
	const plannedOnly = (id) => { const it = itemOf(id); const p = s.fin.parts?.[id]; return !!it && !s.timers[it.id] && !!s.checks[it.id] && !(p && p.minutes !== '' && p.minutes != null); };
	const partMinutes = (id) => { const p = s.fin.parts?.[id]; return p && p.minutes !== '' && p.minutes != null ? num(p.minutes) : partAuto(id); };
	// Erster Zone-2-Teil „Ausdauer-Minuten“, erstes Aufwärmen „Aufwärm-Minuten“, sonst nach dem Teil.
	const minLabel = (x) =>
		sections.find((y) => y.phase === 'ausdauer') === x ? 'Ausdauer-Minuten' : sections.find((y) => y.role === 'warm') === x ? 'Aufwärm-Minuten' : `Minuten ${x.label}`;

	// Einheit ohne Routine (L-S08): gewählte Übungen hängen hinten am Block „Übungen“, die Einheit springt zur ersten neuen.
	function addFree(keys) {
		addOpen = false;
		const picked = keys.map((k) => exByKey[k]).filter(Boolean);
		if (!picked.length) return;
		const before = new Set(items.map((x) => x.id));
		s.plan = withFreeItems($state.snapshot(s.plan), picked);
		initInputs();
		persist();
		const fresh = items.filter((x) => !before.has(x.id)).map((x) => x.id);
		const i = fresh.length ? steps.findIndex((st) => st.items.some((x) => x.id === fresh[0])) : -1;
		if (i >= 0) go(i);
		// Rückgängig wie bei L-E09: nimmt nur die eben gewählten Übungen wieder heraus, solange daran nichts erfasst ist
		showToast(picked.length === 1 ? `${shortName(picked[0].name)} hinzugefügt` : `${picked.length} Übungen hinzugefügt`, () => {
			const gone = new Set(fresh.filter((id) => !s.sets[id]?.length));
			if (!gone.size) return;
			const snap = $state.snapshot(s.plan);
			s.plan = { ...snap, blocks: snap.blocks.map((b) => ({ ...b, items: b.items.filter((x) => !gone.has(x.id)) })) };
			s.step = Math.max(0, Math.min(stepIdx, steps.length - 1));
			persist();
		});
	}

	/** Weiteres Gerät (Zone 2) an einen Block anhängen; in der Einheit direkt dorthin springen. */
	function addSection(blockId = lastZone2Block) {
		const id = nextExtraId(s.extra || [], blockId);
		s.extra = [...(s.extra || []), id];
		initParts();
		if (s.ended) { openParts[id] = true; showNone = true; }
		else {
			const i = steps.findIndex((st) => st.items.some((x) => x.id === id));
			if (i >= 0) go(i);
		}
		persist();
	}
	// L-E20: „Gerät wechseln“ an einem gelaufenen Ausdauer-Teil – der Teil endet mit der gelaufenen Zeit, der neue
	// bekommt die Restzeit (s.switched[neu] = alt, nur für den Untertitel „Rad für die restlichen 20 min“)
	const switchable = (it) => zone2Block(it) && !s.checks[it.id] && ranSec(it) >= 60 && timerLeft(timer(it), now) >= 60;
	function switchDevice(it) {
		const at = Date.now();
		const before = { dur: s.dur?.[it.id], left: s.timers[it.id]?.left, check: !!s.checks[it.id] };
		haltTimer(it, at);
		const total = secOf(it);
		const ran = Math.round(timerRan(s.timers[it.id], total, at));
		const left = total - ran;
		if (!s.dur) s.dur = {};
		s.dur[it.id] = ran;
		s.timers[it.id].left = 0;
		s.checks[it.id] = true;
		const id = nextExtraId(s.extra || [], it.block);
		s.extra = [...(s.extra || []), id];
		s.dur[id] = clampSeconds(Math.round(left / 60) * 60);
		if (!s.switched) s.switched = {};
		s.switched[id] = it.id;
		initParts();
		const i = steps.findIndex((st) => st.items.some((x) => x.id === id));
		if (i >= 0) go(i);
		persist();
		showToast(`${sectionLabel(it.id)}: ${Math.round(ran / 60)}\u00a0min`, () => {
			removeSection(id);
			delete s.switched?.[id];
			if (before.dur == null) delete s.dur[it.id]; else s.dur[it.id] = before.dur;
			if (s.timers[it.id] && before.left != null) s.timers[it.id].left = before.left;
			s.checks[it.id] = before.check;
			const k = steps.findIndex((st) => st.items.some((x) => x.id === it.id));
			if (k >= 0) go(k);
			persist();
		});
	}
	const switchLine = (it) => `${activityLabel(s.fin.parts?.[it.id]?.device || it.cardio?.activity || '') || 'Gerät nach Wahl'} für die restlichen ${Math.round(secOf(it) / 60)}\u00a0min`;
	let showNone = $state(false);
	const noneParts = $derived(s?.ended && s.fin.parts ? sections.filter((x) => s.fin.parts[x.id] && !skipped(x.block) && !(partMinutes(x.id) > 0) && !s.fin.parts[x.id].device).map((x) => x.id) : []);
	const removable = (it) => !!it?.extra && !s.timers[it.id]?.runs?.length && !s.checks[it.id];
	function removeSection(id, save = true) {
		s.extra = (s.extra || []).filter((x) => x !== id);
		if (s.fin.parts) delete s.fin.parts[id];
		delete s.timers[id];
		if (s.dur) delete s.dur[id];
		if (s.switched) delete s.switched[id];
		if (!s.ended) s.step = Math.min(stepIdx, steps.length - 1);
		if (save) persist();
	}
	// Schon erfasste Arbeitssätze zählen und werden gespeichert: ein Block damit lässt sich nicht mehr weglassen, sonst
	// widersprächen sich Sätze x/y, `sets_planned` und die Plan-Spur (Korrektur A20).
	const begun = (blockId) => items.some((x) => x.block === blockId && (s.sets[x.id]?.length || 0) > 0);
	const checkedIn = (blockId) => items.some((x) => x.block === blockId && x.type === 'check' && s.checks[x.id]);
	const omittedIn = (blockId) => items.some((x) => x.block === blockId && x.type === 'check' && omitted(x));
	/** Nach dem ersten Haken: nur die offenen Haken des Blocks weglassen bzw. „Doch machen“ (M-09, L-E27). */
	function toggleOmit(blockId) {
		const open = items.filter((x) => x.block === blockId && x.type === 'check' && !s.checks[x.id]);
		const on = !omittedIn(blockId);
		if (!s.omit) s.omit = {};
		for (const x of open) {
			if (on) s.omit[x.id] = true;
			else delete s.omit[x.id];
		}
		if (on) {
			const i = steps.findIndex((st) => st.blockId === blockId && st.items.some((x) => open.includes(x)));
			if (i >= 0) startTransition(i);
		}
		persist();
	}
	function toggleSkip(blockId) {
		if (!s.skip?.[blockId] && begun(blockId)) return;
		if (!s.skip) s.skip = {};
		s.skip[blockId] = !s.skip[blockId];
		for (const it of items.filter((x) => x.block === blockId && x.type === 'timer' && s.timers[x.id]?.since)) toggleTimer(it);
		persist();
	}
	/** Ruhige Einheit (Lukas 18. 12. 2026): „Weglassen“ des Blocks steht im ⋯; auf der Karte bleibt nur der Zustand mit „Doch machen“. */
	function blockSkipOf(blockId) {
		const b = blocks.find((x) => x.id === blockId);
		if (s.ended || !b || !skippable(b, plan.kind) || skipped(blockId) || omittedIn(blockId) || begun(blockId)) return null;
		return { id: blockId, name: b.name || 'Block', omit: checkedIn(blockId) };
	}
	function skipBlock(bs) {
		moreFor = null;
		blockMore = null;
		if (bs.omit) toggleOmit(bs.id);
		else toggleSkip(bs.id);
	}
	// „Rest kürzen“ (L-S13, 25. 12. 2026): der offene Rest mit demselben Sheet wie „Kürzer“. Der Stand wird beim Öffnen
	// festgehalten (die Uhr läuft weiter, die Vorschau soll nicht springen). Gelernte Dauer wie beim Start: gleicher
	// Faktor je Block, solange die Routine noch den Stand vom Start hat.
	let restCutFor = $state.raw(null);
	const keepRestCut = holder();
	const restCutView = $derived(keepRestCut(restCutFor));
	const openRest = () => restBlocks(blocks, { skipped, dropped, logged: (it) => setsOf(it).length, checked: (it) => !!s.checks[it.id] || omitted(it), seconds: secOf, ran: (it) => ranSec(it), begun: (id) => begun(id) || checkedIn(id) || items.some((x) => x.block === id && x.type === 'timer' && ranSec(x) > 0) });
	const canCutRest = $derived(!!s && !s.ended && items.some((it) => !isDone(it)));
	function openRestCut() {
		const rest = $state.snapshot(openRest());
		if (!rest.length) return;
		let scale = null;
		const routine = catalog.templates.find((t) => t.id === plan.tplId);
		if (routine && plan.rv && routineFingerprint(routine) === plan.rv) {
			const full = sessionPlan(routine, catalog.exercises).blocks;
			scale = restScale(full, learnedMinutes(shownDuration(routine, pastEntries, Math.round(planSeconds(full) / 60))));
		}
		overview = false;
		// erst wenn die Übersicht zu ist (keine gestapelten Sheets)
		setTimeout(() => (restCutFor = { blocks: rest, scale }), 350);
	}
	function applyRestCut(cut, minutes) {
		const ops = restOps(cut);
		const durBefore = Object.fromEntries(ops.dur.filter((d) => itemOf(d.id)).map((d) => [d.id, secOf(itemOf(d.id))]));
		const before = $state.snapshot({ less: s.less ?? null, budget: s.plan.budget ?? null });
		if (!s.skip) s.skip = {};
		for (const id of ops.skip) {
			s.skip[id] = true;
			for (const it of items.filter((x) => x.block === id && x.type === 'timer' && s.timers[x.id]?.since)) toggleTimer(it);
		}
		for (const d of ops.dur) if (itemOf(d.id)) adjustDur(itemOf(d.id), d.by / 60);
		if (Object.keys(ops.less).length) {
			if (!s.less) s.less = {};
			for (const [id, n] of Object.entries(ops.less)) s.less[id] = (Number(s.less[id]) || 0) + n;
		}
		// Spur wie beim gekürzten Start (plan.budget), Zeiten für die ganze Einheit: bisher gelaufen plus Rest. Ohne
		// „Kürzer“ beim Start trägt sie `rest`: der Planvorschlag (S9) zählt nur das Budget vom Start.
		const ran = Math.round(elapsed / 60);
		const old = s.plan.budget;
		const startBudget = old && !old.rest;
		s.plan.budget = {
			minutes: startBudget ? old.minutes : ran + minutes,
			...(startBudget ? {} : { rest: true }),
			...(old?.learned ? { learned: true } : {}),
			from: old?.from ?? ran + Math.round(cut.before / 60),
			to: ran + Math.round(cut.after / 60),
			changes: [...(old?.changes || []), ...cut.changes.map(changeText)],
			cut: Math.min(items.length, (old?.cut || 0) + new Set(cut.changes.flatMap((c) => c.itemIds || [])).size),
			skip: [...new Set([...(old?.skip || []), ...ops.skip])]
		};
		restCutFor = null;
		persist();
		showToast('Rest gekürzt', () => {
			for (const id of ops.skip) delete s.skip[id];
			// zurück auf die Dauer davor, nicht um die Kürzung verlängern (adjustDur kürzt nie unter das Gelaufene)
			for (const [id, sec] of Object.entries(durBefore)) if (itemOf(id)) adjustDur(itemOf(id), (sec - secOf(itemOf(id))) / 60);
			if (before.less) s.less = before.less; else delete s.less;
			if (before.budget) s.plan.budget = before.budget; else delete s.plan.budget;
			persist();
		});
	}
	function pick(id, device) {
		s.fin.parts[id].device = s.fin.parts[id].device === device ? '' : device;
		// L-E18: nach der Wahl klappt die Liste zu auf „Crosstrainer · Ändern“, Start steht wieder im ersten Blick
		actsOpen[id] = !s.fin.parts[id].device;
		persist();
	}

	function clearRest() {
		s.rest = null;
		persist();
		cancelPush(restRef());
	}

	const headPhoto = $derived(band === 'off' && !!s && !s.ended && stepIdx === 0 && !previewStep);
	// Fotostreifen auf Schritt 1: erst unsichtbar messen, dann zeigen oder weglassen (nie danach wieder einblenden)
	let band = $state('measure');
	$effect(() => {
		if (band !== 'measure' || !s || s.ended || stepIdx !== 0 || previewStep) return;
		const id = requestAnimationFrame(() => {
			const act = document.querySelector('section.step button.go, section.step button.primary');
			const nav = document.querySelector('.stepnav');
			const over = act && nav && act.getBoundingClientRect().bottom > nav.getBoundingClientRect().top;
			band = over ? 'off' : 'on';
		});
		return () => cancelAnimationFrame(id);
	});
	// „Wert entfernen“ gilt auch nach erneutem Beenden: -1 merkt, dass kein Vorschlag mehr kommt
	function effortChanged() {
		if (!(s.fin.rpe > 0)) s.fin.rpeSug = -1;
		persist();
	}
	/** `at`: Ende (ms); bei einer vergessenen Einheit die letzte Eingabe (L-G01), sonst jetzt. */
	function endTraining(at = Date.now()) {
		cancelPush(`${s.startedAt}|`, true);
		const c = s.clock;
		if (c.since) { c.acc += Math.max(0, (Math.max(at, c.since) - c.since) / 1000); c.since = null; }
		for (const it of items) if (it.type === 'timer') haltTimer(it, Math.min(at, Date.now()));
		s.rest = null;
		toasts.clear();
		s.ended = new Date(at).toISOString();
		// L-E20: Zusatzteile, die nie liefen, verschwinden still
		for (const id of [...(s.extra || [])]) if (removable(itemOf(id)) && !(num(s.fin.parts?.[id]?.minutes) > 0)) removeSection(id, false);
		initParts();
		// Vorschlag für die Anstrengung (Variante B, F): nur, solange nichts gewählt ist oder noch der alte Vorschlag steht
		if (s.fin.rpeSug !== -1 && (!(s.fin.rpe > 0) || s.fin.rpe === s.fin.rpeSug)) {
			const g = effortSuggestion(s.sets);
			s.fin.rpe = g || (s.fin.rpe === s.fin.rpeSug ? 0 : s.fin.rpe);
			s.fin.rpeSug = g;
		}
		openParts = {}; // alle Teile zugeklappt (N19), ein Teil ohne Gerät trägt „Gerät wählen“
		// Ausnahme: Lief ein Timer länger als geplant, steht die Rückfrage „20 statt 15 min?“ offen da.
		for (const x of sections) if (overOf(x.id)) openParts[x.id] = true;
		persist();
		if (s.hr) hrm.samples().then((l) => (hrSum = applyHr(l))).catch(() => {});
		menu = null;
		scrollTo({ top: 0 });
	}

	const localInput = (t) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
	/** Ende ändern (L-G01): zwischen Beginn und jetzt; die Dauer wandert mit. */
	function setEnd(v) {
		const t = Date.parse(v);
		if (!Number.isFinite(t)) return;
		const to = Math.min(Date.now(), Math.max(Date.parse(s.startedAt), t));
		s.clock.acc = Math.max(0, s.clock.acc + (to - Date.parse(s.ended)) / 1000);
		s.ended = new Date(to).toISOString();
		persist();
	}
	function resumeTraining() {
		s.ended = null;
		if (!s.clock.since) toggleClock();
		persist();
		menu = null;
	}

	function discard() {
		menu = null;
		cancelPush(`${s.startedAt}|`, true);
		cancelPush(uploadRef(s.startedAt));
		if (s.hr) hrm.stopRecording().catch(() => {});
		discardSession();
		goto('/');
	}

	/**
	 * B1 c, B2 d (Animationen M2): der erfasste Satz füllt sich vom Tipp-Punkt, das Häkchen zeichnet sich; ein gefeierter
	 * Bestwert (liveFeier) bekommt den Moment `bestwert` (Pokal, Glanz, Gold-Leuchten). Nach dem Rendern, weil der Knopf
	 * erst dann erfasst aussieht.
	 */
	async function setFx(it, i, e, feier) {
		await tick();
		const btn = mainEl?.querySelector(`.set[data-set="${CSS.escape(`${it.id}:${i}`)}"]`);
		if (!btn) return;
		fillFrom(btn, e);
		const icon = btn.querySelector('svg.setok');
		if (!btn.classList.contains('best')) drawIcon(icon, { delay: 120 });
		if (feier) moments.add({ kind: 'bestwert', play: () => recordShine(btn, icon), end: () => {} });
	}
	// Feiern live (Erfolge D2/J3): Verlauf bekannt, „Schulterwert steigt“ und Schalter „Erfolge zeigen“
	const statsKnown = $derived(!!statsData?.at);
	const riseBefore = $derived(!!shoulderRise(pastEntries));
	// Nur wenn noch nie geladen: im Studio mit schlechtem Empfang sonst kein Abruf beim Öffnen. Offline bleibt es leer.
	function fetchStatsIfMissing() {
		if (statsData?.at || !navigator.onLine) return;
		loadStatsData().then((d) => { if (!d.offline && d.at) statsData = d; }).catch(() => {});
	}

	// L-E08: Tipp auf einen späteren als den nächsten Satz fragt erst nach (Variante A, Bestätigungs-Sheet)
	let skipAsk = $state(null); // { it, i, from, text }
	const keepSkip = holder();
	const skipView = $derived(keepSkip(skipAsk));
	// Satzraster: geplante Sätze plus mit „+ Satz“ angehängte (L-E10, s.more je Item; sets_planned bleibt der Plan)
	const setCount = (it) => Math.max(it.sets + (Number(s.more?.[it.id]) || 0), setsOf(it).length);
	function addSet(it) {
		if (!s.more) s.more = {};
		s.more[it.id] = (Number(s.more[it.id]) || 0) + 1;
		persist();
	}
	function removeAdded(it) {
		if (!(Number(s.more?.[it.id]) > 0) || setCount(it) <= setsOf(it).length) return;
		s.more[it.id] -= 1;
		persist();
	}
	// L-E07/L-E41 (M-12): letztes Arbeitsgewicht (in dieser Einheit, sonst vom letzten Mal) und bisher meiste Wdh
	function suspectOf(it, rec) {
		const here = sessionSets(it.key).map((x) => x.set).filter((x) => isWork(x) && !x.check);
		const lastKg = Number(here.at(-1)?.kg) || Number((last[it.key] || []).filter(isWork).at(-1)?.kg) || 0;
		const maxReps = Math.max(0, ...history.filter((x) => x.key === it.key && isWork(x)).map((x) => Number(x.reps) || 0));
		const why = suspiciousSet(rec, { lastKg, maxReps, range: it.reps, loadRef: loadRefOf(exByKey[it.key] ?? it, it.tracking), tracking: it.tracking });
		return why ? { ...why, lastKg } : null;
	}
	function checkQuestion(it, x) {
		const unit = loadUnit(exByKey[it.key] ?? it, it.tracking);
		const k = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
		if (x.check === 'nokg') return 'Satz ohne Gewicht erfasst. Stimmt das?';
		if (x.check === 'reps') return `${x.reps}\u00a0Wdh, deutlich mehr als bisher. Stimmt das?`;
		const f = Number(x.checkLast) > 0 ? x.kg / x.checkLast : 0;
		const how = f >= 1.9 && f <= 2.1 ? 'doppelt so viel wie' : x.check === 'down' ? 'deutlich weniger als' : 'deutlich mehr als';
		return `${k(x.kg)}\u00a0${unit}, ${how} letztes Mal (${k(x.checkLast)}\u00a0${unit}). Stimmt das?`;
	}
	/** „Stimmt“: Satz gilt wie jeder andere (dann auch als Bestwert). */
	function confirmSet(it, i) {
		const x = s.sets[it.id]?.[i];
		if (!x) return;
		delete x.check;
		delete x.checkLast;
		persist();
	}
	const checkList = $derived(s ? items.filter((it) => it.type === 'sets').flatMap((it) => setsOf(it).map((x, i) => ({ it, i, x })).filter((y) => y.x.check)) : []);

	function tapSet(it, i, e, sure = false) {
		if (!s.sets[it.id]) s.sets[it.id] = [];
		const list = s.sets[it.id]; // erst nach der Zuweisung lesen, sonst rohes Array statt Proxy
		// Neuer Satz im Supersatz: die Reiterwahl gilt nicht mehr, die App zeigt die nächste Übung; Bearbeiten lässt sie stehen
		if (i >= list.length && cur?.group && grpView[cur.id]) delete grpView[cur.id];
		if (i < list.length) {
			editSet = { it, i, kind: 'work', kg: kgIn(list[i].kg), reps: String(list[i].reps), sec: String(list[i].seconds || ''), rpe: Number(list[i].rpe) || 0, failure: !!list[i].failure, err: '', check: list[i].check ? checkQuestion(it, list[i]) : '' };
			return;
		} else {
			if (it.tracking === 'time' && s.inputs[it.key]?.watch) toggleWatch(it);
			// laufende Einheit eines älteren Stands ohne Eintrag für diese Übung (EINHEIT-13): erst die Vorgabe anlegen und
			// zeigen; erfasst wird mit dem nächsten Tipp, nie mit Werten, die noch niemand gesehen hat
			if (!s.inputs[it.key]) { ensureInput(it.key, it.reps, it.tracking); persist(); return; }
			const rec = setFrom(it, input(it));
			if (!rec) return showToast(implausible(it), null);
			if (i > list.length && !sure) {
				const base = baseFor(it);
				const plan = base.length && varies(base, list.length, i) ? planRun(base, list.length, i, rec, it.tracking) : null;
				skipAsk = { it, i, from: list.length, rec, text: formatSet(rec, it.tracking), plan: plan && plan.map((x) => formatSet(x, it.tracking)) };
				return;
			}
			const recs = sure === 'plan' ? planRun(baseFor(it), list.length, i, rec, it.tracking) : null;
			const why = it.tracking === 'time' ? null : suspectOf(it, rec);
			// Bestwert gegen Verlauf und die früheren Sätze dieser Einheit; „zum ersten Mal“ gilt live nicht.
			// Ein auffälliger Satz wird nicht gefeiert, bis „Stimmt“ (M-12).
			const record = why ? null : liveRecord(it.key, rec, sessionSets(it.key).map((x) => x.set).filter((x) => !x.check), history, trackingFn);
			const before = list.length;
			// Satz 1 ohne Gewicht (leeres Feld) ist meist ein Versehen: sagen, wie man es ändert (E8, G)
			const noKg = it.tracking === 'weight_reps' && before === 0 && i === 0 && String(input(it).kg ?? '').trim() === '';
			const was = isDone(it); // ein Satz über die geplante Zahl hinaus beginnt keinen neuen Übergang
			// `at`: Zeit der Eingabe (vergessene Einheit, L-G01); der Upload übernimmt nur die bekannten Felder
			while (list.length <= i) list.push({ ...(recs ? recs[list.length - before] : rec), at: Date.now(), ...(why ? { check: why.kind, checkLast: why.lastKg } : {}) });
			// Regler folgt dem nächsten Satz (Sollwerte je Satz, 18. 12. 2026); Rückgängig stellt ihn wieder her
			const inp = s.inputs[it.key];
			const prevInp = inp ? { kg: inp.kg, reps: inp.reps } : null;
			// Nur, was letztes Mal je Satz verschieden war: gleiche Gewichte bzw. Wdh lassen den Regler wie bisher stehen
			const baseNow = baseFor(it);
			const nextT = it.tracking !== 'time' && inp && list.length < setCount(it) ? targetAt(baseNow, list, list.length, it.tracking) : null;
			if (nextT) {
				if (it.tracking !== 'bodyweight' && variesKg(baseNow)) inp.kg = kgIn(nextT.kg);
				if (variesReps(baseNow)) inp.reps = String(nextT.reps);
			}
			const feier = !!record && liveFeier({ show: showAchievements(progV), known: statsKnown, shoulderRise: riseBefore, locked: feierLocked(), avoid: avoidedKeys([it.key], catalog.exercises, coachV).size > 0 });
			// Haptik einmal: Bestwert (nur gefeiert, J3) bzw. Schritt fertig `success`, sonst `light`
			haptic(feier || (isDone(it) && stepDone(cur)) ? 'success' : 'light');
			rirAsk = it.tracking === 'time' ? null : { itemId: it.id, index: list.length - 1 };
			const undo = () => {
				s.sets[it.id].length = before;
				if (nextT && prevInp) Object.assign(s.inputs[it.key], prevInp);
				if (!was) celebrated.delete(steps[stepIndexOf(it)]?.id); // erneut erfasst = neuer Übergang
				clearRest();
			};
			// ohne Gewicht: „Ändern“ im Hinweis selbst, der Satz liegt dann oft unter Pausen-Panel und Hinweis (Review E8)
			// M-01 (L-E29): Rückgängig steht nach einem Satz bis zur nächsten Handlung, höchstens 30 s nach Uhrzeit
			const many = list.length - before;
			if (noKg) showToast('Satz 1 ohne Gewicht erfasst', undo, { label: 'Ändern', run: () => tapSet(it, 0) }, undefined, UNDO_SET_MS);
			else if (why) showToast(checkQuestion(it, list[i]), undo, { label: 'Ändern', run: () => tapSet(it, i) }, undefined, UNDO_SET_MS);
			else if (many > 1) showToast(`${shortName(it.name)}: Sätze ${before + 1}–${i + 1} erfasst`, undo, null, undefined, UNDO_SET_MS);
			// gefeiert spricht der Trainer (T1, kurz, mit Wert), sonst sachlich (Wording-Konzept, E3)
			else showToast(record ? (feier && recordLine(s.sid, recordValue(record), Object.values(s.sets).reduce((a, l) => a + l.length, 0))) || `Neuer Bestwert: ${recordValue(record)}` : setLine(it, i, rec), undo, null, feier ? 'record' : undefined, UNDO_SET_MS);
			setToastAt = toasts.current?.at ?? null;
			placeToast();
			setFx(it, i, e, feier);
			if (restDue(items.filter((x) => !skipped(x.block) && !dropped(x)), it, list.length, isDone)) {
				const next = nextAfterRest(items, it, isDone);
				// Text der Mitteilung gemerkt: ±15 s plant sie mit demselben Text neu (Korrektur A21)
				const body = next ? `Weiter mit ${shortName(next.name)}.` : 'Zeit für den nächsten Satz.';
				// L-E12: mit −15/+15 s gewählte Pause gilt für die weiteren Sätze dieser Übung (`of`: Übung mit der Pause)
				const sec = restOf(it, s.restSel);
				// Vor dem letzten Satz derselben Übung ein Trainersatz statt „Gleich: …“ (Vorrat „Letzter Satz“); nicht neben
				// einem gefeierten Bestwert (ein Trainersatz je Bildschirm, Regel 14) und nicht, wenn der Trainer schweigt
				const lastNo = next === it && setCount(it) >= 2 && setsOf(it).length === setCount(it) - 1 && !feier && voiceOn() ? items.filter((x) => x.type === 'sets').indexOf(it) : null;
				s.rest = { until: Date.now() + sec * 1000, total: sec, of: it.id, body, title: restTitle(restCount++), ...(next ? { next: `${shortName(next.name)} · Satz ${setsOf(next).length + 1}`, from: next.id } : {}), ...(lastNo != null ? { last: lastNo } : {}) };
				schedulePush('rest', restRef(), s.rest.until, { title: s.rest.title, body, url: '/einheit' });
			} else if (isDone(it)) startTransition(stepIndexOf(it), was, feier);
		}
		persist();
	}

	function summaryContext(entry, before) {
		const out = {};
		try {
			const prev = before.filter((e) => e.template && e.template === plan.tplId && new Date(e.started) < new Date(entry.session.started)).at(-1);
			if (prev && entry.session.kind === 'kraft') out.prevSets = prev.sets.filter(isWork).length;
			const nx = nextPlanned({ plan: readNotify().plan, list: routines(catalog.templates), now: new Date(entry.session.started), paused: pausedDays(progressField.get()) });
			if (nx) out.next = nextLine(nx); // L-T83: „Mi 08:00 · Ausdauer“, Tag nur einmal
		} catch { /* nur Zusatz: ohne Daten keine Zeile */ }
		return out;
	}

	// Lage für den Trainersatz bei „Einheit fertig“ (voice.js, Regel 2): erste Einheit und Tage seit der letzten nur mit
	// bekanntem Serverstand (sonst wüsste die App nicht, ob es wirklich die erste ist), `all` = nichts weggelassen (Regel 8)
	function voiceFacts(before, known, sets) {
		const t0 = Date.parse(s.startedAt);
		const last = Math.max(0, ...before.map((e) => Date.parse(e.started)).filter((t) => t < t0));
		return {
			sid: s.sid || String(s.startedAt),
			first: known && !last,
			gapDays: known && last ? Math.floor((t0 - last) / 864e5) : 0,
			all: items.every((it) => !skipped(it.block) && !dropped(it)),
			k: new Set(sets.filter(isWork).map((x) => x.key)).size
		};
	}

	// Hinweis nach einem Satz: Vergleich mit demselben Satz vom letzten Mal statt „Satz 1 erfasst“ (UX-Prüfung E14)
	function setLine(it, i, rec) {
		const prev = (last[it.key] || []).filter(isWork)[i];
		const cmp = setVsLast(rec, prev, it.tracking || 'weight_reps');
		return `${shortName(it.name)}: Satz ${i + 1}${cmp ? ` · ${cmp}` : ` von ${it.sets}`}`;
	}

	// Gleiche Grenzen wie beim Bearbeiten, damit Tippfehler nicht als Bestwert landen.
	const IMPLAUSIBLE = `Gewicht (0–${LIMIT.kg} kg) oder Wiederholungen (0–${LIMIT.reps}) prüfen`;
	const implausible = (it) => (it.tracking === 'time' ? `Sekunden (1–${LIMIT.seconds}) oder Zusatzgewicht prüfen` : it.tracking === 'bodyweight' ? `Wiederholungen (0–${LIMIT.reps}) prüfen` : IMPLAUSIBLE);
	/** Eingabe → Satz je Erfassungsart; null bei unplausiblen Werten. Zeit: reps 0, kg = Zusatzgewicht. */
	function setFrom(it, v) {
		if (it.tracking === 'time') {
			const seconds = Math.round(num(v.sec));
			const kg = v.addKg ? num(v.kg) : 0;
			return validSeconds(seconds) && validKg(kg) ? { kg, reps: 0, seconds } : null;
		}
		const reps = Math.round(num(v.reps));
		if (it.tracking === 'bodyweight') return validReps(reps) ? { kg: 0, reps } : null;
		return validKg(num(v.kg)) && validReps(reps) ? { kg: num(v.kg), reps } : null;
	}
	function showToast(text, undo, action = null, tone = undefined, ms = undefined) {
		toastTop = null;
		toasts.show(text, undo, { action, tone, ms });
	}
	// Hinweis nach einem erfassten Satz (M-01): die nächste Handlung schließt ihn
	let setToastAt = null;
	/**
	 * Jeder Tipp in der Einheit ist „die nächste Handlung“ (Capture, vor dem Knopf): beendet den Zustand „vorbei“ der
	 * Pause (M-02) und schließt den Satz-Hinweis (M-01). Ohne Nebenwirkung: der Tipp erreicht seinen Knopf trotzdem.
	 * Ausgenommen sind Tipps im Hinweis selbst (Rückgängig) und im Pausen-Panel (eigene Knöpfe).
	 */
	function onTapCapture(e) {
		if (!s || s.ended || summary) return;
		const t = e.target;
		if (t?.closest?.('[data-undo-toast]')) return;
		// Nur Nachsehen (Sheet öffnen, im Sheet tippen) und die Pause stellen sind keine Handlung am Satz: Rückgängig bleibt
		// sichtbar (nie verstecken)
		const look = t?.closest?.('[aria-haspopup="dialog"], [role="dialog"], [data-slot="sheet-content"], .rest');
		if (!look && toasts.current && setToastAt != null && toasts.current.at === setToastAt) { toasts.dismiss(); setToastAt = null; }
		if (restOver && !t?.closest?.('.rest button')) { s.rest = null; persist(); }
	}
	// Liegt der nächste Satz („antippen“) dort, wo der Hinweis unten erscheint (kompakte Karte: Satzraster der zweiten
	// Übung am unteren Rand), steht der Hinweis oben unter der Kopfzeile statt über dem Satz (Review E8, G).
	async function placeToast() {
		await tick();
		const n = mainEl?.querySelector('.set.next');
		if (!n) return;
		// Der nächste Tipp liegt unter der Schrittleiste bzw. dem Pausen-Panel (Supersatz, kleine Höhe): heranholen
		// (scroll-margin über --reveal-bottom; UX-Prüfung E1)
		const navTop = document.querySelector('.stepnav')?.getBoundingClientRect().top ?? innerHeight;
		if (n.getBoundingClientRect().bottom > navTop) n.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
		if (!toast || s.rest) return;
		const r = n.getBoundingClientRect();
		const low = innerHeight - TOAST_BOTTOM;
		if (r.bottom > low - TOAST_H - 8) toastTop = Math.round(document.querySelector('header.bar')?.getBoundingClientRect().bottom ?? 0) + 8;
	}
	function actToast() {
		const a = toast?.action;
		closeToast();
		a?.run();
	}
	// Ein neues Sheet mit eigener Aktion unten: der Hinweis des letzten Satzes läge sonst über „Erfassen“/„Übernehmen“
	function closeToast() {
		toasts.clear();
	}
	function undoToast() {
		toasts.undo();
		persist();
	}

	function stepEdit(field, dir) {
		const v = Math.max(0, num(editSet[field]) + dir * stepFor(editSet.it.key, field));
		editSet[field] = field === 'kg' ? kgIn(v) : String(Math.round(v * 100) / 100);
		editSet.err = '';
	}
	function saveEdit() {
		const { it, i, kind } = editSet;
		const rec = setFrom(it, { ...editSet, addKg: true });
		if (!rec) { editSet.err = implausible(it); return; }
		if (kind === 'warm') Object.assign(s.warm[warmId(it)][i], { kg: rec.kg, reps: rec.reps });
		else {
			// an Ort und Stelle ändern: Drop-Sätze des Satzes bleiben erhalten
			const effort = it.tracking === 'time' ? { rpe: 0, failure: false } : { rpe: editSet.rpe, failure: editSet.failure };
			Object.assign(s.sets[it.id][i], rec, effort);
		}
		persist();
		editSet = null;
	}
	// Löschen ohne Rückfrage, aber mit Rückgängig wie beim Erfassen (UX-Prüfung E7)
	function deleteEdit() {
		const { it, i, kind } = editSet;
		const key = kind === 'warm' ? warmId(it) : it.id;
		const [gone] = (kind === 'warm' ? s.warm[key] : s.sets[key]).splice(i, 1);
		persist();
		editSet = null;
		showToast(`${shortName(it.name)}: ${kind === 'warm' ? 'Aufwärmsatz' : `Satz ${i + 1}`} gelöscht`, () => {
			const list = kind === 'warm' ? s.warm[key] : s.sets[key];
			if (list && gone) list.splice(i, 0, gone);
			persist();
		});
	}

	// Bestwert live: Arbeitssätze aller Items einer Übung in Plan-Reihenfolge (Drops hängen am Satz und zählen nicht).
	const trackingFn = (key) => items.find((x) => x.type === 'sets' && x.key === key)?.tracking || trackingOf(exByKey[key]);
	const sessionSets = (key) => items.filter((x) => x.type === 'sets' && x.key === key).flatMap((x) => setsOf(x).map((set, i) => ({ itemId: x.id, i, set })));
	// Je Übung trägt genau ein Satz den Pokal: der mit dem besten neuen Wert (abgeleitet, wandert mit Rückgängig/Ändern).
	const recordMarks = $derived.by(() => {
		const out = {};
		if (!s) return out;
		for (const key of new Set(items.filter((x) => x.type === 'sets').map((x) => x.key))) {
			const list = sessionSets(key);
			if (!list.length) continue;
			// Auffällige Sätze ohne „Stimmt“ zählen nicht als Bestwert (M-12); Index bleibt erhalten
			const idx = recordSetIndex(key, list.map((x) => (x.set.check ? { ...x.set, kg: 0, reps: 0, seconds: 0 } : x.set)), history, trackingFn);
			if (idx >= 0) out[`${list[idx].itemId}:${list[idx].i}`] = true;
		}
		return out;
	});

	// Reserve je Satz (RIR): Auswahl unter dem Raster speichern und die Zeile schließen.
	const askable = (it) => {
		const x = rirAsk?.itemId === it.id ? setsOf(it)[rirAsk.index] : null;
		return !!x && !(Number(x.rpe) > 0) && !x.failure;
	};
	function pickRir(it, index, v) {
		Object.assign(s.sets[it.id][index], v);
		rirAsk = null;
		persist();
	}

	// Aufwärmsätze (nur Gewicht × Wdh, ab 20 kg): Vorschläge anlegen, antippen erfasst. Keine Pause, kein RIR.
	// Aufwärmsätze gehören zur Übung, an der sie gemacht wurden: nach dem Tauschen eigene Liste je Item und Übung
	// (`<itemId>|<key>`), zurückgetauscht ist die alte wieder da; gespeichert wird jede unter ihrer Übung.
	const warmId = (it) => (it.swappedFrom ? `${it.id}|${it.key}` : it.id);
	const warmOf = (it) => s.warm?.[warmId(it)] || [];
	const setupOf = (key) => plateSetup(key, plateCfg);
	// Aufwärmsätze: Scheiben → nächstes erreichbares Gewicht darunter; sonst Raster des kleinsten Schritts der Übung
	const snapFor = (key) => {
		const setup = setupOf(key);
		if (setup) return (kg) => snapDown(kg, setup, plateCfg.avail);
		const st = stepOf(key);
		return (raw) => Math.max(st, Math.round(raw / st) * st);
	};
	const warmPlan = (it, inp) => (it.tracking === 'weight_reps' && !setsOf(it).length && !warmOf(it).length ? warmupSets(num(inp.kg), snapFor(it.key)) : []);
	function addWarmups(it) {
		if (!s.warm) s.warm = {};
		s.warm[warmId(it)] = warmPlan(it, s.inputs[it.key]).map((w) => ({ ...w, done: false }));
		persist();
	}
	function tapWarm(it, i) {
		const w = warmOf(it)[i];
		if (w.done) {
			editSet = { it, i, kind: 'warm', kg: kgIn(w.kg), reps: String(w.reps), sec: '', rpe: 0, failure: false, err: '' };
			return;
		}
		w.done = true;
		rirAsk = null;
		haptic('light');
		showToast('Aufwärmsatz erfasst', () => { const x = s.warm?.[warmId(it)]?.[i]; if (x) x.done = false; });
		persist();
	}
	function removeWarmups(it) {
		s.warm[warmId(it)] = warmOf(it).filter((w) => w.done);
		persist();
	}

	// Drop-Satz: hängt am letzten Arbeitssatz (s.sets[id][i].drops), zählt nur zum Volumen, keine Pause.
	function dropStart(it) {
		const i = setsOf(it).length - 1;
		const w = setsOf(it)[i];
		const assisted = it.tracking === 'assisted';
		const step = stepOf(it.key);
		// Scheiben nur bei Gewicht × Wdh: nächstes erreichbares Gewicht darunter; sonst relativ im Schritt der Übung (dropLoad)
		const setup = assisted ? null : setupOf(it.key);
		const snap = setup ? (kg) => snapDown(kg, setup, plateCfg.avail) : null;
		return { i, kg: kgIn(dropLoad(w.kg, { assisted, step, snap })), reps: String(w.reps), assisted, step };
	}
	function editDrop(it, i, j) {
		const d = s.sets[it.id][i].drops[j];
		editSet = null;
		dropFor = { it, i, j, title: `Drop-Satz\u00a0${j + 1} ändern`, name: it.name, kg: kgIn(d.kg), reps: String(d.reps), failure: !!d.failure, label: dropLabel(exByKey[it.key] ?? it, it.tracking), step: stepOf(it.key), edit: true };
	}
	function saveDrop(v) {
		const { it, i, j, edit } = dropFor;
		const w = s.sets[it.id][i];
		if (!w.drops) w.drops = [];
		const drops = w.drops; // erst nach der Zuweisung lesen (Proxy)
		const d = { kg: v.kg, reps: v.reps, ...(v.failure ? { failure: true } : {}) };
		if (edit) drops[j] = d;
		else {
			drops.push(d);
			rirAsk = null;
			haptic('light');
			showToast('Drop-Satz erfasst', () => s.sets[it.id]?.[i]?.drops?.pop());
		}
		persist();
		dropFor = null;
	}
	function deleteDrop(it, i, j) {
		const [gone] = s.sets[it.id][i].drops.splice(j, 1);
		persist();
		if (dropFor?.edit) dropFor = null;
		showToast(`${shortName(it.name)}: Drop-Satz gelöscht`, () => {
			const set = s.sets[it.id]?.[i];
			if (set && gone) { set.drops.splice(j, 0, gone); persist(); }
		});
	}
	const dropLine = (x, tracking) => (x.drops.length === 1 ? `+ Drop ${dropText(x.drops[0], tracking)}` : `+ ${x.drops.length} Drops`);

	// Scheibenrechner (nur Gewicht × Wdh, je Übung eingerichtet)
	function plateLabel(it, inp) {
		const setup = setupOf(it.key);
		const kg = num(inp.kg);
		if (!(kg > 0)) return 'Scheiben';
		const r = loadFor(kg, setup, plateCfg.avail);
		if (!r.exact) return `${kgIn(kg)}\u00a0kg nicht genau – Scheiben`;
		if (!r.perSide.length) return 'Ohne Scheiben';
		if (perDumbbell(it)) return `An jedem Ende ${perSideText(r.perSide)}`;
		return `${setup.sides === 1 ? 'Scheiben' : 'Je Seite'} ${perSideText(r.perSide)}`;
	}
	// L-E06: bei Kurzhanteln rechnet der Scheibenrechner je Hantel („an jedem Ende“, Griff statt Stange)
	const perDumbbell = (it) => loadRefOf(exByKey[it.key] ?? it, it.tracking) === 'per_dumbbell';
	// Detail der Zeile „Scheiben“ im ⋯: klein beginnend, ohne doppeltes „Scheiben“ (ohne Gewicht „kein Gewicht“)
	const plateDetail = (t) => { const d = t.replace(/ – Scheiben$/, '').replace(/^Scheiben$/, 'kein Gewicht'); return d.charAt(0).toLowerCase() + d.slice(1); };
	function openPlates(it) {
		closeToast();
		plateFor = { it, name: it.name, kg: s.inputs[it.key]?.kg ?? '', setup: setupOf(it.key), dumbbell: perDumbbell(it) };
	}
	function applyPlates(kg) {
		s.inputs[plateFor.it.key].kg = kgIn(kg);
		persist();
		plateFor = null;
	}
	/** Pause verlängern oder kürzen (±15 s); Mitteilung wird neu geplant. */
	function adjustRest(sec) {
		if (!s.rest) return;
		s.rest.until = Math.max(Date.now() + 1000, s.rest.until + sec * 1000);
		s.rest.total = Math.max(1, s.rest.total + sec);
		if (s.rest.of && !s.rest.step) {
			if (!s.restSel) s.restSel = {};
			s.restSel[s.rest.of] = s.rest.total;
		}
		persist();
		schedulePush('rest', restRef(), s.rest.until, { title: s.rest.title || restTitle(), body: s.rest.body || (s.rest.step && s.rest.next ? `Weiter mit ${s.rest.next}.` : 'Zeit für den nächsten Satz.'), url: '/einheit' });
	}

	/**
	 * B3 d (Animationen M2): der Pausenbalken läuft linear über scaleX (Web Animation bis zum Ende, ±15 s startet neu);
	 * REST_END_MS vor dem Ende wechselt das Panel auf --primary (Zeile „Gleich: …“ bleibt) und leuchtet einmal (Moment `pause`).
	 * Wie Ton und Haptik nur für ein gerade erreichtes Ende (endFresh, sichtbare Seite). Reduziert: Balken springt je
	 * Takt, Farbe und Text wechseln ohne Leuchten.
	 */
	let rbEl = $state(null);
	let restPanel = $state(null);
	let restEnding = $state(false);
	$effect(() => {
		const until = s?.rest?.until;
		const total = s?.rest?.total;
		restEnding = false;
		if (!until || !total) return;
		const left = until - Date.now();
		const anim = rbEl && left > 0 && !reducedMotion()
			? play(rbEl, [{ transform: `scaleX(${Math.min(1, left / (total * 1000))})` }, { transform: 'scaleX(0)' }], { duration: left, easing: 'linear' })
			: null;
		const at = until - REST_END_MS;
		const t = setTimeout(() => {
			if (document.hidden || !endFresh((Date.now() - at) / 1000) || s?.rest?.until !== until) return;
			restEnding = true;
			moments.add({ kind: 'pause', play: () => { if (!restPanel || reducedMotion()) return 0; glowOnce(restPanel, { ms: REST_END_MS }); return REST_END_MS; }, end: () => {} });
		}, Math.max(0, at - Date.now()));
		return () => { clearTimeout(t); anim?.cancel(); };
	});

	/** „Weiter“ im Pausen-Panel: Pause beenden; nach einer Übergangs-Pause gleich zum nächsten Schritt. */
	function skipRest() {
		const id = s.rest?.step;
		clearRest();
		const i = id ? steps.findIndex((st) => st.id === id) : -1;
		if (i >= 0 && i !== stepIdx) go(i);
	}

	function toggleTimer(it) {
		if (!s.timers[it.id]) s.timers[it.id] = { left: secOf(it), since: null };
		const t = s.timers[it.id];
		if (t.since) {
			haltTimer(it);
			cancelTimerPush(it);
		} else {
			// Abgelaufen: „Weiter“ zählt in der Überzeit weiter, die Sollzeit bleibt (früher: Dauer verdoppelt, Korrektur A11).
			// Am Höchstwert bleibt es beim Ende (Knopf gesperrt mit Hinweis).
			if (ranSec(it, Date.now()) >= MAX_SECONDS) return;
			if (t.left <= 0) t.over = true; // das Ende ist schon gemeldet
			durOpen[it.id] = false; // „Anpassen“ gibt es nur am stehenden Timer
			t.since = Date.now();
			t.runs = [...(t.runs || []), [t.since, null]];
			if (t.left > 0) scheduleTimer(it);
		}
		persist();
	}
	const timerName = (it) => (it.extra ? sectionLabel(it.id) : blocks.find((b) => b.id === it.block)?.name ?? shortName(it.name));
	const timerSpeech = (it) => timerSpeechText(timerName(it));
	function scheduleTimer(it) {
		const t = s.timers[it.id];
		const name = timerName(it);
		schedulePush('timer', timerRef(it), t.since + t.left * 1000, timerMessage(name, timerCount++));
		// Hinweise auch bei gesperrtem Handy: nur Halbzeit und noch 3 min als Mitteilung (Lukas 19. 12. 2026), immer ohne Werte
		// und ohne Puls (E6, Regel 11). Erst die alten stornieren, dann planen (sonst storniert ein spät ankommendes Storno die
		// neuen); nur noch kommende Marken.
		if (!hintTimer(it)) return;
		const since = t.since;
		Promise.resolve(cancelPush(`${timerRef(it)}|h`, true)).then(() => {
			const cur = s?.timers?.[it.id];
			if (!cur || cur.since !== since || !hintTimer(it)) return;
			const total = secOf(it), rest = timerLeft(cur, Date.now());
			for (const m of hintMarks(total)) {
				if (!countdownPushes(m) || !(rest > m.at)) continue;
				const h = cdText(it, m, { left: m.at, ran: total - m.at, plain: true });
				schedulePush('timer', `${timerRef(it)}|h${Math.round(m.at)}`, Date.now() + (rest - m.at) * 1000, countdownMessage(m.spot, m.at, h));
			}
		});
	}
	function cancelTimerPush(it) {
		cancelPush(timerRef(it));
		if (hintTimer(it)) cancelPush(`${timerRef(it)}|h`, true);
	}
	// Countdown-Hinweise (Lukas 18. 12. 2026): nur am Ausdauer-Timer ab 5 min und nur, wenn der Trainer spricht (Regel 1)
	const hintTimer = (it) => zone2Block(it) && secOf(it) >= HINT_MIN_SEC && voiceOn();
	// Nummer des Timers unter den Ausdauer-Timern: je Stelle kein Satz zweimal in einer Einheit (Wechselregel 6)
	const hintOrdinal = (it) => Math.max(0, items.filter((x) => x.type === 'timer' && zone2Block(x)).findIndex((x) => x.id === it.id));
	const midBefore = (it) => {
		const list = items.filter((x) => x.type === 'timer' && zone2Block(x));
		return list.slice(0, Math.max(0, list.findIndex((x) => x.id === it.id))).reduce((a, x) => a + hintMarks(secOf(x)).filter((m) => m.spot === 'mid').length, 0);
	};
	/** Text eines Hinweises; `plain`: ohne Werte (Mitteilung im Hintergrund, Werte stehen beim Planen noch nicht fest). */
	function cdText(it, m, { left, ran, plain = false }) {
		const p = s.fin.parts[it.id] || {};
		const bpm = plain ? null : liveBpm, zone = bpm ? liveZone : null;
		// Zwischenstände zählen über alle Ausdauer-Timer der Einheit weiter, damit kein Satz zweimal kommt
		const i = m.spot === 'mid' ? midBefore(it) + (m.k || 0) : hintOrdinal(it);
		return countdownHint(m.spot, { sid: s.sid, i, n: Math.round(left / 60), m: Math.round(ran / 60), t: Math.round(secOf(it) / 60), km: plain ? null : kmFromSpeed(p.speed_kmh, ran), bpm, zone });
	}
	// Angezeigter Hinweis je Timer: { spot, big, title, sub, until, n }; „Letzte Minute“ bleibt bis 0, „Ziel geschafft“
	// in der Überzeit (Lukas 18. 12. 2026), die anderen 4 s
	let cdHint = $state({});
	const HINT_SHOW_MS = 4000;
	function showHint(it, m, { left, ran }) {
		const h = cdText(it, m, { left, ran });
		if (!h) return null;
		const sticky = m.spot === 'one' || m.spot === 'done';
		cdHint[it.id] = { spot: m.spot, big: h.big, title: h.title, sub: h.sub, until: sticky ? Infinity : Date.now() + HINT_SHOW_MS, n: (cdHint[it.id]?.n || 0) + 1 };
		return h;
	}
	const hintShown = (it, left, over) => {
		const h = cdHint[it.id];
		if (!h || !(now < h.until)) return null;
		if (h.spot === 'done') return over >= 0 && left <= 0 && !!timer(it).since ? h : null;
		if (h.spot === 'one') return left > 0 && left <= 60 && !!timer(it).since ? h : null;
		return left > 0 ? h : null;
	};
	// Stufe des Rings (countdown.js): 1 Orange, 2 Gelb, 3 Grün, 0 fertig
	const stageOf = (it, left) => countStage(countPlan('timer', secOf(it)), left);

	/** „Noch etwas dranhängen?“: 5 min ab jetzt (die Überzeit zählt schon zum neuen Soll), auf volle Minuten gerundet. */
	const askMore = (it) => adjustDur(it, Math.ceil(Math.max(0, ranSec(it) - secOf(it)) / 60) + 5);
	/** Dauer eines Timers frei ändern (±min); ein laufender Timer behält die bereits gelaufene Zeit. */
	function adjustDur(it, min) {
		const before = secOf(it);
		const t = s.timers[it.id];
		const ran = timerRan(t, before, Date.now());
		// Nie unter die schon gelaufene Zeit kürzen; in der Überzeit bleibt die Sollzeit die Untergrenze.
		const next = Math.max(clampSeconds(before + min * 60), Math.min(before, Math.ceil(ran / 60) * 60) || 60);
		if (!s.dur) s.dur = {};
		s.dur[it.id] = next;
		if (t) {
			t.left += next - before;
			if (t.left > 0) t.over = false; // wieder Restzeit: das Ende meldet sich neu
			if (t.since && t.left > 0) scheduleTimer(it);
		}
		if (s.checks[it.id] && next > before) s.checks[it.id] = false;
		persist();
	}

	// Laufzeiten der Timer (Aufwärmen, Zone 2) für den Ø-Puls je Teil.
	function closeRun(t, at) {
		const r = t.runs?.at(-1);
		if (r && r[1] == null) r[1] = at;
	}
	function partRanges(x, endMs) {
		const start = Date.parse(s.startedAt);
		const sec = (ms) => (ms - start) / 1000;
		const runs = s.timers[x.id]?.runs || [];
		if (runs.length) return runs.map(([a, b]) => [sec(a), sec(b ?? endMs)]);
		// Ohne Timer nach der Rolle: Aufwärmen am Anfang, Cool-down am Ende, Hauptteile nacheinander davor.
		const parts = sections.filter((y) => !skipped(y.block)).map((y) => ({ id: y.id, role: y.role, minutes: partMinutes(y.id) }));
		const w = partWindows(parts, sec(endMs))[x.id];
		return w ? [w] : [];
	}
	function applyHr(list) {
		const endMs = Date.parse(s.ended || new Date().toISOString());
		const series = hrm.binSeries(list, Date.parse(s.startedAt), endMs);
		const st = hrm.seriesStats(series);
		if (!st) return null;
		for (const x of sections) {
			const p = s.fin.parts?.[x.id];
			if (!p || p.avg_hr !== '' || skipped(x.block)) continue;
			const avg = hrm.rangesAvg(series, partRanges(x, endMs));
			if (avg) p.avg_hr = String(avg);
		}
		persist();
		return { series, ...st, zones: hrm.zoneMinutes(series, zones) };
	}

	function toggleCheck(it, e) {
		const btn = e?.currentTarget;
		const i = stepIndexOf(it);
		const was = stepDone(steps[i]); // z. B. „Erledigt“ an einem schon abgelaufenen Timer
		s.checks[it.id] = !s.checks[it.id];
		if (it.type === 'timer' && s.checks[it.id]) {
			cancelTimerPush(it);
			// Ein abgehakter Timer läuft nicht weiter, sonst meldet sich sein Ende später noch einmal
			haltTimer(it);
		}
		if (s.checks[it.id]) {
			startTransition(i, was, false, btn);
			// E1 b: Haken zeichnet sich (reduziert sofort da)
			tick().then(() => drawIcon(btn?.querySelector('svg')));
		} else if (was && !stepDone(steps[i])) {
			// Haken wieder weg: die Übergangspause dieses Schritts meldet sonst weiter „Geschafft“ (Prüfung 14. 12. 2026, E3)
			// Nur die eigene Übergangspause zurücknehmen; eine laufende Satzpause bleibt, und der erneute Haken startet keine neue
			if (s.rest?.done && s.rest.done === titleOf(steps[i])) {
				celebrated.delete(steps[i].id);
				clearRest();
			} else if (!(restLeft > 0)) celebrated.delete(steps[i].id);
		}
		persist();
	}

	function timerMinutes(it) {
		if (!it) return 0;
		let sec = s.timers[it.id] ? ranSec(it) : s.checks[it.id] ? secOf(it) : 0;
		// L-E19: Überzeit unter 1 min zählt beim Aufwärmen nicht mit (G); die Sollzeit gilt
		if (roleOf(it) === 'warm' && sec > secOf(it) && sec - secOf(it) < 60) sec = secOf(it);
		return Math.round(sec / 60);
	}
	const loggedSets = $derived(s ? Object.values(s.sets).reduce((a, l) => a + l.length, 0) : 0);
	// Abschluss (N19): Kennzahlenzeile „64 min · 21/21 Sätze · Ausdauer 20 min“, Notiz als Akkordeon, feste Leiste
	const plannedSets = $derived(s ? items.filter((it) => it.type === 'sets' && !skipped(it.block) && !dropped(it)).reduce((a, it) => a + it.sets, 0) : 0);
	const finKpis = $derived.by(() => {
		if (!s?.ended) return [];
		const z2 = Math.round(sections.filter((x) => !skipped(x.block)).reduce((a, x) => a + partMinutes(x.id), 0)); // Ausdauer: alle Cardio-Teile
		const min = Math.round(elapsed / 60);
		return [
			min < 1 ? '< 1\u00a0min' : `${min}\u00a0min`,
			...(plannedSets ? [`${loggedSets}/${plannedSets} Sätze`] : loggedSets ? [`${loggedSets} ${loggedSets === 1 ? 'Satz' : 'Sätze'}`] : []),
			...(z2 > 0 ? [`Ausdauer ${z2}\u00a0min`] : []) // wie die Zusammenfassung: keine „Ausdauer 0 min“ ohne Soll (Korrektur B2, B24)
		];
	});
	let noteOpen = $state(false);
	const noteTeaser = $derived(s ? [...(freeBlocks && !freeSaved ? ['Als Routine speichern'] : []), `Notiz:\u00a0${s.fin.note?.trim() || 'keine'}`].join(' · ') : '');


	// Nie mit gesperrtem „Einheit speichern“ hängen bleiben (A5): jeder Ausgang gibt den Knopf wieder frei.
	async function finish() {
		if (saving) return;
		try {
			await saveFinished();
		} catch {
			if (!summary) saveError ||= 'Nicht gespeichert – bitte noch einmal versuchen.';
		} finally {
			saving = false;
		}
	}

	async function saveFinished() {
		saving = true;
		// je Item: erfasste Aufwärmsätze, dann je Arbeitssatz der Satz und direkt danach seine Drops; set_no fortlaufend
		const sets = [];
		for (const it of items.filter((x) => x.type === 'sets')) {
			const n = {};
			const add = (key, x, type) => sets.push({ key, set_no: (n[key] = (n[key] || 0) + 1), kg: x.kg, reps: x.reps, ...(x.seconds ? { seconds: x.seconds } : {}), type, failure: type !== 'warmup' && !!x.failure, rpe: type ? 0 : Number(x.rpe) || 0, ...(!type && x.check ? { unsure: true } : {}) });
			// Aufwärmsätze an einer vorher getauschten Übung („Gerät besetzt?“ nach dem Aufwärmen) bleiben bei ihr.
			for (const [id, list] of Object.entries(s.warm || {})) {
				const key = id === it.id ? (it.swappedFrom ?? it).key : id.startsWith(`${it.id}|`) ? id.slice(it.id.length + 1) : null;
				if (key && id !== warmId(it)) for (const w of list.filter((w) => w.done)) add(key, w, 'warmup');
			}
			for (const w of warmOf(it).filter((w) => w.done)) add(it.key, w, 'warmup');
			for (const x of setsOf(it)) {
				add(it.key, x, '');
				for (const d of x.drops || []) add(it.key, d, 'drop');
			}
		}
		// L-E06: bei Kurzhanteln zählen beide Hanteln
		const volume = sets.filter(countsToVolume).reduce((a, x) => a + x.kg * x.reps * volumeFactor(loadRefOf(exByKey[x.key] ?? {})), 0);
		initParts();
		const cardio = [];
		const lastDev = {};
		const used = [];
		for (const x of sections) {
			const p = s.fin.parts[x.id];
			const minutes = skipped(x.block) ? 0 : partMinutes(x.id);
			if (!(minutes > 0)) continue;
			cardio.push({ phase: x.phase, role: x.role, device: p.device, minutes, ...cardioDetails(p.device, p) });
			used.push(x.id);
		}
		// Zuletzt gewählt: Hauptteil → cardio, Aufwärmen (sonst Cool-down) → warm; fehlende Teile behalten den alten Wert.
		const firstDev = (role) => cardio.find((c) => c.role === role && c.device)?.device;
		for (const [k, v] of [['warm', firstDev('warm') || firstDev('cool')], ['cardio', firstDev('main')]]) if (v) lastDev[k] = v;
		try { localStorage.setItem(CARDIO_LAST, JSON.stringify({ ...(JSON.parse(localStorage.getItem(CARDIO_LAST)) || {}), ...lastDev })); } catch { /* voll */ }
		let hrData = {};
		if (s.hr) {
			// Erst lesen, gestoppt wird nach dem Ablegen: Scheitert es (Speicher voll, A5), läuft die Aufzeichnung weiter,
			// auch nach „Zurück“ ins Training, und ein zweiter Versuch hat alle Werte.
			const sum = applyHr(await hrm.samplesWithin());
			if (sum) {
				hrData = { hr_avg: sum.avg, hr_max: sum.max, hr_series: sum.series, hr_source: 'gurt' };
				hrm.rememberSeenMax(sum.max);
			}
			cardio.forEach((c, i) => { const p = s.fin.parts[used[i]]; Object.assign(c, cardioDetails(p.device, p)); });
		}
		// Kennung der laufenden Einheit (Lukas 24. 12. 2026): Ein zweiter Tipp nach einem Fehler (SYNC-07) und ein zweites
		// Gerät, das dieselbe Einheit ohne Netz beendet, legen sie unter derselben Kennung ab; der Server nimmt sie einmal.
		if (!s.sid) persist({ touch: false });
		const clientId = s.sid || newClientId(s.startedAt);
		const trace = planTrace($state.snapshot(s));
		const entry = {
			client_id: clientId,
			tplKey: plan.tplKey,
			tplId: plan.tplId,
			session: {
				title: plan.name,
				// Ohne Arbeitssatz zählt eine Kraft-Einheit nicht als Kraft (Entscheidung Lukas, 14. 12. 2026; UX-Prüfung E5)
				kind: plan.kind === 'kraft' && !sets.some(isWork) ? 'ausdauer' : plan.kind,
				phase: '',
				started: s.startedAt,
				ended: s.ended || new Date().toISOString(),
				duration_min: Math.min(LIMIT.minutes, Math.round(elapsed / 60)),
				volume_kg: Math.round(volume),
				rpe: Number(s.fin.rpe) || 0,
				sets_planned: items.filter((it) => it.type === 'sets' && !skipped(it.block) && !dropped(it)).reduce((a, it) => a + it.sets, 0),
				shoulder: s.fin.shoulder == null ? 0 : Math.round(num(s.fin.shoulder)),
				shoulder_none: s.fin.shoulder == null,
				note: String(s.fin.note).slice(0, 1000),
				prep_done: items.filter((it) => it.type === 'check' && s.checks[it.id]).map((it) => it.key),
				...hrData,
				...(trace ? { plan_trace: trace } : {})
			},
			sets,
			cardio
		};
		const trackingByKey = Object.fromEntries(items.filter((it) => it.type === 'sets').map((it) => [it.key, it.tracking]));
		const profile = profileValues(readProfile());
		const tracking = (key) => trackingByKey[key] || trackingOf(exByKey[key]);
		// Erst ablegen, dann Zusammenfassung, Meilensteine und Verwerfen der laufenden Einheit: Ist der Speicher voll,
		// bleibt die Einheit stehen und die Meldung steht an der Leiste, statt dass „Einheit speichern“ grau hängt (A5).
		try {
			enqueue(entry);
		} catch (e) {
			saveError = e?.code === 'full' ? FULL_TEXT : 'Nicht gespeichert – bitte noch einmal versuchen.';
			return;
		}
		saveError = '';
		nextPhotoTurn();
		if (s.hr) hrm.stopRecording().catch(() => {});
		// Die Einheit liegt ab hier in der Outbox. Scheitert das Rechnen der Zusammenfassung (z. B. an einem beschädigten
		// Verlauf im Speicher), zeigt die Seite die Kerndaten, statt „Nicht gespeichert“ zu melden (EINHEIT-02).
		const core = {
			client_id: clientId,
			name: plan.name,
			kind: plan.kind,
			started: s.startedAt,
			duration_min: entry.session.duration_min,
			sets: sets.filter(isWork).length,
			setsPlanned: entry.session.sets_planned,
			zone2: cardio.reduce((a, c) => a + c.minutes, 0), // Ausdauer: alle Cardio-Teile (ein Topf)
			brisk: cardio.filter(isBriskCardio).reduce((a, c) => a + c.minutes, 0), // zügig: zählt fürs Soll doppelt (brisk.js)
			kcal: null,
			hr: entry.session.hr_avg ? { avg: entry.session.hr_avg, max: entry.session.hr_max } : null,
			records: [],
			cardioRecords: []
		};
		let sum = core;
		try {
			const cache = cachedStatsData();
			const known = [...readOutbox().filter((o) => o.client_id !== clientId), ...recentUploads(readUploaded(), cache.at)];
			const before = buildEntries(cache, known, catalog);
			sum = {
				...core,
				// Dieselben Eingaben wie Verlauf und Apple Health: gespeicherte Art und Vorbereitungs-Haken (GEGEN-05)
				kcal: sessionEnergy({ kind: entry.session.kind, duration_min: entry.session.duration_min, prep_done: entry.session.prep_done, cardio }, profile)?.active ?? null,
				records: findRecords(sets, before.flatMap((e) => e.sets), tracking).map((r) => ({ ...r, name: exByKey[r.key]?.name || r.key, prevDate: prevBestDate(r, before), tracking: tracking(r.key) })),
				cardioRecords: findCardioRecords(partsOf(cardio, s.startedAt), cardioParts(before)).slice(0, 3),
				cardioFeedback: cardioFeedback(partsOf(cardio, s.startedAt, plan.kind), cardioParts(before), { quiet: nudgeQuiet() || Number(entry.session.shoulder) >= 4 }),
				...(plan.budget ? { budget: { minutes: plan.budget.to, from: plan.budget.from, wanted: plan.budget.minutes, ...(plan.budget.learned ? { learned: true } : {}) } } : {}),
				// Vergleich mit dem letzten Mal derselben Routine und Ausblick auf den nächsten Plantag (UX-Prüfung E22)
				...summaryContext(entry, before),
				voice: voiceFacts(before, !!cache.at, sets),
				// Foto der Zusammenfassung: Wahl vom Start der Einheit, Ausdauer passend zum genutzten Gerät
				photo: { turn: photoTurnNow, device: photoDevice(firstDev('main') || cardio[0]?.device) },
				...milestonesOf({ entry, before, known, cache, tracking })
			};
		} catch { /* Kerndaten */ }
		// Aus dem Speicher der Seite, nicht zurückgelesen: bei vollem Speicher stünde dort die vorige Einheit (EINHEIT-03)
		const shown = saveSummary(sum);
		try { rememberLastValues(sets); } catch { /* nur Vorbelegung */ }
		writeSession(entry, profile).catch(() => {});
		scheduleUploadCheck(s.startedAt);
		summary = shown;
		discardSession({ saved: true });
		flush();
		scrollTo({ top: 0 });
	}

	// Meilensteine (Erfolge EF-2): nur mit bekanntem Serverstand (sonst wüsste die App nicht, was schon erreicht ist) und
	// nur, wenn `celebrated` am Konto schon steht: den ersten Start trägt allein die Auswertung mit frischem Stand ein
	// (`summaryCelebration` schreibt dann nichts), der Cache hier kann veraltet sein.
	// Gespeichert werden nur Kennung, Name und ob gedämpft gefeiert wird (Prinzip 12, J3), nicht der Schulterwert;
	// gefeiert und gemerkt wird erst in der Zusammenfassung (`SessionSummary`).
	// `calm` steht immer dabei (EF-3): Es dämpft auch das Gold der Bestwerte. Ohne Serverstand ist unbekannt, ob
	// „Schulterwert steigt“ gilt (J3: unbekannt = nicht feiern), deshalb dann immer gedämpft; die Werte bleiben stehen.
	function milestonesOf({ entry, before, known, cache, tracking }) {
		if (!cache.at) return { calm: true };
		try {
			const now = new Date(entry.session.ended);
			const prog = progressField.get();
			const activities = buildActivities(cache, readActivityQueue(), recentActivityUploads(readUploadedActivities(), cache.at));
			const opts = { goal: breakGoal(goalOf(goalLog.get(), catalog.templates), prog), paused: pausedOf(prog), tracking, now, activities };
			const after = buildEntries(cache, [...known, entry], catalog);
			const seen = tipsState.locked?.() ? null : tipsState.get().seen;
			const res = summaryCelebration({ before: milestoneState(before, opts), after: milestoneState(after, opts), prog, seen, today: now });
			if (res.progress) progressField.set(res.progress);
			// „Woche geschafft“ (Erfolge EF-3, B3): nur beim Übergang durch diese Einheit
			const week = weekMoment({ before, after, goal: opts.goal, paused: opts.paused, now, at: new Date(entry.session.started), activities });
			const calm = !celebrationAllowed({ shoulder: entry.session.shoulder, shoulderRise: !!shoulderRise(after.filter((e) => new Date(e.started) <= now)), locked: feierLocked() });
			// Monatsaufgabe (EF-5): geschafft durch diese Einheit → einmal gefeiert wie ein Meilenstein
			const month = monthCelebration({ prog, before, after, now, ctx: { goal: opts.goal, activities, paused: (w) => opts.paused(w), tracking, planDays: planDaysOf(readNotify().plan) } });
			return { ...(res.fresh.length ? { milestones: res.fresh.map((m) => ({ id: m.id, name: milestoneName(m) })) } : {}), ...(month ? { monthTask: month } : {}), ...(week ? { week } : {}), weekCard: weekCardOf({ after, at: new Date(entry.session.started), now, opts, counts: !!countsFor(after.find((e) => e.id === entry.client_id) || entry.session) }), calm };
		} catch {
			return { calm: true }; // eine Feier darf das Speichern nie aufhalten; unbekannt = nicht feiern
		}
	}

	// Karte „Diese Woche“ der Zusammenfassung (Refresh 8. 12. 2026, „Woche hakt ab“): derselbe Kalender wie auf Start
	// (`weekDays`: Datum, geplante und erledigte Tage, Ruhetage; UX-Prüfung G-W10), der Tag dieser Einheit, Kraft und
	// Ausdauer gegen das Soll und die Serie; gerechnet wie Start (weekSummary, streakFor).
	function weekCardOf({ after, at, now, opts, counts = true }) {
		const w = weekSummary(after, { goal: opts.goal, now: at, weeks: 1, activities: opts.activities }).at(-1);
		const created = parsePbDate(pb.authStore.record?.created);
		const since = Number.isFinite(created) ? new Date(created) : null;
		const days = weekDays({ entries: after, plan: readNotify().plan, list: routines(catalog.templates), now: at, activities: opts.activities, since, paused: pausedDays(progressField.get()) });
		// „9. Einheit im Dezember“ (Statistik, Moment 1, 18. 12. 2026): Monat der Einheit, sonstige Aktivitäten zählen nicht;
		// eine Einheit, die für keinen Termin zählt (`countsFor`), zählt auch hier nicht und bekommt keine Zeile
		const month = counts ? monthLine(after, at) : null;
		return { days, kraft: w.kraft, kraftSoll: w.kraftSoll, zone2: Math.round(w.zone2 || 0), soll: w.soll || 0, streak: streakFor(after, { goal: opts.goal, now, paused: opts.paused }), ...(month ? { month } : {}) };
	}

	// Höchstens ein Tipp je Einheit: „stagnation“ an der ersten Übung im Plan, für die er gilt (einmal beim Öffnen).
	let lineTip = $state(null); // { itemId, exKey, tip }
	function pickLineTip() {
		const ctx = readTipContext(new Date());
		for (const it of items) {
			if (it.type !== 'sets') continue;
			const tip = pickTips(ctx, 'einheit', { arg: it.key })[0];
			if (tip) { lineTip = { itemId: it.id, exKey: it.key, tip }; return; }
		}
	}

	// Aufzeichnung starten bzw. fortsetzen und verbinden; ein Fehler bleibt sichtbar (Puls-Sheet), statt still zu verschwinden.
	async function startBelt(resume) {
		hrError = null;
		try { await hrm.startRecording(resume); hrTries = 0; } catch (e) { hrError = hrm.startErrorOf(e, ++hrTries); }
	}

	onMount(() => {
		if (!live.s || !plan) { if (!summary) goto('/'); return; }
		pickLineTip();
		initParts();
		fetchStatsIfMissing();
		if (s.step == null) { s.step = firstOpenStep(steps, isDone); persist(); }
		// L-G01: Start bietet „Einheit beenden“ über /einheit?ende=letzte an, sonst fragt die Einheit selbst
		if (forgotAt) { if (new URLSearchParams(location.search).get('ende') === 'letzte') endTraining(forgotAt); else menu = 'forgot'; }
		refreshPush(); // App: heutige Erinnerung entfällt, sobald eine Einheit läuft
		let unHr = () => {};
		let gone = false;
		if (hrm.hrSupported() && hrm.savedDevice()) {
			const resume = !!s.hr;
			if (!resume) { s.hr = { on: true }; persist(); }
			startBelt(resume);
			hrm.listen({
				onHr: (e) => { hr.bpm = e.bpm; hr.at = Date.now(); },
				onStatus: (e) => { hr.state = e.state; }
			}).then((un) => {
				// Seite schon verlassen, bevor das Modul geantwortet hat: gleich wieder abmelden
				if (gone) { un(); return; }
				unHr = un;
				// Schon verbunden (z. B. nach dem Neuladen) meldet das Modul keinen Wechsel mehr: Stand einmal abfragen.
				hrm.knownState().then((st) => { if (!hr.state && st) hr.state = st; });
			});
			if (s.ended) hrm.samples().then((l) => (hrSum = applyHr(l))).catch(() => {});
		}
		// Ton nur im Vordergrund; im Hintergrund meldet sich die Mitteilung. Vorwarnung höchstens einmal je Ende.
		// Ton und Haptik nur für ein gerade erreichtes Ende: Lief es ab, während JS ausgesetzt war (Sperre,
		// Hintergrund, Neuladen), kam die Mitteilung schon; beim Zurückkommen wird nur still aufgeräumt.
		const fg = () => document.visibilityState === 'visible';
		// W1: Sprachansage (Schalter, Vorgabe aus) nach dem Ton, wie es weitergeht
		const ended = (end, text) => { if (!endFresh((now - end) / 1000)) return; haptic('success'); if (fg()) { beep('end'); if (text) setTimeout(() => say(text), soundEnabled() ? 450 : 0); } };
		const warned = {};
		const warn = (id, end, total) => {
			if (warned[id] === end || !warnDue((end - now) / 1000, total)) return;
			warned[id] = end;
			if (fg()) beep('warn');
		};
		// Countdown (Lukas 18. 12. 2026, countdown.js): je Marke einmal aufpulsen (keine Schleife), am Ausdauer-Timer ab
		// 5 min dazu Hinweise mit Ton und Ansage. Nur sichtbar; „Bewegung reduzieren“ pulst nicht (Farben, Hinweise bleiben).
		const prevLeft = {};
		const beat = (el, scale = 'scale(1.05)') => { if (el && !reducedMotion() && !document.hidden) play(el, [{ transform: scale }, { transform: 'scale(1)' }], { duration: 600, easing: EASE_OUT }); };
		const tickCount = (it, t) => {
			const total = secOf(it), left = timerLeft(t, now), prev = prevLeft[it.id];
			prevLeft[it.id] = left;
			if (t.over || prev == null) return;
			const marks = hintTimer(it) ? hintMarks(total).filter((m) => m.at > 0) : [];
			const hit = crossed(marks.map((m) => m.at), prev, left);
			let pulse = crossed(countPlan('timer', total).beats, prev, left).length > 0;
			if (hit.length && endFresh(Math.min(...hit) - left)) {
				const m = marks.find((x) => x.at === Math.min(...hit));
				const h = showHint(it, m, { left, ran: total - left });
				pulse = true;
				if (h && fg()) { beep('warn'); setTimeout(() => say(h.plain), soundEnabled() ? 450 : 0); }
			}
			if (pulse) beat(mainEl?.querySelector(`.timer[data-timer="${CSS.escape(it.id)}"] .dial`));
		};
		const tickRest = () => {
			const r = s?.rest, prev = prevLeft.rest;
			const left = r ? (r.until - now) / 1000 : null;
			prevLeft.rest = left;
			if (!r || left == null || prev == null) return;
			if (crossed(countPlan('pause', r.total).beats, prev, left).length) beat(rbEl?.parentElement, 'scaleY(2.4)');
		};
		const iv = setInterval(() => {
			now = Date.now();
			if (s?.rest) warn('rest', s.rest.until, s.rest.total);
			tickRest();
			// M-02: Ende einmal melden, Pause bleibt als „vorbei“ stehen; nach 30 s ein zweiter Ton, danach keiner mehr (G)
			if (s?.rest && !s.ended && !s.rest.rang && now >= s.rest.until) { const end = s.rest.until, text = restSpeech({ ...s.rest, next: restNextName || s.rest.next }); s.rest.rang = true; persist({ touch: false }); ended(end, text); }
			if (s?.rest?.rang && !s.rest.rang2 && now >= s.rest.until + REMIND_MS) { s.rest.rang2 = true; persist({ touch: false }); if (endFresh((now - s.rest.until - REMIND_MS) / 1000) && fg()) beep('end'); }
			for (const it of items) {
				const t = s?.timers[it.id];
				if (t?.since) warn(it.id, t.since + t.left * 1000, secOf(it));
				if (t?.since) tickCount(it, t);
				if (t?.since && t.over && timerLeft(t, now) <= 0) {
					// Überzeit läuft höchstens bis 180 min
					if (ranSec(it, now) >= MAX_SECONDS) { haltTimer(it, now); persist(); }
				} else if (t?.since && timerLeft(t, now) <= 0) {
					const end = t.since + t.left * 1000;
					t.over = true;
					// Sollzeit erreicht: Der Timer zählt weiter (Überzeit), auch wenn ein anderer Schritt angezeigt wird; abgehakt endet er hier.
					if (s.checks[it.id]) { closeRun(t, end); t.left = 0; t.since = null; }
					// Übergang nur für ein gerade erreichtes Ende (sonst lief die Pause unbemerkt ab, wie Ton und Haptik)
					if (endFresh((now - end) / 1000) && !s.checks[it.id]) {
						// Ziel erreicht (Lukas 18. 12. 2026): Funken aus dem Ring statt des grünen Scheins (D12 b); schließt der
						// Timer den Schritt ab, nur der Ring (ein Moment). Steht sein Schritt gerade nicht im Bild (anderer
						// Schritt), gibt es keinen Ring: dann leuchtet das Segment (D5 c).
						const dial = mainEl?.querySelector(`.timer[data-timer="${CSS.escape(it.id)}"] .dial`);
						// Funken nur, wo gefeiert werden darf (Erfolge zeigen, keine Dämpfung); sonst der grüne Schein wie bisher
						const fx = voiceOn() ? () => sparks(dial) : () => (glowOnce(dial, { tone: 'ok', ms: TIMER_GLOW_MS }), TIMER_GLOW_MS);
						if (dial) moments.add({ kind: 'timer', play: () => (dial.isConnected ? fx() : 0), end: () => {} });
						startTransition(stepIndexOf(it), false, !!dial);
					}
					// Am Ausdauer-Timer ab 5 min steht „Ziel geschafft“ über dem Ring und wird statt „Zeit ist um“ angesagt
					const done = hintTimer(it) && endFresh((now - end) / 1000) ? showHint(it, { at: 0, spot: 'done' }, { left: 0, ran: secOf(it) }) : null;
					persist(); ended(end, done?.plain || timerSpeech(it));
				}
			}
		}, 500);
		// iOS gibt Web Audio erst nach einer Berührung frei: bei jedem Tipp entsperren (kostet nichts, wenn er schon läuft).
		addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
		addEventListener('click', onTapCapture, { capture: true });
		// L-E22: Eingetipptes sofort sichern – gedrosselt beim Tippen, sofort beim Verlassen der Seite
		let typing = 0;
		const onInput = (e) => {
			if (!s || summary || !e.target?.matches?.('input, textarea')) return;
			clearTimeout(typing);
			typing = setTimeout(() => { typing = 0; if (s) persist(); }, 400);
		};
		const onHide = (e) => { if ((e.type === 'pagehide' || document.visibilityState === 'hidden') && s && !summary && typing) { clearTimeout(typing); typing = 0; persist(); } };
		addEventListener('input', onInput, true);
		addEventListener('pagehide', onHide);
		document.addEventListener('visibilitychange', onHide);
		// iOS/WebKit: Ändert sich die Seitenhöhe, während gescrollt ist (Gerätewahl klappt zu, Panel, Knöpfe), bleibt die feste
		// Schrittleiste manchmal an der alten Stelle mitten im Bild stehen (Rückmeldung 9. 12. 2026). Danach die Scrollposition
		// auf das neue Maximum setzen und die Leiste einmal neu anordnen lassen.
		let fixFrame = 0;
		const refixNav = () => {
			cancelAnimationFrame(fixFrame);
			fixFrame = requestAnimationFrame(() => {
				const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
				if (scrollY > max) scrollTo(scrollX, max);
				const nav = document.querySelector('.stepnav');
				if (!nav) return;
				nav.style.bottom = '0.01px';
				requestAnimationFrame(() => { nav.style.bottom = ''; });
			});
		};
		const navRo = typeof ResizeObserver === 'function' ? new ResizeObserver(refixNav) : null;
		navRo?.observe(document.body);
		const unPlates = plates.on((v) => (plateCfg = v));
		const unSteps = loadSteps.on((v) => (stepCfg = v));
		plates.sync(); // Scheiben eines anderen Geräts übernehmen bzw. offline Eingerichtetes nachreichen
		// Hysterese: Die Kopfzeile ändert beim Umschalten ihre Höhe und damit scrollY; eine einzige Schwelle würde flackern.
		const onScroll = () => { if (!compact && scrollY > 64) compact = true; else if (compact && scrollY < 8) compact = false; };
		addEventListener('scroll', onScroll, { passive: true });
		const releaseWake = keepAwake();
		return () => { gone = true; navRo?.disconnect(); cancelAnimationFrame(fixFrame); clearInterval(iv); removeEventListener('scroll', onScroll); removeEventListener('pointerdown', unlockAudio, { capture: true }); removeEventListener('click', onTapCapture, { capture: true }); removeEventListener('input', onInput, true); removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); clearTimeout(typing); unPlates(); unSteps(); releaseWake(); unHr(); toasts.clear(); };
	});
</script>

<!-- Werte vom letzten Mal am selben Gerät (18. 12. 2026): eigene Fläche über den Feldern, oben Datum und „Übernehmen“,
     darunter die Werte; bricht so auch bei 360 px nicht um. Nichts wird still übernommen. -->
{#snippet lastBox(p, sug, label, id)}
	<div class="lastbox" data-last={id}>
		<div class="lb-top">
			<span class="lb-when"><History aria-hidden="true" />{lastWhen(sug.date)}</span>
			<button class="tl-textbtn" aria-label="Übernehmen: Werte vom letzten Mal, {label}" onclick={() => takeSuggestion(p, sug)}>Übernehmen</button>
		</div>
		<b class="lb-vals">{sug.text}</b>
	</div>
{/snippet}

<svelte:head><title>{summary ? 'Einheit gespeichert' : plan?.name ? routineLabel(plan.name) : 'Einheit'} · {APP_NAME}</title></svelte:head>

<LiveBridge title={plan ? routineLabel(plan.name) : ''} step={cur ? titleOf(cur) : ''} stepNo={stepIdx + 1} stepCount={steps.length} items={cur?.items} zone={zones?.z2} {now} />
{#if summary}
	<SessionSummary sum={summary} />
{:else if s && plan}
	<!-- Ruhige Kopfzeile (18. 12. 2026, Lukas): Name klein, Zeit mit Pause/Fortsetzen, ✕ öffnet Beenden, Zum Start und Verwerfen;
	     Fortschritt nur als Balken, „gekürzt“ in der Übersicht -->
	<header class="bar" class:compact class:photohead={headPhoto}>
		{#if headPhoto}
			<!-- Lukas 19. 12. 2026: fehlt auf Schritt 1 der Platz für den Fotostreifen, liegt das Foto hinter der Kopfzeile -->
			<span class="headphoto" data-testid="head-photo"><PhotoBackdrop kind={plan.kind === 'ausdauer' ? 'ausdauer' : 'kraft'} turn={photoTurnNow} device={plannedDevice(blocks)} height="100%" /></span>
		{/if}
		<div class="ttl"><h1 class="rn"><Dots text={routineLabel(plan.name)} /></h1></div>
		<div class="hbtns">
			{#if !net.online}<button class="hpill netoff" aria-expanded={netOpen} aria-controls="netbub" aria-label="Kein Netz" onclick={() => (netOpen = !netOpen)}><WifiOff aria-hidden="true" /></button>{/if}
			{#if s.hr}<button class="hpill hrv" data-z={liveZone} data-belt={hr.state || 'pending'} class:problem={beltProblem} onclick={() => (beltOpen = true)} aria-haspopup="dialog" aria-label={liveBpm ? `${liveBpm} – Puls vom Gurt${liveZone ? `, ${ZONE_LABEL[liveZone]}` : ''}` : beltProblem ? `Gurt? – Pulsgurt verbinden: ${hrError ? 'Aufzeichnung startet nicht' : hrm.beltStatus(hr.state).text}` : `– Kein Puls: ${hrm.beltStatus(hr.state).text}, Pulsgurt`}>{#if liveBpm}<Heart aria-hidden="true" />{liveBpm}{:else}<HeartOff class="hr-off" aria-hidden="true" />{beltProblem ? 'Gurt?' : '–'}{/if}</button>{/if}
			{#if s.ended}
				<button class="clock" onclick={() => (menu = 'menu')} aria-haspopup="dialog" aria-label="{fmt(elapsed)} – Steuerung öffnen"><span class="num">{fmt(elapsed)}</span><Ellipsis class="ic" aria-hidden="true" /></button>
			{:else}
				<button class="clock" class:paused={!s.clock.since} onclick={toggleClock} aria-label="{fmt(elapsed)} – {s.clock.since ? 'Zeit pausieren' : 'Zeit läuft nicht, fortsetzen'}">{#if s.clock.since}<Pause class="ic" aria-hidden="true" />{:else}<Play class="ic" aria-hidden="true" />{/if}<span class="num">{fmt(elapsed)}</span></button>
				<button class="xbtn" onclick={askEnd} aria-haspopup="dialog" aria-label="Beenden"><X aria-hidden="true" /></button>
			{/if}
		</div>
		{#if netOpen && !net.online}<p class="tl-bubble netbub" id="netbub">Sätze sind sicher gespeichert. Das Pausenende meldet sich nur bei offener App, andere Geräte sehen den Stand später.</p>{/if}
		<div class="prog" role="progressbar" aria-label="Fortschritt der Einheit" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(prog.pct * 100)} aria-valuetext="{Math.round(prog.pct * 100)}&nbsp;%, {progressText(prog)}, {prog.done} von {prog.total} Schritten erledigt">
			{#each prog.steps as p, i (p.id)}
				{#if !p.skipped}<span class="seg" data-seg={p.id} class:cur={i === stepIdx && !s.ended} class:split={i === stepIdx && !s.ended && curSplit.n > 1} class:full={p.done} style:flex-grow={p.weight}>{#if i === stepIdx && !s.ended && curSplit.n > 1}{#each Array(curSplit.n) as _, k (k)}<b class="sk" class:on={k < curSplit.d}></b>{/each}{:else}<i style:transform="scaleX({p.frac})"></i>{/if}</span>{/if}
			{/each}
		</div>
	</header>

	<main bind:this={mainEl} class:focus={!s.ended} class:finmain={!!s.ended} class:resting={restShown} class:signal={restMode === 'over' || restMode === 'done'}>
		<StudioAsk onend={askEnd} />
		{#if !s.ended}
		{#if cur}
			{#if stepIdx === 0 && !previewStep && band !== 'off'}
				<!-- Foto-Kopf nur auf Schritt 1 (Lukas 19. 12. 2026, E1): Stimmung zum Start, ab Schritt 2 volle Fläche für die Bedienung.
				     Schiebt er die Hauptaktion unter die Schrittleiste, entfällt er (Regel „Fotos“: Hauptaktion bleibt ganz sichtbar). -->
				<div class="startband" class:measure={band === 'measure'} data-testid="start-photo">
					<PhotoBackdrop kind={plan.kind === 'ausdauer' ? 'ausdauer' : 'kraft'} turn={photoTurnNow} device={plannedDevice(blocks)} height="100%" />
					<p class="sb-txt"><span class="sb-eye">Los geht's · Schritt 1 von {steps.length}</span><span class="sb-flow">{blocks.filter((b) => !skipped(b.id)).map((b) => b.name).filter(Boolean).join(' · ')}</span></p>
				</div>
			{/if}
			<section class="step" bind:this={stepEl} aria-labelledby="step-title" data-kind={cur.kind}>
				{#if previewStep}
					{@const pt = previewStep.kind === 'timer' ? timer(previewStep.items[0]) : null}
					<button class="backto" onclick={() => { const i = steps.indexOf(previewStep); previewFrom = null; go(i); }}><Undo2 aria-hidden="true" /><span>{pt?.since ? 'Läuft' : 'Angefangen'}: <b>{titleOf(previewStep)}</b>{#if pt?.since}{' · '}<span class="num">{fmt(timerLeft(pt, now))}</span>{/if}</span><em>Zurück</em></button>
				{/if}
				<!-- Ruhige Einheit (18. 12. 2026): Bild, Name der gezeigten Übung bzw. des Geräts und ⋯ in einer Zeile (Lukas: A); Zeile 1 des Namens
				     ohne Umbruch (Schrift passt sich an), Ergänzung kleiner darunter; Block mit Minuten darunter, der Block-Hinweis über das i -->
				<!-- Skizze komplett-05 (Lukas 18. 12. 2026): Reiter A/B über dem Titel, gewählter gefüllt -->
				{#if cur.group && !skipped(cur.blockId)}
					{@const shownId = grpShown(cur)}
					<div class="grptabs" role="group" aria-label="Übungen im Wechsel">
						{#each cur.items as g, gi (g.id)}
							<button class:on={g.id === shownId} class:ok={isDone(g)} class:gone={dropped(g)} aria-pressed={g.id === shownId} onclick={() => (grpView[cur.id] = g.id)}><b class="gl">{String.fromCharCode(65 + gi)}<span class="sr-only">:{' '}</span></b><span>{tabName(cur, g)}</span>{#if isDone(g)}<Check class="gdone" aria-hidden="true" /><span class="sr-only">, erledigt</span>{/if}{#if flagOf(g)}{@const gf = flagOf(g)}<span class="tabflag"><span class="sr-only">, {gf.tone === 'avoid' ? 'Meiden' : 'Klären'}</span>{#if gf.tone === 'avoid'}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}</span>{/if}</button>
						{/each}
					</div>
				{/if}
				<div class="thead" class:withimg={!!solo}>
					{#if solo?.type === 'sets' && exerciseThumb(solo.key)}
						<ActivityThumb exercise key={solo.key} label={solo.name} help="Anleitung: {solo.name}" onopen={() => openHelp(solo, exByKey[solo.key])} />
					{:else if solo?.type === 'timer' && soloDev}
						{@const withImage = !!activityThumb(soloDev)}
						<ActivityThumb key={soloDev} label={activityLabel(soloDev)} help="Anleitung: {solo.name}" onopen={withImage || !outdoorItem(solo) ? () => openHelp(solo, exByKey[solo.key], withImage ? soloDev : '') : null} />
					{/if}
					<h2 id="step-title" class:nohyph={headSplit.main.includes('-')}><span class="tmain" use:fitLine={{ key: headSplit.main }}>{headSplit.main}</span>{#if headSplit.sub}<span class="sr-only">{headSplit.sep}</span><span class="tsub">{headSplit.sub}</span>{/if}</h2>
					{#if solo}<button class="info more" aria-haspopup="dialog" aria-label="Mehr zu {solo.name}" onclick={() => openMore(solo)}><Ellipsis /></button>
					{:else if blockSkipOf(cur.blockId)}<button class="info more" aria-haspopup="dialog" aria-label="Mehr zu {head}" onclick={() => (blockMore = cur.blockId)}><Ellipsis /></button>{/if}
				</div>
				<!-- Skizze komplett-02/04/06 (Lukas 18. 12. 2026): Ausdauer „Aufwärmen · 10 min“ mit „Gerät ändern“, Dehnen/Vorbereitung
				     „1 von 3 · <Hinweis>“, Kraft ohne Zeile (Blockhinweis im ⋯, Minuten in der Übersicht) -->
				{#if skipped(cur.blockId)}
					<!-- weggelassen ist nicht gemacht: keine Zählzeile „3 von 3“, die Zeile „Heute weggelassen.“ darunter sagt es -->
				{:else if cur.kind === 'check'}
					{@const ckAll = cur.items.filter((x) => !dropped(x))}
					<!-- gezählt wird, was abgehakt ist: „Rest weglassen“ macht aus 1 von 3 kein 3 von 3 (Prüfung 23. 12. 2026, E-003) -->
					{@const ckDone = ckAll.filter((x) => !!s.checks[x.id]).length}
					<p class="crumb"><span class="cl"><span><b>{ckDone} von {ckAll.length}</b>{#if bh && bh.length <= 40}{' · '}{bh}{/if}</span>{#if bh && bh.length > 40}<InfoButton small class="bhinfo" label="Hinweis: {cur.blockName || 'Block'}" controls="bhint-{cur.id}" bind:open={bhOpen[cur.id]} />{/if}</span></p>
				{:else if cur.kind === 'timer' || !solo}
					<p class="crumb"><span class="cl"><span>{#if crumb}<b>{crumb}</b>{' · '}{/if}{stepMinutes(cur)}&nbsp;min</span>{#if bh}<InfoButton small class="bhinfo" label="Hinweis: {cur.blockName || 'Block'}" controls="bhint-{cur.id}" bind:open={bhOpen[cur.id]} />{/if}</span>
						{#if solo?.type === 'timer' && soloDev && !actsOpen[solo.id]}<button class="tl-textbtn devchange" aria-expanded="false" aria-label="{outdoorItem(solo) ? 'Aktivität ändern' : 'Gerät ändern'}: Aktivität {sectionLabel(solo.id)}, {activityLabel(soloDev)}" onclick={() => (actsOpen[solo.id] = true)}>{outdoorItem(solo) ? 'Aktivität ändern' : 'Gerät ändern'}</button>{/if}
					</p>
				{/if}
				{#if bh && bhOpen[cur.id] && (cur.kind !== 'check' || bh.length > 40) && (cur.kind !== 'sets' || !solo)}<p class="tl-bubble bhbub" id="bhint-{cur.id}">{bh}</p>{/if}
				<!-- Weglassen steht im ⋯ (Lukas 18. 12. 2026); weggelassen bleibt sichtbar mit „Doch machen“ (Rückgängig, Nie verstecken) -->
				{#if skippable(blocks.find((b) => b.id === cur.blockId), plan.kind) && (skipped(cur.blockId) || omittedIn(cur.blockId))}
					{@const sb = blocks.find((b) => b.id === cur.blockId)}
					<div class="skip on">
						{#if !skipped(cur.blockId)}
							<!-- L-E27: nach dem ersten Haken bleibt Erledigtes stehen, nur der Rest wird weggelassen (M-09) -->
							<span>Rest heute weggelassen.</span>
							<button onclick={() => toggleOmit(cur.blockId)}>Doch machen</button>
						{:else}
							<span>Heute weggelassen.</span>
							<button onclick={() => toggleSkip(cur.blockId)}>Doch machen</button>
						{/if}
					</div>
					<!-- Vorbereitung weggelassen: sichtbar warnen wie „Wenig Zeit?“ (Nie verstecken; UX-Prüfung E20) -->
					{#if skipped(cur.blockId) && sb?.type === 'check'}<Message kind="warning" box class="prepwarn" text={prepWarnText(sb.name)} />{/if}
				{/if}
				{#each skipped(cur.blockId) ? [] : cur.items as it (it.id)}
					{@const ex = exByKey[it.key]}
					{@const isSets = it.type === 'sets'}
					{@const flag = isSets ? flagOf(it) : null}
					{@const dSide = it.type === 'check' && !it.hold && !!it.reps && dosedHint(`${it.sets} × ${it.reps}`, it.hint).side}
					<!-- Supersatz: alle Karten bleiben im Dokument (Eingaben, Rückgängig), sichtbar nur die des gewählten Reiters -->
					<article class="it" hidden={!!cur.group && it.id !== grpShown(cur)} class:ok={isDone(it)} class:sc={isSets} class:solo={it === solo} class:dropped={dropped(it)} data-g={it.group} data-type={it.type}>
						<div class="head">
							<!-- Bild und ⋯ der gezeigten Übung bzw. des Geräts stehen im Titel des Schritts (ruhige Einheit 18. 12. 2026);
							     auf der Karte nur bei mehreren Übungen eines Schritts (Dehnen, Vorbereitung) -->
							{#if it !== solo && (isSets || it.type === 'check') && exerciseThumb(it.key)}
								<ActivityThumb exercise key={it.key} label={it.name} help="Anleitung: {it.name}" onopen={() => openHelp(it, ex)} />
							{/if}
							<div class="ttl2">
								<!-- Einzelübung: der Name steht schon als Titel darüber, auf der Karte nur für Screenreader (E12) -->
								{#if it.type === 'check' && it !== solo}
									<!-- Skizze komplett-02 (Lukas 18. 12. 2026): kein ⋯ je Zeile, die Zeile selbst öffnet das Menü -->
									<h3><button class="rowtxt" aria-haspopup="dialog" aria-label="{cardTitle(it)}: Mehr" onclick={() => openMore(it)}>{cardTitle(it)}</button></h3>
								{:else}
									<h3 class:sr-only={it === solo}>{#if cardSuffix(it)}<span class="sr-only">{titleOf(cur)}{', '}</span>{cardSuffix(it)}{:else}{cardTitle(it)}{/if}</h3>
								{/if}
								{#if it.swappedFrom}<p class="swapped"><ArrowLeftRight aria-hidden="true" /> statt {it.swappedFrom.name}</p>{/if}
								{#if swapHintOf(it)}
									{@const to = swapHintOf(it)}
								{@const toName = shortName(exByKey[to].name)}
								<!-- Hinweis nach 2× gleichem Tausch (Lukas 20. 12. 2026, Skizze B2; Ausnahme der ruhigen Einheit; direkt unter dem Namen, Lukas 20. 12.) -->
								<div class="swaphint" data-swaphint={it.id}>
									<p><b>Die letzten {REPEAT_SWAPS} Male:</b>{' '}{toName} statt {shortName(it.name)}</p>
									<button class="shx" aria-label="Hinweis schließen: {toName} statt {shortName(it.name)}" onclick={() => closeSwapHint(it)}><X aria-hidden="true" /></button>
									<div class="shrow">
										<button class="secondary" onclick={() => swapToday(it, to)} aria-label="Heute tauschen: {toName} statt {shortName(it.name)}">Heute tauschen</button>
										{#if ownRoutine}<button class="secondary" disabled={!net.online || alwaysBusy} onclick={() => swapAlways(it, to)} aria-label="Immer tauschen: {toName} in die Routine übernehmen">Immer tauschen</button>{/if}
									</div>
									{#if ownRoutine}<NetOnly verb="Routinen ändern" />{/if}
								</div>
								{/if}
								{#if isSets}
									<p class="plan">{planLine(it)}{#if flag}{' '}<!-- Meiden/Klären als Symbol neben der Planzeile (ruhige Karte 18. 12. 2026), voller Text in der Blase (Nie verstecken: die Markierung bleibt sichtbar) --><button class="tl-flag tl-flag--{flag.tone} exflag" aria-expanded={!!flagOpen[it.id]} aria-controls={flagOpen[it.id] ? `flag-${it.id}` : undefined} aria-label={flag.tone === 'avoid' ? flag.text : `Klären – ${flag.text}`} title={flag.title} onclick={() => (flagOpen[it.id] = !flagOpen[it.id])}>{#if flag.tone === 'avoid'}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}</button>{/if}</p>
									<!-- mit nächstem Schritt: tauschen, solange noch kein Satz erfasst ist (UX-Prüfung E24) -->
									{#if flag && flagOpen[it.id]}<div class="tl-bubble flagbub" id="flag-{it.id}"><p>{flag.tone === 'avoid' ? `${flag.text}: steht in deinem Trainingsprofil.` : flag.title}</p>{#if !setsOf(it).length}<button class="tl-textbtn" onclick={() => { flagOpen[it.id] = false; openSwap(it); }}>Alternative wählen</button>{/if}</div>{/if}
								{:else if it.type === 'check' && (it.hold || it.reps)}
									<p class="plan">{it.hold ? `${it.sets > 1 ? `${it.sets} × ` : ''}${it.hold}\u00a0s halten${it.side ? ' je Seite' : ''}` : `${it.sets}\u00a0×\u00a0${keepRange(it.reps)}${dSide ? ' je Seite' : ''}`}{#if omitted(it)}{' · '}<b class="omit">{WORD_NOT_DONE}</b>{/if}</p>
								{:else if omitted(it)}
									<p class="plan"><b class="omit">{WORD_NOT_DONE}</b></p>
								{/if}
							</div>
							{#if it !== solo && isSets}
								<!-- Anleitung, Verlauf und Notiz, Scheiben und Gewicht, Wechsel, Weglassen einen Tipp tiefer (N18) -->
								<button class="info more" aria-haspopup="dialog" aria-label="Mehr zu {it.name}" onclick={() => openMore(it)}><Ellipsis /></button>
							{/if}
							{#if it.type === 'check' && !dropped(it)}
								{#if it.hold}<HoldTimer {it} done={!!s.checks[it.id] || omitted(it)} ondone={() => { if (!s.checks[it.id]) toggleCheck(it); }} />{/if}
								<button class="box chk" aria-pressed={!!s.checks[it.id]} aria-label="Erledigt: {it.name}" onclick={(e) => toggleCheck(it, e)}><Check strokeWidth={3} /></button>
							{/if}
						</div>
						{#if dropped(it)}
							<!-- L-E11: heute weggelassen, durchgestrichen mit „Doch machen“; Vorbereitung warnt sichtbar (Nie verstecken) -->
							<div class="skip on dropline"><span>Heute weggelassen.</span><button class="tl-textbtn" onclick={() => undrop(it)} aria-label="Doch machen: {it.name}">Doch machen</button></div>
							{#if prepItem(it)}<Message kind="warning" box class="prepwarn" text={prepItemWarn(it)} />{/if}
						{:else}
						{#if s.switched?.[it.id] && !isDone(it)}<p class="hint switchline">{switchLine(it)}</p>{/if}
						{#if isSets}
							{#if !isDone(it) && s.inputs[it.key]}
								{@const inp = s.inputs[it.key]}
								{#if it.tracking === 'time'}
									<!-- Wie die Kraftkarte (Prüfung 18. 12. 2026, E2): Regler nebeneinander, Beschriftung darunter, Stoppuhr und „+ Gewicht“ wie „+ Satz“ -->
									<div class="steppers" class:one={!inp.addKg}>
										<div class="col">
											<div class="row">
												<button class="st" aria-label="Sekunden {it.name} weniger" onclick={() => step(it, 'sec', -1)}><Minus /></button>
												<label class="fld"><input inputmode="numeric" bind:value={inp.sec} onchange={persist} aria-label="Sekunden {it.name}" /></label>
												<button class="st" aria-label="Sekunden {it.name} mehr" onclick={() => step(it, 'sec', 1)}><Plus /></button>
											</div>
											<p class="cap" aria-hidden="true">Sekunden</p>
										</div>
										{#if inp.addKg}
											<div class="col">
												<div class="row">
													<button class="st" aria-label="Zusatzgewicht {it.name} weniger" onclick={() => step(it, 'kg', -1)}><Minus /></button>
													<label class="fld"><input inputmode="decimal" placeholder="0" bind:value={inp.kg} onchange={persist} aria-label="Zusatzgewicht {it.name}" aria-describedby="ll-{it.id}" /></label>
													<button class="st" aria-label="Zusatzgewicht {it.name} mehr" onclick={() => step(it, 'kg', 1)}><Plus /></button>
												</div>
												<p class="cap" id="ll-{it.id}">{dropLabel(exByKey[it.key] ?? it, it.tracking)}</p>
											</div>
										{/if}
									</div>
									<div class="addrow timerow">
										<button class="addset watch" class:running={!!inp.watch} aria-pressed={!!inp.watch} onclick={() => toggleWatch(it)} aria-label={inp.watch ? `${fmt((now - inp.watch) / 1000)} · Stopp: Stoppuhr ${it.name} stoppen und übernehmen` : `Start: Stoppuhr ${it.name}`}>
											<Timer aria-hidden="true" />{inp.watch ? `${fmt((now - inp.watch) / 1000)} · Stopp` : 'Start'}
										</button>
										{#if !inp.addKg}<button class="addset" onclick={() => addKg(it)}><Plus aria-hidden="true" />Gewicht</button>{/if}
									</div>
								{:else}
									<!-- Ruhige Karte (18. 12. 2026): Regler nebeneinander, Beschriftung mit Bezug und Einheit darunter (L-E05) -->
									{@const cap = it.tracking === 'bodyweight' ? '' : dropLabel(exByKey[it.key] ?? it, it.tracking)}
									<div class="steppers" class:one={it.tracking === 'bodyweight'}>
										{#if it.tracking !== 'bodyweight'}
											<div class="col">
												<div class="row">
													<button class="st" aria-label="Gewicht {it.name} weniger" onclick={() => step(it, 'kg', -1)}><Minus /></button>
													<label class="fld"><input inputmode="decimal" placeholder="0" bind:value={inp.kg} onchange={persist} aria-label="Gewicht {it.name}" aria-describedby="ll-{it.id}" /></label>
													<button class="st" aria-label="Gewicht {it.name} mehr" onclick={() => step(it, 'kg', 1)}><Plus /></button>
												</div>
												<p class="cap" id="ll-{it.id}">{cap}</p>
											</div>
										{/if}
										<div class="col">
											<div class="row">
												<button class="st" aria-label="Wiederholungen {it.name} weniger" onclick={() => step(it, 'reps', -1)}><Minus /></button>
												<label class="fld"><input inputmode="numeric" bind:value={inp.reps} onchange={persist} aria-label="Wiederholungen {it.name}" /></label>
												<button class="st" aria-label="Wiederholungen {it.name} mehr" onclick={() => step(it, 'reps', 1)}><Plus /></button>
											</div>
											<p class="cap" aria-hidden="true">Wiederholungen</p>
										</div>
									</div>
								{/if}
							{/if}
							{#if warmOf(it).length}
								<WarmupRow list={warmOf(it)} name={it.name} ontap={(i) => tapWarm(it, i)} onremove={() => removeWarmups(it)} />
							{/if}
							{@const more = setsOf(it).filter(Boolean).length >= it.sets}
							{@const preview = previewOf(it)}
							<div class="setrow">
								<div class="sets" style="--n:{Math.min(setCount(it), 4)}">
									{#each Array(setCount(it)) as _, i (i)}
										{@const x = setsOf(it)[i]}
										{@const best = !!x && !!recordMarks[`${it.id}:${i}`]}
										{@const up = !x && nextUp?.id === it.id && nextUp.index === i}
										{@const added = !x && i >= it.sets && i === setCount(it) - 1}
										{@const soll = !x ? preview[i - setsOf(it).length] : null}
										<div class="setcell">
											<button class="set" class:best class:next={up} class:later={!x && !up} class:check={!!x?.check} aria-pressed={!!x} data-set="{it.id}:{i}" aria-label={setAria(it, i, x, best, soll) + (x?.check ? ', prüfen' : '')} onclick={(e) => tapSet(it, i, e)}>
												<!-- Ruhige Kachel (18. 12. 2026): nur Werte; Satznummer, Anstrengung und Soll stehen im Namen -->
												{#if x}
													<span class="sv">{#if best}<Trophy class="setok" aria-hidden="true" />{:else}<Check class="setok" aria-hidden="true" />{/if}{tileText(x, it.tracking)}</span>
													{#if x.check}<small class="chk">{x.check === 'nokg' ? 'ohne Gewicht · prüfen' : 'prüfen'}</small>{/if}
													{#if x.drops?.length}<small class="eff">{dropLine(x, it.tracking)}</small>{/if}
												{:else}
													<span class="sv" class:soll={!!soll}>{soll ? sollText(soll, it.tracking) : `Satz ${i + 1}`}</span>
												{/if}
											</button>
											{#if added}<button class="unadd" aria-label="Satz {i + 1} entfernen" onclick={() => removeAdded(it)}><X aria-hidden="true" /></button>{/if}
										</div>
									{/each}
								</div>
								{#if more}
									<!-- L-E10: „+ Satz“ unter dem Raster, sobald die geplanten Sätze stehen; Aufwärm-/Drop-Satz liegt seit der ruhigen Karte (18. 12. 2026) im Menü ⋯ -->
									<div class="addrow">
										<button class="addset" onclick={() => addSet(it)} aria-label="Satz: weiteren Satz zu {it.name} anlegen"><Plus aria-hidden="true" />Satz</button>
									</div>
								{/if}
							</div>
							{@const sn = shiftNote(it)}
							{#if sn}<p class="shiftnote" data-shift={it.id}>{sn}</p>{/if}
							{#if !isDone(it) || askable(it)}
							{@const line = lineOf(it)}
							<!-- Ruhige Einheit (Skizze 18. 12. 2026): eine Hinweiszeile unter den Kacheln – „Letztes Mal Satz n“, „Erstes Mal …“
							     bzw. Steigern/Leichter als getönte Zeile (Tipp = Warum und Übernehmen), sonst Reserve-Frage oder Tipp -->
							<div class="hl" data-line={line}>
								{#if line === 'rir' && rirInRest}
									<!-- Während der Pause steht die Reserve-Frage im Pausen-Panel (ruhige Karte 18. 12. 2026) -->
									<span class="rirwait" aria-hidden="true"></span>
								{:else if line === 'rir'}
									<RirPicker compact reveal title="Satz {rirAsk.index + 1}: {RIR_ASK}" label="Wiederholungen in Reserve, Satz {rirAsk.index + 1} {it.name}" onpick={(v) => pickRir(it, rirAsk.index, v)} />
								{:else if line === 'load'}
									{@const h = hintFor(it)}
									{@const taken = hintTaken(it, h)}
									{@const [titleText, titleValue] = hintTitle(h)}
									<div class="prog-hint" data-why={it.id} class:taken class:down={h.type === 'down'}>
										<button class="ph-row" aria-expanded={!!whyOpen[it.id]} aria-controls="why-{it.id}" aria-label="{titleText} {titleValue}{taken ? ', übernommen' : ''}: Warum und Übernehmen" onclick={() => (whyOpen[it.id] = !whyOpen[it.id])}>
											{#if h.type === 'down'}<TrendingDown aria-hidden="true" />{:else}<TrendingUp aria-hidden="true" />{/if}
											<b class="ph-title">{titleText}{' '}<span class="ph-val">{titleValue}</span></b>
											{#if taken}<span class="ok-mark"><Check aria-hidden="true" />übernommen</span>{/if}
											<ChevronRight class="chev" aria-hidden="true" />
										</button>
										{#if whyOpen[it.id]}
											<div class="ph-more" id="why-{it.id}">
												<p class="tl-bubble">{hintWhy(h)}</p>
												{#if !taken}<button class="secondary" onclick={() => applyHint(it, h)} aria-label="Übernehmen: {h.type === 'down' ? 'Rückstufung' : h.type === 'hold' ? 'Wiedereinstieg' : 'Steigerung'} für {it.name}, {hintValue(h)}">Übernehmen</button>{/if}
											</div>
										{/if}
									</div>
								{:else if line === 'tip'}
									<TipLine compact tip={lineTip.tip} />
								{:else}
									{@const ls = lastHint({ sets: (last[it.key] || []).filter(isWork), index: setsOf(it).filter(isWork).length, format: (x) => formatSet(x, it.tracking) })}
									{@const lt = ls ? '' : lastLabel({ tracking: it.tracking, reps: it.reps })}
									{#if ls}
										<button class="last" onclick={() => openHistory(it)} aria-label="{ls.lead} {ls.value}: Verlauf und Notiz zu {it.name}">
											<span class="lt">{ls.lead}{' '}<b>{ls.value}</b></span>
										</button>
									{:else}
										<button class="last" class:first={lt.startsWith('Erstes Mal')} onclick={() => openHistory(it)} aria-label="{lt}: Verlauf und Notiz zu {it.name}">
											<span class="lt">{lt}</span>
											<ChevronRight aria-hidden="true" />
										</button>
									{/if}
									<!-- Technik-Hinweis der Routine steht seit der ruhigen Karte (18. 12. 2026) im Menü ⋯ und in der Anleitung -->
									{#if notes[it.key]}<p class="note"><NotebookPen aria-hidden="true" />{notes[it.key]}</p>{/if}
								{/if}
							</div>
							{/if}
						{:else if it.type === 'timer'}
							{#if s.fin.parts?.[it.id]}
								{@const p = s.fin.parts[it.id]}
								{@const label = sectionLabel(it.id)}
								{#if !p.device || actsOpen[it.id]}
									<!-- Ruhige Einheit (18. 12. 2026): ohne Gerät gleich die Kacheln mit Bild auf der Karte, „Gerät ändern“ öffnet sie wieder -->
									{#if !p.device}<p class="askdev" id="askdev-{it.id}">{outdoorItem(it) ? 'Welche Aktivität?' : 'Welches Gerät?'}</p>{/if}
									<div class="acts" role="radiogroup" use:radioGroup aria-label="Aktivität {label}">
										{#each activitiesFor(it.cardio?.activity) as a (a.key)}
											<button role="radio" aria-checked={p.device === a.key} onclick={() => pick(it.id, a.key)}>{#if activityThumb(a.key)}<ActivityThumb deco small key={a.key} label={a.label} />{:else}<ActivityIcon key={a.key} />{/if}<span>{a.label}</span></button>
										{/each}
									</div>
								{/if}
							{/if}
							{@const left = timerLeft(timer(it), now)}
							{@const mins = Math.round(secOf(it) / 60)}
							{@const over = overSec(it)}
							{@const atMax = !timer(it).since && left <= 0 && ranSec(it) >= MAX_SECONDS}
							{@const stage = stageOf(it, left)}
							{@const hint = hintTimer(it) ? hintShown(it, left, over) : null}
							<!-- Überzeit (Lukas 19. 12. 2026): keine Box „Zeit um · weiter mit …“ mehr; „Geschafft“ steht im Ring, das Ziel im Panel („Gleich: …“) -->
							<!-- Countdown-Hinweise (Lukas 18. 12. 2026): Platz reserviert, sobald der Timer gestartet ist, damit der Ring nicht springt; vor dem Start nicht, sonst rutscht START aus dem ersten Blick -->
							{#if hintTimer(it) && (timer(it).since || left < secOf(it))}
								<div class="cdslot" data-hints={it.id} role="status">
									{#if hint}
										{#key hint.n}
											<div class="cdhint" data-spot={hint.spot} style:--hb="var(--count-{stage || 3})" style:--hon="var(--count-{stage || 3}-on)">
												<span class="big" aria-hidden="true">{#if hint.spot === 'done'}<Check strokeWidth={3} />{:else}{hint.big}{/if}</span>
												<span class="htx"><b>{hint.title}</b>{#if hint.sub}<small>{hint.sub}</small>{/if}</span>
											</div>
										{/key}
									{/if}
								</div>
							{/if}
							<div class="timer" data-timer={it.id} data-zone2={phaseOf(it) === 'ausdauer'} class:running={!!timer(it).since}>
								<div class="dial" data-stage={stage} style:--rc={stage ? `var(--count-${stage})` : left <= 0 ? 'var(--count-3)' : null}>
									<svg viewBox="0 0 120 120" aria-hidden="true">
										<circle class="track" cx="60" cy="60" r="54" />
										<circle class="fill" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="{Math.min(100, (1 - left / secOf(it)) * 100)} 100" />
									</svg>
									{#if left <= 0}
										<span class="donec"><Check strokeWidth={3} aria-hidden="true" />Geschafft</span>
										{#if over >= 1}<span class="otc" role="timer" aria-label="+{clock(over)} Überzeit">+{clock(over)} Überzeit</span>{:else}<span class="tot">{mins}&nbsp;min</span>{/if}
									{:else}
										<span class="tm" data-len={clock(left).length} role="timer" aria-label="Restzeit {clock(left)}" style:color={stage >= 2 ? `var(--count-${stage}-ink)` : null}>{clock(left)}</span>
										<span class="tot">von {mins}&nbsp;min</span>
									{/if}
									<!-- Dauer ändern erst nach einem Tipp auf den Ring (E8; ruhige Einheit 18. 12. 2026 ohne sichtbares „Anpassen“), nur solange der Timer steht (Lukas 18. 12. 2026) -->
									{#if !timer(it).since}<button class="of" aria-expanded={!!durOpen[it.id]} aria-label="Anpassen – Dauer {sectionLabel(it.id)}, {mins}&nbsp;min" onclick={() => (durOpen[it.id] = !durOpen[it.id])}><span class="sr-only">Anpassen</span></button>{/if}
								</div>
								<div class="tbtns">
									<button class={isDone(it) || restOn ? 'secondary go' : 'primary go'} disabled={atMax} aria-describedby={atMax ? `max-${it.id}` : undefined} onclick={() => toggleTimer(it)}>{#if timer(it).since}<Pause aria-hidden="true" />{:else}<Play aria-hidden="true" />{/if}{timer(it).since ? 'Pause' : left <= 0 ? 'Verlängern' : left < secOf(it) ? 'Fortsetzen' : 'Start'}</button>
								</div>
							</div>
							<!-- Nach 1 min Überzeit: noch etwas dazu? (Lukas 18. 12. 2026); „+5 min“ verlängert das Soll, „Fertig“ hakt ab -->
							{#if s.checks[it.id]}<p class="hintline donenote"><Check aria-hidden="true" />Ohne Timer erledigt</p>{/if}
							{#if over >= ASK_MORE_SEC && !atMax && timer(it).since}
								<div class="askmore" data-ask={it.id} role="group" aria-labelledby="ask-{it.id}">
									<p id="ask-{it.id}">Noch etwas dranhängen?</p>
									<div><button onclick={() => askMore(it)}>+5&nbsp;min</button><button onclick={(e) => toggleCheck(it, e)}>Fertig</button></div>
								</div>
							{:else if over >= 1 && !atMax && timer(it).since}<p class="hintline overnote">Die Zeit zählt weiter, bis du pausierst oder abhakst.</p>
							{:else if over >= 60 && !atMax}<p class="hintline overnote" data-over={it.id}>{Math.round(ranSec(it) / 60)} statt {mins}&nbsp;min – im Abschluss kannst du das bestätigen.</p>{/if}
							{#if atMax}<p class="hintline maxline" id="max-{it.id}">Höchstens {MAX_SECONDS / 60}&nbsp;min je Teil – die Zeit ist um.{#if zone2Block(it)}{' '}Für mehr Zeit: „Weiteres Gerät“ im Menü ⋯.{/if}</p>{/if}
							{#if durOpen[it.id]}
								<div class="dur" role="group" aria-label="Dauer {sectionLabel(it.id)}">
									<button onclick={() => adjustDur(it, -5)} aria-label="−5: Dauer {sectionLabel(it.id)} 5 Minuten kürzer">−5</button>
									<button onclick={() => adjustDur(it, -1)} aria-label="−1: Dauer {sectionLabel(it.id)} 1 Minute kürzer">−1</button>
									<span class="dv"><b>{mins}</b> min</span>
									<button onclick={() => adjustDur(it, 1)} aria-label="+1: Dauer {sectionLabel(it.id)} 1 Minute länger">+1</button>
									<button onclick={() => adjustDur(it, 5)} aria-label="+5: Dauer {sectionLabel(it.id)} 5 Minuten länger">+5</button>
								</div>
							{/if}
							{#if s.fin.parts?.[it.id]}
								{@const p = s.fin.parts[it.id]}
								{@const label = sectionLabel(it.id)}
								{#if p.device === 'rudern'}<p class="hintline">{ROWING_HINT}</p>{/if}
								{@const cf = activityFields(p.device)}
								{@const goal = s.checks[it.id] ? '' : goalFor(it, p)}
								{#if goal}<p class="goalline" data-goal={it.id}><Target aria-hidden="true" /><span>Ziel heute: {goal}</span></p>{/if}
								{#if p.device}
									{@const sug = timer(it).since ? null : suggestionFor(p, cf)}
									{#if sug}{@render lastBox(p, sug, label, it.id)}{/if}
									{#if overSec(it) >= 1}<p class="hintline">Jetzt Werte vom Gerät ablesen</p>{/if}
									<!-- 18. 12. 2026: immer Ø Puls und die zwei Hauptwerte des Geräts, die drei weiteren hinter „Weitere Werte (3)“ -->
									{@const split = splitFields(p.device, p, !!moreOpen[it.id])}
									<div class="nums vals" id="nums-{it.id}">
										<label class:due={overSec(it) >= 1 || !!s.checks[it.id]}><span>Ø Puls</span><input inputmode="numeric" bind:value={p.avg_hr} onchange={persist} aria-label="Ø Puls {label}" placeholder="/min" /></label>
										{#each split.shown as f (f)}
											<label><span>{detailLabel(f, p.device)}</span><input inputmode="decimal" bind:value={p[f]} onchange={persist} aria-label="{detailLabel(f, p.device)} {label}" /></label>
										{/each}
									</div>
									{#if split.more.length}
										<button class="tl-textbtn morevals" aria-expanded="false" aria-controls="nums-{it.id}" aria-label="Weitere Werte ({split.more.length}): {label}" onclick={() => (moreOpen[it.id] = true)}><ChevronDown aria-hidden="true" />Weitere Werte ({split.more.length})</button>
									{/if}
									{@const hf = zone2Block(it) ? briskHintField(p.device) : null}
									<!-- Der Messwert für „doppelt“ steht bei Rad, Rudern und Crosstrainer unter „Weitere Werte“: der Hinweis klappt sie auf -->
									{#if hf && cf.includes(hf) && BRISK_MEASURE[p.device].every((f) => !Number(p[f]))}<p class="hintline brisk" data-brisk-hint={it.id}><span>{briskHint(p.device)}</span>{#if split.more.includes(hf)}<button class="tl-textbtn" aria-label="{detailLabel(hf, p.device)} eintragen: {label}" onclick={() => (moreOpen[it.id] = true)}>{detailLabel(hf, p.device)} eintragen</button>{/if}</p>{/if}
								{/if}
							{/if}
						{/if}
						{/if}
					</article>
				{/each}
				{#if cur.kind === 'sets' && !skipped(cur.blockId) && !plan.free}
					<!-- L-E09, Variante B (Lukas 18. 12. 2026): auf jedem Kraft-Schritt eine gestrichelte Fläche wie in „Einheit bearbeiten“,
					     ohne Füllung (keine zweite Hauptaktion); ohne Routine stehen darunter zwei solche Flächen -->
					<button class="addex" onclick={openAdd} aria-haspopup="dialog"><Plus aria-hidden="true" />Übung hinzufügen</button>
				{/if}
				{#if grpThen}
					<!-- Supersatz ohne Pause dazwischen: „Danach B Latzug (gleich, ohne Pause)“, Tipp wechselt den Reiter (E5) -->
					<button class="then" onclick={() => (grpView[cur.id] = grpThen.it.id)}>
						<small>Danach</small>{' '}<b>{grpThen.letter}{' '}{shortName(grpThen.it.name)}</b>{' '}<span class="nopause">· ohne Pause</span>
						<ChevronRight class="tc" aria-hidden="true" />
					</button>
				{:else if thenIdx >= 0 && !(inTransition && s.rest.step === steps[thenIdx].id)}
					{@const nx = steps[thenIdx]}
					{@const back = thenIdx < stepIdx}
					<!-- Schmale Zeile „Danach …“ (ruhige Karte 18. 12. 2026); Pause und Dauer stehen in der Übersicht -->
					<button class="then" onclick={() => go(thenIdx)}>
						<small>{back ? 'Noch offen' : 'Danach'}</small>{' '}<b>{shortTitle(nx)}</b>
						<ChevronRight class="tc" aria-hidden="true" />
					</button>
				{/if}
			</section>
		{:else if plan.free}
			<!-- L-S08: Einheit ohne Routine startet leer; Übungen kommen unterwegs dazu -->
			<section class="card freeempty" data-testid="free-empty">
				<h2>Was machst du zuerst?</h2>
				<p class="mute">Wähle Übungen aus der Liste. Die Einheit läuft schon.</p>
				<button class="primary" onclick={openAdd} aria-haspopup="dialog">Übung hinzufügen</button>
				<button class="secondary" onclick={() => addSection()}>Ausdauer hinzufügen</button>
			</section>
		{/if}
		{#if plan.free && cur}
			<div class="freeadd"><button class="addex" onclick={openAdd} aria-haspopup="dialog"><Plus aria-hidden="true" />Übung hinzufügen</button><button class="addex" onclick={() => addSection()}><Plus aria-hidden="true" />Ausdauer hinzufügen</button></div>
		{/if}
		{#if steps.length}
		<nav class="stepnav" aria-label="Schritte">
			<button class="nav prev" disabled={stepIdx === 0} onclick={() => go(stepIdx - 1)} aria-label="Vorheriger Schritt"><ChevronLeft /></button>
			<button class="nav ov" onclick={() => (overview = true)} aria-haspopup="dialog" aria-label="{stepIdx + 1}/{steps.length} Übersicht: Schritt {stepIdx + 1} von {steps.length}"><List /></button>
			<!-- Ruhige Leiste (18. 12. 2026): nur Symbole; › geht immer weiter (ein offener Schritt bleibt in der Übersicht offen),
			     am letzten Schritt öffnet › die Übersicht – beendet wird nur über ✕ bzw. „Einheit beenden“ in der Übersicht -->
			{#if nextStep}
				<button class="nav next" data-mode={nextMode} class:primary={nextMode === 'next' && !restOn} onclick={() => { previewFrom = nextMode === 'preview' ? cur.id : null; go(stepIdx + 1); }} aria-label="{NEXT_LABELS[nextMode]}: nächster Schritt"><ChevronRight /></button>
			{:else}
				<button class="nav next" data-mode="last" class:primary={stepDone(cur) && !restOn} onclick={() => (overview = true)} aria-haspopup="dialog" aria-label="Übersicht: letzter Schritt, Einheit beenden"><ChevronRight /></button>
			{/if}
		</nav>
		{/if}
		{:else}
		<section class="card fin" aria-labelledby="fin-title">
			<h2 id="fin-title">Einheit abschließen</h2>
			<!-- Kennzahlenzeile (N19): Dauer · Sätze x/y · Ausdauer -->
			<p class="kpis">{#each finKpis as k, i (k)}{#if i}{' · '}{/if}<span>{k}</span>{/each}</p>
			{#if plan.kind === 'kraft' && !loggedSets}<p class="nokraft" role="note">Kein Satz erfasst: Die Einheit zählt nicht als Kraft.</p>{/if}
			<!-- M-12: auffällige Sätze stehen sichtbar im Abschluss; erst „Stimmt“ macht sie zum Bestwert -->
			{#each checkList as c (`${c.it.id}:${c.i}`)}
				<div class="checkq" role="note"><p>{shortName(c.it.name)}, Satz {c.i + 1}: {c.x.check === 'nokg' ? 'ohne Gewicht · prüfen' : `${formatSet(c.x, c.it.tracking)} prüfen`}</p><button onclick={() => confirmSet(c.it, c.i)}>Stimmt</button><button onclick={() => tapSet(c.it, c.i)}>Ändern</button></div>
			{/each}
			{#if plan.budget}<p class="mute">Gekürzt auf ca. {cutMin(plan.budget.to, plan.budget.minutes)}&nbsp;min</p>{/if}
			<!-- L-G01: Ende einer vergessenen Einheit steht auf der letzten Eingabe und lässt sich ändern -->
			{#if forgotAt}<p class="endline"><span>Ende {clockText(Date.parse(s.ended))}</span><label class="tl-textbtn">Ändern<input class="endin" type="datetime-local" min={localInput(Date.parse(s.startedAt))} max={localInput(Date.now())} value={localInput(Date.parse(s.ended))} onchange={(e) => setEnd(e.currentTarget.value)} aria-label="Ändern: Ende der Einheit" /></label></p>{/if}
			{#if hrSum}
				<p class="hrsum" role="status"><Heart aria-hidden="true" />Puls Ø {hrSum.avg} · max {hrSum.max}{' '}/min{zones ? ` · ${hrSum.zones.z2} min im Ausdauer-Puls, ${hrSum.zones.above} min darüber` : ''}</p>
			{/if}
			<!-- Abschluss 19. 12. 2026 (Variante B): Regler mit Vorschlag aus der Reserve der Sätze (F) -->
			<EffortField bind:value={s.fin.rpe} suggested={Math.max(0, s.fin.rpeSug || 0)} onchange={effortChanged} class="fin-ef" />
			{#if asksShoulder(coachV) || s.fin.shoulder != null}<ShoulderField bind:value={s.fin.shoulder} onchange={persist} class="fin-sh" />{/if}
			<!-- „Heute anders“ offen als Karte (Lukas 20. 12. 2026, Skizze A; vorher seit 19. 12. im Akkordeon „Notiz und mehr“):
			     getauschte Übungen sollen am Ende auffallen, „Nur heute so?“ sagt, dass Speichern die Routine nicht ändert -->
			{#if takeEdits.length}
				<TakeCard testid="heute-anders" title="Heute anders" edits={takeEdits} ontake={() => (takeOpen = true)} note="Nur heute so? Dann reicht Speichern." offline="Routinen ändern geht nur mit Netz. Später geht es im Verlauf: Einheit öffnen, dann „In die Routine übernehmen“." />
			{/if}
			<div class="tl-acc finacc">
				{#if s.fin.parts}
					{#if noneParts.length > 1 && !showNone}
						<!-- L-E20: mehrere nicht gemachte Teile als eine Zeile; „Doch eintragen“ zeigt sie einzeln -->
						<p class="nonepart" data-testid="ausdauer-nicht-gemacht"><span>Ausdauer: {WORD_NOT_DONE}</span><button class="tl-textbtn" onclick={() => (showNone = true)} aria-label="Doch eintragen: Ausdauer">Doch eintragen</button></p>
					{/if}
					{#each sections as x (x.id)}
						{@const id = x.id}
						{@const label = x.label}
						{#if s.fin.parts[id] && !skipped(x.block) && (showNone || noneParts.length < 2 || !noneParts.includes(id))}
							{@const p = s.fin.parts[id]}
							{@const oq = overOf(id)}
							<Disclosure class="part" variant="teaser" title={label} bind:open={openParts[id]} flags={[...(p.device || !(partMinutes(id) > 0) ? [] : [{ text: 'Gerät wählen', tone: 'info' }]), ...(plannedOnly(id) ? [{ text: 'Minuten prüfen', tone: 'info' }] : []), ...(oq && !s.fin.overOk?.[id] ? [{ text: `${oq.ran} statt ${oq.plan}\u00a0min?`, tone: 'info' }] : [])]}>
								{#snippet lead()}<ActivityIcon key={p.device || 'gemischt'} />{/snippet}
								<!-- Nicht gemacht (0 min) ohne Handlungsaufforderung: gespeichert werden nur Teile mit Minuten (UX-Prüfung E21) -->
								{#snippet teaser()}{#if !(partMinutes(id) > 0) && !p.device}{WORD_NOT_DONE}{:else}{#if p.device}<b>{activityLabel(p.device)}</b>{' · '}{/if}<b>{fmtKg(Math.round(partMinutes(id) * 10) / 10)}&nbsp;min</b>{#if num(p.avg_hr) > 0}{' · Ø '}<b>{num(p.avg_hr)}</b>{'\u00a0/min'}{/if}{/if}{#if plannedOnly(id)}{' '}(geplant, Timer lief nicht){/if}{/snippet}
								<div class="partbody">
									<!-- Ø Puls je Teil im Akkordeon (19. 12. 2026, Lukas „weniger zu lesen“; vorher offen darunter, L-E03); der Teaser nennt ihn -->
									{#if partMinutes(id) > 0 || p.device}
										<div class="parthr" data-parthr={id}>
											<label>Ø Puls <input inputmode="numeric" bind:value={p.avg_hr} onchange={persist} aria-label="Ø Puls {label}" placeholder="vom Gerät" /><span class="mute">/min</span></label>
										</div>
									{/if}
									{#if oq}
										<div class="overq" data-overq={id}>
											<p>Der Timer lief länger als geplant. Was soll zählen?</p>
											<div class="overopts" role="radiogroup" use:radioGroup aria-label="Dauer {label}">
												<Chip glow={false} checked={!!s.fin.overOk?.[id] && (p.minutes ?? '') === ''} onclick={() => answerOver(id, '')}>{oq.ran}{'\u00a0'}min (gemessen)</Chip>
												<Chip glow={false} checked={num(p.minutes) === oq.plan} onclick={() => answerOver(id, String(oq.plan))}>{oq.plan}{'\u00a0'}min (geplant)</Chip>
											</div>
										</div>
									{/if}
									<div class="acts" role="radiogroup" use:radioGroup aria-label="Aktivität {label}">
										{#each activitiesFor(presetOf(x.block)) as a (a.key)}
											<button role="radio" aria-checked={p.device === a.key} onclick={() => pick(id, a.key)}><ActivityIcon key={a.key} /><span>{a.label}</span></button>
										{/each}
									</div>
									{#if p.device === 'rudern'}<p class="hintline">{ROWING_HINT}</p>{/if}
									{#each [suggestionFor(p)].filter(Boolean) as fsug (fsug.text)}{@render lastBox(p, fsug, label, id)}{/each}
									<div class="nums">
										<label>Minuten <input inputmode="decimal" placeholder={String(partAuto(id))} bind:value={p.minutes} onchange={persist} aria-label={minLabel(x)} /></label>
										{#each editFields(p.device, p) as f (f)}
											<label>{detailLabel(f, p.device)} <input inputmode="decimal" bind:value={p[f]} onchange={persist} aria-label="{detailLabel(f, p.device)} {label}" /></label>
										{/each}
									</div>
									{#if x.extra}<button class="rm" onclick={() => removeSection(id)} aria-label="Gerät entfernen: {label}">Gerät entfernen</button>{/if}
								</div>
							</Disclosure>
						{/if}
					{/each}
				{/if}
				<!-- „Notiz und mehr“ (19. 12. 2026): Notiz und „Als Routine speichern“ auf Ebene 2, der Teaser nennt sie -->
				<Disclosure class="notepart" variant="teaser" title={freeBlocks && !freeSaved ? 'Notiz und mehr' : 'Notiz'} icon={NotebookPen} teaser={noteTeaser} bind:open={noteOpen}>
				{#if freeBlocks && !freeSaved}
					<div class="takeline" data-testid="als-routine">
						<p>Diese Übungen öfter machen?</p>
						<button class="tl-textbtn" disabled={!net.online} aria-haspopup="dialog" onclick={() => (freeOpen = true)}>Als Routine speichern</button>
						{#if !net.online}<p class="tl-netonly mute"><CloudOff aria-hidden="true" />Routinen anlegen geht nur mit Netz.</p>{/if}
					</div>
				{/if}
					<label class="notelbl">Notiz zur Einheit <textarea rows="3" maxlength="1000" bind:value={s.fin.note} onchange={persist} placeholder="z.&nbsp;B. Brustpresse links leichtes Ziehen"></textarea></label>
				</Disclosure>
			</div>
			{#if s.fin.parts}<button class="tl-textbtn addpart" onclick={() => addSection()}><Plus aria-hidden="true" />Weiteres Gerät</button>{/if}
			{#if pushSetup}<p class="mute">Pausenende auch bei gesperrtem Handy melden? <a class="tl-textbtn" href="/einstellungen#mitteilungen">Mitteilungen einrichten</a></p>{/if}
		</section>
		<!-- Feste Leiste (N19). Felder darüber bleiben über scroll-padding sichtbar; in iOS liegt die Leiste bei offener
		     Tastatur hinter ihr (fest am Layout-Viewport) und verdeckt kein Feld. -->
		<ActionBar class="finbar">
			{#if saveError}<p class="saveerr" role="alert">{saveError}</p>{/if}
			<div class="finacts">
				<button class="secondary" onclick={resumeTraining} aria-label="Zurück zur Einheit">Zurück</button>
				<button class="primary save" disabled={saving} onpointerdown={(e) => pressWave(e.currentTarget, e)} onclick={finish}>Einheit speichern</button>
			</div>
		</ActionBar>
		{/if}
	</main>

	<!-- Über Leiste bzw. Pausen-Panel; bei offenem Sheet (Übersicht, Steuerung …) stellt sich UndoToast selbst über dessen Oberkante -->
	<UndoToast {toast} up={restShown && !overview} bottom={TOAST_BOTTOM + Math.max(0, restH - REST_BASE_H)} top={toastTop} onundo={undoToast} onaction={actToast} />

	<!-- Ansage nur bei Start, 10 s vor Ende und Ende (L-E34); die Ziffern selbst sind nicht live -->
	<p class="sr-only" aria-live="polite">{restSay}</p>
	<!-- Reserve-Frage zum letzten Satz im Pausen-Panel beantworten (18. 12. 2026): man wartet ohnehin; auch nach der Pause -->
	{#snippet restRir()}
		{@const rirIt = rirAsk ? items.find((x) => x.id === rirAsk.itemId) : null}
		{#if rirIt && askable(rirIt)}
			<div class="rrir"><RirPicker compact title="Satz {rirAsk.index + 1}: {RIR_ASK}" label="Wiederholungen in Reserve, Satz {rirAsk.index + 1} {rirIt.name}" onpick={(v) => pickRir(rirIt, rirAsk.index, v)} /></div>
		{/if}
	{/snippet}
	<div class="rest" data-mode={restMode} class:show={restShown} class:ending={restEnding && restLeft > 0} class:over={restMode === 'over' || restMode === 'done'} bind:this={restPanel} bind:clientHeight={restH} inert={!restShown} aria-hidden={!restShown}>
		{#if restMode === 'done'}
			<p class="rlos">Geschafft: {s.rest?.done || titleOf(steps.findLast((st) => st.items.some((x) => !skipped(x.block) && !dropped(x))) ?? steps[steps.length - 1])}</p>
			{@render restRir()}
			<button class="skip primary" onclick={() => endTraining()}>{LIVE_END}</button>
		{:else if restMode === 'over'}
			<p class="rlos">Los: {restNextName || 'nächster Satz'}</p>
			<p class="rsince">{sinceText(restSince)}</p>
			<!-- Pause vorbei: der nächste Satz hat Vorrang, das Panel bleibt klein (die Frage hatte die ganze Pause lang Platz;
			     unbeantwortet heißt wie bisher „keine Angabe“) -->
			{#if restStep}<button class="skip primary" onclick={skipRest} aria-label="Zu {titleOf(restStep)}: nächster Schritt">Zu {titleOf(restStep)}</button>
			{:else}<button class="skip primary" onclick={clearRest}>Weiter</button>{/if}
		{:else}
			{#if s.rest?.praise}<p class="rdone praise" data-praise><Check aria-hidden="true" /><span>{s.rest.praise}</span></p>
			{:else if s.rest?.done}<p class="rdone"><Check aria-hidden="true" />Geschafft: {s.rest.done}</p>{/if}
			<div class="rtop">
				<span class="num"><span class="sr-only">Pause{' '}</span>{restClock(restLeft)}</span>
				<div class="rb"><span bind:this={rbEl} style:background-color="var(--count-{restStage}-bright)" style:transform="scaleX({s.rest ? Math.min(1, restLeft / s.rest.total) : 0})"></span></div>
			</div>
			<!-- Skizze komplett-07: steht der nächste Satz schon auf der Karte, nur die Zeit; die Zeile bleibt für Screenreader.
			     Eine Zeile „Gleich: …“ im Lauf und im Vorlauf (Prüfung 18. 12. 2026, E14) -->
			{#if restLast}<p class="rnext" data-last>{restLast}</p><p class="sr-only">Gleich: <b>{restNextName}</b></p>
			{:else if restNextName}<p class="rnext" class:sr-only={restNextShown}>Gleich: <b>{restNextName}</b></p>{/if}
			{@render restRir()}
			{#if pushOffer}<p class="rpush"><span>Pausenende auch bei gesperrtem Handy melden?</span>{' '}<button onclick={takePushOffer}>Einschalten</button></p>{/if}
			<div class="rbtns">
				<button onclick={() => adjustRest(-15)} aria-label="−15&nbsp;s: Pause kürzer">−15&nbsp;s</button>
				<button onclick={() => adjustRest(15)} aria-label="+15&nbsp;s: Pause länger">+15&nbsp;s</button>
				<button class="skip primary" onclick={skipRest} aria-label={restStep ? `Weiter zu ${titleOf(restStep)}` : undefined}>Weiter</button>
			</div>
		{/if}
	</div>

	<BudgetSheet open={!!restCutFor} rest={restCutView} oncut={applyRestCut} onclose={() => (restCutFor = null)} />
	<OverviewSheet open={overview} budget={plan.budget} rows={ovRows} oncut={canCutRest ? openRestCut : null} onadd={blocks.some((b) => b.items.some((x) => x.type === 'sets')) ? openAdd : null} onpick={(i) => { go(i); overview = false; }} onend={() => { overview = false; askEnd(); }} endPrimary={!nextStep} onclose={() => (overview = false)} />


	<MoreSheet open={!!moreFor} view={moreView?.type === 'timer' ? { ...moreView, name: cardTitle(moreView) } : moreView}
		ondone={moreView?.type === 'timer' ? () => { const it = moreView; moreFor = null; toggleCheck(it); } : undefined} doneOn={moreView?.type === 'timer' && !!s.checks[moreView.id]}
		onaddsec={moreView?.type === 'timer' && zone2Block(moreView) ? () => { const b = moreView.block; moreFor = null; addSection(b); } : undefined}
		onswitchdev={moreView?.type === 'timer' && switchable(moreView) ? () => { const it = moreView; moreFor = null; switchDevice(it); } : undefined}
		onrmsec={moreView?.type === 'timer' && removable(moreView) ? () => { const id = moreView.id; moreFor = null; removeSection(id); } : undefined} plates={moreView?.tracking === 'weight_reps' && !s.ended && !isDone(moreView) && s.inputs[moreView.key] && setupOf(moreView.key) ? plateDetail(plateLabel(moreView, s.inputs[moreView.key])) : ''} onplates={() => { const it = moreView; moreFor = null; openPlates(it); }} gear={moreView?.tracking === 'weight_reps' || moreView?.tracking === 'assisted'}
		pairName={moreView && !s.ended ? pairCandidate(items, moreView)?.name || '' : ''} paired={!!(moreView?.paired || moreView?.pairedWith)} canDrop={!!moreView && moreView.type !== 'timer' && canDrop(moreView)} plusWhy={moreView?.type === 'sets' && !s.ended && plusOf(moreView)?.none ? plusWhy(plusOf(moreView)) : ''} onplus={moreView?.type === 'sets' && !s.ended && plusOf(moreView) && !plusOf(moreView).none ? () => { const it = moreView; moreFor = null; openPlus(it); } : undefined} onswap={moreView?.type === 'sets' && !isDone(moreView) ? () => { const it = moreView; moreFor = null; openSwap(it); } : undefined} prepWarn={moreView && prepItem(moreView) ? prepItemWarn(moreView) : ''}
		onhelp={() => moreHelp(moreView)} onhistory={() => openHistory(moreView)} ongear={() => { gearFor = moreView; moreFor = null; }} onpair={() => pairNext(moreView)} onunpair={() => unpair(moreView)} ondrop={() => dropItem(moreView)} blockSkip={moreView ? blockSkipOf(moreView.block) : null} onskipblock={(bs) => skipBlock(bs)} onremove={moreView && moreView.type !== 'timer' && (moreView.swappedFrom ?? moreView).key && !moreView.added ? () => openRemove(moreView) : undefined} blockHint={moreView && cur?.kind === 'sets' && solo && moreView.id === solo.id && bh ? `${cur.blockName || 'Block'}: ${bh}` : ''} onclose={() => (moreFor = null)} />
	<BottomSheet open={!!blockMore && !moreFor} onclose={() => (blockMore = null)} title={blockSkipOf(blockMore)?.name ?? ''}>
		{@const bs = blockSkipOf(blockMore)}
		{#if bs}<div class="morelist"><button class="secondary" onclick={() => skipBlock(bs)}><CircleSlash aria-hidden="true" />{bs.omit ? 'Rest weglassen' : `${bs.name} heute weglassen`}</button></div>{/if}
	</BottomSheet>
	<FreeRoutineSheet open={freeOpen} blocks={freeBlocks} started={s.startedAt} templates={catalog.templates} exercises={catalog.exercises} ondone={savedFree} onclose={() => (freeOpen = false)} />
	<RoutineTakeSheet open={takeOpen} routine={takeRoutine} edits={takeEdits} templates={catalog.templates} exercises={catalog.exercises} ondone={tookRoutine} onclose={() => (takeOpen = false)} />
	<RemoveSheet open={!!removeFor} view={removeView} busy={removeBusy} error={removeErr} onsave={saveRemove} onclose={() => (removeFor = null)} />
	<!-- L-E09: Tausch nach dem ersten Satz – erfasste Sätze bleiben bei der alten Übung -->
	<BottomSheet open={!!swapAsk} onclose={() => (swapAsk = null)} title="Rest tauschen?" close={false}>
		{#if swapAskView}
			<p>{swapAskView.n === 1 ? 'Der bisherige Satz bleibt' : `Die bisherigen ${swapAskView.n} Sätze bleiben`} bei {shortName(swapAskView.it.name)}. {Math.max(1, swapAskView.it.sets - swapAskView.n) === 1 ? 'Den offenen Satz' : 'Die offenen Sätze'} machst du mit {shortName(exByKey[swapAskView.key]?.name || '')}.</p>
			<button class="primary" onclick={swapRest}>Rest tauschen</button>
			<button class="secondary" onclick={() => (swapAsk = null)}>Abbrechen</button>
		{/if}
	</BottomSheet>
	<!-- L-Z01: Scheiben und Gewichtsschritt im selben Sheet wie in den Einstellungen (GearSheet), eine Ebene ab ⋯ -->
	<GearSheet open={!!gearFor} ex={gearFor} onclose={() => (gearFor = null)} />

	<PlusSheet open={!!plusFor} view={plusView} onwarm={plusWarm} ondrop={plusDrop} onsavedrop={plusSaveDrop} onclose={() => (plusFor = null)} />

	<!-- L-E08: Fehltipp auf einen späteren Satz abfangen (Variante A) -->
	<BottomSheet open={!!skipAsk} onclose={() => (skipAsk = null)} title={skipView ? `Sätze\u00a0${skipView.from + 1} ${skipView.i - skipView.from === 1 ? 'und' : 'bis'}\u00a0${skipView.i + 1} erfassen?` : ''}>
		{#if skipView?.plan}
			<!-- Sollwerte je Satz: verschiedene Sätze wie geplant, wahlweise alle gleich (Lukas 18. 12. 2026) -->
			<ul class="skipplan">
				{#each skipView.plan as t, k (k)}<li><Check aria-hidden="true" />Satz {skipView.from + k + 1} · {t}</li>{/each}
			</ul>
			<button class="primary" onclick={() => { const { it, i } = skipAsk; skipAsk = null; tapSet(it, i, null, 'plan'); }}>{skipView.i - skipView.from + 1} Sätze wie geplant erfassen</button>
			<button onclick={() => { const { it, i } = skipAsk; skipAsk = null; tapSet(it, i, null, true); }}>Alle mit {skipView.text}</button>
			<button onclick={() => { const { it, from } = skipAsk; skipAsk = null; tapSet(it, from, null, true); }}>Nur Satz {skipView.from + 1}</button>
		{:else if skipView}
			<p class="skipval">je {skipView.text}</p>
			<button class="primary" onclick={() => { const { it, i } = skipAsk; skipAsk = null; tapSet(it, i, null, true); }}>{skipView.i - skipView.from + 1} Sätze erfassen</button>
			<button onclick={() => { const { it, from } = skipAsk; skipAsk = null; tapSet(it, from, null, true); }}>Nur Satz {skipView.from + 1}</button>
		{/if}
	</BottomSheet>

	<BottomSheet open={!!editSet} onclose={() => (editSet = null)} title={editView ? `${editView.kind === 'warm' ? 'Aufwärmsatz' : 'Satz'}\u00a0${editView.i + 1} ändern` : ''}>
		{#if editView}
				{@const t = editView.it.tracking}
				<p class="mute">{editView.it.name}</p>
				{#if editView.check}
					<!-- M-12: Frage zum auffälligen Satz oben, „Stimmt“ bestätigt ohne Änderung -->
					<div class="checkq" role="note"><p>{editView.check}</p><button onclick={() => { confirmSet(editView.it, editView.i); editSet = null; }}>Stimmt</button></div>
				{/if}
				<!-- Wie die Karte (Prüfung 18. 12. 2026, E3): Beschriftung unter dem Feld, Gewicht mit Bezug („Gewicht je Hantel (kg)“) -->
				<div class="steppers" class:one={t === 'bodyweight'}>
					{#if t === 'time'}
						<div class="col">
							<div class="row">
								<button class="st" aria-label="Sekunden weniger" onclick={() => stepEdit('sec', -1)}><Minus /></button>
								<input inputmode="numeric" bind:value={editView.sec} oninput={() => (editView.err = '')} aria-invalid={!!editView.err && !validSeconds(Math.round(num(editView.sec)))} aria-label="Sekunden Satz {editView.i + 1}" />
								<button class="st" aria-label="Sekunden mehr" onclick={() => stepEdit('sec', 1)}><Plus /></button>
							</div>
							<p class="cap" aria-hidden="true">Sekunden</p>
						</div>
					{/if}
					{#if t !== 'bodyweight'}
						<div class="col">
							<div class="row">
								<button class="st" aria-label="Gewicht weniger" onclick={() => stepEdit('kg', -1)}><Minus /></button>
								<input inputmode="decimal" bind:value={editView.kg} oninput={() => (editView.err = '')} aria-invalid={!!editView.err && !validKg(num(editView.kg))} aria-label="Gewicht Satz {editView.i + 1}" aria-describedby="edit-kg-cap" />
								<button class="st" aria-label="Gewicht mehr" onclick={() => stepEdit('kg', 1)}><Plus /></button>
							</div>
							<p class="cap" id="edit-kg-cap">{dropLabel(exByKey[editView.it.key] ?? editView.it, t)}</p>
						</div>
					{/if}
					{#if t !== 'time'}
						<div class="col">
							<div class="row">
								<button class="st" aria-label="Wiederholungen weniger" onclick={() => stepEdit('reps', -1)}><Minus /></button>
								<input inputmode="numeric" bind:value={editView.reps} oninput={() => (editView.err = '')} aria-invalid={!!editView.err && !validReps(Math.round(num(editView.reps)))} aria-label="Wiederholungen Satz {editView.i + 1}" />
								<button class="st" aria-label="Wiederholungen mehr" onclick={() => stepEdit('reps', 1)}><Plus /></button>
							</div>
							<p class="cap" aria-hidden="true">Wiederholungen</p>
						</div>
					{/if}
				</div>
				{#if editView.kind === 'work' && t !== 'time'}
					<RirPicker title="Satz {editView.i + 1}: {RIR_ASK}" label="Wiederholungen in Reserve, Satz {editView.i + 1} {editView.it.name}" rpe={editView.rpe} failure={editView.failure} onpick={(v) => Object.assign(editView, v)} />
				{/if}
				{#if editView.kind === 'work'}
					{@const drops = s.sets[editView.it.id]?.[editView.i]?.drops || []}
					{#if drops.length}
						<h3 class="sec tl-card-title">Drop-Sätze</h3>
						<ul class="drops">
							{#each drops as d, j (j)}
								<li>
									<span>Drop{'\u00a0'}{j + 1}: {formatSet(d, t)}{d.failure ? ' · Versagen' : ''}</span>
									<button onclick={() => editDrop(editView.it, editView.i, j)} aria-label="Ändern: Drop {j + 1}">Ändern</button>
									<button class="danger-out" onclick={() => deleteDrop(editView.it, editView.i, j)} aria-label="Löschen: Drop {j + 1}">Löschen</button>
								</li>
							{/each}
						</ul>
					{/if}
				{/if}
				{#if editView.err}<p class="err" role="alert">{editView.err}</p>{/if}
				<button class="primary" onclick={saveEdit}>Speichern</button>
				<button class="danger-out" onclick={deleteEdit}>Satz löschen</button>
			
		{/if}
	</BottomSheet>

	<ExerciseSheet ex={exSheet?.ex ?? null} tab={exSheet?.tab} history={() => pastEntries} onnote={keepNote} onclose={() => (exSheet = null)} onswap={(it) => { exSheet = null; openSwap(it); }} />

	<DropSheet open={!!dropFor} view={dropView} onsave={saveDrop} ondelete={() => deleteDrop(dropView.it, dropView.i, dropView.j)} onclose={() => (dropFor = null)} />

	<PlateSheet open={!!plateFor} view={plateView} avail={plateCfg.avail} onapply={applyPlates} onclose={() => (plateFor = null)} />

	<ExercisePicker
		open={!!swapFor}
		mode="swap"
		exercises={catalog.exercises}
		uid={pb.authStore.record?.id || ''}
		{recent}
		swap={swapView ? swapBase(swapView) : null}
		suggestions={swapList}
		exclude={swapView ? [swapView.key] : []}
		kind="kraft"
		{lastText}
		back={swapView?.swappedFrom ? { name: swapView.swappedFrom.name, onclick: () => swap(swapView, null) } : null}
		onpick={([key]) => swap(swapView, key)}
		home={!!s.home}
		{homeAvail}
		onhome={setHome}
		onclose={() => (swapFor = null)}
	/>
	<!-- L-E09: Übung hinzufügen (Suche über alle Arten, L-S06), als neuer Schritt nach dem aktuellen; ohne Routine (L-S08)
	     mit Mehrfachauswahl, die Übungen kommen ans Ende des Blocks „Übungen“ -->
	<ExercisePicker
		open={addOpen}
		mode={plan.free ? 'add' : 'replace'}
		title={plan.free ? '' : 'Übung hinzufügen'}
		exercises={catalog.exercises}
		uid={pb.authStore.record?.id || ''}
		{recent}
		exclude={items.map((x) => x.key)}
		kind="kraft"
		{lastText}
		home={!!s.home}
		{homeAvail}
		onhome={setHome}
		onpick={addExercises}
		onclose={() => (addOpen = false)}
	/>

	<BottomSheet open={beltOpen} onclose={() => (beltOpen = false)} title="Pulsgurt" class="beltsheet">
		{#if hrm.savedDevice()}<p class="mute">{hrm.savedDevice().name}</p>{/if}
		<BeltStatus status={hr.state} bpm={liveBpm} zone={liveZone ? ZONE_LABEL[liveZone] : ''} error={hrError?.text} relink={hrError?.relink} onrestart={() => startBelt(true)} />
	</BottomSheet>

	<ControlSheet open={!!menu} view={menuView} time={fmt(elapsed)} ended={!!s.ended} running={!!s.clock.since} progress={progressText(prog)} prepOpen={menu ? prepOpen() : ''} empty={emptySession} {cardioMin} lastAt={forgotAt ? clockText(forgotAt) : ''} lastDay={forgotAt ? dayText(forgotAt) : ''} onview={(v) => (menu = v)} onend={() => endTraining()} onendlast={() => endTraining(forgotAt)} ondiscard={discard} onresume={resumeTraining} ontoggle={toggleClock} onclose={() => (menu = null)} />
{/if}

<style>
	.bar {
		position: sticky; top: 0; z-index: 5; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 10px; align-items: center;
		padding: calc(8px + var(--veil-pad) + env(safe-area-inset-top)) 16px 10px; margin-top: calc(-1 * env(safe-area-inset-top));
		background: color-mix(in srgb, var(--background) 88%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--border);
	}
	.ttl { position: relative; display: grid; line-height: 1.25; }
	.ttl { min-width: 0; }
	/* Routinenname klein und gedämpft (ruhiger Kopf 18. 12. 2026), höchstens 2 Zeilen (Korrektur B5, kein „…“); Anzeigename
	   nach M-13 („· Kraft“ statt „· Krafttag“), damit er neben „Kein Netz“, Zeit und ✕ bei 360/390 px in eine Zeile passt */
	.ttl .rn { margin: 0; font: 600 var(--fs-lg)/1.2 var(--font-sans); color: var(--muted-foreground); text-transform: none; letter-spacing: normal; text-wrap: wrap; max-height: 2.4em; overflow: hidden; overflow-wrap: anywhere; }
	@media (max-width: 380px) {
		.bar { padding-inline: 12px; column-gap: 6px; }
		.hbtns { gap: 4px; }
		.clock { padding: 0 10px; }
		.ttl .rn { font-size: var(--fs-base); }
	}
	/* Kopf als Reihe runder Flächen: Kein Netz, Puls, Zeit, ✕ (alle 44 px) */
	.hpill { display: inline-flex; align-items: center; justify-content: center; gap: 4px; flex: none; min-height: 44px; min-width: 44px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--muted); color: var(--foreground); font: 700 var(--fs-lg) var(--font-sans); font-variant-numeric: tabular-nums; }
	.netoff { color: var(--muted-foreground); }
	.netoff :global(svg) { width: 18px; height: 18px; }
	.xbtn { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--muted); color: var(--foreground); }
	.xbtn :global(svg) { width: 22px; height: 22px; }
	.netbub { grid-column: 1 / -1; margin: 0; }
	.hbtns { display: flex; gap: 6px; align-items: center; }
	.bar.compact { padding-top: calc(4px + var(--veil-pad) + env(safe-area-inset-top)); padding-bottom: 6px; }
	.bar.compact .ttl .rn { font-size: var(--fs-base); }
	.hrv :global(svg) { width: 13px; height: 13px; margin-right: 2px; fill: currentColor; }
	.hrv :global(.hr-off) { fill: none; }
	/* Knopf mit 44 px Trefferfläche in der Unterzeile; die negativen Ränder halten die Zeilenhöhe. */
	.hrv { color: var(--muted-foreground); white-space: nowrap; gap: 2px; }
	.hrv.problem { color: var(--destructive-ink); }
	.hrv[data-z='z2'] { color: var(--zone-in); }
	:global(.setok) { width: 16px; height: 16px; vertical-align: -3px; margin-right: 3px; }
	.hrv[data-z='below'] { color: var(--zone-below); }
	.hrv[data-z='above'] { color: var(--zone-above); }
	.hrsum { margin: 0; font-weight: 600; }
	.clock { gap: 6px; padding: 0 14px; background: var(--muted); color: var(--foreground); border: 1px solid var(--control-border); min-height: 44px; border-radius: 999px; }
	.clock .num { font: 700 var(--fs-2xl)/1 var(--font-sans); font-variant-numeric: tabular-nums; }
	.clock :global(.ic) { width: 16px; height: 16px; color: var(--muted-foreground); }
	/* Pausiert getönt statt gefüllt: die einzige gefüllte Fläche bleibt die Hauptaktion (UX-Prüfung E33) */
	.clock.paused { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink, var(--foreground)); }
	.clock.paused :global(.ic) { color: inherit; }
	main.focus { padding-bottom: calc(96px + env(safe-area-inset-bottom)); touch-action: pan-y pinch-zoom; }
	/* Platz unter einer neu erscheinenden Zeile (RIR): Leiste + Rückgängig-Hinweis, mit Pause zusätzlich das Panel */
	main.focus { --reveal-bottom: calc(176px + env(safe-area-inset-bottom)); }
	.step { margin-top: 10px; }
	.startband.measure { visibility: hidden; }
	.bar.photohead { background: var(--background); overflow: hidden; }
	.bar.photohead > :global(*:not(.headphoto)) { position: relative; z-index: 1; }
	.headphoto { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
	.headphoto::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--background) 82%, transparent) 0%, color-mix(in srgb, var(--background) 45%, transparent) 70%, color-mix(in srgb, var(--background) 70%, transparent) 100%); }
	.startband { position: relative; height: 112px; margin: 0 calc(-1 * var(--page-pad)); display: flex; align-items: flex-end; overflow: hidden; }
	.sb-txt { position: relative; z-index: 1; margin: 0; padding: 0 var(--page-pad) 4px; display: grid; gap: 2px; text-align: left; }
	.sb-eye { font: var(--eyebrow-weight, 700) var(--fs-xs) var(--font-sans); letter-spacing: .08em; text-transform: uppercase; color: var(--primary-ink); }
	.sb-flow { font-size: var(--fs-sm); color: var(--foreground); }
	/* Ruhige Einheit (18. 12. 2026): Titelzeile mit Bild, Name und ⋯, darunter leise Zeile „Block · n min“ (Satzschrift) */
	.thead { display: flex; align-items: center; gap: 12px; margin-top: 4px; }
	.thead h2 { flex: 1; min-width: 0; }
	.thead .more { flex: none; align-self: center; }
	.morelist { display: grid; }
	.morelist button { justify-content: flex-start; gap: 10px; }
	.morelist button :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.crumb { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 32px; margin: 4px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.crumb b { color: var(--foreground); font-weight: 600; }
	.crumb .cl { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
	.crumb .devchange { min-height: 44px; margin-block: -6px; }
	.bhbub { margin: 6px 0 4px; }
	.step h2 { font: 700 26px/1.1 var(--font-display); margin: 4px 0 0; overflow-wrap: break-word; hyphens: auto; -webkit-hyphens: auto; }
	/* Name mit eigenem Bindestrich: dort teilen, nicht mitten im Wort (E-047) */
	.step h2.nohyph { hyphens: manual; -webkit-hyphens: manual; }
	/* Name in einer Zeile: fitLine verkleinert bis 18 px, erst darunter darf er umbrechen (Silbentrennung über lang="de") */
	.step h2 .tmain { display: block; white-space: nowrap; overflow: hidden; }
	.step h2 .tmain:global(.wrap) { white-space: normal; }
	.step h2 .tsub { display: block; margin-top: 2px; font-size: var(--fs-lg); color: var(--muted-foreground); }
	/* Vorschau auf den nächsten Schritt (9. 12. 2026): flache Karte, Antippen springt hin */
	.then { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; margin-top: 16px; padding: 0 14px; text-align: left; background: var(--card); color: var(--foreground); border: 1px solid var(--border); border-radius: var(--radius-control); font: inherit; }
	.then small { font-size: var(--fs-lg); color: var(--muted-foreground); flex: none; }
	.then b { flex: 1; min-width: 0; font-size: var(--fs-lg); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.then .nopause { flex: none; font-size: var(--fs-lg); color: var(--muted-foreground); white-space: nowrap; }
	.then b:has(+ .nopause) { flex: 0 1 auto; }
	.then .nopause + :global(.tc) { margin-left: auto; }
	.then :global(.tc) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.stepnav, .rest, .dial { -webkit-user-select: none; user-select: none; }
	.stepnav {
		position: fixed; inset: auto 0 0 0; z-index: 4; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px;
		padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--background) 90%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
		border-top: 1px solid var(--border);
	}
	.stepnav .nav { min-height: 56px; padding: 0; }
	.stepnav .nav :global(svg) { width: 26px; height: 26px; }
	.stepnav .prev:disabled { opacity: .35; }
	/* › gefüllt, sobald der Schritt fertig ist (Hauptaktion); sonst Rahmen wie ‹ und Übersicht */
	.backto { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; margin: 0 0 10px; padding: 8px 12px; text-align: left; background: var(--muted); color: var(--foreground); border: 1px solid var(--control-border); border-radius: var(--radius-control); font: inherit; font-size: var(--fs-md); }
	.backto :global(svg) { width: 18px; height: 18px; flex: none; color: var(--primary-ink); }
	.backto > span { flex: 1; min-width: 0; }
	.backto .num { font-variant-numeric: tabular-nums; }
	.backto em { font-style: normal; font-weight: 700; color: var(--primary-ink); }
	main.resting { padding-bottom: calc(240px + env(safe-area-inset-bottom)); --reveal-bottom: calc(320px + env(safe-area-inset-bottom)); }
	/* Fortschritt je Schritt: Segmente nach geschätzter Arbeitszeit breit, Füllung = erledigter Anteil. Die Spur hat
	   einen Rahmen in --control-border (≥ 3 : 1 gegen den Grund), sonst verschwinden offene Segmente im hellen Modus
	   (--muted auf --background ≈ 1,06 : 1); die Füllung deckt ihn. Das aktuelle Segment ist höher. */
	.prog { grid-column: 1 / -1; display: flex; align-items: center; gap: 3px; height: 10px; }
	/* Ohne overflow, damit das Leuchten (D5 c, tl-glow::after) sichtbar ist; die Füllung wächst über scaleX (M2) */
	.prog .seg { position: relative; flex: 1 1 0; min-width: 4px; height: 6px; background: var(--muted); box-shadow: inset 0 0 0 1px var(--control-border); border-radius: 3px; }
	.prog .seg.cur { height: 10px; border-radius: 4px; }
	.prog .seg i { display: block; height: 100%; border-radius: inherit; background: var(--primary); transform-origin: left center; transition: transform .3s var(--ease-out); }
	.prog .seg.full i { background: var(--success); }
	.prog .seg.split { display: flex; gap: 2px; background: none; box-shadow: none; }
	.prog .seg .sk { flex: 1; min-width: 3px; border-radius: 3px; background: var(--muted); box-shadow: inset 0 0 0 1.5px var(--primary); }
	.prog .seg .sk.on { background: var(--primary); }


	.grptabs { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 8px; margin: 0 0 12px; }
	.grptabs button { justify-content: flex-start; gap: 6px; min-height: 44px; padding: 0 14px; border: 0; border-radius: 999px; background: var(--muted); color: var(--foreground); font-size: var(--fs-lg); font-weight: 600; min-width: 0; }
	.grptabs button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.grptabs button.on { background: var(--primary-soft); color: var(--primary-ink); box-shadow: inset 0 0 0 1.5px var(--primary); }
	.grptabs .gl { display: inline-grid; place-items: center; flex: none; width: 24px; height: 24px; border-radius: 50%; background: var(--card); color: var(--foreground); font-size: var(--fs-sm); font-weight: 700; }
	.grptabs button.on .gl { box-shadow: inset 0 0 0 1.5px var(--primary); color: var(--primary-ink); }
	.grptabs .gl :global(svg) { width: 14px; height: 14px; }
	.grptabs button.gone span { text-decoration: line-through; }
	.donenote { display: flex; align-items: center; justify-content: center; gap: 6px; color: var(--success-ink); }
	.donenote :global(svg) { width: 16px; height: 16px; }
	.grptabs .tabflag { display: inline-flex; flex: none; margin-left: auto; }
	.grptabs button.gone .tabflag { text-decoration: none; }
	.grptabs button :global(svg) { width: 16px; height: 16px; flex: none; }
	.it, .fin { scroll-margin-top: 96px; }
	.it { background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); padding: 14px; margin-top: 10px; transition: border-color .2s, opacity .2s; }
	/* Übungskarte kompakt (Verschlanken N18): beide Übungen eines Supersatzes samt Satzraster über der Schrittnavigation */
	.it.sc { padding: 10px 12px; margin-top: 8px; }
	/* Kopf als Raster: Knöpfe nur neben dem Namen, Planzeile, Markierung und Tausch darunter über die ganze Breite (eine Zeile statt zwei) */
	.it.sc .head { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'name more'; gap: 0 8px; align-items: center; }
	/* Karte mit eigenem Bild (mehrere Übungen in einem Schritt, ruhige Einheit 18. 12. 2026): Bild links vom Namen */
	.it.sc .head:has(> :global(.thumb)) { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'thumb name more'; }
	.it.sc .head > :global(.thumb) { grid-area: thumb; }
	.it.sc .ttl2 { display: contents; }
	.it.sc h3 { grid-area: name; }
	.it.sc .more { grid-area: more; }
	.it.sc .ttl2 > p, .it.sc .ttl2 > .swaphint { grid-column: 1 / -1; }
	.it.sc .info { margin-block: -6px; }
	/* Markierung als Kurzwort mit 44-px-Ziel in der Kopfzeile (wie die Rundknöpfe −6 px, damit die Zeile nicht wächst) */
	/* Meiden/Klären als Kurzwort am Ende der Planzeile (die Karte wird nicht höher), volles Label in der Blase (Review E8) */
	.exflag { display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; min-height: 44px; min-width: 44px; margin: -12px -12px -12px -8px; padding: 0; background: transparent; border: 0; border-radius: var(--radius-control); white-space: nowrap; }
	.it.ok { background: var(--muted); border-color: transparent; }
	.it.ok h3 { color: var(--muted-foreground); }
	.head { display: flex; align-items: flex-start; gap: 12px; }
	.ttl2 { flex: 1; min-width: 0; }
	.it[data-type='timer'] .head { align-items: center; }
	/* Ausdauer-Teil ohne Rahmen: Titel, Ring und Werte gehören zum Schritt (ruhige Einheit 18. 12. 2026) */
	.it[data-type='timer'], .it[data-type='timer'].ok, .it.sc.solo, .it.sc.solo.ok { background: transparent; border-color: transparent; padding: 0; }
	.it h3 { font-size: var(--fs-xl); line-height: 1.3; margin: 0; }
	.plan { margin: 2px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.info {
		width: 44px; height: 44px; flex: none; padding: 0; border-radius: 50%;
		background: var(--muted); border: 0; color: var(--foreground);
	}
	.hint { margin: 10px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	/* Eine Hinweiszeile fester Höhe (G): so hoch wie die Reserve-Frage, damit nach einem Satz nichts springt */
	.hl { margin-top: 10px; display: grid; align-content: start; }
	.hl .note { margin: 0; font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.hl .note { color: var(--foreground); font-weight: 600; }
	.hl .note :global(svg) { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
	.swapped :global(svg), .hrsum :global(svg) { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
	.swapped { margin: 2px 0 0; font-size: var(--fs-sm); color: var(--info-ink); font-weight: 600; }
	.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
	/* Icon links, Name daneben (bricht bei 360 px nicht um); das Piktogramm ist dekorativ, der Name bleibt der Name des Knopfs */
	.acts button { min-height: 48px; font-size: var(--fs-base); padding: 0 8px; justify-content: flex-start; gap: 8px; text-align: left; }
	.acts button :global(.act-ico) { width: 20px; height: 20px; flex: none; }
	.acts button span { min-width: 0; line-height: 1.15; text-wrap: balance; }
	.acts button[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.hintline { margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.endline { margin: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
	.endline > span { white-space: nowrap; }
	.endline label { position: relative; display: inline-flex; align-items: center; min-height: 44px; }
	.endin { position: absolute; inset: 0; opacity: 0; }
	.nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-top: 6px; }
	/* Cardio-Werte (18. 12. 2026): drei Spalten (Ø Puls + zwei Hauptwerte), Beschriftung einzeilig; „Zuletzt“ als Fläche */
	.vals { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	/* Beschriftung unter dem Feld wie bei den Reglern der Kraftkarte */
	.vals label > span { order: 2; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.vals label.due input { border-color: var(--primary); border-width: 2px; }
	.lastbox { margin: 10px 0 2px; padding: 2px 4px 10px 12px; border-radius: var(--radius-control); background: var(--muted); }
	.lb-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.lb-when { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.lb-when :global(svg) { width: 16px; height: 16px; flex: none; color: var(--primary-ink); }
	.lb-top .tl-textbtn { min-height: 44px; padding: 0 8px; }
	.lb-vals { display: block; font-size: var(--fs-base); line-height: 1.3; color: var(--foreground); }
	.hintline.brisk { display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; }
	.hintline.brisk .tl-textbtn { min-height: 44px; padding: 0 4px; }
	.devchange { flex: none; align-self: center; min-height: 44px; }
	.goalline { display: flex; align-items: center; gap: 6px; margin: 6px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--foreground); }
	.goalline :global(svg) { width: 16px; height: 16px; flex: none; color: var(--info-ink); }
	.nums label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.nums input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	.last { width: 100%; display: flex; justify-content: center; align-items: center; gap: 2px; text-align: center; padding: 0 12px; min-height: 44px; background: transparent; border: 0; color: var(--muted-foreground); font-size: var(--fs-md); font-weight: 400; }
	.last b { color: var(--foreground); font-weight: 600; }
	.last.first { background: var(--primary-soft); color: var(--primary-ink); font-weight: 600; justify-content: space-between; text-align: left; border-radius: var(--radius-control); }
	.last .lt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.last.first .lt { white-space: normal; }
	.last :global(svg) { width: 16px; height: 16px; flex: none; }
	.sec { margin: 8px 0 0; font-size: var(--fs-lg); }
	/* Hinweis nach 2× gleichem Tausch (20. 12. 2026): getönt wie „Erstes Mal“, ✕ schließt (war nur besetzt) */
	.swaphint { position: relative; display: grid; gap: 8px; margin: 8px 0 4px; padding: 10px 12px 12px; background: var(--primary-soft); color: var(--foreground); border-radius: var(--radius-control); }
	.swaphint p { margin: 0; padding-right: 36px; font-size: var(--fs-md); line-height: 1.35; }
	.swaphint b { font-weight: 600; color: var(--primary-ink); }
	.swaphint .shx { position: absolute; top: 0; right: 0; width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: transparent; color: var(--muted-foreground); }
	.swaphint .shx :global(svg) { width: 18px; height: 18px; }
	.swaphint .shrow { display: flex; gap: 8px; }
	.swaphint .shrow button { flex: 1 1 0; min-width: 0; min-height: var(--control-h); padding-inline: 8px; white-space: nowrap; line-height: 1.2; }
	@media (max-width: 379px) { .swaphint .shrow button { font-size: var(--fs-md); } }
	/* Steigerung/Rückstufung in der Hinweiszeile: Titel mit Wert und „i“ (Begründung in der Blase), darunter „Übernehmen“.
	   Ohne Fläche, damit die Zeile so hoch bleibt wie die Reserve-Frage (N18). */
	.prog-hint { display: grid; gap: 8px; }
	.ph-row { display: flex; align-items: center; gap: 8px; min-height: 44px; width: 100%; padding: 0 12px; border: 0; background: var(--primary-soft); color: var(--primary-ink); text-align: left; border-radius: var(--radius-control); }
	.prog-hint.down .ph-row { background: var(--info-soft); color: var(--info-ink); }
	.ph-row > :global(svg) { width: 18px; height: 18px; flex: none; }
	.ph-row > :global(.chev) { margin-left: auto; width: 16px; height: 16px; }
	.ph-title { font-size: var(--fs-base); line-height: 1.3; min-width: 0; }
	.ph-val { white-space: nowrap; }
	.ph-more { display: grid; gap: 8px; justify-items: start; }
	.prog-hint .tl-bubble { margin: 0; justify-self: stretch; }
	.prog-hint .secondary { min-height: 44px; padding-inline: 14px; }
	.ok-mark { font-size: var(--fs-md); font-weight: 600; color: var(--success-ink); min-height: 44px; display: inline-flex; align-items: center; gap: 4px; }
	.ok-mark :global(svg) { width: 16px; height: 16px; }

	.steppers { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
	.it .steppers { gap: 8px; margin-top: 6px; }
	.steppers.one { grid-template-columns: 1fr; }
	.timerow { margin-top: 10px; }
	.watch { font-variant-numeric: tabular-nums; }
	.watch.running { background: var(--primary); border-color: var(--primary); color: var(--primary-foreground); }
	.row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; border: 1px solid var(--control-border); border-radius: var(--radius-control); overflow: hidden; background: var(--background); }
	.row input { border: 0; border-radius: 0; text-align: center; font: 700 var(--fs-3xl) var(--font-sans); padding: 0 2px; width: 100%; min-height: 48px; background: transparent; }
	.st { border: 0; border-radius: 0; min-height: 48px; padding: 0; font-size: 24px; background: var(--muted); }
	/* Regler der Übungskarte 56 px hoch, −/+ je 44 px breit (V15 b), Beschriftung darunter; das Satz-Sheet behält 48 px */
	.it .st, .it .fld { min-height: 0; height: 56px; }
	/* Einheit unter der Zahl statt daneben: bei 360 px blieben neben „kg“ sonst nur gut 30 px für „62,5“ (G) */
	.fld { position: relative; display: block; min-width: 0; cursor: text; }
	.fld input { height: 100%; min-height: 0; padding: 0 2px; font-size: clamp(20px, 6.4vw, 26px); font-weight: 700; }
	/* Im verbundenen Stepper würde Skalieren abgeschnitten: stattdessen tönen */
	.row .st:active { transform: none; background: color-mix(in oklch, var(--muted), var(--foreground) 12%); }
	.setrow { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin-top: 6px; }
	.setcell { position: relative; display: grid; min-width: 0; }
	/* L-E08: spätere Sätze sichtbar schwächer (gestrichelt), der nächste trägt „antippen“ und den orangen Rand */
	.set.later { border-style: dashed; }
	/* M-12: auffälliger Satz mit Text „prüfen“, nicht nur Farbe */
	.set.check { border-color: var(--warning); }
	.chk { color: var(--warning-ink, var(--foreground)); font-weight: 600; }
	.unadd { position: absolute; top: -10px; right: -10px; width: 44px; height: 44px; min-height: 44px; padding: 0; display: grid; place-items: center; background: transparent; border: 0; color: var(--muted-foreground); }
	.unadd :global(svg) { width: 18px; height: 18px; padding: 3px; border-radius: 50%; background: var(--card); border: 1px solid var(--border); }
	.setrow.plus { grid-template-columns: minmax(0, 1fr) 44px; }
	.addrow { display: flex; gap: 12px; align-items: center; }
	.addset { flex: 1; min-height: 44px; background: transparent; }
	.addset :global(svg) { width: 18px; height: 18px; }
	.sets { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 6px; }
	/* Nächster Satz in Supersatz-Reihenfolge: betonter Rahmen, keine Fläche (gewählt ist nie eine Aktionsfläche, N7) */
	.set.next { border-color: var(--primary); }
	.set { min-height: 56px; flex-direction: column; gap: 0; padding: 4px; font-size: var(--fs-lg); border-width: 2px; scroll-margin-bottom: var(--reveal-bottom, 120px); }
	.set small { font: 500 var(--fs-xs) var(--font-sans); opacity: .9; overflow-wrap: anywhere; }
	/* Ruhige Kachel: nur Werte (18. 12. 2026), 360 px ohne Umbruch */
	.set .sv { display: inline-flex; align-items: center; gap: 2px; font-size: var(--fs-lg); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.set .sv.soll { color: var(--muted-foreground); }
	.set.next .sv.soll { color: var(--foreground); }
	/* Regler nebeneinander, Beschriftung darunter (ruhige Karte) */
	.col { display: grid; gap: 4px; min-width: 0; }
	.cap { margin: 0; text-align: center; font-size: var(--fs-md); color: var(--muted-foreground); line-height: 1.25; }
	.shiftnote { margin: 6px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.skipplan { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 6px; font-size: var(--fs-base); font-variant-numeric: tabular-nums; }
	.skipplan li { display: flex; align-items: center; gap: 8px; }
	.skipval { margin: 0 0 12px; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.skipplan :global(svg) { width: 16px; height: 16px; color: var(--muted-foreground); }
	.set[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); }
	.set .eff { font-weight: 600; opacity: .85; }
	/* Auf der Tönung reicht -ink nur knapp (≥ 4,5 : 1): dort keine Abschwächung über die Deckkraft */
	.set[aria-pressed='true'] small, .set[aria-pressed='true'] .eff { opacity: 1; }
	/* B1 c: bis die Füllung vom Tipp-Punkt (fillFrom, data-fx) fertig ist, bleibt die Fläche ungetönt; die Tönung kommt
	   über den Kreis. Der Rand steht schon wie am Ende (meist war der Satz als nächster ohnehin so umrandet). `:global`, weil
	   nur motion.js das Attribut setzt: Svelte entfernte die Regel sonst als ungenutzt. */
	.set[aria-pressed='true']:global([data-fx='fill']) { background: var(--card); color: var(--foreground); border-color: var(--primary); }
	.drops { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.drops li { display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 10px; background: var(--muted); border-radius: var(--radius-control); font-size: var(--fs-base); }
	.drops li span { flex: 1; min-width: 0; }
	.drops button { flex: none; padding: 0 10px; }
	.it.ok .setrow { margin-top: 10px; }

	/* Ring wie im Wochendiagramm: Zone 2 in --chart-1, Aufwärmen, Cardio und Cool-down in --chart-2 (G) */
	.timer { display: grid; justify-items: center; gap: 14px; margin-top: 14px; --rc: var(--chart-2); }
	.timer[data-zone2='true'] { --rc: var(--chart-1); }
	.dial { position: relative; width: 196px; aspect-ratio: 1; display: grid; place-content: center; justify-items: center; border-radius: 50%; }
	.dial svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
	/* Ring 6 px, in der letzten Stufe 7,5 (Lukas 18. 12. 2026); Farbe und Stärke blenden 600 ms über (Stufen statt Verlauf) */
	.dial circle { fill: none; stroke-width: 6; }
	.dial[data-stage='3'] .fill { stroke-width: 7.5; }
	.dial .track { stroke: var(--muted); }
	/* Läuft der Timer, ändert sich der Ring je Takt nur um Bruchteile eines Pixels: ohne Transition nicht dauernd neu zeichnen. */
	.dial .fill { stroke: var(--rc); stroke-linecap: round; transition: stroke 600ms var(--ease-out), stroke-width 600ms var(--ease-out); }
	.timer:not(.running) .dial .fill { opacity: .6; transition: stroke-dasharray 300ms var(--ease-out), stroke 600ms var(--ease-out), stroke-width 600ms var(--ease-out); }
	/* Zahlen je Theme (R4): Schrift, Gewicht, Laufweite und Größe über --num-* */
	.tm { position: relative; font: var(--num-weight) var(--num-xl)/1 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; transition: color 600ms var(--ease-out); }
	/* Länge der Uhr: 5 Zeichen (10:00) und 7 (1:00:00) kleiner, damit sie im Ring bleiben */
	.tm[data-len='5'] { font-size: calc(var(--num-xl) * 0.85); }
	.tm[data-len='7'] { font-size: calc(var(--num-xl) * 0.65); }
	.donec { position: relative; display: flex; align-items: center; gap: 6px; font: 800 var(--fs-3xl)/1.1 var(--font-display); color: var(--count-3-ink); }
	.donec :global(svg) { width: 22px; height: 22px; }
	.otc { position: relative; margin-top: 4px; font-size: var(--fs-md); font-weight: 600; color: var(--count-3-ink); font-variant-numeric: tabular-nums; }
	.cdslot { min-height: 68px; margin-top: 10px; display: grid; align-items: center; }
	.cdhint { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: var(--radius-control); background: var(--muted); border-left: 4px solid var(--hb); animation: cdin 260ms var(--ease-out) backwards; }
	.cdhint .big { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--hb); color: var(--hon); font: 800 var(--fs-3xl)/1 var(--font-display); font-variant-numeric: tabular-nums; transition: background-color 600ms var(--ease-out); }
	.cdhint .big :global(svg) { width: 22px; height: 22px; }
	.cdhint .htx { display: grid; gap: 2px; min-width: 0; }
	.cdhint .htx b { font-size: var(--fs-lg); font-weight: 700; }
	.cdhint .htx small { font-size: var(--fs-md); color: var(--muted-foreground); }
	@keyframes cdin { from { opacity: 0; transform: translateY(6px); } }
	.askmore { margin-top: 12px; padding: 12px; border-radius: var(--radius-control); background: var(--muted); display: grid; gap: 10px; }
	.askmore p { margin: 0; font-weight: 700; font-size: var(--fs-lg); }
	.askmore div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	/* „Anpassen“ öffnet die Dauer-Knöpfe (E8): Textknopf mit 44 px Trefferfläche im Ring */
	.tot { position: relative; margin-top: 4px; font-size: var(--fs-md); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	/* Tipp auf den Ring öffnet die Dauer-Knöpfe (E8): der ganze Ring ist der Knopf, „Anpassen“ nur für Screenreader */
	.of { position: absolute; inset: 0; border-radius: 50%; background: transparent; border: 0; padding: 0; min-height: 0; }
	.of:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
	.askdev { margin: 8px 0 6px; font-weight: 600; }
	.tbtns { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; width: 100%; }
	.go { min-height: 52px; font-size: var(--fs-xl); gap: 8px; }
	.go :global(svg) { width: 20px; height: 20px; }
	.box :global(svg), .info :global(svg) { width: 22px; height: 22px; }
	.st :global(svg) { width: 20px; height: 20px; }
	.box { width: 52px; height: 52px; padding: 0; font: 700 22px var(--font-display); border-width: 2px; }
	.box.chk { width: 44px; height: 44px; flex: none; }
	/* Skizze komplett-02: runde Haken, leer solange offen; erledigt getönt statt gefüllt (N7) */
	.box.chk { border-radius: 50%; }
	.box.chk[aria-pressed='false'] :global(svg) { visibility: hidden; }
	.it.ok[data-type='check'] { background: var(--primary-soft); border-color: var(--primary); }
	.it.ok[data-type='check'] h3 { color: var(--primary-ink); }
	.it[data-type='check'] h3 { overflow-wrap: anywhere; hyphens: auto; }
	.it[data-type='check'] .ttl2 { position: relative; align-self: stretch; display: flex; flex-direction: column; justify-content: center; }
	.rowtxt { all: unset; cursor: pointer; font: inherit; color: inherit; }
	.rowtxt::after { content: ''; position: absolute; inset: 0; }
	.rowtxt:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; border-radius: 4px; }
	.omit { color: var(--muted-foreground); font-weight: 600; }
	.box[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); }
	.dur { display: grid; grid-template-columns: 52px 52px minmax(0, 1fr) 52px 52px; gap: 6px; align-items: center; margin-top: 10px; }
	.dur button { min-height: 44px; padding: 0; font-variant-numeric: tabular-nums; }
	.dv { text-align: center; color: var(--muted-foreground); }
	.dv b { font: 700 22px var(--font-display); color: var(--foreground, inherit); }
	.add { min-height: 44px; border-style: dashed; background: transparent; gap: 6px; }
	.add :global(svg), .addpart :global(svg) { width: 18px; height: 18px; flex: none; }
	.rm { min-height: 44px; background: transparent; color: var(--destructive-ink); }
	.flagbub { display: grid; gap: 4px; }
	.flagbub p { margin: 0; }
	.skip { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 8px 0 4px; padding: 8px 8px 8px 12px; border: 1px dashed var(--border); border-radius: var(--radius-control); font-size: var(--fs-md); color: var(--muted-foreground); }
	.skip button { min-height: 44px; flex: none; }
	.skip.on { border-style: solid; }

	.fin { margin-top: 16px; display: grid; gap: 16px; }
	.freeempty { display: grid; gap: 12px; }
	.freeempty h2 { margin: 0; font-size: var(--fs-xl); }
	.freeempty p { margin: 0; }
	.freeadd { display: grid; gap: 8px; margin: 12px 0 0; }
	.freeadd .addex { margin-top: 0; }
	.fin h2 { font: var(--page-title-weight, 700) var(--sheet-title-size)/1.15 var(--font-heading); margin: 0; }
	.kpis { margin: -8px 0 0; font-size: var(--fs-base); font-weight: 600; font-variant-numeric: tabular-nums; }
	.kpis span { white-space: nowrap; }
	.nokraft { margin: 0; color: var(--muted-foreground); font-size: var(--fs-md); }
	.checkq { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 12px; border: 1px solid var(--warning); border-radius: var(--radius-control); }
	.checkq p { margin: 0; flex: 1 1 100%; font-size: var(--fs-md); }
	.checkq button { min-height: 44px; }
	.fin label { display: grid; gap: 6px; font-size: var(--fs-base); }
	.fin p { margin: 0; }
	.finacc :global(.act-ico) { width: 22px; height: 22px; }
	.partbody { display: grid; gap: 10px; }
	.parthr { padding: 0 0 10px; }
	.parthr label { display: flex; align-items: center; gap: 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.parthr input { width: 8em; min-height: var(--control-h); text-align: center; font-weight: 600; color: var(--foreground); }
	.morevals { display: inline-flex; align-items: center; gap: 4px; justify-self: start; margin-top: 2px; }
	.morevals :global(svg) { width: 16px; height: 16px; }
	.overq { display: grid; gap: 8px; }
	.overq p { margin: 0; font-size: var(--fs-md); }
	.overopts { display: flex; flex-wrap: wrap; gap: 8px; }
	.addpart { justify-self: start; gap: 6px; }
	.nonepart > span { min-width: 0; }
	.nonepart > button { flex: none; white-space: nowrap; }
	.nonepart { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: var(--row-min-sub); margin: 0; padding: 0 12px; font-size: var(--fs-lg); color: var(--muted-foreground); }
	.takeline { display: grid; gap: 2px; justify-items: start; margin: 8px 0; padding: 10px 12px; border-radius: var(--radius-control); background: var(--muted); }
	.takeline p { margin: 0; font-size: var(--fs-md); }
	.takeline .tl-netonly { display: flex; align-items: center; gap: 6px; color: var(--muted-foreground); }
	.takeline .tl-netonly :global(svg) { width: 16px; height: 16px; flex: none; }
	.addex { display: flex; width: 100%; justify-content: center; align-items: center; gap: 6px; margin-top: 12px; background: transparent; border-style: dashed; }
	.addex :global(svg) { width: 18px; height: 18px; flex: none; }
	.it.dropped h3 { text-decoration: line-through; color: var(--muted-foreground); }
	/* Feste Leiste wie die Schrittnavigation: „Zurück“ als Rahmen, „Einheit speichern“ als einzige Hauptaktion */
	main.finmain { padding-bottom: calc(88px + env(safe-area-inset-bottom)); }
	.finacts { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.8fr); gap: 8px; }
	:global(html:has(main.finmain)) { scroll-padding-bottom: calc(96px + env(safe-area-inset-bottom)); }
	.save:not(:disabled):active, .stepnav .nav:not(:disabled):active { transform: scale(0.98); }
	.saveerr { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.discard { background: transparent; color: var(--muted-foreground); }

	.danger-out { color: var(--destructive-ink); background: transparent; }

	.rest {
		position: fixed; left: 12px; right: 12px; bottom: calc(80px + env(safe-area-inset-bottom)); z-index: 6; background: var(--foreground); color: var(--background);
		padding: 14px; display: grid; gap: 12px; box-shadow: 0 10px 30px var(--shadow-strong);
		transform: translateY(calc(100% + 100px)); transition: transform 200ms var(--ease-out), visibility 0s linear 200ms; border-radius: var(--card-radius); visibility: hidden;
	}
	.rest.show { transform: none; visibility: visible; transition: transform 300ms var(--ease-sheet), visibility 0s; }
	.rtop { display: flex; gap: 14px; align-items: center; }
	.rrir { margin: 2px 0 10px; }
	/* Reserve-Frage auf der Umkehrfläche: Text und Knöpfe in --background wie −15 s/+15 s, gewählt im Akzent der Fläche (Skizze komplett-07) */
	.rrir :global(.rt) { color: var(--background); font-size: var(--fs-base); }
	.rrir :global(.rgrid button), .rrir :global(.fail span) { background: transparent; color: var(--background); border-color: currentColor; }
	.rrir :global(.rgrid button[aria-checked='true']) { background: var(--rest-accent); border-color: var(--rest-accent); color: var(--on-rest-accent); box-shadow: none; }
	.rrir :global(.tl-info) { color: var(--background); }
	.rbtns { display: grid; grid-template-columns: 1fr 1fr 1.4fr; gap: 8px; }
	/* Akzent der Umkehrfläche statt --primary: ≥ 3 : 1 gegen --foreground auch in Klar (Korrektur B4) */
	/* Hauptaktion des Moments (B1): `.primary` bringt Schreibweise und Höhe der Hauptaktion (Korrektur B2, B22) */
	.rest .skip { background: var(--rest-accent); border: 1px solid var(--rest-accent); color: var(--on-rest-accent); font-weight: 700; margin: 0; justify-content: center; box-shadow: none; }
	.rest .num { font: var(--num-weight) var(--num-lg)/1 var(--num-font); letter-spacing: var(--num-tracking); white-space: nowrap; font-variant-numeric: tabular-nums; }
	.rdone, .rnext { margin: 0; font-size: var(--fs-base); line-height: 1.3; }
	.rpush { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: var(--fs-md); line-height: 1.3; }
	.rpush button { min-height: 44px; padding: 0 14px; }
	.rdone { display: flex; align-items: center; gap: 6px; font-weight: 600; }
	.rdone :global(svg) { width: 18px; height: 18px; flex: none; }
	.rnext b { font-weight: 700; }
	/* Balken in den Countdown-Stufen auf eigener dunkler Spur, in jedem Zustand gleich (Lukas 18. 12. 2026) */
	.rb { flex: 1; height: 8px; background: var(--count-track); border-radius: 4px; overflow: hidden; transform-origin: center; }
	.rb span { display: block; height: 100%; transform-origin: left center; transition: background-color 600ms var(--ease-out); }
	.rdone.praise { align-items: flex-start; }
	/* B3 d: kurz vor dem Ende auf --primary (Zustand, kein Übergang) */
	.rest.ending { background: var(--primary); color: var(--primary-foreground); }
	/* Auf der Fläche alle drei als Rahmen in ihrer Schrift; „Weiter“ fett mit 2 px (nicht gestrichelt wie .skip im Block) */
	.rest.ending button { background: transparent; color: var(--primary-foreground); border-color: currentColor; }
	.rest.ending .skip { border: 2px solid currentColor; }
	.rest button { background: transparent; color: var(--background); border-color: currentColor; min-height: 48px; }
	/* M-02 Vorlauf (letzte 10 s): Fläche --primary-soft statt --primary, Restzeit groß */
	.rest[data-mode='pre']:not(.ending) { background: var(--primary-soft); color: var(--foreground); outline: 3px solid var(--primary); }
	.rest[data-mode='pre']:not(.ending) button { color: var(--foreground); }
	/* M-02 vorbei (Variante B, Gruppe G01): ganzer Hintergrund in --primary, Text in seiner Schrift; Zustand statt Animation */
	.rest.over { background: var(--primary); color: var(--primary-foreground); border: 2px solid var(--primary-foreground); }
	.rest.over button { background: transparent; color: var(--primary-foreground); border-color: currentColor; }
	.rest.over .skip { border: 2px solid currentColor; }
	.rlos { margin: 0; font: 800 var(--fs-3xl)/1.15 var(--font-display, inherit); text-transform: uppercase; letter-spacing: 0.01em; overflow-wrap: anywhere; }
	.rsince { margin: 0; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.err { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	/* L-E26 (mit L-V17, L-Z13): iPad quer und breite Fenster – Kopf, Schrittleiste, Pausen-Panel und Speicherleiste in
	   der Spalte von main (760 px), mittig; der Hintergrund der Leisten bleibt randlos */
	@media (min-width: 800px) {
		.bar, .stepnav { padding-inline: max(16px, calc(50% - 364px)); }
		/* niedrige, breite Fenster: Gerätewahl in zwei statt vier Zeilen, START bleibt über der Leiste */
		.acts { grid-template-columns: repeat(4, minmax(0, 1fr)); }
		.rest { left: max(12px, calc(50% - 368px)); right: max(12px, calc(50% - 368px)); }
	}
	@media (prefers-reduced-motion: reduce) {
		.rest, .rest.show, .prog .seg i, .it, .timer:not(.running) .dial .fill { transition: none; }
		.save:not(:disabled):active, .stepnav .nav:not(:disabled):active { transform: none; }
		.cdhint { animation: none; }
		.rb span, .dial .fill, .tm { transition: none; }
	}
</style>
