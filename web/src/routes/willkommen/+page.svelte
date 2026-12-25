<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import { routineLabel } from '$lib/routineName.js';
	// Onboarding (Einfach E7, Konzept docs/konzepte/einfach-onboarding.md 4.3–4.6): freiwillige Fragen in kurzen
	// Bildschirmen, dann ein Planvorschlag (PlanPreview) mit „Plan übernehmen“; der Standardplan ist nur die Alternative,
	// „Später“ legt nichts an. Antworten speichern je Bildschirm lokal zuerst (Profil, Körperdaten, Trainingsprofil),
	// nur geänderte Werte (eine nur angezeigte Vorgabe bleibt „ohne Angabe“, G); Einwilligungen nur über die Route
	// (consent.js; seit Freunde F6 ist A auf „Deine Daten“ Pflicht, B auf „Gesundheitsangaben“ freiwillig). Neustart (?neustart) ab „Training“; mit eigener Kraft-Routine geht er in „Plan aktualisieren“,
	// ?neustart=neu immer in den Vorschlag („Ganz neuen Plan vorschlagen“).
	import Skeleton from '$lib/Skeleton.svelte';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { failReason, failedText, networkError } from '$lib/safeSend';
	import { cachedCatalog, loadCatalog, routines } from '$lib/data';
	import {
		coach, EXPERIENCE, WORK, MINUTES, GOALS, GOAL_WEIGHTS, FOCUS_GROUPS, MAX_FOCUS, CLEARANCE, MED_QUESTION, MED_EXAMPLES, LEGACY_SHOULDER, SIDES, RESTRICTION_KINDS,
		MAX_RESTRICTIONS, areaLabel, stressShort, defaultKraftDays, toCoachForm, adoptCoachForm, fromCoachForm, saveCoach, setRestrictions, restrictionsState,
		restoreRestrictions, restrictionsDecided, showLegacyCard, setEase, easeState, hasCoach, legacyAccount
	} from '$lib/coach';
	import { profileField, readProfile, validateProfile, saveProfile } from '$lib/profile';
	import { bodyLog, saveEntry, measureValue, MEASURE } from '$lib/body';
	import { goalWeights, currentWeight, weightReason } from '$lib/coachGoals';
	import { easeOf } from '$lib/ease';
	import { suggestPlan, frameOf } from '$lib/suggest';
	import { planCheck } from '$lib/plancheck';
	import { hiddenOf, tipsState } from '$lib/tips';
	import { readCardioLast } from '$lib/sections';
	import { readNotify, saveNotify, planEntry, WEEKDAYS } from '$lib/notify';
	import { goalLog } from '$lib/goal';
	import { ONBOARDING_FACTS, CONSENT_A_REQUIRED, REVOKE_A, REVOKE_B } from '$lib/privacy';
	import { changePlan } from '$lib/planActions';
	import { createRoutines, archiveRoutine } from '$lib/routine';
	import { chooseStandardPlan } from '$lib/onboard';
	import { refreshPush, scheduleUploadCheck, pushSupport, deviceEnabled } from '$lib/push';
	import { localEnabled } from '$lib/localNotify';
	import { cachedStatsData, knownEntries } from '$lib/stats';
	import { cachedPhaseLog, phaseAt, dayKey } from '$lib/phase';
	import { planForDay, routineFor, dayShort, WEEK_ORDER } from '$lib/schedule';
	import { hasOwnKraft, UPDATE_PATH } from '$lib/planentry';
	import { CONSENT_TEXTS, CURRENT_TEXT, loadConsent, readConsent, setConsent, hasA, hasB, consentStatus, bAllowed } from '$lib/consent';
	import { onboarding, withOnboarding, stepsFor, nextStep, stageProgress, stagesIn, resumeStep, profileEmpty, TITLES } from '$lib/onboarding';
	import { live, startSession } from '$lib/live.svelte.js';
	import { toaster } from '$lib/toast.svelte.js';
	import { leaveGuard } from '$lib/leaveGuard.svelte.js';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import { WORD_KEEP_EDITING } from '$lib/words.js';
	import PageHeader from '$lib/PageHeader.svelte';
	import { placePhoto } from '$lib/stockPhotos';
	import LockedNote from '$lib/LockedNote.svelte';
	import PlanPreview from '$lib/PlanPreview.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import CiteText from '$lib/CiteText.svelte';
	import Message from '$lib/Message.svelte';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Stepper from '$lib/Stepper.svelte';
	import RestrictionSheet from '$lib/RestrictionSheet.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import OkText from '$lib/OkText.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Check from '@lucide/svelte/icons/check';

	const toast = toaster();
	const welcomePhoto = placePhoto('willkommen');
	let ready = $state(false);
	let mode = $state('first'); // 'first' | 'restart'
	let step = $state('willkommen');
	let online = $state(true);
	let busy = $state(false);
	let msg = $state(''); // Fehler bzw. Hinweis an der Hauptaktion
	let catalog = $state(cachedCatalog());
	let coachV = $state(coach.get());
	// Trainingsprofil verschlüsselt und auf diesem Gerät gesperrt (F-E4, 7.8): ohne Einschränkungen gewählt käme ein
	// gemiedener Platz in den Plan, und Antworten ließen sich nicht speichern – erst entsperren.
	let coachLocked = $state(coach.locked());
	let profileV = $state(profileField.get());
	let bodyV = $state(bodyLog.get());
	let onbV = $state(onboarding.get());
	let tipsV = $state(tipsState.get());
	let consentA = $state(null); // true | false (ohne Angaben weiter) | null (offen)
	let consentB = $state(null);
	let legacyB = $state(true); // Bestandskonto: B nicht widerrufen (Schritt „Gesundheit“)
	let asked = $state({ a: false, b: false });
	let startEmpty = $state(true); // Körperprofil beim Öffnen leer (Neustart fragt dann „Über dich“)
	let tried = $state(false); // Prüffehler erst nach dem Versuch (Leitlinie „Einfach“)
	let whyOpen = $state({});
	let sheet = $state(null); // Einschränkung: { index } (-1 = neu)
	let picker = $state(false); // „Übung gibt es in deinem Studio nicht?“
	let counts = $state(true);
	let done = $state(null); // { kind: 'plan' | 'standard' }

	const legacy = legacyAccount();
	let form = $state(toCoachForm(coach.get()));
	let savedForm = JSON.stringify(toCoachForm(coach.get()));
	let pform = $state({ ...readProfile(profileField.get()), waist: '' });
	let savedP = JSON.stringify($state.snapshot(pform));
	// Verlassen mit getippten, noch nicht gespeicherten Antworten fragt nach (B0: leaveGuard über dirty); „Später“,
	// „Fertig“ und Weiterleitungen geben die Seite ausdrücklich frei
	let leaving = false;
	const unsaved = () => JSON.stringify($state.snapshot(form)) !== savedForm || JSON.stringify($state.snapshot(pform)) !== savedP;
	const guard = leaveGuard(() => !leaving && unsaved());

	const uid = () => pb.authStore.record?.id || '';
	const own = $derived(catalog.templates.filter((t) => t.user === uid() && !t.archived && t.format === 2));
	const list = $derived(routines(catalog.templates));
	const bodyOk = $derived(legacy || consentA === true);
	const steps = $derived(stepsFor({ mode, legacy, consentA, consentB, legacyB, profileEmpty: startEmpty, asked }));
	const prog = $derived(stageProgress(steps, step));
	let dir = $state(0); // Richtung des letzten Schrittwechsels: 1 vor, -1 zurück (Übergang K40)
	const restrictions = $derived(restrictionsDecided(coachV) ? coachV.restrictions : []);
	const kraftDefault = $derived(defaultKraftDays({ experience: form.experience }));
	const kraftView = $derived(form.kraft === '' ? String(kraftDefault) : String(form.kraft));
	// Vorgaben der Minuten und Ausdauertage aus derselben Rechnung wie der Vorschlag (frameOf mit `current`, live):
	// Minuten aus der Schätzung der bisherigen Kraft-Routine (leeres Konto: gk), Ausdauertage aus dem Ausdauer-Wochenziel
	const frameNow = $derived(
		frameOf({
			coach: fromCoachForm($state.snapshot(form), $state.snapshot(coachV)), exercises: catalog.exercises, current, phaseKey: phaseKey(),
			profile: bodyOk ? profileV : {}, body: bodyOk ? bodyV : []
		})
	);
	const minutesView = $derived(Number(form.minutes) || frameNow.minutes);
	const ausdauerDefault = $derived(frameNow.ausdauer);
	const ausdauerView = $derived(form.ausdauer === '' ? String(ausdauerDefault) : String(form.ausdauer));
	const chosenGoals = $derived(GOALS.filter((g) => form.goals[g.key] > 0));
	const GOAL_OPTIONS = GOAL_WEIGHTS.filter((w) => w.key > 0);
	const weightLine = $derived(
		bodyOk && form.goals.gewicht > 0
			? weightReason(goalWeights({ goals: [{ key: 'gewicht', weight: form.goals.gewicht }] }, { weight: currentWeight(profileV, bodyV), goalKg: measureValue('kg', pform.goal_kg) ?? profileV?.goal_kg }))?.text
			: ''
	);
	const ease = $derived(easeOf({ coach: coachV, profile: bodyOk ? profileV : {}, body: bodyOk ? bodyV : [] }));
	// BMI-Automatik sichtbar wie im Trainingsprofil (nie verstecken): „automatisch an (BMI ≥ 30)“ mit „Nicht nötig“
	const autoKeys = $derived(['floor', 'impact'].filter((k) => ease[k] === 'auto'));
	const pErr = $derived(tried ? aboutErrors(pform) : {});
	const hasPErr = $derived(Object.keys(pErr).length > 0);

	function aboutErrors(p) {
		const err = validateProfile(p);
		if (p.waist !== '' && measureValue('waist', p.waist) == null) err.waist = `${MEASURE.waist.min}–${MEASURE.waist.max}\u00a0cm`;
		return err;
	}

	// ---------- Vorschlag (Schritt „Dein Plan“): rein, aus den gespeicherten Antworten neu gerechnet ----------
	const phaseKey = () => phaseAt(cachedPhaseLog(), new Date());
	// Neues Konto: current = { plan: [], list: [gk] } – Vorbereitung als Standardablauf aus gk, eigene Ausdauer-Routine
	// (der Wochenplan verweist nie auf die globale Vorlage „mi“; Konzept 4.3)
	const current = $derived(own.length ? { plan: readNotify(pb.authStore.record?.notify).plan, list } : { plan: [], list: catalog.templates.filter((t) => !t.user && t.key === 'gk') });
	const result = $derived(
		step === 'plan' && catalog.exercises.length
			? suggestPlan({
					coach: $state.snapshot(coachV), profile: bodyOk ? $state.snapshot(profileV) : {}, body: bodyOk ? $state.snapshot(bodyV) : [],
					exercises: catalog.exercises, entries: own.length ? knownEntries(cachedStatsData(), catalog) : [],
					current, now: new Date(), phaseKey: phaseKey(), legacy, cardioLast: readCardioLast()
				})
			: null
	);
	const currentCheck = $derived(
		step === 'plan' && own.length
			? planCheck({ plan: current.plan, list, exercises: catalog.exercises, coach: coachV, profile: profileV, phaseKey: phaseKey(), hidden: hiddenOf(tipsV), now: new Date() })
			: null
	);

	// ---------- Ablauf ----------
	function persist(patch) {
		if (mode !== 'first') return;
		onboarding.set(withOnboarding(onboarding.get(), patch));
	}
	// Ergebnis (done/standard) nur beim ersten Start bzw. wenn das Konto schon einen Stand hat (z. B. „Später“);
	// ein Neustart eines Kontos ohne Stand (Bestandskonto) schreibt keinen. → ob geschrieben wurde
	function mark(patch) {
		if (mode !== 'first' && !onboarding.get().state) return false;
		onboarding.set(withOnboarding(onboarding.get(), patch));
		return true;
	}
	async function go(next) {
		if (!next) return;
		msg = '';
		tried = false;
		// Hinweis samt „Rückgängig“ gehört zum alten Schritt (G-W6): auf dem neuen würde er wie ein Rückgängig des Plans wirken
		toast.clear();
		dir = steps.indexOf(next) < steps.indexOf(step) ? -1 : 1;
		step = next;
		if (next !== 'fertig') persist({ state: 'started', step: next });
		await tick();
		window.scrollTo({ top: 0 });
		document.querySelector('h1')?.focus?.({ preventScroll: true });
	}
	const forward = () => go(nextStep(steps, step, 1));
	function back() {
		const prev = nextStep(steps, step, -1);
		if (prev && step !== 'fertig') return go(prev);
		leave();
	}
	function leave() {
		if (history.length > 1) history.back();
		else goto(mode === 'first' ? '/' : '/plan');
	}
	// „Später“: nichts anlegen; beim ersten Start merkt das Konto den Schritt, die Karte „Plan einrichten“ führt zurück
	// Den unveränderten Standard-Wochenplan (Einträge ohne Routine, ohne eigene Routinen) leert „Später“ ausdrücklich:
	// sonst zeigten Start und /plan geplante Tage, ein Soll und Erinnerungen zu einem Plan, den niemand gewählt hat (G).
	// Nur online; ein späterer Standardplan bzw. Vorschlag setzt die Woche wieder (standardWeek, changePlan).
	async function later() {
		leaving = true;
		if (mode !== 'first') return leave();
		onboarding.set(withOnboarding(onboarding.get(), { state: 'later', step }));
		const n = readNotify();
		if (navigator.onLine && !own.length && n.plan.length && n.plan.every((e) => !e.routine)) {
			try {
				await saveNotify({ ...n, plan: [] });
				refreshPush();
			} catch {
				// ohne Netz bleibt der Standard; die Karte „Plan einrichten“ steht trotzdem
			}
		}
		goto('/', { replaceState: true });
	}

	// Nur geänderte Antworten speichern: Formular gegen den gespeicherten Stand (Konzept 4.3)
	function saveAnswers() {
		// Kontostand seit dem Öffnen neuer (anderes Gerät): unberührte Antworten folgen ihm, sonst überschriebe sie das Speichern (SEITEN-07)
		const next = adoptCoachForm($state.snapshot(form), JSON.parse(savedForm), toCoachForm(coach.get()));
		if (next) { form = next.form; savedForm = next.saved; }
		if (JSON.stringify($state.snapshot(form)) === savedForm) return;
		saveCoach($state.snapshot(form));
		form = toCoachForm(coach.get());
		savedForm = JSON.stringify($state.snapshot(form));
	}
	const STEP_FIELDS = { training: ['experience', 'kraft', 'minutes', 'work', 'sit_hours'], ziele: ['goals', 'ausdauer', 'focus'], gesundheit: ['medical_clearance'] };
	// „Ohne Angaben weiter“ (bis 19. 12. 2026 „Überspringen“, Wortliste M-09): die Fragen dieses Bildschirms bleiben, wie sie gespeichert sind
	function skip() {
		const saved = JSON.parse(savedForm);
		for (const k of STEP_FIELDS[step] || []) form[k] = saved[k];
		if (step === 'ueber' || step === 'ziele') pform = { ...JSON.parse(savedP) };
		forward();
	}

	function saveAbout() {
		tried = true;
		if (hasPErr) {
			tick().then(() => document.querySelector('[aria-invalid="true"]')?.focus());
			return false;
		}
		const now = $state.snapshot(pform);
		const was = JSON.parse(savedP);
		if (JSON.stringify(now) !== savedP) {
			const { waist, ...p } = now;
			saveProfile({ ...readProfile(profileField.get()), ...p });
			// Gewicht und Taille als Eintrag für heute (saveProfile schreibt body_log nicht selbst), nur wenn hier geändert
			const values = {};
			if (p.weight_kg !== was.weight_kg && measureValue('kg', p.weight_kg) != null) values.kg = p.weight_kg;
			if (waist !== was.waist && waist !== '') values.waist = waist;
			if (Object.keys(values).length) saveEntry(new Date(), values);
			savedP = JSON.stringify(now);
		}
		return true;
	}

	async function primary() {
		msg = '';
		if (step === 'willkommen') return forward();
		if (step === 'daten') return agree('a');
		if (step === 'gesundheitsangaben') return agree('b');
		if (step === 'ueber') { if (saveAbout()) forward(); return; }
		if (step === 'ziele' && !saveAbout()) return;
		if (step === 'training' || step === 'ziele' || step === 'gesundheit') { saveAnswers(); return forward(); }
		if (step === 'plan') return applyPlan();
		if (step === 'fertig') return finish();
	}

	// ---------- Einwilligungen: nur über die Route (consent.js), nur online, nie nebenbei ----------
	async function agree(kind) {
		if (!navigator.onLine) { msg = kind === 'a' ? 'Einwilligen geht nur mit Netz.' : 'Einwilligen geht nur mit Netz. Du kannst ohne diese Angaben weitermachen.'; return; }
		busy = true;
		try {
			const st = await setConsent(kind, true, 'onboarding');
			if (kind === 'a') { consentA = hasA(st); asked = { ...asked, a: true }; }
			else { consentB = hasB(st); asked = { ...asked, b: true }; }
			forward();
		} catch {
			msg = 'Nicht gespeichert – bitte noch einmal versuchen.';
		} finally {
			busy = false;
		}
	}
	// A ist seit F6 Pflicht (kein „ohne Angaben weiter“); B bleibt freiwillig
	function declineB() {
		consentB = false;
		asked = { ...asked, b: true };
		forward();
	}

	// ---------- Antworten ----------
	const goalToggle = (key) => (form.goals[key] = form.goals[key] > 0 ? 0 : 2); // gewählt = „sehr wichtig“ (G)
	let focusMsg = $state('');
	function toggleFocus(key) {
		focusMsg = '';
		if (form.focus.includes(key)) form.focus = form.focus.filter((k) => k !== key);
		else if (form.focus.length >= MAX_FOCUS) focusMsg = `Höchstens ${MAX_FOCUS}`;
		else form.focus = [...form.focus, key];
	}
	const EASE_LABEL = { floor: 'Am Boden', impact: 'Stoßbelastung' };
	function toggleEase(k, on) {
		const prev = easeState(coach.get());
		setEase({ [k]: on });
		toast.show(`${EASE_LABEL[k]}: ${on ? 'fällt schwer' : 'kein Problem'}`, () => setEase(prev));
	}
	function easeNotNeeded(open) {
		const prev = easeState(coach.get());
		setEase(Object.fromEntries(open.map((k) => [k, false])));
		toast.show('Reihenfolge wieder wie immer', () => setEase(prev));
	}
	// Einschränkungen nur mit eigener Handlung, sofort mit Rückgängig (wie im Trainingsprofil)
	function changeRestrictions(next, text, opts) {
		const prev = restrictionsState(coach.get());
		setRestrictions(next, opts);
		toast.show(text, () => restoreRestrictions(prev));
	}
	const noRestrictions = () => changeRestrictions([], 'Keine Einschränkungen gespeichert', { open: false });
	const adoptLegacy = () => changeRestrictions([...$state.snapshot(restrictions), LEGACY_SHOULDER], 'Einschränkung übernommen', { open: false });
	const declineLegacy = () => changeRestrictions($state.snapshot(restrictions), 'Vorschlag nicht übernommen', { open: false });
	function saveRestriction(r) {
		const next = $state.snapshot(restrictions);
		next.push(r);
		sheet = null;
		changeRestrictions(next, 'Einschränkung gespeichert');
	}
	const removeRestriction = (i) => changeRestrictions($state.snapshot(restrictions).filter((_, j) => j !== i), `${areaLabel(restrictions[i].area)} gelöscht`);
	const sideText = (s) => (s === 'beide' ? 'beide Seiten' : s ? SIDES.find((x) => x.key === s).label.toLowerCase() : '');
	const restrictionTitle = (r) => [areaLabel(r.area), RESTRICTION_KINDS.find((k) => k.key === r.kind)?.label.toLowerCase(), sideText(r.side)].filter(Boolean).join(' · ');
	const tagList = (tags) => tags.map(stressShort).join(', ');

	// „Tage und Minuten ändern“ im Vorschlag schreibt sofort ins Trainingsprofil (Entscheidung 5)
	function frame(k, v) {
		form[k] = v;
		saveAnswers();
	}
	function pickedMissing(keys) {
		picker = false;
		form.missing = keys;
		saveAnswers();
	}

	// ---------- Plan übernehmen: Routinen und Wochenplan in einem Schritt, 5 s Rückgängig ----------
	const noNet = 'Anlegen geht nur mit Netz. Deine Antworten sind gespeichert.';
	async function applyPlan() {
		if (!result || busy) return;
		if (!navigator.onLine) { msg = noNet; return; }
		busy = true;
		const prevOnb = $state.snapshot(onbV);
		const prevCoach = $state.snapshot(coach.get());
		const withCoach = hasCoach(prevCoach); // wer alles übersprungen hat, bekommt dadurch kein Trainingsprofil
		const prevPlan = readNotify().plan;
		const prevGoal = goalLog.get();
		let made = [];
		try {
			made = await createRoutines(result.routines.map((r) => ({ name: r.name, kind: r.kind, blocks: r.blocks })), $state.snapshot(own));
			const fresh = await loadCatalog();
			const next = result.plan.map((e) => {
				const r = e.routineId ? list.find((x) => x.id === e.routineId) || { id: e.routineId, kind: e.kind } : made[e.routineIndex];
				return planEntry(e.day, e.time, r, e.kind === 'ausdauer' ? !counts : false);
			});
			const res = await changePlan(next, { prev: prevPlan, templates: fresh.templates, exercises: fresh.exercises });
			catalog = fresh;
			if (withCoach) coach.set({ ...prevCoach, plan_applied: dayKey(new Date()) });
			const wrote = mark({ state: 'done', step: 'fertig' });
			done = { kind: 'plan' };
			step = 'fertig';
			toast.show('Plan übernommen', async () => {
				// Erst Wochenplan und Soll zurück, dann archivieren (Korrektur A32): Reißt die Verbindung dazwischen ab,
				// zeigt der Plan nie auf archivierte Routinen. Der Katalog-Stand des Rückgängig kennt die Routinen dabei
				// schon als archiviert, sonst ordnete refreshGoal ihnen die wiederhergestellten Einträge zu.
				const ids = new Set(made.map((r) => r.id));
				const mark = (v) => { for (const t of fresh.templates) if (ids.has(t.id)) t.archived = v; };
				mark(true);
				try {
					await res.undo();
				} catch (e) {
					mark(false);
					toast.show(failedText('nicht zurückgenommen', e));
					return;
				}
				goalLog.set(prevGoal);
				if (withCoach) coach.set(prevCoach);
				if (wrote) onboarding.set(prevOnb?.state ? prevOnb : withOnboarding(prevOnb, { state: 'started', step: 'plan' }));
				const kept = (await Promise.allSettled(made.map((r) => archiveRoutine(r)))).some((x) => x.status === 'rejected');
				catalog = await loadCatalog();
				done = null;
				await go('plan'); // leert den Hinweis des alten Schritts, deshalb KEPT_TEXT erst danach
				if (kept) toast.show(KEPT_TEXT);
			});
		} catch (e) {
			// Teilfehler: schon Angelegtes archiviert createRoutines selbst; nach dem Anlegen gescheitert → zurücknehmen
			if (made.length) await Promise.all(made.map((r) => archiveRoutine(r).catch(() => {})));
			catalog = await loadCatalog();
			msg = networkError(e) ? noNet : `Nicht angelegt: ${failReason(e)}`;
		} finally {
			busy = false;
		}
	}

	// Rückgängig: Wochenplan zurück, Archivieren scheiterte danach (A32) – ehrlich sagen, was bleibt
	const KEPT_TEXT = 'Wochenplan zurückgenommen – die neuen Routinen bleiben. Löschen kannst du sie im Tab „Plan“.';

	// ---------- Standardplan: nur als ausdrückliche Wahl (Konzept 4.4), 5 s Rückgängig ----------
	async function standard() {
		if (busy) return;
		if (!navigator.onLine) { msg = noNet; return; }
		busy = true;
		msg = '';
		const prevOnb = $state.snapshot(onbV);
		const from = step;
		try {
			const r = await chooseStandardPlan();
			catalog = r.catalog;
			refreshPush();
			const wrote = mark({ state: 'standard', step: 'fertig' });
			done = { kind: 'standard' };
			step = 'fertig';
			toast.show('Standardplan übernommen', async () => {
				let kept;
				try {
					kept = (await r.undo())?.kept;
					if (wrote) onboarding.set(prevOnb?.state ? prevOnb : withOnboarding(prevOnb, { state: 'started', step: from }));
				} catch (e) {
					toast.show(failedText('nicht zurückgenommen', e));
					return;
				}
				refreshPush();
				catalog = await loadCatalog();
				done = null;
				await go(from);
				if (kept) toast.show(KEPT_TEXT);
			});
		} catch (e) {
			catalog = await loadCatalog();
			msg = networkError(e) ? noNet : `Nicht angelegt: ${failReason(e)}`;
		} finally {
			busy = false;
		}
	}

	// ---------- Fertig ----------
	const plan = $derived(step === 'fertig' ? readNotify(pb.authStore.record?.notify).plan : []);
	const weekDone = $derived(
		WEEK_ORDER.map((day) => {
			const e = plan.filter((x) => x.day === day).sort((a, b) => (a.time < b.time ? -1 : 1))[0];
			const r = e ? routineFor(e, list) : null;
			return { day, name: r?.name || '', time: e?.time || '' };
		})
	);
	// Wozu die Uhrzeiten im Plan da sind (UX-Prüfung G-W20): ein Satz mit Link, solange auf diesem Gerät keine Mitteilungen
	// an sind und es welche kann (im Browser ohne Installation führt der Link zur Anleitung in den Einstellungen)
	const remindLink = $derived.by(() => {
		if (step !== 'fertig' || !weekDone.some((w) => w.time)) return false;
		const support = pushSupport();
		if (support === 'none') return false;
		return !(support === 'native' ? localEnabled() : support === 'ok' && deviceEnabled());
	});
	// Erfolgsmoment konkret (K42): was der Plan pro Woche vorsieht, Bonus-Tage zählen wie im Soll nicht mit
	const planLine = $derived.by(() => {
		const line = (list) => {
			const n = (kind) => list.filter((e) => e.kind === kind).length;
			return [n('kraft') ? `${n('kraft')}× Kraft` : '', n('ausdauer') ? `${n('ausdauer')}× Ausdauer` : ''].filter(Boolean).join(' und ');
		};
		const soll = line(plan.filter((e) => !e.optional));
		const bonus = line(plan.filter((e) => e.optional));
		if (!soll) return bonus ? `${bonus} als Bonus pro Woche.` : '';
		return `${soll} pro Woche${bonus ? `, dazu ${bonus} als Bonus` : ''}.`;
	});
	const todayRoutine = $derived.by(() => {
		if (step !== 'fertig' || live.s) return null;
		const e = planForDay(plan, new Date());
		return e ? routineFor(e, list) : null;
	});
	const nextTraining = $derived.by(() => {
		const now = new Date();
		for (let i = 1; i <= 7; i++) {
			const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
			const e = planForDay(plan, d);
			const r = e && routineFor(e, list);
			if (r) return `${dayShort(d.getDay())} ${e.time} · ${routineLabel(r.name)}`;
		}
		return '';
	});
	function finish() {
		toast.clear();
		leaving = true;
		if (todayRoutine) {
			startSession(todayRoutine, $state.snapshot(catalog), phaseKey());
			scheduleUploadCheck(live.s.startedAt);
			goto('/einheit');
		} else goto('/', { replaceState: true });
	}

	const primaryLabel = $derived(
		{
			willkommen: 'Los geht’s', daten: 'Einwilligen', gesundheitsangaben: 'Einwilligen', plan: busy ? 'Legt an …' : mode === 'restart' ? 'Wochenplan ersetzen' : 'Plan übernehmen',
			fertig: todayRoutine ? 'Erste Einheit starten' : 'Zur Startseite'
		}[step] || 'Weiter'
	);

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/', { replaceState: true });
			return;
		}
		online = navigator.onLine;
		const q = new URLSearchParams(location.search);
		const restart = q.has('neustart');
		const newPlan = q.get('neustart') === 'neu';
		const offs = [
			coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; }),
			profileField.on((v) => (profileV = v)),
			bodyLog.on((v) => (bodyV = v)),
			onboarding.on((v) => (onbV = v)),
			tipsState.on((v) => (tipsV = v))
		];
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		startEmpty = profileEmpty(readProfile(profileField.get()));
		(async () => {
			if (online) {
				catalog = await loadCatalog();
				await onboarding.sync().catch(() => {});
				onbV = onboarding.get();
			}
			const ownNow = catalog.templates.some((t) => t.user === uid() && !t.archived && t.format === 2);
			mode = restart || ownNow ? 'restart' : 'first';
			// Neustart mit eigener Kraft-Routine: Abgleich mit den Trainings statt neuem Plan (Konzept 4.6, U5)
			if (mode === 'restart' && !newPlan && hasOwnKraft(routines(catalog.templates))) {
				goto(UPDATE_PATH, { replaceState: true });
				return;
			}
			let st = readConsent();
			if (online) st = await loadConsent().catch(() => st);
			if (!legacy) {
				consentA = consentStatus(st) === 'ok' ? true : null;
				consentB = hasB(st) ? true : null;
			} else legacyB = bAllowed(st, true); // B widerrufen: kein Schritt „Gesundheit“ (wie im Trainingsprofil)
			const list0 = stepsFor({ mode, legacy, consentA, consentB, legacyB, profileEmpty: startEmpty, asked });
			step = mode === 'first' ? resumeStep(list0, onboarding.get().step) : list0[0];
			if (mode === 'first' && !onboarding.get().state) persist({ state: 'started', step });
			ready = true;
		})();
		return () => {
			offs.forEach((f) => f());
			removeEventListener('online', on);
			removeEventListener('offline', off);
			toast.clear();
		};
	});
</script>

<svelte:head><title>Willkommen · Valo</title></svelte:head>

{#snippet info(key, title)}
	<InfoButton kind="why" {title} controls="why-{key}" bind:open={whyOpen[key]} />
{/snippet}
{#snippet why(text, key)}
	{#if whyOpen[key]}
		<div class="tl-bubble ob-bubble" id="why-{key}"><b>Wozu braucht die App das?</b> <CiteText {text} /></div>
	{/if}
{/snippet}

<main class="ob" data-step={ready ? step : undefined} data-dir={dir || undefined} data-onboarding={mode} aria-busy={!ready}>
	{#if ready && coachLocked}
		<PageHeader docTitle={false} title="Plan einrichten" back={() => goto('/', { replaceState: true })} />
		<LockedNote text="Fragen und Planvorschlag brauchen dein Trainingsprofil mit den Einschränkungen. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />
	{:else if ready}
		<!-- Stockfoto nur auf „Willkommen“ (18. 12. 2026, Konzept fotos.md): dort ist Platz, die Fragen danach brauchen ihn -->
		{#if step === 'willkommen' && welcomePhoto}<img class="ob-photo" src={welcomePhoto.src} width={welcomePhoto.w} height={welcomePhoto.h} alt="" decoding="async" />{/if}
		<PageHeader docTitle={false} title={TITLES[step]} back={step === 'willkommen' || step === 'fertig' ? undefined : back} bar={false} class="ob-head" />
		{#if prog}
			<!-- Eine Zählung (G-W7/K6): Etappen wie auf „Willkommen“, der Balken je Etappe ein Abschnitt -->
			<div class="ob-top">
				<span class="ob-count">Etappe {prog.at} von {prog.of}{#if prog.name !== TITLES[step]}{' · '}{prog.name}{/if}</span>
				<button type="button" class="tl-textbtn ob-later" onclick={later}>{mode === 'first' ? 'Später einrichten' : 'Abbrechen'}</button>
				<div class="ob-progress" role="progressbar" aria-label="Fortschritt" aria-valuemin="1" aria-valuemax={prog.of} aria-valuenow={prog.at} aria-valuetext="Etappe {prog.at} von {prog.of}: {prog.name}">
					{#each prog.stages as s (s.name)}<span style:flex-grow={s.of}><i style:transform="scaleX({s.n / s.of})"></i></span>{/each}
				</div>
			</div>
		{/if}

		{#if step === 'willkommen'}
			<section class="ob-body">
				<p class="ob-lead">Fragen zu Zeit, Zielen und Geräten, alle freiwillig. Danach schlägt die App Routinen und einen Wochenplan vor.</p>
				<ol class="ob-stages" aria-label="Etappen">
					{#each stagesIn(steps) as s, i (s)}<li><span class="ob-num" aria-hidden="true">{i + 1}</span>{s}</li>{/each}
				</ol>
				<p class="ob-note">Alles lässt sich später ändern. Lässt du alles offen, startest du mit 2× Kraft und 1× Ausdauer pro Woche.</p>
				<!-- Ohne Einwilligung A legt die App nichts an (F6, Server-Sperre): der Standardplan erst danach -->
				{#if legacy || consentA === true}<button type="button" class="tl-textbtn ob-alt" disabled={busy} onclick={standard}>Ohne Fragen: Standardplan nehmen</button>{/if}
				<button type="button" class="tl-textbtn ob-alt" onclick={later}>Später einrichten</button>
			</section>
		{:else if step === 'daten'}
			<section class="ob-body">
				<p class="ob-lead">{CONSENT_A_REQUIRED}</p>
				<ul class="ob-facts">
					{#each ONBOARDING_FACTS as f (f.label)}<li><b>{f.label}:</b>{' '}{f.text}</li>{/each}
				</ul>
				<div class="ob-consent" data-consent="a">
					<p class="ob-qhead"><b>Einwilligung</b>{@render info('daten', 'Deine Daten')}</p>
					{@render why('Trainings-, Körper- und Pulsdaten können Gesundheitsdaten sein; die App speichert sie nur mit deiner Einwilligung. Ohne sie speichert die App nichts am Server.', 'daten')}
					<p class="ob-text">{CONSENT_TEXTS[CURRENT_TEXT.a].text}</p>
					<p class="ob-small">{REVOKE_A}</p>
					<a class="ob-link" href="/datenschutz">Datenschutzerklärung lesen</a>
				</div>
			</section>
		{:else if step === 'ueber'}
			<section class="ob-body">
				<p class="ob-lead">Damit rechnet die App Kalorien, BMI und deinen Ausdauer-Puls. Gewicht und Größe können auch die Reihenfolge der Übungen im Vorschlag ändern, ab 65 schlägt der Plan Gleichgewicht vor.</p>
				<div class="ob-grid">
					<label class="ob-field">Geburtsjahr
						<input inputmode="numeric" autocomplete="bday-year" bind:value={pform.birth_year} placeholder="z.&nbsp;B. 1985" aria-invalid={pErr.birth_year ? 'true' : undefined} />
						{#if pErr.birth_year}<small class="ob-err">{pErr.birth_year}</small>{/if}
					</label>
					<div class="ob-field ob-full">
						<span id="ob-sex">Geschlecht</span>
						<Segment options={[{ key: 'm', label: 'Mann' }, { key: 'f', label: 'Frau' }, { key: '', label: 'Keine Angabe', neutral: true }]} value={pform.sex} labelledby="ob-sex" size="sm" onchange={(k) => (pform.sex = k)} />
					</div>
					<label class="ob-field">Gewicht
						<span class="ob-unit"><input inputmode="decimal" bind:value={pform.weight_kg} placeholder="z.&nbsp;B. 78,5" aria-invalid={pErr.weight_kg ? 'true' : undefined} /><span aria-hidden="true">kg</span></span>
						{#if pErr.weight_kg}<small class="ob-err">{pErr.weight_kg}</small>{/if}
					</label>
					<label class="ob-field">Größe
						<span class="ob-unit"><input inputmode="decimal" bind:value={pform.height_cm} placeholder="z.&nbsp;B. 178" aria-invalid={pErr.height_cm ? 'true' : undefined} /><span aria-hidden="true">cm</span></span>
						{#if pErr.height_cm}<small class="ob-err">{pErr.height_cm}</small>{/if}
					</label>
				</div>
				<Disclosure variant="info" summary="Mehr angeben: Taille, Ruhepuls">
					<div class="ob-grid">
						<label class="ob-field">Taille
							<span class="ob-unit"><input inputmode="decimal" bind:value={pform.waist} aria-invalid={pErr.waist ? 'true' : undefined} /><span aria-hidden="true">cm</span></span>
							{#if pErr.waist}<small class="ob-err">{pErr.waist}</small>{/if}
						</label>
						<label class="ob-field">Ruhepuls
							<span class="ob-unit"><input inputmode="numeric" bind:value={pform.hr_rest} aria-invalid={pErr.hr_rest ? 'true' : undefined} /><span aria-hidden="true">/min</span></span>
							{#if pErr.hr_rest}<small class="ob-err">{pErr.hr_rest}</small>{/if}
						</label>
					</div>
					<p class="ob-small">Taille: Mitte zwischen unterster Rippe und Beckenkamm (knapp über dem Bauchnabel), normal ausatmen, dann messen. Sie dient als Gegenprobe zum BMI.</p>
				</Disclosure>
			</section>
		{:else if step === 'training'}
			<section class="ob-body">
				<div class="ob-q">
					<p class="ob-qhead"><b id="ob-exp">Wie lange trainierst du schon Kraft?</b>{@render info('exp', 'Erfahrung')}</p>
					{@render why('Danach richtet sich die Vorgabe für die Zahl der Kraft-Einheiten [2]. Es ist nur eine Vorgabe, viele Pläne funktionieren [1].', 'exp')}
					<div class="ob-cards" role="radiogroup" use:radioGroup aria-labelledby="ob-exp">
						{#each EXPERIENCE as o (o.key)}
							<ChoiceCard title={o.label} checked={form.experience === o.key} onclick={() => (form.experience = form.experience === o.key ? '' : o.key)} />
						{/each}
					</div>
				</div>
				<div class="ob-q ob-row">
					<span class="ob-lbl">Kraft: Tage je Woche</span>
					<Stepper value={kraftView} min={1} max={6} label="Kraft: Tage je Woche" onchange={(v) => (form.kraft = v)} />
				</div>
				{#if Number(kraftView) === 1}<p class="ob-small" role="note">Leitlinien nennen mindestens 2× Kraft pro Woche.</p>{/if}
				<div class="ob-q">
					<span class="ob-lbl" id="ob-min">Minuten je Kraft-Einheit</span>
					<div class="ob-chips" role="radiogroup" use:radioGroup aria-labelledby="ob-min">
						{#each MINUTES as m (m)}
							<Chip checked={minutesView === m} onclick={() => (form.minutes = m)}>{m}</Chip>
						{/each}
					</div>
				</div>
				<Disclosure variant="info" summary="Arbeit überwiegend sitzend?">
					<Segment options={WORK} value={form.work} label="Arbeit" cols={2} size="sm" deselect onchange={(k) => (form.work = k)} />
					<p class="ob-small">Bei sitzender Arbeit achtet der Plan-Check auf Hüfte und Rumpf.</p>
				</Disclosure>
			</section>
		{:else if step === 'ziele'}
			<section class="ob-body">
				<div class="ob-q">
					<p class="ob-qhead"><b id="ob-goal">Was ist dir wichtig?</b>{@render info('goal', 'Ziele')}</p>
					{@render why('Im Planvorschlag verschieben Ziele nur Vorgaben. Gesundheit, Ausdauer und Gewicht ändern die Ausdauer-Minuten pro Woche [6][71]. Kraft ändert den Wdh-Bereich der ersten Hauptübung [72], Muskelaufbau Sätze und Pausen [9][77].', 'goal')}
					<div class="ob-chips ob-wrap" role="group" aria-labelledby="ob-goal">
						{#each GOALS as g (g.key)}
							<Chip check pressed={form.goals[g.key] > 0} onclick={() => goalToggle(g.key)}>{g.label}</Chip>
						{/each}
					</div>
				</div>
				{#if bodyOk && form.goals.gewicht > 0}
					<label class="ob-field">Zielgewicht
						<span class="ob-unit"><input inputmode="decimal" bind:value={pform.goal_kg} aria-invalid={pErr.goal_kg ? 'true' : undefined} /><span aria-hidden="true">kg</span></span>
						{#if pErr.goal_kg}<small class="ob-err">{pErr.goal_kg}</small>{/if}
						{#if weightLine}<small class="ob-small">{weightLine}</small>{/if}
					</label>
				{/if}
				<div class="ob-q ob-row">
					<span class="ob-lbl">Ausdauer: Tage je Woche</span>
					<Stepper value={ausdauerView} min={0} max={6} label="Ausdauer: Tage je Woche" onchange={(v) => (form.ausdauer = v)} />
				</div>
				{#if chosenGoals.length}
					<Disclosure variant="info" summary="Gewichten">
						{#each chosenGoals as g (g.key)}
							<div class="ob-goalrow">
								<span id="og-{g.key}">{g.label}</span>
								<Segment size="sm" options={GOAL_OPTIONS} value={form.goals[g.key]} labelledby="og-{g.key}" optionLabel={(w) => `${w.label}: ${g.label}`} onchange={(k) => (form.goals[g.key] = k)} />
							</div>
						{/each}
					</Disclosure>
				{/if}
				<Disclosure variant="info" summary="Etwas besonders trainieren?">
					<p class="ob-small">Höchstens {MAX_FOCUS}. Etwa 10 Sätze pro Woche je Muskelgruppe.</p>
					<div class="ob-chips ob-wrap">
						{#each FOCUS_GROUPS as g (g.key)}
							<Chip check pressed={form.focus.includes(g.key)} onclick={() => toggleFocus(g.key)}>{g.label}</Chip>
						{/each}
					</div>
					{#if focusMsg}<p class="ob-small" role="status">{focusMsg}</p>{/if}
				</Disclosure>
				{#if bodyOk}
					<Disclosure variant="info" summary="Was fällt dir schwer?">
						<SettingRow title="Am Boden" help="Hinlegen, Aufstehen, Stütz auf den Händen" checked={!!ease.floor} onchange={(e) => toggleEase('floor', e.currentTarget.checked)} />
						<SettingRow title="Stoßbelastung" help={ease.impact === 'restriction' ? 'an wegen deiner Einschränkung' : 'Laufen, Sprünge'} checked={!!ease.impact} disabled={ease.impact === 'restriction'} onchange={(e) => toggleEase('impact', e.currentTarget.checked)} />
						{#if autoKeys.length && ease.open.length}
							<div class="ob-auto" data-ease-auto>
								<p class="ob-small">{autoKeys.map((k) => EASE_LABEL[k]).join(' und ')}: automatisch an (BMI&nbsp;≥&nbsp;30)</p>
								<button type="button" class="tl-textbtn tl-textbtn--info" onclick={() => easeNotNeeded(ease.open)}>Nicht nötig</button>
							</div>
						{/if}
						<p class="ob-small">Ändert nur die Reihenfolge im Vorschlag, nichts fällt weg.</p>
					</Disclosure>
				{/if}
			</section>
		{:else if step === 'gesundheitsangaben'}
			<section class="ob-body">
				<p class="ob-lead">Einschränkungen und eine ärztliche Klärung sind Gesundheitsangaben. Die App fragt nur mit deiner Einwilligung danach.</p>
				<div class="ob-consent" data-consent="b">
					<p class="ob-qhead"><b>Einwilligung</b>{@render info('gb', 'Gesundheitsangaben')}</p>
					{@render why('Was du meiden willst, fällt aus dem Vorschlag; was zu klären ist, steht als Hinweis da. Ohne diese Angaben entsteht der Plan ohne Einschränkungen.', 'gb')}
					<p class="ob-text">{CONSENT_TEXTS.b1.text}</p>
					<p class="ob-small">Geht nie in Mitteilungen, CSV oder Apple Health. {REVOKE_B}</p>
				</div>
			</section>
		{:else if step === 'gesundheit'}
			<section class="ob-body">
				<div class="ob-q" role="group" aria-labelledby="ob-med">
					<p class="ob-qhead"><b id="ob-med">{MED_QUESTION}</b>{@render info('med', 'Gesundheit')}</p>
					<p class="ob-small" data-med-examples>{MED_EXAMPLES}</p>
					{@render why('Diese Punkte sind die Grundlage des ACSM-Screenings [4]; ausführlicher ist der PAR-Q+ [5].', 'med')}
					<Segment options={CLEARANCE} value={form.medical_clearance} label="Ärztlich zu klären" size="sm" deselect onchange={(k) => (form.medical_clearance = k)} />
					{#if form.medical_clearance === 'ja'}<Message kind="info" text="Bitte vor anstrengenden Einheiten ärztlich klären. Der Plan bleibt ein Vorschlag." />{/if}
				</div>
				<div class="ob-q" role="group" aria-labelledby="ob-res">
					<p class="ob-qhead"><b id="ob-res">Einschränkungen</b>{@render info('res', 'Einschränkungen')}</p>
					{@render why('Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin.', 'res')}
					<p class="ob-small">Einschränkungen speichert die App gleich, auch wenn du danach ohne Angaben weitergehst.</p>
					{#if showLegacyCard(coachV)}
						<div class="ob-rest">
							<b>Vorschlag: Schulter · operiert</b>
							<p class="ob-small">Meiden: {tagList(LEGACY_SHOULDER.avoid)} · Nur Hinweis: {tagList(LEGACY_SHOULDER.ask)}</p>
							<div class="ob-racts">
								<button type="button" class="secondary" onclick={adoptLegacy}>Übernehmen</button>
								<button type="button" class="secondary" onclick={declineLegacy}>Nicht übernehmen</button>
							</div>
						</div>
					{/if}
					{#each restrictions as r, i (i)}
						<div class="ob-rest">
							<b>{restrictionTitle(r)}</b>
							{#if r.avoid.length}<p class="ob-small">Meiden: {tagList(r.avoid)}</p>{/if}
							<button type="button" class="tl-textbtn ob-del" onclick={() => removeRestriction(i)}><Trash aria-hidden="true" />Löschen</button>
						</div>
					{/each}
					{#if restrictionsDecided(coachV) && !restrictions.length && !showLegacyCard(coachV)}<p class="ob-small"><OkText text="Keine Einschränkungen" ok /></p>{/if}
					<div class="ob-racts">
						{#if !restrictionsDecided(coachV) && !showLegacyCard(coachV)}<button type="button" class="secondary" onclick={noRestrictions}>Keine</button>{/if}
						{#if restrictions.length < MAX_RESTRICTIONS}<button type="button" class="secondary" onclick={() => (sheet = { index: -1 })}><Plus aria-hidden="true" />Hinzufügen</button>{/if}
					</div>
				</div>
			</section>
		{:else if step === 'plan'}
			<section class="ob-body">
				{#if result}
					<PlanPreview {result} exercises={catalog.exercises} {list} {currentCheck} bind:counts onease={bodyOk ? easeNotNeeded : null} />
					<Disclosure variant="info" summary="Tage und Minuten ändern">
						<p class="ob-small">Ändert dein Trainingsprofil sofort; der Vorschlag rechnet neu.</p>
						<div class="ob-row"><span class="ob-lbl">Kraft: Tage je Woche</span><Stepper value={kraftView} min={1} max={6} label="Kraft: Tage je Woche" onchange={(v) => frame('kraft', v)} /></div>
						<div class="ob-row"><span class="ob-lbl">Ausdauer: Tage je Woche</span><Stepper value={String(result.frame.ausdauer)} min={0} max={6} label="Ausdauer: Tage je Woche" onchange={(v) => frame('ausdauer', v)} /></div>
						<span class="ob-lbl" id="ob-fmin">Minuten je Kraft-Einheit</span>
						<div class="ob-chips" role="radiogroup" use:radioGroup aria-labelledby="ob-fmin">
							{#each MINUTES as m (m)}<Chip checked={result.frame.minutes === m} onclick={() => frame('minutes', m)}>{m}</Chip>{/each}
						</div>
						{#if result.frame.kraft === 2}
							<span class="ob-lbl" id="ob-split">Aufteilung</span>
							<Segment options={[{ key: 'ganzkoerper', label: 'Ganzkörper' }, { key: 'ober_unter', label: 'Ober-/Unterkörper' }]} value={result.frame.split} labelledby="ob-split" size="sm" onchange={(k) => frame('split', k)} />
						{/if}
						<button type="button" class="tl-textbtn" onclick={() => (picker = true)}>Übung gibt es in deinem Studio nicht?</button>
					</Disclosure>
				{:else}
					<Skeleton kind="card" rows={3} label="Übungen werden geladen …" testid="plan-skeleton" />
				{/if}
			</section>
		{:else if step === 'fertig'}
			<section class="ob-body">
				<p class="ob-lead"><OkText ok saved text={[`${done?.kind === 'standard' ? 'Standardplan angelegt' : 'Routinen und Wochenplan angelegt'}${planLine ? ':' : '.'}`, planLine, todayRoutine ? `Heute ist ${routineLabel(todayRoutine.name)} dran.` : ''].filter(Boolean).join(' ')} /></p>
				{#if done?.kind === 'standard'}<p class="ob-small">Alles lässt sich im Tab „Plan“ ändern.</p>{/if}
				<ul class="ob-week" data-week-done>
					{#each weekDone.filter((w) => w.name) as w (w.day)}
						<li data-day={w.day}><b>{dayShort(w.day)}</b><span>{w.name}</span>{#if w.time}<small>{w.time}</small>{/if}</li>
					{/each}
					{#if weekDone.some((w) => !w.name)}
						{@const rest = weekDone.filter((w) => !w.name).map((w) => w.day)}
						<!-- Ruhetage in einer Zeile wie im Wochenplan (N25, Korrektur B14) -->
						<li class="rest restline" data-rest={rest.join(',')}><span aria-hidden="true">Ruhetage: {rest.map(dayShort).join(' · ')}</span><span class="sr-only">Ruhetage: {rest.map((d) => WEEKDAYS[d]).join(', ')}</span></li>
					{/if}
				</ul>
				{#if !todayRoutine && nextTraining}<p class="ob-small">Nächste Einheit: {nextTraining}</p>{/if}
				{#if remindLink}
					<p class="ob-small">Zu diesen Uhrzeiten kann dich die App erinnern.</p>
					<a class="tl-textbtn" href="/einstellungen#mitteilungen">Mitteilungen einschalten</a>
				{/if}
			</section>
		{/if}

		<!-- Hauptaktion fest unten (Leitlinie „Einfach“ Ebene 1): genau eine gefüllt, daneben Rahmen- bzw. Textknöpfe -->
		<div class="ob-bar">
			<div class="ob-bin">
				{#if msg}<p class="ob-msg" role="alert">{#if !online}<CloudOff aria-hidden="true" />{/if}{msg}</p>
				{:else if step === 'plan' && !online}<p class="ob-msg ob-off" role="status"><CloudOff aria-hidden="true" />Anlegen geht nur mit Netz. Deine Antworten sind gespeichert.</p>{/if}
				{#if step === 'plan' && mode === 'restart' && !msg}<p class="ob-small ob-replace" data-testid="replace-note">Ersetzt deinen Wochenplan. Deine Routinen bleiben im Tab Plan.</p>{/if}
				{#if step === 'daten' && !online}<p class="ob-msg ob-off" role="status"><CloudOff aria-hidden="true" />Einwilligen geht nur mit Netz.</p>{/if}
				{#if step === 'gesundheitsangaben' && !online}<p class="ob-msg ob-off" role="status"><CloudOff aria-hidden="true" />Einwilligen geht nur mit Netz. Die Gesundheitsfragen kannst du später im Trainingsprofil beantworten.</p>{/if}
				<button type="button" class="primary" disabled={busy || ((step === 'daten' || step === 'gesundheitsangaben') && !online)} aria-busy={busy} onclick={primary}>{#if step === 'fertig' && !todayRoutine}<Check aria-hidden="true" />{/if}{primaryLabel}</button>
				{#if step === 'gesundheitsangaben'}
					<button type="button" class="secondary" onclick={declineB}>Ohne Gesundheitsangaben weiter</button>
				{:else if step === 'plan' && !own.length}
					<button type="button" class="secondary" disabled={busy} onclick={standard}>Lieber den Standardplan</button>
				{:else if step === 'ueber' || step === 'training' || step === 'ziele' || step === 'gesundheit'}
					<button type="button" class="secondary" onclick={skip}>Ohne Angaben weiter</button>
				{/if}
			</div>
		</div>
	{/if}
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} bottom={step === 'fertig' ? 96 : 148} />
<ConfirmSheet open={guard.open} title="Antworten verwerfen?" text="Deine Antworten auf diesem Bildschirm sind noch nicht gespeichert." confirmLabel="Antworten verwerfen" cancelLabel={WORD_KEEP_EDITING} onconfirm={guard.confirm} onclose={guard.close} />

<RestrictionSheet open={!!sheet} value={null} onsave={saveRestriction} onclose={() => (sheet = null)} />

<ExercisePicker
	open={picker}
	mode="select"
	exercises={catalog.exercises}
	uid={uid()}
	kind="kraft"
	title="Übungen ausschließen"
	initial={form.missing}
	gearProfile={{ equipment: form.equipment, gear: form.gear }}
	onpick={pickedMissing}
	onclose={() => (picker = false)}
/>

<style>
	.ob-photo { display: block; width: 100%; height: auto; aspect-ratio: 780 / 420; object-fit: cover; object-position: center 30%; border-radius: var(--card-hero-radius); background: var(--muted); margin-bottom: 8px; }
	.ob { padding-bottom: calc(160px + env(safe-area-inset-bottom)); }
	/* Zurück-Knopf in einer Zeile, der Titel darunter über die ganze Breite (sonst weitet ein langer Titel
	   die Spalte des Knopfs: waagrechter Überlauf bei 360/390 px). */
	.ob :global(.ob-head.tl-page-head--sub > .tl-page-title) { grid-column: 1 / -1; min-width: 0; }
	.ob-top { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 8px; margin-top: 4px; }
	.ob-count { font-size: var(--fs-md); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.ob-later { justify-self: end; }
	.ob-progress { grid-column: 1 / -1; display: flex; gap: 4px; height: 6px; }
	.ob-progress span { flex-basis: 0; border-radius: 3px; background: var(--muted); border: 1px solid var(--control-border); overflow: hidden; }
	/* Füllen über transform (nur transform/opacity bewegen, Konzept Animationen) */
	.ob-progress i { display: block; height: 100%; background: var(--primary); transform-origin: left; transition: transform 200ms var(--ease-out); }
	.ob-body { display: grid; gap: var(--section-gap); margin-top: var(--section-gap); }
	/* Schrittwechsel (K40): Inhalt kommt 10 px aus der Richtung des Wechsels, wie ein Seitenwechsel im Kleinen */
	.ob[data-dir] .ob-body { animation: ob-step-in 200ms var(--ease-out) backwards; }
	.ob[data-dir='-1'] .ob-body { --ob-from: -10px; }
	@keyframes ob-step-in { from { opacity: 0; transform: translateX(var(--ob-from, 10px)); } }
	@media (prefers-reduced-motion: reduce) {
		.ob-progress i { transition: none; }
		.ob[data-dir] .ob-body { animation: none; }
	}
	.ob-lead { margin: 0; font-size: var(--fs-xl); line-height: 1.45; }
	.ob-note, .ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-text { margin: 0; font-size: var(--fs-base); line-height: 1.5; }
	.ob-stages { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
	.ob-stages li { display: flex; align-items: center; gap: 12px; font-size: var(--fs-lg); font-weight: 600; }
	.ob-num { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--control-border); font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	.ob-alt { justify-self: start; }
	.ob-facts { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: var(--fs-base); line-height: 1.45; }
	.ob-consent { display: grid; gap: 8px; padding: var(--card-pad); border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ob-link { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); font-weight: 600; font-size: var(--fs-base); }
	.ob-qhead { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); align-items: center; column-gap: 4px; font-size: var(--fs-lg); line-height: 1.4; }
	.ob-q { display: grid; gap: 8px; }
	.ob-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.ob-lbl { font-weight: 600; font-size: var(--fs-lg); }
	.ob-cards { display: grid; gap: 8px; }
	.ob-chips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
	.ob-chips.ob-wrap { display: flex; flex-wrap: wrap; }
	.ob-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
	.ob-full { grid-column: 1 / -1; }
	.ob-field { display: grid; gap: 4px; font-size: var(--fs-base); font-weight: 600; align-content: start; }
	.ob-field input { width: 100%; font-size: 16px; font-weight: 400; }
	.ob-unit { position: relative; display: block; }
	.ob-unit input { padding-right: 44px; }
	.ob-unit > span { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-weight: 400; color: var(--muted-foreground); pointer-events: none; }
	.ob-err { font-size: var(--fs-sm); font-weight: 400; color: var(--destructive-ink); }
	.ob-field .ob-small { font-weight: 400; }
	.ob-goalrow { display: grid; gap: 4px; margin-top: 8px; }
	.ob-rest { display: grid; gap: 4px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ob-racts { display: flex; flex-wrap: wrap; gap: 8px; }
	.ob-racts button { flex: 1 1 auto; white-space: nowrap; }
	.ob-del { justify-self: start; gap: 6px; color: var(--destructive-ink); }
	.ob-week { list-style: none; margin: 0; padding: 0 var(--card-pad); display: grid; border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ob-week li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 8px; align-items: baseline; padding: 8px 0; border-top: 1px solid var(--border); font-size: var(--fs-base); overflow-wrap: anywhere; }
	.ob-week li:first-child { border-top: 0; }
	.ob-week b { color: var(--muted-foreground); }
	.ob-week .rest span, .ob-week small { color: var(--muted-foreground); }
	.ob-week .restline { grid-template-columns: minmax(0, 1fr); }
	.ob-bar {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
		padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in oklch, var(--background) 92%, transparent); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border-top: 1px solid var(--border);
	}
	.ob-bin { max-width: 728px; margin: 0 auto; display: grid; gap: 8px; }
	.ob-bin button { width: 100%; }
	.ob-msg { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); line-height: 1.4; color: var(--destructive-ink); }
	.ob-msg.ob-off { color: var(--muted-foreground); }
	.ob-msg :global(svg) { width: 16px; height: 16px; flex: none; }
	.ob-bubble { margin-top: -4px; }
	.ob-auto { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
</style>
