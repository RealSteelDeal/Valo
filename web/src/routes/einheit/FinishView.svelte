<script>
	import Dots from '$lib/Dots.svelte';
	import { serverDate } from '$lib/dates.js';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import * as hrm from '$lib/hr';
	import ShoulderField from '$lib/ShoulderField.svelte';
	import EffortField from '$lib/EffortField.svelte';
	import TakeCard from '$lib/TakeCard.svelte';
	import Heart from '@lucide/svelte/icons/heart';
	import Disclosure from '$lib/Disclosure.svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Plus from '@lucide/svelte/icons/plus';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Chip from '$lib/Chip.svelte';
	import { isBriskCardio } from '$lib/brisk';
	import { cutMin } from '$lib/format.js';
	import { radioGroup } from '$lib/radioGroup.js';
	import { net } from '$lib/net.svelte.js';
	import { WORD_NOT_DONE } from '$lib/words.js';
	import { rememberLastValues, routines } from '$lib/data';
	import { nextPlanned, nextLine, weekDays, countsFor } from '$lib/today';
	import { parsePbDate } from '$lib/legacy.js';
	import { enqueue, readOutbox, recentUploads, flush, newClientId, readUploaded, FULL_TEXT } from '$lib/outbox';
	import { planTrace } from '$lib/plantrace';
	import { isWork, countsToVolume } from '$lib/sets';
	import { live, persist, discardSession } from '$lib/live.svelte.js';
	import { pb } from '$lib/pb';
	import { trackingOf, formatSet } from '$lib/exercises';
	import { scheduleUploadCheck, pushSupport } from '$lib/push';
	import { activityFields, editFields, mainFields, moreFields, extraOpen, moreLabel, cardioDetails, detailLabel, ROWING_HINT, activityLabel } from '$lib/cardio';
	import { cardioParts, partsOf, findCardioRecords } from '$lib/cardioStats';
	import { cardioFeedback } from '$lib/cardioFeedback';
	import { LIMIT } from '$lib/edit';
	import { readProfile, profileValues } from '$lib/profile';
	import { writeSession } from '$lib/health';
	import { findRecords, prevBestDate } from '$lib/records';
	import { saveSummary } from '$lib/summary';
	import { liftGoals } from '$lib/liftGoals';
	import { goalsDoneBy } from '$lib/liftGoal';
	import { nextPhotoTurn, photoDevice } from '$lib/photoTurn';
	import { tipsState, shoulderRise } from '$lib/tips';
	import { asksShoulder } from '$lib/coach';
	import { loadRefOf, volumeFactor } from '$lib/loadRef.js';
	import { cachedStatsData, buildEntries, shoulderEntries, buildActivities, weekSummary, streakFor } from '$lib/stats';
	import { monthLine } from '$lib/monthStats';
	import { readActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { milestoneState, summaryCelebration, milestoneName } from '$lib/milestones';
	import { monthCelebration, planDaysOf } from '$lib/monthTask';
	import { readNotify } from '$lib/notify';
	import { weekMoment, feierLocked } from '$lib/achieve';
	import { progress as progressField, pausedOf, pausedDays, breakGoal } from '$lib/progressField';
	import { goalLog, goalOf } from '$lib/goal';
	import { celebrationAllowed, pressWave } from '$lib/motion';
	import { sessionEnergy } from '$lib/energy';
	import { useSession } from './context.js';
	import DevicePick from './DevicePick.svelte';
	import LastBox from './LastBox.svelte';

	// Abschluss der Einheit: Kennzahlen, Ausdauer-Teile, Notiz, feste Leiste mit „Speichern“ und das Ablegen
	// samt Zusammenfassung. Zustand und Abläufe der laufenden Einheit kommen aus der Seite (context.js).
	const e = useSession();
	const { catalog, exByKey, forgotAt, photoTurnNow, zones, CARDIO_LAST, addSection, applyHr, clockText, confirmSet, dropped, fmtKg, initParts, itemOf, nudgeQuiet, num, overOf, partAuto, partMinutes, pick, removeSection, resumeTraining, setsOf, shortName, skipped, suggestionFor, tapSet, warmId, warmOf } = e;
	const s = $derived(live.s);
	const plan = $derived(e.plan);
	const blocks = $derived(e.blocks);
	const items = $derived(e.items);
	const sections = $derived(e.sections);
	const elapsed = $derived(e.elapsed);
	const coachV = $derived(e.coachV);
	const hrSum = $derived(e.hrSum);
	const openParts = $derived(e.openParts);
	let moreOpen = $state({}); // „Weitere Werte“ je Teil, eigene Wahl auf/zu
	const showNone = $derived(e.showNone);
	const takeEdits = $derived(e.takeEdits);
	const freeBlocks = $derived(e.freeBlocks);
	const freeSaved = $derived(e.freeSaved);
	const summary = $derived(e.summary);

	// Ablegen gescheitert (Speicher voll, A5): Meldung an der Leiste
	// Im Abschluss: wo es nicht direkt geht (Safari ohne Home-Bildschirm), führt ein Textknopf zur Anleitung (L-Z08)
	const pushSetup = $derived(!!s?.ended && pushSupport() === 'install');
	/** Antwort auf „20 statt 15 min?“: gemessen ('' = Feld leer) oder geplant; ohne Antwort zählt die gemessene Zeit. */
	function answerOver(id, minutes) {
		s.fin.parts[id].minutes = minutes;
		if (!s.fin.overOk) s.fin.overOk = {};
		s.fin.overOk[id] = true;
		persist();
	}
	const presetOf = (blockId) => blocks.find((b) => b.id === blockId)?.cardio?.activity || '';
	// Abgehakt, ohne dass der Timer lief: die Minuten sind geplant, nicht gemessen – das sagt der Teaser (UX-Prüfung E4)
	const plannedOnly = (id) => { const it = itemOf(id); const p = s.fin.parts?.[id]; return !!it && !s.timers[it.id] && !!s.checks[it.id] && !(p && p.minutes !== '' && p.minutes != null); };
	// Erster Zone-2-Teil „Ausdauer-Minuten“, erstes Aufwärmen „Aufwärm-Minuten“, sonst nach dem Teil.
	const minLabel = (x) =>
		sections.find((y) => y.phase === 'ausdauer') === x ? 'Ausdauer-Minuten' : sections.find((y) => y.role === 'warm') === x ? 'Aufwärm-Minuten' : `Minuten ${x.label}`;
	// Ein aufgeklappter Teil bleibt stehen: sonst verschwindet das Feld unter dem Finger, sobald dort „0“ steht (auch am Anfang von „0,5“)
	const noneParts = $derived(s?.ended && s.fin.parts ? sections.filter((x) => s.fin.parts[x.id] && !openParts[x.id] && !skipped(x.block) && !(partMinutes(x.id) > 0) && !s.fin.parts[x.id].device).map((x) => x.id) : []);
	// „Wert entfernen“ gilt auch nach erneutem Beenden: -1 merkt, dass kein Vorschlag mehr kommt
	function effortChanged() {
		if (!(s.fin.rpe > 0)) s.fin.rpeSug = -1;
		persist();
	}
	const localInput = (t) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
	/** Ende ändern (L-G01): zwischen Beginn und jetzt; die Dauer wandert mit. */
	function setEnd(v) {
		const t = Date.parse(v);
		if (!Number.isFinite(t)) return;
		const to = Math.min(Date.now(), Math.max(Date.parse(s.startedAt), t));
		// Zeit von Hand pausiert (`off`) und nicht weitergelaufen: Was danach kam, zählte nie mit (EINHEIT-14)
		const cap = (x) => Math.min(x, s.clock.off || Infinity);
		s.clock.acc = Math.max(0, s.clock.acc + (cap(to) - cap(Date.parse(s.ended))) / 1000);
		s.ended = new Date(to).toISOString();
		persist();
	}
	const checkList = $derived(s ? items.filter((it) => it.type === 'sets').flatMap((it) => setsOf(it).map((x, i) => ({ it, i, x })).filter((y) => y.x.check)) : []);
	function summaryContext(entry, before) {
		const out = {};
		try {
			const prev = before.filter((e) => e.template && e.template === plan.tplId && serverDate(e.started) < serverDate(entry.session.started)).at(-1);
			if (prev && entry.session.kind === 'kraft') out.prevSets = prev.sets.filter(isWork).length;
			const nx = nextPlanned({ plan: readNotify().plan, list: routines(catalog.templates), now: serverDate(entry.session.started), paused: pausedDays(progressField.get()) });
			if (nx) out.next = nextLine(nx); // L-T83: „Mi 08:00 · Ausdauer“, Tag nur einmal
		} catch { /* nur Zusatz: ohne Daten keine Zeile */ }
		return out;
	}

	// Lage für den Trainersatz bei „Einheit fertig“ (voice.js, Regel 2): erste Einheit und Tage seit der letzten nur mit
	// bekanntem Serverstand (sonst wüsste die App nicht, ob es wirklich die erste ist), `all` = nichts weggelassen (Regel 8)
	function voiceFacts(before, known, sets) {
		const t0 = Date.parse(s.startedAt);
		const last = Math.max(0, ...before.map((e) => +serverDate(e.started)).filter((t) => t < t0));
		return {
			sid: s.sid || String(s.startedAt),
			first: known && !last,
			gapDays: known && last ? Math.floor((t0 - last) / 864e5) : 0,
			all: items.every((it) => !skipped(it.block) && !dropped(it)),
			k: new Set(sets.filter(isWork).map((x) => x.key)).size
		};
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
	const noteTeaser = $derived(s ? [...(freeBlocks && !freeSaved ? ['Als Routine speichern'] : []), `Notiz:\u00a0${s.fin.note?.trim() || 'keine'}`].join(' · ') : '');
	// Nie mit gesperrtem „Speichern“ hängen bleiben (A5): jeder Ausgang gibt den Knopf wieder frei.
	async function finish() {
		if (e.saving) return;
		try {
			await saveFinished();
		} catch {
			if (!summary) e.saveError ||= 'Nicht gespeichert – bitte noch einmal versuchen.';
		} finally {
			e.saving = false;
		}
	}

	async function saveFinished() {
		e.saving = true;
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
		let hrMissed = false;
		if (s.hr) {
			// Erst lesen, gestoppt wird nach dem Ablegen: Scheitert es (Speicher voll, A5), läuft die Aufzeichnung weiter,
			// auch nach „Zurück“ ins Training, und ein zweiter Versuch hat alle Werte.
			const list = await hrm.samplesWithin();
			hrMissed = !list;
			const sum = applyHr(list || []);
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
		// ohne Schulter-Einschränkung fragt der Abschluss nicht, also auch nichts Unsichtbares speichern
		const shoulderVal = asksShoulder(coachV) ? s.fin.shoulder : null;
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
				shoulder: shoulderVal == null ? 0 : Math.round(num(shoulderVal)),
				shoulder_none: shoulderVal == null,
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
		// bleibt die Einheit stehen und die Meldung steht an der Leiste, statt dass „Speichern“ grau hängt (A5).
		try {
			enqueue(entry);
		} catch (err) {
			e.saveError = err?.code === 'full' ? FULL_TEXT : 'Nicht gespeichert – bitte noch einmal versuchen.';
			return;
		}
		e.saveError = '';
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
			...(hrMissed ? { hrMissed } : {}),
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
				kcal: sessionEnergy({ kind: entry.session.kind, duration_min: entry.session.duration_min, prep_done: entry.session.prep_done, cardio }, profile),
				records: findRecords(sets, before.flatMap((e) => e.sets), tracking).map((r) => ({ ...r, name: exByKey[r.key]?.name || r.key, prevDate: prevBestDate(r, before), tracking: tracking(r.key) })),
				// Kraftziel: nur mit bekanntem Verlauf, sonst könnte es längst geschafft sein
				...(cache.at && Object.keys(liftGoals.get()).length ? { goals: goalsDoneBy(liftGoals.get(), buildEntries(cache, [...known, entry], catalog), catalog.exercises, s.startedAt) } : {}),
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
		e.summary = shown;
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
			const week = weekMoment({ before, after, goal: opts.goal, paused: opts.paused, now, at: serverDate(entry.session.started), activities });
			const calm = !celebrationAllowed({ shoulder: entry.session.shoulder, shoulderRise: !!shoulderRise(shoulderEntries(after, asksShoulder(coachV)).filter((e) => serverDate(e.started) <= now)), locked: feierLocked() });
			// Monatsaufgabe (EF-5): geschafft durch diese Einheit → einmal gefeiert wie ein Meilenstein
			const month = monthCelebration({ prog, before, after, now, ctx: { goal: opts.goal, activities, paused: (w) => opts.paused(w), tracking, planDays: planDaysOf(readNotify().plan) } });
			return { ...(res.fresh.length ? { milestones: res.fresh.map((m) => ({ id: m.id, name: milestoneName(m) })) } : {}), ...(month ? { monthTask: month } : {}), ...(week ? { week } : {}), weekCard: weekCardOf({ after, at: serverDate(entry.session.started), now, opts, counts: !!countsFor(after.find((e) => e.id === entry.client_id) || entry.session) }), calm };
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
</script>

<section class="card fin" aria-labelledby="fin-title">
	<h2 id="fin-title">Einheit abschließen</h2>
	<!-- Kennzahlenzeile (N19): Dauer · Sätze x/y · Ausdauer -->
	<p class="kpis"><Dots parts={finKpis} /></p>
	{#if plan.kind === 'kraft' && !loggedSets}<p class="nokraft" role="note">Kein Satz erfasst: Die Einheit zählt nicht als Kraft.</p>{/if}
	<!-- M-12: auffällige Sätze stehen sichtbar im Abschluss; erst „Stimmt“ macht sie zum Bestwert -->
	{#each checkList as c (`${c.it.id}:${c.i}`)}
		<div class="checkq" role="note"><p>{shortName(c.it.name)}, Satz {c.i + 1}: {c.x.check === 'nokg' ? 'ohne Gewicht · prüfen' : `${formatSet(c.x, c.it.tracking)} prüfen`}</p><button onclick={() => confirmSet(c.it, c.i)}>Stimmt</button><button onclick={() => tapSet(c.it, c.i)}>Ändern</button></div>
	{/each}
	{#if plan.budget}<p class="mute">Gekürzt auf ca. {cutMin(plan.budget.to, plan.budget.minutes)}&nbsp;min</p>{/if}
	<!-- L-G01: Ende einer vergessenen Einheit steht auf der letzten Eingabe und lässt sich ändern -->
	{#if forgotAt}<p class="endline"><span>Ende {clockText(Date.parse(s.ended))}</span><label class="tl-textbtn">Ändern<input class="endin" type="datetime-local" min={localInput(Date.parse(s.startedAt))} max={localInput(Date.now())} value={localInput(Date.parse(s.ended))} onchange={(e) => setEnd(e.currentTarget.value)} aria-label="Ändern: Ende der Einheit" /></label></p>{/if}
	{#if hrSum}
		<p class="hrsum" role="status"><Heart aria-hidden="true" /><Dots parts={[`Puls Ø\u00a0${hrSum.avg}`, `max\u00a0${hrSum.max}\u00a0/min`, ...(zones ? [`${hrSum.zones.z2}\u00a0min im Ausdauer-Puls, ${hrSum.zones.above}\u00a0min darüber`] : [])]} /></p>
	{/if}
	<!-- Abschluss 19. 12. 2026 (Variante B): Regler mit Vorschlag aus der Reserve der Sätze (F) -->
	<EffortField bind:value={s.fin.rpe} suggested={Math.max(0, s.fin.rpeSug || 0)} onchange={effortChanged} class="fin-ef" />
	{#if asksShoulder(coachV)}<ShoulderField bind:value={s.fin.shoulder} onchange={persist} class="fin-sh" />{/if}
	<!-- „Heute anders“ offen als Karte (Lukas 20. 12. 2026, Skizze A; vorher seit 19. 12. im Akkordeon „Notiz und mehr“):
	     getauschte Übungen sollen am Ende auffallen, „Nur heute so?“ sagt, dass Speichern die Routine nicht ändert -->
	{#if takeEdits.length}
		<TakeCard testid="heute-anders" title="Heute anders" edits={takeEdits} ontake={() => (e.takeOpen = true)} note="Nur heute so? Dann reicht Speichern." offline="Routinen ändern geht nur mit Netz. Später geht es im Verlauf: Einheit öffnen, dann „In die Routine übernehmen“." />
	{/if}
	<div class="tl-acc finacc">
		{#if s.fin.parts}
			{#if noneParts.length > 1 && !showNone}
				<!-- L-E20: mehrere nicht gemachte Teile als eine Zeile; „Doch eintragen“ zeigt sie einzeln -->
				<p class="nonepart" data-testid="ausdauer-nicht-gemacht"><span><b>Ausdauer</b><small>{WORD_NOT_DONE}</small></span><button class="tl-textbtn" onclick={() => (e.showNone = true)} aria-label="Eintragen: Ausdauer">Eintragen</button></p>
			{/if}
			{#each sections as x (x.id)}
				{@const id = x.id}
				{@const label = x.label}
				{#if s.fin.parts[id] && !skipped(x.block) && (showNone || noneParts.length < 2 || !noneParts.includes(id))}
					{@const p = s.fin.parts[id]}
					{@const oq = overOf(id)}
					<!-- wie auf der Timer-Karte (Lukas 31. 12. 2026): zwei Hauptwerte, der Rest hinter „Weitere Werte“; Eingetragenes öffnet sie -->
					{@const fields = editFields(p.device, p)}
					{@const open = extraOpen(p.device, p, moreOpen[id] ?? (fields.length > activityFields(p.device).length || undefined))}
					{@const moreText = moreLabel(p.device, p, open)}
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
							<DevicePick {label} preset={presetOf(x.block)} value={p.device} onpick={(key) => pick(id, key)} />
							{#if p.device === 'rudern'}<p class="hintline">{ROWING_HINT}</p>{/if}
							{#each [suggestionFor(p)].filter(Boolean) as fsug (fsug.text)}<LastBox {p} sug={fsug} {label} {id} />{/each}
							<div class="nums" id="fin-nums-{id}" onfocusin={() => { if (open) moreOpen[id] = true; }}>
								<label>Minuten <input inputmode="decimal" placeholder={String(partAuto(id))} bind:value={p.minutes} onchange={persist} aria-label={minLabel(x)} /></label>
								{#each open ? fields : mainFields(p.device) as f (f)}
									<label>{detailLabel(f, p.device)} <input inputmode="decimal" bind:value={p[f]} onchange={persist} aria-label="{detailLabel(f, p.device)} {label}" /></label>
								{/each}
							</div>
							{#if moreFields(p.device).length}<button class="tl-textbtn morevals" aria-expanded={open} aria-controls="fin-nums-{id}" aria-label="{moreText}, {label}" onclick={() => (moreOpen[id] = !open)}>{#if open}<ChevronUp aria-hidden="true" />{:else}<ChevronDown aria-hidden="true" />{/if}<span>{moreText}</span></button>{/if}
							{#if x.extra}<button class="rm" onclick={() => removeSection(id)} aria-label="Gerät entfernen: {label}">Gerät entfernen</button>{/if}
						</div>
					</Disclosure>
				{/if}
			{/each}
		{/if}
		<!-- „Notiz und mehr“ (19. 12. 2026): Notiz und „Als Routine speichern“ auf Ebene 2, der Teaser nennt sie -->
		<Disclosure class="notepart" variant="teaser" title={freeBlocks && !freeSaved ? 'Notiz und mehr' : 'Notiz'} icon={NotebookPen} teaser={noteTeaser} bind:open={e.noteOpen}>
		{#if freeBlocks && !freeSaved}
			<div class="takeline" data-testid="als-routine">
				<p>Diese Übungen öfter machen?</p>
				<button class="tl-textbtn" disabled={!net.online} aria-haspopup="dialog" onclick={() => (e.freeOpen = true)}>Als Routine speichern</button>
				{#if !net.online}<p class="tl-netonly mute"><CloudOff aria-hidden="true" />Routinen anlegen geht nur mit Netz.</p>{/if}
			</div>
		{/if}
			<label class="notelbl">Notiz zur Einheit <textarea rows="3" maxlength="1000" bind:value={s.fin.note} onchange={persist} placeholder="z.&nbsp;B. Brustpresse links leichtes Ziehen"></textarea></label>
		</Disclosure>
	</div>
	{#if s.fin.parts}<button class="tl-textbtn addpart" onclick={() => addSection()}><Plus aria-hidden="true" />{sections.some((x) => partMinutes(x.id) > 0 && !skipped(x.block)) ? 'Weiteres Gerät' : 'Ausdauer hinzufügen'}</button>{/if}
	{#if pushSetup}<p class="mute">Pausenende auch bei gesperrtem Handy melden? <a class="tl-textbtn" href="/einstellungen/mitteilungen">Mitteilungen einrichten</a></p>{/if}
</section>
<!-- Feste Leiste (N19). Felder darüber bleiben über scroll-padding sichtbar; in iOS liegt die Leiste bei offener
     Tastatur hinter ihr (fest am Layout-Viewport) und verdeckt kein Feld. -->
<ActionBar class="finbar">
	{#if e.saveError}<p class="saveerr" role="alert">{e.saveError}</p>{/if}
	<div class="finacts">
		<button class="secondary" disabled={e.saving} onclick={resumeTraining} aria-label="Zurück zur Einheit">Zurück</button>
		<button class="primary save" disabled={e.saving} onpointerdown={(e) => pressWave(e.currentTarget, e)} onclick={finish}>Speichern</button>
	</div>
</ActionBar>

<style>
	.hrsum { display: flex; gap: 4px; margin: 0; font-weight: 600; }
	.hintline { margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.endline { margin: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
	.endline > span { white-space: nowrap; }
	.endline label { position: relative; display: inline-flex; align-items: center; min-height: 44px; }
	.endin { position: absolute; inset: 0; opacity: 0; }
	.nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-top: 6px; }
	@media (min-width: 640px) { .nums { grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); } } /* sechs Werte in einer Reihe */
	.nums label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.nums input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	.rm { min-height: 44px; background: transparent; color: var(--destructive-ink); }
	.fin { margin-top: 16px; display: grid; gap: 16px; }
	.fin h2 { font: var(--page-title-weight, 700) var(--sheet-title-size)/1.15 var(--font-heading); margin: 0; }
	.kpis { margin: -8px 0 0; font-size: var(--fs-base); font-weight: 600; font-variant-numeric: tabular-nums; }
	.nokraft { margin: 0; color: var(--muted-foreground); font-size: var(--fs-md); }
	.checkq { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 12px; border: 1px solid var(--warning); border-radius: var(--radius-control); }
	.checkq p { margin: 0; flex: 1 1 100%; font-size: var(--fs-md); }
	.checkq button { min-height: 44px; }
	.fin label { display: grid; gap: 6px; font-size: var(--fs-base); }
	.fin p { margin: 0; }
	.finacc :global(.act-ico) { width: 22px; height: 22px; }
	.partbody { display: grid; gap: 10px; }
	.morevals { max-width: 100%; display: inline-flex; align-items: center; gap: 4px; justify-self: start; }
	.morevals span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.morevals :global(svg) { flex: none; width: 16px; height: 16px; }
	.parthr { padding: 0 0 10px; }
	.parthr label { display: flex; align-items: center; gap: 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.parthr input { width: 8em; min-height: var(--control-h); text-align: center; font-weight: 600; color: var(--foreground); }
	.overq { display: grid; gap: 8px; }
	.overq p { margin: 0; font-size: var(--fs-md); }
	.overopts { display: flex; flex-wrap: wrap; gap: 8px; }
	.addpart { justify-self: start; gap: 6px; }
	.nonepart > span { display: grid; min-width: 0; }
	.nonepart b { font-weight: 600; color: var(--foreground); }
	.nonepart small { font-size: var(--fs-sm); }
	.nonepart > button { flex: none; white-space: nowrap; }
	.nonepart { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: var(--row-min-sub); margin: 0; padding: 0 12px; font-size: var(--fs-lg); color: var(--muted-foreground); }
	.takeline { display: grid; gap: 2px; justify-items: start; margin: 8px 0; padding: 10px 12px; border-radius: var(--radius-control); background: var(--muted); }
	.takeline p { margin: 0; font-size: var(--fs-md); }
	.takeline .tl-netonly { display: flex; align-items: center; gap: 6px; color: var(--muted-foreground); }
	.takeline .tl-netonly :global(svg) { width: 16px; height: 16px; flex: none; }
	.finacts { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.8fr); gap: 8px; }
	.saveerr { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.hrsum :global(svg) { flex: none; width: 14px; height: 1lh; }
	.addpart :global(svg) { width: 18px; height: 18px; flex: none; }
	.fin { scroll-margin-top: 96px; }
	.save:not(:disabled):active { transform: scale(0.98); }
	@media (prefers-reduced-motion: reduce) {
		.save:not(:disabled):active { transform: none; }
	}
</style>
