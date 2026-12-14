<script>
	import { onDestroy } from 'svelte';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import ColorRow from './ColorRow.svelte';
	import { COLOR_ROLES, normalizeColors, appearanceCss, colorNotes, colorTokens, choiceOf, tokensContrast, ratioText } from './color.js';
	import { colorsPref, saveColors } from './appearance.js';

	// Eigene Farben (Redesign R5, Konzept design.md 5): vier Farbzeilen (Akzent, Hinweise, Icons, Diagramme) je Theme,
	// darunter die Live-Vorschau hell und dunkel mit Kontrast-Badge, dann „Zurücksetzen“ mit 5 s Rückgängig. Gerechnet
	// wird hier (lib/color.js, dieselben Regeln wie der Token-Generator); gespeichert als Gerätedaten (tl-appearance.colors
	// und der fertige CSS-Text tl-appearance-css, den das Startskript einfügt).
	let { theme, mode, toast, onchange } = $props();

	// all = angezeigte Wahl (beim Ziehen im Farbwähler schon die neue), saved = gespeicherte; die Hinweise folgen der
	// gespeicherten, damit aria-live beim Ziehen nicht bei jedem Frame spricht
	let all = $state(normalizeColors(colorsPref()));
	let saved = $state($state.snapshot(all));
	const cur = $derived(all[theme] ?? {});
	const notes = $derived(colorNotes(theme, saved[theme] ?? {}));
	const changedAny = $derived(Object.keys(cur).length > 0);
	const previews = $derived(['light', 'dark'].map((m) => {
		const tok = colorTokens(theme, m, choiceOf(theme, cur));
		return { m, tok, style: Object.entries(tok).map(([k, v]) => `${k}:${v}`).join(';'), ratio: tokensContrast(tok) };
	}));

	let dirty = false;
	function store(next) {
		const norm = normalizeColors(next);
		all = norm;
		saved = normalizeColors(next); // eigene Kopie, kein zweiter Proxy auf dasselbe Objekt
		dirty = false;
		saveColors(norm, appearanceCss(norm));
		onchange?.();
	}

	// Beim Ziehen im Farbwähler kommen viele „input“-Ereignisse: höchstens eines je Frame rechnen, und dann nur Swatches
	// und Vorschau. Gespeichert (Gerätedaten samt CSS-Cache aller Themes) wird erst bei „change“ bzw. beim Verlassen.
	let pending = null;
	const withPick = (r, x) => ({ ...$state.snapshot(all), [theme]: { ...$state.snapshot(all)[theme], [r]: x } });
	function pick(roleId, v, live = false) {
		if (!live) { pending = null; store(withPick(roleId, v)); return; }
		const show = (p) => { all = normalizeColors(withPick(p.roleId, p.v)); dirty = true; };
		if (typeof requestAnimationFrame !== 'function') { show({ roleId, v }); return; }
		const first = !pending;
		pending = { roleId, v };
		if (first) requestAnimationFrame(() => { if (pending) { const p = pending; pending = null; show(p); } });
	}
	// Ohne „change“ (Farbwähler offen, Akkordeon zu bzw. Seite verlassen) bleibt die zuletzt gezeigte Wahl nicht verloren
	onDestroy(() => {
		if (pending) { const p = pending; pending = null; all = normalizeColors(withPick(p.roleId, p.v)); dirty = true; }
		if (dirty) store($state.snapshot(all));
	});

	function reset() {
		const prev = $state.snapshot(all)[theme];
		if (!prev) return;
		const t = theme;
		const next = $state.snapshot(all);
		delete next[t];
		store(next);
		toast?.show('Farben zurückgesetzt', () => store({ ...$state.snapshot(all), [t]: prev }));
	}
</script>

<div class="colors" data-colors={theme}>
	{#each COLOR_ROLES as role (role.id)}
		<ColorRow {role} {theme} {mode} colors={cur} notes={notes.filter((n) => n.role === role.id)} onpick={pick} />
	{/each}

	<div class="pvs">
		{#each previews as p (p.m)}
			<div class="pv" data-preview={p.m} style={p.style} role="group" aria-label="Vorschau {p.m === 'dark' ? 'dunkel' : 'hell'}">
				<span class="pvlabel" aria-hidden="true">{p.m === 'dark' ? 'Dunkel' : 'Hell'}</span>
				<span class="pvrow" aria-hidden="true">
					<span class="pvbtn">Starten</span>
					<span class="pvswitch"></span>
				</span>
				<span class="pvinfo" aria-hidden="true"><span class="pvi">i</span>Tipp: locker bleiben</span>
				<svg class="pvline" viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true">
					<path d="M0 26 24 21 48 23 72 12 96 9 120 4" /><path class="two" d="M0 16 120 16" />
				</svg>
				<span class="pvbadge" data-ratio={p.ratio.toFixed(2)}>
					<CircleCheck class="bico" aria-hidden="true" />
					<span><span class="sr-only">Kleinster Textkontrast:{' '}</span>AA · {ratioText(p.ratio)}</span>
				</span>
			</div>
		{/each}
	</div>

	<div class="foot">
		<button type="button" class="secondary reset" disabled={!changedAny} onclick={reset}><Undo2 aria-hidden="true" />Zurücksetzen</button>
		<p class="cfoot">Gilt nur für dieses Theme und dieses Gerät. Erfolg, Fehler, Warnung und Bestwert bleiben fest.</p>
	</div>
</div>

<style>
	.colors { display: grid; gap: 20px; }
	/* Vorschau hell und dunkel nebeneinander (je mit allen Farb-Tokens des Modus inline, daher nur direkte Tokens) */
	.pvs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pv {
		display: grid; gap: 8px; align-content: start; min-width: 0; padding: 10px; border-radius: var(--card-radius);
		background: var(--background); color: var(--foreground); border: 1px solid var(--control-border);
	}
	.pvlabel { font: 600 var(--fs-xs)/1.2 var(--font-sans); color: var(--muted-foreground); }
	.pvrow { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
	.pvbtn {
		padding: 6px 10px; border-radius: var(--btn-radius); background: var(--primary); color: var(--primary-foreground);
		font: 700 var(--fs-sm)/1.2 var(--font-sans); white-space: nowrap; min-width: 0; overflow: hidden; text-overflow: ellipsis;
	}
	.pvswitch { position: relative; flex: none; width: 34px; height: 20px; border-radius: 10px; background: var(--primary); }
	.pvswitch::after { content: ''; position: absolute; top: 2px; right: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--switch-thumb); }
	.pvinfo {
		display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: var(--radius-control);
		background: var(--info-soft); border-left: 3px solid var(--info); font-size: var(--fs-xs); line-height: 1.3; color: var(--foreground);
	}
	.pvi {
		display: grid; place-items: center; flex: none; width: 16px; height: 16px; border-radius: 50%;
		background: var(--info); color: var(--on-info); font: 700 var(--fs-xs)/1 var(--font-sans);
	}
	.pvline { width: 100%; height: 32px; }
	.pvline path { fill: none; stroke: var(--chart-1); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
	.pvline path.two { stroke: var(--chart-2); stroke-width: 2; stroke-dasharray: 5 4; }
	.pvbadge {
		justify-self: start; display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px;
		background: var(--success-soft); color: var(--success-ink); font: 700 var(--fs-xs)/1.2 var(--font-sans); white-space: nowrap;
	}
	.pvbadge :global(.bico) { width: 14px; height: 14px; flex: none; }
	.foot { display: grid; gap: 6px; }
	.reset { justify-self: start; display: inline-flex; align-items: center; gap: 6px; }
	.reset :global(svg) { width: 18px; height: 18px; }
	.cfoot { margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
</style>
