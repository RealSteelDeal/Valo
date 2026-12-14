<script>
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import TriangleAlert from '@lucide/svelte/icons/triangle-exclamation-point';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { THEMES } from '../../scripts/tokens/themes.mjs';
	import { swatchHex, isCustom, noteText } from './color.js';

	// Eine Farbzeile (Redesign R5, Konzept design.md 5.3): Swatches (Kreis 32 px in einem 56-px-Ziel) mit Namen, bei
	// Hinweisen und Icons zuerst „Wie Akzent“, am Ende „Eigene“ (nativer Farbwähler). Die Swatches zeigen die nachgeregelte
	// Farbe im gerade aufgelösten Modus. Darunter die Hinweise zur eigenen Farbe (aria-live).
	let { role, theme, mode, colors, notes = [], onpick } = $props();

	const cur = $derived(colors[role.id] ?? THEMES[theme].defaults[role.id]);
	const options = $derived([
		...(role.follow ? [{ id: 'accent', name: 'Wie Akzent', follow: true }] : []),
		...THEMES[theme].palette.map((p) => ({ id: p.id, name: p.name }))
	]);
	const own = $derived(isCustom(cur));
	// Ein Swatch je Option; „Wie Akzent“ zeigt die Akzentfarbe halb (wie im Musterbuch)
	const swatches = $derived(options.map((o) => ({ ...o, hex: swatchHex(theme, mode, role.id, o.id, colors) })));
	// Ohne eigene Farbe startet der Farbwähler bei der gerade gewählten Farbe der Rolle (wie im Swatch)
	const ownHex = $derived(own ? cur.custom : swatchHex(theme, mode, role.id, cur, colors));
	const ownFill = $derived(own ? swatchHex(theme, mode, role.id, cur, colors) : null);
	// Lange Palettennamen dürfen nach „Signal“ trennen
	const shown = (n) => n.replace(/^Signal(?=orange)/, 'Signal­');
</script>

<fieldset class="crow" data-color-role={role.id}>
	<legend><span class="name">{role.label}</span> <span class="hint">{role.hint}</span></legend>
	<div class="sws">
		{#each swatches as o (o.id)}
			<label class="sw" data-choice={o.id}>
				<input type="radio" name="color-{theme}-{role.id}" value={o.id} checked={!own && cur === o.id} onchange={() => onpick(role.id, o.id)} />
				<span class="dot" class:follow={o.follow} style:--sw={o.hex} aria-hidden="true"></span>
				<span class="swname">{shown(o.name)}</span>
			</label>
		{/each}
		<label class="sw own" class:on={own} data-choice="eigene">
			<input type="color" value={ownHex} aria-label="{role.label}: eigene Farbe" oninput={(e) => onpick(role.id, { custom: e.currentTarget.value }, true)} onchange={(e) => onpick(role.id, { custom: e.currentTarget.value })} />
			<span class="dot" class:rainbow={!own} style:--sw={ownFill} aria-hidden="true"></span>
			<span class="swname">Eigene</span>
		</label>
	</div>
	<div class="notes" aria-live="polite">
		{#each notes as n, i (i)}
			<p class="note" data-note={n.kind}>
				{#if n.kind === 'adjusted'}
					<RefreshCw class="nico" aria-hidden="true" />
					<span>{noteText(n)}
						<span class="pair" aria-hidden="true"><span class="mini" style:--sw={n.from}></span><ArrowRight class="arr" /><span class="mini" style:--sw={n.to}></span></span>
					</span>
				{:else}
					<TriangleAlert class="nico" aria-hidden="true" />
					<span>{noteText(n)}</span>
				{/if}
			</p>
		{/each}
	</div>
</fieldset>

<style>
	.crow { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: 6px; }
	legend { padding: 0; margin-bottom: 6px; }
	.name { font-weight: 600; font-size: var(--fs-base); color: var(--foreground); }
	.hint { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); }
	/* 56-px-Ziel je Swatch; vier bis fünf je Zeile bei 360 px */
	.sws { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 4px; }
	.sw {
		position: relative; display: grid; justify-items: center; align-content: start; gap: 4px;
		min-height: 56px; padding-top: 4px; border-radius: var(--radius-control); cursor: pointer;
	}
	.sw input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	.sw:has(input:focus-visible) { outline: var(--focus-width) solid var(--ring); outline-offset: 2px; }
	.dot { width: 32px; height: 32px; border-radius: 50%; background: var(--sw); box-shadow: inset 0 0 0 1px var(--control-border); }
	/* „Wie Akzent“: halb Akzent, halb leer */
	.dot.follow { background: conic-gradient(var(--sw) 0 50%, var(--muted) 0); box-shadow: inset 0 0 0 2px var(--sw); }
	/* „Eigene“ ohne Wahl: Farbkreis aus den Diagrammfarben des Themes */
	.dot.rainbow { background: conic-gradient(var(--chart-1), var(--chart-3), var(--chart-4), var(--chart-5), var(--chart-2), var(--chart-1)); }
	/* gewählt: Ring in der Schrift (keine Aktionsfläche, N7) */
	.sw:has(input[type='radio']:checked) .dot, .sw.own.on .dot { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--foreground); }
	.swname { font: 500 var(--fs-xs)/1.2 var(--font-sans); color: var(--muted-foreground); text-align: center; overflow-wrap: anywhere; hyphens: manual; }
	.sw:has(input[type='radio']:checked) .swname, .sw.own.on .swname { color: var(--foreground); font-weight: 600; }
	.notes:empty { display: none; }
	.note { display: flex; align-items: flex-start; gap: 6px; margin: 0; font-size: var(--fs-sm); line-height: 1.4; color: var(--foreground); }
	.note :global(.nico) { width: 16px; height: 16px; flex: none; margin-top: 1px; color: var(--info-ink); }
	.pair { display: inline-flex; align-items: center; gap: 4px; vertical-align: -4px; margin-left: 4px; }
	.mini { width: 16px; height: 16px; border-radius: 50%; background: var(--sw); box-shadow: inset 0 0 0 1px var(--control-border); }
	.pair :global(.arr) { width: 14px; height: 14px; color: var(--muted-foreground); }
</style>
