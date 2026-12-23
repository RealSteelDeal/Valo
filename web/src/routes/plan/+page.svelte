<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import { routineLabel } from '$lib/routineName.js';
	// Plan: Wochenplan (welche Routine an welchem Tag) und die Routinen selbst. Alles hier speichert
	// sofort (nur online) und bietet 5 s „Rückgängig“ statt Rückfragen.
	import Skeleton from '$lib/Skeleton.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { failReason, failedText, networkError } from '$lib/safeSend';
	import { refreshAuthOrLeave } from '$lib/accountApi';
	import { parsePbDate } from '$lib/legacy';
	import { cachedCatalog, loadCatalog, fetchCatalog, routines, baseKey, fromLegacy, resolveRoutine } from '$lib/data';
	import PlanShareSheet from '$lib/PlanShareSheet.svelte';
	import { weekShare } from '$lib/planShare.js';
	import Share from '@lucide/svelte/icons/share';
	import { readNotify } from '$lib/notify';
	import { routineDays, routineWeekdays, WEEK_ORDER, abPlan, dayShort, AB_WEEKDAYS, routineFor } from '$lib/schedule';
	import { approxMin } from '$lib/format';
	import { shownDuration } from '$lib/duration.js';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { goalLog, goalFromPlan, goalSince, adoptPlanGoal, goalOf } from '$lib/goal';
	import { routineStats, routineParts, starterOptions, starterRoutine, createRoutine, createRoutines, copyRoutine, archiveRoutine, renameRoutine, saveRoutineOrder, hasDraft, writeDraft, emptyForm, NEW_ROUTINE } from '$lib/routine';
	import { starterAB, DAY_TEMPLATES } from '$lib/suggest';
	import { knownEntries, cachedStatsData, whoNote, buildActivities } from '$lib/stats';
	import { readActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { move } from '$lib/reorder';
	import { changePlan as savePlanChange, removeRoutine, removeQuestion } from '$lib/planActions';
	import { adoptStandardPlan } from '$lib/onboard';
	import { planCheck, hideKeysOf, dayName } from '$lib/plancheck';
	import { coach, legacyAccount } from '$lib/coach';
	import { readCardioLast } from '$lib/sections';
	import { profileField, readProfile } from '$lib/profile';
	import { loadSiblings, routinePhoto } from '$lib/stockPhotos';
	import { bodyLog } from '$lib/body';
	import { tipsState, hide, unhide, hiddenOf } from '$lib/tips';
	import { planUpdate } from '$lib/planupdate';
	import { planEntry, updateCount, NEW_PLAN_PATH } from '$lib/planentry';
	import { onboarding, showSetupCard } from '$lib/onboarding';
	import { rowTitle, topRow } from '$lib/planupdateView';
	import LockedNote from '$lib/LockedNote.svelte';
	import PlanCheck from '$lib/PlanCheck.svelte';
	import { toaster, takeToast } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import WeekPlan from '$lib/WeekPlan.svelte';
	import WeekStrip from '$lib/WeekStrip.svelte';
	import { weekDays } from '$lib/today';
	import { planRemind } from '$lib/planRemind';
	import { mondayKey } from '$lib/schedule';
	import { ritualRows, holidayNote } from '$lib/weekRitual';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import InfoButton from '$lib/InfoButton.svelte';
	import PauseSheet from '$lib/PauseSheet.svelte';
	import { progress, pausedDays } from '$lib/progressField';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import { LIVE_BLOCKED } from '$lib/words.js';
	import { listIn, listOut, listFlip } from '$lib/motion';
	import SortList from '$lib/SortList.svelte';
	import { live, startSession, startFreeSession as startFree } from '$lib/live.svelte.js';
	import { scheduleUploadCheck } from '$lib/push';
	import { unlockAudio } from '$lib/sound';
	import Play from '@lucide/svelte/icons/play';
	import Timer from '@lucide/svelte/icons/timer';
	import Layers from '@lucide/svelte/icons/layers';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import BudgetSheet from '$lib/BudgetSheet.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import KindIcon from '$lib/KindIcon.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Plus from '@lucide/svelte/icons/plus';
	import ListPlus from '@lucide/svelte/icons/list-plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Copy from '@lucide/svelte/icons/copy';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash from '@lucide/svelte/icons/trash-2';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import WandSparkles from '@lucide/svelte/icons/wand-sparkles';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';

	let catalog = $state(cachedCatalog());
	let notify = $state(readNotify());
	let gLog = $state(goalLog.get());
	let online = $state(true);
	// Spiegel der Kontofelder (userField.get liest localStorage und ist nicht reaktiv)
	let coachV = $state(coach.get());
	// Trainingsprofil verschlüsselt und gesperrt (F-E4, Konzept 4/7.8): Einschränkungen unbekannt → kein Plan-Check,
	// kein Planvorschlag und kein „Plan aktualisieren“, sonst käme ein gemiedener Platz in den Plan.
	let coachLocked = $state(coach.locked());
	let tipsV = $state(tipsState.get());
	let profileV = $state(profileField.get());
	// Festes Stockfoto je Routinen-Art und Geschlecht (18. 12. 2026, Konzept fotos.md)
	const sex = $derived(readProfile(profileV).sex);
	let bodyV = $state(bodyLog.get());
	let progV = $state(progress.get());
	const toast = toaster();

	const list = $derived(routines(catalog.templates));
	const own = $derived(list.filter((r) => r.user));
	const plan = $derived(notify.plan);
	const goal = $derived(goalFromPlan(plan, list, { phaseKey: phaseAt(cachedPhaseLog(), new Date()), exercises: catalog.exercises }));
	// Soll seit der Umstellung (Eintrag ab 2000): kein Datum, nur der Hinweis auf die Wochen
	const since = $derived(goalSince(gLog, new Date()));
	const sinceText = $derived(since && since.getFullYear() >= new Date().getFullYear() - 1 ? `Gilt ab Mo ${since.getDate()}.${since.getMonth() + 1}., frühere Wochen bleiben.` : 'Änderungen gelten ab dieser Woche, frühere Wochen bleiben.');
	$effect(() => loadSiblings(list.map((r) => routinePhoto(r.kind, sex))));
	// Jede Angabe in einer eigenen Zeile mit Icon (Lukas 20. 12. 2026): Kraft- und Ausdauer-Minuten je Teil (steht
	// Ausdauer mit Minuten da, dann auch Kraft), Gesamtdauer, Blöcke. Ausdauer ist geplant, nicht geschätzt, und steht
	// genau wie im Soll; Kraft und Insgesamt sind Schätzungen in 5-Minuten-Schritten (`approxMin`). Die Wochentage stehen
	// in der Tagesspalte, nicht als Zeile.
	// Dauer einer Routine: `modelMin` rechnet (aktuelle Phase, wie auf Start), `shownMin` zeigt den Median der eigenen
	// letzten Einheiten, sobald es drei gibt (duration.js, 23. 12. 2026)
	const modelMin = (r) => routineStats(fromLegacy(r, phaseAt(cachedPhaseLog(), new Date()), catalog.exercises), catalog.exercises).minutes;
	const shownMin = (r) => shownDuration(r, weekEntries, modelMin(r)).minutes;
	const meta = (r) => {
		const res = fromLegacy(r, phaseAt(cachedPhaseLog(), new Date()), catalog.exercises);
		const parts = routineParts(res, catalog.exercises);
		const blocks = routineStats(res, catalog.exercises).blocks;
		const learned = shownDuration(r, weekEntries, parts.total);
		// bliebe neben der geplanten Ausdauer keine Kraft-Zeit übrig, gilt die gerechnete Dauer
		const dur = learned.learned && parts.kraft >= 2.5 && learned.minutes - parts.ausdauer < 5 ? { ...learned, minutes: parts.total, learned: false } : learned;
		const total = approxMin(dur.minutes);
		const aus = Math.round(parts.ausdauer);
		// gelernt: Kraft ist der Rest neben der geplanten Ausdauer, damit die Zeilen zur Gesamtdauer passen
		const kraft = dur.learned ? (parts.kraft >= 2.5 ? approxMin(Math.max(5, dur.minutes - parts.ausdauer)) : 0) : parts.kraft >= 2.5 ? approxMin(parts.kraft) : 0;
		// Gesamtdauer nur, wenn sie mehr sagt als der einzige Teil (keine Dublette „Kraft ca. 50 min · Insgesamt ca. 50 min“)
		const single = !kraft !== !aus ? kraft || aus : 0;
		return [
			kraft > 0 && { icon: Dumbbell, text: `Kraft ca. ${kraft}\u00a0min` },
			aus > 0 && { icon: HeartPulse, text: `Ausdauer ${aus}\u00a0min` },
			total > 0 && total !== single && { icon: Timer, text: `Insgesamt ca. ${total}\u00a0min` },
			{ icon: Layers, text: `${blocks} ${blocks === 1 ? 'Block' : 'Blöcke'}` }
		].filter(Boolean);
	};
	// Zwei Gruppen (Lukas 20. 12. 2026, Variante B): „Im Wochenplan“ fest nach dem ersten Wochentag (der Tag ändert sich
	// im Wochenplan oben), „Nicht im Wochenplan“ in der eigenen Reihenfolge, am Griff sortierbar
	const shown = $derived(own.length ? own : list);
	const weekdaysOf = $derived.by(() => {
		const m = new Map();
		for (const r of shown) m.set(r.id, routineWeekdays(plan, r, list));
		return m;
	});
	const planned = $derived(shown.filter((r) => weekdaysOf.get(r.id)?.length).sort((a, b) => WEEK_ORDER.indexOf(weekdaysOf.get(a.id)[0]) - WEEK_ORDER.indexOf(weekdaysOf.get(b.id)[0])));
	const unplanned = $derived(shown.filter((r) => !weekdaysOf.get(r.id)?.length));
	const offlineMsg = 'Geht nur mit Netz.';
	let shareOpen = $state(false);
	const shareContent = $derived(shareOpen ? weekShare({ plan, list, goal, resolve: (r) => resolveRoutine(r, catalog.exercises, phaseAt(cachedPhaseLog(), new Date())), minutes: shownMin }) : null);
	const check = $derived(planCheck({ plan, list, exercises: catalog.exercises, coach: coachV, profile: profileV, phaseKey: phaseAt(cachedPhaseLog(), new Date()), hidden: hiddenOf(tipsV), now: new Date() }));

	// „Zum Soll zählen“: Ausdauer-Tage aus dem Hinweis zählen zum Soll – über changePlan mit Rückgängig
	function checkAction(it) {
		if (it.action?.kind !== 'count_endurance') return;
		const days = it.action.days;
		const next = plan.map((e) => (days.includes(e.day) && routineFor(e, list)?.kind === 'ausdauer' ? { ...e, optional: false } : e));
		const names = days.map(dayName);
		changePlan($state.snapshot(next), `${names.join(', ')} ${names.length === 1 ? 'zählt' : 'zählen'} jetzt zum Soll`);
	}
	// Ausblenden mit Rückgängig (L-S15); dauerhaft zurück über Einstellungen „Tipps & Erfolge“
	function checkHide(it) {
		const keys = hideKeysOf(it);
		hide(keys);
		toast.show('Hinweis ausgeblendet. Zurückholen unter Einstellungen', () => unhide(keys));
	}

	// „Plan aktualisieren“ (U5): mit eigener Kraft-Routine immer eine Karte (Verzweigung des Konzepts, auch ohne
	// Vorschläge erreichbar), mit Anzahl und der ersten Zeile (mit Routinennamen, weil außerhalb der Routinenkarte).
	// Gerechnet aus Auswertungs-Cache + Outbox wie die Seite; Ansehen geht auch offline, nur das Übernehmen braucht Netz.
	// Ohne Kraft-Routine bleibt nur „Plan vorschlagen“ (Anlege-Pfad), mit ihr ist es der zweitrangige Weg.
	const entry = $derived(planEntry(list));
	const update = $derived.by(() => {
		if (entry.mode !== 'update') return null;
		const result = planUpdate({ list, exercises: catalog.exercises, coach: coachV, goalLog: gLog, plan, entries: knownEntries(cachedStatsData(), catalog), tips: tipsV, now: new Date(), legacy: legacyAccount(), profile: profileV, body: bodyV, phaseKey: phaseAt(cachedPhaseLog(), new Date()), progress: progV });
		const count = updateCount(result);
		const top = topRow(result);
		// Teaser ohne Routinennamen vor dem Titel (S23): der Name steht erst auf der Seite „Plan aktualisieren“, wenn es mehrere gibt
		return { count, top: top ? rowTitle(top, list.length > 1 ? Object.fromEntries(list.map((r) => [r.id, routineLabel(r.name)])) : {}) : '' };
	});

	// L-S11: Gibt „Plan aktualisieren“ Vorschläge, verweisen Befunde zu Gruppen und Bein/Zug/Druck dorthin, statt den
	// Vorschlag im Plan-Check zu wiederholen
	const LINKED = ['major_twice', 'leg_pull_push'];
	const checkShown = $derived(update?.count ? { ...check, items: check.items.map((it) => (LINKED.includes(it.id) && !it.link ? { ...it, link: { href: entry.href, label: 'Vorschlag dazu in Plan aktualisieren' } } : it)) } : check);

	// ---------- Wochenplan ----------
	// Zusatzsatz zur Soll-Zeile („Gilt ab Mo …, frühere Wochen bleiben“) erst nach einer Änderung (Einfach 3.8)
	let planChanged = $state(false);
	// Sofort anzeigen, speichern über planActions (nacheinander); onsaved/onundo: was außer dem Plan mitgeht (Planvorschlag: coach.plan_applied)
	function changePlan(next, text, undoable = true, { onsaved, onundo } = {}) {
		const prev = notify.plan;
		notify = { ...notify, plan: next };
		savePlanChange(next, { prev, templates: catalog.templates, exercises: catalog.exercises }).then(
			({ saved }) => {
				notify = { ...notify, plan: saved.plan };
				gLog = goalLog.get();
				planChanged = true;
				onsaved?.();
				toast.show(text, undoable ? () => { onundo?.(); changePlan(prev, 'Wochenplan zurückgesetzt', false); } : null);
			},
			(e) => {
				notify = { ...notify, plan: prev };
				toast.show(failedText('Wochenplan nicht gespeichert', e));
			}
		);
	}

	// Tag-Sheet (L-S01/L-S04): wartet auf das Speichern, damit ein Fehler im Sheet steht (dort „Erneut versuchen“)
	async function savePlanAsync(next, text) {
		const prev = notify.plan;
		const { saved } = await savePlanChange($state.snapshot(next), { prev, templates: catalog.templates, exercises: catalog.exercises });
		notify = { ...notify, plan: saved.plan };
		gLog = goalLog.get();
		planChanged = true;
		toast.show(text, () => changePlan(prev, 'Wochenplan zurückgesetzt', false));
	}
	// Termin-Modell der Woche: Einheiten aus dem Auswertungsstand und der Outbox, Tage vor der Kontoerstellung ohne Termin
	const weekEntries = $derived(knownEntries(cachedStatsData(), catalog));
	// Sonstige Aktivitäten erledigen einen Ausdauer-Termin am selben Tag (weekSlots)
	const weekActivities = $derived(buildActivities(cachedStatsData(), readActivityQueue(), recentActivityUploads(readUploadedActivities(), cachedStatsData()?.at)));
	const accountSince = $derived.by(() => {
		const t = parsePbDate(pb.authStore.record?.created);
		return Number.isFinite(t) ? new Date(t) : null;
	});
	let whoOpen = $state(false);
	let pauseOpen = $state(false);

	// Nächste Woche (Wochenplanung neu, Lukas 20. 12. 2026): ab Freitag als zweite Leiste mit „Woche planen“ (Tipp auf
	// einen Tag öffnet das Ritual), Mo–Do nur der Textknopf „Nächste Woche planen“. Festgelegt = plan_remind.done.
	let prV = $state(planRemind.get());
	const today = new Date();
	// immer der Montag nach dieser Woche (planWeek liefert montags die laufende Woche, hier heißt es „Nächste Woche“)
	const nextMonday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + 7);
	const nextHref = `/plan/woche?w=${mondayKey(nextMonday)}`;
	const showNext = today.getDay() === 5 || today.getDay() === 6 || today.getDay() === 0;
	const nextDays = $derived(showNext ? weekDays({ plan, list, now: nextMonday, paused: pausedDays(progV) }).map((d) => ({ ...d, today: false })) : []);
	const nextNote = $derived(showNext ? holidayNote(ritualRows({ plan, list, monday: nextMonday, paused: pausedDays(progV) }).rows) : '');
	const nextDone = $derived(prV.done === mondayKey(nextMonday));

	// ---------- Routinen ----------
	let menuFor = $state(null);
	// Griffe immer sichtbar, nur in „Nicht im Wochenplan“ (Lukas 20. 12. 2026; Revision von N22 „Sortieren als Modus“ für
	// diese Liste: die geplanten Routinen stehen fest nach Wochentag, Ziehen gibt es nur dort, wo die Reihenfolge zählt)
	const unownedOnly = $derived(!own.length);
	const keepMenu = holder();
	const menu = $derived(keepMenu(menuFor));
	let renaming = $state(null);
	let newName = $state('');
	const keepRename = holder();
	const renameView = $derived(keepRename(renaming));

	async function reload() {
		catalog = await loadCatalog();
	}
	// Verschieben innerhalb „Nicht im Wochenplan“: die geplanten Routinen behalten ihren Platz in der Gesamtreihenfolge
	// (sie bestimmt die Reihenfolge im Starten-Sheet und bei neuen Kopien)
	function reorderUnplanned(from, to) {
		if (from === to) return;
		const moved = move(unplanned, from, to);
		let k = 0;
		return saveOrder(own.map((r) => (weekdaysOf.get(r.id)?.length ? r : moved[k++])));
	}
	async function reorder(from, to) {
		if (from === to) return;
		return saveOrder(move(own, from, to));
	}
	async function saveOrder(next) {
		const snap = next.map((r) => ({ id: r.id, sort: r.sort }));
		const prevSorts = Object.fromEntries(own.map((r) => [r.id, r.sort]));
		next.forEach((r, i) => (r.sort = i + 1));
		try {
			await saveRoutineOrder(snap);
		} catch (e) {
			for (const r of own) r.sort = prevSorts[r.id];
			toast.show(failedText('Reihenfolge nicht gespeichert', e));
		}
	}
	async function act(fn) {
		const r = menuFor;
		menuFor = null;
		if (!navigator.onLine) return toast.show(offlineMsg);
		try {
			await fn(r);
		} catch (e) {
			toast.show(failedText('nichts geändert', e));
		}
	}
	// Kopieren (L-S03): Kopie direkt unter dem Original, Hinweis mit „Umbenennen“ und „Rückgängig“ (archiviert die Kopie)
	const copy = () =>
		act(async (r) => {
			const rec = await copyRoutine($state.snapshot(r), own, catalog.exercises);
			const i = own.findIndex((x) => x.id === r.id);
			await reload();
			const copied = own.find((x) => x.id === rec.id);
			if (copied && i >= 0) {
				const from = own.indexOf(copied);
				if (from > i + 1) await reorder(from, i + 1);
			}
			toast.show('Kopie angelegt', async () => {
				try {
					await archiveRoutine(rec);
				} catch (e) {
					toast.show(failedText('Kopie nicht entfernt', e));
				}
				await reload();
			}, { action: { label: 'Umbenennen', withUndo: true, run: () => { const c = own.find((x) => x.id === rec.id); if (c) { toast.clear(); renaming = c; newName = c.name; } } } });
		});
	const moveBy = (d) =>
		act(async (r) => {
			const i = unplanned.findIndex((x) => x.id === r.id);
			const to = Math.max(0, Math.min(unplanned.length - 1, i + d));
			if (i >= 0 && i !== to) await reorderUnplanned(i, to);
		});
	// Löschen mit Rückfrage im selben Sheet, wenn die Routine im Wochenplan steht (UX-Prüfung S41): sonst würden
	// ihre Tage still zu Ruhetagen; ohne Plantag reicht das Rückgängig im Hinweis
	let delAsk = $state(false);
	const delDays = $derived(menu ? routineDays(plan, menu, list) : '');
	$effect(() => { if (!menuFor) delAsk = false; });
	const focusNow = (node) => { node.focus(); };
	// Name zuerst (L-S09); nach dem Einblenden des Sheets, damit iOS die Tastatur öffnet, ohne dass der Inhalt springt
	const focusName = (node) => { if (!isAB) setTimeout(() => node.focus({ preventScroll: true }), 300); };
	const askRemove = () => (delDays ? (delAsk = true) : remove());
	const remove = () =>
		act(async (r) => {
			const undo = await removeRoutine(r, { templates: catalog.templates, exercises: catalog.exercises });
			notify = readNotify();
			gLog = goalLog.get();
			toast.show(`${routineLabel(r.name)} gelöscht`, async () => {
				try {
					await undo();
				} catch (e) {
					toast.show(failedText('nicht wiederhergestellt', e));
				}
				notify = readNotify();
				gLog = goalLog.get();
			});
		});
	function startRename() {
		renaming = menuFor;
		newName = menuFor.name;
		menuFor = null;
	}
	async function doRename() {
		const r = renaming;
		const name = newName.trim();
		if (!name || name.length > 60) return;
		renaming = null;
		if (name === r.name) return;
		try {
			await renameRoutine(r, name);
			r.name = name;
		} catch (e) {
			toast.show(failedText('nicht umbenannt', e));
		}
	}

	// ---------- Neue Routine ----------
	let creating = $state(false);
	let cName = $state('');
	let cStart = $state('empty');
	let cTried = $state(false);
	let cMsg = $state('');
	const starters = $derived(starterOptions(catalog.templates, own));
	const isAB = $derived(cStart === 'ab');
	let moreStarts = $state(false);
	const cErr = $derived(isAB ? '' : !cName.trim() || cName.trim().length > 60 ? '1–60 Zeichen' : '');
	const noNet = 'Routinen lassen sich nur mit Netz anlegen.';
	function openCreate() {
		cName = '';
		// gesperrtes Trainingsprofil: Kopie bzw. Leer (Einfach 3.9)
		// A/B nur vorwählen, solange es keine eigene Kraft-Routine gibt; sonst „Leer“ (L-S09)
		cStart = coachLocked || own.some((r) => r.kind === 'kraft') ? (starters.find((o) => o.key === 'empty') ? 'empty' : starters.find((o) => !o.more && o.key !== 'ab')?.key || 'empty') : 'ab';
		moreStarts = false;
		cTried = false;
		cMsg = '';
		creating = true;
	}
	// Sperre gegen einen zweiten Tipp, solange angelegt wird (bei A/B zwei POSTs + Neuladen)
	let cBusy = $state(false);
	async function create() {
		if (cBusy) return;
		cTried = true;
		if (cErr) return;
		cBusy = true;
		cMsg = '';
		try {
			await (isAB ? createAB() : createOne());
		} finally {
			cBusy = false;
		}
	}
	async function createOne() {
		const start = starterRoutine(cStart, catalog.templates, catalog.exercises);
		// Leer: erst im Editor mit dem ersten Block anlegen – PocketBase nimmt keine Routine ohne Block.
		if (!start.blocks.length) {
			writeDraft(NEW_ROUTINE, '', emptyForm(cName.trim(), start.kind));
			creating = false;
			goto(`/plan/routine?id=${NEW_ROUTINE}`);
			return;
		}
		if (!navigator.onLine) {
			cMsg = noNet;
			return;
		}
		try {
			const rec = await createRoutine({ name: cName, kind: start.kind, blocks: start.blocks }, own);
			await reload();
			creating = false;
			goto(`/plan/routine?id=${encodeURIComponent(rec.id)}`);
		} catch (e) {
			cMsg = networkError(e) ? noNet : `Nicht angelegt: ${failReason(e)}`;
		}
	}

	// ---------- Ganzkörper A/B: zwei Routinen, danach Vorschlag für den Wochenplan ----------
	let abFor = $state(null);
	let wedCounts = $state(true);
	const keepAB = holder();
	const abView = $derived(keepAB(abFor));
	// Starten außerhalb des Wochenplans (Refresh 7. 12. 2026): von der Startseite hierher verlegt
	function startRoutine(r, budget = null) {
		unlockAudio(); // iOS gibt Web Audio erst nach einer Berührung frei
		budgetFor = null;
		startSession(r, catalog, phaseAt(cachedPhaseLog(), new Date()), budget ? { budget } : {});
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}
	function startFreeNow() {
		unlockAudio();
		startFree();
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}
	// „Kürzer“ für eine Routine außerhalb des Tagesplans aus dem Menü „⋯“; erst schließt das Menü (keine gestapelten Sheets)
	let budgetFor = $state(null);
	const keepBudget = holder();
	const budgetView = $derived(keepBudget(budgetFor));
	function openBudget() {
		const r = menu;
		menuFor = null;
		setTimeout(() => (budgetFor = r), 350);
	}
	const abPhase = () => ({ phaseKey: phaseAt(cachedPhaseLog(), new Date()), exercises: catalog.exercises });
	const abPair = () => starterAB(catalog.exercises, catalog.templates, $state.snapshot(coachV), { phaseKey: phaseAt(cachedPhaseLog(), new Date()), cardioLast: readCardioLast() });
	// Ohne A/B-Wahl die festen Namen der Tages-Vorlagen: der Hinweis steht dann unsichtbar als Platzhalter (gleiche Höhe)
	const abNames = $derived(isAB ? abPair().map((r) => r.name) : [DAY_TEMPLATES.full_a.name, DAY_TEMPLATES.full_b.name]);
	// Vorschlag aus dem Plan beim Öffnen: „Übernehmen“ ändert `plan` sofort, das Sheet soll beim Ausblenden aber stehen bleiben.
	const abProposal = $derived(abView ? abPlan(abView.plan, list, abView.a, abView.b, { wedCounts }) : null);
	const abGoal = $derived(abProposal ? goalFromPlan(abProposal.plan, list, abPhase()) : null);
	const routineName = (r) => routineLabel(r?.name) || 'Ruhetag';

	async function createAB() {
		// Gesperrtes Trainingsprofil (F-E4): ohne Einschränkungen gewählt käme ein gemiedener Platz in die Routinen
		if (coachLocked) {
			cMsg = 'Ganzkörper A/B braucht dein Trainingsprofil. Erst auf diesem Gerät entsperren.';
			return;
		}
		if (!navigator.onLine) {
			cMsg = noNet;
			return;
		}
		const pair = abPair();
		if (pair.length !== 2) {
			cMsg = 'Nicht angelegt: zu wenige passende Übungen';
			return;
		}
		try {
			const [a, b] = await createRoutines(pair, own);
			await reload().catch(() => {});
			creating = false;
			wedCounts = true;
			abFor = { a: list.find((r) => r.id === a.id) || a, b: list.find((r) => r.id === b.id) || b, plan: $state.snapshot(plan) };
		} catch (e) {
			await reload().catch(() => {});
			const net = networkError(e);
			if (e?.partial?.length) cMsg = `Nur teilweise angelegt: ${e.partial.map((r) => r.name).join(', ')} – bitte prüfen oder löschen.`;
			else cMsg = net ? noNet : `Nicht angelegt: ${failReason(e)}`;
		}
	}
	function adoptAB() {
		const next = abProposal.plan;
		abFor = null;
		changePlan(next, 'Wochenplan angepasst');
	}

	// „Plan einrichten“ (Einfach E7): neues Konto ohne eigene Routine („Später“, offline ohne Entscheidung), oben auf /plan
	let onbV = $state(onboarding.get());
	const setup = $derived(showSetupCard({ record: pb.authStore.record, templates: catalog.templates, state: onbV, place: 'plan' }));

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		// Alter Einstieg /plan?vorschlagen (Lesezeichen, ältere Links): der Planvorschlag ist jetzt der Neustart des Onboardings
		if (new URLSearchParams(location.search).has('vorschlagen')) {
			goto(NEW_PLAN_PATH, { replaceState: true });
			return;
		}
		online = navigator.onLine;
		// /plan?pause (Hinweis „Länger nicht da?“ auf Start, Mitteilung „Pause endet“): Pausen-Sheet gleich offen
		if (new URLSearchParams(location.search).has('pause')) {
			pauseOpen = true;
			history.replaceState(history.state, '', location.pathname);
		}
		const v = new URLSearchParams(location.search).get('v');
		const openOld = () => {
			if (!v) return false;
			const r = list.find((t) => baseKey(t.key) === v);
			if (r) goto(`/plan/routine?id=${encodeURIComponent(r.id)}`, { replaceState: true });
			return !!r;
		};
		if (!openOld()) {
			adoptStandardPlan().then((res) => {
				if (res.catalog) catalog = res.catalog;
				notify = readNotify();
				gLog = goalLog.get();
				openOld();
				// Soll an den Wochenplan angleichen, nur mit frischem Katalog (Prüfung 14. 12., S1)
				return fetchCatalog().then(async (c) => {
					catalog = c;
					await adoptPlanGoal(c);
					gLog = goalLog.get();
				});
			}).catch(() => {});
			refreshAuthOrLeave().then((r) => { if (r === 'ok') notify = readNotify(); });
		}
		const h = takeToast();
		if (h)
			toast.show(
				h.text,
				h.undo &&
					(async () => {
						try {
							await h.undo();
						} catch (e) {
							toast.show(failedText('nicht wiederhergestellt', e));
						}
						await reload().catch(() => {});
						notify = readNotify();
						gLog = goalLog.get();
					})
			);
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const unGoal = goalLog.on((x) => (gLog = x));
		const unCoach = coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; });
		const unTips = tipsState.on((v) => (tipsV = v));
		const unProfile = profileField.on((v) => (profileV = v));
		const unBody = bodyLog.on((v) => (bodyV = v));
		const unProg = progress.on((v) => (progV = v));
		const unPr = planRemind.on((v) => (prV = v));
		const unOnb = onboarding.on((v) => (onbV = v));
		return () => {
			unOnb();
			unCoach();
			unTips();
			unProfile();
			unBody();
			unProg();
			unPr();
			removeEventListener('online', on);
			removeEventListener('offline', off);
			unGoal();
			toast.clear();
		};
	});
</script>

<main class="planpage">
	<!-- ohne Satz unter dem Titel: die Woche steht gleich darunter (L-T30, keine Dublette) -->
	<PageHeader title="Plan" class="phead">
		{#snippet action()}
			<!-- L-S22: Wochenplan teilen (Bild zuerst, Text als zweite Wahl), nie Gesundheitsangaben -->
			{#if plan.length}<button class="tl-textbtn sharebtn" aria-haspopup="dialog" aria-label="Teilen: Wochenplan" onclick={() => (shareOpen = true)}><Share aria-hidden="true" />Teilen</button>{/if}
		{/snippet}
	</PageHeader>

	<!-- Desktop: Woche links; Plan-Check, Plan aktualisieren und Routinen rechts (Spalten etwa gleich hoch, 18. 12. 2026, seit der Tagesliste 20. 12. 2026 so geteilt; vorher Mockup DeskP) -->
	<div class="tl-cols"><div class="tl-col">
	<section aria-labelledby="week-h">
		<SectionTitle icon={CalendarDays} title="Diese Woche" id="week-h" />
		<WeekPlan {plan} {list} paused={pausedDays(progV)} entries={weekEntries} activities={weekActivities} since={accountSince} running={!!live.s} reminder={notify.reminder} onsave={savePlanAsync} onfail={(e) => toast.show(failedText('Wochenplan nicht gespeichert', e))} onstart={(r) => startRoutine(r)} minutes={shownMin} />
		<p class="goalnote">
			{#if goal.kraft || goal.zone2}
				<!-- WHO-Satz als Blase hinter „i“ (L-S01/Ebene 1 (4)): die Zeile nennt nur das Soll -->
				<span class="goalrow">Soll: {goal.kraft}× Kraft · Ausdauer {goal.zone2}&nbsp;min{#if planChanged}. {sinceText}{/if}<InfoButton small title="{goal.zone2}&nbsp;min Ausdauer" controls="who-bubble" bind:open={whoOpen} /></span>
				{#if whoOpen}<span class="tl-bubble" id="who-bubble"><b class="tl-bubble-title">Warum {goal.zone2}&nbsp;min Ausdauer?</b>{whoNote(goal.zone2)}</span>{/if}
			{:else}
				<!-- „Noch kein Trainingstag“ steht schon in der Karte; hier nur die Folge (keine Dublette, Ebene 1 (8)) -->
				Ohne Trainingstag keine Erinnerungen und kein Wochen-Soll.
			{/if}
		</p>
		<!-- Urlaub oder krank (L-S07): nur hier, nicht im Tag-Sheet -->
		<button type="button" class="tl-textbtn pausebtn" onclick={() => (pauseOpen = true)}><CalendarOff aria-hidden="true" />Pause einlegen</button>
		{#if !showNext && plan.length}<a class="tl-textbtn pausebtn" href={nextHref} data-plan-next><CalendarCheck aria-hidden="true" />Nächste Woche planen</a>{/if}
	</section>

	{#if showNext && plan.length}
		<section aria-labelledby="next-h" data-next-week>
			<SectionTitle icon={CalendarDays} title="Nächste Woche" id="next-h" />
			<div class="week card nextweek">
				<WeekStrip days={nextDays} label="Nächste Woche" />
			</div>
			{#if nextNote}<p class="nextnote">{nextNote}</p>{/if}
			<a class="btn secondary wide nextbtn" href={nextHref}>{#if nextDone}<CalendarCheck aria-hidden="true" />Woche ansehen{:else}Woche planen{/if}</a>
		</section>
	{/if}

	<!-- Desktop (20. 12. 2026): seit der Tagesliste ist „Diese Woche“ hoch, daher stehen Plan einrichten/Plan-Check/Plan aktualisieren
	     rechts über den Routinen; am Handy bleibt die Reihenfolge des Codes -->
	</div><div class="tl-col">
	{#if setup}
		<a class="updcard card" href="/willkommen" data-setup>
			<WandSparkles class="ui" aria-hidden="true" />
			<span class="uptx">
				<b>Plan einrichten</b>
				<small>Ein paar Fragen, dann Routinen und Wochenplan als Vorschlag.{#if !online}{' · Nur mit Netz'}{/if}</small>
			</span>
			<ChevronRight class="chev" aria-hidden="true" />
		</a>
	{/if}
	<!-- Solange kein eigener Plan gewählt ist („Plan einrichten“), kein Plan-Check zu einem Plan, den niemand gewählt hat -->
	{#if coachLocked}
		<LockedNote text="Plan-Check, „Plan aktualisieren“ und „Plan vorschlagen“ brauchen dein Trainingsprofil mit den Einschränkungen. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />
	{:else if !setup}
		<PlanCheck result={checkShown} onaction={checkAction} onhide={checkHide} />
	{/if}
	{#if update && !coachLocked}
		<a class="updcard card" href={entry.href} data-entry="update">
			<RefreshCw class="ui" aria-hidden="true" />
			<span class="uptx">
				<b>Plan aktualisieren</b>
				<!-- Zeile mit Teaser (V18 b): „9 Vorschläge · z. B. <erste Zeile>“ -->
				{#if update.count}
					<small>{update.count === 1 ? '1 Vorschlag' : `${update.count} Vorschläge`}{#if update.top}{update.count === 1 ? ': ' : ', z.\u00a0B. '}<span class="uptop">{update.top}</span>{/if}{#if !online}{' · Übernehmen nur mit Netz'}{/if}</small>
				{:else}
					<small>Gerade keine Vorschläge</small>
				{/if}
			</span>
			<ChevronRight class="chev" aria-hidden="true" />
		</a>
	{/if}
	<!-- Neustart des Onboardings (E7, A17): ohne Kraft-Routine der Anlege-Pfad, mit ihr „Ganz neuen Plan vorschlagen“;
	     neben der Karte „Plan einrichten“ entfällt er (ein Einstieg statt zwei, Ebene 1 (8)). Gesperrtes Trainingsprofil
	     (F-E4): ohne Einschränkungen gewählt käme ein gemiedener Platz in den Plan, deshalb erst entsperren. -->
	{#if !setup && coachLocked}
		<button class="suggest" disabled>
			<WandSparkles aria-hidden="true" /><span class="sgtx">{update ? 'Ganz neuen Plan vorschlagen' : 'Plan vorschlagen'}<small>Erst entsperren</small></span>
		</button>
	{:else if !setup && update}
		<!-- Mit eigener Kraft-Routine der seltene Weg: Textknopf unter „Plan aktualisieren“ (V18 b) -->
		<a class="suggest tl-textbtn" href={NEW_PLAN_PATH}><WandSparkles aria-hidden="true" /><span class="sgtx">Ganz neuen Plan vorschlagen{#if !online}<small>Anlegen nur mit Netz</small>{/if}</span></a>
	{:else if !setup}
		<a class="suggest row" href={entry.href}>
			<WandSparkles aria-hidden="true" /><span class="sgtx">Plan vorschlagen{#if !online}<small>Anlegen nur mit Netz</small>{/if}</span>
			<ChevronRight class="chev" aria-hidden="true" />
		</a>
	{/if}

	<section id="routinen" aria-labelledby="routines-h">
		<SectionTitle icon={Dumbbell} title="Routinen" id="routines-h">
			{#snippet action()}
				<!-- „Neu“ und „Übungen“ oben im Kopf statt unter der Liste (L-S16): unten lagen sie hinter der Tab-Leiste -->
				<!-- in einer Spanne: zwei Kinder im Raster des Abschnittstitels brachen in eine zweite Zeile um -->
				<span class="headacts">
					<a class="tl-textbtn headbtn" href="/plan/uebungen">Übungen</a>
					<button class="tl-textbtn headbtn" onclick={openCreate} aria-label="Neu: Routine anlegen"><Plus aria-hidden="true" />Neu</button>
				</span>
			{/snippet}
		</SectionTitle>
		{#if !list.length}
			<Skeleton kind="list" rows={2} label="Routinen werden geladen …" testid="routines-skeleton" />
		{/if}
		{#if planned.length}
			<div class="rgroup" data-testid="routines-planned">
				<h3 class="rgh" id="rg-planned">Im Wochenplan{' '}<small>nach Wochentag</small></h3>
				<ul class="rlist plain" aria-labelledby="rg-planned">
					{#each planned as r (r.id)}
						<li in:listIn out:listOut animate:listFlip>
							<div class="rcard">
								<span class="rday" data-kind={r.kind} aria-hidden="true">
									<span class="rdl">{#each weekdaysOf.get(r.id) as d (d)}<span>{dayShort(d)}</span>{/each}</span>
									<span class="rdm">{#if r.kind === 'ausdauer'}<HeartPulse />{:else}<Dumbbell />{/if}</span>
								</span>
								{@render cardBody(r, weekdaysOf.get(r.id))}
							</div>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if unplanned.length}
			<div class="rgroup" data-testid="routines-unplanned">
				<h3 class="rgh" id="rg-unplanned">Nicht im Wochenplan{#if !unownedOnly && unplanned.length > 1}{' '}<small>am Griff sortieren</small>{/if}</h3>
				{#if unownedOnly}
					<ul class="rlist plain" aria-labelledby="rg-unplanned">
						{#each unplanned as r (r.id)}
							<li in:listIn out:listOut animate:listFlip><div class="rcard free">{@render cardBody(r, [])}</div></li>
						{/each}
					</ul>
				{:else}
					<SortList items={unplanned} key={(r) => r.id} label={(r) => routineLabel(r.name)} onmove={reorderUnplanned} class="rlist" insetBottom={100} sorting={unplanned.length > 1}>
						{#snippet row(r, _i, grip)}
							<div class="rcard free">
								{#if grip}<button {...grip}><GripVertical aria-hidden="true" /></button>{/if}
								{@render cardBody(r, [])}
							</div>
						{/snippet}
					</SortList>
				{/if}
			</div>
		{/if}
		<!-- L-S08: Einheit ohne Routine, Übungen unterwegs wählen; geht ohne Netz -->
		<button class="freestart" data-testid="plan-free" disabled={!!live.s} aria-label={live.s ? `Ohne Routine starten – ${LIVE_BLOCKED}` : 'Ohne Routine starten'} onclick={startFreeNow}><Play aria-hidden="true" /><span class="rtx"><b>Ohne Routine starten</b><small>Übungen unterwegs wählen</small></span></button>
		{#if live.s}<p class="blocked mute" data-testid="live-blocked">{LIVE_BLOCKED}.</p>{/if}
		<button class="newr" onclick={openCreate}><Plus aria-hidden="true" />Neue Routine</button>
	</section>

	<a class="foot card" href="/plan/uebungen"><ListPlus class="fi" aria-hidden="true" /><span>Übungen verwalten</span><ChevronRight class="chev" aria-hidden="true" /></a>
	</div></div>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} onaction={() => toast.current?.action?.run?.()} />

<PlanShareSheet open={shareOpen} content={shareContent} onclose={() => (shareOpen = false)} />

<PauseSheet open={pauseOpen} {plan} {list} {catalog} since={accountSince} goal={goalOf(gLog, catalog.templates)} minutes={modelMin} onclose={() => (pauseOpen = false)} ondone={(text, undo) => toast.show(text, undo)} />

<BudgetSheet open={!!budgetFor} routine={budgetView} {catalog} phaseKey={phaseAt(cachedPhaseLog(), new Date())} onstart={(min) => startRoutine(budgetView, min)} onclose={() => (budgetFor = null)} />

<BottomSheet open={!!menuFor} onclose={() => (menuFor = null)} close={!delAsk} title={routineLabel(menu?.name)}>
	{#if menu && delAsk}
		<div class="delask" role="group" aria-labelledby="delask-q">
			<p id="delask-q">{removeQuestion(routineLabel(menu.name), delDays)}</p>
			<div class="acts">
				<button class="danger-text" onclick={remove}><Trash aria-hidden="true" />Routine löschen</button>
				<button use:focusNow onclick={() => (delAsk = false)}>Abbrechen</button>
			</div>
		</div>
	{:else if menu}
		<div class="acts">
			<button onclick={openBudget} disabled={!!live.s} aria-label={live.s ? `Kürzer: Einheit kürzen – ${LIVE_BLOCKED}` : 'Kürzer: Einheit kürzen'}><Timer aria-hidden="true" />Kürzer</button>
			{#if live.s}<p class="mute blockedm">{LIVE_BLOCKED}.</p>{/if}
			<button onclick={startRename}><Pencil aria-hidden="true" />Umbenennen</button>
			<button onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
			{#if unplanned.length > 1 && unplanned.some((x) => x.id === menu.id)}
				<!-- Nur in „Nicht im Wochenplan“: geplante Routinen stehen nach Wochentag -->
				<button onclick={() => moveBy(-1)} disabled={unplanned[0]?.id === menu.id}><ArrowUp aria-hidden="true" />Nach oben</button>
				<button onclick={() => moveBy(1)} disabled={unplanned.at(-1)?.id === menu.id}><ArrowDown aria-hidden="true" />Nach unten</button>
			{/if}
			<button class="danger-text" onclick={askRemove}><Trash aria-hidden="true" />Löschen</button>
		</div>
		{#if !online}<p class="mute">Änderungen an Routinen gehen nur mit Netz.</p>{/if}
	{/if}
</BottomSheet>

<BottomSheet open={!!renaming} onclose={() => (renaming = null)} title="Umbenennen">
	{#if renameView}
		<form class="rform" onsubmit={(e) => { e.preventDefault(); doRename(); }}>
			<label>Name <input bind:value={newName} maxlength="60" enterkeyhint="done" aria-invalid={!newName.trim()} /></label>
			<button class="primary">Speichern</button>
		</form>
	{/if}
</BottomSheet>

{#snippet thumb(r)}
	{@const p = routinePhoto(r.kind, sex)}
	{#if p}<img class="rphoto" src={p.src} width={p.w} height={p.h} alt="" decoding="async" loading="lazy" />{:else}<KindIcon kind={r.kind} />{/if}
{/snippet}

{#snippet metaLines(r)}
	<span class="rmeta">{#each meta(r) as m, i (i)}<small><m.icon aria-hidden="true" />{m.text}</small>{/each}</span>
{/snippet}

{#snippet cardBody(r, days)}
	<a class="rlink" href="/plan/routine?id={encodeURIComponent(r.id)}">
		{@render thumb(r)}
		<span class="rtx">
			<b>{routineLabel(r.name)}</b>
			{#if days.length}<span class="sr-only">Im Wochenplan: {days.map(dayName).join(', ')}</span>{/if}
			{@render metaLines(r)}{#if hasDraft(r.id)}<span class="draft">Entwurf</span>{/if}
		</span>
	</a>
	<span class="racts">
		{@render goBtn(r)}
		{#if r.user}<button class="more" aria-label="Mehr zu {routineLabel(r.name)}" onclick={() => (menuFor = r)}><Ellipsis aria-hidden="true" /></button>{/if}
	</span>
{/snippet}

{#snippet goBtn(r)}
	<!-- Nur ▷ ohne Wort (Lukas 20. 12. 2026, vorher „▷ Starten“): das Wort nahm dem Namen den Platz; der Name des Knopfs
	     sagt „Starten: …“. Gesperrt bei laufender Einheit mit Satz unter der Liste (L-S05, M-11) -->
	<button class="go tl-textbtn" disabled={!!live.s} aria-label={live.s ? `Starten: ${routineLabel(r.name)} – ${LIVE_BLOCKED}` : `Starten: ${routineLabel(r.name)}`} onclick={() => startRoutine(r)}><Play aria-hidden="true" /></button>
{/snippet}

{#snippet starterCard(o)}
	{@const abLocked = o.key === 'ab' && coachLocked}
	<ChoiceCard class="scard" title={o.label} hint={o.hint} checked={cStart === o.key} disabled={abLocked} onclick={() => (cStart = o.key)}>
		{#if abLocked}<small class="lockwhy">Erst entsperren: braucht dein Trainingsprofil mit den Einschränkungen</small>{/if}
	</ChoiceCard>
{/snippet}

<BottomSheet open={creating} onclose={() => (creating = false)} title="Neue Routine">
	<!-- L-S09: erst der Name (Fokus), darunter „Beginnen mit“; der Knopf sagt, was angelegt wird -->
	<form class="rform" onsubmit={(e) => { e.preventDefault(); create(); }}>
		<div class="cname">
			<p class="abnames" class:off={!isAB} inert={!isAB}>Legt „{abNames[0]}“ und „{abNames[1]}“ an.</p>
			<label class:off={isAB} inert={isAB}>Name <input use:focusName bind:value={cName} maxlength="60" placeholder="z.&nbsp;B. Kraft B" enterkeyhint="done" autocomplete="off" aria-invalid={cTried && !!cErr} />{#if !isAB && cTried && cErr}<small class="perr">{cErr}</small>{/if}</label>
		</div>
		<div class="starts" role="radiogroup" use:radioGroup aria-label="Beginnen mit">
			<span class="lbl">Beginnen mit</span>
			{#each starters.filter((o) => !o.more) as o (o.key)}
				{@render starterCard(o)}
			{/each}
			{#if starters.some((o) => o.more)}
				<Disclosure class="morestarts" summary="Weitere Startpunkte" bind:open={moreStarts}>
					<div class="mstarts">
						{#each starters.filter((o) => o.more) as o (o.key)}
							{@render starterCard(o)}
						{/each}
					</div>
				</Disclosure>
			{/if}
		</div>
		{#if cMsg}<p class="perr" role="alert">{cMsg}</p>{/if}
		<button class="primary big" disabled={cBusy} aria-busy={cBusy}>{cBusy ? 'Legt an …' : isAB ? '2 Routinen anlegen' : 'Routine anlegen'}</button>
	</form>
</BottomSheet>


<BottomSheet open={!!abFor} onclose={() => (abFor = null)} title="Wochenplan anpassen?">
	{#if abView && abProposal}
		<div class="abwrap">
			<p class="mute abintro">Beide Routinen sind angelegt. Vorschlag für die Woche:</p>
			<ul class="abchanges">
				{#each abProposal.changes.filter((c) => AB_WEEKDAYS.includes(c.day)) as c (c.day)}
					<li>
						<b class="abday">{dayShort(c.day)}</b>
						<span class="abtx">
							<span class="abline"><span class="abold">{routineName(c.before)}</span><ArrowRight aria-hidden="true" /><span>{routineLabel(c.after.name)}</span></span>
							<small>{c.time} · zählt zum Soll</small>
						</span>
					</li>
				{/each}
			</ul>
			{#if abProposal.wednesday}
				<label class="abswitch">
					<span><b>Mittwoch: Ausdauer zählt zum Soll</b><small>Aus: Bonus-Tag, zählt nicht zum Soll</small></span>
					<input type="checkbox" role="switch" class="switch" bind:checked={wedCounts} />
				</label>
			{/if}
			<p class="mute abnote">Andere Tage bleiben unverändert. Soll pro Woche danach: {abGoal.kraft}× Kraft · Ausdauer {abGoal.zone2}&nbsp;min.</p>
			<button class="primary big" onclick={adoptAB}>Übernehmen</button>
			<button class="abskip" onclick={() => (abFor = null)}>Nicht jetzt</button>
		</div>
	{/if}
</BottomSheet>

<style>
	section { margin-top: var(--section-gap); }
	.goalnote { margin: 8px 2px 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.pausebtn { gap: 6px; margin-top: 4px; }
	.nextweek { padding: 2px 4px; overflow: hidden; }
	.nextnote { margin: 8px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.nextbtn { gap: 6px; margin-top: 10px; }
	.nextbtn :global(svg) { width: 18px; height: 18px; }
	.pausebtn :global(svg) { width: 18px; height: 18px; }
	.goalrow { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 0 4px; }
	:global(.rlist) { gap: 8px; }
	.plain { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.rcard { display: flex; align-items: stretch; gap: 0; min-height: 72px; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); }
	.rlink { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 72px; padding: 10px 4px 10px 12px; color: var(--foreground); text-decoration: none; border-radius: var(--card-radius); }
	.rlink:active { background: var(--muted); }
	.rphoto { width: 56px; height: 56px; flex: none; object-fit: cover; border-radius: calc(var(--radius) * 0.9 + 4px); background: var(--muted); }
	.rtx { display: grid; min-width: 0; gap: 2px; }
	.rtx b { font-size: var(--fs-xl); font-weight: 600; line-height: 1.25; overflow-wrap: break-word; }
	/* Schmale Geräte (360 px): „Ganzkörper · Rücken“ passt neben Tagesspalte bzw. Griff, Foto und ▷/⋯ (übereinander) in eine Zeile (Lukas 20. 12. 2026) */
	@media (max-width: 380px) {
		.rlink { gap: 10px; padding-left: 10px; }
		.rphoto { width: 48px; height: 48px; }
		.rlink .rtx b { font-size: var(--fs-lg); }
	}
	.rtx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.rmeta { display: grid; }
	.rtx > .draft { justify-self: start; margin: 2px 0 0; }
	/* Icon in der ersten Zeile; mehrere Wochentage brechen nur nach dem Komma um */
	.rmeta small { display: flex; align-items: flex-start; gap: 6px; line-height: 1.35; }
	.rmeta small :global(svg) { width: 14px; height: 14px; flex: none; margin-top: calc((1.35em - 14px) / 2); color: var(--icon); }
	.draft { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: var(--radius-control); background: var(--primary-soft); color: var(--primary-ink); font-size: var(--fs-xs); font-weight: 600; }
	/* Starten: nur ▷ in --primary-ink, 44 × 44, nie gefüllt */
	.go { flex: none; width: 44px; height: 44px; min-height: 44px; padding: 0; justify-content: center; color: var(--primary-ink); }
	.go :global(svg) { width: 22px; height: 22px; }
	.sharebtn { min-height: 44px; gap: 6px; }
	.sharebtn :global(svg) { width: 18px; height: 18px; }
	.freestart { display: flex; align-items: center; width: 100%; margin-top: 8px; gap: 12px; padding: 10px 12px; min-height: var(--row-min-sub); background: var(--card); border: 1px dashed var(--border); border-radius: var(--card-radius); color: var(--foreground); font: inherit; text-align: left; justify-content: flex-start; }
	.freestart > :global(svg) { width: 20px; height: 20px; flex: none; color: var(--primary-ink); }
	.freestart .rtx b { font-size: var(--fs-lg); }
	.freestart:disabled { opacity: 0.55; }
	.more { width: 44px; height: 44px; flex: none; padding: 0; border: 0; border-radius: var(--radius-control); background: transparent; color: var(--muted-foreground); }
	.more :global(svg) { width: 22px; height: 22px; }
	.updcard { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); margin-top: 10px; padding: 10px 12px 10px 14px; color: var(--foreground); text-decoration: none; }
	.updcard:active { background: var(--muted); }
	/* Wie das Akkordeon „Plan-Check“ darüber (Korrektur B2, B38): Icon in einer 32-px-Spalte, Chevron in --info-ink, Titel bündig */
	.updcard :global(.ui) { width: var(--acc-icon); height: var(--acc-icon); margin-inline: calc((32px - var(--acc-icon)) / 2); flex: none; color: var(--icon); }
	.updcard :global(.chev) { width: 20px; height: 20px; flex: none; color: var(--info-ink); }
	.uptx { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.uptx b { font-size: var(--fs-lg); font-weight: 600; }
	.uptx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.uptop { font-size: var(--fs-md); line-height: 1.35; overflow-wrap: anywhere; }
	.suggest.row { display: flex; align-items: center; min-height: 52px; margin-top: 10px; padding: 6px 14px; gap: 10px; border: var(--btn-secondary-border) solid var(--btn-secondary-line); border-radius: var(--radius-control); color: var(--btn-secondary-fg); text-decoration: none; font-size: var(--fs-lg); }
	.suggest.row:active { background: var(--muted); }
	a.suggest.tl-textbtn { margin-top: 4px; }
	.headacts { display: flex; align-items: center; gap: 12px; }
	.headbtn { margin: -8px -4px -8px 0; gap: 2px; }
	.headbtn :global(svg) { width: 18px; height: 18px; }
	.blocked, .blockedm { margin: 8px 2px 0; font-size: var(--fs-md); }
	.rgroup + .rgroup { margin-top: 20px; }
	.rgh { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0 2px 8px; font-size: var(--fs-sm); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted-foreground); }
	.rgh small { font-size: var(--fs-sm); font-weight: 400; letter-spacing: 0; text-transform: none; }
	/* Tagesspalte wie die Wochenleiste: Kürzel groß, darunter der Kreis „geplant“ (gestrichelt, Symbol der Art) */
	.rday { flex: none; align-self: stretch; width: 56px; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 10px 0; border-right: 1px solid var(--border); }
	.rdl { display: grid; justify-items: center; font-size: var(--fs-base); font-weight: 800; line-height: 1.2; }
	.rdm { box-sizing: border-box; width: var(--day-size); height: var(--day-size); border-radius: 50%; display: grid; place-items: center; border: 2px dashed var(--primary); color: var(--primary-ink); }
	.rday[data-kind='ausdauer'] .rdm { border-color: var(--info); color: var(--info-ink); }
	.rdm :global(svg) { width: 16px; height: 16px; }
	/* Nicht im Wochenplan: gestrichelt wie ein freier Tag, Griff links */
	.rcard.free { border-style: dashed; }
	.rcard :global(.grip) { align-self: stretch; height: auto; }
	.racts { flex: none; display: grid; align-content: center; padding-right: 2px; }
	button.suggest { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; margin-top: 10px; padding: 6px 14px; background: transparent; font-family: inherit; }
	.suggest :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.suggest :global(.chev) { margin-left: auto; color: var(--muted-foreground); }
	.sgtx { display: grid; text-align: left; }
	.sgtx small { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); }
	.newr { width: 100%; min-height: 52px; margin-top: 10px; gap: 8px; border-style: dashed; background: transparent; font-size: var(--fs-lg); }
	.newr :global(svg) { width: 20px; height: 20px; }
	.foot { margin-top: 24px; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 14px; color: var(--foreground); text-decoration: none; font-weight: 600; }
	.foot span { flex: 1; }
	.foot :global(.fi) { width: 20px; height: 20px; color: var(--icon); }
	.foot :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); }
	.acts { display: grid; gap: 6px; }
	.delask p { margin: 0 0 12px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: var(--fs-lg); }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger-text { color: var(--destructive-ink); }
	.rform { display: grid; gap: 14px; }
	.rform label { display: grid; gap: 6px; font-weight: 600; }
	.rform input { width: 100%; font-weight: 400; }
	.rform .primary { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.starts, .mstarts { display: grid; gap: 6px; }
	.lbl { font-weight: 600; }
	.cname { display: grid; }
	.cname > * { grid-area: 1 / 1; align-self: start; }
	.cname .off { visibility: hidden; }
	.abnames { margin: 0; padding: 10px 12px; border-radius: var(--radius-control); background: var(--muted); font-size: var(--fs-base); line-height: 1.4; }
	.abwrap { display: grid; gap: 12px; }
	.abintro, .abnote { margin: 0; font-size: var(--fs-md); line-height: 1.4; }
	.abchanges { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.abchanges li { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 12px; border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.abday { width: 28px; flex: none; font: 600 var(--fs-2xl) var(--font-display); color: var(--muted-foreground); }
	.abtx { display: grid; gap: 2px; min-width: 0; }
	.abline { display: flex; flex-wrap: wrap; align-items: center; column-gap: 6px; font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.abline :global(svg) { width: 16px; height: 16px; flex: none; color: var(--muted-foreground); }
	.abold { font-weight: 400; color: var(--muted-foreground); }
	.abtx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.abswitch { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.abswitch b { display: block; font-size: var(--fs-lg); }
	.abswitch small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.4; }
	.abwrap .primary { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.abskip { min-height: 52px; font-size: var(--fs-lg); }
	.perr { color: var(--destructive-ink); font-size: var(--fs-sm); font-weight: 400; margin: 0; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	@media (hover: hover) and (pointer: fine) {
		.rlink:hover, .updcard:hover { background: var(--muted); }
	}
</style>
