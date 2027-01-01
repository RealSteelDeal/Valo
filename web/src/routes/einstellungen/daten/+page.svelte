<script>
	// Einstellungen → „Daten und Datenschutz“: was nur auf dem Gerät liegt (30. 12. 2026), Einwilligungen (F6), „Einheiten übernehmen“ (Strong, Hevy) und die Exporte (JSON, CSV).
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import ConsentSettings from '$lib/ConsentSettings.svelte';
	import JsonExport from '$lib/JsonExport.svelte';
	import DeviceData from '$lib/DeviceData.svelte';
	import SettingLink from '$lib/SettingLink.svelte';
	import DataExport from '$lib/DataExport.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster } from '$lib/toast.svelte.js';
	import { net } from '$lib/net.svelte.js';

	const toast = toaster();
	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		return () => toast.clear();
	});
</script>

<main>
	<PageHeader title="Daten und Datenschutz" back="/einstellungen" />

	<h2 class="tl-group-label" id="geraet">Nur auf diesem Gerät</h2>
	<DeviceData />

	<h2 class="tl-group-label">Einwilligungen</h2>
	<div class="card" id="datenschutz"><ConsentSettings {toast} online={net.online} /></div>

	<h2 class="tl-group-label">Aus einer anderen App</h2>
	<div class="tl-acc"><SettingLink title="Einheiten übernehmen" value="Strong, Hevy" href="/einstellungen/daten/import" /></div>

	<h2 class="tl-group-label" id="export">Alles als Datei</h2>
	<div class="card"><JsonExport /></div>

	<h2 class="tl-group-label">Tabellen (CSV)</h2>
	<div class="card"><DataExport /></div>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />
