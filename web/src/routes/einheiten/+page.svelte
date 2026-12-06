<script>
	// Alter Pfad (V20 b): Die Einheiten-Liste ist das Segment „Einheiten“ in „Verlauf“; Hinweise wie
	// `?gespeichert` reicht die Weiterleitung durch.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { legacyTarget } from '$lib/nav';
	onMount(() => { goto(legacyTarget('/einheiten', location.search, location.hash), { replaceState: true }); });
</script>
