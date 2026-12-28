<script>
	// Einstellungen → „Darstellung“ (Gerätedaten, wirkt sofort): Hell oder dunkel, Design, eigene Farben auf der Seite dahinter.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import Palette from '@lucide/svelte/icons/palette';
	import SunMoon from '@lucide/svelte/icons/sun-moon';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Segment from '$lib/Segment.svelte';
	import ThemePicker from '$lib/ThemePicker.svelte';
	import SettingLink from '$lib/SettingLink.svelte';
	import { MODE_CHOICES, modePref, resolvedMode, setMode, setTheme, themePref, colorsPref } from '$lib/appearance';

	let modeV = $state(modePref());
	let modeNow = $state(resolvedMode());
	let themeV = $state(themePref());
	const ownColors = colorsPref();
	const pickMode = (m) => { modeV = m; modeNow = setMode(m); };
	const pickTheme = (t) => { if (t === themeV) return; themeV = t; modeNow = setTheme(t); };
	const MODE_ICONS = { auto: SunMoon, light: Sun, dark: Moon };
	const modeOptions = MODE_CHOICES.map((c) => ({ ...c, icon: MODE_ICONS[c.key] }));
	const modeHelp = $derived(modeV === 'auto' ? `Wie das Gerät, gerade ${modeNow === 'dark' ? 'dunkel' : 'hell'}. Gilt nur auf diesem Gerät.` : 'Gilt nur auf diesem Gerät.');

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		// Systemwechsel bei „Automatisch“
		const onMode = () => { modeV = modePref(); modeNow = resolvedMode(); };
		addEventListener('tl-mode', onMode);
		return () => removeEventListener('tl-mode', onMode);
	});
</script>

<main>
	<PageHeader title="Darstellung" back="/einstellungen" />

	<h2 id="mode-label" class="tl-group-label">Hell oder dunkel</h2>
	<Segment options={modeOptions} value={modeV} labelledby="mode-label" onchange={pickMode} />
	<p class="mute help" aria-live="polite">{modeHelp}</p>

	<h2 id="theme-label" class="tl-group-label">Design</h2>
	<ThemePicker value={themeV} labelledby="theme-label" onchange={pickTheme} />

	<div class="tl-acc colors">
		<SettingLink icon={Palette} title="Farben anpassen" value={ownColors[themeV] ? 'Eigene' : ''} href="/einstellungen/darstellung/farben" />
	</div>
</main>

<style>
	.help { margin: 8px 0 0; font-size: var(--fs-md); }
	.colors { margin-top: 16px; }
</style>
