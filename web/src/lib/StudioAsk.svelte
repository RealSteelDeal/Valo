<!--
	Studio-Erkennung in der Einheit (Konzept studio-ios-p17.md 3.1.1, S4): Öffnet man die App weit weg vom Studio und
	läuft die Einheit seit mindestens 20 min, fragt sie einmal „Nicht mehr im Studio?“. Nichts endet von selbst. Die
	Antwort steht in `s.studioAsked` ('end' | 'stay'; gerätegebunden, `DEVICE_ONLY` in liveMerge.js); nach „Einheit
	beenden“ nennt der Abschluss den Weg, die Dauer zu korrigieren.
-->
<script>
	import { onMount } from 'svelte';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import { live, persist, elapsedSec } from './live.svelte.js';
	import { shouldAskEnd } from './studio.js';
	import { checkStudio } from './place.js';

	let { onend = undefined } = $props();

	let state = $state('unknown');
	const s = $derived(live.s);
	const ask = $derived(!!s && shouldAskEnd({ state, ended: !!s.ended, elapsedSec: elapsedSec(s.clock, Date.now()), asked: !!s.studioAsked }));

	onMount(() => {
		let gone = false;
		const check = () => checkStudio().then((v) => { if (!gone) state = v; }).catch(() => {});
		const onShow = () => { if (document.visibilityState === 'visible') check(); };
		check();
		document.addEventListener('visibilitychange', onShow);
		return () => { gone = true; document.removeEventListener('visibilitychange', onShow); };
	});

	function answer(v) {
		s.studioAsked = v;
		persist();
		if (v === 'end') onend?.();
	}
</script>

{#if ask}
	<div class="sa" role="group" aria-label="Nicht mehr im Studio?" data-testid="studio-ask">
		<p><MapPin aria-hidden="true" />Nicht mehr im Studio?</p>
		<div class="acts">
			<button class="secondary" onclick={() => answer('end')}>Einheit beenden</button>
			<button class="tl-textbtn" onclick={() => answer('stay')}>Weiter trainieren</button>
		</div>
	</div>
{:else if s?.ended && s.studioAsked === 'end'}
	<p class="mute dur" data-testid="studio-duration">Die Dauer kannst du später beim Bearbeiten korrigieren.</p>
{/if}

<style>
	.sa { display: grid; gap: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); }
	.sa p { display: flex; align-items: center; gap: 8px; margin: 0; font-size: var(--fs-base); font-weight: 600; }
	.sa p :global(svg) { width: 18px; height: 18px; flex: none; color: var(--icon, var(--muted-foreground)); }
	.acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
	.dur { margin: 0 0 12px; font-size: var(--fs-md); }
</style>
