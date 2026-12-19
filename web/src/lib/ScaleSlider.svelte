<!--
	Regler für eine Skala (Anstrengung 1–10, Schulter 0–10; Abschluss 19. 12. 2026, Variante B, Lukas). Antippen setzt den
	Wert an der Stelle, waagrechtes Ziehen ändert ihn mit, senkrechtes Wischen scrollt die Seite (touch-action: pan-y;
	gesetzt wird erst beim Loslassen bzw. ab 6 px waagrecht, damit ein Scroll-Versuch nichts ändert). Das native
	`input type=range` darunter bleibt für Tastatur und Screenreader; Fingerbedienung übernimmt die Fläche, weil
	WebKit (Safari, iPhone-App) auf einen Tipp in die Spur nicht reagiert. Leer (`null`, bei min > 0 auch 0) zeigt einen
	gestrichelten Griff ohne Zahl: nie still ein Wert, den niemand gewählt hat.
-->
<script>
	import { switchTick } from './haptic.js';

	/** @type {{ value?: number|null, min?: number, max?: number, label?: string, labelledby?: string, thumbNum?: boolean, valueText: (v: number) => string, ends?: string[], onchange?: () => void, class?: string }} */
	let { value = $bindable(null), min = 0, max = 10, label = undefined, labelledby = undefined, thumbNum = true, valueText, ends = [], onchange, class: cls = '' } = $props();
	const unset = $derived(value == null || !(Number(value) >= min));
	const pos = $derived(unset ? min : Number(value));
	const frac = $derived((pos - min) / (max - min));

	let area;
	let drag = null;
	function at(x) {
		const r = area.getBoundingClientRect();
		const inner = r.width - 44;
		const f = Math.min(1, Math.max(0, (x - r.left - 22) / inner));
		return Math.round(min + f * (max - min));
	}
	function set(v) {
		if (!unset && v === value) return;
		value = v;
		try { switchTick(); } catch { /* ohne Haptik weiter */ }
		onchange?.();
	}
	function down(e) {
		if (e.button) return;
		drag = { id: e.pointerId, x: e.clientX, moved: false };
	}
	function move(e) {
		if (!drag || e.pointerId !== drag.id) return;
		if (!drag.moved && Math.abs(e.clientX - drag.x) < 6) return;
		if (!drag.moved) { drag.moved = true; try { area.setPointerCapture(e.pointerId); } catch { /* egal */ } }
		set(at(e.clientX));
	}
	function up(e) {
		if (!drag || e.pointerId !== drag.id) return;
		if (!drag.moved) set(at(e.clientX));
		drag = null;
	}
	const cancel = () => (drag = null);
	// Leer steht das Range-Feld auf `min`: Pfeil nach links bzw. Pos1 dort löst kein `input` aus, deshalb setzen
	// diese Tasten (und Eingabe/Leertaste) den kleinsten Wert selbst, sonst wäre z. B. Schulter 0 nicht direkt wählbar
	function keydown(e) {
		if (!unset) return;
		if (['ArrowLeft', 'ArrowDown', 'Home', 'Enter', ' '].includes(e.key)) {
			e.preventDefault();
			set(min);
		}
	}
	function key(e) {
		const v = e.currentTarget.valueAsNumber;
		if (unset || v !== value) set(v);
	}
</script>

<div class="ss {cls}" class:unset>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="ss-area" bind:this={area} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={cancel}>
		<div class="ss-track" aria-hidden="true"></div>
		<input type="range" {min} {max} step="1" value={pos} aria-label={labelledby ? undefined : label} aria-labelledby={labelledby} aria-valuetext={unset ? 'Noch nicht angegeben' : valueText(pos)} oninput={key} onkeydown={keydown} />
		<span class="ss-thumb" style="--f: {frac}" aria-hidden="true">{unset || !thumbNum ? '' : pos}</span>
	</div>
	{#if ends.length}<div class="ss-ends" aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></div>{/if}
</div>

<style>
	.ss { display: grid; gap: 2px; }
	.ss-area { position: relative; height: 56px; touch-action: pan-y; cursor: pointer; -webkit-user-select: none; user-select: none; }
	.ss-track {
		position: absolute; left: 22px; right: 22px; top: 50%; height: 10px; margin-top: -5px; border-radius: 5px;
		background: linear-gradient(90deg, var(--count-3), var(--count-2) 45%, var(--count-1) 72%, var(--destructive));
		box-shadow: inset 0 0 0 1px var(--control-border);
	}
	.unset .ss-track { background: var(--muted); }
	input {
		position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none;
		-webkit-appearance: none; appearance: none;
	}
	.ss-thumb {
		position: absolute; top: 6px; left: calc(var(--f) * (100% - 44px)); width: 44px; height: 44px; border-radius: 50%;
		display: grid; place-items: center; background: var(--card); color: var(--foreground); border: 2px solid var(--foreground);
		font: 800 var(--fs-xl) var(--font-display, inherit); font-variant-numeric: tabular-nums; box-shadow: 0 2px 8px var(--shadow-color);
		pointer-events: none;
	}
	.unset .ss-thumb { border: 2px dashed var(--control-border); box-shadow: none; background: transparent; }
	.ss-area:has(input:focus-visible) .ss-thumb { outline: 3px solid var(--ring); outline-offset: 2px; }
	.ss-ends { display: flex; justify-content: space-between; padding: 0 4px; font-size: var(--fs-xs); color: var(--muted-foreground); }
</style>
