<script>
	import { tick } from 'svelte';
	// Übungs-Picker als Bottom-Sheet. Modi: „add“ (Übungen hinzufügen, Mehrfachauswahl in Reihenfolge),
	// „replace“ (Übung tauschen, Einzelauswahl), „swap“ (Tauschen in der Einheit: erst höchstens drei
	// Vorschläge `suggestions` unter „Statt <Übung>“, „Andere Übung suchen“ wechselt im selben Sheet zum Katalog mit Alternativen
	// zuerst; ohne Vorschläge gleich der Katalog; Verschlanken V19 b, N23),
	// „select“ (Liste auswählen mit Vorauswahl `initial`, auch leer bestätigen; z. B. fehlende Geräte im Trainingsprofil).
	// Suche über Name, Hinweis, Muskelgruppen und Ausrüstung; Anleitung (Info-Knopf) im selben Sheet. Seit 18. 12. 2026 wie der Katalog
	// (Plan ▸ Übungen): Zeile mit Bild, Name, Gerät; Muskelgruppe, Art und Gerät hinter dem Knopf „Filter“ (Zustand am Knopf),
	// die Wahl liegt als eigene Ansicht im selben Sheet (keine gestapelten Sheets).
	import EmptyState from './EmptyState.svelte';
	import SearchX from '@lucide/svelte/icons/search-x';
	import { glowWhen } from './motion.js';
	import BottomSheet from './BottomSheet.svelte';
	import ExerciseInfo from './ExerciseInfo.svelte';
	import ExerciseForm from './ExerciseForm.svelte';
	import { pickerSections, KIND_FILTERS, isOwn, noMatchText } from './exercises.js';
	import ExerciseThumb from './ExerciseThumb.svelte';
	import { radioGroup } from './radioGroup.js';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import { MUSCLE_GROUPS } from './muscles.js';
	import { GEAR_FILTERS, gearAvailable, ownGear, gearOk, gearShortText } from './gear.js';
	import { holder } from './gesture.js';
	import Lock from '@lucide/svelte/icons/lock';
	import { coach, exerciseFlag } from './coach.js';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import Info from '@lucide/svelte/icons/info';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Search from '@lucide/svelte/icons/search';
	import Chip from '$lib/Chip.svelte';
	import House from '@lucide/svelte/icons/house';

	let {
		open = false,
		mode = 'add',
		exercises = [],
		uid = '',
		recent = [],
		swap = null, // { name, alternatives } beim Tauschen
		suggestions = null, // Modus swap: { list: [{ ex, flag }], more } aus swap.js
		exclude = [],
		kind: startKind = '',
		lastText = null, // in der Einheit: Key → „60 kg × 12 · …“
		superset = false, // Mehrfachauswahl: Schalter „als Supersatz“ anbieten
		back = null, // { name, onclick }: „Zurück zu X“ (getauschte Übung)
		oncreated = null, // eigene Übung angelegt/geändert: Aufrufer lädt den Katalog neu (Promise)
		initial = [], // Modus select: Vorauswahl (Keys)
		title = '', // eigener Titel (Modus select)
		newName = '', // Name für „Eigene Übung anlegen“ ohne Suchtext (Import: Name in der Datei)
		confirmLabel = null, // Modus select: (n) => „Übernehmen (n)“
		gearProfile = null, // { equipment, gear } aus einem offenen Formular (Trainingsprofil) statt des gespeicherten Stands
		home = null, // in der Einheit (L-E39): Schalter „Heute ohne Studio“ (bool), null = kein Schalter
		homeAvail = null, // Ausrüstung für daheim (Set, gear.js homeAvailable), gilt bei `home`
		onhome = null, // (an: bool) => void
		onpick,
		onclose
	} = $props();

	const TITLES = { add: 'Übungen hinzufügen', replace: 'Übung tauschen', swap: 'Gerät besetzt?' };
	// Tauschen heißt durchgehend „Statt <Übung>“, auch in der Suche (eine Sache, ein Name); „Gerät besetzt?“ nur ohne Übung
	const sheetTitle = $derived(editing ? (editing.exercise ? 'Übung bearbeiten' : 'Neue Übung') : view?.mode === 'swap' && view.swap ? `Statt ${view.swap.name}` : title || TITLES[view?.mode] || TITLES.add);
	let editing = $state(null); // { exercise, name, kind } – Formular für eine eigene Übung
	const multi = $derived(mode === 'add' || mode === 'select');
	const selecting = $derived(mode === 'select');
	let query = $state('');
	let kind = $state('');
	let group = $state('');
	let gear = $state('');
	let selected = $state([]);
	let asSuperset = $state(false);
	let detail = $state(null);
	let searching = $state(false); // Modus swap: Katalog statt Vorschläge
	let filtering = $state(false); // Ansicht „Filter“ im selben Sheet
	let formStep = $state(1); // Schritt im Formular (ExerciseForm, bindbar; beim Bearbeiten 1 Übersicht, 2 geöffnete Angabe)
	let formEl = $state();
	let formDirty = $state(false); // Formular „Neue Übung“/„Übung bearbeiten“ mit Eingaben: × und Zurück fragen nach
	// Unteransichten (Formular, Anleitung, Filter) gehen über „Zurück“ im Sheet-Kopf eine Ebene zurück (M-05, wie DaySheet;
	// Landkarte 19. 12. 2026, vorher „Zurück zur Liste“ im Inhalt); im Formular zuerst zum vorigen Schritt
	// (Gegenprüfung 19. 12. 2026: auch „Zurück zu den Vorschlägen“ beim Tauschen). Danach steht der Fokus auf dem Knopf,
	// der die Unteransicht geöffnet hat (Info-Knopf der Zeile, „Bearbeiten“, „Eigene Übung anlegen“, „Andere Übung suchen“).
	const sheetBack = $derived(
		editing ? () => (formStep > 1 ? formEl?.prev() : backTo(() => ((editing = null), (formDirty = false)), editing.exercise ? '.detail .edit' : '.create'))
			: detail ? () => backTo(() => (detail = null), `[data-info="${CSS.escape(detail.key)}"]`)
				: filtering ? () => switchView(false)
					: canSuggest && searching ? () => backTo(() => (searching = false), '.searchbtn')
						: undefined
	);
	let wasOpen = false;

	// Beim Öffnen frisch anfangen (Suche, Filter, Auswahl).
	$effect(() => {
		if (open && !wasOpen) {
			query = '';
			kind = startKind;
			group = '';
			gear = '';
			selected = mode === 'select' ? [...initial] : [];
			asSuperset = false;
			detail = null;
			editing = null;
			formStep = 1;
			filtering = false;
			searching = !suggestions?.list?.length;
		}
		wasOpen = open;
	});

	// Hinweise aus dem Trainingsprofil je Übung (ohne Sperre, ohne Umsortieren); Spiegel, weil coach.get nicht reaktiv ist
	let coachV = $state(coach.get());
	// Verschlüsselt und auf diesem Gerät gesperrt (F-E4, freunde-e2e.md 4): Markierungen aus Einschränkungen fehlen
	let coachLocked = $state(coach.locked());
	$effect(() => coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; }));
	const keep = holder();
	const view = $derived(keep(open ? { mode, swap, back, suggestions } : null));
	const canSuggest = $derived(view?.mode === 'swap' && !coachLocked && !!view.suggestions?.list?.length);
	const suggesting = $derived(canSuggest && !searching);
	// Tauschen ohne Vorschlag: ein Satz, warum gleich die Suche kommt (gesperrt sagt es der Hinweis zum Entsperren)
	const noSuggestion = $derived(view?.mode === 'swap' && !coachLocked && !view.suggestions?.list?.length);
	// „Meine Geräte“ nur, wenn das Profil „Kleines Studio“ oder „Zuhause“ sagt; keine Vorauswahl
	const gearCoach = $derived(gearProfile ? { ...coachV, ...gearProfile } : coachV);
	const gearFilters = $derived(GEAR_FILTERS.filter((f) => f.key !== 'mine' || ownGear(gearCoach)));
	const avail = $derived(gearAvailable(gearCoach));
	// L-E39: „Heute ohne Studio“ zeigt Vorschläge und Suche nur mit Ausrüstung für daheim
	const pool = $derived(home && homeAvail ? exercises.filter((e) => gearOk(e, homeAvail)) : exercises);
	// L-S06: Mit Suchtext über alle Arten; die vorgewählte Art steht oben als „Passt zum Block“
	const kindLabel = (k) => (k && KIND_FILTERS.find((f) => f.key === k)?.label) || '';
	const sections = $derived(pickerSections(pool, { query, kind, group, gear, avail, uid, recent, swap: view?.mode === 'swap' ? view.swap : null, exclude, fitTitle: kind && kind === startKind ? 'Passt zum Block' : kindLabel(kind) }));
	const activeFilters = $derived([MUSCLE_GROUPS.find((g) => g.key === group)?.label, gearFilters.find((f) => f.key === gear)?.label].filter(Boolean));
	const hasFilter = $derived(!!(group || gear));
	// Knopf „Filter“ nennt die Wahl in der Reihenfolge des Katalogs (Muskelgruppe · Art · Gerät); die Art nur ohne Suchtext (mit Suchtext steht sie als Abschnitt oben, L-S06)
	const filterParts = $derived([MUSCLE_GROUPS.find((g) => g.key === group)?.label, !query.trim() && kindLabel(kind), gearFilters.find((f) => f.key === gear)?.label].filter(Boolean));
	const shownCount = $derived(sections.reduce((n, sc) => n + sc.items.length, 0));
	// Ansichtswechsel: Liste oben beginnen, Fokus bleibt nicht auf einem verschwundenen Knopf
	async function switchView(toFilter) {
		filtering = toFilter;
		await tick();
		const box = document.querySelector('.bsheet.pickersheet');
		if (box) box.scrollTop = 0;
		box?.querySelector(toFilter ? '.bs-back' : '.fbtn')?.focus({ preventScroll: true });
	}
	const showList = () => switchView(false);
	async function backTo(apply, sel) {
		apply();
		await tick();
		const box = document.querySelector('.bsheet.pickersheet');
		(box?.querySelector(sel) || box)?.focus();
	}
	function resetFilter() {
		group = '';
		gear = '';
		kind = '';
	}
	const flagsOf = (e) => {
		const f = exerciseFlag(e, coachV);
		return f && { avoid: f.tone === 'avoid', text: f.text, title: f.title };
	};
	// Zeile wie im Katalog (Korrektur B8, seit 18. 12. 2026): Bild zeigt die Bewegung, darunter nur das Gerät
	const gearLine = (e) => gearShortText(e);

	function choose(e) {
		if (!multi) return onpick?.([e.key], {});
		const i = selected.indexOf(e.key);
		selected = i >= 0 ? selected.filter((k) => k !== e.key) : [...selected, e.key];
	}
	function newExercise() {
		formStep = 1;
		editing = { exercise: null, name: query.trim() || newName, kind: kind || startKind || 'kraft' };
	}
	async function saved(rec) {
		const isNew = !editing?.exercise;
		try { await oncreated?.(rec); } catch { /* angelegt ist sie; der Katalog kommt beim nächsten Laden */ }
		editing = null;
		formDirty = false;
		detail = null;
		if (!isNew) return;
		if (multi) selected = [...selected.filter((k) => k !== rec.key), rec.key];
		else onpick?.([rec.key], {});
	}
	function confirm() {
		if (selecting) return onpick?.([...selected], {});
		if (selected.length) onpick?.([...selected], { superset: superset && asSuperset && selected.length > 1 });
	}
	const confirmText = (n) => (confirmLabel ? confirmLabel(n) : `Übernehmen (${n})`);
</script>

{#snippet homeSwitch()}
	{#if home != null}
		<label class="home"><House aria-hidden="true" /><span>Heute ohne Studio<small>{home ? 'Nur Übungen mit Geräten für daheim' : 'Alle Geräte'}</small></span><input type="checkbox" role="switch" class="switch" checked={home} onchange={(e) => onhome?.(e.currentTarget.checked)} /></label>
	{/if}
{/snippet}

<BottomSheet {open} onclose={() => ((formDirty = false), onclose?.())} onback={sheetBack} dirty={!!editing && formDirty} backAsks={!!editing && formStep <= 1} title={sheetTitle} class="pickersheet">
	{#if view}
		{#if editing}
			<div class="detail">
				<ExerciseForm bind:this={formEl} bind:step={formStep} exercise={editing.exercise} name={editing.name} kind={editing.kind} onsaved={saved} ondirty={(d) => (formDirty = d)} />
			</div>
		{:else if detail}
			{#key detail.key}
				{@const dfl = flagsOf(detail)}
				<div class="detail">
					<h3 class="dname">{detail.name}</h3>
					{#if dfl}<small class="flag dflag" class:avoid={dfl.avoid} title={dfl.title || dfl.text}>{#if dfl.avoid}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}<span>{dfl.text}</span></small>{/if}
					<ExerciseInfo ex={detail} />
					{#if oncreated && isOwn(detail, uid)}<button class="edit" onclick={() => ((formStep = 1), (editing = { exercise: detail }))}><Pencil aria-hidden="true" />Bearbeiten</button>{/if}
					<!-- Hauptaktion fest unten (wie die Leiste der Liste), damit Bild und Hilfetext sie nicht wegschieben. -->
					<div class="tl-sheet-foot pbar take">
						<button class="primary" onclick={() => { choose(detail); detail = null; }}>
							{multi ? (selected.includes(detail.key) ? 'Auswahl aufheben' : 'Auswählen') : 'Diese Übung nehmen'}
						</button>
					</div>
				</div>
			{/key}
		{:else if filtering}
			<div class="detail fview">
				<h3 class="tl-group-label">Muskelgruppe</h3>
				<div class="fchoices" role="radiogroup" aria-label="Muskelgruppe" use:radioGroup={{ follow: false }}>
					<Chip checked={!group} glow={false} onclick={() => (group = '')}>Alle</Chip>
					{#each MUSCLE_GROUPS as g (g.key)}<Chip checked={group === g.key} glow={false} onclick={() => (group = g.key)}>{g.label}</Chip>{/each}
				</div>
				<h3 class="tl-group-label">Art</h3>
				<div class="fchoices" role="radiogroup" aria-label="Art" use:radioGroup={{ follow: false }}>
					{#each KIND_FILTERS as f (f.key)}<Chip checked={kind === f.key} glow={false} onclick={() => (kind = f.key)}>{f.key ? f.label : 'Alle'}</Chip>{/each}
				</div>
				<h3 class="tl-group-label">Gerät</h3>
				<div class="fchoices" role="radiogroup" aria-label="Gerät" use:radioGroup={{ follow: false }}>
					<Chip checked={!gear} glow={false} onclick={() => (gear = '')}>Alle</Chip>
					{#each gearFilters as f (f.key)}<Chip checked={gear === f.key} glow={false} onclick={() => (gear = f.key)}>{f.label}</Chip>{/each}
				</div>
				{#if kind || group || gear}<button class="tl-textbtn freset" onclick={resetFilter}>Filter zurücksetzen</button>{/if}
				<div class="tl-sheet-foot pbar take">
					<button class="primary" onclick={showList}>{shownCount === 0 ? 'Keine Übung – zurück zur Liste' : shownCount === 1 ? '1 Übung zeigen' : `${shownCount} Übungen zeigen`}</button>
				</div>
			</div>
		{:else if suggesting}
			{@render homeSwitch()}
			<div class="suggest" data-swap-suggest>
				<p class="ssub">Gleiche Bewegung, ohne Gemiedenes, mit deinen Geräten</p>
				{#if view.back}
					<button class="backto" onclick={() => view.back.onclick()}><Undo2 aria-hidden="true" />Zurück zu {view.back.name}</button>
				{/if}
				<ul aria-label="Vorschläge">
					{#each view.suggestions.list as s (s.ex.key)}
						<li class="prow">
							<button class="pick" onclick={() => choose(s.ex)}>
								<ExerciseThumb ex={s.ex} size="sm" />
								<span class="txt">
									<b>{s.ex.name}</b>
									{#if gearLine(s.ex) || isOwn(s.ex, uid)}<small>{gearLine(s.ex)}{#if isOwn(s.ex, uid)}<span class="own">Eigene</span>{/if}</small>{/if}
									{#if lastText?.(s.ex.key)}<small class="lastline">Letztes Mal: {lastText(s.ex.key)}</small>{:else if lastText}<small class="lastline">Neu für dich</small>{/if}
									{#if s.flag}<small class="flag" title={s.flag.title || s.flag.text}><ShieldQuestionMark aria-hidden="true" /><span>{s.flag.text}</span></small>{/if}
								</span>
							</button>
							<button class="info" data-info={s.ex.key} aria-label="Anleitung: {s.ex.name}" onclick={() => (detail = s.ex)}><Info /></button>
						</li>
					{/each}
				</ul>
				<button class="secondary searchbtn" onclick={() => (searching = true)}><Search aria-hidden="true" />Andere Übung suchen</button>
			</div>
		{:else}
			{#if noSuggestion}
				<p class="ssub nosug" data-swap-none>Kein gleichwertiger Ersatz passend zu deinem Plan und deinen Geräten – such dir eine Übung aus.</p>
			{/if}
			{@render homeSwitch()}
			<div class="top">
				<input type="search" bind:value={query} placeholder="Übung suchen" aria-label="Übung suchen" enterkeyhint="search" autocomplete="off" />
				<button type="button" class="fbtn" class:on={filterParts.length > 0} aria-label="{filterParts.join(' · ') || 'Filter'}: Filter ändern" onclick={() => switchView(true)}><ListFilter aria-hidden="true" /><span>{filterParts.join(' · ') || 'Filter'}</span></button>
			</div>
			{#if view.back}
				<button class="backto" onclick={() => view.back.onclick()}><Undo2 aria-hidden="true" />Zurück zu {view.back.name}</button>
			{/if}
			{#if coachLocked}
				<p class="lockline" data-testid="picker-locked"><Lock aria-hidden="true" /><span>Markierungen für Einschränkungen fehlen – <a href="/einstellungen/sicherheit">entsperren</a></span></p>
			{/if}
			{#each sections as sec (sec.key)}
				<section class="psec" aria-label={sec.title}>
					<h3 class="sech">{sec.title}</h3>
					<ul>
						{#each sec.items as e (e.key)}
							{@const n = selected.indexOf(e.key)}
							{@const fl = flagsOf(e)}
							<li class="prow">
								<button class="pick" class:sel={n >= 0} aria-pressed={multi ? n >= 0 : undefined} onclick={() => choose(e)}>
									{#if multi}<span class="mark" aria-hidden="true">{#if n >= 0}<CircleCheck /><b class="ord">{n + 1}</b>{/if}</span>{/if}
									<ExerciseThumb ex={e} size="sm" />
									<span class="txt">
										<b>{e.name}</b>
										{#if gearLine(e) || isOwn(e, uid)}<small>{gearLine(e)}{#if isOwn(e, uid)}<span class="own">Eigene</span>{/if}</small>{/if}
										{#if lastText?.(e.key)}<small class="lastline">Letztes Mal: {lastText(e.key)}</small>{:else if lastText}<small class="lastline">Neu für dich</small>{/if}
										{#if fl}<small class="flag" class:avoid={fl.avoid} title={fl.title || fl.text}>{#if fl.avoid}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}<span>{fl.text}</span></small>{/if}
									</span>
								</button>
								<button class="info" data-info={e.key} aria-label="Anleitung: {e.name}" onclick={() => (detail = e)}><Info /></button>
							</li>
						{/each}
					</ul>
				</section>
			{:else}
				<!-- Leerzustand klein (R7): Icon, Satz, Aktion -->
				<EmptyState icon={SearchX} size="small" text={noMatchText(query, activeFilters)} class="none" data-testid="picker-leer">
					{#if hasFilter || (!query.trim() && kind)}<button class="secondary" onclick={() => { group = ''; gear = ''; if (!query.trim()) kind = ''; }}>Filter zurücksetzen</button>{/if}
					{#if oncreated && !selecting && query.trim()}<button class="create first" onclick={newExercise}><Plus aria-hidden="true" />„{query.trim()}“ als eigene Übung anlegen</button>{/if}
				</EmptyState>
			{/each}
			{#if oncreated && !selecting}<button class="create" onclick={newExercise}><Plus aria-hidden="true" />Eigene Übung anlegen</button>{/if}
			{#if multi}
				<div class="tl-sheet-foot pbar">
					{#if superset && !selecting && selected.length > 1}
						<label class="ss"><span>als Supersatz</span><input type="checkbox" role="switch" class="switch" bind:checked={asSuperset} /></label>
					{/if}
					{#if selecting}
						<button class="primary" onclick={confirm}>{confirmText(selected.length)}</button>
					{:else}
						<!-- D2 b (Animationen M2): leuchtet einmal, wenn der Knopf mit der ersten Auswahl bereit wird -->
						<button class="primary" disabled={!selected.length} use:glowWhen={{ on: selected.length > 0, ms: 700 }} onclick={confirm}>
							{selected.length ? `${selected.length} ${selected.length === 1 ? 'Übung' : 'Übungen'} hinzufügen` : 'Übungen auswählen'}
						</button>
					{/if}
				</div>
			{/if}
		{/if}
	{/if}
</BottomSheet>

<style>
	.suggest { display: grid; gap: 4px; }
	.home { display: flex; align-items: center; gap: 10px; min-height: 52px; font-size: var(--fs-lg); font-weight: 600; cursor: pointer; border-bottom: 1px solid var(--border); margin-bottom: 4px; }
	.home > :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.home span { flex: 1; display: grid; min-width: 0; }
	.home small { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); }
	.ssub { margin: 0 0 4px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.nosug { margin: 0 0 8px; line-height: 1.4; }
	.flag:not(.avoid) :global(svg) { color: var(--info-ink); }
	.searchbtn { gap: 8px; margin-top: 12px; }
	.searchbtn :global(svg) { width: 18px; height: 18px; }
	.lockline { display: flex; gap: 8px; align-items: center; margin: 8px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.lockline :global(svg) { width: 16px; height: 16px; flex: none; color: var(--icon); }
	.lockline a { color: var(--primary-ink); display: inline-flex; align-items: center; min-height: 44px; }
	:global(.pickersheet) { height: 88dvh; }
	.top { position: sticky; top: 0; z-index: 1; display: flex; gap: 8px; padding: 4px 0 8px; background: var(--card); }
	.top input { flex: 1; min-width: 0; }
	.fbtn { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: var(--control-h); max-width: 50%; }
	.fbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.fbtn.on { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-ink); box-shadow: inset 0 0 0 1px var(--primary); }
	.fbtn :global(svg) { width: 18px; height: 18px; flex: none; }
	.fview { gap: 0; }
	.fchoices { display: flex; flex-wrap: wrap; gap: 8px; }
	.fchoices :global(.tl-chip) { font-size: var(--fs-base); }
	.freset { justify-self: start; margin-top: 16px; }
	.backto { justify-content: flex-start; gap: 8px; min-height: 52px; color: var(--info-ink); }
	.backto :global(svg) { width: 18px; height: 18px; }
	.psec { display: grid; gap: 4px; }
	.sech { font: 600 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--muted-foreground); margin: 8px 0 0; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; }
	.prow { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--border); }
	.pick { flex: 1; min-width: 0; min-height: 56px; justify-content: flex-start; gap: 10px; text-align: left; padding: 6px 4px; border: 0; background: transparent; border-radius: var(--radius-control); }
	.pick[aria-pressed='true'] { background: transparent; color: inherit; }
	/* Gewählt getönt wie N7 (stack.md): --primary-soft, 2 px --primary (inset, nichts springt), Name in --primary-ink */
	.pick.sel { background: var(--primary-soft); box-shadow: inset 0 0 0 2px var(--primary); }
	.pick.sel .txt b { color: var(--primary-ink); }
	.mark { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--control-border); display: grid; place-items: center; position: relative; }
	.pick.sel .mark { border-color: transparent; color: var(--primary-ink); }
	.mark :global(svg) { width: 28px; height: 28px; }
	.ord { position: absolute; top: -6px; right: -8px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: var(--radius-control); background: var(--primary); color: var(--primary-foreground); font-size: var(--fs-xs); line-height: 18px; text-align: center; }
	.txt { display: grid; min-width: 0; gap: 1px; }
	.txt b { font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.txt small { font-size: var(--fs-sm); color: var(--muted-foreground); font-weight: 400; }
	.lastline { color: var(--info-ink) !important; }
	.flag { display: flex; align-items: flex-start; gap: 4px; min-width: 0; }
	.flag span { min-width: 0; overflow-wrap: anywhere; }
	.flag :global(svg) { width: 14px; height: 14px; flex: none; margin-top: 2px; }
	.flag.avoid :global(svg) { color: var(--destructive-ink); }
	.own { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: var(--radius-control); background: var(--muted); color: var(--foreground); font-size: var(--fs-xs); font-weight: 600; }
	.own:first-child { margin-left: 0; }
	.info { width: 44px; height: 44px; flex: none; padding: 0; border-radius: 50%; background: var(--muted); border: 0; }
	.info :global(svg) { width: 20px; height: 20px; }
	:global(.tl-empty.none) { margin: 8px 0; }
	.pbar { gap: 6px; margin-top: 4px; }
	.pbar button { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.ss { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; font-size: var(--fs-lg); font-weight: 600; cursor: pointer; }
	.detail { display: grid; gap: 10px; animation: page-in 200ms var(--ease-out); }
	.dname { margin: 0; font-size: var(--fs-3xl); }
	.take { margin-top: 6px; }
	.edit { gap: 8px; min-height: 48px; }
	.edit :global(svg), .create :global(svg) { width: 18px; height: 18px; }
	.create { gap: 8px; min-height: 52px; margin-top: 8px; border-style: dashed; background: transparent; text-align: left; }
	.create.first { border-style: solid; color: var(--primary-ink); }
	@keyframes page-in { from { transform: translateX(24px); opacity: 0; } }
	@keyframes fade-in { from { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) {
		.detail { animation-name: fade-in; }
	}
</style>
