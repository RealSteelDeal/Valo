<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { flush, onOutbox } from '$lib/outbox';
	import { onLocalTap } from '$lib/localNotify';
	import { adoptPendingPhase } from '$lib/goal';
	import { syncUserFields } from '$lib/userField';
	import { claimDevice } from '$lib/account';
	// Kontofelder hier laden: syncUserFields() gleicht nur ab, was schon registriert ist.
	import '$lib/profile';
	import '$lib/body';
	import '$lib/exNotes';
	import '$lib/plates';
	import '$lib/loadsteps';
	import '$lib/coach';
	import '$lib/tips';
	import { refreshPush, releaseDevice } from '$lib/push';
	import { pb } from '$lib/pb';
	import { page } from '$app/state';
	import TabBar from '$lib/TabBar.svelte';
	import { showsTabs } from '$lib/nav';
	import '../app.css';

	let { children } = $props();
	let authed = $state(pb.authStore.isValid);
	pb.authStore.onChange(() => (authed = pb.authStore.isValid));
	const showTabs = $derived(authed && showsTabs(page.url.pathname));

	onMount(() => {
		if (pb.authStore.isValid && claimDevice(pb.authStore.record?.id)) { releaseDevice().finally(() => location.reload()); return; }
		(async () => {
			if (pb.authStore.isValid && navigator.onLine) {
				try { await pb.collection('users').authRefresh(); } catch (e) { if (e?.status === 401) pb.authStore.clear(); }
			}
			flush();
			syncUserFields();
			adoptPendingPhase();
			refreshPush();
		})();
		const online = () => { syncUserFields(); adoptPendingPhase(); };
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
