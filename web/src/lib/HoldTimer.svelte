<script>
	// Halte-Timer an einem Dehn-Item (L-E27): runder Knopf „30 s“, Tipp startet einen kleinen Ring im Item. Am Ende jeder
	// Runde das Signal vom Pausenende in klein (Ton `hold`, Vibration); bei „je Seite“ folgt „Seite 2“, nach der letzten
	// Runde hakt der Timer das Item ab (`ondone`). Kein Selbstsprung (M-02): Schritt und Pause bleiben wie beim Haken von
	// Hand. Der Haken von Hand bleibt daneben. Zustand nur auf dem Gerät (ein Halten dauert Sekunden, kein `tl-live`).
	import { onDestroy } from 'svelte';
	import { holdRounds, holdRoundLabel, holdLeft } from './hold.js';
	import { beep } from './sound.js';
	import { haptic } from './haptic.js';

	/** it: Dehn-Item ({ name, hold, side, sets }); done: schon abgehakt; ondone(): nach der letzten Runde */
	let { it, done = false, ondone } = $props();

	const total = $derived(holdRounds(it));
	const sec = $derived(Number(it?.hold) || 0);
	let round = $state(0);
	let startedAt = $state(null);
	let now = $state(Date.now());
	let tickId = null;
	const left = $derived(startedAt == null ? sec : holdLeft(startedAt, sec, now));
	const label = $derived(holdRoundLabel(it, round));

	function stopTick() {
		clearInterval(tickId);
		tickId = null;
	}
	function start() {
		startedAt = Date.now();
		now = startedAt;
		stopTick();
		tickId = setInterval(step, 250);
	}
	function cancel() {
		stopTick();
		startedAt = null;
	}
	function step() {
		now = Date.now();
		if (startedAt == null || holdLeft(startedAt, sec, now) > 0) return;
		stopTick();
		startedAt = null;
		beep('hold');
		haptic('success');
		if (round + 1 >= total) {
			round = 0;
			ondone?.();
		} else round += 1;
	}
	onDestroy(stopTick);
	// Von Hand abgehakt: ein laufendes Halten endet still
	$effect(() => { if (done) { stopTick(); startedAt = null; round = 0; } });
</script>

{#if total && !done}
	<div class="hold" data-hold={it.id}>
		{#if startedAt != null}
			<button class="ring running" aria-label="{left}&nbsp;s noch{label ? `, ${label}` : ''}: Halten abbrechen, {it.name}" onclick={cancel}>
				<svg viewBox="0 0 44 44" aria-hidden="true">
					<circle class="track" cx="22" cy="22" r="19" />
					<circle class="fill" cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="{Math.min(100, (1 - left / sec) * 100)} 100" />
				</svg>
				<span class="num">{left}</span>
			</button>
		{:else}
			<button class="ring" aria-label="{sec}&nbsp;s: {label ? `${label} ` : ''}halten starten, {it.name}" onclick={start}><span class="num">{sec}&nbsp;s</span></button>
		{/if}
		{#if label}<span class="side">{label}</span>{/if}
	</div>
{/if}

<style>
	.hold { display: flex; align-items: center; gap: 6px; flex: none; }
	.ring {
		position: relative; display: grid; place-items: center; width: 44px; height: 44px; min-height: 44px; padding: 0; border-radius: 50%;
		border: 2px solid var(--line); background: var(--card); color: var(--ink); font: 700 var(--fs-xs) var(--font-sans); font-variant-numeric: tabular-nums;
	}
	.ring.running { border-color: transparent; }
	.ring svg { position: absolute; inset: -2px; width: 44px; height: 44px; transform: rotate(-90deg); }
	.ring circle { fill: none; stroke-width: 3; }
	.track { stroke: var(--line); }
	.fill { stroke: var(--primary); stroke-linecap: round; }
	.running .num { font-size: var(--fs-md); }
	.side { font-size: var(--fs-sm); color: var(--mute); white-space: nowrap; }
</style>
