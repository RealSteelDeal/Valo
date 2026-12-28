<!--
	Medaille eines Meilensteins (Animationskonzept C3 d, Erfolge EF-2): Die Medaille dreht sich wie eine geworfene
	Münze herein (1,3 s, seit 28. 12. 2026), beim Aufkommen geht ein Strahlenkranz einmal auf und verblasst (800 ms), dahinter ein goldener Schein in
	`--record` (900 ms, `glowOnce`). Einmal, nie in Schleife, nur transform und opacity. Reduzierte Bewegung: nur
	Einblenden und ein kurzer Schein (400 ms, CSS). Gesteuert über `moments` (motion.js): `run()` gibt die Dauer
	zurück, `end()` setzt den Endzustand ohne Bewegung.
-->
<script>
	import Medal from '@lucide/svelte/icons/medal';
	import { play, reducedMotion, glowOnce, EASE_OUT } from './motion.js';
	import { coinIn, COIN_MS } from './fx.js';

	let { size = 48 } = $props();
	let medal = $state();
	let rays = $state();
	let pre = $state(true); // bis `run()` bzw. `end()` (die Warteschlange ruft immer eines davon)
	const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
	const LAND_MS = COIN_MS * 0.8; // Strahlen und Schein, sobald sie aufkommt

	/** Feier abspielen; gibt die Dauer in ms für die Warteschlange zurück. */
	export function run() {
		pre = false;
		if (reducedMotion()) {
			play(medal, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
			glowOnce(medal, { tone: 'record', ms: 400 });
			return 400;
		}
		coinIn(medal);
		play(rays, [{ opacity: 0, transform: 'scale(0.55) rotate(-8deg)' }, { opacity: 1, offset: 0.35 }, { opacity: 0, transform: 'scale(1.15) rotate(0deg)' }], { duration: 800, delay: LAND_MS, easing: EASE_OUT, fill: 'backwards' });
		setTimeout(() => { if (medal?.isConnected) glowOnce(medal, { tone: 'record', ms: 900 }); }, LAND_MS);
		return LAND_MS + 900;
	}
	/** Endzustand ohne Bewegung (Moment kam nicht an die Reihe). */
	export function end() {
		pre = false;
	}
</script>

<span class="tl-celebrate" class:pre style="--cel-size: {size}px" data-testid="celebrate">
	<svg class="rays" bind:this={rays} viewBox="-50 -50 100 100" aria-hidden="true">
		{#each RAYS as deg (deg)}<line x1="0" y1="-31" x2="0" y2="-44" transform="rotate({deg})" />{/each}
	</svg>
	<span class="medal" bind:this={medal}><Medal aria-hidden="true" /></span>
</span>

<style>
	.tl-celebrate { position: relative; display: inline-grid; place-items: center; flex: none; width: var(--cel-size); height: var(--cel-size); }
	.rays { position: absolute; inset: -40%; width: 180%; height: 180%; opacity: 0; pointer-events: none; overflow: visible; }
	.rays line { stroke: var(--record); stroke-width: 4; stroke-linecap: round; }
	.medal { position: relative; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; background: var(--record); color: var(--on-record); }
	.medal :global(svg) { width: 56%; height: 56%; }
	.pre .medal { opacity: 0; }
</style>
