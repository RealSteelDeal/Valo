<!--
	Einstellungen → Konto → „Daten“ (Verschlanken N14, Konzept Einfach 3.0): die CSV-Exporte an einem Ort.
	Einheiten (eine Zeile pro Satz, Cardio-Teil und sonstiger Aktivität, inkl. noch nicht hochgeladener) und
	Körperdaten (mit eigenen Messwerten am Ende). Auswertung und Körper verlinken hierher.
	active: erst laden, wenn das Akkordeon offen ist (der Abruf aller Einheiten soll die Einstellungen nicht bremsen).
-->
<script>
	import { serverDate } from './dates.js';
	import Skeleton from './Skeleton.svelte';
	import { onMount } from 'svelte';
	import { loadCatalog, cachedCatalog } from './data.js';
	import { readOutbox, onOutbox } from './outbox.js';
	import { readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from './activityOutbox.js';
	import { loadStatsData, knownEntries, buildActivities, toCsv, fmtDate } from './stats.js';
	import { bodyLog, bodyCsv } from './body.js';
	import { bodyMore, moreCsvColumns } from './bodyMore.js';
	import { csvBlob, csvName } from './download.js';
	import { saveFile, NO_FILE_WAY, SHARE_FAILED } from './fileOut.js';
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

	const entries = $derived(data ? knownEntries(data, catalog, { outbox }) : []);
	const activities = $derived(data ? buildActivities(data, actQueue, recentActivityUploads(actUploaded, data.at)) : []);
	const rows = $derived(entries.reduce((a, e) => a + e.sets.length + e.cardio.length, 0) + activities.length);
	const span = $derived.by(() => {
		const t = [...entries, ...activities].map((x) => +serverDate(x.started)).filter(Number.isFinite);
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
	// Ohne Netz zeigt der Export den Cache-Stand (wie die Auswertung „Stand vom …“; „Offline“ sagt die Hinweisleiste, A41); kommt das Netz zurück, neu laden
	const fmtWhen = (iso) => new Date(iso).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

	// In der iPhone-App über das Teilen-Blatt (SW-05); ohne Weg ein Hinweis statt eines Knopfs ohne Wirkung
	let noWay = $state({ part: '', text: '' });
	const save = (text, name, part) => saveFile(csvBlob(text), name).then((r) => { noWay = r === 'none' ? { part, text: NO_FILE_WAY } : { part: '', text: '' }; }).catch(() => { noWay = { part, text: SHARE_FAILED }; });
	const sessionsCsv = () => save(toCsv(entries, catalog.exercises, activities), csvName('valo'), 'sessions');
	const bodyCsvFile = () => save(bodyCsv(log, { columns: moreCsvColumns(more), log: more.log }), csvName('koerper'), 'body');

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
		<p>Eine Zeile je Satz, Ausdauer-Teil und sonstiger Aktivität, mit Datum in jeder Zeile.</p>
		{#if data}
			{#if data.offline}<p class="mute offl" role="status" data-export-offline><CloudOff aria-hidden="true" />{data.at ? `Stand vom ${fmtWhen(data.at)}` : 'Ohne Netz noch keine Einheiten geladen'}</p>{/if}
			{#if !rows && !data.offline}
				<!-- L-Z15: leerer Zustand als Satz statt Nullen und gesperrtem Knopf -->
				<p class="mute" data-export-empty>Noch keine Einheiten. Die CSV gibt es nach deiner ersten Einheit.</p>
			{:else}
			<p class="mute counts">{plural(entries.length, 'Einheit', 'Einheiten')}{#if activities.length}{' · '}{plural(activities.length, 'sonstige Aktivität', 'sonstige Aktivitäten')}{/if} · {plural(rows, 'Zeile', 'Zeilen')}{#if span}{' · '}{fmtDate(span[0])} bis {fmtDate(span[1])}{/if}</p>
			{#if pending}<p class="mute">Noch nicht Hochgeladenes ist enthalten und in der Spalte „Status“ markiert.</p>{/if}
			{/if}
		{:else}
			<Skeleton kind="lines" rows={2} label="Daten werden geladen …" testid="export-skeleton" />
		{/if}
		{#if !data || rows || data.offline}<button disabled={!rows} onclick={sessionsCsv}><Download aria-hidden="true" />Einheiten als CSV</button>{/if}
		{#if noWay.part === 'sessions'}<p class="mute" role="status" data-no-file-way>{noWay.text}</p>{/if}
	</div>
	<div class="part">
		<h5>Körperdaten</h5>
		<p>Gewicht, Körperfett, Umfänge und eigene Messwerte, ein Eintrag je Tag.</p>
		{#if log.length}
			<p class="mute counts">{plural(log.length, 'Eintrag', 'Einträge')}</p>
			<button onclick={bodyCsvFile}><Download aria-hidden="true" />Körperdaten als CSV</button>
			{#if noWay.part === 'body'}<p class="mute" role="status" data-no-file-way>{noWay.text}</p>{/if}
		{:else}
			<p class="mute" data-body-empty>Noch keine Körperdaten.</p>
		{/if}
	</div>
</div>

<style>
	.dx { display: grid; gap: 14px; border-top: 1px solid var(--border); padding-top: 12px; }
	.dx > h4 { margin: 0 0 -6px; }
	.dx p { margin: 0; font-size: var(--fs-md); }
	.part { display: grid; gap: 8px; }
	.part + .part { border-top: 1px solid var(--border); padding-top: 12px; }
	.part h5 { margin: 0; font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.part button { gap: 8px; }
	.part button :global(svg) { width: 18px; height: 18px; }
	.offl { display: flex; align-items: center; gap: 6px; }
	.offl :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
