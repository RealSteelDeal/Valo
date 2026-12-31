<script>
	// Segment (Konzept 11.3): Radio-Gruppe, gewähltes Feld als Karte. `deselect` erlaubt Abwählen (Trainingsprofil).
	// Optional je Feld ein Lucide-Icon (`icon`), dann steht es 16 px über dem Text (Darstellung, Musterbuch #darst-modus).
	// Feld mit `neutral` (Leerwert wie „–“ = keine Angabe) bleibt auch gewählt neutral, ohne Akzentfarbe (Verschlanken S2).
	// `fit`: letztes Feld so breit wie sein Wort („Keine Angabe“ einzeilig, Lukas 31. 12. 2026), die anderen teilen sich den Rest.
	// Pfeiltasten wechseln wie bei nativen Radios; nur das gewählte Feld ist per Tab erreichbar.
	// D6 c (Animationen M2): bei einer Wahl gleitet die gewählte Fläche zum neuen Feld (glideBetween, reduziert springt).
	import { tick } from 'svelte';
	import { glideBetween } from './motion.js';
	let {
		options, value = $bindable(), label = undefined, labelledby = undefined, deselect = false, cols = undefined,
		disabled = false, fit = false, size = 'md', class: cls = '', onchange = undefined, optionLabel = undefined
	} = $props();
	let root = $state();
	const keyOf = (o) => (o.key ?? o.value);
	const icons = $derived(options.some((o) => o.icon));
	const focusKey = $derived(options.some((o) => keyOf(o) === value && !o.disabled) ? value : keyOf(options.find((o) => !o.disabled) ?? options[0]));

	const btnOf = (k) => root?.querySelector(`[data-key="${CSS.escape(String(k))}"]`);
	const isNeutral = (k) => !!options.find((o) => keyOf(o) === k)?.neutral;
	/** Fläche gleitet nur zwischen zwei getönten Feldern (kein Leerwert, kein Abwählen). */
	async function glide(prev, next) {
		if (prev === next || prev == null || prev === '' || next === '' || isNeutral(prev) || isNeutral(next)) return;
		const from = btnOf(prev);
		if (!from) return;
		await tick();
		if (value === next) glideBetween(root, from, btnOf(next));
	}

	function pick(o) {
		if (o.disabled || disabled) return;
		const prev = value;
		const next = deselect && value === keyOf(o) ? '' : keyOf(o);
		value = next;
		onchange?.(next);
		glide(prev, next);
	}
	function onkeydown(e) {
		const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (!dir || disabled) return;
		e.preventDefault();
		const list = options.filter((o) => !o.disabled);
		const i = list.findIndex((o) => keyOf(o) === focusKey);
		const o = list[(i + dir + list.length) % list.length];
		if (!o) return;
		const prev = value;
		value = keyOf(o);
		onchange?.(value);
		glide(prev, value);
		queueMicrotask(() => root?.querySelector(`[data-key="${CSS.escape(String(keyOf(o)))}"]`)?.focus());
	}
</script>

<!-- Fokus liegt auf den Feldern (wanderndes tabindex), nicht auf der Gruppe -->
<!-- svelte-ignore a11y_interactive_supports_focus -->
<div bind:this={root} class="tl-seg seg {cls}" class:tl-seg--sm={size === 'sm'} class:tl-seg--icons={icons} class:tl-seg--fit={fit} style:--seg-cols={cols ?? options.length} role="radiogroup" aria-label={label} aria-labelledby={labelledby} aria-disabled={disabled || undefined} {onkeydown}>
	{#each options as o (keyOf(o))}
		<button type="button" role="radio" data-key={keyOf(o)} aria-checked={value === keyOf(o)} data-neutral={o.neutral || undefined} aria-label={optionLabel?.(o)} tabindex={keyOf(o) === focusKey ? 0 : -1} disabled={disabled || o.disabled} onclick={() => pick(o)}>{#if o.icon}<o.icon size={16} aria-hidden="true" />{/if}{o.label}</button>
	{/each}
</div>
