<script>
	// Segment (Konzept 11.3): Radio-Gruppe, gewähltes Feld als Karte. `deselect` erlaubt Abwählen (Trainingsprofil).
	// Optional je Feld ein Lucide-Icon (`icon`), dann steht es 16 px über dem Text (Darstellung, Musterbuch #darst-modus).
	// Pfeiltasten wechseln wie bei nativen Radios; nur das gewählte Feld ist per Tab erreichbar.
	let {
		options, value = $bindable(), label = undefined, labelledby = undefined, deselect = false, cols = undefined,
		disabled = false, size = 'md', class: cls = '', onchange = undefined, optionLabel = undefined
	} = $props();
	import { tick } from 'svelte';
	import { play, reducedMotion } from './motion.js';

	let root = $state();
	// D6 b: Die gewählte Fläche gleitet zum neuen Feld (320 ms, ease-in-out). Eine Kopie der Fläche läuft vom alten zum
	// neuen Feld, solange trägt das neue Feld keine eigene; sonst bleibt alles statisch wie bisher. Reduziert: springt.
	async function glide(from, to) {
		if (!root || from === to || reducedMotion()) return;
		const btn = (k) => root.querySelector(`[data-key="${CSS.escape(String(k))}"]`);
		const a = btn(from);
		if (!a) return;
		const r0 = a.getBoundingClientRect();
		await tick();
		const b = btn(to);
		if (!b) return;
		const r1 = b.getBoundingClientRect();
		const box = root.getBoundingClientRect();
		const ghost = document.createElement('span');
		ghost.className = "tl-seg-thumb";
		Object.assign(ghost.style, { left: `${r1.left - box.left - root.clientLeft}px`, top: `${r1.top - box.top - root.clientTop}px`, width: `${r1.width}px`, height: `${r1.height}px` });
		root.prepend(ghost);
		root.classList.add("tl-seg--gliding");
		const run = play(ghost, [{ transform: `translate(${r0.left - r1.left}px, ${r0.top - r1.top}px) scaleX(${r0.width / r1.width})` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
		const done = () => { ghost.remove(); root?.classList.remove("tl-seg--gliding"); };
		if (run) { run.onfinish = done; run.oncancel = done; } else done();
	}
	const keyOf = (o) => (o.key ?? o.value);
	const icons = $derived(options.some((o) => o.icon));
	const focusKey = $derived(options.some((o) => keyOf(o) === value && !o.disabled) ? value : keyOf(options.find((o) => !o.disabled) ?? options[0]));

	function pick(o) {
		if (o.disabled || disabled) return;
		const next = deselect && value === keyOf(o) ? '' : keyOf(o);
		if (value !== '' && next !== '') glide(value, next);
		value = next;
		onchange?.(next);
	}
	function onkeydown(e) {
		const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (!dir || disabled) return;
		e.preventDefault();
		const list = options.filter((o) => !o.disabled);
		const i = list.findIndex((o) => keyOf(o) === focusKey);
		const o = list[(i + dir + list.length) % list.length];
		if (!o) return;
		glide(value, keyOf(o));
		value = keyOf(o);
		onchange?.(value);
		queueMicrotask(() => root?.querySelector(`[data-key="${CSS.escape(String(keyOf(o)))}"]`)?.focus());
	}
</script>

<!-- Fokus liegt auf den Feldern (wanderndes tabindex), nicht auf der Gruppe -->
<!-- svelte-ignore a11y_interactive_supports_focus -->
<div bind:this={root} class="tl-seg seg {cls}" class:tl-seg--sm={size === 'sm'} class:tl-seg--icons={icons} style:--seg-cols={cols ?? options.length} role="radiogroup" aria-label={label} aria-labelledby={labelledby} aria-disabled={disabled || undefined} {onkeydown}>
	{#each options as o (keyOf(o))}
		<button type="button" role="radio" data-key={keyOf(o)} aria-checked={value === keyOf(o)} aria-label={optionLabel?.(o)} tabindex={keyOf(o) === focusKey ? 0 : -1} disabled={disabled || o.disabled} onclick={() => pick(o)}>{#if o.icon}<o.icon size={16} aria-hidden="true" />{/if}{o.label}</button>
	{/each}
</div>
