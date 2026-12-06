<script>
	// Alter Pfad (V20 b): Die Auswertung ist jetzt „Verlauf“. Bleibt gültig für Links älterer Stände und den
	// Wochenrückblick (Web Push und lokale Mitteilungen öffnen „/auswertung“).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { legacyTarget } from '$lib/nav';
	onMount(() => { goto(legacyTarget('/auswertung', location.search, location.hash), { replaceState: true }); });
</script>
