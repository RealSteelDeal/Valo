<script>
	// Aufwärmsätze einer Übung in der Einheit: Vorschläge (done: false) und erfasste Sätze, wie das Satzraster.
	// Antippen eines Vorschlags erfasst ihn, Antippen eines erfassten öffnet das Satz-Sheet (über ontap).
	// Klasse `sets`: vom Wischen zwischen den Schritten ausgenommen wie das Satzraster.
	import Check from '@lucide/svelte/icons/check';

	/** list: [{ kg, reps, done }], name: Übungsname, ontap(i), onremove(): nicht erfasste Vorschläge entfernen. */
	let { list = [], name, ontap, onremove } = $props();
	const kg = (v) => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
</script>

<div class="warm">
	<div class="whead">
		<span class="lbl">Aufwärmen</span>
		{#if list.some((w) => !w.done)}<button type="button" class="rmw" onclick={() => onremove?.()} aria-label="Entfernen: Aufwärm-Vorschläge {name}">Entfernen</button>{/if}
	</div>
	<div class="sets wgrid" style="--n:{Math.min(list.length, 4)}">
		{#each list as w, i (i)}
			<button type="button" class="wset" aria-pressed={!!w.done} aria-label="Aufw. {i + 1}: Aufwärmsatz {i + 1} {name}, {kg(w.kg)}&nbsp;kg × {w.reps}" onclick={() => ontap?.(i)}>
				<span>{#if w.done}<Check aria-hidden="true" />{/if}Aufw. {i + 1}</span>
				<small>{kg(w.kg)}&nbsp;kg × {w.reps}</small>
			</button>
		{/each}
	</div>
</div>

<style>
	.warm { margin-top: 12px; }
	.whead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; }
	.lbl { font-size: var(--fs-xs); color: var(--muted-foreground); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; }
	.rmw { min-height: 44px; padding: 0 4px 0 12px; background: transparent; border: 0; color: var(--info-ink); font-size: var(--fs-md); }
	.wgrid { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; }
	/* Leiser als die Arbeitssätze: gestrichelt, erfasst nur getönt */
	.wset { min-height: 52px; flex-direction: column; gap: 0; padding: 4px; font-size: var(--fs-base); border: 2px dashed var(--border); background: transparent; color: var(--foreground); }
	.wset small { font: 500 var(--fs-xs) var(--font-sans); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.wset[aria-pressed='true'] { border-style: solid; border-color: transparent; background: var(--muted); color: var(--foreground); }
	.wset :global(svg) { width: 15px; height: 15px; vertical-align: -2px; margin-right: 3px; color: var(--success-ink); }
</style>
