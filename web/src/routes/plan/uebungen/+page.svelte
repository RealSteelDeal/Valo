<script>
	// Übungen verwalten: eigene Übungen anlegen, ändern, löschen (archivieren, mit Rückgängig);
	// der Katalog ist nur zum Nachschlagen (Suche, Filter, Hilfe).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { failedText } from '$lib/safeSend';
	import { cachedCatalog, loadCatalog, routines, fromLegacy } from '$lib/data';
	import { searchExercises, isOwn, KIND_FILTERS, archiveExercise, exerciseMetaParts, noMatchText } from '$lib/exercises';
	import { coach, exerciseFlag } from '$lib/coach';
	import { MUSCLE_GROUPS } from '$lib/muscles';
	import { toaster } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import { listFlip, listIn, listOut } from '$lib/motion';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ExerciseForm from '$lib/ExerciseForm.svelte';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import { cachedStatsData, knownEntries } from '$lib/stats';
	import UndoToast from '$lib/UndoToast.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Info from '@lucide/svelte/icons/info';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import UserRound from '@lucide/svelte/icons/user-round';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Chip from '$lib/Chip.svelte';
	import EmptyState from '$lib/EmptyState.svelte';
	import SearchX from '@lucide/svelte/icons/search-x';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';

	let catalog = $state(cachedCatalog());
	const toast = toaster();
	const uid = () => pb.authStore.record?.id || '';
	const mine = $derived(catalog.exercises.filter((e) => isOwn(e, uid()) && !e.archived).sort((a, b) => a.name.localeCompare(b.name, 'de')));
	let query = $state('');
	let kind = $state('');
	let group = $state('');
	// L-S06: mit Suchtext über alle Arten; Treffer der gewählten Art zuerst, die übrigen unter „Weitere Übungen“
	const typed = $derived(!!query.trim());
	const hits = $derived(searchExercises(catalog.exercises.filter((e) => !e.user), { query, kind: typed ? '' : kind, group }));
	const found = $derived(typed && kind ? hits.filter((e) => e.kind === kind) : hits);
	const others = $derived(typed && kind ? hits.filter((e) => e.kind !== kind) : []);
	// Meta-Zeile und Markierung wie im Picker (Korrektur B8): Muskeln · Gerät · Erfassung, „Meiden“/„Klären“ nie verstecken
	let coachV = $state(coach.get());
	$effect(() => coach.on((v) => (coachV = v)));
	const flagOf = (e) => exerciseFlag(e, coachV);

	/** Namen der Routinen, die die Übung verwenden. */
	function usedIn(key) {
		return routines(catalog.templates)
			.filter((r) => fromLegacy(r, 'a', catalog.exercises).blocks.some((b) => (b.items || []).some((it) => it.exercise === key)))
			.map((r) => r.name);
	}

	let editing = $state(null); // { exercise } oder { exercise: null } für neu
	const keep = holder();
	const editView = $derived(keep(editing));
	let help = $state(null);

	async function reload() {
		try {
			catalog = await loadCatalog();
		} catch { /* offline: Cache bleibt */ }
	}
	async function saved() {
		editing = null;
		await reload();
	}
	async function remove(ex) {
		if (!navigator.onLine) return toast.show('Löschen geht nur mit Netz.');
		try {
			await archiveExercise(ex, true);
			ex.archived = true;
			toast.show(`${ex.name} gelöscht`, async () => {
				try {
					await archiveExercise(ex, false);
					ex.archived = false;
				} catch (e) {
					toast.show(failedText('nicht wiederhergestellt', e));
				}
			});
		} catch (e) {
			toast.show(failedText('nicht gelöscht', e));
		}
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

{#snippet metaLine(e)}{#each exerciseMetaParts(e) as m, mi (mi)}{#if mi}{' · '}{/if}<span class="mp">{m}</span>{/each}{/snippet}
{#snippet flagLine(e)}
	{@const fl = flagOf(e)}
	{#if fl}<small class="flag" class:avoid={fl.tone === 'avoid'} title={fl.title || fl.text}>{#if fl.tone === 'avoid'}<ShieldExclamationPoint aria-hidden="true" />{:else}<ShieldQuestionMark aria-hidden="true" />{/if}<span>{fl.text}</span></small>{/if}
{/snippet}

<main>
	<PageHeader title="Übungen" back="/plan" backLabel="Zurück zum Plan" sub="Eigene Übungen und Katalog" class="phead" />

	<section aria-labelledby="own-h">
		<SectionTitle icon={UserRound} title="Eigene Übungen" id="own-h" />
		{#if mine.length}
			<ul class="list card">
				{#each mine as e (e.id)}
					{@const used = usedIn(e.key)}
					<!-- A2 c: gelöschte Zeile gleitet nach links hinaus, dann schließt sich die Lücke; Rückgängig fügt sie wieder ein -->
					<li class="orow" in:listIn out:listOut animate:listFlip>
						<span class="txt">
							<b>{e.name}</b>
							<small>{@render metaLine(e)}</small>
							{@render flagLine(e)}
							{#if used.length}<small class="used">Wird in {used.join(', ')} verwendet – bleibt dort, bis du sie tauschst.</small>{/if}
						</span>
						<button class="ib" aria-label="{e.name} bearbeiten" onclick={() => (editing = { exercise: e })}><Pencil aria-hidden="true" /></button>
						<button class="ib del" aria-label="{e.name} löschen" onclick={() => remove(e)}><Trash aria-hidden="true" /></button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mute">Fehlt dir eine Übung im Katalog? Leg sie an.</p>
		{/if}
		<button class="newx" onclick={() => (editing = { exercise: null })}><Plus aria-hidden="true" />Neue Übung</button>
	</section>

	<section aria-labelledby="cat-h">
		<SectionTitle icon={BookOpen} title="Katalog" id="cat-h" />
		<input type="search" class="search" data-unsaved={query.trim() ? '' : undefined} bind:value={query} placeholder="Übung suchen" aria-label="Übung im Katalog suchen" enterkeyhint="search" autocomplete="off" />
		<div class="chips" role="group" aria-label="Art">
			{#each KIND_FILTERS as f (f.key)}
				<Chip class="chip" pressed={kind === f.key} onclick={() => (kind = f.key)}>{f.label}</Chip>
			{/each}
		</div>
		<div class="chips" role="group" aria-label="Muskelgruppe">
			{#each MUSCLE_GROUPS as g (g.key)}
				<Chip class="chip" pressed={group === g.key} onclick={() => (group = group === g.key ? '' : g.key)}>{g.label}</Chip>
			{/each}
		</div>
		{#snippet catRows(list)}
			{#each list as e (e.id || e.key)}
				{@const fl = flagOf(e)}
				<li>
					<button class="crow" onclick={() => (help = e)} aria-label="{e.name}: Hilfe{fl ? ` – ${fl.text}` : ''}">
						<span class="txt"><b>{e.name}</b><small>{@render metaLine(e)}</small>{@render flagLine(e)}</span>
						<Info class="ii" aria-hidden="true" />
					</button>
				</li>
			{/each}
		{/snippet}
		{#if found.length || others.length}{#if found.length}<ul class="list card">
			{@render catRows(found)}
		</ul>{/if}
		{#if others.length}<h3 class="more-h">Weitere Übungen</h3><ul class="list card" data-testid="uebungen-weitere">
			{@render catRows(others)}
		</ul>{/if}{:else}
			<!-- Leerzustand klein wie in der Übungsauswahl (S22): Satz und Aktion -->
			<EmptyState icon={SearchX} size="small" text={noMatchText(query, [MUSCLE_GROUPS.find((g) => g.key === group)?.label])} class="none" data-testid="uebungen-leer">
				{#if !query.trim() || group}<button class="secondary" onclick={() => { kind = ''; group = ''; }}>Filter zurücksetzen</button>{/if}
				{#if query.trim()}
					<button class="secondary" onclick={() => (editing = { exercise: null, name: query.trim(), kind: kind || 'kraft' })}><Plus aria-hidden="true" />„{query.trim()}“ als eigene Übung anlegen</button>
				{/if}
			</EmptyState>
		{/if}
	</section>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<BottomSheet open={!!editing} onclose={() => (editing = null)} title={editView?.exercise ? 'Übung bearbeiten' : 'Neue Übung'}>
	{#if editView}
		{#key editView}
			<ExerciseForm exercise={editView.exercise} name={editView.name || ''} kind={editView.kind || 'kraft'} onsaved={saved} oncancel={() => (editing = null)} />
		{/key}
	{/if}
</BottomSheet>

<ExerciseSheet ex={help} history={() => knownEntries(cachedStatsData(), catalog)} onclose={() => (help = null)} />

<style>
	section { margin-top: var(--section-gap); display: grid; gap: 8px; }
	section > :global(.tl-section-head) { margin-bottom: 4px; }
	.list { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.more-h { margin: 16px 0 6px; font: 600 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); }
	.orow { display: flex; align-items: center; gap: 4px; min-height: var(--row-min-sub); padding: 6px 6px 6px 14px; }
	.txt { flex: 1; display: grid; min-width: 0; line-height: 1.3; }
	.txt b { font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.txt small { font-size: var(--fs-sm); color: var(--mute); }
	.txt .used { color: var(--ink); margin-top: 2px; }
	.mp { white-space: nowrap; }
	/* Markierung wie im Picker: Schild in --destructive-ink (Meiden) bzw. --info-ink (klären) */
	.flag { display: flex; align-items: flex-start; gap: 4px; min-width: 0; }
	.flag span { min-width: 0; overflow-wrap: anywhere; }
	.flag :global(svg) { width: 14px; height: 14px; flex: none; margin-top: 2px; color: var(--info-ink); }
	.flag.avoid :global(svg) { color: var(--destructive-ink); }
	.ib { flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: var(--mute); }
	.ib :global(svg) { width: 20px; height: 20px; }
	.del { color: var(--destructive-ink); }
	.newx { width: 100%; min-height: 52px; gap: 8px; border-style: dashed; background: transparent; font-size: var(--fs-lg); }
	.newx :global(svg) { width: 20px; height: 20px; }
	.search { width: 100%; }
	.chips { display: flex; gap: 6px; overflow-x: auto; touch-action: pan-x; scrollbar-width: none; margin: 0 calc(-1 * max(4vw, 16px)); padding: 0 max(4vw, 16px); }
	.chips::-webkit-scrollbar { display: none; }
	.chips :global(.chip) { flex: none; padding: 0 12px; font-size: var(--fs-md); white-space: nowrap; }
	.crow { width: 100%; min-height: var(--row-min); justify-content: space-between; gap: 10px; padding: 6px 14px; border: 0; border-radius: 0; background: transparent; text-align: left; font-weight: 400; }
	.crow :global(.ii) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	@media (hover: hover) and (pointer: fine) {
		.crow:hover { background: var(--soft); }
	}
</style>
