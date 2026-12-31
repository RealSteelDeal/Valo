<script>
	import { radioGroup } from '$lib/radioGroup.js';
	// Trainingsprofil (users.coach): alle Fragen optional, in drei Stufen (Verschlanken N15, V11 b): „Das Wichtigste“,
	// Einschränkungen als immer offene Karte, „Genauer“, „Vorlieben“, dann Plan und Daten. Jede Frage ist ein Akkordeon
	// mit der Antwort als Teaser; die Leiste „Verwerfen · Speichern“ erscheint erst bei einer Abweichung. Ein Prüffehler
	// markiert sein Akkordeon („Eingabe prüfen“); „Speichern“ öffnet es dann und springt zum Feld (Review E2).
	// Einschränkungen und „Was fällt schwer?“ (Gesundheitsdaten) speichern sofort mit eigener Handlung und 5 s Rückgängig.
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { leaveGuard } from '$lib/leaveGuard.svelte.js';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import { WORD_KEEP_EDITING, netOnly } from '$lib/words.js';
	import { pb } from '$lib/pb';
	import { cachedCatalog, loadCatalog, routines } from '$lib/data';
	import { planEntry } from '$lib/planentry';
	import {
		coach, EXPERIENCE, ACTIVITY, WORK, MINUTES, EQUIPMENT, GOALS, GOAL_WEIGHTS, FOCUS_GROUPS, MAX_FOCUS, CLEARANCE, MED_QUESTION, MED_EXAMPLES, SPLIT,
		SIDES, RESTRICTION_KINDS, MAX_RESTRICTIONS, LEGACY_SHOULDER, areaLabel, stressShort, defaultKraftDays, toCoachForm, adoptCoachForm,
		validateCoachForm, saveCoach, setRestrictions, restrictionsState, restoreRestrictions, clearCoach, clearRestrictions, showLegacyCard,
		restrictionsDecided, setEase, easeState, hasCoach, coachTeasers, changedQuestions, QUESTION_FIELDS, legacyAccount
	} from '$lib/coach';
	import { readConsent, loadConsent, onConsent, bAllowed, CONSENT_TEXTS } from '$lib/consent';
	import { grantHealth } from '$lib/healthConsent';
	import { actionError } from '$lib/safeSend';
	import { goalWeights, currentWeight, weightReason } from '$lib/coachGoals';
	import { easeOf } from '$lib/ease';
	import { profileField } from '$lib/profile';
	import { bodyLog } from '$lib/body';
	import { bodyMore } from '$lib/bodyMore';
	import { toaster } from '$lib/toast.svelte.js';
	import { GEAR, GEAR_KEYS, HOME_GEAR } from '$lib/gear';
	import InfoButton from '$lib/InfoButton.svelte';
	import CiteText from '$lib/CiteText.svelte';
	import Stepper from '$lib/Stepper.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import RestrictionSheet from '$lib/RestrictionSheet.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import OkText from '$lib/OkText.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { focusSoon } from '$lib/focusSoon.js';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Award from '@lucide/svelte/icons/award';
	import Armchair from '@lucide/svelte/icons/armchair';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Target from '@lucide/svelte/icons/target';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import Shield from '@lucide/svelte/icons/shield';
	import Stethoscope from '@lucide/svelte/icons/stethoscope';
	import Heart from '@lucide/svelte/icons/heart';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Footprints from '@lucide/svelte/icons/footprints';

	let coachV = $state(coach.get());
	// Verschlüsselt und auf diesem Gerät gesperrt (F-E4, 7.8): Fragen erst nach dem Entsperren, sonst sähe das Profil leer aus.
	let coachLocked = $state(coach.locked());
	let profileV = $state(profileField.get());
	let bodyV = $state(bodyLog.get());
	let startV = $state(bodyMore.get().goal ?? null); // Start zum Zielgewicht: ein erreichtes Ziel bleibt es bis 1 kg daneben
	let form = $state(toCoachForm(coach.get()));
	let saved = $state(JSON.stringify(toCoachForm(coach.get())));
	let catalog = $state(cachedCatalog());
	let picker = $state(null); // 'missing' | 'likes' | 'dislikes'
	let whyOpen = $state({}); // offene Blasen „Warum fragen wir das?“ je Karte
	let sheet = $state(null); // { index } – index -1 = neu
	let focusMsg = $state('');
	let okText = $state('');
	let pendingUp = $state(false);
	let leaving = false;
	let online = $state(true);
	const toast = toaster();
	let barIn = $state(52); // Höhe der Leiste (ohne Ränder): der Rückgängig-Hinweis steht darüber
	// Einwilligung B (Freunde F6, Konzept 3.6): ohne sie sind Einschränkungen und ärztliche Klärung gesperrt, mit Grund und
	// „Einwilligen“. Bestandskonto ohne B-Eintrag bleibt frei (D10); ohne bekannten Stand nur Bestandskonten.
	let consentV = $state(readConsent());
	let bMsg = $state('');
	const bOk = $derived(bAllowed(consentV, legacyAccount()));
	async function giveB() {
		bMsg = '';
		if (!navigator.onLine) { bMsg = 'Einwilligen geht nur mit Netz.'; return; }
		try {
			await grantHealth('settings');
			toast.show('Gesundheitsangaben: Einwilligung erteilt');
		} catch (e) {
			bMsg = actionError(e);
		}
	}

	// Ziele als Chips (Konzept Einfach 3.7): ein gewählter Chip bekommt Gewicht 2 (G); feiner unter „Wie wichtig?“ (1–3)
	const GOAL_OPTIONS = GOAL_WEIGHTS.filter((w) => w.key > 0);
	const GOAL_DEFAULT = 2;
	// Icon je Frage (Musterbuch „Trainingsprofil“), in --icon wie die Zeilen der Einstellungen
	const CARD_ICONS = { exp: Award, day: Armchair, time: CalendarDays, goal: Target, focus: Crosshair, eq: Dumbbell, res: Shield, med: Stethoscope, pref: Heart, ease: Footprints, plan: RefreshCw, data: Trash };

	const dirty = $derived(JSON.stringify(form) !== saved);
	const err = $derived(validateCoachForm(form));
	const restrictions = $derived(restrictionsDecided(coachV) ? coachV.restrictions : []);
	const uid = () => pb.authStore.record?.id || '';
	// „Plan neu vorschlagen“ bzw. „Plan aktualisieren“ (U5): dieselbe Verzweigung wie auf /plan
	const entry = $derived(planEntry(routines(catalog.templates)));
	// „Was fällt schwer?“ (B4/B5): Schalter zeigt die Wirkung (eigene Angabe oder Automatik ab BMI ≥ 30)
	const ease = $derived(easeOf({ coach: coachV, profile: profileV, body: bodyV }));
	// Schalter zeigen die Wirkung: eigene Angabe, Automatik oder (nur Stoßbelastung) eine Einschränkung (A13, gesperrt)
	const easeOn = (k) => !!ease[k];
	const autoKeys = $derived(['floor', 'impact'].filter((k) => ease[k] === 'auto'));
	const kraftView = $derived(form.kraft === '' ? String(defaultKraftDays({ experience: form.experience })) : String(form.kraft));
	// Teaser zeigen die aktuelle Antwort, noch nicht Gespeichertes markiert „geändert“ (Lukas 20. 12. 2026, Revision
	// von L-Z03 „gespeicherter Stand“: sonst stand „Noch offen“ neben „geändert“)
	const savedForm = $derived(JSON.parse(saved));
	// ein ungültiges Feld zeigt im Teaser den gespeicherten Wert (kein „NaN× Kraft“), „Eingabe prüfen“ steht daneben
	const shownForm = $derived({ ...form, ...Object.fromEntries(Object.keys(err).filter((k) => err[k]).map((k) => [k, savedForm[k]])) });
	const teasers = $derived(coachTeasers(shownForm, { kraftDefault: defaultKraftDays({ experience: shownForm.experience }) }));
	const changed = $derived(new Set(changedQuestions(form, savedForm)));
	// Die Speicherleiste nennt ihren Umfang (L-Z02): nur die Fragen, nicht die sofort gespeicherten Einschränkungen
	const answersText = (n) => (n === 1 ? '1 Antwort' : `${n} Antworten`);
	// Ein Prüffehler im zugeklappten Akkordeon bleibt sichtbar: Markierung „Eingabe prüfen“ vor „geändert“
	const ORDER = ['exp', 'time', 'goal', 'med', 'day', 'focus', 'eq', 'pref'];
	const errQs = $derived(ORDER.filter((q) => QUESTION_FIELDS[q].some((k) => err[k])));
	const hasErr = $derived(errQs.length > 0);
	const flagsOf = (q, extra = []) => [
		...extra,
		...(errQs.includes(q) ? [{ text: 'Eingabe prüfen', tone: 'error' }] : []),
		...(changed.has(q) ? [{ text: 'geändert', tone: 'changed' }] : [])
	];
	let accOpen = $state({});
	const chosenGoals = $derived(GOALS.filter((g) => form.goals[g.key] > 0));
	// Zeile zum Ziel Gewicht (Z1): ohne Zielgewicht bzw. Gewicht nur das Gesundheits-Minimum, sonst die Richtung
	const weightLine = $derived(form.goals.gewicht > 0 ? weightReason(goalWeights({ goals: [{ key: 'gewicht', weight: form.goals.gewicht }] }, { weight: currentWeight(profileV, bodyV), goalKg: profileV?.goal_kg, log: bodyV, start: startV }))?.text : '');
	const EASE_STATE = { own: 'fällt schwer', auto: 'automatisch an', restriction: 'an wegen Einschränkung' };
	const easeText = (k) => EASE_STATE[ease[k]] || (coachV.prefs?.[k] === false ? 'kein Problem' : 'noch offen');
	const easeTeaser = $derived(`Am Boden: ${easeText('floor')} · Stoßbelastung: ${easeText('impact')}`);
	const canWipeRestrictions = $derived(restrictions.length > 0 || showLegacyCard(coachV));
	const canWipeCoach = $derived(hasCoach(coachV));
	const barShown = $derived(dirty || !!okText);

	onMount(() => {
		const off = coach.on((v, st) => {
			const was = coachLocked;
			coachV = v;
			coachLocked = !!st?.locked;
			if (was && !coachLocked) { form = toCoachForm(v); saved = JSON.stringify(form); return; }
			// Neuer Stand eines anderen Geräts (Code-Review 23. 12. 2026, SEITEN-07): unberührte Antworten folgen ihm,
			// hier geänderte bleiben; „Speichern“ schreibt sonst den Stand vom Öffnen der Seite über den neueren.
			if (coachLocked) return;
			const next = adoptCoachForm($state.snapshot(form), JSON.parse(saved), toCoachForm(v));
			if (!next) return;
			form = next.form;
			saved = next.saved;
		});
		const offProfile = profileField.on((v) => (profileV = v));
		const offBody = bodyLog.on((v) => (bodyV = v));
		const offMore = bodyMore.on((v) => (startV = v.goal ?? null));
		const offConsent = onConsent((x) => (consentV = x));
		coach.sync();
		online = navigator.onLine;
		if (online) loadConsent().catch(() => {});
		if (online) loadCatalog().then((c) => (catalog = c)).catch(() => {});
		const on = () => (online = true);
		const offl = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', offl);
		return () => {
			clearTimeout(okTimer);
			off();
			offProfile();
			offBody();
			offMore();
			offConsent();
			removeEventListener('online', on);
			removeEventListener('offline', offl);
		};
	});

	// Verlassen mit Änderungen: Rückfrage als Sheet (R7, statt window.confirm)
	const guard = leaveGuard(() => dirty && !leaving);

	function back() {
		if (history.length > 1) history.back();
		else goto('/einstellungen');
	}

	function toggleFocus(key) {
		focusMsg = '';
		if (form.focus.includes(key)) form.focus = form.focus.filter((k) => k !== key);
		else if (form.focus.length >= MAX_FOCUS) focusMsg = `Höchstens ${MAX_FOCUS}`;
		else form.focus = [...form.focus, key];
	}

	// Erstes Akkordeon mit Fehler öffnen und zum Feld springen (statt eines stumm gesperrten Knopfs)
	async function revealError() {
		const q = errQs[0];
		if (!q) return;
		accOpen[q] = true;
		await tick();
		const box = document.getElementById(`q-${q}`);
		const field = box?.querySelector('[aria-invalid="true"]');
		(field || box)?.scrollIntoView({ block: 'center' });
		field?.focus({ preventScroll: true });
	}

	async function save() {
		if (hasErr) { await revealError(); return; }
		okText = '';
		saveCoach($state.snapshot(form));
		form = toCoachForm(coach.get());
		saved = JSON.stringify($state.snapshot(form));
		await coach.sync();
		pendingUp = coach.pending();
		okText = pendingUp ? 'Gespeichert – wird hochgeladen, sobald Netz da ist' : 'Gespeichert';
		clearTimeout(okTimer);
		okTimer = setTimeout(() => (okText = ''), 4000);
	}
	let okTimer;
	function discard() {
		const n = changed.size;
		const prev = $state.snapshot(form);
		form = JSON.parse(saved);
		gearMemo = {};
		focusMsg = '';
		toast.show(`${n ? answersText(n) : 'Änderungen'} verworfen. Einschränkungen sind schon gespeichert.`, () => (form = prev));
	}

	// Plan aktualisieren bzw. neu vorschlagen: bei offenen Änderungen erst fragen (Konzept 3.7), keine zweite Rückfrage
	let planAsk = $state(false);
	function openPlan(e) {
		if (!dirty) return;
		e.preventDefault();
		planAsk = true;
	}
	async function planGo(withSave) {
		planAsk = false;
		if (withSave && hasErr) { await revealError(); return; }
		if (withSave) await save();
		leaving = true;
		goto(entry.href);
	}

	function goalToggle(key) {
		form.goals[key] = form.goals[key] > 0 ? 0 : GOAL_DEFAULT;
	}

	// Einschränkungen: sofort speichern; Rückgängig stellt den vorherigen Stand wieder her (Liste und offener Vorschlag).
	// Eine andere Einschränkung lässt den Schulter-Vorschlag offen; nur seine eigenen Knöpfe entscheiden darüber.
	function changeRestrictions(list, text, opts) {
		const prev = restrictionsState(coach.get());
		setRestrictions(list, opts);
		toast.show(text, () => restoreRestrictions(prev));
	}
	const adoptLegacy = () => changeRestrictions([...$state.snapshot(restrictions), LEGACY_SHOULDER], 'Einschränkung übernommen', { open: false });
	const declineLegacy = () => changeRestrictions($state.snapshot(restrictions), 'Vorschlag nicht übernommen', { open: false });
	function saveRestriction(r) {
		const list = $state.snapshot(restrictions);
		const edit = sheet.index >= 0;
		if (edit) list[sheet.index] = r;
		else list.push(r);
		sheet = null;
		changeRestrictions(list, edit ? 'Einschränkung geändert' : 'Einschränkung gespeichert');
	}
	function removeRestriction(i) {
		const list = $state.snapshot(restrictions).filter((_, j) => j !== i);
		changeRestrictions(list, `${areaLabel(restrictions[i].area)} gelöscht`);
	}

	// „Was fällt schwer?“ speichert sofort mit Rückgängig (wie Einschränkungen); „Speichern“ unten berührt es nicht.
	// Zurück auf „nicht festgelegt“ geht nur über Rückgängig.
	const EASE_LABEL = { floor: 'Am Boden', impact: 'Stoßbelastung' };
	function toggleEase(k, on) {
		const prev = easeState(coach.get());
		setEase({ [k]: on });
		toast.show(`${EASE_LABEL[k]}: ${on ? 'fällt schwer' : 'kein Problem'}`, () => setEase(prev));
	}
	function easeNotNeeded() {
		const prev = easeState(coach.get());
		setEase(Object.fromEntries(ease.open.map((k) => [k, false])));
		toast.show('Reihenfolge wieder wie immer', () => setEase(prev));
	}

	// Löschen mit Rückfrage über ConfirmSheet (Konzept 3.7, R7; Korrektur A43: Fokus auf „Abbrechen“); beim Verlassen
	// ConfirmSheet über leaveGuard
	let wipeAsk = $state(null); // 'restrictions' | 'coach'
	function wipe() {
		const what = wipeAsk;
		wipeAsk = null;
		toast.clear();
		if (what === 'restrictions') { clearRestrictions(); return; }
		clearCoach();
		gearMemo = {};
		form = toCoachForm(coach.get());
		saved = JSON.stringify($state.snapshot(form));
		okText = '';
	}

	const sideText = (s) => (s === 'beide' ? 'beide Seiten' : s ? SIDES.find((x) => x.key === s).label.toLowerCase() : '');
	const restrictionTitle = (r) => [areaLabel(r.area), RESTRICTION_KINDS.find((k) => k.key === r.kind)?.label.toLowerCase(), sideText(r.side)].filter(Boolean).join(' · ');
	const tagList = (tags) => tags.map(stressShort).join(', ');

	function picked(keys) {
		if (picker === 'missing') form.missing = keys;
		else if (picker === 'likes') form.likes = keys;
		else if (picker === 'dislikes') form.dislikes = keys;
		picker = null;
	}
	// Geräte: zuhause nur die Geräte für daheim, im kleinen Studio alle. Ohne Antwort (gear null) gilt im kleinen
	// Studio alles als da und alle Chips stehen gewählt (der erste Tipp wählt ab), zuhause nichts.
	const OWN_GEAR = ['studio_klein', 'zuhause'];
	const gearChoices = $derived(GEAR.filter((g) => form.equipment !== 'zuhause' || g.home));
	const gearAll = () => (form.equipment === 'zuhause' ? [...HOME_GEAR] : [...GEAR_KEYS]);
	const gearPressed = (k) => (form.gear == null ? form.equipment === 'studio_klein' : form.gear.includes(k));
	// Auswahl je Modus getrennt, solange die Seite offen ist (G): „Kabelzug“ aus dem kleinen Studio landet nie zuhause
	let gearMemo = {};
	function setEquipment(k) {
		const prev = form.equipment;
		if (OWN_GEAR.includes(prev)) gearMemo[prev] = form.gear;
		if (OWN_GEAR.includes(k) && k !== prev) {
			if (k in gearMemo) form.gear = gearMemo[k];
			else if (k === coachV.equipment) form.gear = Array.isArray(coachV.gear) ? [...coachV.gear] : null;
			else form.gear = null;
			if (k === 'zuhause' && Array.isArray(form.gear)) form.gear = form.gear.filter((g) => HOME_GEAR.includes(g));
		}
		form.equipment = k;
	}
	function toggleGear(k) {
		const cur = form.gear ?? (form.equipment === 'studio_klein' ? gearAll() : []);
		form.gear = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
	}
	const PICKERS = {
		missing: { title: 'Übungen ausschließen', kind: 'kraft' },
		likes: { title: 'Lieblingsübungen', kind: '' },
		dislikes: { title: 'Lieber nicht', kind: '' }
	};
</script>

<svelte:head><title>Trainingsprofil · Valo</title></svelte:head>

<!-- „Warum fragen wir das?“ (Verschlanken N10): Info-Knopf an der Frage im Akkordeon, Blase mit Quellnamen und Links direkt darunter -->
{#snippet info(key, title)}
	<InfoButton kind="why" {title} controls="why-{key}" bind:open={whyOpen[key]} />
{/snippet}
{#snippet why(text, key)}
	{#if whyOpen[key]}
		<div class="tl-bubble why" id="why-{key}"><b>Wozu braucht die App das?</b> <CiteText {text} /></div>
	{/if}
{/snippet}

{#snippet seg(list, value, onpick, label, cols = list.length)}
	<Segment options={list} {value} {label} {cols} size="sm" deselect onchange={onpick} />
{/snippet}

<!-- „Meiden“ und „Nur Hinweis“ je in eigener Zeile (Prüfung 23. 12. 2026, K-040) -->
{#snippet tagLines(r)}
	{#if r.avoid.length}<p class="tags"><b>Meiden:</b>{' '}{tagList(r.avoid)}</p>{/if}
	{#if r.ask.length}<p class="tags"><b>Nur Hinweis:</b>{' '}{tagList(r.ask)}</p>{/if}
{/snippet}

<main class="coachpage" class:withbar={barShown} class:witherr={barShown && dirty && hasErr}>
	<PageHeader docTitle={false} title="Trainingsprofil" {back} sub={coachLocked ? undefined : 'Alle Fragen sind freiwillig.'} class="phead" />
	{#if coachLocked}
		<LockedNote main text="Dein Trainingsprofil mit den Einschränkungen ist verschlüsselt und auf diesem Gerät noch gesperrt." />
	{:else}

	<h2 class="tl-group-label">Das Wichtigste</h2>
	<div class="tl-acc">
		<Disclosure variant="teaser" id="q-exp" bind:open={accOpen.exp} level={3} icon={CARD_ICONS.exp} title="Erfahrung" teaser={teasers.exp || 'Noch offen'} flags={flagsOf('exp')}>
			<div class="qhead"><p class="q" id="c-exp">Wie lange trainierst du schon Kraft?</p>{@render info('exp', 'Erfahrung')}</div>
			{@render why('Danach richtet sich die Vorgabe für die Zahl der Kraft-Einheiten und ob die Reserve je Satz (RIR) schon zum Steuern taugt [2][13]. Es ist nur eine Vorgabe, viele Pläne funktionieren [1].', 'exp')}
			<div class="radios" role="radiogroup" use:radioGroup aria-labelledby="c-exp">
				{#each EXPERIENCE as o (o.key)}
					<ChoiceCard class="rcard" title={o.label} checked={form.experience === o.key} onclick={() => (form.experience = form.experience === o.key ? '' : o.key)} />
				{/each}
			</div>
		</Disclosure>

		<Disclosure variant="teaser" id="q-time" bind:open={accOpen.time} level={3} icon={CARD_ICONS.time} title="Tage und Zeit" teaser={teasers.time || `Noch offen · ${teasers.timeDefault}`} flags={flagsOf('time')}>
			<div class="qhead"><p class="q">Wie oft und wie lange willst du trainieren?</p>{@render info('time', 'Tage und Zeit')}</div>
			{@render why('Bei wenig Zeit zählt der Wochenumfang mehr als die Häufigkeit [11].', 'time')}
			<p class="lbl">Kraft: Tage pro Woche</p>
			<Stepper value={kraftView} min={1} max={6} label="Kraft: Tage pro Woche" invalid={!!err.kraft} describedby="cerr-kraft" onchange={(v) => (form.kraft = v)} />
			{#if form.kraft === ''}<p class="mute hint">Vorgabe nach deiner Erfahrung</p>{/if}
			{#if err.kraft}<p class="err" id="cerr-kraft">{err.kraft}</p>{/if}
			<p class="lbl">Ausdauer: Tage pro Woche</p>
			<Stepper bind:value={form.ausdauer} min={0} max={6} label="Ausdauer: Tage pro Woche" invalid={!!err.ausdauer} describedby="cerr-ausdauer" />
			{#if err.ausdauer}<p class="err" id="cerr-ausdauer">{err.ausdauer}</p>{/if}
			<p class="lbl" id="c-min">Minuten je Kraft-Einheit</p>
			<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="c-min">
				{#each MINUTES as m (m)}
					<Chip checked={Number(form.minutes) === m} onclick={() => (form.minutes = Number(form.minutes) === m ? '' : m)}>{m}</Chip>
				{/each}
			</div>
		</Disclosure>

		<Disclosure variant="teaser" id="q-goal" bind:open={accOpen.goal} level={3} icon={CARD_ICONS.goal} title="Ziele" teaser={teasers.goal || 'Noch offen'} flags={flagsOf('goal')}>
			<div class="qhead"><p class="q" id="c-goal">Was ist dir wichtig?</p>{@render info('goal', 'Ziele')}</div>
			{@render why('Deine Ziele legen fest, wie viel Ausdauer der Plan vorsieht und wie schwer die erste Übung wird. Gesundheit, Ausdauer und Gewicht ändern die Ausdauer-Minuten pro Woche [6][71]. Kraft bedeutet bei der ersten Hauptübung weniger Wiederholungen mit mehr Gewicht [72], Muskelaufbau ändert Sätze und Pausen [9][77]. Pläne, die zu dir passen, hältst du eher durch [1][3]. Für das Ziel Gewicht zählt dein Zielgewicht im Tab „Körper“.', 'goal')}
			<div class="chips" role="group" aria-labelledby="c-goal">
				{#each GOALS as g (g.key)}
					<Chip check pressed={form.goals[g.key] > 0} onclick={() => goalToggle(g.key)}>{g.label}</Chip>
				{/each}
			</div>
			{#if weightLine}<p class="mute hint" data-weight-line>{weightLine}</p>{/if}
			{#if chosenGoals.length}
				<Disclosure summary="Wie wichtig?" class="weigh">
					<p class="mute hint">Je wichtiger ein Ziel, desto mehr richtet sich der Plan danach, auch wenn die Zeit knapp wird.</p>
					{#each chosenGoals as g (g.key)}
						<div class="goalrow">
							<span class="gl" id="g-{g.key}">{g.label}</span>
							<Segment class="gseg" size="sm" options={GOAL_OPTIONS} value={form.goals[g.key]} labelledby="g-{g.key}" optionLabel={(w) => `${w.label}: ${g.label}`} onchange={(k) => (form.goals[g.key] = k)} />
						</div>
					{/each}
				</Disclosure>
			{/if}
		</Disclosure>

		<Disclosure variant="teaser" id="q-med" bind:open={accOpen.med} level={3} icon={CARD_ICONS.med} title="Gesundheit" teaser={bOk ? teasers.med || 'Noch offen' : 'Gesperrt'} flags={bOk ? flagsOf('med', form.medical_clearance === 'ja' ? [{ text: 'Ärztlich klären', tone: 'ask' }] : []) : [{ text: 'Einwilligung fehlt', tone: 'info' }]}>
			{#if bOk}
				<div class="qhead"><p class="q">{MED_QUESTION}</p>{@render info('med', 'Gesundheit')}</div>
				<p class="mute hint" data-med-examples>{MED_EXAMPLES}</p>
				{@render why('Grundlage des ACSM-Screenings sind drei Punkte: aktuelle Aktivität, Beschwerden oder bekannte Erkrankung und die gewünschte Intensität [4]. Ausführlicher ist der PAR-Q+ [5].', 'med')}
				{@render seg(CLEARANCE, form.medical_clearance, (k) => (form.medical_clearance = k), 'Ärztlich zu klären')}
			{:else}
				<p class="mute small" data-b-locked="med">Die ärztliche Klärung ist eine Gesundheitsangabe. Ohne deine Einwilligung dazu ist sie gesperrt – einwilligen kannst du unter „Einschränkungen“.</p>
			{/if}
		</Disclosure>
	</div>

	<section class="card rescard" aria-labelledby="c-res">
		<SectionTitle icon={CARD_ICONS.res} title="Einschrän­kungen" suffix={bOk ? 'speichert sofort' : undefined} id="c-res" class="ct">
			{#snippet action()}<InfoButton kind="info" title="Wer sieht das?" controls="why-res" bind:open={whyOpen.res} />{/snippet}
		</SectionTitle>
		{#if whyOpen.res}
			<div class="tl-bubble why" id="why-res" data-res-who>
				<b class="tl-bubble-title">Wer sieht das?</b>
				Andere Konten sehen deine Einschränkungen nicht. Sie gehen nie in Mitteilungen, CSV oder Apple Health.
				{#if showLegacyCard(coachV)}{' '}Der Vorschlag stammt aus den bisherigen Schulterregeln der App.{/if}
				<CiteText text=" Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin." />
			</div>
		{/if}
		{#if !bOk}
			<div class="block" data-b-locked="res">
				<p class="small">Gesperrt: Für Einschränkungen und die ärztliche Klärung braucht die App deine Einwilligung zu Gesundheitsangaben.</p>
				<p class="mute small">{CONSENT_TEXTS.b1.text}</p>
				<button type="button" class="wide" disabled={!online} onclick={giveB}>Einwilligen</button>
				{#if !online}<p class="mute small">Einwilligen geht nur mit Netz.</p>{/if}
				{#if bMsg}<p class="err" role="alert">{bMsg}</p>{/if}
			</div>
		{:else}
			{#if showLegacyCard(coachV)}
				<div class="rest legacy">
					<span class="badge">Vorschlag der App</span>
					<b>Schulter · operiert</b>
					{@render tagLines(LEGACY_SHOULDER)}
					<p class="mute small">Was erlaubt ist, entscheidet dein Behandlungsteam.</p>
					<div class="racts">
						<button type="button" onclick={adoptLegacy}>Übernehmen</button>
						<button type="button" onclick={declineLegacy}>Nicht übernehmen</button>
					</div>
				</div>
			{/if}
			{#each restrictions as r, i (i)}
				<div class="rest">
					<b>{restrictionTitle(r)}</b>
					{@render tagLines(r)}
					{#if r.note}<p class="mute small">{r.note}</p>{/if}
					<div class="racts">
						<button type="button" onclick={() => (sheet = { index: i })}><Pencil aria-hidden="true" />Bearbeiten</button>
						<button type="button" class="danger-text" onclick={() => removeRestriction(i)}><Trash aria-hidden="true" />Löschen</button>
					</div>
				</div>
			{:else}
				{#if !showLegacyCard(coachV)}<p class="mute small">Keine gespeichert. Was du meiden willst, fällt aus Vorschlägen.</p>{/if}
			{/each}
			{#if restrictions.length + (showLegacyCard(coachV) ? 1 : 0) < MAX_RESTRICTIONS}
				<button type="button" class="wide add" onclick={() => (sheet = { index: -1 })}><Plus aria-hidden="true" />Einschränkung hinzufügen</button>
			{/if}
		{/if}
	</section>
	<div class="tl-acc easeacc">
		<Disclosure variant="teaser" id="q-ease" level={3} icon={CARD_ICONS.ease} title="Was fällt schwer?" teaser={easeTeaser}>
			<div class="ease" data-ease>
				<div class="qhead"><p class="q" id="ease-h">Speichert sofort. Der Vorschlag ändert nur die Reihenfolge, es fällt nichts weg.</p>{@render info('ease', 'Was fällt schwer?')}</div>
				{@render why('Ab einem BMI von 30 ist die Reihenfolge ohne eigene Angabe automatisch an. Die Bewegungs-Arbeitsgruppe der EASO rät, das Training an Bedürfnisse, Vorlieben, Leistungsfähigkeit und Körperfülle anzupassen (Expertenmeinung) [61]. Eine BMI-Grenze oder eine Übungsliste nennt keine Quelle; die Grenze 30 und die Auswahl sind von der App festgelegt. Ist deine Taille eingetragen und kleiner als die Hälfte deiner Größe, sortiert die App nicht um [63]. Rad statt Laufband laufen ist bei Schmerzen belegt [66]. Gesundheitsnutzen gibt es bei jedem Gewicht [70].', 'ease')}
				<SettingRow class="swrow" title="Am Boden" help="Hinlegen, Aufstehen, Stütz auf den Händen" checked={easeOn('floor')} data-ease-key="floor" onchange={(e) => toggleEase('floor', e.currentTarget.checked)} />
				<SettingRow
					class="swrow"
					title="Stoßbelastung"
					help={ease.impact === 'restriction' ? 'z.\u00a0B. Laufen · an wegen deiner Einschränkung, Rad ist vorgewählt' : 'z.\u00a0B. Laufen'}
					checked={easeOn('impact')}
					disabled={ease.impact === 'restriction'}
					data-ease-key="impact"
					onchange={(e) => toggleEase('impact', e.currentTarget.checked)}
				/>
				{#if autoKeys.length && ease.open.length}
					<div class="autoline" data-ease-auto>
						<p>{autoKeys.map((k) => EASE_LABEL[k]).join(' und ')}: automatisch an (BMI&nbsp;≥&nbsp;30)</p>
						<button type="button" class="textbtn" onclick={easeNotNeeded}>Nicht nötig</button>
					</div>
				{/if}
			</div>
		</Disclosure>
	</div>

	<h2 class="tl-group-label">Genauer</h2>
	<div class="tl-acc">
		<Disclosure variant="teaser" id="q-day" bind:open={accOpen.day} level={3} icon={CARD_ICONS.day} title="Alltag" teaser={teasers.day || 'Noch offen'} flags={flagsOf('day')}>
			<div class="qhead"><p class="q">Wie viel bewegst du dich im Alltag?</p>{@render info('day', 'Alltag')}</div>
			{@render why('Wer viel sitzt, soll Sitzphasen öfter unterbrechen; jede Bewegung statt Sitzen nützt [6][3].', 'day')}
			<p class="lbl">Bewegung außerhalb der Einheiten</p>
			{@render seg(ACTIVITY, form.activity, (k) => (form.activity = k), 'Bewegung außerhalb der Einheiten')}
			<p class="lbl">Arbeit</p>
			{@render seg(WORK, form.work, (k) => (form.work = k), 'Arbeit', 2)}
			{#if form.work === 'sitzend'}
				<p class="lbl">Stunden Sitzen je Tag</p>
				<Stepper bind:value={form.sit_hours} min={0} max={16} unit="h" label="Stunden Sitzen je Tag" invalid={!!err.sit_hours} describedby="cerr-sit_hours" />
				{#if err.sit_hours}<p class="err" id="cerr-sit_hours">{err.sit_hours}</p>{/if}
			{/if}
		</Disclosure>

		<Disclosure variant="teaser" id="q-focus" bind:open={accOpen.focus} level={3} icon={CARD_ICONS.focus} title="Schwerpunkt" teaser={teasers.focus || 'Noch offen'} flags={flagsOf('focus')}>
			<div class="qhead"><p class="q">Welche Muskelgruppen sollen mehr bekommen? Höchstens {MAX_FOCUS}.</p>{@render info('focus', 'Schwerpunkt')}</div>
			{@render why('Für Muskelaufbau in einer Muskelgruppe helfen etwa 10 Sätze pro Woche [1].', 'focus')}
			<div class="chips">
				{#each FOCUS_GROUPS as g (g.key)}
					<Chip check pressed={form.focus.includes(g.key)} onclick={() => toggleFocus(g.key)}>{g.label}</Chip>
				{/each}
			</div>
			{#if focusMsg}<p class="err" role="status">{focusMsg}</p>{/if}
		</Disclosure>

		<Disclosure variant="teaser" id="q-eq" bind:open={accOpen.eq} level={3} icon={CARD_ICONS.eq} title="Geräte" teaser={teasers.eq || 'Noch offen'} flags={flagsOf('eq')}>
			<p class="q">Wo trainierst du?</p>
			{@render seg(EQUIPMENT, form.equipment, setEquipment, 'Geräte')}
			{#if form.equipment === 'studio_klein'}<p class="mute hint">Kleines Studio: nicht alle Geräte da – unten wählen, was es gibt.</p>{/if}
			{#if form.equipment === 'studio_klein' || form.equipment === 'zuhause'}
				<span class="q" id="c-gear">{form.equipment === 'zuhause' ? 'Was hast du zuhause?' : 'Was gibt es dort?'}</span>
				<div class="chips" role="group" aria-labelledby="c-gear">
					{#each gearChoices as g (g.key)}
						<Chip check pressed={gearPressed(g.key)} onclick={() => toggleGear(g.key)}>{g.label}</Chip>
					{/each}
				</div>
				<p class="mute hint">
					{form.equipment === 'zuhause' ? 'Boden, Wand, Stuhl und Treppe zählen immer. Ohne Auswahl schlägt der Plan nur Übungen ohne Gerät vor.' : 'Der Planvorschlag nimmt nur Übungen mit diesen Geräten.'}
				</p>
			{/if}
			<button type="button" class="wide" onclick={() => (picker = 'missing')}>Einzelne Übungen ausschließen ({form.missing.length})</button>
		</Disclosure>
	</div>

	<h2 class="tl-group-label">Vorlieben</h2>
	<div class="tl-acc">
		<Disclosure variant="teaser" id="q-pref" bind:open={accOpen.pref} level={3} icon={CARD_ICONS.pref} title="Aufteilung und Übungen" teaser={teasers.pref || `Noch offen · ${teasers.prefDefault}`} flags={flagsOf('pref')}>
			<div class="qhead"><p class="q">Wie soll der Plan aussehen?</p>{@render info('pref', 'Vorlieben')}</div>
			{@render why('Freude am Training fördert das Dranbleiben [3][17]; bei gleichem Umfang ist die Aufteilung Geschmackssache [8].', 'pref')}
			<p class="lbl">Aufteilung</p>
			{@render seg(SPLIT, form.split, (k) => (form.split = k), 'Aufteilung')}
			<SettingRow class="swrow" title="Supersätze" help="Zwei Übungen im Wechsel, spart Zeit." bind:checked={form.supersets} />
			<div class="two">
				<button type="button" onclick={() => (picker = 'likes')}>Lieblingsübungen ({form.likes.length})</button>
				<button type="button" onclick={() => (picker = 'dislikes')}>Lieber nicht ({form.dislikes.length})</button>
			</div>
		</Disclosure>

	</div>

	<h2 class="tl-group-label">Plan und Löschen</h2>
	<div class="tl-acc">
		{#if entry.mode === 'suggest' && !online}
			<div class="tl-acc-link offrow" role="status">
				<span class="dc-icon" aria-hidden="true"><CARD_ICONS.plan /></span>
				<span class="dc-body"><span class="dc-title">{entry.label}</span><span class="dc-teaser offtxt"><CloudOff aria-hidden="true" />{netOnly('Plan vorschlagen')}</span></span>
			</div>
		{:else}
			<a class="tl-acc-link planlink" href={entry.href} data-entry={entry.mode} onclick={openPlan}>
				<span class="dc-icon" aria-hidden="true"><CARD_ICONS.plan /></span>
				<span class="dc-body"><span class="dc-title">{entry.label}</span><span class="dc-teaser">{entry.mode === 'update' ? 'Routinen mit deinen Einheiten und diesem Profil abgleichen' : 'Routinen und Wochenplan aus diesem Profil vorschlagen'}</span></span>
				<ChevronRight class="dc-chev" aria-hidden="true" />
			</a>
		{/if}
		{#if canWipeRestrictions || canWipeCoach}
			<Disclosure variant="teaser" id="q-data" level={3} icon={CARD_ICONS.data} title="Löschen" teaser={canWipeCoach ? 'Profil oder Einschränkungen löschen' : 'Einschränkungen löschen'}>
				<p class="mute small">Gelöscht wird am Konto und auf diesem Gerät.{#if showLegacyCard(coachV)}{' '}Die Vorschlagskarte kommt danach nicht wieder.{/if}</p>
				<div class="txtacts">
					{#if canWipeRestrictions}<button type="button" class="tl-textbtn danger-text" onclick={() => (wipeAsk = 'restrictions')}>Einschränkungen löschen</button>{/if}
					{#if canWipeCoach}<button type="button" class="tl-textbtn danger-text" onclick={() => (wipeAsk = 'coach')}>Trainingsprofil löschen</button>{/if}
				</div>
			</Disclosure>
		{/if}
	</div>
	{/if}
</main>

<ConfirmSheet open={guard.open} title="Änderungen verwerfen?" text="Deine Änderungen am Trainingsprofil sind noch nicht gespeichert." confirmLabel="Änderungen verwerfen" cancelLabel={WORD_KEEP_EDITING} onconfirm={guard.confirm} onclose={guard.close} />

{#if barShown && !coachLocked}
	<ActionBar class="savebar" bind:height={barIn}>
		{#if dirty}
			{#if hasErr}<p class="sbhint" role="status">Bitte das markierte Feld prüfen.</p>{/if}
			<div class="sbacts">
				<button type="button" onclick={discard}>Verwerfen</button>
				<button type="button" class="primary" onclick={save}>Speichern</button>
			</div>
		{:else if okText}
			<p class="okmsg" role="status">
				{#if pendingUp}<span class="offl"><CloudOff aria-hidden="true" />{okText}</span>{:else}<OkText text={okText} ok saved />{/if}
			</p>
		{/if}
	</ActionBar>
{/if}

<UndoToast toast={toast.current} onundo={() => toast.undo()} bottom={barShown ? barIn + 52 : 16} />

<ExercisePicker
	open={!!picker}
	mode="select"
	exercises={catalog.exercises}
	uid={uid()}
	kind={PICKERS[picker]?.kind ?? ''}
	title={PICKERS[picker]?.title ?? ''}
	initial={picker ? form[picker] : []}
	gearProfile={{ equipment: form.equipment, gear: form.gear }}
	onpick={picked}
	onclose={() => (picker = null)}
/>

<RestrictionSheet open={!!sheet} value={sheet && sheet.index >= 0 ? restrictions[sheet.index] : null} onsave={saveRestriction} onclose={() => (sheet = null)} />

<BottomSheet open={planAsk} onclose={() => (planAsk = false)} close={false} title="Erst speichern?" class="tl-confirm">
	<p>Deine Änderungen am Profil zählen erst, wenn sie gespeichert sind.</p>
	{#if hasErr}<p class="sbhint">Eine Eingabe ist noch nicht gültig. „Speichern und weiter“ zeigt dir das Feld.</p>{/if}
	<button type="button" class="primary" onclick={() => planGo(true)}>Speichern und weiter</button>
	<button type="button" class="danger-out" onclick={() => planGo(false)}>Ohne Speichern weiter</button>
	<button type="button" class="secondary" {@attach focusSoon} onclick={() => (planAsk = false)}>Abbrechen</button>
</BottomSheet>

<ConfirmSheet
	open={!!wipeAsk}
	title={wipeAsk === 'coach' ? 'Trainingsprofil löschen?' : 'Einschränkungen löschen?'}
	text={wipeAsk === 'coach' ? 'Alle Antworten und Einschränkungen werden am Konto und auf diesem Gerät gelöscht.' : 'Alle gespeicherten Einschränkungen werden am Konto und auf diesem Gerät gelöscht.'}
	confirmLabel={wipeAsk === 'coach' ? 'Trainingsprofil löschen' : 'Einschränkungen löschen'}
	onconfirm={wipe}
	onclose={() => (wipeAsk = null)}
/>

<style>
	.coachpage { display: grid; gap: 12px; padding-bottom: 24px; }
	.coachpage.withbar { padding-bottom: calc(100px + env(safe-area-inset-bottom)); }
	.coachpage.withbar.witherr { padding-bottom: calc(132px + env(safe-area-inset-bottom)); }
	.coachpage > .tl-group-label { margin: 12px 0 -4px; }
	.tl-acc :global(.dc-content) { display: grid; gap: 8px; min-width: 0; }
	.card { display: grid; gap: 8px; min-width: 0; }
	.card > :global(.ct) { margin: 0 0 4px; }
	.qhead { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
	.qhead .q { flex: 1; }
	.lbl { margin: 6px 0 0; font-size: var(--fs-base); font-weight: 600; }
	.q { margin: 0; font-size: var(--fs-base); line-height: 1.4; }
	.hint, .small { margin: 0; font-size: var(--fs-sm); }
	.block { display: grid; gap: 8px; }
	.err { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.radios { display: grid; gap: 6px; }
	.goalrow :global(.gseg) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.goalrow { display: grid; gap: 4px; }
	.gl { font-size: var(--fs-base); font-weight: 600; }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	.wide { width: 100%; gap: 8px; }
	.wide :global(svg), .racts :global(svg) { width: 18px; height: 18px; }
	.add { border-style: dashed; background: transparent; min-height: 52px; }
	.rest { display: grid; gap: 4px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius-control); min-width: 0; }
	.rest b { font-size: var(--fs-lg); overflow-wrap: anywhere; }
	.legacy { border-style: dashed; border-width: 2px; }
	.badge { justify-self: start; padding: 1px 8px; border-radius: var(--radius-control); background: var(--primary-soft); color: var(--primary-ink); font-size: var(--fs-xs); font-weight: 600; }
	.tags { margin: 0; font-size: var(--fs-md); line-height: 1.4; overflow-wrap: anywhere; }
	.racts { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 6px; }
	.racts button { gap: 6px; }
	.danger-text { color: var(--destructive-ink); }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.two button { padding: 0 8px; }
	.txtacts { display: grid; gap: 2px; justify-items: start; }
	.offrow { color: var(--muted-foreground); }
	.offtxt { display: flex; align-items: center; gap: 6px; }
	.offtxt :global(svg) { width: 16px; height: 16px; flex: none; }
	.textbtn { border: 0; background: transparent; padding: 0 4px; font-size: var(--fs-lg); }
	.ease { display: grid; gap: 8px; }
	.autoline { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
	.autoline p { margin: 0; font-size: var(--fs-base); }
	.autoline .textbtn { min-height: 44px; color: var(--info-ink); font-weight: 600; }
	.sbacts { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: 8px; }
	.sbhint { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.okmsg { margin: 0; font-size: var(--fs-md); min-height: var(--control-h-lg); display: flex; align-items: center; }
	.offl { display: flex; align-items: center; gap: 6px; color: var(--muted-foreground); }
	.offl :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
