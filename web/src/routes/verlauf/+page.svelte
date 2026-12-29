<script>
	import Dots from '$lib/Dots.svelte';
	import { serverDate } from '$lib/dates.js';
	import { radioGroup, nextIndex } from '$lib/radioGroup.js';
	import { onMount, tick, untrack } from 'svelte';
	import { goto, replaceState, afterNavigate } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, routines, fromLegacy } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { coach } from '$lib/coach';
	import { readOutbox, onOutbox, readUploaded } from '$lib/outbox';
	import { readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { loadStatsData, STATS_FRESH_MS, knownEntries, buildActivities, shoulderSeries, weekSummary, loadAverage, whoNote, weekStart, streakFor } from '$lib/stats';
	import { fmtNum } from '$lib/chart';
	import { sessionEnergy, activityEnergy, bmr } from '$lib/energy';
	import { readProfile, profileValues, profileField } from '$lib/profile';
	import LockedNote from '$lib/LockedNote.svelte';
	import { goalLog, goalOf, goalSince } from '$lib/goal';
	import { trackingOf } from '$lib/exercises';
	import { recentRecords } from '$lib/records';
	import { progress, pausedOf, pauseNow, breakGoal, weekdayDay } from '$lib/progressField';
	import PauseSheet from '$lib/PauseSheet.svelte';
	import { routineStats } from '$lib/routine';
	import { showAchievements, startCalm, feierLocked, avoidedKeys } from '$lib/achieve';
	import YearSheet from '$lib/YearSheet.svelte';
	import { yearOffer, yearReview, yearCards, markYearSeen, endText } from '$lib/yearReview';
	import StreakSheet from '$lib/StreakSheet.svelte';
	import MilestoneSheet from '$lib/MilestoneSheet.svelte';
	import MonthSheet from '$lib/MonthSheet.svelte';
	import { monthRow, offerTasks, chooseTask, planDaysOf } from '$lib/monthTask';
	import { milestoneState, milestoneSummary, freshOf, milestoneName, restText, remaining, syncCelebrated, markCelebrated, MILESTONE_IDS } from '$lib/milestones';
	import { weekRings, weekSentence } from '$lib/today';
	import WeekRings from '$lib/WeekRings.svelte';
	import MonthStatsCard from '$lib/MonthStatsCard.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster, showHandoff } from '$lib/toast.svelte.js';
	import StartEmpty from '$lib/StartEmpty.svelte';
	import { placePhoto } from '$lib/stockPhotos';
	import { loadCompare, strengthTrend, strengthJourney, setShort } from '$lib/strengthTrend.js';
	import { readChecked } from '$lib/loadRefReview.js';
	import { journeyLine } from '$lib/momentLines.js';
	import { loadUnit } from '$lib/loadRef.js';
	import LoadRefReview from '$lib/LoadRefReview.svelte';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import { exerciseLast, lastLineText } from '$lib/exerciseLast.js';
	import LineChart from '$lib/LineChart.svelte';
	import WeekChart from '$lib/WeekChart.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import { entriesVolume, avgVolume, volumeRows, planVolume, fmtSets, GROUPS, FOCUS_UNITS, lastByGroup, recencyText } from '$lib/volume';
	import { muscleLabel } from '$lib/muscles';
	import TipCard from '$lib/TipCard.svelte';
	import { pickTips, tipContext, tipsState } from '$lib/tips';
	import { VERLAUF_TABS } from '$lib/nav';
	import { cardioParts, deviceTabs, inPeriod, metricsFor, mainMetric, cardioSeries, cardioTotals, cardioBests, pulseTrend, pulseTrendText, metricText, metricLabel, metricTitle, METRICS as CARDIO_METRICS, PERIODS } from '$lib/cardioStats';
	import { detailsText, activityFields, activityLabel as cardioLabel } from '$lib/cardio';
	import { activityLabel as outsideLabel } from '$lib/activity';
	import { isBriskCardio, briskValue, BRISK_FROM, briskWhy } from '$lib/brisk';
	import WhySheet from '$lib/WhySheet.svelte';
	import { cardioJourney, changeText, journeyWhy, goalWhy, metricParts, GOAL_WEEKS } from '$lib/cardioJourney';
	import { bodyLog } from '$lib/body';
	import InfoButton from '$lib/InfoButton.svelte';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import Chip from '$lib/Chip.svelte';
	import SessionList from '$lib/SessionList.svelte';
	import PeriodNav from '$lib/PeriodNav.svelte';
	import PeriodView from '$lib/PeriodView.svelte';
	import LoadTrend from '$lib/LoadTrend.svelte';
	import WeekTable from '$lib/WeekTable.svelte';
	import RecentLoad from '$lib/RecentLoad.svelte';
	import PersonStanding from '@lucide/svelte/icons/person-arms-spread';
	import { TREND_LEAD, periodRange, parsePeriod, periodKey, PERIOD_OPTIONS } from '$lib/period';
	import { space } from '$lib/motion';
	import { breakNotes } from '$lib/breakNotes';
	import { pauseOnDay } from '$lib/pauseRows.js';
	import EmptyState from '$lib/EmptyState.svelte';
	import Skeleton from '$lib/Skeleton.svelte';

	// „Verlauf“ (Verschlanken V20 b, N24): Auswertung und Einheiten-Liste als Segmente Überblick · Übungen · Schulter ·
	// Einheiten; /auswertung und /einheiten leiten hierher weiter (`legacyTarget`). Der Export liegt seit E2 unter
	// Einstellungen → Daten und Datenschutz (Konzept Einfach 3.0); `?tab=export` leitet dorthin.
	const TABS = VERLAUF_TABS;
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

	const entries = $derived(data ? knownEntries(data, catalog, { outbox, uploaded }) : []);
	// Sonstige Aktivitäten (P4-2): ihre zählenden Minuten gehen in die Ausdauer (ein Topf seit 7. 12. 2026).
	const activities = $derived(data ? buildActivities(data, actQueue, recentActivityUploads(actUploaded, data.at)) : []);
	const weeks = $derived(weekSummary(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), activities }));
	const now = $derived(weeks[weeks.length - 1]);
	const paused = $derived(pausedOf(prog));
	// dieselbe Serie wie Startseite und Tipp: über alle Wochen seit der ersten Einheit, nicht nur die 8 der Tabelle
	const streak = $derived(streakFor(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), paused }));
	const pause = $derived(pauseNow(prog, new Date()));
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
		return briskWhy({ parts, acts });
	}
	// Kennzahlenzeile der Woche (V17 b): Kraft und Ausdauer (ein Topf seit 7. 12. 2026), ohne „–“; der Rest steht in den Akkordeons.
	let whoOpen = $state(false);
	let bestHelp = $state(false);
	const weekKpis = $derived([
		// Soll als Bezug darunter (N13): „120/40 min“ passte bei 360 px nicht in die Zelle
		{ key: 'kraft', label: 'Kraft', value: String(now.kraft), lines: now.kraftSoll ? [`von ${now.kraftSoll}`] : [] },
		{ key: 'zone2', label: 'Ausdauer', value: fmtNum(now.zone2, 0), unit: '\u00a0min', lines: [...(now.soll ? [`von ${now.soll}\u00a0min`] : []), ...(now.extra ? [{ text: `davon ${fmtNum(now.extra, 0)}\u00a0min zügig ×2`, info: { label: 'Warum: zügig doppelt', onclick: () => (briskSheet = briskOfWeek(now)) } }] : []), ...(now.outside ? [`davon ${fmtNum(now.outside, 0)}\u00a0min sonstige Aktivitäten`] : [])] }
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
	function openEx(key, which = 'verlauf') { exTab = which; exPick = key; syncUrl(); }
	function closeEx() { exPick = ''; syncUrl(); }
	// L-E05: alte Einträge dieser Übung mit geändertem Bezug prüfen (Sheet „Alte Einträge prüfen“), aus der Übungsseite
	let reviewKey = $state('');
	function reviewSaved(res) {
		reviewKey = '';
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
	const journey = $derived(strengthJourney(entries, catalog.exercises, { damped: trend.damped, checked: readChecked() }));
	const journeySince = $derived(journey.since ? journey.since.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');
	const journeyTrainer = $derived(journeyLine({ key: `${new Date().getFullYear()}-${new Date().getMonth() + 1}`, up: journey.up, show: showAchievements(prog) && !journey.damped && !startCalm({ entries, week: now, locked: feierLocked() }) }));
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
		replaceState(u, {});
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
	afterNavigate(({ to }) => {
		if (!to?.url || !pb.authStore.isValid) return;
		const q = to.url.searchParams;
		if (q.get('tab') === 'gewicht') { goto('/koerper', { replaceState: true }); return; } // Gewicht ist jetzt unter „Körper“
		if (q.get('tab') === 'export') { goto('/einstellungen/daten#export', { replaceState: true }); return; }
		tab = TABS.some((t) => t[0] === q.get('tab')) ? q.get('tab') : 'woche';
		if (q.get('u')) exPick = q.get('u');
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
		return () => { offGoal(); offCoach(); offBody(); offProg(); offProf(); offNotes(); offOutbox(); offActs(); toast.clear(); };
	});
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import Table from '@lucide/svelte/icons/table';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Flame from '@lucide/svelte/icons/flame';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import Medal from '@lucide/svelte/icons/medal';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Target from '@lucide/svelte/icons/target';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import KpiRow from '$lib/KpiRow.svelte';
	import Trophy from '@lucide/svelte/icons/trophy';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Activity from '@lucide/svelte/icons/activity';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import PageHeader from '$lib/PageHeader.svelte';
	import Segment from '$lib/Segment.svelte';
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
					<PeriodView {range} {entries} {activities} goal={goalFn} exercises={catalog.exercises} first={Number.isFinite(firstAt) ? new Date(firstAt) : null} {pauseDay} onopen={setPeriod} />
				{:else}
				<!-- Desktop: Serienpfad und Woche links, Erfolge und Details rechts (Spalten etwa gleich hoch, 18. 12. 2026; vorher Mockup DeskV) -->
				<div class="tl-cols"><div class="tl-col">
				<!-- Serienpfad → Woche → Erfolge → Akkordeons (Verlauf „Mischung aus 2 und 3“, Entscheidung 7. 12. 2026) -->
				{#snippet seriesCard()}
				<section class="card series" data-testid="series-path">
					{#if showStreak}
						<!-- Kopf als Zeile „Serie“ (A21, Ebene 2): einziger Einstieg in „Serie pausieren“ -->
						<button type="button" class="streakrow top" aria-haspopup="dialog" onclick={openStreak} data-testid="streak-row">
							<span class="sico" aria-hidden="true">{#if pause.current}<CirclePause />{:else}<Flame />{/if}</span>
							<span class="sbody">
								<span class="stitle">Serie · {streak}&nbsp;{streak === 1 ? 'Woche' : 'Wochen'} in Folge</span>
								<span class="ssub">{#if pause.current}pausiert bis {weekdayDay(pause.current.to)}{:else if pause.next}Pause ab {weekdayDay(pause.next.from)}{:else}Pausieren, wenn eine Woche ausfällt{/if}</span>
							</span>
							<ChevronRight class="schev" aria-hidden="true" />
						</button>
					{:else}
						<h2 class="ptitle"><Flame class="pflame" aria-hidden="true" />Serie</h2>
					{/if}
					<ol class="path" aria-label="Letzte {pathWeeks.length} {pathWeeks.length === 1 ? 'Woche' : 'Wochen'}: {pathWeeks.filter((w) => w.rings.met).length} geschafft">
						{#each pathWeeks as w (w.key)}
							<li class:met={w.rings.met} class:paused={w.paused && !w.rings.met} class:pcur={w.key === now.key && !w.rings.met} data-week={w.key}>
								<!-- Laufende Woche nur als Punkt „jetzt“; ihren Ring zeigt die Karte „Diese Woche“ (V8) -->
								{#if w.key === now.key && !w.rings.met}<span class="pdot" aria-hidden="true"></span>{:else}<WeekRings rings={w.rings} size={34} draw={false} gold={w.rings.met} show={false} />{/if}
								<span class="plabel">{w.label}</span>
							</li>
						{/each}
						{#if nextSerie}
							<li class="pmedal" data-id={nextSerie.id}>
								<span class="medal open" aria-hidden="true"><Medal /></span>
								<span class="plabel">{nextSerie.threshold}&nbsp;Wo.</span>
							</li>
						{/if}
					</ol>
					{#if pathNote}<p class="pnote">{pathNote}</p>{/if}
				</section>
				{/snippet}
				{#if !noSeries}{@render seriesCard()}{/if}

				<section class="card now" data-week={now.key}>
					<div class="nhead">
						<WeekRings rings={weekRings(now) || { kraft: 0, ausdauer: 0, met: false }} show={false} />
						<div class="ntext">
							<h2>Diese Woche <span class="sub">KW {now.week}</span></h2>
							<!-- L-T26: „Noch offen …“ steht schon in den Kacheln („von 2“, „von 76 min“) -->
							{#if !weekSentence(now).startsWith('Noch offen')}<p class="sentence" data-testid="week-sentence">{weekSentence(now)}</p>{/if}
						</div>
					</div>
					<KpiRow items={weekKpis} class="wkpis" />
					<!-- L-T26: WHO und Bonus als Info statt Satz unter den Kacheln -->
					<p class="wmore"><span>{now.soll ? `Warum ${now.soll}\u00a0min?` : 'Warum Ausdauer?'}</span><InfoButton small title={now.soll ? `${now.soll}\u00a0min` : 'Ausdauer'} controls="who-why" bind:open={whoOpen} /></p>
					{#if whoOpen}<p class="tl-bubble whob" id="who-why"><b class="tl-bubble-title">{now.soll ? `Warum ${now.soll}\u00a0min?` : 'Warum Ausdauer?'}</b>{whoNote(now.soll)}</p>{/if}
				</section>

				<!-- Statistik „Deine Zahlen“ (Wahl des Nutzers 18. 12. 2026, Variante B): unter „Diese Woche“ -->
				<!-- nur mit Einheiten (sonstige Aktivitäten zählen nicht); Trainersatz nur bei „Erfolge zeigen“ und ungedämpft (Prinzip 12) -->
				{#if entries.length}<MonthStatsCard {entries} weeks={statWeeks} {paused} show={showAchievements(prog) && !startCalm({ entries, week: now, locked: feierLocked() })} />{/if}

				{#if trend.rows.length}
					<!-- L-V01: Kraftverlauf der Hauptübungen; Tipp auf eine Zeile öffnet die Übung -->
					<section class="card strend" data-testid="strength-trend" data-damped={trend.damped || undefined}>
						<h2 class="sthead">Kraft ·{'\u00a0'}letzte 4{'\u00a0'}Wochen</h2>
						<p class="stline">{trend.headline}</p>
						<ul class="strows">
							{#each trend.rows as r (r.key)}
								<li><button type="button" class="strow" aria-label="{r.name}: {setShort(r.now, r.unit)}, vorher {setShort(r.then, r.unit)}" onclick={() => openTrend(r.key)}>
									<span class="stname">{r.name}</span>
									<span class="stval">{setShort(r.now, r.unit)}{#if !trend.damped && r.dir > 0}{' '}<span class="up" aria-hidden="true">↑</span>{/if}</span>
									<ChevronRight class="schev" aria-hidden="true" />
								</button></li>
							{/each}
						</ul>
						<button type="button" class="tl-textbtn stall" onclick={() => openTrend('')}>Alle Übungen ansehen</button>
					</section>
				{/if}

				{#if noSeries}{@render seriesCard()}{/if}
				</div><div class="tl-col">
				{#if journey.rows.length}
					<!-- Der lange Bogen (Lukas 23. 12. 2026): erster Arbeitssatz gegen den besten der letzten 4 Wochen; Tipp öffnet die Übung -->
					<section class="card strend" data-testid="strength-journey" data-damped={journey.damped || undefined}>
						<h2 class="sthead">Kraft · von Anfang bis heute <span class="sub">seit {journeySince}</span></h2>
						<ul class="strows jrows">
							{#each journey.rows as r (r.key)}
								<li><button type="button" class="strow" aria-label="{r.name}: am Anfang {setShort(r.first, r.unit)}, jetzt {setShort(r.now, r.unit)}{!journey.damped && r.gain ? `, ${r.gain}` : ''}" onclick={() => openTrend(r.key)}>
									<span class="jbody">
										<span class="stname">{r.name}</span>
										<Dots class="jsub" parts={[`Am Anfang ${setShort(r.first, r.unit)}`, `jetzt ${setShort(r.now, r.unit)}`]} />
									</span>
									{#if !journey.damped && r.gain}<span class="stval up">{r.gain}</span>{/if}
									<ChevronRight class="schev" aria-hidden="true" />
								</button></li>
							{/each}
						</ul>
						{#if journeyTrainer}<p class="jline" data-testid="journey-line">{journeyTrainer}</p>{/if}
					</section>
				{/if}

				{#if milesSum || yearRow || monthRowV}
					<section class="card achieve">
						{#if milesSum}
							<!-- Erfolge als Medaillen-Reihe (C1, Ebene 2): die ganze Fläche öffnet das Raster; „Neu“ nennt einen ungefeierten -->
							<button type="button" class="miles" aria-haspopup="dialog" onclick={openMiles} data-testid="miles-row">
								<span class="mhead">
									<span class="stitle">Meilensteine</span>
									<span class="mcount">{milesSum.reached} von {medalTotal}<ChevronRight class="schev" aria-hidden="true" /></span>
								</span>
								<span class="medals" aria-hidden="true">
									{#each medals as m (m.id)}
										<span class="mcell"><span class="medal">{m.n}</span><span class="mword">{m.word}</span></span>
									{/each}
									{#if milesSum.next}
										<span class="mcell next"><span class="medal open">{milesSum.next.threshold}</span><span class="mword">{restText(milesSum.next)}</span></span>
									{/if}
								</span>
								{#if milesSum.fresh.length || !milesSum.next}<span class="ssub">{#if milesSum.fresh.length}<b class="mnew">Neu:</b>{' '}{milestoneName(milesSum.fresh[0])}{#if milesSum.fresh.length > 1}{` · +${milesSum.fresh.length - 1}`}{/if}{:else}Alle erreicht{/if}</span>{:else}<span class="sr-only">Als Nächstes: {milestoneName(milesSum.next)} · {restText(milesSum.next)}</span>{/if}<!-- sichtbar trägt „noch X“ die offene Medaille (V8) -->
							</button>
						{/if}
						{#if monthRowV}
						<!-- Monatsaufgabe (EF-5): wählen bzw. Stand, neutral; nicht geschafft endet sie still -->
						<button type="button" class="streakrow" aria-haspopup="dialog" onclick={() => (monthOpen = true)} data-testid="month-row" data-state={monthRowV.state}>
							<span class="sico" aria-hidden="true"><Target /></span>
							<span class="sbody">
								{#if monthRowV.state === 'choose'}
									<span class="stitle">{monthRowV.again ? 'Neue Monatsaufgabe wählen?' : 'Monatsaufgabe wählen'}</span>
									<span class="ssub">Eine Aufgabe für den {monthRowV.name} aus deinem Plan</span>
								{:else}
									<span class="stitle">Monatsaufgabe {monthRowV.name}</span>
									<Dots class="ssub" text={`${monthRowV.task.title} · ${monthRowV.state === 'done' ? 'geschafft' : monthRowV.progress.text}`} />
								{/if}
							</span>
							<ChevronRight class="schev" aria-hidden="true" />
						</button>
						{/if}
						{#if yearRow}
						<!-- Zeile „Dein Jahr“ (H2, Ebene 2): einmal „Neu“, bis das Sheet geöffnet wurde -->
						<button type="button" class="streakrow" aria-haspopup="dialog" onclick={openYear} data-testid="year-row">
							<span class="sico" aria-hidden="true"><Sparkles /></span>
							<span class="sbody">
								<span class="stitle">{yearRow.fresh ? `Dein Jahr ${yearRow.year} ist da` : `Dein Jahr ${yearRow.year}`}</span>
								<span class="ssub">{#if yearRow.fresh}<b class="mnew">Neu:</b>{' '}deine Zahlen zum Durchtippen{:else}Noch einmal ansehen · bis {endText(yearRow.end)}{/if}</span>
							</span>
							<ChevronRight class="schev" aria-hidden="true" />
						</button>
					{/if}
					</section>
				{/if}
				<TipCard tip={sectionTips.woche} compact class="sec-tip" />

				<div class="tl-acc more">
					{#snippet z2Teaser()}{#if z2Avg.n}Ø {z2Avg.n} {z2Avg.n === 1 ? 'Woche' : 'Wochen'} <b>{fmtNum(z2Avg.avg, 0)}&nbsp;min</b>{:else}Diese Woche <b>{fmtNum(now.zone2, 0)}&nbsp;min</b>{/if}{#if now.soll}{' · '}Soll {now.soll}{/if}{/snippet}
					<Disclosure variant="teaser" class="z2" id="ausdauer" icon={ChartColumn} title="Ausdauer pro Woche" teaser={z2Teaser}>
						<WeekChart {weeks} />
					</Disclosure>
					{#snippet volTeaser()}{volTeaserText}{/snippet}
					<Disclosure variant="teaser" class="vol" id="saetze" icon={Dumbbell} title="Sätze je Muskelgruppe" teaser={volTeaser}>
						<p class="mute small volsub">Soll aus deinem Wochenplan, Ist aus erfassten Arbeitssätzen</p>
						<VolumeTable rows={volume.rows} cols={['soll', 'ist', 'avg']} labels={volume.labels} />
						{#each volume.focusNotes as n (n)}<p class="focusnote">{n}</p>{/each}
						<Disclosure class="info" variant="info" summary="Wie wird gezählt?">
							<p class="mute small">
								Gezählt werden erfasste Arbeitssätze. Der Hauptmuskel einer Übung bekommt einen ganzen Satz, jeder weitere beteiligte Muskel einen halben – das hat die App festgelegt, gemessen ist es nicht. Aufwärm- und Drop-Sätze zählen nicht.
								Muskelaufbau profitiert von etwa 10 oder mehr Sätzen je Muskelgruppe und Woche, über etwa 20 bringt es laut ACSM kaum mehr [ACSM 2026].
								Für die Gesundheit reicht weniger: zwei Tage pro Woche mit allen großen Muskelgruppen [WHO 2020].
							</p>
						</Disclosure>
					</Disclosure>

					{#if recentTop}
						{#snippet recentTeaser()}{recentTop.names}{' · '}<b>{recentTop.text}</b>{/snippet}
						<Disclosure variant="teaser" class="recent" id="zuletzt" icon={PersonStanding} title="Zuletzt belastet" teaser={recentTeaser}>
							<RecentLoad rows={recent} />
						</Disclosure>
					{/if}

					<!-- Ohne Last in dieser Woche (z. B. Montag) der Schnitt statt einer Aufforderung, die längst erfüllt ist (Prüfung 14. 12. 2026, V3) -->
					<!-- L-X04: Vergleich als Wort mit Pfeil (±15 %, G), der Schnitt steht aufgeklappt -->
					{#snippet loadTeaser()}{#if now.load}Diese Woche <b>{fmtNum(now.load, 0)}</b>{#if loadAvg.n}{' · '}{loadCompare(now.load, loadAvg.avg)}{/if}{:else if loadAvg.n}Ø {loadAvg.n} Wochen <b>{fmtNum(loadAvg.avg, 0)}</b>{' · '}diese Woche noch keine{:else}Anstrengung im Abschluss angeben{/if}{/snippet}
					<Disclosure variant="teaser" class="load" id="trainingslast" icon={Gauge} title="Trainingslast" teaser={loadTeaser}>
						<LoadTrend weeks={trendWeeks} from={loadWeeks[0]?.start} nowStart={now.start} label="Trainingslast der letzten {loadWeeks.length} Wochen" />
						{#if now.rated}<p class="mute small">Diese Woche Ø Anstrengung {fmtNum(now.rpeAvg)} × Minuten.</p>{/if}
						<Disclosure class="info" variant="info" summary="Was ist Trainingslast?">
							<p class="mute small">Anstrengung (1–10) × Dauer in Minuten, summiert pro Woche (Session-RPE nach Foster). Eine relative Zahl: nur mit deinen eigenen Wochen vergleichen. Die App bewertet hohe oder niedrige Wochen nicht. Einheiten ohne Angabe zählen nicht.</p>
						</Disclosure>
					</Disclosure>

					{#snippet kcalTeaser()}{#if weekEnergy?.active}≈&nbsp;<b>{fmtNum(weekEnergy.active, 0)}</b>&nbsp;kcal diese Woche{:else if weekEnergy}Diese Woche noch keine Einheit{:else if profLocked}Auf diesem Gerät gesperrt{:else}Braucht das Körperprofil{/if}{/snippet}
					<Disclosure variant="teaser" class="kcal" id="kcal" icon={Flame} title="Aktive kcal" teaser={kcalTeaser}>
						{#if weekEnergy}
							<p class="kcalrange">Bereich {fmtNum(weekEnergy.low, 0)}–{fmtNum(weekEnergy.high, 0)}&nbsp;kcal</p>
							<p class="mute small">Geschätzte aktive kcal dieser Woche aus Einheiten und sonstigen Aktivitäten, als Bereich. Wie gerechnet wird, steht in jeder Einheit beim Bearbeiten.</p>
						{:else if profLocked}
							<LockedNote text="Für die Schätzung braucht die App dein Körperprofil. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />
						{:else}
							<p class="mute small">Für die Schätzung fehlen Geschlecht, Jahrgang und Gewicht.</p>
							<a class="tl-textbtn" href="/einstellungen/koerper">Ergänzen</a>
						{/if}
					</Disclosure>

					<!-- „Soll erreicht“ steht seit 18. 12. 2026 in „Deine Zahlen“: hier nur die Wochenzahl (keine Dublette) -->
					{#snippet weeksTeaser()}<b>{shownWeeks.length}</b>{' '}{shownWeeks.length === 1 ? 'Woche' : 'Wochen'}{/snippet}
					<Disclosure variant="teaser" class="wdet" id="wochen" icon={Table} title="Wochen im Detail" teaser={weeksTeaser}>
						<WeekTable weeks={shownWeeks} />
						<Disclosure class="info" variant="info" summary="Wie wird das Soll berechnet?">
							<p class="mute small">
								Soll aus deinem Wochenplan: {now.kraftSoll}× Kraft und {now.soll}&nbsp;min Ausdauer pro Woche (Tage mit „Bonus“ zählen nicht).
								{#if since && firstWeek && since >= firstWeek}Gilt ab {fmtDay(since)}, frühere Wochen behalten ihr Soll.{:else}Frühere Wochen behalten ihr Soll, wenn du den Plan änderst.{/if}
								Zur Ausdauer zählen alle Minuten der Ausdauer-Teile deiner Einheiten (auch Aufwärmen und Cool-down) und sonstige Aktivitäten ab mittlerer Anstrengung (WHO; „Sonstiges“ ab „mittel“). Zügige Minuten im Ausdauer-Teil zählen doppelt: am Gerät mit eingetragenem Tempo, Watt, Schritten pro Minute oder Steigung über der Grenze, bei Aktivitäten „anstrengend“ (WHO: 75&nbsp;min zügig entsprechen 150&nbsp;min in mittlerem Tempo). Sie zählen auch zum Soll; der WHO-Richtwert ist 150&nbsp;min pro Woche.
							</p>
						</Disclosure>
					</Disclosure>
				</div>
				</div></div>
				{/if}
				{/if}
			{:else if tab === 'uebung' && !trainedEx.length && !exPick}
				<!-- L-V24: Auswahl erst mit der ersten trainierten Übung -->
				<StartEmpty icon={Dumbbell} text="Nach deiner ersten Einheit siehst du hier, wie sich jede Übung entwickelt." class="vempty" data-empty="" />
			{:else if tab === 'uebung'}
				<TipCard tip={exTip} compact class="sec-tip" />
				<ul class="exlist" aria-label="Trainierte Übungen">
					{#each trainedEx as e (e.key)}
						<li><button type="button" class="exrow" onclick={() => openEx(e.key)}><span class="exn">{e.name}</span><small>{exLines[e.key]}</small><ChevronRight aria-hidden="true" /></button></li>
					{/each}
				</ul>
			{:else if tab === 'ausdauer'}
				<TipCard tip={sectionTips.ausdauer} compact class="sec-tip" />
				{#if cTabs.length}
					<section class="ctl">
						<div class="cchips" role="radiogroup" use:radioGroup aria-label="Gerät">
							{#each cTabs as t (t.key)}<Chip checked={cDevice === t.key} onclick={() => { cDev = t.key; cRolePick = 'main'; syncUrl(); }}><ActivityIcon key={t.key} />{t.label}</Chip>{/each}
						</div>
						{#if cBoth}<Segment options={[{ key: 'main', label: 'Hauptteil' }, { key: 'warm', label: cWarmLabel }]} value={cRole} label="Teil" size="sm" class="crole" onchange={(v) => (cRolePick = v)} />{/if}
					</section>
					{#if cRole === 'warm'}<p class="mute cnote" data-testid="cardio-warm">{cWarmLabel} zählt nicht für Bestwerte und Ziele.</p>{/if}
					{#if cShortMax && !cBests.length}<p class="mute cnote" data-testid="cardio-short">Bestwerte ab 10&nbsp;min · deine Ausdauer-Teile dauern {fmtNum(cShortMax, 0)}&nbsp;min</p>{/if}
					{#if cNoValues}<p class="mute cnote" data-testid="cardio-novalues">Noch keine Werte zu diesem Gerät. Trag in der Einheit auf der Timer-Karte oder im Abschluss z.&nbsp;B. Watt, {metricLabel('level', cDevice)}, Tempo oder Distanz ein – dann stehen hier Verlauf und Bestwerte.</p>{/if}
					{#if cJourney}
						<section class="cjourney" data-testid="cardio-journey">
							<h3>Von Anfang bis heute <span class="sub">seit {fmtDay(cJourney.first)} · {cJourney.count}&nbsp;{cJourney.count === 1 ? 'Teil' : 'Teile'}</span></h3>
							{#each cJourney.rows as r (r.key)}
								<div class="jrow" data-metric={r.key} data-estimated={r.start.estimated ? '' : undefined}>
									<div class="jhead">
										<span class="tl-group-label">{r.label}</span>
										<InfoButton small label="Warum: {r.label} {r.start.estimated ? 'geschätzt' : 'Ziel'}" controls="jw-{r.key}" bind:open={jOpen[r.key]} />
									</div>
									{#if jOpen[r.key]}
										<div class="tl-bubble jb" id="jw-{r.key}">
											{#each journeyWhy(r, fmtShort) as line, i (i)}<p>{line}</p>{/each}
											<p><b>Ziel:</b> {goalWhy(r)}</p>
										</div>
									{/if}
									<KpiRow items={journeyKpis(r)} class="jkpis" />
								</div>
							{/each}
							{#if cJourney.minutes.start !== cJourney.minutes.today}
								<p class="mute jmin">Dauer: {fmtNum(cJourney.minutes.start, 0)}&nbsp;min beim ersten Mal, zuletzt {fmtNum(cJourney.minutes.today, 0)}&nbsp;min.</p>
							{/if}
							{#if cJourney.estimated}<p class="mute jmin" data-testid="journey-note">„Geschätzt“ ist zurückgerechnet, nicht gemessen, und zählt nicht zu Bestwerten.</p>{/if}
						</section>
					{/if}
					<!-- Wert und Zeitraum direkt am Diagramm statt als eigene Bedienzeilen oben (V10) -->
					<div class="cctl">
						{#if cMetrics.length > 1}
							<div class="cchips" role="radiogroup" use:radioGroup aria-label="Wert">
								{#each cMetrics as k (k)}<Chip checked={cKey === k} onclick={() => (cMetric = k)}>{metricLabel(k, cDevice)}</Chip>{/each}
							</div>
						{/if}
						<Segment options={PERIODS.map(([key, label]) => ({ key, label }))} value={cPeriod} label="Zeitraum" size="sm" onchange={(v) => (cPeriod = v)} />
					</div>
					{#if cSeries.length}
						<section data-testid="cardio-chart">
							<h3>{metricTitle(cKey, cDevice)}</h3>
							<LineChart
								points={cSeries.map((p) => ({ date: p.date, value: p.value, pending: p.pending }))}
								label="{cTabs.find((t) => t.key === cDevice)?.label}: {metricLabel(cKey, cDevice)} über {cSeries.length} Teile"
								unit={CARDIO_METRICS[cKey].unit}
								fmt={(v) => (CARDIO_METRICS[cKey].fmt ? CARDIO_METRICS[cKey].fmt(v) : fmtNum(v, CARDIO_METRICS[cKey].digits ?? 1))}
							/>
							<div class="facts">
								<!-- „Letztes Mal“ nur, wenn „Von Anfang bis heute“ ihn nicht schon zeigt (V10) -->
								{#if !cJourney?.rows.some((r) => r.key === cKey)}<div><span class="k">Letztes Mal</span><b>{metricText(cKey, cSeries[cSeries.length - 1].value, cDevice)}</b></div>{/if}
								<div><span class="k">{cPeriod ? `In ${cPeriod === '365' ? '1 Jahr' : `${cPeriod} Tagen`}` : 'Insgesamt'}</span><b>{fmtNum(cTotals.minutes, 0)}&nbsp;min</b></div>
								<div><span class="k">{cTotals.distance ? 'Distanz' : 'Teile'}</span><b>{#if cTotals.distance}{fmtNum(cTotals.distance, 1)}&nbsp;km{:else}{cTotals.count}{/if}</b></div>
							</div>
						</section>
					{:else}
						<p class="mute cnote">In diesem Zeitraum gibt es keine Ausdauer-Teile mit diesem Gerät.</p>
					{/if}
					{#if cTrend}<p class="ctrend" data-testid="cardio-pulse"><HeartPulse aria-hidden="true" /><span>{cTrend}</span></p>{/if}
					{#if cBests.length}
						<section class="cbest" data-testid="cardio-bests">
							<div class="sthelp"><SectionTitle icon={Trophy} level={3} title="Bestwerte" /><InfoButton small kind="info" title="Wie zählen Bestwerte?" controls="best-help" bind:open={bestHelp} /></div>
							{#if bestHelp}<p class="tl-bubble" id="best-help"><b class="tl-bubble-title">Wie zählen Bestwerte?</b>Bester Teil je Wert über die ganze Zeit. Watt, Tempo, {metricLabel('level', cDevice)} und Schritte pro Minute zählen ab 10&nbsp;min.</p>{/if}
							<div class="tablewrap">
								<table class="reps">
									<thead><tr><th>Wert</th><th>Bestwert</th><th>Datum</th></tr></thead>
									<tbody>
										{#each cBests as b (b.key)}
											<tr><td><Trophy class="cup" aria-hidden="true" />{b.label}</td><td>{b.text}</td><td>{fmtDay(b.date)}</td></tr>
										{/each}
									</tbody>
								</table>
							</div>
						</section>
					{/if}
					{#if cRows.length}
						<Disclosure summary="Werte als Tabelle">
							<div class="tablewrap">
								<table>
									<thead><tr><th>Datum</th><th>min</th><th>Werte</th><th>Ø&nbsp;Puls</th></tr></thead>
									<tbody>
										{#each cRows as p, i (i)}
											<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{fmtNum(p.minutes, 0)}</td><td class="nm">{detailsText(p.device, p)}</td><td>{p.avg_hr || ''}</td></tr>
										{/each}
									</tbody>
								</table>
							</div>
						</Disclosure>
					{/if}
				{:else if !entries.some((e) => e.cardio?.length)}
					<StartEmpty icon={HeartPulse} text="Nach deiner ersten Einheit siehst du hier, wie sich deine Ausdauer entwickelt." class="vempty" data-empty="" />
				{:else}
					<EmptyState icon={HeartPulse} size="small" text="Noch keine Ausdauer-Werte. Trag Watt, Tempo oder Distanz in der Einheit am Timer oder im Abschluss ein." class="vempty" />
				{/if}
			{:else if tab === 'schulter'}
				<TipCard tip={sectionTips.schulter} compact class="sec-tip" />
				{#if shoulder.length}
					<section>
						<h3>Schulterwert je Einheit <span class="sub">0&nbsp;=&nbsp;keine, 10&nbsp;=&nbsp;stark</span></h3>
						<LineChart
							points={shoulder}
							label="Schulterwert über {shoulder.length} Einheiten, Skala 0 bis 10"
							yMin={0}
							yMax={10}
						/>
						<div class="facts">
							<div><span class="k">Zuletzt</span><b>{shoulder[shoulder.length - 1].value}</b></div>
							<div><span class="k">Ø letzte 5</span><b>{fmtNum(shoulder.slice(-5).reduce((a, p) => a + p.value, 0) / Math.min(5, shoulder.length))}</b></div>
							<div><span class="k">Einheiten</span><b>{shoulder.length}</b></div>
						</div>
					</section>
					<Disclosure summary="Werte als Tabelle">
						<div class="tablewrap">
							<table>
								<thead><tr><th>Datum</th><th>Einheit</th><th>Schulter</th></tr></thead>
								<tbody>
									{#each [...entries].reverse() as e (e.id)}
										<tr class:pending={e.pending}><td>{fmtDay(serverDate(e.started))}</td><td class="nm">{e.name}</td><td>{e.shoulder ?? 'nicht angegeben'}</td></tr>
									{/each}
								</tbody>
							</table>
						</div>
					</Disclosure>
				{:else if !entries.length}
					<StartEmpty icon={Activity} text="Nach deiner ersten Einheit siehst du hier, wie sich deine Schulter entwickelt." class="vempty" data-empty="" />
				{:else}
					<EmptyState icon={Activity} size="small" text={'Noch kein Schulterwert. Du gibst ihn im Abschluss jeder Einheit an (0\u00a0=\u00a0keine, 10\u00a0=\u00a0stark).'} class="vempty" />
				{/if}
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
		position: sticky; top: calc(env(safe-area-inset-top) + var(--veil-pad) + var(--mini-bar-h)); z-index: 2; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px;
		margin: 16px 0 4px; padding: 4px; background: var(--muted); border-radius: var(--radius-control);
	}
	/* fünf Segmente (seit „Ausdauer“): Schrift folgt der Breite, damit „Überblick“ und „Einheiten“ bei 360 px passen */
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
	.pend-note::before, tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
	.pend-note::before { margin-right: 6px; }
	tr.pending td:first-child::after { margin-left: 5px; color: var(--muted-foreground); }
	section { margin-top: var(--section-gap); }
	h2 .sub, h3 .sub { font: 500 var(--fs-md) var(--font-sans); color: var(--muted-foreground); }
	/* Kopf der Woche (V17 b): Satz, Kennzahlenzeile, Zeile mit dem WHO-Richtwert */
	.sentence { margin: 6px 0 12px; font-size: var(--fs-xl); font-weight: 600; line-height: 1.35; color: var(--foreground); }
	.wmore { margin: 12px 0 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground);  display: flex; align-items: center; gap: 4px; }
	.whob { margin-top: 8px; }
	.sthelp { display: flex; align-items: center; gap: 4px; }
	.kcalrange { margin: 0 0 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	/* L-V01: Kraft · letzte 4 Wochen */
	.sthead { margin: 0; font-size: var(--fs-md); font-weight: 600; color: var(--muted-foreground); }
	.stline { margin: 4px 0 8px; font-size: var(--fs-xl); font-weight: 600; color: var(--foreground); }
	.strows { list-style: none; margin: 0 calc(-1 * var(--card-pad)); padding: 0; }
	.strow { display: flex; width: 100%; align-items: center; gap: 8px; min-height: 44px; padding: 6px var(--card-pad); border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--foreground); font: inherit; text-align: left; }
	.strow:focus-visible { outline-offset: -3px; }
	.stname { flex: 1; min-width: 0; font-size: var(--fs-base); }
	.stval { font-size: var(--fs-base); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.stval .up { color: var(--record-ink); }
	.strow :global(.schev) { flex: none; width: 18px; height: 18px; color: var(--info-ink); }
	.stall { margin-top: 4px; }
	/* Kraft · von Anfang bis heute: zweizeilige Zeilen, Zuwachs rechts */
	.sthead .sub { font-weight: 400; white-space: nowrap; text-transform: none; }
	.jrows { margin-top: 8px; }
	.jbody { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.jbody :global(.jsub) { font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	.stval.up { color: var(--record-ink); }
	.jline { margin: 10px 0 0; font-size: var(--fs-base); line-height: 1.4; color: var(--foreground); }
	/* Zeile „Serie“ im Look einer Akkordeon-Zeile (.tl-acc-link), unten in der Wochenkarte */
	.streakrow {
		display: flex; width: calc(100% + 2 * var(--card-pad)); margin: 12px calc(-1 * var(--card-pad)) calc(-1 * var(--card-pad)); gap: 12px;
		min-height: var(--acc-row-min); padding: 10px var(--card-pad); justify-content: flex-start; text-align: left;
		border: 0; border-top: 1px solid var(--border); border-radius: 0 0 var(--card-radius) var(--card-radius); background: transparent;
		color: var(--foreground); font: inherit;
	}
	.streakrow:focus-visible { outline-offset: -3px; }
	/* zwei Zeilen untereinander (Serie, Meilensteine): die obere ohne Rand unten, ohne Abstand dazwischen */
	.streakrow:has(+ .streakrow) { margin-bottom: 0; border-radius: 0; }
	.streakrow + .streakrow { margin-top: 0; }
	.mnew { color: var(--record-ink); font-weight: 700; }
	.sico { flex: none; display: grid; place-items: center; width: 32px; color: var(--record-ink); }
	.sico :global(svg) { width: var(--acc-icon); height: var(--acc-icon); }
	.sbody { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.stitle { font: var(--acc-title-font); color: var(--foreground); }
	.ssub, .achieve :global(.ssub) { font-size: var(--acc-teaser-size); line-height: 1.35; color: var(--muted-foreground); }
	.streakrow :global(.schev), .miles :global(.schev) { flex: none; width: 20px; height: 20px; color: var(--info-ink); }
	/* Serienpfad (Entscheidung 7. 12. 2026): Kopf als Zeile „Serie“ oben in der Karte, darunter pro Woche ein Ringpaar */
	.series { padding-top: 0; }
	.streakrow.top { margin: 0 calc(-1 * var(--card-pad)); border-top: 0; border-bottom: 1px solid var(--border); border-radius: var(--card-radius) var(--card-radius) 0 0; }
	.ptitle { display: flex; align-items: center; gap: 8px; margin: 0; padding-top: var(--card-pad); font-size: var(--card-title-size); }
	.ptitle :global(.pflame) { width: 20px; height: 20px; color: var(--muted-foreground); }
	.path { list-style: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 4px; margin: 14px 0 0; padding: 0; position: relative; }
	/* Pfad: eine Linie hinter den Ringen verbindet die Wochen */
	.path::before { content: ''; position: absolute; left: 17px; right: 17px; top: 16px; border-top: 2px dashed var(--border); }
	.path li { position: relative; display: grid; justify-items: center; gap: 4px; min-width: 0; background: radial-gradient(circle 19px at 50% 17px, var(--card) 96%, transparent); }
	.path li.paused :global(.wring) { opacity: .45; }
	.pdot { width: 34px; height: 34px; display: grid; place-items: center; }
	.pdot::before { content: ''; width: 12px; height: 12px; border-radius: 50%; background: var(--primary); }
	.path li.pcur .plabel { color: var(--foreground); font-weight: 600; }
	.plabel { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); white-space: nowrap; font-variant-numeric: tabular-nums; }
	.path li:last-child .plabel, .path li.met .plabel { color: var(--foreground); }
	.medal { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--record-soft); border: 1px solid var(--record); color: var(--record-ink); font: 800 var(--fs-xs)/1 var(--num-font); font-variant-numeric: tabular-nums; }
	.medal :global(svg) { width: 18px; height: 18px; }
	.medal.open { background: var(--card); border: 1.5px dashed var(--control-border); color: var(--muted-foreground); }
	.pnote { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted-foreground); }
	/* Woche: Ringe links neben Titel und Satz */
	.nhead { display: flex; align-items: center; gap: 12px; }
	.ntext { min-width: 0; }
	.nhead .sentence { margin: 4px 0 0; }
	.now :global(.wkpis) { margin-top: 12px; }
	/* Erfolge: die ganze Fläche ist der Knopf zum Raster */
	.achieve { padding: 0; }
	.miles { display: grid; gap: 10px; justify-items: stretch; justify-content: stretch; align-items: start; width: 100%; padding: var(--card-pad); text-align: left; border: 0; border-radius: var(--card-radius); background: transparent; color: var(--foreground); font: inherit; }
	.miles:focus-visible { outline-offset: -3px; }
	.mhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.mcount { display: inline-flex; align-items: center; gap: 2px; font-size: var(--fs-md); color: var(--muted-foreground); white-space: nowrap; }
	.medals { display: flex; justify-content: flex-start; gap: 10px; flex-wrap: wrap; }
	.mcell { display: grid; justify-items: center; gap: 4px; min-width: 48px; }
	.mcell .medal { width: 40px; height: 40px; font-size: var(--fs-xs); }
	.mword { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); white-space: nowrap; }
	.achieve .streakrow { margin: 0; width: 100%; border-radius: 0 0 var(--card-radius) var(--card-radius); }
	.achieve .streakrow:first-child { border-top: 0; border-radius: var(--card-radius); }
	.more { margin-top: var(--section-gap); }
	.volsub { margin: 0 0 8px; }
	.goalline { margin: 12px 0 0; }
	.ctl :global(.crole) { margin-top: 8px; }
	.focusnote { margin: 8px 0 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	h3 { font-size: var(--fs-xl); margin: 0 0 10px; }
	.now h2 { font-size: var(--card-title-size); }
	.k { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: var(--fs-xs); font-weight: 600; text-transform: uppercase; letter-spacing: .02em; color: var(--muted-foreground); }
	.k :global(svg) { width: 14px; height: 14px; flex: none; }
	:global(.vempty), :global(.vskel) { margin-top: 16px; }
	.small { font-size: var(--fs-sm); margin: 8px 0 0; }
	.ctl { display: grid; gap: 12px; }
	.cctl { display: grid; gap: 10px; margin-top: var(--section-gap, 20px); }
	.cchips { display: flex; flex-wrap: wrap; gap: 8px; }
	.cbest :global(.cup) { vertical-align: -3px; margin-right: 6px; }
	.cchips :global(.act-ico) { width: 18px; height: 18px; margin-right: 6px; flex: none; }
	.cnote { margin: 12px 0 0; font-size: var(--fs-md); line-height: 1.45; }
	.jrow { margin-top: 10px; }
	.jhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; }
	.jb { margin: 0 0 8px; }
	.jb p { margin: 0 0 6px; font-size: var(--fs-md); line-height: 1.45; }
	.jb p:last-child { margin-bottom: 0; }
	.jmin { margin: 8px 0 0; font-size: var(--fs-sm); line-height: 1.45; }
	/* lange Einheiten („Schritte/min“) brechen unter die Zahl um, statt aus der Zelle zu laufen */
	.cjourney :global(.jkpis .tl-kpi-value) { white-space: normal; }
	.cjourney :global(.jkpis .tl-kpi-value small) { display: inline-block; font-size: var(--fs-xs); }
	.ctrend { display: flex; gap: 8px; align-items: flex-start; margin: 14px 0 0; font-size: var(--fs-md); line-height: 1.45; color: var(--foreground); }
	.ctrend :global(svg) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
	.facts div { background: var(--muted); border: 0; border-radius: var(--radius-control); padding: 8px 10px; display: grid; }
	.facts b { font-size: var(--fs-xl); }
	main :global(details.disclosure) { margin-top: 16px; }
	.more > :global(details.disclosure) { margin-top: 0; }
	.tablewrap { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--muted-foreground); font-size: var(--fs-sm); padding: 6px 6px 6px 0; border-bottom: 1px solid var(--border); }
	td { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--border); white-space: nowrap; }
	td.nm { white-space: normal; overflow-wrap: anywhere; }
	.reps :global(.cup) { width: 18px; height: 18px; flex: none; color: var(--record-ink); }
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
