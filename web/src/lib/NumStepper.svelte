<script>
	// Zahl mit −/+ und direkter Eingabe (Dezimalkomma), wie die Stepper der Einheit. Ohne Animation (häufig benutzt).
	// Der Wert bleibt ein Text („62,5“); onchange bekommt ihn nach jedem Schritt und nach der Eingabe.
	import { numDe } from './num.js';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';

	let { value = $bindable(''), step = 1, min = 0, max = 999, label, name = label, decimal = true, clamp: clampTyped = false, onchange } = $props();

	// Streng lesen: „12abc“ oder „1.250,5“ sind keine Zahl (parseFloat läse den Anfang, BAUST-07)
	const num = (v) => (/^-?\d+([.,]\d+)?$/.test(String(v).trim()) ? Number(String(v).trim().replace(',', '.')) : NaN);
	const fmt = numDe;
	const clamp = (n) => Math.min(max, Math.max(min, n));
	// Letzter lesbarer Wert, auch wenn ihn die Seite von außen setzt
	let lastOk = min;
	$effect(() => {
		const n = num(value);
		if (Number.isFinite(n)) lastOk = clamp(n);
	});
	function add(d) {
		const n = num(value);
		value = fmt(clamp(Number.isFinite(n) ? n + d : min));
		onchange?.(value);
	}
	// `clamp`: Getipptes begrenzen und zurückschreiben, damit Feld und gespeicherter Wert gleich sind (Unlesbares → letzter
	// Wert) – für Sheets, die still begrenzen. Formulare mit eigener Prüfung (Satz ändern, L-V19) lassen den Wert stehen
	// und nennen Feld und Bereich.
	function typed() {
		if (clampTyped && String(value).trim() !== '') value = fmt(lastOk);
		onchange?.(value);
	}
</script>

<div class="nstep">
	<div class="row">
		<button type="button" class="st" aria-label="{name} weniger" onclick={() => add(-step)}><Minus /></button>
		<input inputmode={decimal ? 'decimal' : 'numeric'} enterkeyhint="done" bind:value aria-label={name} onchange={typed} />
		<button type="button" class="st" aria-label="{name} mehr" onclick={() => add(step)}><Plus /></button>
	</div>
	<!-- Beschriftung darunter in Satzschrift wie auf der Karte (E-028) -->
	<span class="lbl" aria-hidden="true">{label}</span>
</div>

<style>
	.nstep { display: grid; gap: 4px; }
	.lbl { font-size: var(--fs-sm); line-height: 1.3; text-align: center; color: var(--muted-foreground); }
	.row { display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; border: 1px solid var(--control-border); border-radius: var(--radius-control); overflow: hidden; background: var(--background); }
	.row input { border: 0; border-radius: 0; text-align: center; font: 700 var(--fs-3xl) var(--font-sans); font-variant-numeric: tabular-nums; padding: 0 2px; width: 100%; min-height: 48px; background: transparent; }
	.st { border: 0; border-radius: 0; min-height: 48px; padding: 0; background: var(--muted); }
	.st :global(svg) { width: 20px; height: 20px; }
	/* Im verbundenen Stepper würde Skalieren abgeschnitten: stattdessen tönen */
	.row .st:active { transform: none; background: color-mix(in oklch, var(--muted), var(--foreground) 12%); }
</style>
