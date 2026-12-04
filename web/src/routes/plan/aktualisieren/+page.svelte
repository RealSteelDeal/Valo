<script>
	// „Plan aktualisieren“ (Paket #29, U4): bestehende Routinen und Wochenplan mit den absolvierten Trainings
	// abgleichen (planupdate.js), einzelne Änderungen anhaken und gemeinsam übernehmen (nur online), ein Rückgängig
	// für alles. Ansehen geht auch offline (Auswertungs-Cache + Outbox). Ohne TabBar wie der Routineneditor; noch
	// ohne Einstieg (U5), nur per URL.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { cachedCatalog, loadCatalog, routines } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { goalLog } from '$lib/goal';
	import { buildEntries, cachedStatsData, loadStatsData } from '$lib/stats';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import { coach, legacyAccount } from '$lib/coach';
	import { profileField } from '$lib/profile';
	import { tipsState, dismissChange, changeEntries, restoreChanges, hiddenOf } from '$lib/tips';
	import { planUpdate, validUpdKey } from '$lib/planupdate';
	import { applyPlanUpdate } from '$lib/planActions';
	import { planCheck } from '$lib/plancheck';
	import { compareChecks } from '$lib/suggest';
	import { volumeRows } from '$lib/volume';
	import { selectedRows, groupForSave, previewOf, applyLabel, outcomeLine, doneText, waiting, dataLines } from '$lib/planupdateView';
	import { toaster } from '$lib/toast.svelte.js';
	import ChangeList from '$lib/ChangeList.svelte';
	import WhySheet from '$lib/WhySheet.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import OkText from '$lib/OkText.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Info from '@lucide/svelte/icons/info';
	import Trophy from '@lucide/svelte/icons/trophy';

	const now = new Date();
	let catalog = $state(cachedCatalog());
	let stats = $state(cachedStatsData());
	let outboxV = $state(0);
	let notify = $state(readNotify());
	let gLog = $state(goalLog.get());
	// Spiegel der Kontofelder (userField.get ist nicht reaktiv)
	let coachV = $state(coach.get());
	let tipsV = $state(tipsState.get());
	let profileV = $state(profileField.get());
	let online = $state(true);
	let hold = $state(false); // Halteplan (1 Krafttag) nur auf ausdrücklichen Wunsch (A3)
	let picks = $state({}); // eigene Häkchen je Zeile; sonst gilt die Vorauswahl (A4)
	let why = $state(null);
	let busy = $state(false);
	let outcomes = $state(null); // Ergebnis des letzten Übernehmens: [{ id, ok, text, retry, recheck }]
	let lastGroups = {}; // Gruppen des letzten Übernehmens je Routine-id bzw. 'w', für „Erneut speichern“
	const toast = toaster();

	const phaseKey = phaseAt(cachedPhaseLog(), now);
	const list = $derived(routines(catalog.templates));
	const plan = $derived(notify.plan || []);
	const entries = $derived.by(() => {
		void outboxV; // Outbox liegt in localStorage: neu lesen, wenn sie sich ändert
		return buildEntries(stats, readOutbox(), catalog);
	});
	const result = $derived(
		planUpdate({ list, exercises: catalog.exercises, coach: coachV, goalLog: gLog, plan, entries, tips: tipsV, now, legacy: legacyAccount(), profile: profileV, phaseKey, hold })
	);
	const withChanges = $derived(result.routines.filter((r) => r.changes.length));
	const quiet = $derived(result.routines.filter((r) => !r.changes.length && r.planned));
	const empty = $derived(!withChanges.length && !result.week.length);
	const chosen = $derived(selectedRows(result, picks));
	const wait = $derived(waiting(result));
	const s4 = $derived(result.week.some((x) => x.signal === 'S4'));

	// Ebene 2: Plan-Check und Sätze je Gruppe vorher/nachher (nur angehakte Änderungen, nichts gespeichert)
	const checkOf = (l, p) => planCheck({ plan: p, list: l, exercises: catalog.exercises, coach: coachV, profile: profileV, phaseKey, hidden: hiddenOf(tipsV), now, legacy: legacyAccount() });
	const before = $derived(checkOf(list, plan));
	const preview = $derived(chosen.length ? previewOf({ list, plan, exercises: catalog.exercises }, chosen) : null);
	const after = $derived(preview ? checkOf(preview.list, preview.plan) : before);
	const cmp = $derived(compareChecks(before.items, after.items));
	const volRows = $derived(
		volumeRows({ soll: before.volume, ist: after.volume }).map((r) => ({ ...r, cur: r.soll, new: r.ist, muscles: r.muscles.map((m) => ({ ...m, cur: m.soll, new: m.ist })) }))
	);

	const pick = (row, on) => (picks = { ...picks, [row.key]: on });
	// „Warum?“: die Begründung der Zeile zuerst, dann die Daten
	const openWhy = (row) => (why = { ...row, data: { ...row.data, lines: [row.reason, ...(row.data?.lines || [])].filter(Boolean) } });
	const editorHref = (row) => `/plan/routine?id=${encodeURIComponent(row.routineId || '')}`;
	const routineCount = (n) => `${n} ${n === 1 ? 'Vorschlag' : 'Vorschläge'}`;

	// „Nicht jetzt“ (8 Wochen) bzw. „Nicht mehr vorschlagen“: am Konto (users.tips.seen), auch offline, mit Rückgängig
	function dismiss(row, state) {
		const prev = changeEntries([row.key]);
		dismissChange([row.key], state, new Date(), { valid: (k) => validUpdKey(k, list) });
		toast.show(state === 'never' ? 'Wird nicht mehr vorgeschlagen' : 'Ruht 8 Wochen', () => restoreChanges(prev));
	}

	async function reload() {
		try {
			catalog = await loadCatalog();
		} catch {
			// offline: Katalog-Stand bleibt
		}
		notify = readNotify();
		gLog = goalLog.get();
	}

	async function save(groups, week) {
		if (busy) return;
		if (!navigator.onLine) {
			online = false;
			return;
		}
		busy = true;
		try {
			const res = await applyPlanUpdate({
				groups: $state.snapshot(groups),
				week: $state.snapshot(week),
				list,
				templates: catalog.templates,
				exercises: catalog.exercises,
				now: new Date()
			});
			const all = [...res.routines, ...(res.week ? [res.week] : [])];
			for (const o of all) if (!o.ok && o.reason === 'error') lastGroups[o.id] = o.id === 'w' ? { groups: [], week } : { groups: groups.filter((g) => g.id === o.id), week: [] };
			outcomes = all.map((o) => ({ id: o.id, ...outcomeLine(o) }));
			picks = {};
			await reload();
			if (res.undo) {
				const undo = res.undo;
				toast.show(doneText(res), async () => {
					const errors = await undo();
					outcomes = null;
					await reload();
					toast.show(errors ? 'Kein Netz – nicht alles zurückgenommen' : 'Zurückgenommen');
				});
			} else toast.show(doneText(res));
		} finally {
			busy = false;
		}
	}
	function applySelected() {
		const { routines: groups, week } = groupForSave(result, picks);
		lastGroups = {};
		save(groups, week);
	}
	function retry(id) {
		const g = lastGroups[id];
		if (!g) return;
		delete lastGroups[id];
		// Nur die Zeilen, die es noch gibt (dazwischen kann sich der Vorschlag erledigt haben)
		const keys = new Set(result.routines.flatMap((r) => r.changes).concat(result.week).map((x) => x.key));
		save(
			g.groups.map((x) => ({ ...x, changes: x.changes.filter((c) => keys.has(c.key)) })).filter((x) => x.changes.length),
			g.week.filter((c) => keys.has(c.key))
		);
	}
	async function recheck() {
		outcomes = null;
		await reload();
	}

	function back() {
		if (history.length > 1) history.back();
		else goto('/plan');
	}

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		online = navigator.onLine;
		if (online) {
			reload();
			loadStatsData().then((d) => (stats = d)).catch(() => {});
			pb.collection('users').authRefresh().then(() => (notify = readNotify())).catch(() => {});
		}
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const unOutbox = onOutbox(() => outboxV++);
		const unGoal = goalLog.on((x) => (gLog = x));
		const unCoach = coach.on((v) => (coachV = v));
		const unTips = tipsState.on((v) => (tipsV = v));
		const unProfile = profileField.on((v) => (profileV = v));
		return () => {
			removeEventListener('online', on);
			removeEventListener('offline', off);
			unOutbox();
			unGoal();
			unCoach();
			unTips();
			unProfile();
			toast.clear();
		};
	});
</script>

<main class="upd" class:withbar={!empty}>
	<header class="phead">
		<button class="back" aria-label="Zurück" onclick={back}><ChevronLeft /></button>
		<div>
			<h1>Plan aktualisieren</h1>
			<p class="mute sub">Aus deinen letzten 6 Wochen</p>
		</div>
	</header>

	{#if result.head}
		<p class="head"><Trophy aria-hidden="true" /><span>{result.head.text}</span></p>
	{/if}

	{#if !online}
		<p class="offl" role="status"><CloudOff aria-hidden="true" />Offline – ansehen geht, speichern nur mit Netz.</p>
	{/if}

	{#if outcomes?.length}
		<section class="card res" aria-label="Ergebnis">
			<ul role="status">
				{#each outcomes as o (o.id)}
					<li class:fail={!o.ok}>
						{#if o.ok}<span><OkText text={o.text} ok /></span>{:else}<span class="restx"><Info aria-hidden="true" />{o.text}</span>{/if}
						{#if o.retry && online}<button class="retry" onclick={() => retry(o.id)} disabled={busy}>Erneut speichern</button>{/if}
					</li>
				{/each}
			</ul>
			{#if outcomes.some((o) => o.recheck)}<button class="retry" onclick={recheck}>Neu prüfen</button>{/if}
		</section>
	{/if}

	{#if empty}
		<section class="card emptyc">
			{#if wait.length}
				<p class="big">Noch zu wenig Trainings seit der letzten Änderung.</p>
				<ul class="waitl">
					{#each wait as w (w.id)}<li>{w.name}: noch {w.missing} {w.missing === 1 ? 'Einheit' : 'Einheiten'}, dann vergleicht die App Dauer, Tausch und Weglassen.</li>{/each}
				</ul>
			{:else}
				<p class="big">Nichts zu ändern – deine Routinen passen zu deinen Trainings.</p>
			{/if}
			<a class="textbtn" href="/plan?vorschlagen">Ganz neuen Plan vorschlagen</a>
		</section>
	{:else}
		{#each withChanges as r (r.id)}
			<section class="card rc" aria-label={r.name}>
				<h2 class="rch">{r.name}<small>{' · '}{routineCount(r.changes.length)}</small></h2>
				<ChangeList rows={r.changes} {picks} onpick={pick} onwhy={openWhy} ondismiss={dismiss} {editorHref} />
				{#if r.planned && r.data.traced < r.data.needed}
					<p class="note">Für Dauer, Tausch und Weglassen noch {r.data.needed - r.data.traced} {r.data.needed - r.data.traced === 1 ? 'Einheit' : 'Einheiten'} seit der letzten Änderung nötig.</p>
				{/if}
			</section>
		{/each}
		{#if result.week.length}
			<section class="card rc" aria-label="Woche">
				<h2 class="rch"><CalendarDays aria-hidden="true" />Woche<small>{' · '}{routineCount(result.week.length)}</small></h2>
				<ChangeList rows={result.week} {picks} onpick={pick} onwhy={openWhy} ondismiss={dismiss} />
				{#if s4 && !hold}<button class="textbtn" onclick={() => (hold = true)}>Nur halten? Halteplan mit 1 Krafttag zeigen</button>{/if}
			</section>
		{/if}
		{#if quiet.length}
			<p class="note">Ohne Vorschläge: {quiet.map((r) => r.name).join(', ')}</p>
		{/if}
		<p class="note">Vorab angehakt sind nur Änderungen für die Sicherheit. Gespeichert wird erst mit „Übernehmen“.</p>
	{/if}

	<div class="lvl2">
		{#if !empty}
			<Disclosure summary="Plan-Check vorher/nachher">
				<p class="l2tx">Aktuell {cmp.before} {cmp.before === 1 ? 'Hinweis' : 'Hinweise'} · mit Auswahl {cmp.after} {cmp.after === 1 ? 'Hinweis' : 'Hinweise'}</p>
				{#if cmp.lines.length}
					<ul class="l2list">{#each cmp.lines as l, i (i)}<li>{l.text}</li>{/each}</ul>
				{/if}
			</Disclosure>
			<Disclosure summary="Sätze je Gruppe: Aktuell | Auswahl">
				<VolumeTable rows={volRows} cols={['cur', 'new']} labels={{ name: 'Gruppe', cur: 'Aktuell', new: 'Auswahl' }} />
			</Disclosure>
		{/if}
		<Disclosure summary="Was die App ausgewertet hat">
			<ul class="l2list">{#each dataLines(result) as l, i (i)}<li>{l}</li>{/each}</ul>
			<p class="l2tx">Ausgewertet werden die letzten Wochen mit Einheiten, Trend statt Einzelwert. Schwellen wie „3 von 4“ sind Setzungen der App.</p>
		</Disclosure>
	</div>
</main>

{#if !empty}
	<div class="savebar">
		<div class="sbin">
			{#if !online}<p class="offlbar"><CloudOff aria-hidden="true" />Übernehmen nur mit Netz</p>{/if}
			<button class="primary" disabled={!online || busy || !chosen.length} onclick={applySelected}>{busy ? 'Speichert …' : applyLabel(chosen.length)}</button>
		</div>
	</div>
{/if}

<UndoToast toast={toast.current} bottom={empty ? 24 : 104} onundo={() => toast.undo()} />

<WhySheet item={why} onclose={() => (why = null)} />

<style>
	.upd.withbar { padding-bottom: 120px; }
	.phead { display: flex; align-items: center; gap: 12px; }
	.sub { margin: 2px 0 0; }
	.head { display: flex; align-items: flex-start; gap: 8px; margin: 14px 2px 0; font-size: 15px; line-height: 1.4; }
	.head :global(svg) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	.offl, .offlbar { margin: 12px 0 0; display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--mute); }
	.offlbar { margin: 0; }
	.offl :global(svg), .offlbar :global(svg) { width: 16px; height: 16px; flex: none; }
	.rc, .res, .emptyc { margin-top: 14px; }
	.rch { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0 0 4px; font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
	.rch small { font-size: 14px; font-weight: 400; color: var(--mute); }
	.rch :global(svg) { width: 18px; height: 18px; color: var(--icon); }
	.note { margin: 10px 2px 0; font-size: 14px; line-height: 1.4; color: var(--mute); }
	.rc .note { margin: 6px 0 0; }
	.res ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.res li { display: grid; gap: 4px; font-size: 15px; line-height: 1.4; }
	.restx { display: flex; align-items: flex-start; gap: 6px; }
	.restx :global(svg) { width: 16px; height: 16px; flex: none; margin-top: 3px; color: var(--info-ink); }
	.retry { justify-self: start; min-height: 44px; margin-top: 4px; font-size: 15px; }
	.emptyc { display: grid; gap: 10px; }
	.big { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.35; }
	.waitl { margin: 0; padding-left: 18px; font-size: 15px; line-height: 1.4; color: var(--mute); }
	.textbtn { display: inline-flex; align-items: center; justify-self: start; min-height: 44px; padding: 0; border: 0; background: transparent; color: var(--info-ink); font-size: 15px; font-weight: 600; text-decoration: none; text-align: left; }
	.lvl2 { margin-top: 20px; display: grid; gap: 4px; border-top: 1px solid var(--line); padding-top: 6px; }
	.l2tx { margin: 4px 0 8px; font-size: 14px; line-height: 1.4; color: var(--mute); }
	.l2list { margin: 4px 0 8px; padding-left: 18px; font-size: 14px; line-height: 1.4; display: grid; gap: 4px; }
	.savebar {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
		padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in oklch, var(--bg) 90%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-top: 1px solid var(--line);
	}
	.sbin { max-width: 728px; margin: 0 auto; display: grid; gap: 8px; }
	.savebar button { min-height: 52px; font-size: 17px; }
	.savebar button:disabled { background: var(--soft); color: var(--mute); opacity: 1; }
</style>
