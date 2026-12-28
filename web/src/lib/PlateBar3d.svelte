<!--
	Scheiben auf der Stange (b7, 28. 12. 2026): eine Seite der Stange schräg von vorn, die schwerste Scheibe innen. Neue
	Scheiben gleiten nacheinander auf (nur transform und opacity), geänderte Gewichte ohne die schon liegenden. Nur Bild:
	Die Scheiben stehen als Text darüber („Je Seite: 20 + 5“). Reduziert: stehen gleich an ihrem Platz.
	plates: Scheiben einer Seite in kg, von innen nach außen. Farben nach dem Wettkampfsatz (Tokens --plate-*).
-->
<script>
	import { numDe } from './num.js';
	import { play, reducedMotion } from './motion.js';

	let { plates = [] } = $props();

	const TONE = { 25: '25', 20: '20', 15: '15', 10: '10', 5: '5' };
	const STEP = 2; // px je Schicht einer Scheibe
	const FIRST = -38; // hinter dem Bund
	const sizeOf = (kg) => ({ r: kg >= 15 ? 74 : kg >= 10 ? 60 : kg >= 5 ? 46 : 36, t: kg >= 20 ? 20 : kg >= 10 ? 15 : 11 });
	const discs = $derived.by(() => {
		let z = FIRST;
		return plates.map((kg) => {
			const { r, t } = sizeOf(kg);
			const d = { kg, r, t, z, tone: TONE[kg] ?? 'sm' };
			z += t + 3;
			return d;
		});
	});
	// viele Scheiben: alles kleiner, damit die äußerste im Bild bleibt
	const fit = $derived(Math.min(1, 150 / Math.max(1, (discs.at(-1)?.z ?? 0) + (discs.at(-1)?.t ?? 0))));

	let slid = 0; // so viele Scheiben sind schon aufgesteckt; nur neue gleiten
	function slide(node, { z, i }) {
		const late = Math.max(0, i - slid);
		slid = i + 1;
		if (reducedMotion()) return;
		play(node, [
			{ transform: 'translateZ(330px)', opacity: 0 }, { transform: 'translateZ(300px)', opacity: 1, offset: 0.1 },
			{ transform: `translateZ(${z - 3}px)`, offset: 0.8 }, { transform: `translateZ(${z}px)` }
		], { duration: 620, delay: 200 + late * 220, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'backwards' });
		return { destroy: () => { slid = Math.min(slid, i); } };
	}
</script>

<div class="bar3d" aria-hidden="true" data-testid="plate-bar">
	<div class="space" style:--fit={fit}>
		{#each [0, 60, 120] as deg (deg)}<span class="rod" style:transform="rotateZ({deg}deg) rotateY(90deg)"></span>{/each}
		{#each Array.from({ length: 6 }, (_, k) => -52 + k * 2) as z (z)}<span class="disc collar" style:transform="translateZ({z}px)"></span>{/each}
		{#each discs as d, i (`${i}:${d.kg}`)}
			<div class="plate" data-tone={d.tone} style:--r="{d.r}px" style:transform="translateZ({d.z}px)" use:slide={{ z: d.z, i }}>
				{#each Array.from({ length: Math.ceil(d.t / STEP) }, (_, k) => k * STEP) as k (k)}<span class="disc rim" style:transform="translateZ({k}px)"></span>{/each}
				<span class="disc face" style:transform="translateZ({d.t}px)"></span>
				<span class="kg" style:transform="translateZ({d.t + 1}px)">{numDe(d.kg)}</span>
			</div>
		{/each}
	</div>
</div>

<style>
	.bar3d { height: 190px; perspective: 620px; display: grid; place-items: center; overflow: hidden; }
	.space { position: relative; width: 0; height: 0; transform-style: preserve-3d; transform: scale(var(--fit)) rotateX(-14deg) rotateY(-52deg); }
	.space span, .plate { position: absolute; }
	.plate { transform-style: preserve-3d; --c: var(--plate-sm); }
	.plate[data-tone='25'] { --c: var(--plate-25); }
	.plate[data-tone='20'] { --c: var(--plate-20); }
	.plate[data-tone='15'] { --c: var(--plate-15); }
	.plate[data-tone='10'] { --c: var(--plate-10); }
	.plate[data-tone='5'] { --c: var(--plate-5); }
	.disc { width: calc(2 * var(--r)); height: calc(2 * var(--r)); left: calc(-1 * var(--r)); top: calc(-1 * var(--r)); border-radius: 50%; }
	.rod { left: -150px; top: -7px; width: 300px; height: 14px; background: linear-gradient(180deg, var(--plate-steel-dark), var(--plate-steel) 40%, var(--plate-steel-dark)); }
	.collar { --r: 19px; background: linear-gradient(90deg, var(--plate-steel-dark), var(--plate-steel) 45%, var(--plate-steel-dark)); }
	.rim, .face { background: var(--c); }
	/* eigener Block: einen Ersatzwert in derselben Regel streicht Lightning CSS (Safari < 16.2 kennt color-mix nicht) */
	@supports (color: color-mix(in oklch, red, blue)) {
		.rim { background: linear-gradient(90deg, color-mix(in oklch, var(--c), oklch(0 0 0) 55%), color-mix(in oklch, var(--c), oklch(0 0 0) 20%) 40%, color-mix(in oklch, var(--c), oklch(0 0 0) 60%)); }
		.face { background: radial-gradient(circle, var(--plate-steel) 0 14%, color-mix(in oklch, var(--c), oklch(0 0 0) 45%) 15% 24%, var(--c) 26% 74%, color-mix(in oklch, var(--c), oklch(1 0 0) 22%) 77% 84%, var(--c) 86%); }
	}
	.kg { width: 60px; left: -30px; top: calc(-.93 * var(--r)); text-align: center; font: 800 var(--fs-xl)/1.4 var(--font-display); color: var(--plate-text); font-variant-numeric: tabular-nums; }
	.plate[data-tone='5'] .kg, .plate[data-tone='15'] .kg { color: var(--plate-text-dark); }
</style>
