<script>
	// „Einheiten übernehmen“ (L-Z17, 1. 1. 2027; Variante A „Alles auf einer Seite“): CSV-Export aus Strong oder Hevy wählen,
	// Vorschau mit Übungen zuordnen, hochladen, später zurücknehmen. Lesen und Aufbereiten in appImport.js, Hochladen in
	// appImportRun.js (nur mit Netz, nicht über die Outbox). Die Datei verlässt das Gerät nicht.
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import Message from '$lib/Message.svelte';
	import NetOnly from '$lib/NetOnly.svelte';
	import OkText from '$lib/OkText.svelte';
	import Segment from '$lib/Segment.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import AssignSheet from './AssignSheet.svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FileUp from '@lucide/svelte/icons/file-up';
	import { toaster } from '$lib/toast.svelte.js';
	import { net } from '$lib/net.svelte.js';
	import { leaveGuard } from '$lib/leaveGuard.svelte.js';
	import { numDe } from '$lib/num';
	import { actionError, failReason } from '$lib/safeSend.js';
	import { uploadsHeld } from '$lib/consent.js';
	import { cachedCatalog, fetchCatalog, loadCatalog, rebuildLastValues } from '$lib/data';
	import { cachedStatsData, loadStatsData, knownEntries } from '$lib/stats';
	import { readOutbox } from '$lib/outbox';
	import { trackingOf } from '$lib/exercises';
	import { activityLabel } from '$lib/cardio';
	import { goalLog, goalOf } from '$lib/goal';
	import { progress, pausedOf, breakGoal } from '$lib/progressField';
	import { milestoneState, markCelebrated, freshOf } from '$lib/milestones';
	import { APPS, readExport, importNames, buildRecords, importedGroups, isCardioTarget, perDumbbell } from '$lib/appImport.js';
	import { runImport, removeSessions, clearPartials } from '$lib/appImportRun.js';

	/** So große Dateien liest die App nicht (G): Zehn Jahre Training liegen weit darunter. */
	const MAX_BYTES = 30e6;
	const nb = '\u00a0';
	const toast = toaster();
	const uid = pb.authStore.record?.id || '';
	const count = (n) => n.toLocaleString('de-AT');
	const plural = (n, one, many) => `${count(n)}${nb}${n === 1 ? one : many}`;
	const units = (n) => plural(n, 'Einheit', 'Einheiten');
	const day = (d) => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
	const span = (a, b) => (day(a) === day(b) ? day(a) : `${day(a)} bis ${day(b)}`);

	let catalog = $state.raw(cachedCatalog());
	let sessions = $state.raw(cachedStatsData().sessions || []);
	const groups = $derived(importedGroups(sessions));

	// ——— Datei ———
	let fileInput = $state();
	let reading = $state(false);
	let fileError = $state('');
	let file = $state.raw(null); // { app, workouts, needsUnit, badRows }
	let names = $state.raw([]);
	let firstOpen = $state.raw(new Set()); // Namen, die beim Lesen keine Übung fanden: bleiben in ihrer Gruppe stehen
	let targets = $state({}); // Name → Ziel, '' = nicht übernehmen, fehlt = noch offen
	let touched = $state(false);
	let unit = $state('kg');
	let dumbbells = $state('each');

	async function onFile(e) {
		const f = e.currentTarget.files?.[0];
		e.currentTarget.value = ''; // dieselbe Datei noch einmal wählen
		if (!f) return;
		fileError = '';
		reading = true;
		try {
			if (f.size > MAX_BYTES) throw new Error('Die Datei ist zu groß für einen Export aus Strong oder Hevy.');
			const read = readExport(await f.text());
			// Frischer Stand vom Server: Was schon da ist, kommt nicht noch einmal
			const [stats] = await Promise.all([loadStatsData(), loadCatalog().then((c) => (catalog = c))]);
			if (stats.offline) throw Object.assign(new Error(), { status: 0 });
			sessions = stats.sessions;
			const list = importNames(read, catalog.exercises);
			names = list;
			firstOpen = new Set(list.filter((n) => !n.target).map((n) => n.name));
			targets = Object.fromEntries(list.filter((n) => n.target).map((n) => [n.name, n.target]));
			touched = false;
			unit = 'kg';
			dumbbells = 'each';
			result = null;
			runError = '';
			file = read;
			await tick();
			window.scrollTo(0, 0);
		} catch (err) {
			fileError = failReason(err);
		} finally {
			reading = false;
		}
	}
	function closeFile() {
		file = null;
		touched = false;
		runError = '';
	}

	// ——— Vorschau ———
	const byKey = $derived(Object.fromEntries(catalog.exercises.map((e) => [e.key, e])));
	// Auch Einheiten, die auf diesem Gerät noch aufs Hochladen warten
	const existing = $derived([...sessions, ...readOutbox().filter((o) => o?.session).map((o) => ({ client_id: o.client_id, started: o.session.started, duration_min: o.session.duration_min }))]);
	const plan = $derived(file ? buildRecords(file, { exercises: catalog.exercises, targets, unit, bothDumbbells: dumbbells === 'both', existing }) : null);
	const openRows = $derived(names.filter((n) => firstOpen.has(n.name)));
	const knownRows = $derived(names.filter((n) => !firstOpen.has(n.name)));
	const openCount = $derived(openRows.filter((n) => targets[n.name] === undefined).length);
	const leftOut = $derived(names.filter((n) => !targets[n.name]));
	const usedCount = $derived(new Set(names.map((n) => targets[n.name]).filter(Boolean)).size);
	// Kurzhantel-Frage nur, wenn solche Übungen mit Gewicht dabei sind; das Beispiel zeigt, was in der Datei steht
	const dumbbellRow = $derived(names.find((n) => n.usual?.kg && perDumbbell(byKey[targets[n.name]])));
	const targetName = (t) => (isCardioTarget(t) ? activityLabel(t.slice(2)) : byKey[t]?.name || '');
	function usualText(n) {
		const count = n.timed ? plural(n.n, 'Eintrag', 'Einträge') : plural(n.n, 'Satz', 'Sätze');
		const u = n.usual;
		if (!u) return count;
		const load = u.kg ? `${numDe(Math.round(u.kg * 100) / 100)}${nb}${u.unit || unit}` : '';
		const amount = u.reps ? (load ? `${load}${nb}×${nb}${u.reps}` : `${u.reps}${nb}Wdh`) : n.timed && u.seconds >= 120 ? `${Math.round(u.seconds / 60)}${nb}min` : `${u.seconds}${nb}s`;
		return `${count} · meist ${amount}`;
	}
	/** Was an dieser Zeile verloren geht, weil die Zielübung nach Zeit bzw. nach Wiederholungen zählt. */
	function lostText(n) {
		const lost = plan?.lostBy[n.name];
		return lost ? `${lost === n.n ? 'Alle' : count(lost)} ohne ${isCardioTarget(targets[n.name]) || trackingOf(byKey[targets[n.name]]) === 'time' ? 'Dauer' : 'brauchbare Werte'}` : '';
	}
	/** Ohne Einheit in der Datei hängt auch „gehen oder laufen“ an der Wahl (lb heißt Meilen). */
	function unitChanged() {
		touched = true;
		const was = names;
		names = importNames(file, catalog.exercises, unit);
		const old = Object.fromEntries(was.map((n) => [n.name, n.target]));
		for (const n of names) if (isCardioTarget(n.target) && targets[n.name] === old[n.name]) targets[n.name] = n.target;
	}
	const notes = $derived(plan ? [
		plan.known && `${units(plan.known)} schon übernommen`,
		plan.overlap && `${units(plan.overlap)} ${plan.overlap === 1 ? 'bleibt' : 'bleiben'} weg, weil zur selben Zeit schon eine in Valo steht`,
		plan.future && `${units(plan.future)} mit Datum in der Zukunft`,
		plan.empty && `${units(plan.empty)} ohne Sätze, die Valo übernehmen kann`,
		plan.lostSets && `${plural(plan.lostSets, 'Satz', 'Sätze')} ohne brauchbare Werte ${plan.lostSets === 1 ? 'bleibt' : 'bleiben'} weg`,
		file.badRows && `${plural(file.badRows, 'Zeile', 'Zeilen')} der Datei nicht lesbar`
	].filter(Boolean) : []);

	// ——— Zuordnen ———
	let assign = $state.raw(null);
	let searchFor = $state.raw(null);
	function setTarget(name, target) {
		targets[name] = target;
		touched = true;
		assign = null;
		searchFor = null;
	}
	const pickable = $derived(catalog.exercises.filter((e) => e.kind !== 'cardio'));
	async function created() {
		catalog = await fetchCatalog();
	}

	// ——— Hochladen ———
	let running = $state(false);
	let stopping = $state(false);
	let done = $state(0);
	let total = $state(0);
	let runError = $state('');
	let result = $state.raw(null); // { app, n, failed, left }

	async function run() {
		if (running || !plan?.records.length) return;
		if (uploadsHeld()) { runError = 'Ohne deine Einwilligung speichert die App nichts.'; return; }
		const records = plan.records;
		runError = '';
		stopping = false;
		done = 0;
		total = records.length;
		running = true;
		const left = leftOut.length;
		try {
			await clearPartials(pb);
			const res = await runImport(pb, records, { user: uid, exIdByKey: Object.fromEntries(catalog.exercises.map((e) => [e.key, e.id])), onprogress: (n) => (done = n), stopped: () => stopping });
			await refresh();
			quietMilestones();
			if (res.error || (stopping && res.done + res.failed < records.length)) {
				runError = `${count(res.done)} von ${units(records.length)} übernommen. ${res.error ? actionError(res.error) : 'Der Rest bleibt hier stehen.'}`;
				return;
			}
			if (!res.done) { runError = `Keine Einheit übernommen: ${failReason(res.reason)}`; return; }
			result = { app: file.app, n: res.done, failed: res.failed, left };
			closeFile();
			await tick();
			window.scrollTo(0, 0);
		} catch (e) {
			runError = actionError(e);
		} finally {
			running = false;
			stopping = false;
		}
	}
	let latest = null; // ganzer Stand nach dem Hochladen: Ein sehr langer Verlauf passt vielleicht nicht in den Cache
	async function refresh() {
		const stats = await loadStatsData();
		if (stats.offline) return;
		sessions = stats.sessions;
		latest = stats;
		rebuildLastValues(stats, catalog.exercises);
	}
	const freshIds = (entries) => {
		const cur = progress.get();
		return freshOf(milestoneState(entries, { goal: breakGoal(goalOf(goalLog.get(), catalog.templates), cur), paused: pausedOf(cur), tracking: (k) => trackingOf(byKey[k]), progress: cur })).map((m) => m.id);
	};
	/** Meilensteine, die erst die alten Einheiten erreichen, gelten still als gefeiert: kein „Neu“ für Vergangenes. */
	function quietMilestones() {
		if (!latest || !progress.get()?.celebrated) return;
		try {
			const all = knownEntries(latest, catalog);
			const own = new Set(freshIds(all.filter((e) => !e.imported)));
			const next = markCelebrated(progress.get(), freshIds(all).filter((id) => !own.has(id)));
			if (next) progress.set(next);
		} catch { /* nur Zierde: dann steht dort „Neu“ */ }
	}

	// ——— Zurücknehmen ———
	let undoGroup = $state.raw(null);
	let removing = $state(''); // App, deren Einheiten gerade gelöscht werden
	let undoError = $state('');
	async function undoImport() {
		const g = undoGroup;
		undoGroup = null;
		if (!g || removing) return;
		removing = g.app;
		undoError = '';
		try {
			await removeSessions(pb, g.ids);
			result = null;
			toast.show(`${units(g.ids.length)} aus ${APPS[g.app]} zurückgenommen`);
		} catch (e) {
			undoError = actionError(e);
		} finally {
			await refresh();
			removing = '';
		}
	}

	const guard = leaveGuard(() => running || (!!file && touched));
	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		loadCatalog().then((c) => (catalog = c)).catch(() => {});
		loadStatsData().then((s) => { if (!s.offline && !file) sessions = s.sessions; }).catch(() => {});
		goalLog.sync();
		progress.sync();
		return () => { stopping = true; toast.clear(); };
	});
</script>

{#snippet nameRow(n)}
	{@const t = targets[n.name]}
	<li>
		<button type="button" class="nrow" disabled={running} onclick={() => (assign = n)}>
			<span class="ntext">
				{#if t}<b>{targetName(t)}</b><small>{n.name}{' · '}{usualText(n)}</small>{#if lostText(n)}<small class="lost">{lostText(n)}</small>{/if}{:else}<b>{n.name}</b><small>{usualText(n)}</small>{/if}
			</span>
			{#if t}<Check class="ok" aria-hidden="true" /><ChevronRight aria-hidden="true" />
			{:else if t === ''}<span class="nstate">Bleibt weg</span><ChevronRight aria-hidden="true" />
			{:else}<span class="nstate todo">Zuordnen</span>{/if}
		</button>
	</li>
{/snippet}

<main class:withbar={!!file}>
	<PageHeader title="Einheiten übernehmen" back="/einstellungen/daten" />
	<input bind:this={fileInput} class="sr-only" type="file" accept=".csv,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel" tabindex="-1" aria-label="CSV-Datei auswählen" onchange={onFile} />

	{#if file}
		<div class="card tl-set" data-import-sum>
			<h2 class="sum">{units(plan.records.length)} aus {APPS[file.app]}</h2>
			{#if plan.records.length}<p class="mute">{span(plan.from, plan.to)}{#if plan.sets}{' · '}{plural(plan.sets, 'Satz', 'Sätze')}{/if}{' · '}{plural(usedCount, 'Übung', 'Übungen')}</p>{/if}
			{#if notes.length}<ul class="notes">{#each notes as t (t)}<li>{t}</li>{/each}</ul>{/if}
			<button type="button" class="tl-textbtn" disabled={running || reading} onclick={() => fileInput.click()}>Andere Datei wählen</button>
			{#if fileError}<Message kind="error" text={fileError} />{/if}
		</div>

		{#if openRows.length}
			<h2 class="tl-group-label">{openCount ? `Wähle noch aus (${openCount})` : 'Selbst zugeordnet'}</h2>
			<ul class="card names" data-open-names>{#each openRows as n (n.name)}{@render nameRow(n)}{/each}</ul>
			{#if openCount}<p class="mute hint">Was offen bleibt, übernimmt Valo nicht.</p>{/if}
		{/if}

		{#if file.needsUnit}
			<h2 class="tl-group-label" id="imp-unit">Gewichte in der Datei</h2>
			<Segment labelledby="imp-unit" options={[{ key: 'kg', label: 'Kilogramm' }, { key: 'lb', label: 'Pfund (lb)' }]} bind:value={unit} disabled={running} onchange={unitChanged} />
		{/if}

		{#if dumbbellRow}
			<h2 class="tl-group-label" id="imp-db">Kurzhanteln eingetragen</h2>
			<Segment labelledby="imp-db" options={[{ key: 'each', label: 'Je Hantel' }, { key: 'both', label: 'Beide zusammen' }]} bind:value={dumbbells} disabled={running} onchange={() => (touched = true)} />
			<p class="mute hint">In der Datei: {dumbbellRow.name}, meist {numDe(Math.round(dumbbellRow.usual.kg * 100) / 100)}{nb}{dumbbellRow.usual.unit || unit}.</p>
		{/if}

		{#if knownRows.length}
			<h2 class="tl-group-label">Erkannt ({knownRows.length})</h2>
			<ul class="card names" data-known-names>{#each knownRows as n (n.name)}{@render nameRow(n)}{/each}</ul>
		{/if}
	{:else}
		{#if result}
			<div class="card tl-set" data-import-done>
				<h2 class="sum" role="status"><OkText text="{units(result.n)} übernommen" ok saved /></h2>
				<p>Sie stehen im Verlauf. Bestwerte und „Letztes Mal“ rechnen ab jetzt mit ihnen.</p>
				{#if result.left}<p class="mute">{plural(result.left, 'Übung', 'Übungen')} der Datei {result.left === 1 ? 'ist' : 'sind'} nicht dabei. Zum Ergänzen die Einheiten zurücknehmen und die Datei noch einmal wählen.</p>{/if}
				{#if result.failed}<Message kind="error" text="{units(result.failed)} hat der Server nicht angenommen." />{/if}
				<a class="btn primary" href="/verlauf?tab=einheiten">Zum Verlauf</a>
			</div>
		{:else}
			<div class="card tl-set">
				<p>Valo liest die CSV-Datei, die Strong oder Hevy beim Export erstellt, und zeigt dir vor dem Übernehmen alles an.</p>
				<NetOnly verb="Übernehmen" />
				{#if fileError}<Message kind="error" text={fileError} />{/if}
				<button type="button" class="primary pick" disabled={reading || !!removing || !net.online} onclick={() => fileInput.click()}><FileUp aria-hidden="true" />{reading ? 'Datei wird gelesen …' : 'Datei wählen'}</button>
				<Disclosure summary="So kommst du an die Datei" variant="info">
					<ul class="how">
						<li><b>Strong:</b> In den Einstellungen „Export Strong Data“ wählen und die Datei sichern.</li>
						<li><b>Hevy:</b> Im Profil die Einstellungen öffnen, dann „Export &amp; Import Data“, „Export Data“ und „Export Workouts“ wählen.</li>
						<li>Die Datei bleibt auf deinem Gerät. Hochgeladen werden nur die Einheiten, die du übernimmst.</li>
					</ul>
				</Disclosure>
			</div>
		{/if}
		{#if groups.length}
			<h2 class="tl-group-label">Übernommen</h2>
			<ul class="card names" data-imported>
				{#each groups as g (g.app)}
					<li class="grow">
						<span class="ntext"><b>{APPS[g.app]}</b><small>{units(g.ids.length)}{' · '}{span(g.from, g.to)}</small></span>
						<button type="button" class="tl-textbtn" disabled={!!removing || !net.online} onclick={() => (undoGroup = g)} aria-label="{removing === g.app ? 'Wird gelöscht …' : 'Zurücknehmen'}: Einheiten aus {APPS[g.app]}">{removing === g.app ? 'Wird gelöscht …' : 'Zurücknehmen'}</button>
					</li>
				{/each}
			</ul>
			{#if undoError}<Message kind="error" text={undoError} />{/if}
		{/if}
	{/if}
</main>

{#if file}
	<ActionBar>
		{#if running}
			<p class="prog" role="status">{count(done)} von {units(total)}{' · '}Lass die App offen</p>
			<div class="bar" role="progressbar" aria-label="Übernehmen" aria-valuemin="0" aria-valuemax={total} aria-valuenow={done}><span style:--p={total ? done / total : 0}></span></div>
			<button type="button" class="secondary" disabled={stopping} onclick={() => (stopping = true)}>{stopping ? 'Wird angehalten …' : 'Anhalten'}</button>
		{:else}
			{#if runError}<Message kind="error" text={runError} />{/if}
			<NetOnly verb="Übernehmen" />
			{#if plan.records.length}<button type="button" class="primary" disabled={!net.online} onclick={run}>{units(plan.records.length)} übernehmen</button>
			{:else}<button type="button" class="secondary" onclick={closeFile}>Datei schließen</button>{/if}
		{/if}
	</ActionBar>
{/if}

<AssignSheet row={assign} sub={assign ? usualText(assign) : ''} target={assign ? targets[assign.name] || '' : ''} exercises={pickable} onpick={(t) => setTarget(assign.name, t)} onsearch={() => { searchFor = assign; assign = null; }} onclose={() => (assign = null)} />
<ExercisePicker open={!!searchFor} mode="replace" title={searchFor ? `„${searchFor.name}“ zuordnen` : ''} newName={searchFor?.name || ''} exercises={pickable} {uid} oncreated={created} onpick={(keys) => keys[0] && setTarget(searchFor.name, keys[0])} onclose={() => (searchFor = null)} />
<ConfirmSheet open={!!undoGroup} title="Übernommene Einheiten löschen?" text={undoGroup ? `${units(undoGroup.ids.length)} aus ${APPS[undoGroup.app]} verschwinden aus Valo, auch wenn du sie hier bearbeitet hast. Mit der Datei kannst du sie wieder übernehmen.` : ''} confirmLabel="Einheiten löschen" onconfirm={undoImport} onclose={() => (undoGroup = null)} />
<ConfirmSheet open={guard.open} title={running ? 'Übernehmen anhalten?' : 'Zuordnung verwerfen?'} text={running ? 'Was schon übernommen ist, bleibt. Mit derselben Datei kannst du später weitermachen.' : 'Deine Auswahl für diese Datei geht verloren.'} confirmLabel={running ? 'Übernehmen anhalten' : 'Zuordnung verwerfen'} cancelLabel={running ? 'Abbrechen' : 'Weiter bearbeiten'} onconfirm={guard.confirm} onclose={guard.close} />
<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<style>
	.withbar { padding-bottom: calc(120px + env(safe-area-inset-bottom)); }
	.sum { margin: 0; font: var(--acc-title-font); font-size: var(--fs-3xl); }
	.tl-set > .tl-textbtn { justify-self: start; }
	.notes, .how { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.hint { margin: 8px 2px 0; }
	.names { list-style: none; margin: 0; padding: 0 14px; display: grid; }
	.names li + li { border-top: 1px solid var(--border); }
	.nrow { width: 100%; min-height: 56px; padding: 8px 0; display: flex; align-items: center; gap: 10px; border: 0; background: transparent; box-shadow: none; color: var(--foreground); text-align: left; font: inherit; }
	.grow { min-height: 56px; padding: 8px 0; display: flex; align-items: center; gap: 10px; }
	.ntext { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.ntext b { font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.ntext small { font-size: var(--fs-sm); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.ntext .lost { color: var(--warning-ink); }
	.nstate { flex: none; font-size: var(--fs-md); color: var(--muted-foreground); }
	.nstate.todo { color: var(--primary-ink); font-weight: 600; }
	.nrow :global(svg) { width: 18px; height: 18px; flex: none; color: var(--muted-foreground); }
	.nrow :global(svg.ok) { color: var(--success-ink); }
	.pick { gap: 8px; }
	.pick :global(svg) { width: 18px; height: 18px; }
	.prog { margin: 0; font-size: var(--fs-md); text-align: center; font-variant-numeric: tabular-nums; }
	.bar { height: 8px; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--muted); overflow: hidden; }
	.bar span { display: block; height: 100%; background: var(--info); transform-origin: left; transform: scaleX(var(--p, 0)); transition: transform 200ms var(--ease-out); }
</style>
