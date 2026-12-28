<script>
	// Einstellungen → Darstellung → „Farben anpassen“ (R5): eigene Farben für das gewählte Design, nur auf diesem Gerät.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import ColorSettings from '$lib/ColorSettings.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster } from '$lib/toast.svelte.js';
	import { THEME_CHOICES, themePref, resolvedMode } from '$lib/appearance';

	const toast = toaster();
	const theme = themePref();
	let mode = $state(resolvedMode());

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const onMode = () => (mode = resolvedMode());
		addEventListener('tl-mode', onMode);
		return () => { removeEventListener('tl-mode', onMode); toast.clear(); };
	});
</script>

<main>
	<PageHeader title="Farben" back="/einstellungen/darstellung" sub={`Für das Design „${THEME_CHOICES.find((c) => c.key === theme)?.label}“.`} />
	<div class="card"><ColorSettings {theme} {mode} {toast} /></div>
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<style>
	.card { margin-top: var(--section-gap); }
</style>
