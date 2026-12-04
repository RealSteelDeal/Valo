<script>
	// Übungen verwalten: eigene Übungen anlegen, ändern, löschen (archivieren, mit Rückgängig);
	// der Katalog ist nur zum Nachschlagen (Suche, Filter, Hilfe).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { cachedCatalog, loadCatalog, routines, fromLegacy } from '$lib/data';
	import { searchExercises, isOwn, KIND_FILTERS, trackingLabel, trackingOf, archiveExercise } from '$lib/exercises';
	import { MUSCLE_GROUPS, muscleSummary } from '$lib/muscles';
	import { toaster } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ExerciseForm from '$lib/ExerciseForm.svelte';
	import ExerciseHelp from '$lib/ExerciseHelp.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Info from '@lucide/svelte/icons/info';
	import UserRound from '@lucide/svelte/icons/user-round';
	import BookOpen from '@lucide/svelte/icons/book-open';

	let catalog = $state(cachedCatalog());
	const toast = toaster();
	const uid = () => pb.authStore.record?.id || '';
	const mine = $derived(catalog.exercises.filter((e) => isOwn(e, uid()) && !e.archived).sort((a, b) => a.name.localeCompare(b.name, 'de')));
	let query = $state('');
	let kind = $state('');
	let group = $state('');
	const found = $derived(searchExercises(catalog.exercises.filter((e) => !e.user), { query, kind, group }));
	const meta = (e) => [muscleSummary(e.muscles), e.kind === 'cardio' ? 'Cardio' : trackingLabel(trackingOf(e))].filter(Boolean).join(' · ');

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
		if (!navigator.onLine) return toast.show('Kein Netz – Löschen geht nur online');
		try {
			await archiveExercise(ex, true);
			ex.archived = true;
			toast.show(`${ex.name} gelöscht`, async () => {
				try {
					await archiveExercise(ex, false);
					ex.archived = false;
				} catch {
					toast.show('Kein Netz – nicht wiederhergestellt');
				}
			});
		} catch {
			toast.show('Kein Netz – Löschen geht nur online');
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

<main>
	<header class="phead">
		<a class="back" href="/plan" aria-label="Zurück zum Plan"><ChevronLeft /></a>
		<div>
			<h1>Übungen</h1>
			<p class="mute sub">Eigene Übungen und Katalog</p>
		</div>
	</header>

	<section aria-labelledby="own-h">
		<h2 class="sec" id="own-h"><UserRound aria-hidden="true" />Eigene Übungen</h2>
		{#if mine.length}
			<ul class="list card">
				{#each mine as e (e.id)}
					{@const used = usedIn(e.key)}
					<li class="orow">
						<span class="txt">
							<b>{e.name}</b>
							<small>{meta(e)}</small>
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
		<h2 class="sec" id="cat-h"><BookOpen aria-hidden="true" />Katalog</h2>
		<input type="search" class="search" bind:value={query} placeholder="Übung suchen" aria-label="Übung im Katalog suchen" enterkeyhint="search" autocomplete="off" />
		<div class="chips" role="group" aria-label="Art">
			{#each KIND_FILTERS as f (f.key)}
				<button class="chip" aria-pressed={kind === f.key} onclick={() => (kind = f.key)}><span>{f.label}</span></button>
			{/each}
		</div>
		<div class="chips" role="group" aria-label="Muskelgruppe">
			{#each MUSCLE_GROUPS as g (g.key)}
				<button class="chip" aria-pressed={group === g.key} onclick={() => (group = group === g.key ? '' : g.key)}><span>{g.label}</span></button>
			{/each}
		</div>
		<ul class="list card">
			{#each found as e (e.id || e.key)}
				<li>
					<button class="crow" onclick={() => (help = e)} aria-label="Hilfe zu {e.name}">
						<span class="txt"><b>{e.name}</b><small>{meta(e)}</small></span>
						<Info class="ii" aria-hidden="true" />
					</button>
				</li>
			{:else}
				<li class="none">Keine Übung zu diesen Filtern.</li>
			{/each}
		</ul>
	</section>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<BottomSheet open={!!editing} onclose={() => (editing = null)} title={editView?.exercise ? 'Übung bearbeiten' : 'Neue Übung'}>
	{#if editView}
		{#key editView}
			<ExerciseForm exercise={editView.exercise} onsaved={saved} oncancel={() => (editing = null)} />
		{/key}
	{/if}
</BottomSheet>

<ExerciseHelp ex={help} onclose={() => (help = null)} />

<style>
	.phead { display: flex; align-items: center; gap: 12px; }
	.sub { margin: 2px 0 0; }
	section { margin-top: 24px; display: grid; gap: 8px; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0; display: flex; align-items: center; gap: 6px; }
	.sec :global(svg) { width: 15px; height: 15px; color: var(--icon); }
	.list { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.orow { display: flex; align-items: center; gap: 4px; min-height: 64px; padding: 6px 6px 6px 14px; }
	.txt { flex: 1; display: grid; min-width: 0; line-height: 1.3; }
	.txt b { font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }
	.txt small { font-size: 13px; color: var(--mute); }
	.txt .used { color: var(--ink); margin-top: 2px; }
	.ib { flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: var(--mute); }
	.ib :global(svg) { width: 20px; height: 20px; }
	.del { color: var(--destructive-ink); }
	.newx { width: 100%; min-height: 52px; gap: 8px; border-style: dashed; background: transparent; font-size: 16px; }
	.newx :global(svg) { width: 20px; height: 20px; }
	.search { width: 100%; }
	.chips { display: flex; gap: 6px; overflow-x: auto; touch-action: pan-x; scrollbar-width: none; margin: 0 calc(-1 * max(4vw, 16px)); padding: 0 max(4vw, 16px); }
	.chips::-webkit-scrollbar { display: none; }
	.chip { flex: none; min-height: 44px; padding: 0; border: 0; background: transparent; }
	.chip span { display: inline-flex; align-items: center; height: 36px; padding: 0 12px; border-radius: 18px; border: 1px solid var(--control-border); background: var(--card); font-size: 14px; white-space: nowrap; }
	.chip[aria-pressed='true'] { background: transparent; color: inherit; }
	.chip[aria-pressed='true'] span { background: var(--ink); color: var(--bg); border-color: var(--ink); }
	.crow { width: 100%; min-height: 56px; justify-content: space-between; gap: 10px; padding: 6px 14px; border: 0; border-radius: 0; background: transparent; text-align: left; font-weight: 400; }
	.crow :global(.ii) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.none { padding: 14px; color: var(--mute); font-size: 14px; }
	@media (hover: hover) and (pointer: fine) {
		.crow:hover { background: var(--soft); }
	}
</style>
