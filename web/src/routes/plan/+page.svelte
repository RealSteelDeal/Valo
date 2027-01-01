<script>
	import { weekStart } from '$lib/dates.js';
	import { routineLabel, goneText } from '$lib/routineName.js';
	// Plan: Wochenplan (welche Routine an welchem Tag) und die Routinen selbst. Alles hier speichert
	// sofort (nur online) und bietet 5 s „Rückgängig“ statt Rückfragen.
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
	import { routineDays, routineWeekdays, WEEK_ORDER, abPlan, routineFor } from '$lib/schedule';
	import { approxMin } from '$lib/format';
	import { shownDuration } from '$lib/duration.js';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { goalLog, goalFromPlan, goalSince, adoptPlanGoal, goalOf } from '$lib/goal';
	import { routineStats, routineParts, starterOptions, starterRoutine, createRoutine, createRoutines, copyRoutine, archiveRoutine, renameRoutine, saveRoutineOrder, writeDraft, emptyForm, NEW_ROUTINE, NAME_EMPTY, NAME_LONG } from '$lib/routine';
	import { starterAB, DAY_TEMPLATES } from '$lib/suggest';
	import { knownEntries, cachedStatsData, buildActivities } from '$lib/stats';
	import { readActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { move } from '$lib/reorder';
	import { changePlan as savePlanChange, removeRoutine } from '$lib/planActions';
	import { adoptStandardPlan } from '$lib/onboard';
	import { planCheck, hideKeysOf, dayName } from '$lib/plancheck';
	import { coach, legacyAccount } from '$lib/coach';
	import { readCardioLast } from '$lib/sections';
	import { profileField, readProfile } from '$lib/profile';
	import { bodyLog } from '$lib/body';
	import { bodyMore } from '$lib/bodyMore';
	import { tipsState, hide, unhide, hiddenOf } from '$lib/tips';
	import { planUpdate } from '$lib/planupdate';
	import { planEntry, updateCount, NEW_PLAN_PATH } from '$lib/planentry';
	import { onboarding, showSetupCard } from '$lib/onboarding';
	import { rowTitle, topRow, closedChecks } from '$lib/planupdateView';
	import { toaster, takeToast } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import WeekStrip from '$lib/WeekStrip.svelte';
	import { weekDays } from '$lib/today';
	import { planRemind } from '$lib/planRemind';
	import { mondayKey } from '$lib/schedule';
	import { ritualRows, holidayNote } from '$lib/weekRitual';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import PauseSheet from '$lib/PauseSheet.svelte';
	import { progress, pausedDays } from '$lib/progressField';
	import { live, startSession, startFreeSession as startFree } from '$lib/live.svelte.js';
	import { scheduleUploadCheck } from '$lib/push';
	import { unlockAudio } from '$lib/sound';
	import Timer from '@lucide/svelte/icons/timer';
	import Layers from '@lucide/svelte/icons/layers';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import BudgetSheet from '$lib/BudgetSheet.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ListPlus from '@lucide/svelte/icons/list-plus';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import ThisWeek from './ThisWeek.svelte';
	import PlanOffers from './PlanOffers.svelte';
	import RoutinesSection from './RoutinesSection.svelte';
	import RoutineMenu from './RoutineMenu.svelte';
	import CreateSheet from './CreateSheet.svelte';
	import AbPlanSheet from './AbPlanSheet.svelte';
	import { setPlan } from './context.js';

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
	let startV = $state(bodyMore.get().goal ?? null); // Start zum Zielgewicht: ein erreichtes Ziel bleibt es bis 1 kg daneben
	let progV = $state(progress.get());
	const toast = toaster();

	const list = $derived(routines(catalog.templates));
	const own = $derived(list.filter((r) => r.user));
	const plan = $derived(notify.plan);
	const goal = $derived(goalFromPlan(plan, list, { phaseKey: phaseAt(cachedPhaseLog(), new Date()), exercises: catalog.exercises }));
	// Soll seit der Umstellung (Eintrag ab 2000): kein Datum, nur der Hinweis auf die Wochen
	const since = $derived(goalSince(gLog, new Date()));
	const sinceText = $derived(since && since.getFullYear() >= new Date().getFullYear() - 1 ? `Gilt ab Mo ${since.getDate()}.${since.getMonth() + 1}., frühere Wochen bleiben.` : 'Änderungen gelten ab dieser Woche, frühere Wochen bleiben.');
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
	const offlineMsg = 'Routinen ändern geht nur mit Netz.';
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
	// Ausblenden mit Rückgängig (L-S15); dauerhaft zurück über Einstellungen „Tipps und Erfolge“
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
		const result = planUpdate({ list, exercises: catalog.exercises, coach: coachV, goalLog: gLog, plan, entries: knownEntries(cachedStatsData(), catalog), tips: tipsV, now: new Date(), legacy: legacyAccount(), profile: profileV, body: bodyV, goalStart: startV, phaseKey: phaseAt(cachedPhaseLog(), new Date()), progress: progV });
		const count = updateCount(result);
		const top = topRow(result);
		// Teaser ohne Routinennamen vor dem Titel (S23): der Name steht erst auf der Seite „Plan aktualisieren“, wenn es mehrere gibt
		return { count, closes: closedChecks(result), top: top ? rowTitle(top, list.length > 1 ? Object.fromEntries(list.map((r) => [r.id, routineLabel(r.name)])) : {}) : '' };
	});

	// L-S11: Hat „Plan aktualisieren“ einen Vorschlag für genau diese Lücke (Gruppen, Beine/Ziehen/Drücken), verweist der
	// Befund dorthin, statt den Vorschlag im Plan-Check zu wiederholen
	const checkShown = $derived(update?.closes.size ? { ...check, items: check.items.map((it) => (update.closes.has(it.id) && !it.link ? { ...it, link: { href: entry.href, label: 'Vorschlag dazu in Plan aktualisieren' } } : it)) } : check);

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
				// der zuletzt bestätigte Stand, nicht `prev`: Scheiterte die Änderung davor auch, war der nie gespeichert (SEITEN-09)
				notify = { ...notify, plan: readNotify().plan };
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
	const nextMonday = weekStart(today);
	nextMonday.setDate(nextMonday.getDate() + 7);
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

	// geladen und trotzdem leer: ohne Netz und ohne Zwischenspeicher
	let catalogTried = $state(false);
	const noCatalog = $derived(catalogTried && !catalog.templates.length);
	async function reload() {
		catalogTried = false;
		try { catalog = await loadCatalog(); } finally { catalogTried = true; }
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
	let orderChain = Promise.resolve(); // nacheinander wie changePlan
	async function saveOrder(next) {
		const snap = next.map((r) => ({ id: r.id, sort: r.sort }));
		const prevSorts = Object.fromEntries(own.map((r) => [r.id, r.sort]));
		next.forEach((r, i) => (r.sort = i + 1));
		try {
			await (orderChain = orderChain.catch(() => {}).then(() => saveRoutineOrder(snap)));
		} catch (e) {
			for (const r of own) r.sort = prevSorts[r.id];
			toast.show(failedText('Reihenfolge nicht gespeichert', e));
			reload(); // ein Teil kann schon gespeichert sein
		}
	}
	async function act(fn) {
		const r = menuFor;
		menuFor = null;
		if (!navigator.onLine) return toast.show(offlineMsg);
		try {
			await fn(r);
		} catch (e) {
			// der Plan kann sich trotz Fehler geändert haben (Löschen einer Routine, Rückweg gescheitert)
			notify = readNotify();
			gLog = goalLog.get();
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
			const rec = await renameRoutine(r, name);
			if (rec?.archived) {
				// anderswo gelöscht: aus der Liste, sonst stünde sie bis zum nächsten Laden mit neuem Namen da
				catalog.templates.filter((t) => t.id === r.id).forEach((t) => (t.archived = true));
				toast.show(goneText(r.name));
				return;
			}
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
	const cErr = $derived(isAB ? '' : !cName.trim() ? NAME_EMPTY : cName.trim().length > 60 ? NAME_LONG : '');
	const noNet = 'Routinen anlegen geht nur mit Netz.';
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
	function startRoutine(r, budget = null, learned = null) {
		unlockAudio(); // iOS gibt Web Audio erst nach einer Berührung frei
		budgetFor = null;
		startSession(r, catalog, phaseAt(cachedPhaseLog(), new Date()), budget ? { budget, learned } : {});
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
			cMsg = 'Nicht angelegt: Mit deinen Geräten und Einschränkungen bleiben zu wenige Übungen. Im Trainingsprofil kannst du beides ändern.';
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
			goto(NEW_PLAN_PATH, { replace: true });
			return;
		}
		online = navigator.onLine;
		// /plan?pause (Hinweis „Länger nicht da?“ auf Start, Mitteilung „Pause endet“): Pausen-Sheet gleich offen
		if (new URLSearchParams(location.search).has('pause')) {
			pauseOpen = true;
			history.replaceState(history.state, '', location.pathname);
		}
		const v = new URLSearchParams(location.search).get('v');
		let alive = true;
		const openOld = () => {
			if (!v) return false;
			const r = list.find((t) => baseKey(t.key) === v);
			if (r && alive) goto(`/plan/routine?id=${encodeURIComponent(r.id)}`, { replace: true });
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
			}).catch(() => {}).finally(() => (catalogTried = true));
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
		const unMore = bodyMore.on((v) => (startV = v.goal ?? null));
		const unProg = progress.on((v) => (progV = v));
		const unPr = planRemind.on((v) => (prV = v));
		const unOnb = onboarding.on((v) => (onbV = v));
		return () => {
			alive = false;
			unOnb();
			unCoach();
			unTips();
			unProfile();
			unBody();
			unMore();
			unProg();
			unPr();
			removeEventListener('online', on);
			removeEventListener('offline', off);
			unGoal();
			toast.clear();
		};
	});

	// Teile der Seite (context.js): Veränderliches als Getter, Funktionen und Konstanten fest
	setPlan({
		get notify() { return notify; },
		get online() { return online; },
		get coachLocked() { return coachLocked; },
		get sex() { return sex; },
		get progV() { return progV; },
		get list() { return list; },
		get plan() { return plan; },
		get goal() { return goal; },
		get sinceText() { return sinceText; },
		get weekdaysOf() { return weekdaysOf; },
		get planned() { return planned; },
		get unplanned() { return unplanned; },
		get entry() { return entry; },
		get update() { return update; },
		get checkShown() { return checkShown; },
		get planChanged() { return planChanged; },
		get weekEntries() { return weekEntries; },
		get weekActivities() { return weekActivities; },
		get accountSince() { return accountSince; },
		get whoOpen() { return whoOpen; }, set whoOpen(v) { whoOpen = v; },
		get pauseOpen() { return pauseOpen; }, set pauseOpen(v) { pauseOpen = v; },
		get menuFor() { return menuFor; }, set menuFor(v) { menuFor = v; },
		get unownedOnly() { return unownedOnly; },
		get menu() { return menu; },
		get renaming() { return renaming; }, set renaming(v) { renaming = v; },
		get newName() { return newName; }, set newName(v) { newName = v; },
		get renameView() { return renameView; },
		get delAsk() { return delAsk; }, set delAsk(v) { delAsk = v; },
		get delDays() { return delDays; },
		get creating() { return creating; }, set creating(v) { creating = v; },
		get cName() { return cName; }, set cName(v) { cName = v; },
		get cStart() { return cStart; }, set cStart(v) { cStart = v; },
		get cTried() { return cTried; },
		get cMsg() { return cMsg; },
		get starters() { return starters; },
		get isAB() { return isAB; },
		get moreStarts() { return moreStarts; }, set moreStarts(v) { moreStarts = v; },
		get cErr() { return cErr; },
		get cBusy() { return cBusy; },
		get abFor() { return abFor; }, set abFor(v) { abFor = v; },
		get wedCounts() { return wedCounts; }, set wedCounts(v) { wedCounts = v; },
		get abView() { return abView; },
		get abNames() { return abNames; },
		get abProposal() { return abProposal; },
		get abGoal() { return abGoal; },
		get setup() { return setup; },
		get noCatalog() { return noCatalog; },
		reload,
		adoptAB, askRemove, checkAction, checkHide, copy, create, doRename, focusName,
		meta, moveBy, nextHref, openBudget, openCreate, remove, reorderUnplanned, routineName,
		savePlanAsync, showNext, shownMin, startFreeNow, startRename, startRoutine, toast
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
	<div class="tl-cols tl-cols--drop"><div class="tl-col">
	<ThisWeek />

	{#if showNext && plan.length}
		<section aria-labelledby="next-h" data-next-week>
			<SectionTitle icon={CalendarDays} title="Nächste Woche" id="next-h" />
			<div class="week card nextweek">
				<WeekStrip days={nextDays} paused={pausedDays(progV)} label="Nächste Woche" />
			</div>
			{#if nextNote}<p class="nextnote">{nextNote}</p>{/if}
			<a class="btn secondary wide nextbtn" href={nextHref}>{#if nextDone}<CalendarCheck aria-hidden="true" />Woche ansehen{:else}Woche planen{/if}</a>
		</section>
	{/if}

	<!-- Desktop (20. 12. 2026): seit der Tagesliste ist „Diese Woche“ hoch, daher stehen Plan einrichten/Plan-Check/Plan aktualisieren
	     rechts über den Routinen; am Handy bleibt die Reihenfolge des Codes -->
	</div><div class="tl-col">
	<PlanOffers />

	<RoutinesSection />

	<a class="foot card" href="/plan/uebungen"><ListPlus class="fi" aria-hidden="true" /><span>Übungen verwalten</span><ChevronRight class="chev" aria-hidden="true" /></a>
	</div></div>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} onaction={() => toast.current?.action?.run?.()} />

<PlanShareSheet open={shareOpen} content={shareContent} onclose={() => (shareOpen = false)} />

<PauseSheet open={pauseOpen} {plan} {list} {catalog} since={accountSince} goal={goalOf(gLog, catalog.templates)} minutes={shownMin} onclose={() => (pauseOpen = false)} ondone={(text, undo) => toast.show(text, undo)} />

<BudgetSheet open={!!budgetFor} routine={budgetView} {catalog} phaseKey={phaseAt(cachedPhaseLog(), new Date())} entries={weekEntries} onstart={(min, learned) => startRoutine(budgetView, min, learned)} onclose={() => (budgetFor = null)} />

<RoutineMenu />

<CreateSheet />

<AbPlanSheet />

<style>
	section { margin-top: var(--section-gap); }
	.nextweek { padding: 2px 4px; overflow: hidden; }
	.nextnote { margin: 8px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.nextbtn { gap: 6px; margin-top: 10px; }
	.nextbtn :global(svg) { width: 18px; height: 18px; }
	.sharebtn { min-height: 44px; gap: 6px; }
	.sharebtn :global(svg) { width: 18px; height: 18px; }
	.foot { margin-top: 24px; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 14px; color: var(--foreground); text-decoration: none; font-weight: 600; }
	.foot span { flex: 1; }
	.foot :global(.fi) { width: 20px; height: 20px; color: var(--icon); }
	.foot :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); }
</style>
