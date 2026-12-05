<script>
	// Trainingsprofil (users.coach): alle Fragen optional. Karten 1–6 und 8–9 speichert „Speichern“;
	// Einschränkungen (Gesundheitsdaten) speichern sofort mit eigener Handlung je Angabe und 5 s Rückgängig.
	import { onMount } from 'svelte';
	import { goto, beforeNavigate } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { cachedCatalog, loadCatalog, routines } from '$lib/data';
	import { planEntry } from '$lib/planentry';
	import {
		coach, EXPERIENCE, ACTIVITY, WORK, MINUTES, EQUIPMENT, GOALS, GOAL_WEIGHTS, FOCUS_GROUPS, MAX_FOCUS, CLEARANCE, SPLIT,
		SIDES, RESTRICTION_KINDS, MAX_RESTRICTIONS, LEGACY_SHOULDER, areaLabel, stressShort, defaultKraftDays, toCoachForm,
		validateCoachForm, saveCoach, setRestrictions, restrictionsState, restoreRestrictions, clearCoach, clearRestrictions, showLegacyCard,
		restrictionsDecided, setEase, easeState
	} from '$lib/coach';
	import { easeOf } from '$lib/ease';
	import { profileField } from '$lib/profile';
	import { bodyLog } from '$lib/body';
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
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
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
	import Database from '@lucide/svelte/icons/database';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let coachV = $state(coach.get());
	let profileV = $state(profileField.get());
	let bodyV = $state(bodyLog.get());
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

	// „–“ = keine Angabe: gewählt neutral, nur echte Gewichtungen getönt (Verschlanken S2, Prüfung)
	const GOAL_OPTIONS = GOAL_WEIGHTS.map((w) => (w.key ? w : { ...w, neutral: true }));
	// Icon je Karte (Musterbuch „Trainingsprofil“), in --icon wie die Abschnitte der Einstellungen
	const CARD_ICONS = { exp: Award, day: Armchair, time: CalendarDays, goal: Target, focus: Crosshair, eq: Dumbbell, res: Shield, med: Stethoscope, pref: Heart, plan: RefreshCw, data: Database };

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

	onMount(() => {
		const off = coach.on((v) => (coachV = v));
		const offProfile = profileField.on((v) => (profileV = v));
		const offBody = bodyLog.on((v) => (bodyV = v));
		coach.sync();
		online = navigator.onLine;
		if (online) loadCatalog().then((c) => (catalog = c)).catch(() => {});
		const on = () => (online = true);
		const offl = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', offl);
		return () => {
			off();
			offProfile();
			offBody();
			removeEventListener('online', on);
			removeEventListener('offline', offl);
		};
	});

	beforeNavigate(({ cancel, type }) => {
		if (!dirty || leaving) return;
		if (type === 'leave' || !window.confirm('Änderungen verwerfen?')) cancel();
	});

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

	async function save() {
		if (Object.keys(err).length) return;
		okText = '';
		saveCoach($state.snapshot(form));
		form = toCoachForm(coach.get());
		saved = JSON.stringify($state.snapshot(form));
		await coach.sync();
		pendingUp = coach.pending();
		okText = pendingUp ? 'Gespeichert – wird hochgeladen, sobald Netz da ist' : 'Gespeichert';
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

	function wipeRestrictions() {
		if (!window.confirm('Alle Einschränkungen löschen?')) return;
		toast.clear();
		clearRestrictions();
	}
	function wipeCoach() {
		if (!window.confirm('Trainingsprofil löschen?')) return;
		toast.clear();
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

<svelte:head><title>Trainingsprofil · Trainingslog</title></svelte:head>

<!-- „Warum fragen wir das?“ (Verschlanken N10): Info-Knopf am Kartentitel, Blase mit Quellnamen und Links direkt darunter (sonst stünde sie in langen Karten außerhalb des Bildschirms) -->
{#snippet info(key, title)}
	<InfoButton label="Warum: {title}" controls="why-{key}" bind:open={whyOpen[key]} />
{/snippet}
{#snippet why(text, key)}
	{#if whyOpen[key]}
		<div class="tl-bubble why" id="why-{key}"><b>Warum fragen wir das?</b> <CiteText {text} /></div>
	{/if}
{/snippet}

{#snippet seg(list, value, onpick, label, cols = list.length)}
	<Segment options={list} {value} {label} {cols} size="sm" deselect onchange={onpick} />
{/snippet}

<main class="coachpage">
	<PageHeader title="Trainingsprofil" {back} sub="Alle Fragen sind freiwillig. Die Antworten nutzen Plan-Check, Tipps und Planvorschlag." class="phead" />

	<section class="card" aria-labelledby="c-exp">
		<SectionTitle icon={CARD_ICONS.exp} title="Erfahrung" id="c-exp" class="ct">
			{#snippet action()}{@render info('exp', 'Erfahrung')}{/snippet}
		</SectionTitle>
		{@render why('Danach richtet sich die Vorgabe für die Zahl der Krafttage und ob die Reserve je Satz (RIR) schon zum Steuern taugt [2][13]. Es ist nur eine Vorgabe, viele Pläne funktionieren [1].', 'exp')}
		<div class="radios" role="radiogroup" aria-labelledby="c-exp">
			{#each EXPERIENCE as o (o.key)}
				<ChoiceCard class="rcard" title={o.label} checked={form.experience === o.key} onclick={() => (form.experience = form.experience === o.key ? '' : o.key)} />
			{/each}
		</div>
	</section>

	<section class="card" aria-labelledby="c-day">
		<SectionTitle icon={CARD_ICONS.day} title="Alltag" id="c-day" class="ct">
			{#snippet action()}{@render info('day', 'Alltag')}{/snippet}
		</SectionTitle>
		{@render why('Wer viel sitzt, soll Sitzphasen öfter unterbrechen; jede Bewegung statt Sitzen nützt [6][3].', 'day')}
		<p class="lbl">Bewegung außerhalb des Trainings</p>
		{@render seg(ACTIVITY, form.activity, (k) => (form.activity = k), 'Bewegung außerhalb des Trainings')}
		<p class="lbl">Arbeit</p>
		{@render seg(WORK, form.work, (k) => (form.work = k), 'Arbeit', 2)}
		{#if form.work === 'sitzend'}
			<p class="lbl">Stunden Sitzen pro Tag</p>
			<Stepper bind:value={form.sit_hours} min={0} max={16} unit="h" label="Stunden Sitzen pro Tag" invalid={!!err.sit_hours} />
			{#if err.sit_hours}<p class="err">{err.sit_hours}</p>{/if}
		{/if}
	</section>

	<section class="card" aria-labelledby="c-time">
		<SectionTitle icon={CARD_ICONS.time} title="Tage und Zeit" id="c-time" class="ct">
			{#snippet action()}{@render info('time', 'Tage und Zeit')}{/snippet}
		</SectionTitle>
		{@render why('Bei wenig Zeit zählt der Wochenumfang mehr als die Häufigkeit [11].', 'time')}
		<p class="lbl">Krafttage pro Woche</p>
		<Stepper value={kraftView} min={1} max={6} label="Krafttage pro Woche" invalid={!!err.kraft} onchange={(v) => (form.kraft = v)} />
		{#if form.kraft === ''}<p class="mute hint">Vorgabe nach deiner Erfahrung</p>{/if}
		{#if err.kraft}<p class="err">{err.kraft}</p>{/if}
		<p class="lbl">Ausdauertage pro Woche</p>
		<Stepper bind:value={form.ausdauer} min={0} max={6} label="Ausdauertage pro Woche" invalid={!!err.ausdauer} />
		{#if err.ausdauer}<p class="err">{err.ausdauer}</p>{/if}
		<p class="lbl" id="c-min">Minuten je Krafttag</p>
		<div class="chips" role="radiogroup" aria-labelledby="c-min">
			{#each MINUTES as m (m)}
				<Chip checked={Number(form.minutes) === m} onclick={() => (form.minutes = Number(form.minutes) === m ? '' : m)}>{m}</Chip>
			{/each}
		</div>
	</section>

	<section class="card" aria-labelledby="c-goal">
		<SectionTitle icon={CARD_ICONS.goal} title="Ziele" id="c-goal" class="ct">
			{#snippet action()}{@render info('goal', 'Ziele')}{/snippet}
		</SectionTitle>
		{@render why('Trainingsanpassungen entsprechen dem Reiz [1]; individuelle, angenehme Pläne werden eher durchgehalten [1][3]. Im Planvorschlag verschieben Ziele nur Vorgaben: Gesundheit, Ausdauer und Gewicht die Ausdauer-Minuten pro Woche [6][71], Kraft den Wdh-Bereich der ersten Hauptübung [72], Muskelaufbau Sätze und Pausen [9][77]. Für das Ziel Gewicht zählt dein Zielgewicht im Tab „Körper“.', 'goal')}
		{#each GOALS as g (g.key)}
			<div class="goalrow">
				<span class="gl" id="g-{g.key}">{g.label}</span>
				<Segment class="gseg" size="sm" options={GOAL_OPTIONS} value={form.goals[g.key] || 0} labelledby="g-{g.key}" optionLabel={(w) => `${g.label}: ${w.key ? w.label : 'keine Angabe'}`} onchange={(k) => (form.goals[g.key] = k)} />
			</div>
		{/each}
	</section>

	<section class="card" aria-labelledby="c-focus">
		<SectionTitle icon={CARD_ICONS.focus} title="Schwerpunkt" id="c-focus" class="ct">
			{#snippet action()}{@render info('focus', 'Schwerpunkt')}{/snippet}
		</SectionTitle>
		{@render why('Für Muskelaufbau in einer Gruppe helfen etwa 10 Sätze pro Woche [1].', 'focus')}
		<p class="mute hint">Höchstens {MAX_FOCUS} Gruppen</p>
		<div class="chips">
			{#each FOCUS_GROUPS as g (g.key)}
				<Chip check pressed={form.focus.includes(g.key)} onclick={() => toggleFocus(g.key)}>{g.label}</Chip>
			{/each}
		</div>
		{#if focusMsg}<p class="err" role="status">{focusMsg}</p>{/if}
	</section>

	<section class="card" aria-labelledby="c-eq">
		<SectionTitle icon={CARD_ICONS.eq} title="Geräte" id="c-eq" class="ct" />
		{@render seg(EQUIPMENT, form.equipment, setEquipment, 'Geräte')}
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
	</section>

	<section class="card" aria-labelledby="c-res">
		<SectionTitle icon={CARD_ICONS.res} title={'Einschrän\u00adkungen'} id="c-res" class="ct">
			{#snippet action()}{@render info('res', 'Einschränkungen')}{/snippet}
		</SectionTitle>
		{@render why('Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin.', 'res')}
		<p class="mute hint">Speichert sofort.</p>
		{#if showLegacyCard(coachV)}
			<div class="rest legacy">
				<span class="badge">Vorschlag</span>
				<b>Schulter · operiert</b>
				<p class="tags">Meiden: {tagList(LEGACY_SHOULDER.avoid)} · Nur Hinweis: {tagList(LEGACY_SHOULDER.ask)}</p>
				<p class="mute small">Aus den bisherigen Schulterregeln der App. Was erlaubt ist, entscheidet dein Behandlungsteam.</p>
				<div class="racts">
					<button type="button" class="primary" onclick={adoptLegacy}>Übernehmen</button>
					<button type="button" onclick={declineLegacy}>Nicht übernehmen</button>
				</div>
			</div>
		{/if}
		{#each restrictions as r, i (i)}
			<div class="rest">
				<b>{restrictionTitle(r)}</b>
				{#if r.avoid.length || r.ask.length}
					<p class="tags">{[r.avoid.length && `Meiden: ${tagList(r.avoid)}`, r.ask.length && `Nur Hinweis: ${tagList(r.ask)}`].filter(Boolean).join(' · ')}</p>
				{/if}
				{#if r.note}<p class="mute small">{r.note}</p>{/if}
				<div class="racts">
					<button type="button" onclick={() => (sheet = { index: i })}><Pencil aria-hidden="true" />Bearbeiten</button>
					<button type="button" class="danger-text" onclick={() => removeRestriction(i)}><Trash aria-hidden="true" />Löschen</button>
				</div>
			</div>
		{/each}
		{#if restrictions.length + (showLegacyCard(coachV) ? 1 : 0) < MAX_RESTRICTIONS}
			<button type="button" class="wide add" onclick={() => (sheet = { index: -1 })}><Plus aria-hidden="true" />Einschränkung hinzufügen</button>
		{/if}
	</section>

	<section class="card" aria-labelledby="c-med">
		<SectionTitle icon={CARD_ICONS.med} title="Gesundheit" id="c-med" class="ct">
			{#snippet action()}{@render info('med', 'Gesundheit')}{/snippet}
		</SectionTitle>
		{@render why('Diese drei Punkte – aktuelle Aktivität, Beschwerden oder bekannte Erkrankung, gewünschte Intensität – sind die Grundlage des ACSM-Screenings [4]; ausführlicher ist der PAR-Q+ [5].', 'med')}
		<p class="q">Gibt es gesundheitliche Gründe (z. B. Herz, Blutdruck, Stoffwechsel, Beschwerden in Ruhe oder bei Belastung), die vor intensivem Training ärztlich geklärt werden sollten?</p>
		{@render seg(CLEARANCE, form.medical_clearance, (k) => (form.medical_clearance = k), 'Ärztlich zu klären')}
	</section>

	<section class="card" aria-labelledby="c-pref">
		<SectionTitle icon={CARD_ICONS.pref} title="Vorlieben" id="c-pref" class="ct">
			{#snippet action()}{@render info('pref', 'Vorlieben')}{/snippet}
		</SectionTitle>
		{@render why('Freude am Training fördert das Dranbleiben [3][17]; bei gleichem Umfang ist die Aufteilung Geschmackssache [8].', 'pref')}
		<p class="lbl">Aufteilung</p>
		{@render seg(SPLIT, form.split, (k) => (form.split = k), 'Aufteilung')}
		<SettingRow class="swrow" title="Supersätze" bind:checked={form.supersets} />
		<div class="two">
			<button type="button" onclick={() => (picker = 'likes')}>Lieblingsübungen ({form.likes.length})</button>
			<button type="button" onclick={() => (picker = 'dislikes')}>Lieber nicht ({form.dislikes.length})</button>
		</div>
		<div class="ease" data-ease>
			<div class="easehead"><p class="lbl" id="ease-h">Was fällt schwer?</p>{@render info('ease', 'Was fällt schwer?')}</div>
			{@render why('Ab einem BMI von 30 ist die Reihenfolge ohne eigene Angabe automatisch an. Die Bewegungs-Arbeitsgruppe der EASO rät, das Training an Bedürfnisse, Vorlieben, Leistungsfähigkeit und Körperfülle anzupassen (Expertenmeinung) [61]. Eine BMI-Grenze oder eine Übungsliste nennt keine Quelle; die Grenze 30 und die Auswahl sind eine Gestaltungsentscheidung. Ist deine Taille eingetragen und kleiner als die Hälfte deiner Größe, sortiert die App nicht um [63]. Rad statt Laufband laufen ist bei Schmerzen belegt [66]. Gesundheitsnutzen gibt es bei jedem Gewicht [70].', 'ease')}
			<p class="mute hint">Speichert sofort. Der Vorschlag ändert nur die Reihenfolge, es fällt nichts weg.</p>
			<SettingRow class="swrow" title="Am Boden" help="Hinlegen, Aufstehen, Stütz auf den Händen" checked={easeOn('floor')} data-ease-key="floor" onchange={(e) => toggleEase('floor', e.currentTarget.checked)} />
			<SettingRow
				class="swrow"
				title="Stoßbelastung"
				help={ease.impact === 'restriction' ? 'z. B. Laufen · an wegen deiner Einschränkung, Rad ist vorbelegt' : 'z. B. Laufen'}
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
	</section>

	<section class="card" aria-labelledby="c-plan">
		<SectionTitle icon={CARD_ICONS.plan} title="Plan" id="c-plan" class="ct" />
		<p class="mute small">
			{#if entry.mode === 'update'}
				Gleicht deine Routinen mit deinen Trainings und diesem Profil ab. Vorher speichern, damit neue Angaben zählen.
			{:else}
				Schlägt Routinen und Wochenplan aus diesem Profil vor. Vorher speichern, damit neue Angaben zählen.
			{/if}
		</p>
		{#if entry.mode === 'suggest' && !online}
			<p class="offtxt" role="status">{entry.label}<small><CloudOff aria-hidden="true" />Nur mit Netz</small></p>
		{:else}
			<a class="planlink" href={entry.href} data-entry={entry.mode}><span>{entry.label}</span><ChevronRight aria-hidden="true" /></a>
		{/if}
	</section>

	<section class="card" aria-labelledby="c-data">
		<SectionTitle icon={CARD_ICONS.data} title="Daten" id="c-data" class="ct" />
		<p class="mute small">Gelöscht wird am Konto und auf diesem Gerät. Die Vorschlagskarte kommt danach nicht wieder.</p>
		<div class="txtacts">
			<button type="button" class="textbtn danger-text" onclick={wipeRestrictions}>Einschränkungen löschen</button>
			<button type="button" class="textbtn danger-text" onclick={wipeCoach}>Trainingsprofil löschen</button>
		</div>
	</section>
</main>

<div class="savebar">
	<div class="sbin">
		{#if okText}
			<p class="okmsg" role="status">
				{#if pendingUp}<span class="offl"><CloudOff aria-hidden="true" />{okText}</span>{:else}<OkText text={okText} ok />{/if}
			</p>
		{/if}
		<button type="button" class="primary" disabled={!!Object.keys(err).length} onclick={save}>Speichern</button>
	</div>
</div>

<UndoToast toast={toast.current} onundo={() => toast.undo()} bottom={96} />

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

<style>
	.coachpage { display: grid; gap: 12px; padding-bottom: calc(100px + env(safe-area-inset-bottom)); }
	.card { display: grid; gap: 8px; min-width: 0; }
	.card > :global(.ct) { margin: 0 0 4px; }
	.lbl { margin: 6px 0 0; font-size: 15px; font-weight: 600; }
	.q { margin: 0; font-size: 15px; line-height: 1.4; }
	.hint, .small { margin: 0; font-size: 13px; }
	.err { margin: 0; font-size: 14px; color: var(--destructive-ink); }
	.radios { display: grid; gap: 6px; }
	.goalrow :global(.gseg) { grid-template-columns: 44px repeat(3, minmax(0, 1fr)); }
	.goalrow { display: grid; gap: 4px; }
	.gl { font-size: 15px; font-weight: 600; }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	.wide { width: 100%; gap: 8px; }
	.wide :global(svg), .racts :global(svg) { width: 18px; height: 18px; }
	.add { border-style: dashed; background: transparent; min-height: 52px; }
	.rest { display: grid; gap: 4px; padding: 12px; border: 1px solid var(--line); border-radius: var(--radius-control); min-width: 0; }
	.rest b { font-size: 16px; overflow-wrap: anywhere; }
	.legacy { border-style: dashed; border-width: 2px; }
	.badge { justify-self: start; padding: 1px 8px; border-radius: var(--radius-control); background: var(--primary-soft); color: var(--primary-ink); font-size: 12px; font-weight: 600; }
	.tags { margin: 0; font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }
	.racts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
	.racts button { gap: 6px; }
	.danger-text { color: var(--destructive-ink); }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.two button { padding: 0 8px; }
	.txtacts { display: grid; gap: 2px; justify-items: start; }
	.planlink { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 12px 0 14px; border: 1px solid var(--control-border); border-radius: var(--btn-radius); color: var(--ink); font-size: 16px; font-weight: 600; text-decoration: none; }
	.planlink span { flex: 1; }
	.planlink :global(svg) { width: 20px; height: 20px; flex: none; color: var(--mute); }
	.planlink:active { background: var(--soft); }
	.offtxt { margin: 0; display: grid; gap: 2px; font-size: 16px; font-weight: 600; color: var(--mute); }
	.offtxt small { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 400; }
	.offtxt :global(svg) { width: 16px; height: 16px; flex: none; }
	.textbtn { border: 0; background: transparent; padding: 0 4px; font-size: 16px; }
	.easehead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.easehead .lbl { margin: 0; }
	.ease { display: grid; gap: 8px; margin-top: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
	.autoline { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
	.autoline p { margin: 0; font-size: 15px; }
	.autoline .textbtn { min-height: 44px; color: var(--info-ink); font-weight: 600; }
	.savebar {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
		padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in oklch, var(--bg) 90%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-top: 1px solid var(--line);
	}
	.sbin { max-width: 728px; margin: 0 auto; display: grid; gap: 8px; }
	.savebar button { min-height: 52px; font-size: 17px; }
	.okmsg { margin: 0; font-size: 14px; }
	.offl { display: flex; align-items: center; gap: 6px; color: var(--mute); }
	.offl :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
