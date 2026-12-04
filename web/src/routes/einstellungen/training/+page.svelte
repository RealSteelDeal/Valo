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
		restrictionsDecided
	} from '$lib/coach';
	import { toaster } from '$lib/toast.svelte.js';
	import Disclosure from '$lib/Disclosure.svelte';
	import CiteText from '$lib/CiteText.svelte';
	import Stepper from '$lib/Stepper.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import RestrictionSheet from '$lib/RestrictionSheet.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import OkText from '$lib/OkText.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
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
	let form = $state(toCoachForm(coach.get()));
	let saved = $state(JSON.stringify(toCoachForm(coach.get())));
	let catalog = $state(cachedCatalog());
	let picker = $state(null); // 'missing' | 'likes' | 'dislikes'
	let sheet = $state(null); // { index } – index -1 = neu
	let focusMsg = $state('');
	let okText = $state('');
	let pendingUp = $state(false);
	let leaving = false;
	let online = $state(true);
	const toast = toaster();

	// Icon je Karte (Musterbuch „Trainingsprofil“), in --icon wie die Abschnitte der Einstellungen
	const CARD_ICONS = { exp: Award, day: Armchair, time: CalendarDays, goal: Target, focus: Crosshair, eq: Dumbbell, res: Shield, med: Stethoscope, pref: Heart, plan: RefreshCw, data: Database };

	const dirty = $derived(JSON.stringify(form) !== saved);
	const err = $derived(validateCoachForm(form));
	const restrictions = $derived(restrictionsDecided(coachV) ? coachV.restrictions : []);
	const uid = () => pb.authStore.record?.id || '';
	// „Plan neu vorschlagen“ bzw. „Plan aktualisieren“ (U5): dieselbe Verzweigung wie auf /plan
	const entry = $derived(planEntry(routines(catalog.templates)));
	const kraftView = $derived(form.kraft === '' ? String(defaultKraftDays({ experience: form.experience })) : String(form.kraft));

	onMount(() => {
		const off = coach.on((v) => (coachV = v));
		coach.sync();
		online = navigator.onLine;
		if (online) loadCatalog().then((c) => (catalog = c)).catch(() => {});
		const on = () => (online = true);
		const offl = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', offl);
		return () => {
			off();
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

	function wipeRestrictions() {
		if (!window.confirm('Alle Einschränkungen löschen?')) return;
		toast.clear();
		clearRestrictions();
	}
	function wipeCoach() {
		if (!window.confirm('Trainingsprofil löschen?')) return;
		toast.clear();
		clearCoach();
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
	const PICKERS = {
		missing: { title: 'Was fehlt in deinem Studio?', kind: 'kraft' },
		likes: { title: 'Lieblingsübungen', kind: '' },
		dislikes: { title: 'Lieber nicht', kind: '' }
	};
</script>

<svelte:head><title>Trainingsprofil · Trainingslog</title></svelte:head>

{#snippet why(text)}
	<Disclosure class="why" variant="info" summary="Warum fragen wir das?">
		<CiteText {text} />
	</Disclosure>
{/snippet}

{#snippet seg(list, value, onpick, label, cols = list.length)}
	<div class="seg" style="--cols: {cols}" role="radiogroup" aria-label={label}>
		{#each list as o (o.key)}
			<button type="button" role="radio" aria-checked={value === o.key} onclick={() => onpick(value === o.key ? '' : o.key)}>{o.label}</button>
		{/each}
	</div>
{/snippet}

<main class="coachpage">
	<header class="phead">
		<button class="back" aria-label="Zurück" onclick={back}><ChevronLeft /></button>
		<h1>Trainingsprofil</h1>
	</header>
	<p class="mute lead">Alle Fragen sind freiwillig. Die Antworten nutzen Plan-Check, Tipps und Planvorschlag.</p>

	<section class="card" aria-labelledby="c-exp">
		<h2 class="ct" id="c-exp"><CARD_ICONS.exp aria-hidden="true" />Erfahrung</h2>
		<div class="radios" role="radiogroup" aria-labelledby="c-exp">
			{#each EXPERIENCE as o (o.key)}
				<button type="button" role="radio" class="rcard" aria-checked={form.experience === o.key} onclick={() => (form.experience = form.experience === o.key ? '' : o.key)}>{o.label}</button>
			{/each}
		</div>
		{@render why('Danach richtet sich die Vorgabe für die Zahl der Krafttage und ob die Reserve je Satz (RIR) schon zum Steuern taugt [2][13]. Es ist nur eine Vorgabe, viele Pläne funktionieren [1].')}
	</section>

	<section class="card" aria-labelledby="c-day">
		<h2 class="ct" id="c-day"><CARD_ICONS.day aria-hidden="true" />Alltag</h2>
		<p class="lbl">Bewegung außerhalb des Trainings</p>
		{@render seg(ACTIVITY, form.activity, (k) => (form.activity = k), 'Bewegung außerhalb des Trainings')}
		<p class="lbl">Arbeit</p>
		{@render seg(WORK, form.work, (k) => (form.work = k), 'Arbeit', 2)}
		{#if form.work === 'sitzend'}
			<p class="lbl">Stunden Sitzen pro Tag</p>
			<Stepper bind:value={form.sit_hours} min={0} max={16} unit="h" label="Stunden Sitzen pro Tag" invalid={!!err.sit_hours} />
			{#if err.sit_hours}<p class="err">{err.sit_hours}</p>{/if}
		{/if}
		{@render why('Wer viel sitzt, soll Sitzphasen öfter unterbrechen; jede Bewegung statt Sitzen nützt [6][3].')}
	</section>

	<section class="card" aria-labelledby="c-time">
		<h2 class="ct" id="c-time"><CARD_ICONS.time aria-hidden="true" />Tage und Zeit</h2>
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
				<button type="button" role="radio" class="chip" aria-checked={Number(form.minutes) === m} onclick={() => (form.minutes = Number(form.minutes) === m ? '' : m)}><span>{m}</span></button>
			{/each}
		</div>
		{@render why('Bei wenig Zeit zählt der Wochenumfang mehr als die Häufigkeit [11].')}
	</section>

	<section class="card" aria-labelledby="c-goal">
		<h2 class="ct" id="c-goal"><CARD_ICONS.goal aria-hidden="true" />Ziele</h2>
		{#each GOALS as g (g.key)}
			<div class="goalrow">
				<span class="gl" id="g-{g.key}">{g.label}</span>
				<div class="seg gseg" role="radiogroup" aria-labelledby="g-{g.key}">
					{#each GOAL_WEIGHTS as w (w.key)}
						<button type="button" role="radio" aria-checked={(form.goals[g.key] || 0) === w.key} aria-label="{g.label}: {w.key ? w.label : 'keine Angabe'}" onclick={() => (form.goals[g.key] = w.key)}>{w.label}</button>
					{/each}
				</div>
			</div>
		{/each}
		{@render why('Trainingsanpassungen entsprechen dem Reiz [1]; individuelle, angenehme Pläne werden eher durchgehalten [1][3].')}
	</section>

	<section class="card" aria-labelledby="c-focus">
		<h2 class="ct" id="c-focus"><CARD_ICONS.focus aria-hidden="true" />Schwerpunkt</h2>
		<p class="mute hint">Höchstens {MAX_FOCUS} Gruppen</p>
		<div class="chips">
			{#each FOCUS_GROUPS as g (g.key)}
				<button type="button" class="chip" aria-pressed={form.focus.includes(g.key)} onclick={() => toggleFocus(g.key)}><span>{g.label}</span></button>
			{/each}
		</div>
		{#if focusMsg}<p class="err" role="status">{focusMsg}</p>{/if}
		{@render why('Für Muskelaufbau in einer Gruppe helfen etwa 10 Sätze pro Woche [1].')}
	</section>

	<section class="card" aria-labelledby="c-eq">
		<h2 class="ct" id="c-eq"><CARD_ICONS.eq aria-hidden="true" />Geräte</h2>
		{@render seg(EQUIPMENT, form.equipment, (k) => (form.equipment = k), 'Geräte')}
		<button type="button" class="wide" onclick={() => (picker = 'missing')}>Fehlende Geräte markieren ({form.missing.length})</button>
		{#if form.equipment === 'studio_klein' || form.equipment === 'zuhause'}
			<p class="mute hint">Der Planvorschlag nutzt nur Übungen, die nicht als fehlend markiert sind.</p>
		{/if}
	</section>

	<section class="card" aria-labelledby="c-res">
		<h2 class="ct" id="c-res"><CARD_ICONS.res aria-hidden="true" />Einschränkungen</h2>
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
					<button type="button" class="danger" onclick={() => removeRestriction(i)}><Trash aria-hidden="true" />Löschen</button>
				</div>
			</div>
		{/each}
		{#if restrictions.length + (showLegacyCard(coachV) ? 1 : 0) < MAX_RESTRICTIONS}
			<button type="button" class="wide add" onclick={() => (sheet = { index: -1 })}><Plus aria-hidden="true" />Einschränkung hinzufügen</button>
		{/if}
		{@render why('Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin.')}
	</section>

	<section class="card" aria-labelledby="c-med">
		<h2 class="ct" id="c-med"><CARD_ICONS.med aria-hidden="true" />Gesundheit</h2>
		<p class="q">Gibt es gesundheitliche Gründe (z. B. Herz, Blutdruck, Stoffwechsel, Beschwerden in Ruhe oder bei Belastung), die vor intensivem Training ärztlich geklärt werden sollten?</p>
		{@render seg(CLEARANCE, form.medical_clearance, (k) => (form.medical_clearance = k), 'Ärztlich zu klären')}
		{@render why('Diese drei Punkte – aktuelle Aktivität, Beschwerden oder bekannte Erkrankung, gewünschte Intensität – sind die Grundlage des ACSM-Screenings [4]; ausführlicher ist der PAR-Q+ [5].')}
	</section>

	<section class="card" aria-labelledby="c-pref">
		<h2 class="ct" id="c-pref"><CARD_ICONS.pref aria-hidden="true" />Vorlieben</h2>
		<p class="lbl">Aufteilung</p>
		{@render seg(SPLIT, form.split, (k) => (form.split = k), 'Aufteilung')}
		<label class="swrow">
			<span>Supersätze</span>
			<input type="checkbox" role="switch" class="switch" bind:checked={form.supersets} />
		</label>
		<div class="two">
			<button type="button" onclick={() => (picker = 'likes')}>Lieblingsübungen ({form.likes.length})</button>
			<button type="button" onclick={() => (picker = 'dislikes')}>Lieber nicht ({form.dislikes.length})</button>
		</div>
		{@render why('Freude am Training fördert das Dranbleiben [3][17]; bei gleichem Umfang ist die Aufteilung Geschmackssache [8].')}
	</section>

	<section class="card" aria-labelledby="c-plan">
		<h2 class="ct" id="c-plan"><CARD_ICONS.plan aria-hidden="true" />Plan</h2>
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
		<h2 class="ct" id="c-data"><CARD_ICONS.data aria-hidden="true" />Daten</h2>
		<p class="mute small">Gelöscht wird am Konto und auf diesem Gerät. Die Vorschlagskarte kommt danach nicht wieder.</p>
		<div class="txtacts">
			<button type="button" class="textbtn danger" onclick={wipeRestrictions}>Einschränkungen löschen</button>
			<button type="button" class="textbtn danger" onclick={wipeCoach}>Trainingsprofil löschen</button>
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
	onpick={picked}
	onclose={() => (picker = null)}
/>

<RestrictionSheet open={!!sheet} value={sheet && sheet.index >= 0 ? restrictions[sheet.index] : null} onsave={saveRestriction} onclose={() => (sheet = null)} />

<style>
	.coachpage { display: grid; gap: 12px; padding-bottom: calc(100px + env(safe-area-inset-bottom)); }
	.phead { display: flex; align-items: center; gap: 12px; }
	.lead { margin: 0 0 4px; }
	.card { display: grid; gap: 8px; min-width: 0; }
	.ct { font: 600 18px var(--font-sans); margin: 0 0 4px; display: flex; align-items: center; gap: 8px; }
	.ct :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.lbl { margin: 6px 0 0; font-size: 15px; font-weight: 600; }
	.q { margin: 0; font-size: 15px; line-height: 1.4; }
	.hint, .small { margin: 0; font-size: 13px; }
	.err { margin: 0; font-size: 14px; color: var(--destructive-ink); }
	.radios { display: grid; gap: 6px; }
	.rcard { justify-content: flex-start; text-align: left; min-height: 52px; padding: 8px 14px; font-weight: 500; line-height: 1.3; }
	.rcard[aria-checked='true'] { border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); background: var(--primary-soft); }
	.seg { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 4px; padding: 3px; background: var(--soft); border-radius: 12px; }
	.seg button { border: 0; background: transparent; min-height: 44px; padding: 2px 4px; font-size: 14px; line-height: 1.2; hyphens: auto; overflow-wrap: anywhere; }
	.gseg { grid-template-columns: 44px repeat(3, minmax(0, 1fr)); }
	.seg button[aria-checked='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px var(--shadow-color); }
	.goalrow { display: grid; gap: 4px; }
	.gl { font-size: 15px; font-weight: 600; }
	.chips { display: flex; flex-wrap: wrap; gap: 0 6px; }
	.chip { min-height: 44px; padding: 0; border: 0; background: transparent; }
	.chip[aria-pressed='true'], .chip[aria-checked='true'] { background: transparent; color: inherit; }
	.chip span { display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border-radius: 18px; border: 1px solid var(--control-border); background: var(--card); font-size: 15px; font-weight: 500; }
	.chip[aria-pressed='true'] span, .chip[aria-checked='true'] span { background: var(--ink); color: var(--bg); border-color: var(--ink); }
	.wide { width: 100%; gap: 8px; }
	.wide :global(svg), .racts :global(svg) { width: 18px; height: 18px; }
	.add { border-style: dashed; background: transparent; min-height: 52px; }
	.rest { display: grid; gap: 4px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; min-width: 0; }
	.rest b { font-size: 16px; overflow-wrap: anywhere; }
	.legacy { border-style: dashed; border-width: 2px; }
	.badge { justify-self: start; padding: 1px 8px; border-radius: 6px; background: var(--primary-soft); color: var(--primary-ink); font-size: 12px; font-weight: 600; }
	.tags { margin: 0; font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }
	.racts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
	.racts button { gap: 6px; }
	.danger { color: var(--destructive-ink); }
	.swrow { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-size: 16px; }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.two button { padding: 0 8px; }
	.txtacts { display: grid; gap: 2px; justify-items: start; }
	.planlink { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 12px 0 14px; border: 1px solid var(--control-border); border-radius: 12px; color: var(--ink); font-size: 16px; font-weight: 600; text-decoration: none; }
	.planlink span { flex: 1; }
	.planlink :global(svg) { width: 20px; height: 20px; flex: none; color: var(--mute); }
	.planlink:active { background: var(--soft); }
	.offtxt { margin: 0; display: grid; gap: 2px; font-size: 16px; font-weight: 600; color: var(--mute); }
	.offtxt small { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 400; }
	.offtxt :global(svg) { width: 16px; height: 16px; flex: none; }
	.textbtn { border: 0; background: transparent; padding: 0 4px; font-size: 16px; }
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
