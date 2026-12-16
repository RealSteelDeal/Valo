<script>
	// Übungs-Picker als Bottom-Sheet. Modi: „add“ (Übungen hinzufügen, Mehrfachauswahl in Reihenfolge),
	// „replace“ (Übung tauschen, Einzelauswahl), „swap“ (Tauschen in der Einheit: erst höchstens drei
	// Vorschläge `suggestions` unter „Statt <Übung>“, „Andere Übung suchen“ wechselt im selben Sheet zum Katalog mit Alternativen
	// zuerst; ohne Vorschläge gleich der Katalog; Verschlanken V19 b, N23),
	// „select“ (Liste auswählen mit Vorauswahl `initial`, auch leer bestätigen; z. B. fehlende Geräte im Trainingsprofil).
	// Suche über Name, Hinweis, Muskelgruppen und Ausrüstung; Filter nach Art, Muskelgruppe und Gerät; Details im selben Sheet.
	import EmptyState from './EmptyState.svelte';
	import SearchX from '@lucide/svelte/icons/search-x';
	import { glowWhen } from './motion.js';
	import BottomSheet from './BottomSheet.svelte';
	import ExerciseInfo from './ExerciseInfo.svelte';
	import ExerciseForm from './ExerciseForm.svelte';
	import { pickerSections, KIND_FILTERS, isOwn, exerciseMetaParts, noMatchText } from './exercises.js';
	import { MUSCLE_GROUPS } from './muscles.js';
	import { GEAR_FILTERS, gearAvailable, ownGear, gearOk } from './gear.js';
	import { holder } from './gesture.js';
	import Lock from '@lucide/svelte/icons/lock';
	import { coach, exerciseFlag } from './coach.js';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import Info from '@lucide/svelte/icons/info';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Search from '@lucide/svelte/icons/search';
	import Chip from '$lib/Chip.svelte';
	import X from '@lucide/svelte/icons/x';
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
		confirmLabel = null, // Modus select: (n) => „Übernehmen (n)“
		gearProfile = null, // { equipment, gear } aus einem offenen Formular (Trainingsprofil) statt des gespeicherten Stands
		home = null, // Modus swap in der Einheit (L-E39): Schalter „Heute ohne Studio“ (bool), null = kein Schalter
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
	const suggesting = $derived(view?.mode === 'swap' && !searching && !coachLocked && !!view.suggestions?.list?.length);
	// Tauschen ohne Vorschlag: ein Satz, warum gleich die Suche kommt (gesperrt sagt es der Hinweis zum Entsperren)
	const noSuggestion = $derived(view?.mode === 'swap' && !coachLocked && !view.suggestions?.list?.length);
	// „Meine Geräte“ nur, wenn das Profil „Kleines Studio“ oder „Zuhause“ sagt; keine Vorauswahl
	const gearCoach = $derived(gearProfile ? { ...coachV, ...gearProfile } : coachV);
	const gearFilters = $derived(GEAR_FILTERS.filter((f) => f.key !== 'mine' || ownGear(gearCoach)));
	const avail = $derived(gearAvailable(gearCoach));
	// L-E39: „Heute ohne Studio“ zeigt Vorschläge und Suche nur mit Ausrüstung für daheim
	const pool = $derived(home && homeAvail ? exercises.filter((e) => gearOk(e, homeAvail)) : exercises);
	// L-S06: Mit Suchtext über alle Arten; die vorgewählte Art steht oben als „Passt zum Block“
	const kindLabel = (k) => KIND_FILTERS.find((f) => f.key === k)?.label || '';
	const sections = $derived(pickerSections(pool, { query, kind, group, gear, avail, uid, recent, swap: view?.mode === 'swap' ? view.swap : null, exclude, fitTitle: kind && kind === startKind ? 'Passt zum Block' : kindLabel(kind) }));
	const activeFilters = $derived([MUSCLE_GROUPS.find((g) => g.key === group)?.label, gearFilters.find((f) => f.key === gear)?.label].filter(Boolean));
	const hasFilter = $derived(!!(group || gear));
	const flagsOf = (e) => {
		const f = exerciseFlag(e, coachV);
		return f && { avoid: f.tone === 'avoid', text: f.text, title: f.title };
	};
	// Teile der Meta-Zeile (gemeinsam mit dem Katalog unter /plan/uebungen, Korrektur B8)
	const metaParts = exerciseMetaParts;

	function choose(e) {
		if (!multi) return onpick?.([e.key], {});
		const i = selected.indexOf(e.key);
		selected = i >= 0 ? selected.filter((k) => k !== e.key) : [...selected, e.key];
	}
	function newExercise() {
		editing = { exercise: null, name: query.trim(), kind: kind || startKind || 'kraft' };
	}
	async function saved(rec) {
		const isNew = !editing?.exercise;
		await oncreated?.(rec);
		editing = null;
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
	{#if view?.mode === 'swap' && home != null}
		<label class="home"><House aria-hidden="true" /><span>Heute ohne Studio<small>{home ? 'Nur Übungen mit Geräten für daheim' : 'Alle Geräte'}</small></span><input type="checkbox" role="switch" class="switch" checked={home} onchange={(e) => onhome?.(e.currentTarget.checked)} /></label>
	{/if}
{/snippet}

<BottomSheet {open} onclose={() => onclose?.()} title={sheetTitle} class="pickersheet">
	{#if view}
		{#if editing}
			<div class="detail">
				<button class="backrow" onclick={() => (editing = null)}><ChevronLeft aria-hidden="true" />Zurück zur Liste</button>
				<ExerciseForm exercise={editing.exercise} name={editing.name} kind={editing.kind} onsaved={saved} />
			</div>
		{:else if detail}
			{#key detail.key}
				<div class="detail">
					<button class="backrow" onclick={() => (detail = null)}><ChevronLeft aria-hidden="true" />Zurück zur Liste</button>
					<h3 class="dname">{detail.name}</h3>
					<ExerciseInfo ex={detail} />
					{#if oncreated && isOwn(detail, uid)}<button class="edit" onclick={() => (editing = { exercise: detail })}><Pencil aria-hidden="true" />Bearbeiten</button>{/if}
					<!-- Hauptaktion fest unten (wie die Leiste der Liste), damit Bild und Hilfetext sie nicht wegschieben. -->
					<div class="pbar take">
						<button class="primary" onclick={() => { choose(detail); detail = null; }}>
							{multi ? (selected.includes(detail.key) ? 'Auswahl aufheben' : 'Auswählen') : 'Diese Übung nehmen'}
						</button>
					</div>
				</div>
			{/key}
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
								<span class="txt">
									<b>{s.ex.name}</b>
									<small>{#each metaParts(s.ex) as m, mi (mi)}{#if mi}{' · '}{/if}<span class="mp">{m}</span>{/each}{#if isOwn(s.ex, uid)}<span class="own">Eigene</span>{/if}</small>
									{#if lastText?.(s.ex.key)}<small class="lastline">Letztes Mal: {lastText(s.ex.key)}</small>{:else if lastText}<small class="lastline">Neu für dich</small>{/if}
									{#if s.flag}<small class="flag" title={s.flag.title || s.flag.text}><ShieldQuestionMark aria-hidden="true" /><span>{s.flag.text}</span></small>{/if}
								</span>
							</button>
							<button class="info" aria-label="Details zu {s.ex.name}" onclick={() => (detail = s.ex)}><Info /></button>
						</li>
					{/each}
				</ul>
				<button class="secondary searchbtn" onclick={() => (searching = true)}><Search aria-hidden="true" />Andere Übung suchen</button>
			</div>
		{:else}
			{#if view.mode === 'swap' && !coachLocked && view.suggestions?.list?.length}
				<button class="backrow tosug" onclick={() => (searching = false)}><ChevronLeft aria-hidden="true" />Zurück zu den Vorschlägen</button>
			{:else if noSuggestion}
				<p class="ssub nosug" data-swap-none>Kein gleichwertiger Ersatz passend zu deinem Plan und deinen Geräten – such dir eine Übung aus.</p>
			{/if}
			{@render homeSwitch()}
			<div class="top">
				<input type="search" bind:value={query} placeholder="Übung suchen" aria-label="Übung suchen" enterkeyhint="search" autocomplete="off" />
				<!-- L-S06: die vorgewählte Art steht vorn mit ×, daneben „Alle Arten“; ein Tipp löst sie -->
				<div class="chips" role="group" aria-label="Art">
					{#if kind}<Chip class="chip kindon" pressed onclick={() => (kind = '')} label="{kindLabel(kind)} – Filter Art entfernen">{kindLabel(kind)}<X class="chipx" aria-hidden="true" /></Chip>{/if}
					{#each KIND_FILTERS.filter((f) => f.key !== kind) as f (f.key)}
						<Chip class="chip" pressed={kind === f.key} onclick={() => (kind = f.key)}>{f.label}</Chip>
					{/each}
				</div>
				<div class="chips" role="group" aria-label="Muskelgruppe">
					{#each MUSCLE_GROUPS as g (g.key)}
						<Chip class="chip" pressed={group === g.key} onclick={() => (group = group === g.key ? '' : g.key)}>{g.label}</Chip>
					{/each}
				</div>
				<div class="chips" role="group" aria-label="Gerät">
					{#each gearFilters as f (f.key)}
						<Chip class="chip" pressed={gear === f.key} onclick={() => (gear = gear === f.key ? '' : f.key)}>{f.label}</Chip>
					{/each}
				</div>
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
									<span class="txt">
										<b>{e.name}</b>
										<small>{#each metaParts(e) as m, mi (mi)}{#if mi}{' · '}{/if}<span class="mp">{m}</span>{/each}{#if isOwn(e, uid)}<span class="own">Eigene</span>{/if}</small>
										{#if lastText?.(e.key)}<small class="lastline">Letztes Mal: {lastText(e.key)}</small>{:else if lastText}<small class="lastline">Neu für dich</small>{/if}
										{#if fl}<small class="flag" class:avoid={fl.avoid} title={fl.title || fl.text}>{#if fl.avoid}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}<span>{fl.text}</span></small>{/if}
									</span>
								</button>
								<button class="info" aria-label="Details zu {e.name}" onclick={() => (detail = e)}><Info /></button>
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
				<div class="pbar">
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
	.home { display: flex; align-items: center; gap: 10px; min-height: 52px; font-size: var(--fs-lg); font-weight: 600; cursor: pointer; border-bottom: 1px solid var(--line); margin-bottom: 4px; }
	.home > :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.home span { flex: 1; display: grid; min-width: 0; }
	.home small { font-size: var(--fs-sm); font-weight: 400; color: var(--mute); }
	.chips :global(.chipx) { width: 14px; height: 14px; margin-left: 4px; }
	.ssub { margin: 0 0 4px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.nosug { margin: 0 0 8px; line-height: 1.4; }
	.flag:not(.avoid) :global(svg) { color: var(--info-ink); }
	.searchbtn { gap: 8px; margin-top: 12px; }
	.searchbtn :global(svg) { width: 18px; height: 18px; }
	.tosug { min-height: 44px; }
	.lockline { display: flex; gap: 8px; align-items: center; margin: 8px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.lockline :global(svg) { width: 16px; height: 16px; flex: none; color: var(--icon); }
	.lockline a { color: var(--primary-ink); display: inline-flex; align-items: center; min-height: 44px; }
	:global(.pickersheet) { height: 88dvh; }
	.top { position: sticky; top: 0; z-index: 1; display: grid; gap: 2px; padding: 4px 0; background: var(--card); }
	.top input { width: 100%; }
	.chips { display: flex; gap: 6px; overflow-x: auto; touch-action: pan-x; scrollbar-width: none; margin: 0 -20px; padding: 0 20px; }
	.chips::-webkit-scrollbar { display: none; }
	.chips :global(.chip) { flex: none; padding: 0 12px; font-size: var(--fs-md); white-space: nowrap; }
	.backto { justify-content: flex-start; gap: 8px; min-height: 52px; color: var(--info-ink); }
	.backto :global(svg) { width: 18px; height: 18px; }
	.psec { display: grid; gap: 4px; }
	.sech { font: 600 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 8px 0 0; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; }
	.prow { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--line); }
	.pick { flex: 1; min-width: 0; min-height: 56px; justify-content: flex-start; gap: 10px; text-align: left; padding: 6px 4px; border: 0; background: transparent; border-radius: var(--radius-control); }
	.pick[aria-pressed='true'] { background: transparent; color: inherit; }
	.pick.sel { background: var(--soft); }
	.mark { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--control-border); display: grid; place-items: center; position: relative; }
	.pick.sel .mark { border-color: transparent; color: var(--primary-ink); }
	.mark :global(svg) { width: 28px; height: 28px; }
	.ord { position: absolute; top: -6px; right: -8px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: var(--radius-control); background: var(--primary); color: var(--primary-foreground); font-size: var(--fs-xs); line-height: 18px; text-align: center; }
	.txt { display: grid; min-width: 0; gap: 1px; }
	.txt b { font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.txt small { font-size: var(--fs-sm); color: var(--mute); font-weight: 400; }
	.mp { white-space: nowrap; }
	.lastline { color: var(--info-ink) !important; }
	.flag { display: flex; align-items: flex-start; gap: 4px; min-width: 0; }
	.flag span { min-width: 0; overflow-wrap: anywhere; }
	.flag :global(svg) { width: 14px; height: 14px; flex: none; margin-top: 2px; }
	.flag.avoid :global(svg) { color: var(--destructive-ink); }
	.own { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: var(--radius-control); background: var(--soft); color: var(--ink); font-size: var(--fs-xs); font-weight: 600; }
	.info { width: 44px; height: 44px; flex: none; padding: 0; border-radius: 50%; background: var(--soft); border: 0; }
	.info :global(svg) { width: 20px; height: 20px; }
	:global(.tl-empty.none) { margin: 8px 0; }
	.pbar { position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); z-index: 1; display: grid; gap: 6px; margin: 4px -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom)); background: var(--card); border-top: 1px solid var(--line); }
	.pbar button { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.ss { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; font-size: var(--fs-lg); font-weight: 600; cursor: pointer; }
	.detail { display: grid; gap: 10px; animation: page-in 200ms var(--ease-out); }
	.dname { margin: 0; font-size: var(--fs-3xl); }
	.backrow { justify-content: flex-start; gap: 6px; width: fit-content; background: transparent; border: 0; padding: 0 8px 0 0; color: var(--info-ink); }
	.backrow :global(svg) { width: 20px; height: 20px; }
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
