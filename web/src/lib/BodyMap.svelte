<script>
	// Körperkarte „Zuletzt belastet“ (Paket 3, 3.4): vorn und hinten nebeneinander. Vier Stufen in
	// einer Farbe, Stufe 2 zusätzlich schraffiert und Stufe 4 nur als gestrichelte Kontur (nicht nur Farbe). Nur Bild:
	// Die Werte stehen in der Liste daneben, die Figur trägt eine Kurzfassung für Screenreader.
	import { BODY, BODY_SIDES } from './bodyShapes.js';
	import { turnFigures } from './fx.js';

	/** levels: { brust: 1…4, … }; summary: Kurzfassung für Screenreader */
	let { levels = {}, summary = '' } = $props();
	const uid = $props.id();
	const pill = ({ x, y, w, h, r }) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
	const groupsOf = (side) => Object.keys(BODY[side]).filter((k) => k !== 'neutral');
</script>

{#snippet shape(s, cls, fill)}
	{#if 'd' in s}
		<path class={cls} d={s.d} transform={s.flip ? 'translate(100 0) scale(-1 1)' : undefined} style:fill={fill} />
	{:else}
		<!-- als Pfad, nicht als rect: depth.js lässt jedes `svg rect[x]` wie eine Säule wachsen und überschreibt die Drehung -->
		<path class={cls} d={pill(s)} transform="rotate({s.rot} {s.x + s.w / 2} {s.y})" style:fill={fill} />
	{/if}
{/snippet}

<div class="figs" role="img" aria-label={summary} data-testid="body-map" use:turnFigures>
	{#each BODY_SIDES as [side, word] (side)}
		<figure>
			<svg viewBox="0 0 100 212" aria-hidden="true">
				<defs>
					<pattern id="{uid}-{side}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
						<rect width="4" height="4" class="hbg" /><line x1="0" y1="0" x2="0" y2="4" class="hln" />
					</pattern>
				</defs>
				{#each BODY[side].neutral as s, i (i)}{@render shape(s, 'nt')}{/each}
				{#each groupsOf(side) as g (g)}
					<g data-group={g} data-level={levels[g] ?? 4}>
						{#each BODY[side][g] as s, i (i)}{@render shape(s, `rg l${levels[g] ?? 4}`, levels[g] === 2 ? `url(#${uid}-${side})` : undefined)}{/each}
					</g>
				{/each}
			</svg>
			<figcaption>{word}</figcaption>
		</figure>
	{/each}
</div>

<style>
	.figs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-width: 250px; margin: 0 auto; }
	figure { margin: 0; text-align: center; }
	figcaption { margin-top: 2px; font-size: var(--fs-xs); color: var(--muted-foreground); }
	svg { display: block; width: 100%; height: auto; }
	.nt { fill: none; stroke: var(--border); stroke-width: 1.5; }
	.rg { stroke: var(--chart-1); stroke-width: 1.2; stroke-linejoin: round; }
	.l1 { fill: var(--chart-1); }
	.l3 { fill: color-mix(in oklch, var(--chart-1) 22%, transparent); }
	.l4 { fill: none; stroke: var(--muted-foreground); stroke-opacity: 0.55; stroke-dasharray: 2.5 2; }
	.hbg { fill: color-mix(in oklch, var(--chart-1) 22%, transparent); }
	.hln { stroke: var(--chart-1); stroke-width: 2.2; }
</style>
