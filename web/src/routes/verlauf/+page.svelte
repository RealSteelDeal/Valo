<script>
	import { sheetWithPage } from '$lib/leaveGuard.svelte.js';
	import { serverDate } from '$lib/dates.js';
	import { nextIndex } from '$lib/radioGroup.js';
	import { onMount, tick, untrack } from 'svelte';
	import { goto, afterNavigate } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, routines, fromLegacy } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { asksShoulder, coach } from '$lib/coach';
	import { readOutbox, onOutbox, readUploaded } from '$lib/outbox';
	import { readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { loadStatsData, STATS_FRESH_MS, knownEntries, buildActivities, shoulderEntries, shoulderSeries, weekSummary, loadAverage, weekStart, streakFor } from '$lib/stats';
	import { fmtNum } from '$lib/chart';
	import { sessionEnergy, activityEnergy, bmr } from '$lib/energy';
	import { readProfile, profileValues, profileField } from '$lib/profile';
	import { goalLog, goalOf, goalSince } from '$lib/goal';
	import { trackingOf } from '$lib/exercises';
	import { recentRecords } from '$lib/records';
	import { liftGoals } from '$lib/liftGoals';
	import { goalRows, goalGold } from '$lib/liftGoal';
	import { progress, pausedOf, pauseNow, pauseRun, breakGoal } from '$lib/progressField';
	import PauseSheet from '$lib/PauseSheet.svelte';
	import { routineStats } from '$lib/routine';
	import { showAchievements, startCalm, feierLocked, avoidedKeys } from '$lib/achieve';
	import YearSheet from '$lib/YearSheet.svelte';
	import { yearOffer, yearReview, yearCards, markYearSeen } from '$lib/yearReview';
	import StreakSheet from '$lib/StreakSheet.svelte';
	import MilestoneSheet from '$lib/MilestoneSheet.svelte';
	import MonthSheet from '$lib/MonthSheet.svelte';
	import { monthRow, offerTasks, chooseTask, planDaysOf } from '$lib/monthTask';
	import { milestoneState, milestoneSummary, freshOf, milestoneName, remaining, syncCelebrated, markCelebrated, MILESTONE_IDS } from '$lib/milestones';
	import { weekRings } from '$lib/today';
	import MonthStatsCard from '$lib/MonthStatsCard.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster, showHandoff } from '$lib/toast.svelte.js';
	import StartEmpty from '$lib/StartEmpty.svelte';
	import { placePhoto } from '$lib/stockPhotos';
	import { strengthTrend, strengthJourney } from '$lib/strengthTrend.js';
	import { readChecked } from '$lib/loadRefReview.js';
	import { journeyLine } from '$lib/momentLines.js';
	import { loadUnit } from '$lib/loadRef.js';
	import LoadRefReview from '$lib/LoadRefReview.svelte';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import { exerciseLast, lastLineText } from '$lib/exerciseLast.js';
	import { entriesVolume, avgVolume, volumeRows, planVolume, fmtSets, GROUPS, FOCUS_UNITS, lastByGroup, recencyText } from '$lib/volume';
	import { muscleLabel } from '$lib/muscles';
	import TipCard from '$lib/TipCard.svelte';
	import { pickTips, tipContext, tipsState } from '$lib/tips';
	import { verlaufTabs, shallowGoto } from '$lib/nav';
	import { cardioParts, deviceTabs, inPeriod, metricsFor, mainMetric, cardioSeries, cardioTotals, cardioBests, pulseTrend, pulseTrendText } from '$lib/cardioStats';
	import { activityFields, activityLabel as cardioLabel } from '$lib/cardio';
	import { activityLabel as outsideLabel } from '$lib/activity';
	import { isBriskCardio, briskValue, BRISK_FROM, briskWhy } from '$lib/brisk';
	import WhySheet from '$lib/WhySheet.svelte';
	import { cardioJourney, changeText, metricParts, GOAL_WEEKS } from '$lib/cardioJourney';
	import { bodyLog } from '$lib/body';
	import SessionList from '$lib/SessionList.svelte';
	import PeriodNav from '$lib/PeriodNav.svelte';
	import PeriodView from '$lib/PeriodView.svelte';
	import { TREND_LEAD, periodRange, parsePeriod, periodKey, PERIOD_OPTIONS } from '$lib/period';
	import { space } from '$lib/motion';
	import { breakNotes } from '$lib/breakNotes';
	import { pauseOnDay } from '$lib/pauseRows.js';
	import Skeleton from '$lib/Skeleton.svelte';

	// „Verlauf“ (Verschlanken V20 b, N24): Auswertung und Einheiten-Liste als Segmente Überblick · Übungen · Ausdauer ·
	// Schulter (nur mit Einschränkung) · Einheiten; /auswertung und /einheiten leiten hierher weiter (`legacyTarget`). Der Export liegt seit E2 unter
	// Einstellungen → Daten und Datenschutz (Konzept Einfach 3.0); `?tab=export` leitet dorthin.
	// Hinweise nach dem Speichern bzw. Löschen (Segment „Einheiten“) gelten einmal, nicht nach einem Segmentwechsel
	const NOTICE_PARAMS = ['gespeichert', 'geloescht', 'nachgetragen', 'aktivitaet', 'min', 'doppelt'];

	let tab = $state('woche');
	// Zeitraum im Überblick (Paket 3): Woche | Monat | Jahr mit Blättern, in der Adresse als `z` und `d`
	let pKind = $state('woche');
	let pKey = $state('');
	let notesV = $state(breakNotes.get());
	// Gewählte Übung; leer = zuletzt trainierte (V18), ohne Einheiten Beinpresse
	let exPick = $state('');
	// Reiter der Übungsseite beim Öffnen (18. 12. 2026): aus der Liste „Verlauf“, von einem Bestwert „Bestwerte“
	let exTab = $state('verlauf');
	let data = $state.raw(null);
	let catalog = $state(cachedCatalog());
	let outbox = $state(readOutbox());
	let uploaded = $state(readUploaded());
	let gLog = $state(goalLog.get());
	let coachV = $state(coach.get());
	// „Schulter“ (Segment, Werte, Tipp, Dämpfung) nur mit Schulter-Einschränkung im Profil (Lukas 31. 12. 2026)
	const showShoulder = $derived(asksShoulder(coachV));
	const TABS = $derived(verlaufTabs(showShoulder));
	$effect(() => { if (!TABS.some(([id]) => id === tab)) tab = 'woche'; });
	// Gewichtsverlauf nur für die Rückrechnung „Von Anfang bis heute“ (gesperrt = leer, dann ohne Gewicht)
	let bodyV = $state(bodyLog.get());
	let notifyV = $state(readNotify());
	// Serie mit Pausen (Erfolge EF-1): Pausen am Konto (users.progress), lokal zuerst, offline nachgereicht
	let prog = $state(progress.get());
	let streakOpen = $state(false);
	let milesOpen = $state(false);
	let milesFresh = $state([]);
	let yearOpen = $state(false);
	let monthOpen = $state(false);
	let yearView = $state({ year: 0, cards: [], calm: false });
	let sheetNow = $state(new Date());
	const toast = toaster();

	let actQueue = $state(readActivityQueue());
	let actUploaded = $state(readUploadedActivities());

	const entries = $derived(data ? shoulderEntries(knownEntries(data, catalog, { outbox, uploaded }), showShoulder) : []);
	// Sonstige Aktivitäten (P4-2): ihre zählenden Minuten gehen in die Ausdauer (ein Topf seit 7. 12. 2026).
	const activities = $derived(data ? buildActivities(data, actQueue, recentActivityUploads(actUploaded, data.at)) : []);
	const weeks = $derived(weekSummary(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), activities }));
	const now = $derived(weeks[weeks.length - 1]);
	const paused = $derived(pausedOf(prog));
	// dieselbe Serie wie Startseite und Tipp: über alle Wochen seit der ersten Einheit, nicht nur die 8 der Tabelle
	const streak = $derived(streakFor(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), paused }));
	let today = $state(new Date()); // neu beim Zurückkehren in die App (über Mitternacht offen), wie auf Start
	const pause = $derived(pauseNow(prog, today));
	const pauseSpan = $derived(pause.current ? pauseRun(prog, today) : null);
	// Pause läuft und die Woche hat kein Soll mehr: „Diese Woche“ zeigt die Pause wie die Karte auf Start (31. 12. 2026)
	const pauseWeek = $derived(!!pauseSpan && !!now && !now.kraftSoll && !now.soll);
	// Meilensteine (Erfolge EF-2): immer neu aus Server + Outbox; Zeile erst ab dem ersten erreichten (Einfach 6)
	const byKey = $derived(Object.fromEntries(catalog.exercises.map((e) => [e.key, e])));
	const miles = $derived(data ? milestoneState(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), paused, tracking: (k) => trackingOf(byKey[k]), progress: prog, activities }) : []);
	// Schalter „Erfolge zeigen“ aus (Erfolge K1): keine Zeile „Meilensteine“ und kein „Neu“; Serie und Tabelle bleiben
	const milesSum = $derived(showAchievements(prog) ? milestoneSummary(miles) : null);
	// „Dein Jahr“ (Erfolge EF-4, H2): Zeile vom 15. 12. bis 31. 1. ab 10 Einheiten im Jahr, nur bei „Erfolge zeigen“
	const yearRow = $derived(data ? yearOffer(entries, { now: new Date(), progress: prog, show: showAchievements(prog) }) : null);
	// Monatsaufgabe (Erfolge EF-5, G2): Zeile bei den Meilensteinen, nur bei „Erfolge zeigen“; Vorschläge nur aus dem Plan
	const monthCtx = $derived({ entries, goal: breakGoal(goalOf(gLog, catalog.templates), prog), activities, paused, tracking: (k) => trackingOf(byKey[k]), planDays: planDaysOf(notifyV.plan) });
	const monthRowV = $derived(data && showAchievements(prog) ? monthRow(prog, monthCtx, new Date()) : null);
	const monthOffers = $derived(monthRowV ? offerTasks(monthRowV.m, monthCtx) : []);
	function chooseMonth(task) {
		const before = progress.get();
		progress.set(chooseTask(before, task, new Date()));
		monthOpen = false;
		toast.show(task ? 'Monatsaufgabe gewählt.' : 'Monatsaufgabe beendet.', () => progress.set(before));
	}
	// Serienpfad (Verlauf „Mischung aus 2 und 3“, Entscheidung 7. 12. 2026): die letzten bis zu sechs Wochen ab der Woche
	// der ersten Einheit als Ringpaar, geschafft (Kraft-Soll erreicht) in Gold, pausiert neutral; am Ende die nächste
	// Medaille der Reihe „Serie“ (nur bei „Erfolge zeigen“). Sechs Wochen passen bei 360 px neben die Medaille (G).
	const PATH_WEEKS = 6;
	const pathWeeks = $derived((firstWeek ? weeks.filter((k) => k.start >= firstWeek) : weeks).slice(-PATH_WEEKS).map((k, i, all) => ({
		key: k.key,
		label: i === all.length - 1 ? 'jetzt' : i === 0 ? `KW ${k.week}` : String(k.week),
		rings: weekRings(k) || { kraft: 0, ausdauer: 0, met: false },
		paused: paused(k)
	})));
	const nextSerie = $derived(showAchievements(prog) ? miles.find((m) => m.series === 'serie' && !m.reached) || null : null);
	// Noch keine geschaffte Woche und keine Serie (V7): die Karte „Diese Woche“ zuerst, die Serie darunter mit dem Satz,
	// wie sie startet, statt sechs leerer Ringe als Mahnung oben
	const noSeries = $derived(!showStreak && !pathWeeks.some((k) => k.rings.met));
	const pathNote = $derived.by(() => {
		// Gold erklären nur, wenn ein Ring gold ist; Gold heißt Kraft-Soll (Serie), nicht „Woche geschafft“ (Prüfung 14. 12., G-W2/V7)
		const parts = pathWeeks.some((k) => k.rings.met) ? ['Gold: Kraft-Soll der Woche geschafft.'] : [];
		if (noSeries && now?.kraftSoll) parts.push(`Schaffst du diese Woche ${now.kraftSoll}× Kraft, startet deine Serie.`);
		if (nextSerie) {
			const r = remaining(nextSerie);
			parts.push(`Noch ${r} ${r === 1 ? 'Woche' : 'Wochen'} bis zur Medaille „${milestoneName(nextSerie)}“.`);
		}
		return parts.join(' ');
	});
	// Medaillen-Reihe der Erfolge: die zuletzt erreichten (höchstens vier) und das nächste Ziel mit Rest (G)
	const SERIES_WORD = { serie: 'Serie', soll: 'Soll', einheiten: 'Einheiten', bestwerte: 'Bestwerte', zone2: 'min' };
	const medals = $derived.by(() => {
		const reached = miles.filter((m) => m.reached).sort((a, b) => (a.reachedAt < b.reachedAt ? -1 : a.reachedAt > b.reachedAt ? 1 : 0)).slice(-4);
		return reached.map((m) => ({ id: m.id, n: m.threshold, word: SERIES_WORD[m.series], name: milestoneName(m) }));
	});
	const medalTotal = MILESTONE_IDS.length;
	// Zeile „Serie“ (A21): nur ab Serie ≥ 1 oder bei laufender Pause – ohne Serie gibt es nichts zu schützen (G)
	const showStreak = $derived(streak > 0 || !!pause.current);
	// Tabelle ab der Woche der ersten Einheit bzw. Aktivität statt Zeilen voller Nullen.
	const firstAt = $derived(Math.min(...[entries[0], activities[0]].filter(Boolean).map((x) => +serverDate(x.started))));
	const firstWeek = $derived(Number.isFinite(firstAt) ? weekStart(new Date(firstAt)) : null);
	const shownWeeks = $derived(firstWeek ? weeks.filter((k) => k.start >= firstWeek) : []);
	const range = $derived(periodRange(pKind, pKey, { now: new Date(), first: Number.isFinite(firstAt) ? new Date(firstAt) : null }));
	// Die laufende Woche zeigt die Seite selbst; frühere Wochen, Monat und Jahr die Zeitraum-Ansicht
	const liveWeek = $derived(range.kind === 'woche' && range.current);
	const goalFn = $derived(breakGoal(goalOf(gLog, catalog.templates), prog));
	const pauseDay = $derived(pauseOnDay(prog, notesV));
	function setPeriod(kind, key = '') {
		// Wechsel der Art: der Zeitraum, in dem der gezeigte beginnt (aus KW 47 wird November), sonst der laufende
		// Wochen gehören zum Monat ihres Donnerstags: aus dem Monat in seine erste Woche, aus der Woche über den Donnerstag
		const anchor = kind === 'woche' ? range.weeks[0] || range.start : range.kind === 'woche' ? new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate() + 3) : range.start;
		const from = range;
		pKey = key || (range.current ? '' : periodKey(kind, anchor));
		pKind = kind;
		syncUrl();
		const order = PERIOD_OPTIONS.map((o) => o.key);
		flipTo(() => document.querySelector('#panel .pnav')?.nextElementSibling, from.kind === kind ? Math.sign(range.start - from.start) : Math.sign(order.indexOf(kind) - order.indexOf(from.kind)));
	}
	// Körperprofil verschlüsselt und auf diesem Gerät gesperrt: gesperrt ≠ leer (Korrektur A36)
	let profLocked = $state(!!profileField.locked?.());
	// Aktive kcal der laufenden Woche (Compendium-MET, Schofield-Grundumsatz); null ohne Körperprofil.
	const weekEnergy = $derived.by(() => {
		const profile = profileValues(readProfile());
		const end = new Date(now.start);
		end.setDate(end.getDate() + 7);
		const inWeek = (iso) => { const d = serverDate(iso); return d >= now.start && d < end; };
		const list = entries.filter((e) => inWeek(e.started)).map((e) => sessionEnergy({ kind: e.kind, duration_min: e.duration, cardio: e.cardio, ...(e.prepKnown ? { prep_done: e.prepDone } : {}) }, profile));
		if (list.some((x) => x === null) || !bmr(profile)) return null;
		// Sonstige Aktivitäten mit ihren kcal; „Sonstiges“ hat keinen MET-Wert und trägt nichts bei (G).
		for (const a of activities) if (inWeek(a.started)) {
			const x = activityEnergy({ type: a.type, intensity: a.intensity, duration_min: a.duration }, profile);
			if (x) list.push(x);
		}
		return list.reduce((a, x) => ({ active: a.active + x.active, low: a.low + x.low, high: a.high + x.high }), { active: 0, low: 0, high: 0 });
	});
	// Zügig zählt doppelt (brisk.js): Info-Blatt mit den zügigen Teilen und anstrengenden Aktivitäten der Woche
	let briskSheet = $state(null);
	function briskOfWeek(k) {
		const end = new Date(k.start);
		end.setDate(end.getDate() + 7);
		const inWeek = (v) => { const d = v instanceof Date ? v : serverDate(v); return d >= k.start && d < end; };
		const parts = entries.filter((e) => inWeek(e.started)).flatMap((e) => e.cardio.filter(isBriskCardio))
			.map((c) => ({ label: cardioLabel(c.device), minutes: c.minutes, value: briskValue(c), from: BRISK_FROM[c.device] }));
		const acts = activities.filter((a) => inWeek(a.started) && a.counts && a.brisk).map((a) => ({ label: outsideLabel(a.type), minutes: a.duration }));
		return briskWhy({ parts, acts, extra: k.extra, outside: k.outside });
	}
	// Kennzahlenzeile der Woche (V17 b): Kraft und Ausdauer (ein Topf seit 7. 12. 2026), ohne „–“; der Rest steht in den Akkordeons.
	let whoOpen = $state(false);
	let bestHelp = $state(false);
	const weekKpis = $derived([
		// Soll als Bezug darunter (N13): „120/40 min“ passte bei 360 px nicht in die Zelle
		{ key: 'kraft', label: 'Kraft', value: String(now.kraft), lines: now.kraftSoll ? [`von ${now.kraftSoll}`] : [] },
		{ key: 'zone2', label: 'Ausdauer', value: fmtNum(now.zone2, 0), unit: '\u00a0min', lines: [...(now.soll ? [`von ${now.soll}\u00a0min`] : []), ...(now.extra || now.outside ? [{ text: now.extra ? 'zügig ×2' : 'mit Aktivitäten', info: { label: now.extra ? 'Warum: zügig doppelt' : 'Warum: mit Aktivitäten', onclick: () => (briskSheet = briskOfWeek(now)) } }] : [])] }
	]);
	// Teaser der Akkordeons: je ein Wert ohne Rechnen (N8)
	const loadAvg = $derived(loadAverage(weeks, firstWeek));
	// Ausdauer: Ø der abgeschlossenen Wochen ab der ersten Einheit, höchstens 4 (wie die Trainingslast, G)
	const z2Avg = $derived.by(() => {
		const done = shownWeeks.slice(0, -1).slice(-4);
		return { n: done.length, avg: done.length ? done.reduce((a, k) => a + (k.zone2 || 0), 0) / done.length : 0 };
	});
	// Karte „Deine Zahlen“ (Statistik B, 18. 12. 2026): „Soll erreicht“ über bis zu 12 abgeschlossene Wochen
	const pastWeeks = $derived(weekSummary(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), activities, weeks: 13 + TREND_LEAD }));
	const statWeeks = $derived(pastWeeks.slice(-13));
	// Trainingslast (Paket 3): die zwölf Wochen bis heute, ab der Woche der ersten Einheit
	const loadWeeks = $derived(statWeeks.slice(-12).filter((k) => firstWeek && k.start >= firstWeek));
	const trendWeeks = $derived(pastWeeks.slice(-12 - TREND_LEAD).filter((k) => firstWeek && k.start >= firstWeek));
	// Sätze je Muskelgruppe: große Gruppen mit Soll, die diese Woche schon erreicht sind
	const volTeaserText = $derived.by(() => {
		const withSoll = volume.rows.filter((r) => r.soll > 0);
		if (!withSoll.length) return 'Diese Woche und Ø der letzten Wochen';
		// Solange diese Woche noch kein Satz liegt, sagt „0 von 6“ nichts: dann der Schnitt der letzten Wochen (V49)
		const hasAvg = withSoll.some((r) => r.avg > 0);
		if (!withSoll.some((r) => r.ist > 0) && hasAvg) {
			const reachedAvg = withSoll.filter((r) => (r.avg || 0) >= r.soll).length;
			return `Ø ${volume.avgWeeks} ${volume.avgWeeks === 1 ? 'Woche' : 'Wochen'}: ${reachedAvg} von ${withSoll.length} Muskelgruppen im Soll`;
		}
		const reached = withSoll.filter((r) => (r.ist || 0) >= r.soll).length;
		return `Diese Woche ${reached} von ${withSoll.length} Muskelgruppen im Soll`;
	});
	// Leerzustand: das Soll aus dem Wochenplan als eine Zeile (Einfach 3.5)
	const goalLine = $derived.by(() => {
		// geschützte Leerzeichen: Zahl und Einheit brechen nicht auseinander (360 px)
		const parts = [now.kraftSoll ? `${now.kraftSoll}×\u00a0Kraft` : '', now.soll ? `${now.soll}\u00a0min Ausdauer` : ''].filter(Boolean);
		return parts.length ? `Dein Soll diese Woche: ${parts.join(' · ')}` : '';
	});
	// Frühere Wochen ab hier behalten ihr Soll; ohne Eintrag im Verlauf (Rückfall) kein Datum.
	const since = $derived(goalSince(gLog, new Date()));
	// Trainierte Übungen zuerst, nach der letzten Einheit (V18); die Auswahl gruppiert „Trainiert“ und „Alle Übungen“
	const trainedKeys = $derived.by(() => {
		const last = new Map();
		for (const e of entries) for (const st of e.sets || []) if (st.key && !(last.get(st.key) >= +serverDate(e.started))) last.set(st.key, +serverDate(e.started));
		return [...last.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
	});
	// zuletzt trainierte Kraft-Übung: Tipp „stagnation“ über der Liste (folgt nicht dem offenen Sheet)
	const exKey = $derived(trainedKeys.find((k) => catalog.exercises.some((e) => e.key === k && e.kind === 'kraft')) || 'bp');
	const kraftEx = $derived(catalog.exercises.filter((e) => e.kind === 'kraft' && (!e.archived || e.key === exKey || e.key === exPick)).sort((a, b) => a.name.localeCompare(b.name, 'de')));
	const trainedEx = $derived(trainedKeys.map((k) => kraftEx.find((e) => e.key === k)).filter(Boolean));
	// Übungsseite (Variante A, 18. 12. 2026): die Liste zeigt nur trainierte Kraft-Übungen, `u=` öffnet das Sheet
	const exOpen = $derived(tab === 'uebung' && exPick ? catalog.exercises.find((e) => e.key === exPick) || null : null);
	const exLines = $derived(Object.fromEntries(trainedEx.map((e) => [e.key, lastLineText(exerciseLast(entries, e.key, trackingOf(e)))])));
	function openEx(key, which = 'verlauf') { sheetWithPage(false); exTab = which; exPick = key; syncUrl(); }
	function closeEx() { sheetWithPage(false); exPick = ''; syncUrl(); }
	// L-E05: alte Einträge dieser Übung mit geändertem Bezug prüfen (Sheet „Alte Einträge prüfen“), aus der Übungsseite
	let reviewKey = $state('');
	let checkedV = $state.raw(readChecked());
	function reviewSaved(res) {
		reviewKey = '';
		checkedV = readChecked(); // auch „Alles stimmt“ ändert, welche alten Gewichte zählen
		if (!res) return;
		load();
		toast.show(res.text, async () => { await res.undo(); load(); });
	}
	const shoulder = $derived(shoulderSeries(entries));
	// Kraft · letzte 4 Wochen (L-V01): gedämpft bei Schulter zuletzt ≥ 4 oder offener ärztlicher Freigabe (wie in der Einheit)
	const trend = $derived(strengthTrend(entries, catalog.exercises, { damped: (shoulder.at(-1)?.value ?? 0) >= 4 || coachV?.medical_clearance === 'ja' }));
	function openTrend(key, which = 'verlauf') { setTab('uebung'); if (key) openEx(key, which); }
	// Letzte Bestwerte im Sheet „Meilensteine“ (L-W02): fehlen gedämpft wie die übrige Feier
	// Kraft · von Anfang bis heute (Lukas 23. 12. 2026): gleiche Dämpfung; Trainersatz nur mit „Erfolge zeigen“ und ungedämpft
	const journey = $derived(strengthJourney(entries, catalog.exercises, { damped: trend.damped, checked: checkedV }));
	const journeySince = $derived(journey.since ? journey.since.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');
	const journeyTrainer = $derived(journeyLine({ key: `${new Date().getFullYear()}-${new Date().getMonth() + 1}`, up: journey.up, show: showAchievements(prog) && !journey.damped && !startCalm({ entries, week: now, locked: feierLocked() }) }));
	// Karte „Deine Ziele“ (Kraftziel, Lukas 1. 1. 2027, Wahl 3 B)
	let goalsV = $state(liftGoals.get());
	$effect(() => liftGoals.on((v) => (goalsV = v)));
	const goalList = $derived(goalRows(goalsV, entries, catalog.exercises, checkedV));
	const goalIsGold = $derived(goalGold(entries, catalog.exercises, prog));
	const recDamped = $derived((shoulder.at(-1)?.value ?? 0) >= 4 || feierLocked());
	const recs = $derived(milesOpen && !recDamped ? recentRecords(entries, (k) => trackingOf(byKey[k])) : []);
	const recAvoided = $derived(new Set(avoidedKeys([...new Set(recs.map((r) => r.key))], catalog.exercises, coachV)));
	const recNames = $derived(Object.fromEntries(catalog.exercises.map((e) => [e.key, e.name])));
	// M-08: Gewichtsbezug je Übung in den letzten Bestwerten (B1 `load_ref`)
	const recUnits = $derived(Object.fromEntries(catalog.exercises.map((e) => [e.key, loadUnit(e, trackingOf(e))])));
	// Segment „Ausdauer“ (9. 12. 2026): Cardio-Teile je Gerät wie die Übungen bei Kraft. Geräte nach Nutzung, Zeitraum
	// filtert Verlauf, Summen und Tabelle; Bestwerte und der Puls-Vergleich gelten über alle Zeit.
	let cDev = $state('');
	let cPeriod = $state('');
	let cMetric = $state('');
	const cAll = $derived(cardioParts(entries));
	const cTabs = $derived(deviceTabs(cAll));
	const cDevice = $derived(cTabs.some((t) => t.key === cDev) ? cDev : cTabs[0]?.key || '');
	// L-V12: Aufwärmen (und Cool-down) getrennt vom Hauptteil; Auswahl nur, wenn das Gerät in beiden Rollen vorkommt
	let cRolePick = $state('main');
	const roleOf = (p) => (p.role === 'warm' || p.role === 'cool' ? 'warm' : 'main');
	const cDevParts = $derived(cAll.filter((p) => p.device === cDevice));
	const cBoth = $derived(cDevParts.some((p) => roleOf(p) === 'warm') && cDevParts.some((p) => roleOf(p) === 'main'));
	const cRole = $derived(cBoth ? cRolePick : cDevParts.some((p) => roleOf(p) === 'main') ? 'main' : 'warm');
	const cWarmLabel = $derived(cDevParts.some((p) => p.role === 'cool') ? 'Aufwärmen und Cool-down' : 'Aufwärmen');
	const cParts = $derived(cAll.filter((p) => p.device !== cDevice || roleOf(p) === cRole));
	const cShortMax = $derived(cRole === 'main' && cDevParts.length && cDevParts.filter((p) => roleOf(p) === 'main').every((p) => p.minutes < 10) ? Math.max(...cDevParts.filter((p) => roleOf(p) === 'main').map((p) => p.minutes)) : 0);
	const cShown = $derived(inPeriod(cParts, cPeriod, new Date()));
	const cMetrics = $derived(metricsFor(cDevice, cShown));
	const cKey = $derived(cMetrics.includes(cMetric) ? cMetric : cMetrics[0] || 'minutes');
	const cSeries = $derived(cardioSeries(cShown, cDevice, cKey));
	const cTotals = $derived(cardioTotals(cShown, cDevice));
	const cBests = $derived(cRole === 'main' ? cardioBests(cParts, cDevice) : []);
	const cTrend = $derived(pulseTrendText(pulseTrend(cParts, cDevice), fmtDay));
	// Gerät mit eigenen Feldern, aber noch ohne Hauptwert: Hinweis, wo die Werte eingetragen werden
	const cNoValues = $derived(!!cDevice && activityFields(cDevice).length > 0 && !mainMetric(cDevice, cParts) && !cParts.some((p) => p.device === cDevice && p.distance_km > 0));
	const cRows = $derived(cShown.filter((p) => p.device === cDevice).reverse());
	// „Von Anfang bis heute“: Start (gemessen oder zurückgerechnet), heute, Ziel; über alle Zeit, nie gespeichert
	const cJourney = $derived(cDevice && cRole === 'main' ? cardioJourney(cParts, cDevice, { body: bodyV, now: new Date() }) : null);
	let jOpen = $state({});
	const fmtShort = (d) => d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' });
	const journeyKpis = (r) => [
		...(r.single ? [] : [{ key: 'start', label: r.start.estimated ? 'Anfang · geschätzt' : 'Anfang', ...metricParts(r.key, r.start.value, cDevice), lines: [fmtShort(r.start.date)] }]),
		{ key: 'today', label: 'Letztes Mal', ...metricParts(r.key, r.today.value, cDevice), lines: [r.single ? fmtShort(r.today.date) : `${fmtShort(r.today.date)} · ${changeText(r)} seit Anfang`] },
		{ key: 'goal', label: r.goal.basis === 'hold' ? 'Ziel · halten' : `Ziel · ${GOAL_WEEKS}\u00a0Wochen`, ...metricParts(r.key, r.goal.value, cDevice), lines: [r.goal.basis === 'trend' ? 'aus deinem Trend' : r.goal.basis === 'hold' ? '' : 'Annahme'] }
	];
	const pendingCount = $derived(entries.filter((e) => e.pending).length);
	const pendingActs = $derived(activities.filter((a) => a.pending).length);
	// Sätze je Muskelgruppe: laufende Woche und Ø der abgeschlossenen Wochen (höchstens 4)
	const volume = $derived.by(() => {
		const today = new Date();
		const from = weekStart(today);
		const to = new Date(from);
		to.setDate(to.getDate() + 7);
		const avg = avgVolume(entries, catalog.exercises, { now: today });
		const ist = entriesVolume(entries, catalog.exercises, { from, to });
		const soll = planVolume(notifyV.plan, routines(catalog.templates), catalog.exercises, { phaseKey: phaseAt(cachedPhaseLog(), today) });
		// Neutraler Hinweis nur nach 4 vollen Wochen: Schwerpunkt im Mittel unter etwa 10 Sätzen (ACSM 2026)
		const low = avg.weeks === 4 ? (coachV.focus || []).filter((g) => (avg.focus[g]?.sets ?? 0) < 10) : [];
		const focusNotes = low.map((g) => {
			const label = GROUPS.find((x) => x.key === g)?.label || g;
			const unit = (FOCUS_UNITS[g] || []).length > 1 ? `${muscleLabel(avg.focus[g]?.unit?.[0])} ` : '';
			return `Schwerpunkt ${label}: ${unit}im Schnitt ${fmtSets(avg.focus[g]?.sets || 0)} Sätze pro Woche in den letzten 4 abgeschlossenen Wochen. Für Muskelaufbau helfen etwa 10 [ACSM 2026].`;
		});
		return { rows: volumeRows({ soll, ist, avg }), avgWeeks: avg.weeks || 4, labels: { name: 'Muskelgruppe', soll: 'Soll', ist: 'Diese Woche', avg: `Ø ${avg.weeks || 4} Wo.` }, focusNotes };
	});
	// „Zuletzt belastet“ (Paket 3): nur mit einem Arbeitssatz in den letzten 4 Wochen; Teaser nennt die jüngste Belastung
	const recent = $derived(lastByGroup(entries, catalog.exercises, { now: new Date() }));
	const recentTop = $derived.by(() => {
		const hit = recent.filter((r) => r.daysAgo != null);
		if (!hit.length) return null;
		const min = Math.min(...hit.map((r) => r.daysAgo));
		const names = hit.filter((r) => r.daysAgo === min).map((r) => r.label);
		return { text: recencyText(min), names: names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ') };
	});
	// Tipps: je Abschnitt höchstens einer, einmal gewählt, sobald die Daten da sind (Übung: je gewählter Übung).
	let sectionTips = $state({ woche: null, schulter: null, ausdauer: null });
	let exTip = $state(null);
	let tipsPicked = false;
	let exTipKey = null;
	function tipCtx() {
		const today = new Date();
		return tipContext({ entries, catalog, coach: coachV, profile: readProfile(), plan: notifyV.plan, list: routines(catalog.templates), now: today, goalLog: gLog, phaseKey: phaseAt(cachedPhaseLog(), today), goal: breakGoal(goalOf(gLog, catalog.templates), prog) });
	}
	$effect(() => {
		if (!data || tipsPicked) return;
		tipsPicked = true;
		const ctx = untrack(tipCtx);
		sectionTips = {
			woche: pickTips(ctx, 'auswertung', { only: ['soll_missed', 'fatigue'] })[0] || null,
			schulter: pickTips(ctx, 'auswertung', { only: ['shoulder_rise'] })[0] || null,
			// Im Segment „Ausdauer“ selbst kein Link auf genau diese Seite (V34)
			ausdauer: ((t) => (t ? { ...t, link: null } : null))(pickTips(ctx, 'auswertung', { only: ['cardio_values'] })[0])
		};
	});
	$effect(() => {
		const k = exKey;
		if (!data || k === exTipKey) return;
		exTipKey = k;
		exTip = pickTips(untrack(tipCtx), 'auswertung', { only: ['stagnation'], arg: k })[0] || null;
	});
	function syncUrl() {
		const u = new URL(location.href);
		u.searchParams.set('tab', tab);
		for (const k of NOTICE_PARAMS) u.searchParams.delete(k);
		if (tab === 'uebung' && exPick) u.searchParams.set('u', exPick); else u.searchParams.delete('u');
		if (tab === 'ausdauer' && cDevice) u.searchParams.set('g', cDevice); else u.searchParams.delete('g');
		if (tab === 'woche' && !liveWeek) { u.searchParams.set('z', range.kind); u.searchParams.set('d', range.key); } else { u.searchParams.delete('z'); u.searchParams.delete('d'); }
		goto(u, { shallow: true, replace: true });
	}
	// b5 (28. 12. 2026): Reiter und Zeitraum blättern um, in die Richtung des Wechsels
	const flipTo = (find, dir) => { if (dir) tick().then(() => space.turn?.(find(), dir)); };
	function setTab(t) {
		const at = (id) => TABS.findIndex(([x]) => x === id);
		const dir = Math.sign(at(t) - at(tab));
		tab = t;
		syncUrl();
		ensureData();
		flipTo(() => document.getElementById('panel'), dir);
	}
	let tabsAtEnd = $state(true);
	const atEnd = (node) => node.scrollLeft + node.clientWidth >= node.scrollWidth - 2;
	// rollbare Leiste bei 360 px: der gewählte Reiter bleibt im Bild
	$effect(() => { document.getElementById(`tab-${tab}`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); });
	// Segmentleiste (V30): ein Tab-Stopp, Pfeiltasten und Pos1/Ende wechseln das Segment (ARIA-Muster „Tabs“, Aktivierung folgt dem Fokus)
	function tabKey(e) {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const j = nextIndex(e.key, TABS.findIndex(([id]) => id === tab), TABS.length);
		if (j < 0) return;
		e.preventDefault();
		setTab(TABS[j][0]);
		document.getElementById(`tab-${TABS[j][0]}`)?.focus();
	}

	// Die Auswertungsdaten (alle Einheiten, Sätze, Cardio, Aktivitäten) lädt die Seite erst, wenn ein Auswertungs-Segment
	// aktiv ist bzw. wird: Das Segment „Einheiten“ holt seine Liste selbst, sonst liefe alles doppelt (schlechter Empfang).
	let loadStarted = false;
	function ensureData() {
		if (tab === 'einheiten' || loadStarted) return;
		loadStarted = true;
		load();
	}
	// Server-Stand der Einheiten-Liste je Seitenaufruf: Ein Segmentwechsel baut SessionList neu auf, lädt aber nicht neu.
	const listCache = {};

	// Ein Laden zur Zeit (SEITEN-15): Ein zweiter Aufruf (Outbox leer, Bearbeiten gespeichert) merkt sich nur, dass
	// danach noch einmal geladen wird; vorher konnte der ältere Stand den neueren überschreiben.
	let loading = false;
	let loadAgain = false;
	async function load() {
		if (loading) { loadAgain = true; return; }
		loading = true;
		try {
			do {
				loadAgain = false;
				catalog = await loadCatalog();
				goalLog.sync();
				const synced = progress.sync();
				data = await loadStatsData({ maxAge: STATS_FRESH_MS });
				uploaded = readUploaded();
				actUploaded = readUploadedActivities();
				seedMilestones(synced);
			} while (loadAgain);
		} finally {
			loading = false;
		}
	}
	// Erster Start (P3-A22): Fehlt `celebrated`, gelten schon erreichte Meilensteine still als gefeiert; gezeigte
	// Serien-Tipps (`streak:<n>`) werden übernommen. Nur mit frischem Serverstand und nach dem Abgleich des Kontofelds,
	// sonst hielte ein Gerät ohne Daten Bestand für neu bzw. überdeckte einen „Neu“-Stand eines anderen Geräts.
	async function seedMilestones(synced) {
		try { await synced; } catch { return; }
		if (!data || data.offline || !data.at) return;
		const cur = progress.get();
		const state = milestoneState(knownEntries(data, catalog), { goal: breakGoal(goalOf(goalLog.get(), catalog.templates), cur), paused: pausedOf(cur), tracking: (k) => trackingOf(byKey[k]), progress: cur, activities });
		const next = syncCelebrated(cur, state, { seen: tipsState.locked?.() ? null : tipsState.get().seen });
		if (next) progress.set(next);
	}
	// „Neu“ bleibt sichtbar, solange das Sheet offen ist; gemerkt als gefeiert wird beim Öffnen (P3 3.7)
	function openMiles() {
		milesFresh = freshOf(miles).map((m) => m.id);
		milesOpen = true;
		const next = markCelebrated(progress.get(), milesFresh);
		if (next) progress.set(next);
	}

	// gerechnet beim Öffnen; „Neu“ gilt ab dann als gesehen (am Konto, alle Geräte)
	function openYear() {
		if (!yearRow) return;
		const goal = breakGoal(goalOf(gLog, catalog.templates), prog);
		const review = yearReview(entries, yearRow.year, { goal, progress: prog, tracking: (k) => trackingOf(byKey[k]), activities });
		yearView = { year: yearRow.year, cards: yearCards(review), calm: startCalm({ entries, week: now, locked: feierLocked() }) };
		yearOpen = true;
		const next = markYearSeen(progress.get(), yearRow.year);
		if (next) progress.set(next);
	}

	const fmtWhen = (iso) => new Date(iso).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
	// „2 Einheiten und 1 Aktivität noch nicht hochgeladen“
	function pendingText(n, m) {
		const parts = [n ? `${n} ${n === 1 ? 'Einheit' : 'Einheiten'}` : '', m ? `${m} ${m === 1 ? 'Aktivität' : 'Aktivitäten'}` : ''].filter(Boolean);
		return `${parts.join(' und ')} noch nicht hochgeladen`;
	}
	function openStreak() {
		sheetNow = new Date();
		streakOpen = true;
	}
	// Eine Pause an einem Ort (20. 12. 2026): das Serien-Sheet schließt, das Pause-Sheet öffnet (keine gestapelten Sheets)
	let pauseOpen = $state(false);
	function onpause() {
		streakOpen = false;
		pauseOpen = true;
	}
	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });

	// Segment und Übung folgen der Adresse bei jeder Navigation, nicht nur beim ersten Aufbau: Der Tab „Verlauf“ führt
	// innerhalb von /verlauf zum Überblick zurück, ohne dass SvelteKit die Seite neu aufbaut.
	afterNavigate((nav) => {
		const { to } = nav;
		if (shallowGoto(nav) || !to?.url || !pb.authStore.isValid) return;
		const q = to.url.searchParams;
		if (q.get('tab') === 'gewicht') { goto('/koerper', { replace: true }); return; } // Gewicht ist jetzt unter „Körper“
		if (q.get('tab') === 'export') { goto('/einstellungen/daten#export', { replace: true }); return; }
		tab = TABS.some((t) => t[0] === q.get('tab')) ? q.get('tab') : 'woche';
		if (q.get('u')) { exPick = q.get('u'); sheetWithPage(true); }
		if (q.get('g')) cDev = q.get('g');
		const per = parsePeriod(q.get('z'), q.get('d'));
		pKind = per.kind;
		pKey = q.get('d') ? per.key : '';
		ensureData();
	});

	onMount(() => {
		showHandoff(toast);
		if (!pb.authStore.isValid) { goto('/'); return; }
		const offGoal = goalLog.on((v) => (gLog = v));
		const offCoach = coach.on((v) => (coachV = v));
		const offBody = bodyLog.on((v) => (bodyV = v));
		const offProg = progress.on((v) => (prog = v));
		const offProf = profileField.on((_, st) => (profLocked = !!st?.locked));
		const offNotes = breakNotes.on((v) => (notesV = v));
		const offOutbox = onOutbox((items) => { outbox = items; uploaded = readUploaded(); if (!items.length && loadStarted) load(); });
		const offActs = onActivityQueue((items, rec) => {
			actQueue = items;
			if (rec) actUploaded = readUploadedActivities();
		});
		const wake = () => { if (document.visibilityState === 'visible') today = new Date(); };
		document.addEventListener('visibilitychange', wake);
		return () => { document.removeEventListener('visibilitychange', wake); offGoal(); offCoach(); offBody(); offProg(); offProf(); offNotes(); offOutbox(); offActs(); toast.clear(); };
	});
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import PageHeader from '$lib/PageHeader.svelte';
	import SeriesCard from './SeriesCard.svelte';
	import WeekNow from './WeekNow.svelte';
	import StrengthTrend from './StrengthTrend.svelte';
	import StrengthJourney from './StrengthJourney.svelte';
	import LiftGoals from './LiftGoals.svelte';
	import AchieveCard from './AchieveCard.svelte';
	import WeekDetails from './WeekDetails.svelte';
	import CardioTab from './CardioTab.svelte';
	import ShoulderTab from './ShoulderTab.svelte';
	import { setHistory } from './context.js';

	// Teile der Seite (context.js): Veränderliches als Getter, Funktionen und Konstanten fest
	setHistory({
		get monthOpen() { return monthOpen; }, set monthOpen(v) { monthOpen = v; },
		get entries() { return entries; },
		get weeks() { return weeks; },
		get now() { return now; },
		get streak() { return streak; },
		get pause() { return pause; },
		get pauseSpan() { return pauseSpan; },
		get today() { return today; },
		get pauseWeek() { return pauseWeek; },
		get milesSum() { return milesSum; },
		get yearRow() { return yearRow; },
		get monthRowV() { return monthRowV; },
		get pathWeeks() { return pathWeeks; },
		get nextSerie() { return nextSerie; },
		get pathNote() { return pathNote; },
		get medals() { return medals; },
		get showStreak() { return showStreak; },
		get firstWeek() { return firstWeek; },
		get shownWeeks() { return shownWeeks; },
		get profLocked() { return profLocked; },
		get weekEnergy() { return weekEnergy; },
		get whoOpen() { return whoOpen; }, set whoOpen(v) { whoOpen = v; },
		get bestHelp() { return bestHelp; }, set bestHelp(v) { bestHelp = v; },
		get weekKpis() { return weekKpis; },
		get loadAvg() { return loadAvg; },
		get z2Avg() { return z2Avg; },
		get loadWeeks() { return loadWeeks; },
		get trendWeeks() { return trendWeeks; },
		get volTeaserText() { return volTeaserText; },
		get since() { return since; },
		get shoulder() { return shoulder; },
		get trend() { return trend; },
		get journey() { return journey; },
		get goalList() { return goalList; },
		get goalIsGold() { return goalIsGold; },
		get journeySince() { return journeySince; },
		get journeyTrainer() { return journeyTrainer; },
		get cDev() { return cDev; }, set cDev(v) { cDev = v; },
		get cPeriod() { return cPeriod; }, set cPeriod(v) { cPeriod = v; },
		get cMetric() { return cMetric; }, set cMetric(v) { cMetric = v; },
		get cTabs() { return cTabs; },
		get cDevice() { return cDevice; },
		get cRolePick() { return cRolePick; }, set cRolePick(v) { cRolePick = v; },
		get cBoth() { return cBoth; },
		get cRole() { return cRole; },
		get cWarmLabel() { return cWarmLabel; },
		get cShortMax() { return cShortMax; },
		get cMetrics() { return cMetrics; },
		get cKey() { return cKey; },
		get cSeries() { return cSeries; },
		get cTotals() { return cTotals; },
		get cBests() { return cBests; },
		get cTrend() { return cTrend; },
		get cNoValues() { return cNoValues; },
		get cRows() { return cRows; },
		get cJourney() { return cJourney; },
		get jOpen() { return jOpen; },
		get volume() { return volume; },
		get recent() { return recent; },
		get recentTop() { return recentTop; },
		fmtDay, fmtShort, journeyKpis, medalTotal, openMiles, openStreak, openTrend, openYear,
		syncUrl
	});
</script>

<main>
	<PageHeader title="Verlauf">
		{#snippet action()}<Button variant="outline" href="/einheiten/bearbeiten?neu&von=verlauf" aria-label="Nachtragen: Einheit"><Plus aria-hidden="true" />Nachtragen</Button>{/snippet}
	</PageHeader>

	<div class="tabs" class:atend={tabsAtEnd} role="tablist" aria-label="Bereich" onscroll={(e) => (tabsAtEnd = atEnd(e.currentTarget))} {@attach (node) => { const ro = new ResizeObserver(() => (tabsAtEnd = atEnd(node))); ro.observe(node); return () => ro.disconnect(); }}>
		{#each TABS as [id, label] (id)}
			<button role="tab" id="tab-{id}" aria-selected={tab === id} aria-controls="panel" tabindex={tab === id ? 0 : -1} onclick={() => setTab(id)} onkeydown={tabKey} data-label={label}>{label}</button>
		{/each}
	</div>

	{#if tab === 'einheiten'}
		<div id="panel" role="tabpanel" aria-labelledby="tab-einheiten"><SessionList cache={listCache} /></div>
	{:else if !data}
		<Skeleton kind="chart" label="Daten werden geladen …" testid="verlauf-skeleton" class="vskel" />
	{:else}
		{#if data.offline || pendingCount || pendingActs}
			<p class="mute status">
				{#if data.offline}{data.at ? `Stand vom ${fmtWhen(data.at)}` : 'Ohne Netz noch keine Daten geladen'}{/if}
				{#if data.offline && (pendingCount || pendingActs)} · {/if}
				{#if pendingCount || pendingActs}<span class="pend-note">{pendingText(pendingCount, pendingActs)} – bereits eingerechnet</span>{/if}
			</p>
		{/if}

		<div id="panel" role="tabpanel" aria-labelledby="tab-{tab}">
			{#if tab === 'woche'}
				{#if data.offline && !data.at && !entries.length && !activities.length}
					<!-- Ohne Netz und ohne geladenen Stand: kein „Noch keine Einheit“, das wüsste die App nicht (Korrektur A14) -->
				{:else if !entries.length && !activities.length}
					<!-- Leerzustand zuerst (Einfach 3.5): ein Satz, eine Aktion, dazu das Wochenziel statt Kacheln mit 0 -->
					<!-- L-V24/L-T76: ein Satz, Outline „Einheit starten“ (Start-Sheet); läuft eine Einheit, „fortsetzen“ (L-V27) -->
					<StartEmpty icon={ChartColumn} photo={placePhoto('verlauf_leer')} title="Noch keine Einheit" text="Die erste Einheit zählt sofort zum Soll." size="large" card class="vempty" data-empty="" />
					{#if goalLine}<p class="goalline"><a class="tl-textbtn" href="/plan">{goalLine}</a></p>{/if}
					<TipCard tip={sectionTips.woche} compact class="sec-tip" />
				{:else}
				<PeriodNav {range} onkind={(k) => setPeriod(k)} onnav={(key) => setPeriod(range.kind, key)} />
				{#if !liveWeek}
					<PeriodView {range} {entries} {activities} goal={goalFn} exercises={catalog.exercises} first={Number.isFinite(firstAt) ? new Date(firstAt) : null} {pauseDay} onopen={setPeriod} onbrisk={(k) => (briskSheet = briskOfWeek(k))} />
					{#if range.kind === 'jahr' && yearRow && String(yearRow.year) === range.key}<Button variant="outline" class="yearbtn" aria-haspopup="dialog" onclick={openYear}>Dein Jahr {yearRow.year} ansehen</Button>{/if}
				{:else}
				<!-- Desktop: Serienpfad und Woche links, Erfolge und Details rechts (Spalten etwa gleich hoch, 18. 12. 2026; vorher Mockup DeskV) -->
				<div class="tl-cols"><div class="tl-col">
				<!-- Serienpfad → Woche → Erfolge → Akkordeons (Verlauf „Mischung aus 2 und 3“, Entscheidung 7. 12. 2026) -->
				{#snippet seriesCard()}
				<SeriesCard />
				{/snippet}
				{#if !noSeries}{@render seriesCard()}{/if}

				<WeekNow />

				<!-- Statistik „Deine Zahlen“ (Wahl des Nutzers 18. 12. 2026, Variante B): unter „Diese Woche“ -->
				<!-- nur mit Einheiten (sonstige Aktivitäten zählen nicht); Trainersatz nur bei „Erfolge zeigen“ und ungedämpft (Prinzip 12) -->
				{#if entries.length}<MonthStatsCard {entries} weeks={statWeeks} {paused} show={showAchievements(prog) && !startCalm({ entries, week: now, locked: feierLocked() })} />{/if}

				<StrengthTrend />

				{#if noSeries}{@render seriesCard()}{/if}
				</div><div class="tl-col">
				<LiftGoals />
				<StrengthJourney />

				<AchieveCard />
				<TipCard tip={sectionTips.woche} compact class="sec-tip" />

				<WeekDetails />
				</div></div>
				{/if}
				{/if}
			{:else if tab === 'uebung' && !trainedEx.length && !exPick}
				<!-- L-V24: Auswahl erst mit der ersten trainierten Übung -->
				<StartEmpty icon={Dumbbell} title="Noch keine Einheit" size="large" card text="Nach deiner ersten Einheit siehst du hier, wie sich jede Übung entwickelt." class="vempty" data-empty="" />
			{:else if tab === 'uebung'}
				<TipCard tip={exTip} compact class="sec-tip" />
				<ul class="exlist" aria-label="Trainierte Übungen">
					{#each trainedEx as e (e.key)}
						<li><button type="button" class="exrow" onclick={() => openEx(e.key)}><span class="exn">{e.name}</span><small>{exLines[e.key]}</small><ChevronRight aria-hidden="true" /></button></li>
					{/each}
				</ul>
			{:else if tab === 'ausdauer'}
				<TipCard tip={sectionTips.ausdauer} compact class="sec-tip" />
				<CardioTab />
			{:else if tab === 'schulter'}
				<TipCard tip={sectionTips.schulter} compact class="sec-tip" />
				<ShoulderTab />
			{/if}
		</div>
		<MonthSheet open={monthOpen} row={monthRowV} offers={monthOffers} onchoose={chooseMonth} onclose={() => (monthOpen = false)} />
		<YearSheet open={yearOpen} year={yearView.year} cards={yearView.cards} calm={yearView.calm} onclose={() => (yearOpen = false)} />
		<MilestoneSheet open={milesOpen} list={miles} fresh={milesFresh} records={recs} avoided={recAvoided} names={recNames} units={recUnits} onrecord={(k) => { milesOpen = false; openTrend(k, 'bestwerte'); }} onclose={() => (milesOpen = false)} />
		<WhySheet item={briskSheet} onclose={() => (briskSheet = null)} onok={() => (briskSheet = null)} />
		<StreakSheet open={streakOpen} {prog} {weeks} {paused} {streak} now={sheetNow} {onpause} onclose={() => (streakOpen = false)} />
		<PauseSheet open={pauseOpen} plan={notifyV.plan} list={routines(catalog.templates)} {catalog} goal={goalOf(gLog, catalog.templates)} minutes={(r) => routineStats(fromLegacy(r, 'a', catalog.exercises), catalog.exercises).minutes} onclose={() => (pauseOpen = false)} ondone={(text, undo) => toast.show(text, undo)} />
		{#if entries.length || activities.length}<p class="exportlink mute"><a href="/einstellungen/daten#export">CSV-Export in den Einstellungen</a></p>{/if}
	{/if}
</main>
<UndoToast toast={toast.current} onundo={() => toast.undo()} />
<ExerciseSheet ex={exOpen} tab={exTab} history={() => entries} onreview={(k) => { closeEx(); reviewKey = k; }} onclose={closeEx} />
<LoadRefReview exKey={reviewKey} {catalog} {entries} von="verlauf" onsaved={reviewSaved} onclose={() => (reviewKey = '')} />

<style>
	/* Klebt unter der Titelleiste (F2 b, --mini-bar-h), sonst verdeckte die Leiste die Reiter */
	.tabs {
		position: sticky; top: calc(env(safe-area-inset-top) + var(--veil-pad) + var(--mini-bar-h)); z-index: 2; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 2px;
		margin: 16px 0 4px; padding: 4px; background: var(--muted); border-radius: var(--radius-control);
	}
	/* vier, mit „Schulter“ fünf Segmente: Schrift folgt der Breite, damit „Überblick“ und „Einheiten“ bei 360 px passen */
	.tabs button { border: 0; background: transparent; padding: 0; font-size: clamp(12px, 3.4vw, 14px); min-width: 0; }
	/* 360 px (V-027): fünf Reiter mit festem Innenabstand, die Leiste rollt waagrecht; der gewählte rollt ins Bild */
	@media (max-width: 379px) {
		.tabs { display: flex; overflow-x: auto; scrollbar-width: none; scroll-snap-type: x proximity; }
		.tabs::-webkit-scrollbar { display: none; }
		.tabs button { flex: none; display: grid; align-content: center; justify-items: center; padding: 0 12px; font-size: var(--fs-md); scroll-snap-align: center; }
		/* Platz für die fette Schrift des gewählten Reiters vorhalten, sonst springen die Nachbarn beim Wechsel */
		.tabs button::after { content: attr(data-label); display: block; height: 0; overflow: hidden; visibility: hidden; font-weight: 700; }
		/* Zeichen, dass die Leiste rollt: der angeschnittene Reiter läuft am rechten Rand aus, bis das Ende erreicht ist */
		.tabs:not(.atend) { -webkit-mask-image: linear-gradient(90deg, oklch(0 0 0) calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, oklch(0 0 0) calc(100% - 28px), transparent); }
	}
	/* Gewähltes Segment auch im dunklen Theme erkennbar (UX-Prüfung V31): Rand wie das neutrale Segment, kräftigere Schrift */
	.tabs button[aria-selected='true'] { background: var(--card); color: var(--foreground); font-weight: 700; box-shadow: inset 0 0 0 1px var(--control-border), 0 1px 3px var(--shadow-color); }
	.status { margin: 10px 0 0; }
	:global(.sec-tip) { margin-top: 12px; }
	.pend-note::before { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
	.pend-note::before { margin-right: 6px; }
	:global(.yearbtn) { margin-top: 16px; }
	.goalline { margin: 12px 0 0; }
	:global(.vempty), :global(.vskel) { margin-top: 16px; }
	main :global(details.disclosure) { margin-top: 16px; }
	.exlist { list-style: none; margin: 12px 0 0; padding: 0; display: grid; }
	.exrow { width: 100%; display: grid; grid-template-columns: 1fr auto; grid-template-areas: 'n c' 's c'; align-items: center; gap: 2px 8px; min-height: var(--row-min-sub); padding: 8px 0; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; background: transparent; text-align: left; color: var(--foreground); }
	.exn { grid-area: n; font-size: var(--fs-lg); font-weight: 600; }
	.exrow small { grid-area: s; font-size: var(--fs-md); color: var(--muted-foreground); }
	.exrow :global(svg) { grid-area: c; width: 18px; height: 18px; color: var(--muted-foreground); }
	.exportlink { margin: 24px 0 0; font-size: var(--fs-md); }
	.exportlink a { display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); }
	/* breites Fenster: Kopf und Reiter bleiben schmal, auch wenn der Überblick zweispaltig wird (kein Springen beim Reiterwechsel) */
	@media (min-width: 1024px) { main > :global(.tl-page-head), .tabs { max-width: 696px; } }
</style>
