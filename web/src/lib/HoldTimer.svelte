<script>
	// Halte-Timer an einem Dehn-Item (L-E27): runder Knopf „30 s“, Tipp startet einen kleinen Ring im Item. Am Ende jeder
	// Runde das Signal vom Pausenende in klein (Ton `hold`, Vibration); bei „je Seite“ folgt „Seite 2“, nach der letzten
	// Runde hakt der Timer das Item ab (`ondone`). Kein Selbstsprung (M-02): Schritt und Pause bleiben wie beim Haken von
	// Hand. Der Haken von Hand bleibt daneben. Zustand nur auf dem Gerät (ein Halten dauert Sekunden, kein `tl-live`).
	// Die Zeit steht groß im Panel der Einheit (E-032, 31. 12. 2026: Handy am Boden, die Zahl im Ring war nicht zu lesen);
	// `onview` reicht dafür den Stand hinauf: { turn, left, sec, stage, label, start, stop }, null = Panel weg.
	import { onDestroy, untrack } from 'svelte';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import { holdRounds, holdRoundLabel, holdLeft } from './hold.js';
	import { beep } from './sound.js';
	import { haptic } from './haptic.js';
	import { countPlan, countStage, crossed } from './countdown.js';
	import { play, reducedMotion, EASE_OUT } from './motion.js';

	/** it: Dehn-Item ({ name, hold, side, sets }); done: schon abgehakt; ondone(): nach der letzten Runde */
	let { it, done = false, ondone, onstart, onview } = $props();

	const total = $derived(holdRounds(it));
	const sec = $derived(Number(it?.hold) || 0);
	let round = $state(0);
	let startedAt = $state(null);
	let turn = $state(false); // zwischen zwei Runden: „Seite wechseln“
	let now = $state(Date.now());
	let tickId = null;
	const left = $derived(startedAt == null ? sec : holdLeft(startedAt, sec, now));
	const label = $derived(holdRoundLabel(it, round));
	// Stufen wie beim Countdown (Lukas 18. 12. 2026): Gelb ab der Hälfte, Grün letzte 5 s, Puls in den letzten 3 s
	const plan = $derived(countPlan('hold', sec));
	const stage = $derived(startedAt == null ? 1 : countStage(plan, left) || 3);
	let ringEl = $state(null);
	let prevLeft = null;
	$effect(() => {
		const l = left;
		if (startedAt != null && ringEl && !reducedMotion() && crossed(plan.beats, prevLeft, l).length)
			play(ringEl, [{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 500, easing: EASE_OUT });
		prevLeft = startedAt == null ? null : l;
	});

	function stopTick() {
		clearInterval(tickId);
		tickId = null;
	}
	function start() {
		onstart?.();
		turn = false;
		startedAt = Date.now();
		now = startedAt;
		stopTick();
		tickId = setInterval(step, 250);
	}
	function cancel() {
		stopTick();
		turn = false;
		startedAt = null;
	}
	function step() {
		now = Date.now();
		if (startedAt == null || holdLeft(startedAt, sec, now) > 0) return;
		const late = now - startedAt - sec * 1000;
		stopTick();
		startedAt = null;
		if (late < 3000) beep('hold'); // nach der Rückkehr aus dem Hintergrund kein verspäteter Ton
		haptic('success');
		if (round + 1 >= total) {
			round = 0;
			ondone?.();
		} else {
			round += 1;
			turn = true;
		}
	}
	$effect(() => {
		const view = done || (startedAt == null && !turn) ? null : { turn: startedAt == null, left, sec, stage, label, start, stop: cancel };
		untrack(() => onview?.(view));
	});
	onDestroy(() => { stopTick(); onview?.(null); });
	// Von Hand abgehakt: ein laufendes Halten endet still
	$effect(() => { if (done) { stopTick(); startedAt = null; turn = false; round = 0; } });
</script>

{#if total && !done}
	<div class="hold" data-hold={it.id}>
		{#if startedAt != null}
			<button class="ring running" bind:this={ringEl} data-stage={stage} style:--hc="var(--count-{stage})" aria-label="{left}&nbsp;s noch{label ? `, ${label}` : ''}: Halten abbrechen, {it.name}" onclick={cancel}>
				<svg viewBox="0 0 44 44" aria-hidden="true">
					<circle class="track" cx="22" cy="22" r="19" />
					<circle class="fill" cx="22" cy="22" r="19" pathLength="100" stroke-dasharray="{Math.min(100, (1 - left / sec) * 100)} 100" />
				</svg>
				<Square class="stop" aria-hidden="true" />
			</button>
		{:else}
			<button class="ring" aria-label="{sec}&nbsp;s: {label ? `${label} ` : ''}halten starten, {it.name}" onclick={start}><Play aria-hidden="true" /><span class="num">{sec}&nbsp;s</span></button>
		{/if}
		{#if label}<span class="side">{label}</span>{/if}
	</div>
{/if}

<style>
	/* „Seite 1“ unter dem Ring statt daneben (Prüfung 23. 12. 2026, E-007): daneben lag der Timer bei 360 px auf dem
	   Übungsnamen, und die Ringe zweier Zeilen standen nicht in einer Flucht */
	.hold { display: flex; flex-direction: column; align-items: center; gap: 2px; flex: none; width: 52px; }
	.ring {
		position: relative; display: grid; place-items: center; width: 44px; height: 44px; min-height: 44px; padding: 0; border-radius: 50%;
		border: 2px solid var(--border); background: var(--card); color: var(--foreground); font: 700 var(--fs-xs) var(--font-sans); font-variant-numeric: tabular-nums;
	}
	/* Dreieck über der Zahl: ein Startknopf, keine Angabe (E-033) */
	.ring:not(.running) { place-content: center; gap: 1px; line-height: 1; }
	.ring:not(.running) :global(svg) { position: static; width: 12px; height: 12px; transform: none; fill: currentColor; }
	.ring.running { border-color: transparent; }
	.ring svg { position: absolute; inset: -2px; width: 44px; height: 44px; transform: rotate(-90deg); }
	.ring circle { fill: none; stroke-width: 3; }
	.track { stroke: var(--border); }
	.fill { stroke: var(--hc, var(--primary)); stroke-linecap: round; transition: stroke 600ms var(--ease-out); }
	.ring.running :global(.stop) { position: static; width: 14px; height: 14px; transform: none; fill: currentColor; }
	.side { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); text-align: center; }
</style>
