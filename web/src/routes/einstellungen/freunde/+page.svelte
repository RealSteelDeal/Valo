<script>
	// Einstellungen → „Freunde“ (F7): einladen, Einladungen und Codes zum Zurücksetzen.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import InviteSettings from '$lib/InviteSettings.svelte';
	import { net } from '$lib/net.svelte.js';

	onMount(() => { if (!pb.authStore.isValid) goto('/'); });
</script>

<main>
	<PageHeader title="Freunde" back="/einstellungen" />
	<div class="card inv-card"><InviteSettings online={net.online} /></div>
</main>

<style>
	.inv-card { margin-top: var(--section-gap); }
</style>
