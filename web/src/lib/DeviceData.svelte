<!--
	Einstellungen → „Daten und Datenschutz“, „Nur auf diesem Gerät“ (30. 12. 2026): was noch nicht am Server ist, je Art eine
	Zeile mit Weg dorthin und Grund (deviceData.js), „Jetzt hochladen“, solange es mit Netz helfen kann, und der letzte
	Abgleich. Wartet nichts, nur „Alles hochgeladen“.
-->
<script>
	import { onMount, untrack } from 'svelte';
	import { pb } from './pb.js';
	import { net } from './net.svelte.js';
	import { readOutbox, onOutbox } from './outbox.js';
	import { readActivityQueue, onActivityQueue } from './activityOutbox.js';
	import { readPhotoQueue, onPhotoQueue } from './photoQueue.js';
	import { canUploadPlain } from './photos.js';
	import { readWait, onDeleteWait } from './deleteHidden.js';
	import { waitingUserFields, onUserFields, syncedAt, syncUserFields } from './userField.js';
	import { liveSync, liveWaiting, wakeLive } from './liveSync.svelte.js';
	import { live } from './live.svelte.js';
	import { vaultStatus, refreshVaultStatus, onVaultChange } from './vaultSetup.js';
	import { uploadsHeld, onConsent } from './consent.js';
	import { uploadAll } from './accountApi.js';
	import { deviceRows, deviceNote, syncedText } from './deviceData.js';
	import SettingLink from './SettingLink.svelte';
	import OkText from './OkText.svelte';
	import Message from './Message.svelte';

	let st = $state(null); // { rows, held, synced }, null = noch nicht gelesen
	let busy = $state(false);
	let failed = $state(false);
	const canUpload = $derived(!!st && !st.held && net.online && st.rows.some((r) => r.auto));
	const note = $derived(st ? deviceNote(st.rows, { online: net.online, held: st.held }) : '');

	let run = 0;
	let timer;
	let card = $state();
	async function refresh() {
		const no = ++run;
		const photos = await readPhotoQueue({ strict: true }).catch(() => null);
		if (no !== run) return;
		const vault = vaultStatus();
		const now = Date.now();
		const waits = readWait().wait;
		// Rückgängig-Frist: noch wartet niemand auf den Server; nach ihrem Ende neu lesen (ohne Netz meldet sich nichts)
		const next = Math.min(...waits.filter((x) => x.due > now).map((x) => x.due));
		clearTimeout(timer);
		if (Number.isFinite(next)) timer = setTimeout(refresh, next - now + 500);
		st = {
			rows: deviceRows({
				units: readOutbox(),
				activities: readActivityQueue(),
				photos,
				sealed: !canUploadPlain(pb.authStore.record) && vault !== 'open',
				fields: waitingUserFields(),
				deletes: waits.filter((x) => !(x.due > now)).length,
				live: liveWaiting(),
				vault
			}),
			held: uploadsHeld(),
			synced: syncedText(syncedAt())
		};
		if (!st.rows.some((r) => r.auto)) failed = false;
	}

	async function upload() {
		busy = true;
		failed = false;
		await Promise.all([uploadAll(), wakeLive()]);
		await refresh();
		busy = false;
		// offener Konflikt: das Sheet fragt schon, was gilt
		failed = st.rows.some((r) => r.auto) && !liveSync.conflict;
		// Der Knopf ist weg: Tastatur und Vorlesen bleiben beim Ergebnis
		if (!failed && !st.rows.some((r) => r.auto)) card?.focus({ preventScroll: true });
	}

	// Stand der laufenden Einheit am Server (liveSync.from) und das Netz sind reaktiv, der Rest meldet sich selbst
	$effect(() => { void liveSync.from; void liveSync.conflict; void live.s; void net.online; untrack(refresh); });
	onMount(() => {
		const off = [onOutbox, onActivityQueue, onPhotoQueue, onDeleteWait, onUserFields, onVaultChange, onConsent].map((on) => on(() => refresh()));
		syncUserFields();
		refreshVaultStatus().then(() => refresh());
		return () => { run = NaN; clearTimeout(timer); off.forEach((f) => f()); };
	});
</script>

<div data-device-data>
	{#if st?.rows.length}
		<div class="tl-acc">
			{#each st.rows as r (r.key)}<SettingLink title={r.title} value={r.value} flags={r.flags} href={r.href} />{/each}
		</div>
	{/if}
	<div class:card={!st?.rows.length} class:mt-3={!!st?.rows.length} role="status" tabindex="-1" bind:this={card}>
		{#if !st}<p class="mute m-0">Wird geprüft …</p>
		{:else}
			{#if !st.rows.length}<p class="m-0"><OkText text="Alles hochgeladen" ok /></p>{/if}
			{#if note}<p class="m-0">{note}</p>{/if}
			{#if st.synced}<p class="mute m-0">{st.synced}</p>{/if}
		{/if}
	</div>
	{#if failed && !busy && net.online}<Message kind="error" class="mt-3" text="Noch nicht alles hochgeladen. In ein paar Minuten noch einmal versuchen." />{/if}
	{#if canUpload || busy}<button class="secondary mt-3" disabled={busy} aria-busy={busy} onclick={upload}>{busy ? 'Lädt hoch …' : 'Jetzt hochladen'}</button>{/if}
</div>
