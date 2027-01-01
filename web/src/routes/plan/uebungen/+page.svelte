<script>
	// Übungen (Katalog übersichtlicher, 18. 12. 2026): zwei Ansichten, Wahl je Gerät – „Übungen“ (Liste mit Bild,
	// Abschnitte je Muskelgruppe) und „Muskelgruppen“ (Kacheln, ein Tipp öffnet die Liste der Gruppe). Muskelgruppe,
	// Art und Gerät liegen hinter „Filter“ (Ebene 1 (10), der Knopf nennt die Wahl). Eigene Übungen stehen als erste
	// Gruppe mit Bearbeiten und Löschen (archivieren, mit Rückgängig); „Neu“ oben rechts legt eine an.
	import { routineLabel } from '$lib/routineName.js';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { pb } from '$lib/pb';
	import { failedText } from '$lib/safeSend';
	import { cachedCatalog, loadCatalog, routines, fromLegacy, cacheExerciseArchived } from '$lib/data';
	import { searchExercises, isOwn, KIND_FILTERS, archiveExercise, noMatchText } from '$lib/exercises';
	import { coach, exerciseFlag } from '$lib/coach';
	import { MUSCLE_GROUPS } from '$lib/muscles';
	import { GEAR_FILTERS, gearAvailable, ownGear, gearShortText } from '$lib/gear';
	import { exerciseSection, EX_SECTIONS, readExView, writeExView } from '$lib/exerciseSections';
	import { radioGroup } from '$lib/radioGroup';
	import { toaster } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import { listFlip, listIn, listOut } from '$lib/motion';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { openSheet, closeOpenSheet } from '$lib/leaveGuard.svelte';
	import ExerciseForm from '$lib/ExerciseForm.svelte';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import ExerciseThumb from '$lib/ExerciseThumb.svelte';
	import { cachedStatsData, knownEntries } from '$lib/stats';
	import UndoToast from '$lib/UndoToast.svelte';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import Skeleton from '$lib/Skeleton.svelte';
	import EmptyState from '$lib/EmptyState.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import List from '@lucide/svelte/icons/list';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import UserRound from '@lucide/svelte/icons/user-round';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import SearchX from '@lucide/svelte/icons/search-x';

	let catalog = $state(cachedCatalog());
	const toast = toaster();
	const uid = () => pb.authStore.record?.id || '';
	const active = $derived(catalog.exercises.filter((e) => !e.archived && (!e.user || isOwn(e, uid()))));
	let coachV = $state(coach.get());
	$effect(() => coach.on((v) => (coachV = v)));
	const flagOf = (e) => exerciseFlag(e, coachV);
	const avail = $derived(gearAvailable(coachV));
	const gearFilters = $derived(GEAR_FILTERS.filter((f) => f.key !== 'mine' || ownGear(coachV)));

	let view = $state(readExView());
	let query = $state('');
	let group = $state('');
	let kind = $state('');
	let gear = $state('');
	let filterOpen = $state(false);
	// Gewählte Kachel als flacher Verlaufseintrag: „Zurück“ (Knopf und Wischgeste) führt zu den Kacheln
	const tile = $derived(view === 'gruppen' ? page.state?.tile || '' : '');
	const typed = $derived(!!query.trim());

	const groupLabel = (k) => MUSCLE_GROUPS.find((g) => g.key === k)?.label;
	// Muskelgruppe filtert nur die Liste (in den Kacheln wählt die Kachel); die Art nur ohne Suchtext (L-S06)
	const groupOn = $derived(view === 'liste' && !tile);
	const filterParts = $derived([
		groupOn && groupLabel(group),
		!typed && KIND_FILTERS.find((f) => f.key && f.key === kind)?.label,
		gearFilters.find((f) => f.key === gear)?.label
	].filter(Boolean));
	// L-S06: mit Suchtext über alle Arten (und aus einer Kachel heraus über alle Gruppen), sortiert nach Treffer;
	// ist eine Art gewählt, stehen ihre Treffer oben und die übrigen unter „Weitere Übungen“
	const hits = $derived(searchExercises(active, { query, kind: typed ? '' : kind, group: groupOn ? group : '', gear, avail }));
	const shown = $derived(tile && !typed ? hits.filter((e) => exerciseSection(e, uid()) === tile) : hits);
	const kindLabel = $derived(KIND_FILTERS.find((f) => f.key && f.key === kind)?.label || '');
	const sections = $derived(typed
		? [
			{ key: 'treffer', label: kind ? kindLabel : 'Treffer', items: kind ? hits.filter((e) => e.kind === kind) : hits },
			{ key: 'weitere', label: 'Weitere Übungen', items: kind ? hits.filter((e) => e.kind !== kind) : [] }
		].filter((s) => s.items.length)
		: EX_SECTIONS.map((s) => ({ ...s, items: shown.filter((e) => exerciseSection(e, uid()) === s.key).sort((a, b) => a.name.localeCompare(b.name, 'de')) })).filter((s) => s.items.length));
	// Kacheln zählen mit Art und Gerät aus dem Filter, damit die Zahl zur Liste nach dem Tipp passt
	const tiles = $derived(EX_SECTIONS.map((s) => ({ ...s, count: hits.filter((e) => exerciseSection(e, uid()) === s.key).length })).filter((s) => s.count));
	const tileOf = (k) => EX_SECTIONS.find((s) => s.key === k);
	const listMode = $derived(view === 'liste' || !!tile || typed);
	let formDirty = $state(false);
	// Schritt im Formular „Neue Übung“: „Zurück“ zum vorigen Schritt steht im Sheet-Kopf (M-05, Landkarte 19. 12. 2026)
	let formStep = $state(1);
	let formEl = $state();

	/** Namen der Routinen, die die Übung verwenden. */
	function usedIn(key) {
		return routines(catalog.templates)
			.filter((r) => fromLegacy(r, 'a', catalog.exercises).blocks.some((b) => (b.items || []).some((it) => it.exercise === key)))
			.map((r) => routineLabel(r.name));
	}

	let editing = $state(null); // { exercise } oder { exercise: null } für neu
	// jedes Öffnen beginnt mit Schritt 1 (beim Öffnen gesetzt, nicht im Effekt: Gegenprüfung 19. 12. 2026)
	function openForm(v) {
		formStep = 1;
		formDirty = false;
		editing = v;
	}
	const keep = holder();
	const editView = $derived(keep(editing));
	let help = $state(null);

	let loadingCat = $state(true);
	const noCatalog = $derived(!active.length && !loadingCat);
	async function reload() {
		loadingCat = true;
		try {
			catalog = await loadCatalog();
		} catch { /* offline: Cache bleibt */ }
		loadingCat = false;
	}
	async function saved() {
		formDirty = false;
		editing = null;
		await reload();
	}
	const removing = new Set(); // Doppeltipp: ein zweites Löschen derselben Übung wartet nicht auf das erste, es entfällt
	async function remove(ex) {
		if (!navigator.onLine) return toast.show('Löschen geht nur mit Netz.');
		if (removing.has(ex.id)) return;
		removing.add(ex.id);
		try {
			await archiveExercise(ex, true);
			ex.archived = true;
			cacheExerciseArchived(ex.id, true);
			toast.show(`${ex.name} gelöscht`, async () => {
				try {
					await archiveExercise(ex, false);
					ex.archived = false;
					cacheExerciseArchived(ex.id, false);
				} catch (e) {
					toast.show(failedText('nicht wiederhergestellt', e));
				}
			});
		} catch (e) {
			toast.show(failedText('nicht gelöscht', e));
		} finally {
			removing.delete(ex.id);
		}
	}
	function setView(v) {
		writeExView(v);
	}
	function openTile(k) {
		tilesY = window.scrollY;
		goto('', { shallow: true, state: { tile: k } });
	}
	// Gruppe beginnt oben, „Zurück“ führt an dieselbe Stelle der Kacheln (SvelteKit 3 stellt sie bei `shallow` nicht wieder her)
	let tilesY = 0, tileOpen = false, lastTile = '';
	$effect(() => {
		if (!!tile === tileOpen) return;
		// „Zurück“ bei offenem Sheet schließt auch hier nur das Sheet: Flache Schritte meldet SvelteKit `beforeNavigate` nicht
		if (tileOpen && !page.state?.tile && openSheet()?.dataset.state === 'open') {
			goto('', { shallow: true, state: { tile: lastTile } }).then(closeOpenSheet);
			return;
		}
		lastTile = tile;
		tileOpen = !!tile;
		window.scrollTo(0, tileOpen ? 0 : tilesY);
	});
	function resetFilter() {
		group = '';
		kind = '';
		gear = '';
	}

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		reload();
		return () => toast.clear();
	});
</script>

{#snippet flagLine(e)}
	{@const fl = flagOf(e)}
	{#if fl}<small class="flag" class:avoid={fl.tone === 'avoid'} title={fl.title || fl.text}>{#if fl.tone === 'avoid'}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}<span>{fl.text}</span></small>{/if}
{/snippet}

{#snippet newButton()}
	<button class="tl-textbtn newbtn" aria-haspopup="dialog" aria-label="Neu: eigene Übung anlegen" onclick={() => openForm({ exercise: null })}><Plus aria-hidden="true" />Neu</button>
{/snippet}

<main>
	<PageHeader title={tile ? tileOf(tile)?.label : 'Übungen'} back={tile ? () => history.back() : '/plan'} backLabel={tile ? 'Zurück zu den Muskelgruppen' : 'Zurück zum Plan'} class="phead" action={newButton} />

	{#if !active.length}
		{#if loadingCat}<Skeleton kind="list" rows={5} label="Übungen werden geladen …" testid="uebungen-skeleton" />{/if}
		{#if noCatalog}
			<EmptyState icon={SearchX} size="small" text="Katalog noch nicht geladen. Er braucht einmal Netz." class="none" data-testid="uebungen-leer">
				<button class="secondary" onclick={reload}>Erneut versuchen</button>
			</EmptyState>
		{/if}
	{:else}
	<div class="tools">
		<div class="bar">
			<input type="search" class="search" data-unsaved={query.trim() ? '' : undefined} bind:value={query} placeholder="Übung suchen" aria-label="Übung suchen" enterkeyhint="search" autocomplete="off" />
			<button type="button" class="fbtn" class:on={filterParts.length > 0} aria-haspopup="dialog" aria-label="{filterParts.join(' · ') || 'Filter'}: Filter ändern" onclick={() => (filterOpen = true)}><ListFilter aria-hidden="true" /><span>{filterParts.join(' · ') || 'Filter'}</span></button>
		</div>
		{#if !tile}
			<Segment options={[{ key: 'liste', label: 'Übungen', icon: List }, { key: 'gruppen', label: 'Muskelgruppen', icon: LayoutGrid }]} bind:value={view} label="Ansicht" size="sm" class="vseg" onchange={setView} />
		{/if}
	</div>

	{#if listMode}
		{#each sections as s (s.key)}
			<section aria-labelledby="sec-{s.key}">
				{#if !tile || typed}<h2 class="tl-group-label sech" id="sec-{s.key}" aria-label="{s.label}: {s.items.length} {s.items.length === 1 ? 'Übung' : 'Übungen'}">{s.label}<span aria-hidden="true">{s.items.length}</span></h2>{:else}<h2 class="sr-only" id="sec-{s.key}">{s.label}</h2>{/if}
				<ul class="list card" data-testid={s.key === 'weitere' ? 'uebungen-weitere' : undefined}>
					{#if s.key === 'eigene'}
						{#each s.items as e (e.id)}
							{@const used = usedIn(e.key)}
							{@const fl = flagOf(e)}
							<li class="orow" in:listIn out:listOut animate:listFlip>
								<button class="row" onclick={() => (help = e)} aria-label="{e.name}: Anleitung{fl ? ` – ${fl.text}` : ''}">
									<ExerciseThumb ex={e} />
									<span class="txt"><b>{e.name}</b>{#if gearShortText(e)}<small>{gearShortText(e)}</small>{/if}{#if used.length}<small class="used">Wird in {used.join(', ')} verwendet – bleibt dort, bis du sie tauschst.</small>{/if}{@render flagLine(e)}</span>
								</button>
								<button class="ib" aria-label="{e.name} bearbeiten" onclick={() => openForm({ exercise: e })}><Pencil aria-hidden="true" /></button>
								<button class="ib del" aria-label="{e.name} löschen" onclick={() => remove(e)}><Trash aria-hidden="true" /></button>
							</li>
						{/each}
					{:else}
						{#each s.items as e (e.id || e.key)}
							{@const fl = flagOf(e)}
							<li>
								<button class="row" onclick={() => (help = e)} aria-label="{e.name}: Anleitung{fl ? ` – ${fl.text}` : ''}">
									<ExerciseThumb ex={e} />
									<span class="txt"><b>{e.name}</b>{#if gearShortText(e)}<small>{gearShortText(e)}</small>{/if}{@render flagLine(e)}</span>
									<ChevronRight class="chev" aria-hidden="true" />
								</button>
							</li>
						{/each}
					{/if}
				</ul>
			</section>
		{:else}
			<EmptyState icon={SearchX} size="small" text={noMatchText(query, filterParts)} class="none" data-testid="uebungen-leer">
				{#if filterParts.length}<button class="secondary" onclick={resetFilter}>Filter zurücksetzen</button>{/if}
				{#if typed}
					<button class="secondary gap-2" onclick={() => openForm({ exercise: null, name: query.trim(), kind: kind || 'kraft' })}><Plus aria-hidden="true" />„{query.trim()}“ als eigene Übung anlegen</button>
				{/if}
			</EmptyState>
		{/each}
	{:else}
		<ul class="tiles" aria-label="Muskelgruppen">
			{#each tiles as t (t.key)}
				<li>
					<button class="tile card" onclick={() => openTile(t.key)} aria-label="{t.label}: {t.count} {t.count === 1 ? 'Übung' : 'Übungen'}">
						{#if t.key === 'eigene'}<span class="tile-ic"><UserRound aria-hidden="true" /></span>{:else}<ExerciseThumb ex={{ key: t.rep }} at={t.frame || 0} size="lg" class="tile-img" />{/if}
						<span class="tile-txt"><b>{t.label}</b><small>{t.count} {t.count === 1 ? 'Übung' : 'Übungen'}</small></span>
					</button>
				</li>
			{/each}
		</ul>
		<p class="credit">Bilder mit Urheber und Lizenz: <a href="/einstellungen/bildnachweise">Bildnachweise</a></p>
	{/if}
	{/if}
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<BottomSheet open={filterOpen} onclose={() => (filterOpen = false)} title="Filter">
	<div class="fsheet">
		{#if groupOn}
			<h3 class="tl-group-label">Muskelgruppe</h3>
			<div class="fchoices" role="radiogroup" aria-label="Muskelgruppe" use:radioGroup={{ follow: false }}>
				<Chip checked={!group} glow={false} onclick={() => (group = '')}>Alle</Chip>
				{#each MUSCLE_GROUPS as g (g.key)}<Chip checked={group === g.key} glow={false} onclick={() => (group = g.key)}>{g.label}</Chip>{/each}
			</div>
		{/if}
		<h3 class="tl-group-label">Art</h3>
		<div class="fchoices" role="radiogroup" aria-label="Art" use:radioGroup={{ follow: false }}>
			{#each KIND_FILTERS as f (f.key)}<Chip checked={kind === f.key} glow={false} onclick={() => (kind = f.key)}>{f.key ? f.label : 'Alle'}</Chip>{/each}
		</div>
		<h3 class="tl-group-label">Gerät</h3>
		<div class="fchoices" role="radiogroup" aria-label="Gerät" use:radioGroup={{ follow: false }}>
			<Chip checked={!gear} glow={false} onclick={() => (gear = '')}>Alle</Chip>
			{#each gearFilters as f (f.key)}<Chip checked={gear === f.key} glow={false} onclick={() => (gear = f.key)}>{f.label}</Chip>{/each}
		</div>
		{#if filterParts.length}<button class="tl-textbtn freset" onclick={resetFilter}>Filter zurücksetzen</button>{/if}
	</div>
</BottomSheet>

<BottomSheet open={!!editing} onclose={() => ((editing = null), (formDirty = false), (formStep = 1))} dirty={formDirty} onback={!editView?.exercise && formStep > 1 ? () => formEl?.prev() : undefined} title={editView?.exercise ? 'Übung bearbeiten' : 'Neue Übung'}>
	{#if editView}
		{#key editView}
			<ExerciseForm bind:this={formEl} bind:step={formStep} exercise={editView.exercise} name={editView.name || ''} kind={editView.kind || 'kraft'} onsaved={saved} ondirty={(d) => (formDirty = d)} />
		{/key}
	{/if}
</BottomSheet>

<ExerciseSheet ex={help} history={() => knownEntries(cachedStatsData(), catalog)} onclose={() => (help = null)} />

<style>
	.newbtn { gap: 4px; }
	.newbtn :global(svg) { width: 20px; height: 20px; }
	.tools { display: grid; gap: 10px; margin-top: 12px; }
	.bar { display: flex; gap: 8px; }
	.search { flex: 1; min-width: 0; }
	.fbtn { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: var(--control-h); max-width: 55%; }
	.fbtn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.fbtn.on { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-ink); box-shadow: inset 0 0 0 1px var(--primary); }
	.fbtn :global(svg) { width: 18px; height: 18px; flex: none; }
	section { display: grid; }
	.sech { display: flex; justify-content: space-between; }
	.sech span { font-weight: 600; letter-spacing: 0; }
	section:first-of-type .sech { margin-top: var(--section-gap); }
	.list { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.list li + li { border-top: 1px solid var(--border); }
	.row { flex: 1; min-width: 0; width: 100%; min-height: 80px; justify-content: flex-start; gap: 12px; padding: 8px 12px 8px 8px; border: 0; border-radius: 0; background: transparent; text-align: left; font-weight: 400; }
	.orow { display: flex; align-items: center; padding-right: 6px; }
	.txt { flex: 1; display: grid; gap: 2px; min-width: 0; line-height: 1.3; }
	.txt b { font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.txt small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.txt .used { color: var(--foreground); }
	.row :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.flag { display: flex; align-items: flex-start; gap: 4px; min-width: 0; font-weight: 600; }
	.flag span { min-width: 0; overflow-wrap: anywhere; color: var(--info-ink); }
	.flag :global(svg) { width: 16px; height: 16px; flex: none; margin-top: 1px; color: var(--info-ink); }
	.flag.avoid span, .flag.avoid :global(svg) { color: var(--destructive-ink); }
	.ib { flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: var(--muted-foreground); }
	.ib :global(svg) { width: 20px; height: 20px; }
	.del { color: var(--destructive-ink); }
	.tiles { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
	.tile { width: 100%; height: 100%; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; justify-content: stretch; align-content: stretch; align-items: stretch; justify-items: stretch; gap: 0; overflow: hidden; text-align: left; font-weight: 400; }
	.tile :global(.tile-img .img) { inset: 10px; }
	.tile-ic { height: 128px; display: grid; place-items: center; background: var(--muted); color: var(--icon); }
	.tile-ic :global(svg) { width: 36px; height: 36px; }
	.tile-txt { display: grid; align-content: start; gap: 2px; padding: 10px 12px 12px; }
	.tile-txt b { font-size: var(--fs-lg); font-weight: 700; }
	.tile-txt small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.credit { margin: 12px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.fsheet { display: grid; }
	.fsheet .tl-group-label:first-child { margin-top: 4px; }
	.fchoices { display: flex; flex-wrap: wrap; gap: 8px; }
	.fchoices :global(.tl-chip) { font-size: var(--fs-base); }
	.freset { justify-self: start; margin-top: 16px; }
	:global(.tl-empty.none) { margin: 16px 0; }
	@media (hover: hover) and (pointer: fine) {
		.row:hover, .tile:hover { background: var(--muted); }
	}
	@media (min-width: 1024px) {
		.list { display: grid; grid-template-columns: 1fr 1fr; }
		.list li + li { border-top: 0; }
		.list li { border-bottom: 1px solid var(--border); }
		.list li:nth-child(odd) { border-right: 1px solid var(--border); }
	}
</style>
