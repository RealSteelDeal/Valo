<!--
	Studio-Erkennung auf Start (Konzept studio-ios-p17.md 3.1.1, S3): `show="line"` ist die Zeile „Studio erkannt“ oben
	in der Heute-Karte (mit Termin heute), `show="card"` die Karte „Im Studio?“ an ihrer Stelle (ohne Termin heute).
	Geprüft wird beim Öffnen und beim Zurückkehren in die App, höchstens alle 5 min (place.js); ohne Schalter, Ort oder
	Freigabe erscheint nichts. Der Standort bleibt auf dem Gerät.
-->
<script>
	import { onMount } from 'svelte';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import { startHint, dismissToday, dismissedToday } from './studio.js';
	import { checkStudio } from './place.js';

	let { show = 'line', running = false, lastEnd = 0, plannedToday = false, doneToday = false, quiet = false, onpick = undefined } = $props();

	let state = $state('unknown');
	let later = $state(dismissedToday());
	const hint = $derived(startHint({ state, running, lastEnd, plannedToday, doneToday, setup: quiet, dismissed: later }));

	onMount(() => {
		let gone = false;
		const check = () => checkStudio().then((v) => { if (!gone) state = v; }).catch(() => {});
		const onShow = () => { if (document.visibilityState === 'visible') check(); };
		check();
		document.addEventListener('visibilitychange', onShow);
		return () => { gone = true; document.removeEventListener('visibilitychange', onShow); };
	});

	function notNow() {
		dismissToday();
		later = true;
	}
</script>

{#if hint === 'line' && show === 'line'}
	<p class="sl" data-testid="studio-line"><MapPin aria-hidden="true" />Studio erkannt</p>
{:else if hint === 'card' && show === 'card'}
	<section class="sc" aria-label="Im Studio?" data-testid="studio-card">
		<MapPin aria-hidden="true" />
		<div class="body">
			<h3>Im Studio?</h3>
			<p class="mute">Heute ist keine Einheit geplant.</p>
			<div class="acts">
				<button class="primary" aria-haspopup="dialog" onclick={() => onpick?.()}>Routine wählen</button>
				<button class="tl-textbtn" onclick={notNow}>Nicht jetzt</button>
			</div>
		</div>
	</section>
{/if}

<style>
	.sl { display: flex; align-items: center; gap: 6px; margin: 0; font-size: var(--fs-sm); font-weight: 600; color: var(--foreground); }
	.sl :global(svg) { width: 16px; height: 16px; flex: none; color: var(--icon, var(--muted-foreground)); }
	.sc { display: flex; gap: 12px; padding: var(--card-pad, 16px); border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); }
	.sc > :global(svg) { width: 22px; height: 22px; flex: none; margin-top: 2px; color: var(--icon, var(--muted-foreground)); }
	.body { display: grid; gap: 6px; min-width: 0; flex: 1; }
	.body h3 { margin: 0; font-size: var(--fs-xl); }
	.body p { margin: 0; font-size: var(--fs-md); }
	.acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-top: 4px; }
</style>
