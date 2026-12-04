<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { flush, onOutbox } from '$lib/outbox';
	import { onLocalTap } from '$lib/localNotify';
	import { adoptPendingPhase } from '$lib/goal';
	import { syncUserFields } from '$lib/userField';
	import { claimDevice, leaveOldAccount } from '$lib/account';
	import { stopRecording } from '$lib/hr';
	// Kontofelder hier laden: syncUserFields() gleicht nur ab, was schon registriert ist.
	import '$lib/profile';
	import '$lib/body';
	import '$lib/exNotes';
	import '$lib/plates';
	import '$lib/loadsteps';
	import '$lib/coach';
	import '$lib/tips';
	import { refreshPush, releaseDevice } from '$lib/push';
	import { syncHrImports, refreshKeyStatus } from '$lib/hrImport';
	import { pb } from '$lib/pb';
	import { page } from '$app/state';
	import TabBar from '$lib/TabBar.svelte';
	import { showsTabs } from '$lib/nav';
	import '../app.css';

	let { children } = $props();
	let authed = $state(pb.authStore.isValid);
	// Puls aus Apple Health: offene Importe zuordnen und den Schlüssel-Status für die Knöpfe auffrischen.
	const hrImports = () => { if (pb.authStore.isValid) syncHrImports().catch(() => {}); };
	const hrStart = () => { hrImports(); if (pb.authStore.isValid) refreshKeyStatus().catch(() => {}); };
	pb.authStore.onChange(() => {
		const was = authed;
		authed = pb.authStore.isValid;
		if (authed && !was) hrStart(); // gerade angemeldet
	});
	const showTabs = $derived(authed && showsTabs(page.url.pathname));

	onMount(() => {
		if (pb.authStore.isValid && claimDevice(pb.authStore.record?.id)) {
			leaveOldAccount({ stopHr: stopRecording, release: releaseDevice }).finally(() => location.reload());
			return;
		}
		(async () => {
			if (pb.authStore.isValid && navigator.onLine) {
				try { await pb.collection('users').authRefresh(); } catch (e) { if (e?.status === 401) pb.authStore.clear(); }
			}
			const uploaded = flush();
			syncUserFields();
			adoptPendingPhase();
			refreshPush();
			// Nach dem Upload zuordnen: Wartende Einheiten sind dann schon am Server.
			Promise.resolve(uploaded).finally(hrStart);
		})();
		// Wie beim Start erst hochladen, dann zuordnen (sonst träfe der Abgleich wartende Einheiten mitten im Upload).
		const online = () => { syncUserFields(); adoptPendingPhase(); Promise.resolve(flush()).finally(hrImports); };
		addEventListener('online', online);
		// iPhone-App: Mitteilung antippen öffnet ihre Seite; Upload/Speichern plant Erinnerungen neu.
		let t;
		const unOutbox = onOutbox(() => { clearTimeout(t); t = setTimeout(refreshPush, 2000); });
		const unTap = onLocalTap((url) => goto(url));
		// iOS WebKit zeigt :active nur, wenn ein touchstart-Listener existiert.
		const noop = () => {};
		document.addEventListener('touchstart', noop, { passive: true });
		return () => { unOutbox(); unTap.then((f) => f()); clearTimeout(t); removeEventListener('online', online); document.removeEventListener('touchstart', noop); };
	});
</script>

{@render children()}
{#if showTabs}<TabBar />{/if}
