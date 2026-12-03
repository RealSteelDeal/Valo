<script>
	// Plan: Wochenplan (welche Routine an welchem Tag) und die Routinen selbst. Alles hier speichert
	// sofort (nur online) und bietet 5 s „Rückgängig“ statt Rückfragen.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { cachedCatalog, loadCatalog, routines, baseKey, fromLegacy } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { routineDays } from '$lib/schedule';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { goalLog, goalFromPlan, goalSince } from '$lib/goal';
	import { routineStats, starterOptions, starterRoutine, createRoutine, copyRoutine, renameRoutine, saveRoutineOrder, hasDraft, writeDraft, emptyForm, NEW_ROUTINE } from '$lib/routine';
	import { move } from '$lib/reorder';
	import { savePlan, removeRoutine } from '$lib/planActions';
	import { adoptStandardPlan } from '$lib/onboard';
	import { toaster, takeToast } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import WeekPlan from '$lib/WeekPlan.svelte';
	import SortList from '$lib/SortList.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import KindIcon from '$lib/KindIcon.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Plus from '@lucide/svelte/icons/plus';
	import ListPlus from '@lucide/svelte/icons/list-plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Copy from '@lucide/svelte/icons/copy';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash from '@lucide/svelte/icons/trash-2';

	let catalog = $state(cachedCatalog());
	let notify = $state(readNotify());
	let gLog = $state(goalLog.get());
	let online = $state(true);
	const toast = toaster();

	const list = $derived(routines(catalog.templates));
	const own = $derived(list.filter((r) => r.user));
	const plan = $derived(notify.plan);
	const goal = $derived(goalFromPlan(plan, list, { phaseKey: phaseAt(cachedPhaseLog(), new Date()), exercises: catalog.exercises }));
	// Soll seit der Umstellung (Eintrag ab 2000): kein Datum, nur der Hinweis auf die Wochen
	const since = $derived(goalSince(gLog, new Date()));
	const sinceText = $derived(since && since.getFullYear() >= new Date().getFullYear() - 1 ? `Gilt ab Mo ${String(since.getDate()).padStart(2, '0')}.${String(since.getMonth() + 1).padStart(2, '0')}., frühere Wochen bleiben.` : 'Änderungen gelten ab dieser Woche, frühere Wochen bleiben.');
	const meta = (r) => {
		const st = routineStats(fromLegacy(r, 'a', catalog.exercises));
		const days = routineDays(plan, r, list);
		return [`ca. ${st.minutes} min`, `${st.blocks} ${st.blocks === 1 ? 'Block' : 'Blöcke'}`, days].filter(Boolean).join(' · ');
	};
	const offlineMsg = 'Kein Netz – nur online möglich';

	// ---------- Wochenplan ----------
	let saving = Promise.resolve();
	function changePlan(next, text, undoable = true) {
		const prev = notify.plan;
		notify = { ...notify, plan: next };
		saving = saving.then(async () => {
			try {
				const { saved } = await savePlan(next, { templates: catalog.templates, exercises: catalog.exercises });
				notify = { ...notify, plan: saved.plan };
				gLog = goalLog.get();
				toast.show(text, undoable ? () => changePlan(prev, 'Wochenplan zurückgesetzt', false) : null);
			} catch {
				notify = { ...notify, plan: prev };
				toast.show('Kein Netz – Wochenplan nicht gespeichert');
			}
		});
	}

	// ---------- Routinen ----------
	let menuFor = $state(null);
	const keepMenu = holder();
	const menu = $derived(keepMenu(menuFor));
	let renaming = $state(null);
	let newName = $state('');
	const keepRename = holder();
	const renameView = $derived(keepRename(renaming));

	async function reload() {
		catalog = await loadCatalog();
	}
	async function reorder(from, to) {
		if (from === to) return;
		const next = move(own, from, to);
		const snap = next.map((r) => ({ id: r.id, sort: r.sort }));
		const prevSorts = Object.fromEntries(own.map((r) => [r.id, r.sort]));
		next.forEach((r, i) => (r.sort = i + 1));
		try {
			await saveRoutineOrder(snap);
		} catch {
			for (const r of own) r.sort = prevSorts[r.id];
			toast.show('Kein Netz – Reihenfolge nicht gespeichert');
		}
	}
	async function act(fn) {
		const r = menuFor;
		menuFor = null;
		if (!navigator.onLine) return toast.show(offlineMsg);
		try {
			await fn(r);
		} catch {
			toast.show(offlineMsg);
		}
	}
	const copy = () =>
		act(async (r) => {
			await copyRoutine(r, own, catalog.exercises);
			await reload();
			toast.show(`${r.name} kopiert`);
		});
	const moveBy = (d) =>
		act(async (r) => {
			const i = own.findIndex((x) => x.id === r.id);
			const to = Math.max(0, Math.min(own.length - 1, i + d));
			if (i !== to) await reorder(i, to);
		});
	const remove = () =>
		act(async (r) => {
			const undo = await removeRoutine(r, { templates: catalog.templates, exercises: catalog.exercises });
			notify = readNotify();
			gLog = goalLog.get();
			toast.show(`${r.name} gelöscht`, async () => {
				try {
					await undo();
				} catch {
					toast.show('Kein Netz – nicht wiederhergestellt');
				}
				notify = readNotify();
				gLog = goalLog.get();
			});
		});
	function startRename() {
		renaming = menuFor;
		newName = menuFor.name;
		menuFor = null;
	}
	async function doRename() {
		const r = renaming;
		const name = newName.trim();
		if (!name || name.length > 60) return;
		renaming = null;
		if (name === r.name) return;
		try {
			await renameRoutine(r, name);
			r.name = name;
		} catch {
			toast.show(offlineMsg);
		}
	}

	// ---------- Neue Routine ----------
	let creating = $state(false);
	let cName = $state('');
	let cStart = $state('empty');
	let cTried = $state(false);
	let cMsg = $state('');
	const starters = $derived(starterOptions(catalog.templates, own));
	const cErr = $derived(!cName.trim() || cName.trim().length > 60 ? '1–60 Zeichen' : '');
	function openCreate() {
		cName = '';
		cStart = 'empty';
		cTried = false;
		cMsg = '';
		creating = true;
	}
	async function create() {
		cTried = true;
		if (cErr) return;
		const start = starterRoutine(cStart, catalog.templates, catalog.exercises);
		// Leer: erst im Editor mit dem ersten Block anlegen – PocketBase nimmt keine Routine ohne Block.
		if (!start.blocks.length) {
			writeDraft(NEW_ROUTINE, '', emptyForm(cName.trim(), start.kind));
			creating = false;
			goto(`/plan/routine?id=${NEW_ROUTINE}`);
			return;
		}
		if (!navigator.onLine) {
			cMsg = 'Kein Netz – Routinen lassen sich nur online anlegen.';
			return;
		}
		try {
			const rec = await createRoutine({ name: cName, kind: start.kind, blocks: start.blocks }, own);
			await reload();
			creating = false;
			goto(`/plan/routine?id=${encodeURIComponent(rec.id)}`);
		} catch (e) {
			cMsg = !e?.status ? 'Kein Netz – Routinen lassen sich nur online anlegen.' : `Nicht angelegt: ${e?.response?.message || e?.message || 'Fehler'}`;
		}
	}

	function back() {
		if (history.length > 1) history.back();
		else goto('/');
	}

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		online = navigator.onLine;
		const v = new URLSearchParams(location.search).get('v');
		const openOld = () => {
			if (!v) return false;
			const r = list.find((t) => baseKey(t.key) === v);
			if (r) goto(`/plan/routine?id=${encodeURIComponent(r.id)}`, { replaceState: true });
			return !!r;
		};
		if (!openOld()) {
			adoptStandardPlan().then((res) => {
				if (res.catalog) catalog = res.catalog;
				notify = readNotify();
				gLog = goalLog.get();
				openOld();
			});
			pb.collection('users').authRefresh().then(() => (notify = readNotify())).catch(() => {});
		}
		const h = takeToast();
		if (h)
			toast.show(
				h.text,
				h.undo &&
					(async () => {
						try {
							await h.undo();
						} catch {
							toast.show('Kein Netz – nicht wiederhergestellt');
						}
						await reload().catch(() => {});
						notify = readNotify();
						gLog = goalLog.get();
					})
			);
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const unGoal = goalLog.on((x) => (gLog = x));
		return () => {
			removeEventListener('online', on);
			removeEventListener('offline', off);
			unGoal();
			toast.clear();
		};
	});
</script>

<main class="planpage">
	<header class="phead">
		<button class="back" aria-label="Zurück" onclick={back}><ChevronLeft /></button>
		<div>
			<h1>Plan</h1>
			<p class="mute sub">Wochenplan und Routinen</p>
		</div>
	</header>

	<section aria-labelledby="week-h">
		<h2 class="sec" id="week-h"><CalendarDays aria-hidden="true" />Woche</h2>
		<WeekPlan {plan} {list} reminder={notify.reminder} onchange={changePlan} />
		<p class="goalnote">
			{#if goal.kraft || goal.zone2}
				Soll pro Woche: {goal.kraft} {goal.kraft === 1 ? 'Krafttag' : 'Krafttage'} · Zone 2 {goal.zone2} min. {sinceText}
			{:else}
				Kein Trainingstag geplant – keine Erinnerungen, kein Wochen-Soll.
			{/if}
		</p>
	</section>

	<section aria-labelledby="routines-h">
		<h2 class="sec" id="routines-h"><Dumbbell aria-hidden="true" />Routinen</h2>
		{#if !list.length}
			<p class="mute">Routinen werden geladen …</p>
		{/if}
		{#if own.length}
			<SortList items={own} key={(r) => r.id} label={(r) => r.name} onmove={reorder} class="rlist">
				{#snippet row(r, i, grip)}
					<div class="rcard">
						<a class="rlink" href="/plan/routine?id={encodeURIComponent(r.id)}">
							<KindIcon kind={r.kind} />
							<span class="rtx">
								<b>{r.name}</b>
								<small>{meta(r)}{#if hasDraft(r.id)}<span class="draft">Entwurf</span>{/if}</small>
							</span>
						</a>
						<button {...grip}><GripVertical aria-hidden="true" /></button>
						<button class="more" aria-label="Mehr zu {r.name}" onclick={() => (menuFor = r)}><Ellipsis aria-hidden="true" /></button>
					</div>
				{/snippet}
			</SortList>
		{:else}
			<ul class="rlist plain">
				{#each list as r (r.id)}
					<li>
						<div class="rcard">
							<a class="rlink" href="/plan/routine?id={encodeURIComponent(r.id)}">
								<KindIcon kind={r.kind} />
								<span class="rtx"><b>{r.name}</b><small>{meta(r)}</small></span>
							</a>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<button class="newr" onclick={openCreate}><Plus aria-hidden="true" />Neue Routine</button>
	</section>

	<a class="foot card" href="/plan/uebungen"><ListPlus class="fi" aria-hidden="true" /><span>Übungen verwalten</span><ChevronRight class="chev" aria-hidden="true" /></a>
</main>

<UndoToast toast={toast.current} bottom={24} onundo={() => toast.undo()} />

<BottomSheet open={!!menuFor} onclose={() => (menuFor = null)} title={menu?.name || ''}>
	{#if menu}
		<div class="acts">
			<button onclick={startRename}><Pencil aria-hidden="true" />Umbenennen</button>
			<button onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
			<button onclick={() => moveBy(-1)} disabled={own[0]?.id === menu.id}><ArrowUp aria-hidden="true" />Nach oben</button>
			<button onclick={() => moveBy(1)} disabled={own.at(-1)?.id === menu.id}><ArrowDown aria-hidden="true" />Nach unten</button>
			<button class="danger" onclick={remove}><Trash aria-hidden="true" />Löschen</button>
		</div>
		{#if !online}<p class="mute">Offline – Änderungen an Routinen gehen nur mit Netz.</p>{/if}
	{/if}
</BottomSheet>

<BottomSheet open={!!renaming} onclose={() => (renaming = null)} title="Umbenennen">
	{#if renameView}
		<form class="rform" onsubmit={(e) => { e.preventDefault(); doRename(); }}>
			<label>Name <input bind:value={newName} maxlength="60" enterkeyhint="done" aria-invalid={!newName.trim()} /></label>
			<button class="primary">Speichern</button>
		</form>
	{/if}
</BottomSheet>

<BottomSheet open={creating} onclose={() => (creating = false)} title="Neue Routine">
	<form class="rform" onsubmit={(e) => { e.preventDefault(); create(); }}>
		<label>Name <input bind:value={cName} maxlength="60" placeholder="z. B. Kraft B" enterkeyhint="done" autocomplete="off" aria-invalid={cTried && !!cErr} />{#if cTried && cErr}<small class="perr">{cErr}</small>{/if}</label>
		<div class="starts" role="radiogroup" aria-label="Starten mit">
			<span class="lbl">Starten mit</span>
			{#each starters as o (o.key)}
				<button type="button" role="radio" class="scard" aria-checked={cStart === o.key} onclick={() => (cStart = o.key)}>
					<span class="dot" aria-hidden="true"></span><span>{o.label}</span>
				</button>
			{/each}
		</div>
		{#if cMsg}<p class="perr" role="alert">{cMsg}</p>{/if}
		<button class="primary big">Anlegen</button>
	</form>
</BottomSheet>

<style>
	.phead { display: flex; align-items: center; gap: 12px; }
	.sub { margin: 2px 0 0; }
	section { margin-top: 24px; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; display: flex; align-items: center; gap: 6px; }
	.sec :global(svg) { width: 15px; height: 15px; color: var(--acc); }
	.goalnote { margin: 8px 2px 0; font-size: 14px; color: var(--mute); }
	:global(.rlist) { gap: 8px; }
	.plain { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.rcard { display: flex; align-items: center; gap: 2px; min-height: 72px; padding: 0 4px 0 0; background: var(--card); border: 1px solid var(--line); border-radius: 16px; }
	.rlink { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 72px; padding: 10px 6px 10px 12px; color: var(--ink); text-decoration: none; border-radius: 16px; }
	.rlink:active { background: var(--soft); }
	.rtx { display: grid; min-width: 0; gap: 2px; }
	.rtx b { font-size: 17px; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
	.rtx small { font-size: 13px; color: var(--mute); }
	.draft { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 6px; background: color-mix(in oklch, var(--acc) 16%, transparent); color: var(--acc); font-size: 12px; font-weight: 600; }
	.more { width: 44px; height: 44px; flex: none; padding: 0; border: 0; border-radius: 10px; background: transparent; color: var(--mute); }
	.more :global(svg) { width: 22px; height: 22px; }
	.newr { width: 100%; min-height: 52px; margin-top: 10px; gap: 8px; border-style: dashed; background: transparent; font-size: 16px; }
	.newr :global(svg) { width: 20px; height: 20px; }
	.foot { margin-top: 24px; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 14px; color: var(--ink); text-decoration: none; font-weight: 600; }
	.foot span { flex: 1; }
	.foot :global(.fi) { width: 20px; height: 20px; color: var(--acc); }
	.foot :global(.chev) { width: 20px; height: 20px; color: var(--mute); }
	.acts { display: grid; gap: 6px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: 16px; }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger { color: var(--destructive); }
	.rform { display: grid; gap: 14px; }
	.rform label { display: grid; gap: 6px; font-weight: 600; }
	.rform input { width: 100%; font-weight: 400; }
	.rform .primary { min-height: 52px; font-size: 17px; }
	.starts { display: grid; gap: 6px; }
	.lbl { font-weight: 600; }
	.scard { justify-content: flex-start; gap: 12px; min-height: 52px; text-align: left; font-weight: 500; padding: 8px 14px; }
	.scard .dot { flex: none; width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--line); }
	.scard[aria-checked='true'] { border-color: var(--acc); border-width: 2px; }
	.scard[aria-checked='true'] .dot { border: 7px solid var(--acc); }
	.perr { color: var(--destructive); font-size: 13px; font-weight: 400; margin: 0; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	@media (hover: hover) and (pointer: fine) {
		.rlink:hover { background: var(--soft); }
	}
</style>
