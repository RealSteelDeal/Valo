<script>
	import { weekdayMon, serverDate } from '$lib/dates.js';
	import { approxMin } from '$lib/format.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { onMount, tick, untrack } from 'svelte';
	import { goto, afterNavigate } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loginError } from '$lib/safeSend';
	import { fetchCatalog, cachedCatalog, loadLastValues, resolveTemplate, routines, fromLegacy } from '$lib/data';
	import { routineStats } from '$lib/routine';
	import { planSeconds } from '$lib/budget';
	// Geschätzte Dauer aus den aufgelösten Blöcken (realistische Schätzung, nicht die gespeicherten Block-Minuten)
	const rawMin = (r) => Math.round(planSeconds(r.blocks) / 60);
	import { shownDuration, durationWhy, learnedMinutes } from '$lib/duration.js';
	import { adoptStandardPlan } from '$lib/onboard';
	import { readOutbox, onOutbox, flush, readUploaded, recentUploads } from '$lib/outbox';
	import { flushActivities, readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { activityLabel } from '$lib/activity';
	import { signIn, signInWithPasskey } from '$lib/accountApi';
	import { expiredTitle } from '$lib/account';
	import { passkeySupported, passkeyError } from '$lib/passkey';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import ForgotSheet from '$lib/ForgotSheet.svelte';
	import DeviceSetupHint from '$lib/DeviceSetupHint.svelte';
	import { markIfNewDevice, showStartHint } from '$lib/deviceSetup';
	import { loadConsent, readConsent, consentGate } from '$lib/consent';
	import { loginGate } from '$lib/loginGate.svelte.js';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import Message from '$lib/Message.svelte';
	import { live, startSession, startFreeSession as startFree } from '$lib/live.svelte.js';
	import StudioHint from '$lib/StudioHint.svelte';
	import { pushWidget } from '$lib/widgetData.js';
	import { liveSync, ownDevice } from '$lib/liveSync.svelte.js';
	import { fromLine } from '$lib/liveMerge.js';
	import { liveState } from '$lib/liveGate.js';
	import { scheduleUploadCheck, deviceEnabled } from '$lib/push';
	import { readProfile, profileField } from '$lib/profile';
	import { LOGIN_PHOTO } from '$lib/stockPhotos.login.js';
	import { parsePbDate, isLegacyAccount } from '$lib/legacy';
	import { onboarding, needsOnboarding, showSetupCard, withOnboarding } from '$lib/onboarding';
	import { cachedPhaseLog, phaseAt, dayKey } from '$lib/phase';
	import { loadStatsData, STATS_FRESH_MS, cachedStatsData, buildEntries, buildActivities, weekSummary, streakFor, weekStart, weekMet } from '$lib/stats';
	import { monthLine, monthReview, reviewText, everyWeekIn, einheiten } from '$lib/monthStats';
	import MonthBars from '$lib/MonthBars.svelte';
	import { readNotify } from '$lib/notify';
	import { goalLog, goalOf, adoptPlanGoal, sollMinutes } from '$lib/goal';
	import { weekDays, todayPlan, doneParts, entryHref, weekLine, plannedLine, headLine, nextPlanned, weekRings, weekStatus, catchUp, lateToday, countsFor, shortName } from '$lib/today';
	import { backLine, BACK_DAYS } from '$lib/trainerLines.js';
	import { activitySavedLine } from '$lib/momentLines.js';
	import DaySheet from '$lib/DaySheet.svelte';
	import { APP_NAME } from '$lib/brand.js';
	import { LIVE_BLOCKED, OTHER_DATA_ASK } from '$lib/words.js';
	import NetOnly from '$lib/NetOnly.svelte';
	import Dots from '$lib/Dots.svelte';
	import { startHints } from '$lib/priority.js';
	import { net } from '$lib/net.svelte.js';
	import { isNative } from '$lib/platform';
	import { routineLabel } from '$lib/routineName.js';
	import { changePlan } from '$lib/planActions';
	import { toaster, showHandoff } from '$lib/toast.svelte.js';
	import { hiddenIds, onDeleteWait } from '$lib/deleteHidden';
	import UndoToast from '$lib/UndoToast.svelte';
	import { progress, pausedOf, pausedDays, pauseNow as pauseSpanNow, pauseSpans, breakGoal, shortDay, weekdayDay, endBreak, changePauses, revertPauses } from '$lib/progressField';
	import { offFor, missedKraft, trainedDays } from '$lib/pause.js';
	import { budgetFor as aheadBudget, mondayKey, routineFor } from '$lib/schedule';
	import { planRemind, planWeek, planDue } from '$lib/planRemind';
	import { Button } from '$lib/components/ui/button';
	import KindIcon from '$lib/KindIcon.svelte';
	import * as Card from '$lib/components/ui/card';
	import WeekRings from '$lib/WeekRings.svelte';
	import WeekStrip from '$lib/WeekStrip.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Zap from '@lucide/svelte/icons/zap';
	import Footprints from '@lucide/svelte/icons/footprints';
	import { readQuick, writeQuick, toggleQuick, quickOptions, quickRows, lastText, QUICK_MAX } from '$lib/quick';
	import { bodyMore, moreValue, moreSeries, saveMoreEntry } from '$lib/bodyMore';
	import Play from '@lucide/svelte/icons/play';
	import Clock from '@lucide/svelte/icons/clock';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import Flame from '@lucide/svelte/icons/flame';
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import CloudCheck from '@lucide/svelte/icons/cloud-check';
	import Check from '@lucide/svelte/icons/check';
	import Scale from '@lucide/svelte/icons/scale';
	import WandSparkles from '@lucide/svelte/icons/wand-sparkles';
	import X from '@lucide/svelte/icons/x';
	import Lock from '@lucide/svelte/icons/lock';
	import { bodyLog, logWeight, saveEntry, measureValue, series, movingAverage, profileFromLog } from '$lib/body';
	import OkText from '$lib/OkText.svelte';
	import BudgetSheet from '$lib/BudgetSheet.svelte';
	import Timer from '@lucide/svelte/icons/timer';
	import History from '@lucide/svelte/icons/rotate-ccw-clock';
	import PageHeader from '$lib/PageHeader.svelte';
	import Wordmark from '$lib/Wordmark.svelte';
	import { holder } from '$lib/gesture';
	import { unlockAudio } from '$lib/sound';
	import TipCard from '$lib/TipCard.svelte';
	import { pickTips, tipContext } from '$lib/tips';
	import { coach } from '$lib/coach';
	import { breakNotes, reasonOf, reasonLabel, reasonLine, setReason, restoreNotes } from '$lib/breakNotes';
	import ReasonIcon from '$lib/ReasonIcon.svelte';
	import { introTrack, INTRO_STEP } from '$lib/intro';
	import { photoTurn, plannedDevice, cardioLast } from '$lib/photoTurn';
	import { moments, traceBorder, glowOnce, countUp, play, reducedMotion, EASE_OUT, staggerDelay, pressWave } from '$lib/motion';
	import { planStart, startCalm, readSeen, writeSeen, showAchievements, feierLocked, weightFlash, doneId } from '$lib/achieve';

	let user = $state(pb.authStore.isValid ? pb.authStore.record : null);
	let email = $state('');
	let password = $state('');
	let error = $state('');
	// Nach „Konto löschen“ (hier bzw. auf einem anderen Gerät) startet die Seite mit ?konto=geloescht bzw. =entfernt (F4)
	let gone = $state('');
	let catalog = $state(cachedCatalog());
	let outbox = $state(readOutbox());
	let uploaded = $state(readUploaded());
	let online = $state(true);
	let gLog = $state(goalLog.get());
	let body = $state(bodyLog.get());
	// Körperdaten verschlüsselt und gesperrt (F-E4): kein Schnelleintrag, der den unbekannten Verlauf überschriebe.
	let bodyLocked = $state(bodyLog.locked());
	let quickKg = $state('');
	let quickErr = $state('');
	const kgSeries = $derived(series(body, 'kg'));
	let today = $state(new Date()); // neu beim Zurückkehren in die App (über Mitternacht offen)
	const todayKey = $derived(dayKey(today));
	const todayKg = $derived(kgSeries.at(-1)?.date === todayKey ? kgSeries.at(-1).value : null);
	const kgAvg = $derived(kgSeries.length > 1 ? movingAverage(kgSeries).at(-1).value : null);
	const kgText = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
	function quickSave() {
		const kg = measureValue('kg', quickKg);
		if (kg == null) { quickErr = 'Bitte ein Gewicht zwischen 30 und 250\u00a0kg.'; return; }
		body = logWeight(kg);
		quickKg = '';
		quickErr = '';
		today = new Date();
		profileFromLog(body, ['kg']); // Kalorien rechnen mit dem neuesten Gewicht, auch offline
		flashWeight();
	}
	// Schnellzugriff (Start, Variante C): höchstens drei Zeilen, Auswahl auf dem Gerät (`tl-quick`, Kontodaten).
	let more = $state(bodyMore.get());
	let moreLocked = $state(bodyMore.locked());
	let quickSel = $state(readQuick());
	let quickOpen = $state(false);
	let qv = $state({}); // Eingaben je Messwert außer Gewicht
	let qerr = $state({});
	const qOptions = $derived(quickOptions(moreLocked ? null : more));
	const pointOf = (o) => (o.own ? moreSeries(more, o.key).at(-1) : series(body, o.key).at(-1)) || null;
	const qLocked = (o) => (o.own ? moreLocked : bodyLocked);
	const qText = (v) => String(v).replace('.', ',');
	function saveQuick(o) {
		const raw = qv[o.key] ?? '';
		const v = o.own ? moreValue(o, raw) : measureValue(o.key, raw);
		if (v == null) { qerr = { ...qerr, [o.key]: `Bitte einen Wert zwischen ${qText(o.min)} und ${qText(o.max)}${o.unit ? `\u00a0${o.unit}` : ''}.` }; return; }
		if (o.own) more = saveMoreEntry(new Date(), { [o.key]: v });
		else {
			body = saveEntry(new Date(), { [o.key]: v });
			if (o.key === 'fat') profileFromLog(body, ['fat']);
		}
		qv = { ...qv, [o.key]: '' };
		qerr = { ...qerr, [o.key]: '' };
		today = new Date();
	}
	// Ohne Heute- und Nächstes-Karte steht „Training starten“ immer darin (der Weg zum Training)
	const allRows = $derived.by(() => {
		const rows = quickRows(quickSel, qOptions).filter((o) => o.kind !== 'routine' || shown.length || !catalog.templates.length);
		const force = !hasToday && !nextUp && shown.length > 0 && !rows.some((o) => o.kind === 'routine');
		return force ? [qOptions.find((o) => o.kind === 'routine'), ...rows] : rows;
	});
	const firstLocked = $derived(allRows.find((o) => o.kind === 'measure' && qLocked(o))?.key);
	function setQuick(key, on) { quickSel = writeQuick(toggleQuick(quickSel, key, on)); }
	// F3 b: Die Gewichtszeile wird einmal 1 s --success-soft (nur Deckkraft), höchstens einmal je Tag (mit Körper
	// gemeinsam), das Häkchen zeichnet sich ohne Ring (D8 b); Moment `gewicht`.
	let weightFx = $state(false);
	function flashWeight() {
		const r = weightFlash(readSeen(), dayKey(new Date()));
		writeSeen(r.next);
		if (!r.flash) return;
		moments.add({ kind: 'gewicht', play: () => { if (reducedMotion()) return 0; weightFx = true; setTimeout(() => (weightFx = false), 1100); return 1000; } });
	}
	let statsData = $state.raw(cachedStatsData()); // letzter Stand sofort, damit die Woche nicht erst bei 0 steht
	// Gerade hochgeladene zählen, bis der Auswertungsstand sie enthält (sonst springt „erledigt“ kurz zurück).
	// Gerade gelöscht und noch zurückholbar (L-W05) steht nicht mehr da
	let hidden = $state(hiddenIds());
	const entries = $derived(statsData ? buildEntries(statsData, [...outbox, ...recentUploads(uploaded, statsData.at)], catalog).filter((e) => !hidden.has(e.id)) : []);
	// Aktivitäten außerhalb (P4-2): Server + Warteschlange + eben hochgeladene (bis der Auswertungsstand sie kennt).
	let actQueue = $state(readActivityQueue());
	let actUploaded = $state(readUploadedActivities());
	const activities = $derived(buildActivities(statsData, actQueue, recentActivityUploads(actUploaded, statsData?.at)));
	const actHref = (a) => `/koerper/aktivitaet?${a.pending ? 'pending' : 'id'}=${encodeURIComponent(a.id)}&von=start`;
	const week = $derived(weekSummary(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), now: today, weeks: 1, activities }).at(-1));
	// Serie mit Pausen (Erfolge EF-1): pausierte Wochen ohne erfülltes Kraft-Soll unterbrechen nicht
	let prog = $state(progress.get());
	let notes = $state(breakNotes.get());
	// dieselbe Rechnung wie Auswertung und Meilensteine „Serie“: Fenster bis zur ersten Einheit (`streakFor`)
	const streak = $derived(streakFor(entries, { goal: breakGoal(goalOf(gLog, catalog.templates), prog), now: today, paused: pausedOf(prog) }));
	// Laufende Pause: Badge „8 Wochen · pausiert bis 13.12.“ (nur Anzeige; pausieren über Auswertung → Woche, P3 A21)
	const pz = $derived(pauseSpanNow(prog, today));
	const pausedTo = $derived(pz.current?.to || null);
	// Tage in einer Pause: keine Termine fällig, nichts „ausgefallen“ (Wochenplanung neu, 20. 12. 2026)
	const pdays = $derived(pausedDays(prog));
	const plan = $derived(readNotify(user?.notify).plan);
	const shown = $derived(routines(catalog.templates));
	// Phase nur noch für Vorlagen im Format 1 (Konto ohne eigene Routinen).
	const phaseKey = $derived(user ? phaseAt(cachedPhaseLog(), today) : 'a');
	// Kalender und Heute-Karte aus denselben Einträgen (today.js), damit „erledigt“ überall gleich ist.
	// Tage vor der Kontoerstellung neutral (Einfach 3.1); ohne `created` (älterer Datensatz) wie bisher.
	const since = $derived(Number.isFinite(parsePbDate(user?.created)) ? new Date(parsePbDate(user?.created)) : null);
	const days = $derived(weekDays({ entries, plan, list: shown, now: today, activities, since, paused: pdays }));
	// Bis zur ersten Einheit statt der Satzzeile: was diese Woche geplant ist (keine Nullen, Einfach 3.1).
	const fresh = $derived(!entries.length && !activities.length);
	const wline = $derived(weekLine(week));
	const pline = $derived(plannedLine(days));
	// Ringe und Satz der Karte „Diese Woche“ (Variante C) statt Badge und Satzzeile
	const rings = $derived(weekRings(week));
	// Zwei Zeilen mit Icon statt eines Satzes (Wahl des Nutzers 18. 12. 2026), die Serie steht hier statt in der Ringmitte
	const wstatus = $derived(weekStatus({ week, streak, pausedTo: pausedTo ? shortDay(pausedTo) : null, show, calm: startCalm({ entries, week, locked: feierLocked() }) }));
	const STATUS_ICON = { done: CalendarCheck, flame: Flame, pause: CirclePause, kraft: Dumbbell };
	// Statistik, Moment 2 (18. 12. 2026): ist das Soll der Woche erreicht, eine Zeile „8 Einheiten im Dezember“ mit Link
	const monthRowStart = $derived(statsData?.at && weekMet(week) ? monthLine(entries, today) : null);
	// „Zuletzt“: die jüngste Einheit aus Server + Outbox (auch offline und wartend), eine Zeile (V12 b).
	const last = $derived(entries.at(-1) || null);
	const todayState = $derived(todayPlan({ entries, plan, list: shown, now: today, since, activities, paused: pdays }));
	const todayEntry = $derived(todayState.next?.entry || null);
	// „Wenig Zeit“ aus dem Wochen-Ritual (20. 12. 2026): der Termin startet diese Woche gekürzt
	const todayBudget = $derived(todayEntry ? aheadBudget(todayEntry, mondayKey(today)) : null);
	const usedBefore = $derived(entries.some((e) => serverDate(e.started) < weekStart(today)));
	// Abends nach dem geplanten Termin (G-W23): Überzeile „geplant 16:00“ und ein Satz, was jetzt noch geht
	const late = $derived(todayEntry ? lateToday({ entry: todayEntry, entries, plan, list: shown, now: today, since }) : null);
	// Steht die jüngste Einheit schon auf der Karte „Erledigt“, entfällt die Zeile „Zuletzt“ (keine Dublette, Korrektur B6)
	const lastOnCard = $derived(!!last && todayState.done.some((x) => x.done === last));
	// Neues Konto ohne eigene Routine („Später“, offline ohne Entscheidung): Karte „Plan einrichten“ an der Stelle der
	// Heute-Karte (Einfach E7, Konzept 3.1/4.4); die globalen Standardvorlagen bleiben unter „Weitere Routinen“ startbar.
	let onbV = $state(onboarding.get());
	const setup = $derived(!!user && showSetupCard({ record: user, templates: catalog.templates, state: onbV }));
	const todayRoutine = $derived(setup ? null : todayState.next?.routine || null);
	// Alles Geplante erledigt: „Nochmal starten“ wiederholt die Routine der zuletzt erledigten Einheit. Ohne sie
	// (ohne Routine nachgetragen, archiviert) kein „Nochmal“: Die Plan-Routine steht dann unter „Weitere Routinen“.
	const againRoutine = $derived(todayState.next ? null : todayState.done.map((s) => shown.find((t) => t.id === s.done.template)).filter(Boolean).at(-1) || null);
	// vergessene Einheit (liveGate, M-11): Uhr aus `today` (aktualisiert sich mit der Seite)
	const liveNow = $derived(liveState(live.s, today));
	const resumeFrom = $derived(fromLine(liveSync.from, live.s, { own: ownDevice(), now: today instanceof Date ? today.getTime() : Date.now() }));
	const runningToday = $derived(!!live.s && !!todayRoutine && (live.s.plan?.tplId ? live.s.plan.tplId === todayRoutine.id : live.s.tplKey === todayRoutine.key));
	const hasToday = $derived(!!todayRoutine || todayState.done.length > 0);
	// Widget „Valo heute“ (iPhone-App): Stand ablegen, sobald Plan und Routinen da sind; ohne Änderung kein Aufruf
	$effect(() => {
		if (!user || !catalog.templates.length) return;
		pushWidget({ plan, list: shown, week, now: today, paused: pdays, doneToday: todayState.done.length > 0 && !todayState.next }).catch(() => {});
	});
	// Termin-Modell (L-S02): Der heutige Termin ist schon an einem anderen Tag erledigt (vorgezogen) – „Schon erledigt (Do)“
	// statt STARTEN, Outline „Trotzdem starten“; keine Zahl (die stehen nur in den Ringen).
	const earlySlot = $derived(setup || todayState.next || todayState.done.length ? null : todayState.early[0] || null);
	// Studio-Erkennung (iOS-Phase, 25. 12. 2026): Hinweis nur ohne laufende Einheit und nicht kurz nach einer Einheit; nicht neben „Schon erledigt“
	const lastEnd = $derived(last ? serverDate(last.started).getTime() + (Number(last.duration) || 0) * 60000 : 0);
	const studioArgs = $derived({ running: !!live.s, lastEnd, plannedToday: !!todayRoutine, doneToday: todayState.done.length > 0 && !todayState.next, quiet: setup || !!pz.current || !!earlySlot });
	const DAY_SHORT_MO = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	// Pause (L-S07): statt STARTEN die Karte „Pause bis …“ mit „Pause beenden“; starten bleibt über „Andere Routine starten“
	const pausedHero = $derived(!!pz.current && !live.s && !setup);
	// Freiwilliger Grund (22. 12. 2026): steht statt „Pause“ über der Karte, „krank“ mit „Gute Besserung.“
	const pauseWhy = $derived(pz.current ? reasonOf(notes, pz.current.from) : '');
	// Kopf am Ruhetag (Refresh 7. 12. 2026): „Ruhetag“, dazu die Karte „Als Nächstes“.
	const restDay = $derived(!setup && !hasToday && !earlySlot && !pausedHero && plan.some(Boolean));
	const nextUp = $derived(restDay ? nextPlanned({ plan, list: shown, now: today, paused: pdays }) : null);
	// Woche umplanen, jetzt im Tag-Sheet (L-S01/L-T23): ein ausgefallener Termin dieser Woche, der zum Soll zählt (Kraft
	// und Ausdauer), als Hinweis; das Sheet verschiebt ihn nur für diese Woche bzw. lässt ihn aus (`once`).
	const caught = $derived(setup || !statsData ? null : catchUp({ entries, plan, list: shown, now: today, since, endurance: true, activities, paused: pdays }));
	// Ruhetag nach einem ausgefallenen Termin mit dem Vorschlag „heute“: eine Aussage statt drei (Prüfung 14. 12. 2026,
	// S2/G-W1). Die Karte bietet dann das Nachholen an.
	const catchToday = $derived(!!caught?.miss.routine && !hasToday && !earlySlot && !pausedHero && caught.options[caught.pick]?.key === dayKey(today));
	const hero = $derived(
		pausedHero
			? null
			: catchToday
				? { routine: caught.miss.routine, eyebrow: `Ausgefallen · ${caught.miss.label}`, action: 'Heute nachholen', catchUp: true }
				: nextUp
					? { routine: nextUp.routine, eyebrow: `Als Nächstes · ${nextUp.label}`, action: 'Heute machen', catchUp: false }
					: null
	);
	// Kopf (L-T18/L-T19/L-T20/L-T75): nie ein Rest mit Zahlen, nur der nächste Termin bzw. „Diese Woche ist alles erledigt.“;
	// nennt die Karte „Als Nächstes“ den ersten schon, der Kopf den danach (keine zwei „Als Nächstes“).
	const sub = $derived(setup ? '' : headLine({ entries, plan, list: shown, now: today, since, week, activities, paused: pdays, lead: hasToday || earlySlot || (hero && !hero.catchUp) ? 'Danach' : 'Als Nächstes', skip: hero && !hero.catchUp && !nextUp?.entry?.optional ? 1 : 0 }));
	// Tag-Sheet (L-S01): Tipp auf einen Tag der Woche, „Umplanen“, „Anderer Tag“ und die Mitteilung „/?umplanen“
	let dayOpen = $state(null);
	let briskOpen = $state(false);
	const ti = $derived(weekdayMon(today));
	const openMove = () => (dayOpen = caught?.miss.slot.i ?? null);
	const moveToast = toaster();
	const ACT_TOAST = { wartet: 'Aktivität gespeichert, wird hochgeladen, sobald Netz da ist.', geloescht: 'Aktivität gelöscht.' };
	async function saveDayPlan(next, text) {
		const res = await changePlan($state.snapshot(next), { prev: plan, templates: catalog.templates, exercises: catalog.exercises });
		moveToast.show(text, () => res.undo().catch(() => {}));
	}
	// Variante C: Die Mitteilung „Woche umplanen“ öffnet „/?umplanen“. Sobald die Woche bekannt ist, öffnet sich das
	// Sheet; ist nichts mehr umzuplanen (inzwischen trainiert), bleibt Start ohne Sheet. Der Parameter fällt weg.
	let wantMove = $state(false);
	afterNavigate(() => {
		const q = new URLSearchParams(location.search);
		// Zurück aus „Sonstige Aktivität“ (Schnellzugriff bzw. erledigte Zeile, `von=start`): Hinweis wie auf Körper
		// und im Verlauf, mit den zählenden Minuten; der Parameter fällt weg
		const act = q.get('aktivitaet');
		if (act) {
			const text = act === 'gespeichert' ? activitySavedLine(Number(q.get('min')) || 0, q.has('doppelt')) : ACT_TOAST[act];
			if (text) moveToast.show(text, null, { ms: 4000, kind: 'check' });
			history.replaceState(history.state, '', location.pathname);
			return;
		}
		if (q.has('starten')) {
			openStart();
			history.replaceState(history.state, '', location.pathname);
			return;
		}
		if (!q.has('umplanen')) return;
		wantMove = true;
		history.replaceState(history.state, '', location.pathname);
	});
	$effect(() => {
		if (!wantMove || !statsData) return;
		wantMove = false;
		if (caught && dayOpen == null) untrack(openMove);
	});
	// Hinweisplatz (L-S27, Muster M-07): nur der erste zutreffende als Karte bzw. Zeile, die übrigen hinter „Noch n Hinweise“
	const emptyEntry = $derived(entries.find((e) => serverDate(e.started) >= weekStart(today) && !countsFor(e)) || null);
	const welcomeBack = $derived.by(() => {
		if (pz.current) return false;
		if (entries.some((e) => serverDate(e.started) >= weekStart(today))) return false;
		// Pause endete vor dem Montag dieser Woche bzw. gestern
		const last = pauseSpans(prog).map((p) => p.to).filter((t) => t < dayKey(today)).sort().at(-1);
		if (last && last >= dayKey(new Date(weekStart(today).getTime() - 86400000))) return true;
		// ohne geplante Pause: letzte Einheit vor mehr als 14 Tagen, auch keine sonstige Aktivität seither (G)
		const lastAt = Math.max(...entries.map((e) => +serverDate(e.started)), ...activities.map((a) => +serverDate(a.started)));
		return entries.length > 0 && today - lastAt > BACK_DAYS * 86400000;
	});
	// „Länger nicht da?“ (Wochenplanung neu, 20. 12. 2026): ab 2× Kraft ausgefallen in den letzten 14 Tagen ohne Pause (G);
	// die Zeile führt zum Pausen-Sheet, ausgefallene Tage werden dort pausiert und fallen damit hier weg
	// „Länger nicht da?“ (Konzept Abschnitt 4, G): seit mindestens 7 Tagen keine Einheit und dabei ≥ 2 Kraft-Termine ausgefallen
	const away = $derived.by(() => {
		if (setup || !statsData?.at || pz.current) return [];
		const missed = missedKraft({ entries, plan, list: shown, now: today, since, activities, goal: breakGoal(goalOf(gLog, catalog.templates), prog), paused: pdays });
		const last = trainedDays({ entries, plan, list: shown, now: today, since, activities }).at(-1);
		const weekAgo = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7));
		if (last && last > weekAgo) return [];
		return last ? missed.filter((k) => k > last) : missed;
	});
	const startPlanCard = $derived(!setup && onbV?.state === 'standard' && !onbV?.hide);
	// L-Z16: Zeile „Neues Gerät“ nach einer Anmeldung ohne Gerätedaten (B4), eingereiht nach Vorrang (M-07)
	let newDevice = $state(false);
	const checkNewDevice = () => (newDevice = showStartHint({ pushOn: deviceEnabled() }));
	// Statistik, Moment 3 (18. 12. 2026): in der ersten Woche des Monats „11 Einheiten im November“, bis er angetippt wurde
	let seenMonth = $state(readSeen().month);
	const review = $derived(statsData?.at ? monthReview(entries, { now: today, seenMonth }) : null);
	// Trainersatz nur bei „Erfolge zeigen“ und ungedämpft (Prinzip 12), sonst nur die Zahl
	const reviewLine = $derived(review && show && !startCalm({ entries, week, locked: feierLocked() }) ? reviewText(review, everyWeekIn(entries, today)) : '');
	function openReview() {
		writeSeen({ ...readSeen(), month: review.key });
		seenMonth = review.key;
	}
	// „KW xx planen“ (Wochenplanung neu, Lukas 20. 12. 2026): Fr–So, bis die nächste Woche im Ritual festgelegt ist
	// (plan_remind.done); nicht bei ganz pausierter Woche, ohne Termin oder mit ausgeschalteter Erinnerung (planDue)
	let prV = $state(planRemind.get());
	const planWeekDue = $derived.by(() => {
		const n = today;
		if (![5, 6, 0].includes(n.getDay())) return null;
		const mon = planWeek(n);
		const due = planDue(prV, plan, mon, pausedDays(prog));
		return due ? { ...due, key: mondayKey(mon) } : null;
	});
	const hints = $derived(startHints([emptyEntry && 'empty_session', caught && !catchToday && 'missed', mediaHint && 'media_missing', away.length >= 2 && 'away', newDevice && 'new_device', startPlanCard && 'start_plan', planWeekDue && 'plan_week', welcomeBack && 'welcome_back', review && 'month_review'].filter(Boolean)));
	let moreHints = $state(false);
	const planCount = $derived.by(() => {
		const k = plan.filter((e) => e && !(typeof e.optional === 'boolean' ? e.optional : e.kind === 'ausdauer') && e.kind === 'kraft').length;
		const a = plan.filter((e) => e && e.kind === 'ausdauer').length;
		return [k ? `${k}× Kraft` : '', a ? `${a}× Ausdauer` : ''].filter(Boolean).join(', ');
	});
	// „Pause heute beenden“: die Pause endet gestern, heute gilt wieder der Plan (Abzüge neu für den kürzeren Zeitraum)
	const minutesOf = (r) => routineStats(fromLegacy(r, 'a', catalog.exercises), catalog.exercises).minutes;
	function stopPause() {
		const at = new Date();
		const span = pz.current;
		const change = changePauses((p) => endBreak(p, span, at, (f, t) => offFor({ plan, list: shown, minutes: minutesOf, soll: (r) => sollMinutes(r, { phaseKey, exercises: catalog.exercises }) }, f, t)));
		if (!change) return;
		// Fällt die Pause ganz weg (Beginn heute), fällt ihr Grund mit
		const before = setReason(span.from, reasonOf(notes, span.from), new Set(pauseSpans(progress.get()).map((p) => p.from)));
		moveToast.show('Pause beendet, ab heute gilt dein Plan', () => {
			revertPauses(change);
			if (before) restoreNotes(before, span.from);
		});
	}
	let adopted = $state(false);
	const greeting = $derived.by(() => { const h = today.getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; });
	const dateLabel = $derived(today.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }));

	// Erfolge EF-3 und Momente der Startseite (Animationen M3a): was läuft, entscheidet `planStart` (achieve.js), gemerkt
	// in `tl-moments`. Erst mit bekanntem Serverstand (Cache), damit eine halb geladene Woche nichts auslöst.
	const show = $derived(showAchievements(prog));
	let mainEl = $state();
	let doneFx = $state([]); // erledigte Einheiten, deren Häkchen gerade leuchtet (D4 b)
	$effect(() => {
		if (!user || !statsData?.at || !mainEl) return;
		const args = { week, todayKey, planned: !!todayRoutine && !live.s, done: todayState.done.map((x) => x.done), show };
		untrack(() => runMoments(args));
	});
	function runMoments(args) {
		const res = planStart({ ...args, seen: readSeen(), calm: startCalm({ entries, week: args.week, locked: feierLocked() }) });
		writeSeen(res.next);
		if (!res.wochenziel && !res.zone2 && !res.heute && !res.erledigt.length) return;
		tick().then(() => {
			if (res.wochenziel) moments.add({ kind: 'wochenziel', play: playWeek });
			if (res.zone2) moments.add({ kind: 'zone2', play: playZone2 });
			if (res.erledigt.length) moments.add({ kind: 'erledigt', play: () => playDone(res.erledigt), end: () => (doneFx = []) });
			if (res.heute) moments.add({ kind: 'heute', play: playHeute });
		});
	}
	const HOP = [{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)', offset: 0.4 }, { transform: 'translateY(0)' }];
	const BEAT = [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.5 }, { transform: 'scale(1)' }];
	// C2 c → D10 b → C4 c als eine Feier, nacheinander, zusammen ≤ 2 s, ohne Feld-Leuchten: Welle über die erledigten
	// Tage (300 ms, 60 ms Versatz), zwei Lichter in Gold um die Wochenkarte (900 ms), Flamme und Serienzahl (400 ms).
	// Reduziert: ein kurzer Schein an der Karte.
	function playWeek() {
		const card = mainEl?.querySelector('.week');
		if (!card) return 0;
		if (reducedMotion()) { glowOnce(card, { tone: 'record', ms: 400 }); return 400; }
		// nur Tage mit Haken (Zustand der Wochenleiste, auch durch eine sonstige Aktivität erledigte Termine und Termine,
		// die schon an einem anderen Tag erledigt sind: sonst bliebe die Welle aus, wenn alle Einheiten an anderen Tagen lagen)
		const dms = [...card.querySelectorAll(".days li:is([data-state='done'], [data-state='early']) .dm")].slice(0, 7);
		dms.forEach((el, i) => play(el, HOP, { duration: 300, delay: i * 60, easing: EASE_OUT }));
		const lights = dms.length ? 300 + (dms.length - 1) * 60 : 0;
		traceBorder(card, { mode: 'two', ms: 900, delay: lights, color: 'var(--record)' });
		const at = lights + 900;
		// Flamme und Serienzahl stehen seit 18. 12. 2026 in der Zeile unter den Ringen
		const flame = card.querySelector('.wstat [data-icon="flame"] .wsi');
		const num = card.querySelector('.wstat [data-icon="flame"] .wsn');
		const halo = card.querySelector('.wring .rglow');
		// Gold-Schein um die Ringe (nur Deckkraft), solange die Lichter laufen
		if (halo) play(halo, [{ opacity: 0 }, { opacity: 0.8, offset: 0.4 }, { opacity: 0 }], { duration: 900, delay: lights, easing: EASE_OUT });
		if (flame) {
			play(flame, BEAT, { duration: 400, delay: at, easing: EASE_OUT });
			setTimeout(() => glowOnce(flame, { tone: 'record', ms: 400 }), at);
		}
		if (num && streak > 1) countUp(num, { from: streak - 1, to: streak, ms: 300, delay: at });
		return at + 400;
	}
	// D9 b: nur Zone 2 erreicht – Zahl rollt (300 ms), die Karte leuchtet einmal (900 ms)
	function playZone2() {
		const card = mainEl?.querySelector('.week');
		if (!card) return 0;
		// nur die Zahl, nicht der Info-Knopf daneben (countUp ersetzt den Inhalt)
		const el = card.querySelector('[data-part="zone2"] .num');
		const z = Math.round(week?.zone2 || 0);
		if (el && week?.soll) countUp(el, { to: z, ms: 300, format: (v) => `Ausdauer ${v}/${week.soll}\u00a0min` });
		glowOnce(card, { tone: 'ok', ms: 900 });
		return 900;
	}
	// D4 b: neu erledigte Einheiten blenden über (200 ms), der Haken bekommt den grünen Schein (900 ms, OkText `saved`)
	function playDone(ids) {
		doneFx = ids;
		for (const id of ids) {
			const li = mainEl?.querySelector(`.done-list li[data-done="${CSS.escape(id)}"]`);
			if (li && !reducedMotion()) play(li, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE_OUT });
		}
		return 900;
	}
	// D3 b mit D11 b, danach D16 a: ein Licht läuft einmal um die Heute-Karte (1 s), dabei Glanz über das Band (900 ms);
	// danach „Starten“ zwei Atemzüge (je 900 ms, zusammen < 5 s). Reduziert: Rand und Knopf je ein kurzer Schein.
	function playHeute() {
		const card = mainEl?.querySelector('.today-card');
		if (!card) return 0;
		const btn = card.querySelector('.startrow .primary');
		if (reducedMotion()) {
			glowOnce(card, { ms: 400 });
			if (btn) setTimeout(() => glowOnce(btn, { ms: 400 }), 500);
			return 900;
		}
		traceBorder(card, { mode: 'run', ms: 1000, color: 'var(--primary)' });
		const gloss = card.querySelector('.hero-gloss i');
		if (gloss) play(gloss, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: 900, easing: EASE_OUT });
		if (!btn) return 1000;
		setTimeout(() => glowOnce(btn, { ms: 900 }), 1100);
		setTimeout(() => glowOnce(btn, { ms: 900 }), 2100);
		return 3000;
	}

	// D15 c: Leert sich die Warteschlange, während Start offen ist, steht „Alle Einheiten hochgeladen“ mit einem grünen
	// Wisch (600 ms), der bis zum Verlassen der Seite stehen bleibt; Moment `upload`.
	let uploadedNow = $state(false);
	let lastOutbox = outbox.length;
	$effect(() => {
		const n = outbox.length;
		untrack(() => {
			if (lastOutbox > 0 && n === 0 && online) moments.add({ kind: 'upload', play: () => { uploadedNow = true; return 600; }, end: () => (uploadedNow = true) });
			if (n > 0) uploadedNow = false;
			lastOutbox = n;
		});
	});
	// F6 c: Offline-Hinweis unten über der Tab-Leiste (Start hat keine feste Aktionsleiste)
	// E7 b / A4 c: Ohne Auswertungsstand beim Öffnen (erstes Laden, kein Cache) steht für „Zuletzt“ ein Gerüst, danach
	// erscheint die Zeile einmal; mit Cache, beim Tab-Wechsel und Neuladen sofort.
	const firstLoad = !statsData;
	let statsLoading = $state(firstLoad);

	// Stockfoto der Heute-Karte (18. 12. 2026): je Art und Geschlecht, nach jeder gespeicherten Einheit ein anderes,
	// Ausdauer passend zum geplanten Gerät (19. 12. 2026, stockPhotos.js, photoTurn.js)
	let sex = $state(readProfile().sex);
	const turnNow = photoTurn();
	const heroOpts = $derived(todayRoutine ? { turn: turnNow, device: plannedDevice(resolveTemplate(todayRoutine, phaseKey, catalog.exercises).blocks) } : null);

	// In onMount mit Abmelden beim Verlassen (Code-Review 23. 12. 2026, EINHEIT-05): Vorher blieb je Besuch der Startseite
	// ein Listener für immer am Auth-Store hängen und schrieb in eine Seite, die es nicht mehr gibt.
	onMount(() => pb.authStore.onChange(() => {
		user = pb.authStore.isValid ? pb.authStore.record : null;
		statsData = cachedStatsData();
		uploaded = readUploaded();
		actQueue = readActivityQueue();
		actUploaded = readUploadedActivities();
		body = bodyLog.get(); // nach dem Anmelden: Verlauf aus dem Konto statt leer
		bodyLocked = bodyLog.locked();
		gLog = goalLog.get();
		prog = progress.get();
		onbV = onboarding.get();
		sex = readProfile().sex; // Foto der Heute-Karte nach dem Anmelden
	}));

	/**
	 * Neues Konto ohne Routinen, Einheiten und Onboarding-Stand → /willkommen (Konzept 4.6). Nur mit frischem Katalog und
	 * Einheiten-Zählung vom Server, nie während einer laufenden Einheit; offline bleibt die Startseite (keine Entscheidung).
	 */
	async function toOnboarding(fresh) {
		const record = pb.authStore.record;
		if (!record || isLegacyAccount(record) || live.s || fresh.templates.some((t) => t.user === record.id)) return false;
		let sessions;
		try {
			await Promise.all([onboarding.sync(), coach.sync()]);
			sessions = (await pb.collection('sessions').getList(1, 1, { fields: 'id' })).totalItems;
		} catch {
			return false;
		}
		onbV = onboarding.get();
		if (!needsOnboarding({ record, fresh, sessions, outbox: readOutbox().length, live: !!live.s, state: onbV, coach: coach.get() })) return false;
		goto('/willkommen', { replaceState: true });
		return true;
	}
	function hideSetup() {
		onboarding.set(withOnboarding(onboarding.get(), { hide: true }));
	}

	async function load() {
		if (!pb.authStore.isValid) return;
		let fresh = null;
		try {
			fresh = await fetchCatalog();
		} catch {
			// offline: letzter Stand
		}
		catalog = fresh || cachedCatalog();
		if (fresh && (await toOnboarding(fresh))) return;
		adoptStandardPlan().then((res) => {
			if (res.catalog) catalog = res.catalog;
			if (res.created) adopted = true;
		});
		loadLastValues();
		flush();
		flushActivities();
		adoptPlanGoal(fresh).then(() => (gLog = goalLog.get())).catch(() => {});
		bodyLog.sync();
		progress.sync();
		statsData = await loadStatsData({ maxAge: STATS_FRESH_MS });
		statsLoading = false;
		actUploaded = readUploadedActivities();
	}

	// Anmelden über eine Hilfsinstanz (accountApi.js, D24): Warten auf dem Gerät noch Daten eines anderen Kontos, fragt die
	// Seite erst nach, bevor die Anmeldung gilt; „Abbrechen“ verwirft sie, nur „Wartende Daten verwerfen“ übernimmt sie.
	let switchAsk = $state(null);
	let signing = $state(false);
	// Stand der Einwilligung gleich nach dem Anmelden (höchstens 4 s, G): fehlt A bzw. gibt es eine neue Fassung, geht es
	// direkt zu /einwilligung, ohne dass Start erst aufblitzt (Review F6). Ohne Netz bzw. ohne Antwort: letzter Spiegel.
	async function consentTarget() {
		const record = pb.authStore.record;
		let st = null;
		if (navigator.onLine) st = await Promise.race([loadConsent().catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]);
		st ||= readConsent();
		const asked = Math.max(onboarding.get()?.privacy || 0, record?.onboarding?.privacy || 0);
		return consentGate({ record, st, asked }) ? `/einwilligung?ziel=${encodeURIComponent('/')}` : '';
	}
	// L-Z12: nach „Passwort vergessen?“ bestätigt ein Hinweis auf Start das neue Passwort (auch nach dem Neustart)
	const RESET_OK = 'Neues Passwort gespeichert. Andere Geräte sind abgemeldet.';
	async function finishLogin(commit, { reset = false } = {}) {
		password = '';
		signing = true;
		loginGate.pending = true;
		let to;
		let fresh = false;
		// Wirft hier etwas (Speicher voll, Navigation abgebrochen), bliebe die Anmeldung sonst bis zum Neuladen gesperrt
		try {
			// Anderes Konto als zuletzt auf diesem Gerät: dessen lokale Daten sind weg, also frisch starten.
			fresh = await commit();
			markIfNewDevice({ pushOn: deviceEnabled() }); // L-Z16: Gerät ohne Gerätedaten → „Auf diesem Gerät einrichten“
			checkNewDevice();
			if (fresh) { location.replace(reset ? '/?passwort=neu' : '/'); return; }
			if (reset) moveToast.show(RESET_OK, null, { ms: 4000, kind: 'check' });
			to = await consentTarget();
			if (to) await goto(to, { replaceState: true });
		} finally {
			// beim Neuladen (fresh) bleibt die Sperre, bis die Seite weg ist
			if (!fresh) { loginGate.pending = false; signing = false; }
		}
		if (to) return;
		pickStartTip();
		await load();
	}
	async function login(e) {
		e.preventDefault();
		error = '';
		gone = '';
		signing = true;
		let res;
		try {
			res = await signIn(email, password);
		} catch (e) {
			error = loginError(e, navigator.onLine);
			signing = false;
			return;
		}
		signing = false;
		if (res.decision === 'ask') { switchAsk = res; return; }
		await finishLogin(res.commit);
	}
	// W2: Anmelden mit Passkey (Face ID); nicht in der iPhone-App. Abbrechen bleibt still.
	const canPasskey = passkeySupported();
	async function passkeyLogin() {
		error = '';
		gone = '';
		signing = true;
		let res;
		try {
			res = await signInWithPasskey();
		} catch (e) {
			error = passkeyError(e);
			signing = false;
			return;
		}
		signing = false;
		if (res.decision === 'ask') { switchAsk = res; return; }
		await finishLogin(res.commit);
	}
	// „Passwort vergessen?“ (F7): Das neue Passwort gilt schon am Server; danach wie nach „Anmelden“.
	let forgotOpen = $state(false);
	let resetNote = $state('');
	async function afterReset(res) {
		forgotOpen = false;
		password = '';
		if (res.decision === 'ask') { switchAsk = { ...res, reset: true }; return; }
		await finishLogin(res.commit, { reset: true });
	}
	function resetSaved({ email: mail, text }) {
		forgotOpen = false;
		password = '';
		if (mail) email = mail;
		resetNote = text;
	}
	function cancelSwitch() {
		if (switchAsk?.reset) resetNote = 'Neues Passwort gespeichert – damit kannst du dich anmelden.';
		switchAsk = null;
	}
	async function discardAndLogin() {
		const res = switchAsk;
		switchAsk = null;
		await finishLogin(res.commit, { reset: !!res.reset });
	}

	// „Kürzer“: Sheet mit Vorschau; der Inhalt bleibt beim Ausblenden stehen.
	let budgetFor = $state(null);
	const keepBudget = holder();
	const budgetView = $derived(keepBudget(budgetFor));

	/** budget (Minuten): Plan-Kopie kürzen; ohne Budget wie bisher. */
	function start(t, budget = null, learned = null) {
		// Läuft schon eine Einheit (Doppeltipp, zweiter Weg), wird sie nie überschrieben: dorthin statt neu starten
		if (live.s) { goto('/einheit'); return; }
		unlockAudio(); // iOS gibt Web Audio erst nach einer Berührung frei
		budgetFor = null;
		startOpen = false;
		startSession(t, catalog, phaseKey, budget ? { budget, learned } : {});
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}

	// Sheet „Einheit starten“ (L-S08): Routinen und „Ohne Routine starten“; `/?starten` öffnet es (Leerzustände im Verlauf)
	let startOpen = $state(false);
	// Erst beim ersten Öffnen laden (Erstaufruf von Start, Bundle-Budget); der Service Worker hält den Chunk auch ohne Netz bereit
	let StartSheet = $state(null);
	function openStart() {
		if (StartSheet) { startOpen = true; return; }
		// Nachladen gescheitert: mit Netz lädt das Layout die Seite neu (vite:preloadError), ohne Netz bleibt der Hinweis (SW-03)
		import('$lib/StartSheet.svelte').then((m) => { StartSheet = m.default; startOpen = true; }, () => moveToast.show('Die Auswahl hat nicht geladen. Mit Netz noch einmal versuchen.', null, { kind: 'info' }));
	}
	function startFreeNow() {
		if (live.s) { goto('/einheit'); return; }
		unlockAudio();
		startOpen = false;
		startFree();
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}

	// Tipp einmal beim Öffnen wählen und bis zum Verlassen halten (markShown macht die Karte selbst).
	let startTip = $state(null);
	function pickStartTip() {
		if (!pb.authStore.isValid) return;
		const now = new Date();
		const running = !!live.s && dayKey(new Date(live.s.startedAt)) === dayKey(now);
		const ctx = tipContext({ entries, catalog, coach: coach.get(), profile: readProfile(), plan, list: shown, now, goalLog: gLog, phaseKey, running, goal: breakGoal(goalOf(gLog, catalog.templates), prog) });
		startTip = pickTips(ctx, 'start')[0] || null;
	}

	const fmtDate = (iso) => new Date(iso).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
	// Ablauf der Heute-Karte als Textzeile statt Chips (V12 b)
	const flowText = (r) => r.blocks.map((b) => b.name).join(' · ');
	// Hauptübungen der Karte „Als Nächstes“: die ersten drei aus den Übungsblöcken, der Rest als „+n“
	const mainExercises = (r) => {
		const all = r.blocks.filter((b) => b.type === 'sets').flatMap((b) => b.items.map((i) => i.name));
		return { names: all.slice(0, 3), more: Math.max(0, all.length - 3) };
	};

	// Fotos sind Deko: Modul erst nach dem ersten Rendern laden (Bundle-Budget Erstaufruf). Das Anmeldefoto steht sofort
	// (LCP, kein Springen) und lädt über app.html vorab.
	const loginPhoto = LOGIN_PHOTO;
	// Dauer lernt mit (Lukas 23. 12. 2026): angezeigt wird der Median der eigenen letzten Einheiten, auch „Kürzer“ und das Zeitbudget gehen davon aus (25. 12. 2026)
	const durOf = (routine) => shownDuration(routine, entries, rawMin(resolveTemplate(routine, phaseKey, catalog.exercises)));
	const todayDur = $derived(todayRoutine ? durOf(todayRoutine) : { minutes: 0 });
	// eine Bedingung für Karte und Start, wie im Ritual (weekRitual.js): Budget unter der ungerundeten Dauer
	const todayShort = $derived(todayBudget && todayBudget < todayDur.minutes ? todayBudget : null);
	const todayDurWhy = $derived(durationWhy(todayDur));
	let durOpen = $state(false);

	// Bereit fürs Studio (Lukas 23. 12. 2026): Bilder der Routine von heute (danach der übrigen im Wochenplan) vorab in den Bilder-Cache, sobald sie
	// feststeht und Netz da ist. Nur mit aktivem Service Worker (er merkt sich die Antworten), nie in der iPhone-App
	// (Bilder im Bundle). Die Zeile im Hinweisplatz steht nur, solange danach noch Bilder fehlen.
	let mediaHint = $state(null); // { title } | null
	let mediaBusy = $state(false);
	let warmRun = 0; // ein älterer Lauf (Timer) überschreibt nicht das Ergebnis eines neueren (Tipp auf „Jetzt laden“)
	async function warmToday(force = false) {
		const run = ++warmRun;
		if (isNative() || !navigator.serviceWorker?.controller) { mediaHint = null; return; }
		try {
			const m = await import('$lib/mediaWarm.js');
			const urlsOf = (r) => m.routineMediaUrls(resolveTemplate(r, phaseKey, catalog.exercises).blocks, cardioLast());
			let left = 0;
			if (todayRoutine) {
				const urls = urlsOf(todayRoutine);
				left = (await m.missingMedia(urls)).length;
				if (left && net.online && (force || !m.saveData())) {
					mediaBusy = true;
					left = await m.warmMedia(urls).finally(() => (mediaBusy = false));
				}
			}
			if (run === warmRun) mediaHint = left ? { title: m.missingTitle(left) } : null;
			// Die übrigen Routinen des Wochenplans still hinterher (25. 12. 2026): wer morgen trainiert oder heute eine
			// andere startet, hat die Bilder auch ohne Empfang. Ohne Hinweiszeile, nie im Datensparmodus.
			const rest = [...new Set(plan.map((e) => routineFor(e, shown)))].filter((r) => r && r.id !== todayRoutine?.id);
			if (rest.length && net.online && !m.saveData() && run === warmRun) await m.warmMedia([...new Set(rest.flatMap(urlsOf))]);
		} catch {
			// Modul nicht ladbar (kein Netz, neuer Stand): der Hinweis bleibt, wie er ist; der nächste Lauf versucht es wieder
		}
	}
	$effect(() => {
		void [todayRoutine?.id, phaseKey, net.online, catalog.exercises.length, plan.map((e) => e?.routine || '').join()];
		// nach dem ersten Bild der Seite, damit Start auf schwachem Netz Vorrang hat (G)
		const t = setTimeout(() => untrack(() => warmToday()), 1500);
		return () => clearTimeout(t);
	});

	/** @type {typeof import('$lib/stockPhotos') | null} */
	let photos = $state(null);
	onMount(() => { import('$lib/stockPhotos').then((m) => (photos = m)); });

	onMount(() => {
		showHandoff(moveToast);
		const offWait = onDeleteWait(() => (hidden = hiddenIds()));
		const k = new URLSearchParams(location.search).get('konto');
		if (k && !pb.authStore.isValid) gone = k === 'geloescht' ? 'Dein Konto ist gelöscht. Die Daten auf diesem Gerät wurden entfernt.' : k === 'entfernt' ? 'Dieses Konto wurde gelöscht. Die Daten auf diesem Gerät wurden entfernt.' : '';
		if (k) history.replaceState(history.state, '', location.pathname);
		if (new URLSearchParams(location.search).get('passwort') === 'neu') {
			history.replaceState(history.state, '', location.pathname);
			if (pb.authStore.isValid) moveToast.show(RESET_OK, null, { ms: 4000, kind: 'check' });
		}
		online = navigator.onLine;
		const on = () => { online = true; load(); };
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const un = onOutbox((items) => { outbox = items; uploaded = readUploaded(); if (!items.length) load(); });
		const unAct = onActivityQueue((items, rec) => {
			actQueue = items;
			if (rec) actUploaded = readUploadedActivities();
		});
		const unGoal = goalLog.on((v) => (gLog = v));
		const unBody = bodyLog.on((v, st) => { body = v; bodyLocked = !!st?.locked; });
		const unMore = bodyMore.on((v, st) => { more = v; moreLocked = !!st?.locked; });
		const unProg = progress.on((v) => (prog = v));
		const unNotes = breakNotes.on((v) => (notes = v));
		const unPr = planRemind.on((v) => (prV = v));
		const unOnb = onboarding.on((v) => (onbV = v));
		const unProf = profileField.on((v) => (sex = readProfile(v).sex));
		const wake = () => { if (document.visibilityState === 'visible') today = new Date(); };
		document.addEventListener('visibilitychange', wake);
		checkNewDevice();
		pickStartTip();
		// Erst nach dem onMount des Layouts melden: es läuft nach diesem, und auf langsamen Geräten stünde „Plan für heute
		// laden“ sonst vor „Anmeldung prüfen“ in der Ladezeile
		const planLoad = load();
		queueMicrotask(() => introTrack(INTRO_STEP.plan, planLoad));
		return () => { removeEventListener('online', on); removeEventListener('offline', off); un(); unAct(); unGoal(); unBody(); unMore(); unProg(); unNotes(); unPr(); unOnb(); unProf(); offWait(); document.removeEventListener('visibilitychange', wake); };
	});
</script>

<main bind:this={mainEl}>
	{#if !user || loginGate.pending}
		<!-- Bühne gleich im Markup statt später aus depth.js: die nachgereichte Kopie wurde sonst zum LCP-Element (Lighthouse) -->
		{#if loginPhoto && !gone && !outbox.length}<div class="tl-stage" aria-hidden="true"><img src={loginPhoto.src} alt="" decoding="async" /></div>{/if}
		<!-- Formularseite: ohne Scroll-Bewegung (depth.js), Links unter dem Formular in voller Farbe -->
		<div class="login-wrap" data-depth-still>
			<h1 class="brand"><Wordmark mark /></h1>
			{#if loginPhoto && !gone && !outbox.length}<img class="login-photo" src={loginPhoto.src} width={loginPhoto.w} height={loginPhoto.h} alt="" decoding="async" fetchpriority="high" />{/if}
			{#if gone}<Message kind="ok" box title="Konto gelöscht" text={gone} class="gone" />{/if}
			<!-- L-G03: abgelaufene Anmeldung mit wartenden Einheiten – ein Satz, was zu tun ist; das Formular darunter meldet neu an -->
			{#if !gone && outbox.length && !switchAsk}<Message kind="info" box title={expiredTitle(outbox.length)} text="Neu anmelden, dann lädt die App sie hoch." class="expired" />{/if}
			<form class="card login" onsubmit={login} data-unsaved={email || password ? '' : undefined}>
				<label>E-Mail <input type="email" bind:value={email} autocomplete="username" required /></label>
				<label>Passwort <input type="password" bind:value={password} autocomplete="current-password" required /></label>
				<NetOnly verb="Anmelden" />
				<button class="primary" disabled={signing} aria-busy={signing}>Anmelden</button>
				{#if canPasskey}<button type="button" class="secondary passkey" disabled={signing} onclick={passkeyLogin}><KeyRound aria-hidden="true" />Mit Passkey anmelden</button>{/if}
				{#if error}<p role="alert" class="err">{error}</p>{/if}
				{#if resetNote}<p role="status" class="mute"><OkText text={resetNote} ok /></p>{/if}
				<button type="button" class="tl-textbtn forgot" onclick={() => { resetNote = ''; forgotOpen = true; }}>Passwort vergessen?</button>
			</form>
			<!-- Registrierung nur mit Einladungscode (Freunde F8, Konzept 3.3) -->
			<div class="invite-note">
				<p class="mute">Noch kein Konto? Den Code bekommst du von jemandem, der {APP_NAME} nutzt.</p>
				<a class="tl-textbtn" href="/registrieren" data-register>Mit Einladungscode registrieren</a>
			</div>
			<nav class="legal" aria-label="Rechtliches"><a href="/datenschutz">Datenschutz</a><a href="/ueber">Über die App</a></nav>
		</div>
	{:else}
		<!-- Upload-Status nur, solange Einheiten warten (Einfach 3.1, N16); seit L-S20 (16. 12. 2026) steht er als Leiste
		     „Hochladen“ unten (AppBanner, M-07), die Kopfzeile zeigt nur noch „Alle Einheiten hochgeladen“ -->
		{#snippet syncState()}
			{#if outbox.length}
				<!-- nur der Upload-Stand: ob offline, sagt der Hinweis unten (keine Dublette, Einfach Regel 8) -->
				<div class="sync wait" role="status">
					<CloudUpload aria-hidden="true" />
					<!-- ohne Netz sagt die Zeile auch, was passiert (G-W21); die Karte darunter trägt keinen eigenen Chip mehr -->
					<span class="mute">{outbox.length} {outbox.length === 1 ? 'Einheit wartet' : 'Einheiten warten'} aufs Hochladen{#if !online}{', lädt mit Netz von selbst'}{/if}</span>
				</div>
			{:else}
				<!-- D15 c: Wisch in --success-soft, bleibt bis zum Verlassen der Seite -->
				<div class="sync upl" role="status" data-testid="uploaded-now"><CloudCheck aria-hidden="true" /><span>Alle Einheiten hochgeladen</span></div>
			{/if}
		{/snippet}
		<PageHeader docTitle={false} title={catchToday ? 'Nachholen?' : restDay ? 'Ruhetag' : greeting} sub={sub || undefined} eyebrow={dateLabel} bar="Start" class="top" extra={!outbox.length && uploadedNow ? syncState : undefined} />
		<!-- offline: Hinweisleiste des Layouts unten über der Tab-Leiste (AppBanner, R7; vorher nur hier) -->

		<!-- Desktop: links was jetzt zählt (Heute, Woche), rechts Schnellzugriff und Zuletzt (Mockup DeskStart) -->
		<div class="tl-cols"><div class="tl-col">
		{#if live.s}
			<Button href="/einheit" size="lg" class="resume primary mt-5 h-12 w-full justify-between">
				<span class="flex min-w-0 items-center gap-2"><Play class="size-5" />{live.s.ended ? 'Einheit abschließen' : 'Einheit fortsetzen'}</span>
				<ChevronRight class="size-6" />
			</Button>
			<!-- L-E21: wer zuletzt eingetragen hat, wenn es ein anderes Gerät war -->
			{#if resumeFrom}
				<p class="livenote fromline" data-testid="live-from">{resumeFrom.line}</p>
				{#if resumeFrom.more}<p class="livenote" data-testid="live-from-more">{resumeFrom.more}</p>{/if}
			{/if}
			<!-- Muster M-11/L-G01: seit über 3 h ohne Eingabe gilt die Einheit als vergessen; „Einheit beenden“ beendet sie
			     in der Einheit mit Ende = letzte Eingabe (`/einheit?ende=letzte`, B1), Start sagt es statt nur zu sperren -->
			{#if liveNow === 'forgotten'}
				<p class="livenote forgotten" data-testid="live-forgotten">Seit über 3 Stunden keine Eingabe. Vergessen?</p>
				<a class="tl-textbtn forgot-end" href="/einheit?ende=letzte" data-testid="live-forgotten-end">Einheit beenden</a>
			{/if}
		{/if}

		{#if setup}
			<!-- „Plan einrichten“ (E7) an der Stelle der Heute-Karte; schließbar, bleibt auf /plan und im Trainingsprofil -->
			<Card.Root class="tpl setup gap-3 pb-(--card-pad)" data-setup>
				<Card.Content class="grid gap-3 px-(--card-pad)">
					<div class="tpl-head setup-head">
						<span class="setup-ico" aria-hidden="true"><WandSparkles /></span>
						<div class="grid gap-1">
							<p class="tl-eyebrow">Dein Plan</p>
							<h3>Noch kein eigener Plan</h3>
						</div>
						<button type="button" class="setup-x" aria-label="Karte „Plan einrichten“ ausblenden" onclick={hideSetup}><X aria-hidden="true" /></button>
					</div>
					<p class="flow">Fragen zu Zeit, Zielen und Geräten, danach schlägt die App Routinen und einen Wochenplan vor. Jede Frage ist freiwillig.</p>
					<Button href="/willkommen" size="lg" variant={live.s ? 'outline' : 'default'} class="{live.s ? '' : 'primary'} h-12">Plan einrichten</Button>
				</Card.Content>
			</Card.Root>
		{/if}

		<!-- Heute zuerst (Verschlanken V12 b, N16): Erledigt bzw. Heute-Karte direkt unter dem Gruß -->
		<!-- Nur mit Inhalt: Svelte lässt in einem leeren Zweig Anker und Leerraum stehen, `:empty` griffe dann nie -->
		<StudioHint show="card" {...studioArgs} onpick={openStart} />
		{#if pausedHero}
			<!-- Pause (L-S07): statt STARTEN; die Woche bleibt sichtbar, starten geht über „Andere Routine starten“ -->
			<section class="heute" data-today="paused">
				<Card.Root class="tpl pause-card gap-3 pb-(--card-pad)" data-state="paused">
					<Card.Content class="grid gap-2 px-(--card-pad)">
						<p class="tl-eyebrow why" data-reason={pauseWhy || undefined}>{#if pauseWhy}<ReasonIcon id={pauseWhy} />{reasonLabel(pauseWhy)}{:else}Pause{/if}</p>
						<h3>Pause bis {weekdayDay(pz.current.to)}</h3>
						<p class="flow">{reasonLine(pauseWhy)}Keine Erinnerungen, pausierte Termine zählen nicht zum Soll. Deine Serie bleibt.</p>
						<Button variant="outline" class="secondary h-11" onclick={stopPause}>Pause heute beenden</Button>
					</Card.Content>
				</Card.Root>
			</section>
		{/if}
		{#if earlySlot && !pausedHero}
			<!-- Termin-Modell (L-S02): heute schon an einem anderen Tag erledigt, ohne Zahl (die stehen in den Ringen) -->
			<section class="heute" data-today="early">
				<Card.Root class="tpl early-card gap-3 pb-(--card-pad)" data-state="early">
					<Card.Content class="grid gap-2 px-(--card-pad)">
						<p class="tl-eyebrow">Heute · {earlySlot.entry.time}</p>
						<h3><OkText text="Schon erledigt ({DAY_SHORT_MO[earlySlot.doneOn]})" ok /></h3>
						{#if earlySlot.routine}<p class="flow">{routineLabel(earlySlot.routine.name)}</p>{/if}
						{#if earlySlot.routine && !live.s}<Button variant="outline" class="secondary h-11" aria-label="Trotzdem starten: {routineLabel(earlySlot.routine.name)}" onclick={() => start(earlySlot.routine)}><Play class="size-5" />Trotzdem starten</Button>{/if}
					</Card.Content>
				</Card.Root>
			</section>
		{/if}
		{#if hasToday && !(pausedHero && !todayState.done.length)}
		<section class="heute" data-today={todayRoutine ? 'planned' : 'done'}>
			{#if todayState.done.length}
				<Card.Root class="today-done gap-0 py-0" data-state="done">
					<ul class="done-list">
						{#each todayState.done as slot (slot.done.id)}
							{@const e = slot.done}
							{#if slot.act}
								<!-- Sonstige Aktivität am selben Tag erledigt den Ausdauer-Termin (Entscheidung 18. 12. 2026) -->
								<li data-done={doneId(e)} data-act="">
									<a href={actHref(e)}>
										<KindIcon kind="ausdauer" size="sm" />
										<span class="dtx">
											<span class="tl-eyebrow"><OkText text="Erledigt" ok saved={doneFx.includes(doneId(e))} /></span>
											<b>{activityLabel(e.type)}</b>
											<small><span class="nw">{e.duration}&nbsp;min</span>{' · '}<span class="nw">sonstige Aktivität</span></small>
										</span>
										<ChevronRight class="chev" aria-hidden="true" />
									</a>
								</li>
							{:else}
							<li data-done={doneId(e)}>
								<a href={entryHref(e, 'start')}>
									<KindIcon kind={e.kind} size="sm" />
									<span class="dtx">
										<span class="tl-eyebrow"><OkText text="Erledigt" ok saved={doneFx.includes(doneId(e))} /></span>
										<b>{e.name}</b>
										<small>{#each [...doneParts(e), ...(e.shoulder != null ? [`Schulter ${e.shoulder}`] : [])] as part, i (i)}{#if i}{' · '}{/if}<span class="nw">{part}</span>{/each}</small>
									</span>
									<ChevronRight class="chev" aria-hidden="true" />
								</a>
							</li>
							{/if}
						{/each}
					</ul>
					{#if againRoutine && !live.s}
						<div class="again">
							<Button variant="outline" class="h-11 flex-1 text-(length:--fs-base)" aria-label="Nochmal starten: {routineLabel(againRoutine.name)}" onclick={() => start(againRoutine)}><Play />Nochmal starten</Button>
							<Button variant="outline" class="h-11" aria-label="Kürzer: {routineLabel(againRoutine.name)} gekürzt starten" onclick={() => (budgetFor = againRoutine)}><Timer class="size-5" aria-hidden="true" />Kürzer</Button>
						</div>
					{/if}
				</Card.Root>
			{/if}
			{#if todayRoutine && !pausedHero}
				{@const r = resolveTemplate(todayRoutine, phaseKey, catalog.exercises)}
				{@const photo = photos?.heroPhoto(todayRoutine.kind, sex, heroOpts)}
				<Card.Root class="tpl today-card planned tl-hero gap-3 pb-(--card-pad) has-photo" data-state="planned">
					<span class="hero-photo" aria-hidden="true">{#if photo && photos}<img use:photos.photoSrc={{ photo, srcs: photos.heroSrcs(todayRoutine.kind, heroOpts) }} width={photo.w} height={photo.h} alt="" decoding="async" />{/if}</span>
					<span class="hero-gloss" aria-hidden="true"><i></i></span>
					<Card.Content class="grid gap-3 px-(--card-pad)">
						<div class="tpl-head">
							<KindIcon kind={todayRoutine.kind} />
							<div class="grid gap-1">
								<StudioHint {...studioArgs} />
								<p class="tl-eyebrow">{late && !live.s ? late.eyebrow : `Heute · ${todayEntry.time}`}</p>
								<h3><Dots text={routineLabel(todayRoutine.name)} /></h3>
								<!-- Dauer aus den eigenen letzten Einheiten (23. 12. 2026); das Zeitbudget der Woche vergleicht mit derselben Zahl (25. 12. 2026) -->
								<span class="meta"><Clock class="size-3.5" />ca. {approxMin(todayDur.minutes)}&nbsp;min{#if todayShort}{' · '}diese Woche {todayShort}&nbsp;min{/if}{#if todayDurWhy}<InfoButton small title="ca. {approxMin(todayDur.minutes)}&nbsp;min" controls="dur-why" bind:open={durOpen} />{/if}</span>
								{#if todayDurWhy && durOpen}<div class="tl-bubble durwhy" id="dur-why" data-testid="dur-why"><b class="tl-bubble-title">Warum ca.&nbsp;{approxMin(todayDur.minutes)}&nbsp;min?</b>{todayDurWhy}</div>{/if}
							</div>
						</div>
						<p class="flow"><Dots text={flowText(r)} /></p>
						{#if late && !live.s}<p class="flow late" data-testid="late-note">{late.note}{' '}<button type="button" class="tl-textbtn" aria-haspopup="dialog" onclick={() => (dayOpen = ti)}>Anderer Tag</button></p>{/if}
						{#if live.s}
							<!-- Läuft eine Einheit, ist „fortsetzen“ oben die einzige Hauptaktion (M-11); läuft genau diese, kein Satz
							     (Dublette, L-T20), sonst der gemeinsame Satz der Sperre -->
							{#if !runningToday}<p class="livenote" role="note">{LIVE_BLOCKED}.</p>{/if}
						{:else}
							<div class="startrow">
								<Button size="lg" class="primary h-12 flex-1" aria-label="Starten: {routineLabel(todayRoutine.name)}" onpointerdown={(e) => pressWave(e.currentTarget, e)} onclick={() => start(todayRoutine, todayShort, learnedMinutes(todayDur))}><Play class="size-5" />Starten</Button>
								<Button variant="outline" class="short h-12" aria-label="Kürzer: {routineLabel(todayRoutine.name)} gekürzt starten" onclick={() => (budgetFor = todayRoutine)}><Timer class="size-5" aria-hidden="true" />Kürzer</Button>
							</div>
						{/if}
					</Card.Content>
				</Card.Root>
			{/if}
		</section>
		{/if}

		<!-- Ruhetag: die nächste geplante Routine; nichts zu tun, deshalb keine gefüllte Hauptaktion (Ebene 1, Regel 1) -->
		{#if hero}
			{@const r = resolveTemplate(hero.routine, phaseKey, catalog.exercises)}
			{@const ex = mainExercises(r)}
			<section class="heute" data-today={hero.catchUp ? 'catch' : 'next'}>
				<Card.Root class="tpl next-card tl-hero gap-3 pb-(--card-pad)" data-state="next">
					<Card.Content class="grid gap-3 px-(--card-pad)">
						<div class="tpl-head">
							<KindIcon kind={hero.routine.kind} />
							<div class="grid gap-1">
								<p class="tl-eyebrow">{hero.eyebrow}</p>
								<h3><Dots text={routineLabel(hero.routine.name)} /></h3>
								<span class="meta"><Clock class="size-3.5" />ca. {approxMin(durOf(hero.routine).minutes)}&nbsp;min</span>
							</div>
						</div>
						<p class="flow"><Dots text={flowText(r)} /></p>
						{#if ex.names.length}
							<ul class="exs" aria-label="Übungen">
								{#each ex.names as n, i (i)}<li>{n}</li>{/each}
								{#if ex.more}<li aria-label="und {ex.more} weitere">+{ex.more}</li>{/if}
							</ul>
						{/if}
						{#if !live.s}
							<div class="startrow">
								<Button variant="outline" class="secondary flex-1" aria-label="{hero.action}: {routineLabel(hero.routine.name)}" onclick={() => start(hero.routine)}><Play class="size-5" />{hero.action}</Button>
								<Button variant="outline" class="short h-11" aria-label="Kürzer: {routineLabel(hero.routine.name)} gekürzt starten" onclick={() => (budgetFor = hero.routine)}><Timer class="size-5" aria-hidden="true" />Kürzer</Button>
							</div>
						{/if}
						{#if hero.catchUp}
							<button type="button" class="tl-textbtn other-day" aria-haspopup="dialog" onclick={openMove}>Anderer Tag oder auslassen</button>
						{:else}
							<button type="button" class="tl-textbtn other-day" aria-haspopup="dialog" onclick={() => (dayOpen = ti)}>Anderer Tag</button>
						{/if}
					</Card.Content>
				</Card.Root>
			</section>
		{/if}

		<!-- Hinweisplatz (L-S27, M-07): genau ein Hinweis, weitere hinter „Noch n Hinweise“ -->
		{#if hints.first}
			<div class="hints" data-testid="start-hints" data-first={hints.first}>
				{@render hint(hints.first)}
				{#if hints.rest.length}
					<button type="button" class="tl-textbtn morehints" aria-expanded={moreHints} onclick={() => (moreHints = !moreHints)}>{moreHints ? 'Weniger Hinweise' : hints.moreText}</button>
					{#if moreHints}{#each hints.rest as k (k)}{@render hint(k)}{/each}{/if}
				{/if}
			</div>
		{/if}
		{#snippet hint(k)}
			{#if k === 'empty_session'}
				<a class="hintrow card" href={entryHref(emptyEntry)} data-hint="empty_session">
					<span class="ctx"><b>Einheit ohne Sätze vom {['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][serverDate(emptyEntry.started).getDay()]}</b><small>Sie zählt für keinen Termin.</small></span>
					<span class="cgo">Löschen</span><ChevronRight class="cchev" aria-hidden="true" />
				</a>
			{:else if k === 'missed'}
				<button type="button" class="hintrow card" data-testid="catch-up" data-hint="missed" aria-haspopup="dialog" onclick={openMove}>
					<span class="ctx"><b>{caught.miss.label} ausgefallen</b><small>„{routineLabel(caught.miss.name, { kind: false, day: caught.miss.label }) || (caught.miss.slot.kind === 'ausdauer' ? 'Ausdauer' : 'Kraft')}“ noch diese Woche? Vorschlag: {caught.options[caught.pick].when}</small></span>
					<span class="cgo">Verschieben</span><ChevronRight class="cchev" aria-hidden="true" />
				</button>
			{:else if k === 'media_missing'}
				<!-- T3; ohne Netz nur der Satz (M-06), der Knopf kommt mit dem Netz -->
				{#if net.online}
					<button type="button" class="hintrow card" data-hint="media_missing" disabled={mediaBusy} onclick={() => warmToday(true)}>
						<span class="ctx"><b>{mediaHint.title}</b><small>Ohne Empfang fehlen im Studio sonst die Bilder der Übungen.</small></span>
						<span class="cgo">{mediaBusy ? 'Lädt …' : 'Jetzt laden'}</span><ChevronRight class="cchev" aria-hidden="true" />
					</button>
				{:else}
					<div class="hintrow card" data-hint="media_missing"><span class="ctx"><b>{mediaHint.title}</b><small>Laden geht nur mit Netz.</small></span></div>
				{/if}
			{:else if k === 'away'}
				<a class="hintrow card" href="/plan?pause" data-hint="away" data-testid="away-hint">
					<span class="ctx"><b>Länger nicht da?</b><small>{away.length}× Kraft ausgefallen. Als Pause zählt das nicht gegen dein Soll.</small></span>
					<span class="cgo">Pausieren</span><ChevronRight class="cchev" aria-hidden="true" />
				</a>
			{:else if k === 'plan_week'}
				<a class="hintrow card" href="/plan/woche?w={planWeekDue.key}" data-hint="plan_week">
					<span class="ctx"><b>KW {planWeekDue.kw} planen</b><small>{planWeekDue.text}. Kurz prüfen, dann steht die Woche.</small></span>
					<span class="cgo">Planen</span><ChevronRight class="cchev" aria-hidden="true" />
				</a>
			{:else if k === 'start_plan'}
				<div class="hintrow card col" data-hint="start_plan">
					<span class="ctx"><b>Dein Startplan steht</b><small>{planCount ? `${planCount}. ` : ''}In 2 Minuten an dich anpassen.</small></span>
					<Button href="/willkommen" variant="outline" class="secondary h-11">Plan anpassen</Button>
				</div>
			{:else if k === 'new_device'}
				<DeviceSetupHint onclose={() => (newDevice = false)} />
			{:else if k === 'welcome_back'}
				{@const back = backLine({ key: week?.key, routine: todayRoutine ? shortName(todayRoutine.name) : '', calm: !show || startCalm({ entries, week, locked: feierLocked() }) })}
				<div class="hintrow card" data-hint="welcome_back"><span class="ctx"><b>{back.title}</b>{#if back.sub}<small>{back.sub}</small>{/if}</span></div>
			{:else if k === 'month_review'}
				<!-- kein Sheet, das sich selbst öffnet: der Hinweis führt in den Verlauf zu „Deine Zahlen“ (Wunsch 18. 12. 2026) -->
				<a class="hintrow card" href="/verlauf#deine-zahlen" data-hint="month_review" data-testid="month-review" onclick={openReview}>
					<MonthBars values={review.months.map((x) => x.n)} grow />
					<span class="ctx"><b>{einheiten(review.n)} im {review.name}</b>{#if reviewLine}<small>{reviewLine}</small>{/if}</span>
					<ChevronRight class="cchev" aria-hidden="true" />
				</a>
			{/if}
		{/snippet}

		<!-- Woche: Kalender und eine Satzzeile statt Kacheln; der Titel führt in den Verlauf, die Tage ins Tag-Sheet (L-S01) -->
		<Card.Root class="week gap-3 py-(--card-pad)" aria-labelledby="week-title" data-week={week?.key}>
			<Card.Header class="whead px-(--card-pad)">
				<!-- Titel führt in den Verlauf, die Tage öffnen das Tag-Sheet (L-S01): kein gestreckter Link mehr über die Karte -->
				<Card.Title><h2 id="week-title" class="tl-card-title"><a class="wlink" href="/verlauf">Diese Woche<ChevronRight class="wchev" aria-hidden="true" /><span class="sr-only">{' – Verlauf'}</span></a></h2></Card.Title>
			</Card.Header>
			<Card.Content class="grid gap-3 px-(--card-pad)">
				<WeekStrip {days} onpick={(i) => (dayOpen = i)} />
				<!-- Legende der Tageskreise (Prüfung C7) nur in der ersten Woche mit Einheiten; danach kennt man die Zeichen (S29).
				     Screenreader hören es ohnehin am Tag. -->
				{#if !usedBefore && days.some((d) => d.planned || d.kind)}
					<p class="dlegend" aria-hidden="true">
						{#if days.some((d) => d.planned === 'kraft')}<span class="lg" data-lg="kraft">Kraft geplant</span>{/if}
						{#if days.some((d) => d.planned === 'ausdauer')}<span class="lg" data-lg="ausdauer">Ausdauer geplant</span>{/if}
						<span class="lg" data-lg="done">erledigt</span>
					</p>
				{/if}
				{#if fresh}
					<!-- steht der Plan schon als Satz im Kopf, nicht noch einmal (Ebene 1, Regel 8) -->
					{#if pline && !sub && !restDay}<p class="wline" data-testid="week-line">{pline}</p>{/if}
				{:else if rings || wstatus.length}
					<!-- ganz pausierte Woche (Soll 0, Wochenplanung neu 20. 12. 2026): ohne Ringe, aber mit Serie und Pause -->
					<!-- Ringe (Variante C): außen Kraft, innen Ausdauer; daneben Werte und Stand mit Serie als Zeilen (18. 12. 2026) -->
					<div class="wrings">
						<!-- leerer grauer Ring erst, wenn er etwas zeigt: ein Wert dieser Woche; Serie und Pause stehen seit 18. 12. 2026
						     als Zeile daneben, nicht mehr in der Ringmitte (vorher S29), deshalb `show={false}` -->
						{#if rings?.kraft || rings?.ausdauer}<WeekRings {rings} show={false} />{/if}
						<div class="wlegend">
							{#if wline.length}<p class="wline" data-testid="week-line">{#each wline as part, i (i)}<span class="nw" data-part={part.startsWith('Ausdauer') ? 'zone2' : 'kraft'}><span class="num">{part}</span>{#if part.startsWith('Ausdauer') && week?.extra > 0}<InfoButton small kind="info" title="zügig zählt doppelt" controls="brisk-bubble" bind:open={briskOpen} />{/if}</span>{#if i < wline.length - 1}<span class="sr-only">{' · '}</span>{/if}{/each}</p>{/if}
							{#if briskOpen && week?.extra > 0}<div class="tl-bubble" id="brisk-bubble"><b class="tl-bubble-title">Was zählt doppelt?</b>Zügige Ausdauer-Minuten zählen doppelt zum Soll. Welche das waren, steht im Verlauf.</div>{/if}
							{#if wstatus.length}
								<ul class="wstat" data-testid="week-status">
									{#each wstatus as l (l.icon + l.text)}
										{@const Icon = STATUS_ICON[l.icon]}
										{@const m = /^(\d+)(.*)$/s.exec(l.text)}
										<li data-icon={l.icon}><span class="wsi"><Icon aria-hidden="true" /></span><span class="wst">{#if m}<span class="wsn">{m[1]}</span>{m[2]}{:else}{l.text}{/if}</span></li>
									{/each}
								</ul>
							{/if}
						</div>
					</div>
					{#if monthRowStart}
						<a class="mrow" href="/verlauf#deine-zahlen" data-testid="month-row-start">
							<MonthBars values={monthRowStart.bars} cur={monthRowStart.bars.length - 1} grow />
							<span class="ctx"><b>{einheiten(monthRowStart.n)} im {monthRowStart.name}</b>{#if monthRowStart.compare}<small>{monthRowStart.compare}</small>{/if}</span>
							<ChevronRight class="cchev" aria-hidden="true" />
						</a>
					{/if}
				{/if}

			</Card.Content>
		</Card.Root>

		</div><div class="tl-col">
		<!-- Schnellzugriff (Variante C): höchstens drei Zeilen, die man selbst wählt (Sheet „Schnellzugriff anpassen“).
		     Gruppenbeschriftung statt Abschnittstitel; gestrichelter Rand = die Gruppe ist anpassbar. Ohne Heute- und
		     Nächstes-Karte steht „Training starten“ immer darin (der Weg zum Training). -->
		<section class="qsec" aria-labelledby="quick-title">
			<h2 id="quick-title" class="tl-group-label qhead"><Zap aria-hidden="true" />Schnellzugriff</h2>
			{#if allRows.length}
			<div class="rowbox qgroup">
				{#each allRows as o (o.key)}
					{#if o.kind === 'measure' && qLocked(o)}
						{#if o.key === firstLocked}
							<!-- Gesperrt (F-E4, 7.8): kein Formular, aber der Weg zum Entsperren; keine Primärfläche -->
							<a class="qrow bodyrow lockedrow" href="/einstellungen/sicherheit" data-testid="body-locked">
								<Lock class="ico" aria-hidden="true" />
								<span class="txt">{o.label}<span class="mute">{' · '}auf diesem Gerät gesperrt</span></span>
								<span class="unlock">Entsperren</span>
								<ChevronRight class="chev" aria-hidden="true" />
							</a>
						{/if}
					{:else if o.key === 'kg'}
						{#if todayKg != null}
							<a class="qrow bodyrow" class:flash={weightFx} href="/koerper">
								<Scale class="ico" aria-hidden="true" />
								<span class="txt">Heute <b>{kgText(todayKg)}&nbsp;kg</b>{#if kgAvg != null}<span class="mute">{' · '}Ø 7 Tage {kgText(kgAvg)}&nbsp;kg</span>{/if}</span>
								<span class="okc-wrap" class:tl-draw={weightFx}><Check class="okc" aria-label="eingetragen" /></span>
								<ChevronRight class="chev" aria-hidden="true" />
							</a>
						{:else}
							<form class="qrow quick" data-unsaved={quickKg.trim() ? '' : undefined} onsubmit={(e) => { e.preventDefault(); quickSave(); }}>
								<span class="qtxt"><label class="qlabel" for="quick-kg">Gewicht</label><small>{lastText(kgSeries.at(-1) ? { date: kgSeries.at(-1).date, value: kgSeries.at(-1).value } : null, 'kg', today)}</small></span>
								<span class="kgfield"><input id="quick-kg" inputmode="decimal" bind:value={quickKg} placeholder={kgSeries.length ? kgText(kgSeries.at(-1).value) : ''} aria-label="Gewicht heute in kg" aria-invalid={quickErr ? 'true' : undefined} /><span class="unit" aria-hidden="true">kg</span></span>
								<button class="secondary">Eintragen</button>
							</form>
							{#if quickErr}<p class="mute qerr" role="alert"><OkText text={quickErr} ok={false} /></p>{/if}
						{/if}
					{:else if o.kind === 'measure'}
						{@const pt = pointOf(o)}
						{#if pt && pt.date === todayKey}
							<a class="qrow bodyrow" href="/koerper" data-quick={o.key}>
								<Scale class="ico" aria-hidden="true" />
								<span class="txt">{o.label} heute <b>{qText(pt.value)}{o.unit ? ` ${o.unit}` : ''}</b></span>
								<Check class="okc" aria-label="eingetragen" />
								<ChevronRight class="chev" aria-hidden="true" />
							</a>
						{:else}
							<form class="qrow quick" data-quick={o.key} data-unsaved={qv[o.key]?.trim() ? '' : undefined} onsubmit={(e) => { e.preventDefault(); saveQuick(o); }}>
								<span class="qtxt"><label class="qlabel" for="quick-{o.key}">{o.label}</label><small>{lastText(pt, o.unit, today)}</small></span>
								<span class="kgfield"><input id="quick-{o.key}" inputmode="decimal" value={qv[o.key] ?? ''} oninput={(e) => (qv = { ...qv, [o.key]: e.currentTarget.value })} placeholder={pt ? qText(pt.value) : ''} aria-label="{o.label} heute{o.unit ? ` in ${o.unit}` : ''}" aria-invalid={qerr[o.key] ? 'true' : undefined} />{#if o.unit}<span class="unit" aria-hidden="true">{o.unit}</span>{/if}</span>
								<button class="secondary">Eintragen</button>
							</form>
							{#if qerr[o.key]}<p class="mute qerr" role="alert"><OkText text={qerr[o.key]} ok={false} /></p>{/if}
						{/if}
					{:else if o.kind === 'routine'}
						{#if !catalog.templates.length}
							<Skeleton kind="list" rows={1} label="Routinen werden geladen …" testid="routines-skeleton" />
						{:else}
							<!-- L-S08: öffnet das Sheet „Einheit starten“ (Routinen und ohne Routine), Start bleibt der Tab -->
							<button type="button" class="qrow otherrow" aria-haspopup="dialog" onclick={openStart} data-testid="other-routine">
								<Play class="ico" aria-hidden="true" />
								<span class="txt"><b>{hasToday || nextUp ? 'Andere Routine starten' : 'Einheit starten'}</b><small>{shown.length} {shown.length === 1 ? 'Routine' : 'Routinen'} oder ohne Routine</small></span>
								<ChevronRight class="chev" aria-hidden="true" />
							</button>
						{/if}
					{:else}
						<a class="qrow otherrow" href="/koerper/aktivitaet?neu&von=start" data-testid="quick-activity">
							<Footprints class="ico" aria-hidden="true" />
							<span class="txt"><b>{o.label}</b><small>{o.hint}</small></span>
							<ChevronRight class="chev" aria-hidden="true" />
						</a>
					{/if}
				{/each}
			</div>
			{/if}
			<button type="button" class="tl-textbtn qedit" aria-haspopup="dialog" onclick={() => (quickOpen = true)}>Schnellzugriff anpassen</button>
		</section>

		<TipCard tip={startTip} class="start-tip" />

		{#if adopted}<p class="mute adopted" role="status"><OkText text="Standardplan übernommen – anpassbar im Tab „Plan“" ok /></p>{/if}

		<!-- „Zuletzt“ als eine Zeile mit Schulterwert und Link (V12 b, Einfach 3.1); ohne Einheit entfällt sie, ebenso, wenn
		     dieselbe Einheit schon auf der Karte „Erledigt“ steht (B6: die Karte nennt dieselben Teile samt Schulterwert) -->
		{#if statsLoading && !last}
			<div class="rowbox recent skel" aria-hidden="true" data-testid="recent-skeleton"><span class="tl-skeleton sk1"></span><span class="tl-skeleton sk2"></span></div>
		{:else if last}
			{#if !lastOnCard}
			<ul class="rowbox recent">
				<li class:tl-stagger={firstLoad} style:--stagger={firstLoad ? `${staggerDelay(0)}ms` : null}>
					<a href={entryHref(last, 'start')} aria-label="Zuletzt: {fmtDate(last.started)} · {last.kind === 'kraft' ? 'Kraft' : 'Ausdauer'} – Einheit öffnen">
						<History class="ico" aria-hidden="true" />
						<span class="txt">
							<b>Zuletzt: {fmtDate(last.started)} · {last.kind === 'kraft' ? 'Kraft' : 'Ausdauer'}</b>
							<span class="sh">{#each [...doneParts(last), ...(last.shoulder != null ? [`Schulter ${last.shoulder}`] : [])] as part, i (i)}{#if i}{' · '}{/if}<span class="nw">{part}</span>{/each}</span>
						</span>
						<ChevronRight class="chev" aria-hidden="true" />
					</a>
				</li>
			</ul>
			{/if}
			<a class="tl-textbtn all" href="/verlauf?tab=einheiten">Alle Einheiten</a>
		{/if}
		</div></div>
	{/if}
	<ConfirmSheet open={!!switchAsk} title={OTHER_DATA_ASK.title} text={OTHER_DATA_ASK.text} confirmLabel={OTHER_DATA_ASK.label} onconfirm={discardAndLogin} onclose={cancelSwitch} />
	{#if !user || loginGate.pending}<ForgotSheet open={forgotOpen} {email} {online} onclose={() => (forgotOpen = false)} ondone={afterReset} onsaved={resetSaved} />{/if}
</main>

<DaySheet von="start" open={dayOpen != null} onclose={() => (dayOpen = null)} day={dayOpen} {entries} {activities} {plan} list={shown} now={today} {since} paused={pdays} running={!!live.s} reminder={readNotify(user?.notify).reminder} onstart={(r) => { dayOpen = null; start(r); }} onsave={saveDayPlan} minutes={(r) => durOf(r).minutes} />
{#if StartSheet}<StartSheet open={startOpen} list={shown} {plan} minutes={(r) => durOf(r).minutes} onstart={(r) => start(r)} onfree={startFreeNow} onclose={() => (startOpen = false)} />{/if}
<UndoToast toast={moveToast.current} onundo={() => moveToast.undo()} />

<BottomSheet open={quickOpen} onclose={() => (quickOpen = false)} title="Schnellzugriff anpassen">
	<div class="qsheet">
		<p class="mute">Höchstens {QUICK_MAX === 3 ? 'drei' : QUICK_MAX}.</p>
		<div class="tl-acc qlist">
			{#each qOptions as o (o.key)}
				{@const on = quickSel.includes(o.key)}
				<SettingRow title={o.label} help={o.kind === 'measure' ? (qLocked(o) ? 'auf diesem Gerät gesperrt' : lastText(pointOf(o), o.unit, today, { long: true })) : o.hint} checked={on} disabled={!on && quickSel.length >= QUICK_MAX} onchange={(e) => setQuick(o.key, e.currentTarget.checked)} />
			{/each}
		</div>
		{#if quickSel.length >= QUICK_MAX}<p class="mute qfull" role="status">Drei gewählt – zum Tauschen erst eine ausschalten.</p>{/if}
		<p class="mute qfoot">Eigene Messwerte aus „Körper“ erscheinen hier auch.</p>
	</div>
</BottomSheet>

<BudgetSheet open={!!budgetFor} routine={budgetView} {catalog} {phaseKey} {entries} onstart={(min, learned) => start(budgetView, min, learned)} onclose={() => (budgetFor = null)} />

<style>
	.login-wrap { min-height: 70dvh; display: grid; align-content: center; gap: 8px; max-width: 420px; margin: 0 auto; }
	.login { display: grid; gap: 14px; margin-top: 12px; }
	.login input { width: 100%; }
	.login button { min-height: var(--btn-height); }
	.login .forgot { justify-self: center; min-height: 44px; }
	.login .passkey { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
	.login .passkey :global(svg) { width: 18px; height: 18px; }
	.invite-note { display: grid; justify-items: center; gap: 2px; text-align: center; }
	.invite-note p { margin: 0; font-size: var(--fs-md); }
	.legal { display: flex; justify-content: center; gap: 16px; }
	.legal a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: var(--muted-foreground); font-size: var(--fs-base); }
	.err { color: var(--destructive-ink); margin: 0; font-size: var(--fs-md); }
	label { display: grid; gap: 4px; font-size: var(--fs-base); }
	.brand { font-size: 56px; margin: 0; color: var(--heading); }
	/* Stockfoto über dem Formular (18. 12. 2026, Konzept fotos.md): Stimmung, kein Inhalt */
	.login-photo { display: block; width: 100%; height: auto; aspect-ratio: 780 / 420; object-fit: cover; border-radius: var(--card-hero-radius); background: var(--muted); }
	.sync { margin-top: 4px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
	.sync .mute:empty { display: none; }
	.sync.wait :global(svg) { width: 18px; height: 18px; color: var(--icon); flex: none; }
	/* eigener Klassenname: `.today` träfe in dieser Komponente auch den heutigen Kalendertag `li.today` */
	.heute { margin-top: 16px; display: grid; gap: 12px; }
	:global(.setup) { margin-top: 16px; }
	.setup-head { align-items: flex-start; }
	.setup-head > .grid { flex: 1; min-width: 0; }
	.setup-ico { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--radius-control); background: var(--icon-soft); color: var(--icon); }
	.setup-ico :global(svg) { width: 22px; height: 22px; }
	.setup-x { flex: none; width: 44px; height: 44px; min-height: 44px; margin: -8px -8px 0 0; padding: 0; display: grid; place-items: center; border-color: transparent; background: transparent; color: var(--muted-foreground); }
	.setup-x :global(svg) { width: 20px; height: 20px; }
	:global(.week) { margin-top: var(--section-gap); position: relative; }
	/* Die ganze Karte ist der Link zur Auswertung (gestreckter Link über den Titel, V12 b) */
	/* Trefferfläche des Links selbst ≥ 44 px, ohne die Kopfzeile zu vergrößern */
	.wlink { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; margin: -12px 0; color: inherit; text-decoration: none; }
	.durwhy { margin: 6px 0 0; }
	.hints { display: grid; gap: 8px; margin-top: 12px; }
	.hintrow { display: flex; align-items: center; gap: 8px; width: 100%; min-height: var(--row-min-sub); padding: 10px var(--card-pad); color: var(--foreground); font: inherit; text-align: left; text-decoration: none; cursor: pointer; }
	.hintrow.col { display: grid; cursor: default; }
	div.hintrow { cursor: default; }
	.hintrow[data-hint='month_review'] { gap: 12px; }
	.hintrow :global(.cchev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.morehints { justify-self: start; min-height: 44px; }
	.late .tl-textbtn { display: inline-flex; min-height: 44px; align-items: center; }
	:global(.whead > [data-slot='card-title']) { min-width: max-content; white-space: nowrap; }
	:global(.wchev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	/* Tage bis in den Kartenrand, damit jede Spalte auch bei 360 px ≥ 44 px breit ist (Knopf je Tag, L-S01) */
	:global([data-slot='card'].week ol.days) { margin: 0 calc(-1 * min(12px, var(--card-pad))); }
	.dlegend { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: -4px 0 0; font-size: var(--fs-xs); color: var(--muted-foreground); }
	.lg { display: inline-flex; align-items: center; gap: 5px; }
	.lg::before { content: ''; width: 10px; height: 10px; border-radius: 50%; border: 2px dashed var(--primary); box-sizing: border-box; }
	.lg[data-lg='ausdauer']::before { border-color: var(--info); }
	.lg[data-lg='done']::before { border-style: solid; border-color: var(--primary); background: var(--primary-soft); }
	.wline { margin: 0; font-size: var(--fs-base); line-height: 1.4; color: var(--foreground); }
	/* Ringe (Variante C): Werte auf zwei Zeilen in der Ringfarbe, darunter der Satz */
	.wrings { display: flex; align-items: center; gap: 12px; }
	.wlegend { flex: 1; min-width: 0; display: grid; gap: 3px; }
	.wrings .wline { display: grid; gap: 2px; font-size: var(--fs-md); font-weight: 600; line-height: 1.3; }
	.wrings .wline [data-part='kraft'] { color: var(--primary-ink); }
	.wrings .wline [data-part='zone2'] { display: flex; align-items: center; gap: 6px; color: var(--info-ink); }
	/* zwei Zeilen mit Icon (18. 12. 2026): Stand in --success-ink bzw. --primary-ink, Serie mit Flamme in --record-ink */
	.wstat { list-style: none; margin: 2px 0 0; padding: 0; display: grid; gap: 2px; font-size: var(--fs-sm); line-height: 1.35; color: var(--foreground); }
	.wstat li { display: flex; align-items: center; gap: 6px; min-width: 0; }
	.wsi { display: inline-grid; place-items: center; flex: none; border-radius: 50%; }
	.wsi :global(svg) { width: 16px; height: 16px; }
	.wstat [data-icon='done'] .wsi { color: var(--success-ink); }
	.wstat [data-icon='kraft'] .wsi { color: var(--primary-ink); }
	.wstat [data-icon='flame'] .wsi { color: var(--record-ink); }
	.wstat [data-icon='pause'] { color: var(--muted-foreground); }
	.wsn { font-variant-numeric: tabular-nums; }
	.mrow { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding-top: 10px; border-top: 1px solid var(--border); color: var(--foreground); text-decoration: none; }
	.mrow :global(.cchev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.ctx { flex: 1; display: grid; gap: 2px; min-width: 0; }
	.ctx b { font-size: var(--fs-base); }
	.ctx small { font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	.cgo { font-size: var(--fs-md); font-weight: 600; color: var(--primary-ink); }
	/* Hauptaktion fest unten im Sheet (Ebene 2), wie .pbar */
	.nw { white-space: nowrap; }
	.tpl-head { display: flex; align-items: center; gap: 12px; }
	.otherrow { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 8px var(--card-pad); color: var(--foreground); text-decoration: none; }
	.otherrow:active { background: var(--muted); }
	button.otherrow { width: 100%; border: 0; border-radius: 0; background: transparent; font: inherit; text-align: left; justify-content: flex-start; }
	.otherrow .txt { flex: 1; display: grid; gap: 1px; min-width: 0; line-height: 1.25; }
	.otherrow .txt b { font-size: var(--fs-lg); font-weight: 600; }
	.otherrow .txt small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.otherrow :global(.ico) { width: 20px; height: 20px; color: var(--primary-ink); flex: none; }
	.otherrow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.adopted { margin: 10px 2px 0; }
	.all { margin-top: 4px; }
	.done-list { list-style: none; margin: 0; padding: 0; }
	.done-list li + li { border-top: 1px solid var(--border); }
	.done-list a { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 10px var(--card-pad); color: var(--foreground); text-decoration: none; }
	.done-list a:active { background: var(--muted); }
	.dtx { flex: 1; display: grid; gap: 2px; min-width: 0; line-height: 1.25; }
	.dtx b { font-size: var(--fs-xl); font-weight: 600; overflow-wrap: anywhere; }
	.dtx small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.dtx .nw { white-space: nowrap; }
	.dtx .tl-eyebrow { color: var(--success-ink); }
	.why { display: inline-flex; align-items: center; gap: 6px; }
	.why :global(.tl-reason-icon) { width: 14px; height: 14px; }
	.done-list :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.again { display: flex; align-items: center; gap: 8px; padding: 0 10px 12px 14px; }
	:global(.start-tip) { margin-top: var(--section-gap); }
	:global(.tpl) h3 { margin: 0; font: var(--card-title-weight) 22px/1.05 var(--card-title-font); font-stretch: var(--card-title-stretch); text-transform: var(--card-title-case); color: var(--heading); overflow-wrap: break-word; }
	.meta { display: flex; align-items: center; gap: 4px; font-size: var(--fs-md); font-weight: 600; color: var(--muted-foreground); }
	.flow { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.startrow { display: flex; align-items: center; gap: 8px; }
	.exs { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
	.exs li { font-size: var(--fs-sm); line-height: 1.3; padding: 4px 8px; border-radius: var(--chip-radius); background: var(--muted); color: var(--foreground); }
	.livenote { margin: 0; font-size: var(--fs-base); color: var(--muted-foreground); }
	.livenote.forgotten { margin-top: 8px; }
	.livenote.fromline { margin-top: 8px; }
	.forgot-end { display: inline-flex; align-items: center; min-height: 44px; }
	/* Zeilen und Zeilengruppen (Gewicht, Weitere Routinen, Zuletzt) sind keine Karten (Ebene 1, Regel 3), sie sehen
	   nur so begrenzt aus wie die Akkordeon-Gruppen der Einstellungen */
	.rowbox { background: var(--card); border: var(--card-border-width) solid var(--border); border-radius: var(--card-radius); box-shadow: var(--card-shadow); }
	.recent { list-style: none; padding: 0; margin: var(--section-gap) 0 0; overflow: hidden; }
	.recent li a { display: flex; align-items: center; gap: 12px; padding: 8px var(--card-pad); font-size: var(--fs-base); color: var(--foreground); text-decoration: none; min-height: var(--row-min-sub); }
	.recent li a:active { background: var(--muted); }
	.recent .txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.recent .txt b { font-weight: 600; }
	.recent :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.recent :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.recent .sh { color: var(--muted-foreground); font-size: var(--fs-md); }
	.quick { display: flex; align-items: center; gap: 8px; min-height: var(--row-min-sub); padding: 8px 8px 8px var(--card-pad); }
	.qtxt { flex: 1; min-width: min-content; display: grid; gap: 2px; line-height: 1.25; }
	.qtxt small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.quick :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	/* Beschriftung nie schmaler als ihr längstes Wort (bei 360 px schob sich sonst das Feld darüber) */
	.qlabel { display: block; font-size: var(--fs-base); font-weight: 600; }
	.kgfield { position: relative; flex: 0 1 104px; min-width: 88px; }
	.kgfield input { width: 100%; padding-right: 32px; font-weight: 600; color: var(--foreground); }
	.kgfield input::placeholder { font-weight: 400; }
	.kgfield .unit { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: var(--fs-base); color: var(--muted-foreground); pointer-events: none; }
	.quick .secondary { flex: none; padding: 0 14px; }
	.qerr { margin: 0; padding: 0 var(--card-pad) 8px; }
	/* Schnellzugriff: Gruppenbeschriftung mit Blitz, gestrichelter Rand = anpassbar, Zeilen mit Trennlinie */
	.qsec { margin-top: var(--section-gap); }
	.qhead { display: flex; align-items: center; gap: 8px; margin-top: 0; }
	.qhead :global(svg) { width: 14px; height: 14px; }
	.qgroup { border-color: var(--border); /* durchgezogen: gestrichelt heißt sonst „hinzufügen“ (S30) */ box-shadow: none; background: transparent; overflow: hidden; }
	.qgroup > :global(* + .qrow) { border-top: 1px solid var(--border); }
	.qedit { margin-top: 2px; }
	.qsheet { display: grid; gap: 10px; }
	.qlist :global(.tl-setting) { padding-left: var(--card-pad); padding-right: var(--card-pad); }
	.qsheet p { margin: 0; font-size: var(--fs-base); }
	.qsheet .qfoot, .qsheet .qfull { font-size: var(--fs-md); }
	.bodyrow { display: flex; align-items: center; gap: 10px; min-height: var(--row-min); padding: 10px var(--card-pad); color: var(--foreground); text-decoration: none; font-size: var(--fs-base); }
	.bodyrow:active { background: var(--muted); }
	.bodyrow .txt { flex: 1; }
	.bodyrow :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.bodyrow :global(.okc) { width: 18px; height: 18px; color: var(--success-ink); flex: none; }
	.bodyrow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.lockedrow .unlock { flex: none; color: var(--info-ink); font-weight: 600; }

	/* D11 b: Glanz über das Band der Heute-Karte (nur als Teil von D3 b): gleiche Lage und Kante wie .tl-hero::before */
	.hero-gloss { position: absolute; inset: 0 0 auto 0; height: 0; padding-top: calc(var(--hero-band-h) + var(--hero-band-rise)); clip-path: var(--hero-band-clip); overflow: hidden; pointer-events: none; z-index: 1; }
	.hero-gloss i { position: absolute; inset: 0; transform: translateX(-100%); background: linear-gradient(100deg, transparent 20%, color-mix(in oklab, var(--primary-foreground) 70%, transparent) 50%, transparent 80%); }
	/* Stockfoto der Heute-Karte (18. 12. 2026, Konzept fotos.md). Studio (Umkehrfläche): Foto als Hintergrund, nach unten in
	   die Kartenfläche verlaufend, damit Text und Knöpfe auf ruhiger Fläche stehen. Puls und Klar (helle Karte): Foto als
	   Streifen oben, Text bleibt auf der Kartenfläche. */
	:global(.today-card.has-photo) { --hero-photo-h: 132px; }
	.hero-photo { display: block; position: relative; margin: calc(-1 * var(--card-pad) - var(--hero-band-h) - var(--hero-band-rise)) 0 0; height: var(--hero-photo-h); overflow: hidden; background: var(--muted); }
	.hero-photo img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 30%; }
	:global(:root:not([data-theme='puls'], [data-theme='klar']) .today-card.has-photo) { padding-top: calc(var(--card-pad) + var(--hero-photo-h)); }
	:global(:root:not([data-theme='puls'], [data-theme='klar'])) .hero-photo { position: absolute; inset: 0; margin: 0; height: auto; }
	:global(:root:not([data-theme='puls'], [data-theme='klar'])) .hero-photo::after {
		content: ''; position: absolute; inset: 0;
		background: linear-gradient(180deg, transparent 0%, color-mix(in oklab, var(--card) 30%, transparent) 22%, color-mix(in oklab, var(--card) 82%, transparent) 40%, color-mix(in oklab, var(--card) 94%, transparent) 55%, var(--card) 75%);
	}
	:global(.today-card.has-photo::before) { z-index: 1; }
	:global(.today-card.has-photo [data-slot='card-content']) { position: relative; z-index: 1; }
	/* D15 c: Wisch in --success-soft (600 ms), Endzustand = voll (keine Füllung über das Ende hinaus nötig) */
	.sync.upl { position: relative; isolation: isolate; width: fit-content; padding: 4px 10px; border-radius: var(--radius-control); font-size: var(--fs-md); font-weight: 600; color: var(--success-ink); gap: 6px; }
	.sync.upl::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: var(--success-soft); transform-origin: left center; animation: upl-wipe 600ms var(--ease-out) backwards; }
	.sync.upl :global(svg) { width: 18px; height: 18px; }
	@keyframes upl-wipe { from { transform: scaleX(0); } }
	/* F3 b: Gewichtszeile einmal 1 s --success-soft (nur Deckkraft); D8 b nur Häkchen ohne Ring */
	.bodyrow { position: relative; }
	.bodyrow.flash::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--success-soft); pointer-events: none; opacity: 0; animation: w-flash 1s var(--ease-out) backwards; }
	.bodyrow > * { position: relative; }
	@keyframes w-flash { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
	.okc-wrap { display: inline-grid; flex: none; }
	/* A4 c: Gerüst für „Zuletzt“ beim ersten Laden */
	.skel { display: grid; gap: 6px; margin-top: var(--section-gap); padding: 12px var(--card-pad); min-height: var(--row-min-sub); box-sizing: border-box; }
	.sk1 { height: 14px; width: 60%; }
	.sk2 { height: 12px; width: 40%; }
	@media (prefers-reduced-motion: reduce) {
		.sync.upl::before, .bodyrow.flash::before { animation: none; }
	}
</style>
