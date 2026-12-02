<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { flush, onOutbox } from '$lib/outbox';
	import { onLocalTap } from '$lib/localNotify';
	import { syncPhaseLog } from '$lib/phase';
	import { refreshPush } from '$lib/push';
	import { pb } from '$lib/pb';
	import { page } from '$app/state';
	import TabBar from '$lib/TabBar.svelte';
	import '../app.css';

	let { children } = $props();
	let authed = $state(pb.authStore.isValid);
	pb.authStore.onChange(() => (authed = pb.authStore.isValid));
	const TOP = ['/', '/einheiten', '/auswertung', '/einstellungen'];
	const showTabs = $derived(authed && TOP.includes(page.url.pathname.replace(/\/$/, '') || '/'));

	onMount(() => {
		(async () => {
			if (pb.authStore.isValid && navigator.onLine) {
				try { await pb.collection('users').authRefresh(); } catch (e) { if (e?.status === 401) pb.authStore.clear(); }
			}
			flush();
			syncPhaseLog();
			refreshPush();
		})();
		// iPhone-App: Mitteilung antippen öffnet ihre Seite; Upload/Speichern plant Erinnerungen neu.
		let t;
		const unOutbox = onOutbox(() => { clearTimeout(t); t = setTimeout(refreshPush, 2000); });
		const unTap = onLocalTap((url) => goto(url));
		// iOS WebKit zeigt :active nur, wenn ein touchstart-Listener existiert.
		const noop = () => {};
		document.addEventListener('touchstart', noop, { passive: true });
		return () => { unOutbox(); unTap.then((f) => f()); clearTimeout(t); document.removeEventListener('touchstart', noop); };
	});
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
</svelte:head>

{@render children()}
{#if showTabs}<TabBar />{/if}
