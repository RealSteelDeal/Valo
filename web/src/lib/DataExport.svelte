<!--
	Einstellungen → Konto → „Daten“ (Verschlanken N14, Konzept Einfach 3.0): die CSV-Exporte an einem Ort.
	Einheiten (eine Zeile pro Satz, Cardio-Teil und Aktivität außerhalb, inkl. noch nicht hochgeladener) und
	Körperdaten (mit eigenen Messwerten am Ende). Auswertung und Körper verlinken hierher.
	active: erst laden, wenn das Akkordeon offen ist (der Abruf aller Einheiten soll die Einstellungen nicht bremsen).
-->
<script>
	import Skeleton from './Skeleton.svelte';
	import { onMount } from 'svelte';
	import { loadCatalog, cachedCatalog } from './data.js';
	import { readOutbox, onOutbox } from './outbox.js';
	import { readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from './activityOutbox.js';
	import { loadStatsData, buildEntries, buildActivities, toCsv, fmtDate } from './stats.js';
	import { bodyLog, bodyCsv } from './body.js';
	import { bodyMore, moreCsvColumns } from './bodyMore.js';
	import { dayKey } from './phase.js';
	import { downloadCsv } from './download.js';
	import Download from '@lucide/svelte/icons/download';
	import CloudOff from '@lucide/svelte/icons/cloud-off';

	let { active = false } = $props();

	let data = $state(null);
	let loading = false;
	let catalog = $state(cachedCatalog());
	let outbox = $state(readOutbox());
	let actQueue = $state(readActivityQueue());
	let actUploaded = $state(readUploadedActivities());
	let log = $state(bodyLog.get());
	let more = $state(bodyMore.get());

	const entries = $derived(data ? buildEntries(data, outbox, catalog) : []);
	const activities = $derived(data ? buildActivities(data, actQueue, recentActivityUploads(actUploaded, data.at)) : []);
	const rows = $derived(entries.reduce((a, e) => a + e.sets.length + e.cardio.length, 0) + activities.length);
	const span = $derived.by(() => {
		const t = [...entries, ...activities].map((x) => +new Date(String(x.started).replace(' ', 'T'))).filter(Number.isFinite);
		return t.length ? [new Date(Math.min(...t)), new Date(Math.max(...t))] : null;
	});
	const pending = $derived(entries.some((e) => e.pending) || activities.some((a) => a.pending));
	const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

	async function load() {
		if (loading) return;
		loading = true;
		try {
			catalog = await loadCatalog().catch(() => catalog);
			data = await loadStatsData();
			actUploaded = readUploadedActivities();
		} finally {
			loading = false;
		}
	}
	$effect(() => { if (active && !data) load(); });
	// Ohne Netz zeigt der Export den Cache-Stand (wie die Auswertung „Offline · Stand vom …“); kommt das Netz zurück, neu laden
	const fmtWhen = (iso) => new Date(iso).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

	const sessionsCsv = () => downloadCsv(toCsv(entries, catalog.exercises, activities), `trainingslog-${new Date().toISOString().slice(0, 10)}.csv`);
	const bodyCsvFile = () => downloadCsv(bodyCsv(log, { columns: moreCsvColumns(more), log: more.log }), `koerper-${dayKey(new Date())}.csv`);

	onMount(() => {
		const offOutbox = onOutbox((items) => { outbox = items; if (!items.length && data) load(); });
		const offActs = onActivityQueue((items, rec) => { actQueue = items; if (rec) actUploaded = readUploadedActivities(); });
		const offLog = bodyLog.on((v) => (log = v));
		const offMore = bodyMore.on((v) => (more = v));
		const onOnline = () => { if (data?.offline) load(); };
		addEventListener('online', onOnline);
		return () => { offOutbox(); offActs(); offLog(); offMore(); removeEventListener('online', onOnline); };
	});
</script>

<div class="dx" data-csv-export>
	<!-- Eigene Gruppe mit Linie: Der Satz gilt nur für die Tabellen, nicht für „Alles als Datei“ darüber -->
	<h4 class="tl-group-label">Tabellen (CSV)</h4>
	<p class="mute">Für Excel: Semikolon und Dezimalkomma. Ohne Trainingsprofil und ohne Notizen zu Aktivitäten.</p>
	<div class="part">
		<h5>Einheiten</h5>
		<p>Eine Zeile pro Satz, Cardio-Teil und Aktivität außerhalb des Studios, mit Datum in jeder Zeile.</p>
		{#if data}
			{#if data.offline}<p class="mute offl" role="status" data-export-offline><CloudOff aria-hidden="true" />{data.at ? `Offline · Stand vom ${fmtWhen(data.at)}` : 'Offline · ohne Netz noch keine Einheiten geladen'}</p>{/if}
			<p class="mute counts">{plural(entries.length, 'Einheit', 'Einheiten')}{#if activities.length}{' · '}{plural(activities.length, 'Aktivität', 'Aktivitäten')}&nbsp;außerhalb{/if} · {plural(rows, 'Zeile', 'Zeilen')}{#if span}{' · '}{fmtDate(span[0])} bis {fmtDate(span[1])}{/if}</p>
			{#if pending}<p class="mute">Noch nicht Hochgeladenes ist enthalten und in der Spalte „Status“ markiert.</p>{/if}
		{:else}
			<Skeleton kind="lines" rows={2} label="Daten werden geladen …" testid="export-skeleton" />
		{/if}
		<button disabled={!rows} onclick={sessionsCsv}><Download aria-hidden="true" />Einheiten als CSV</button>
	</div>
	<div class="part">
		<h5>Körperdaten</h5>
		<p>Gewicht, Körperfett, Umfänge und eigene Messwerte, ein Eintrag je Tag.</p>
		<p class="mute counts">{plural(log.length, 'Eintrag', 'Einträge')}</p>
		<button disabled={!log.length} onclick={bodyCsvFile}><Download aria-hidden="true" />Körperdaten als CSV</button>
	</div>
</div>

<style>
	.dx { display: grid; gap: 14px; border-top: 1px solid var(--line); padding-top: 12px; }
	.dx > h4 { margin: 0 0 -6px; }
	.dx p { margin: 0; font-size: 14px; }
	.part { display: grid; gap: 8px; }
	.part + .part { border-top: 1px solid var(--line); padding-top: 12px; }
	.part h5 { margin: 0; font-size: 15px; font-weight: 600; color: var(--foreground); }
	.part button { gap: 8px; }
	.part button :global(svg) { width: 18px; height: 18px; }
	.offl { display: flex; align-items: center; gap: 6px; }
	.offl :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
