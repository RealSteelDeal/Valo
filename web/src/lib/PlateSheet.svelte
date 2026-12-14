<script>
	// Scheibenrechner in der Einheit: welche Scheiben je Seite für ein Zielgewicht (exakt, sonst die nächsten
	// erreichbaren Gewichte darunter und darüber). „Übernehmen“ setzt die kg-Eingabe der Übung.
	import { untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import NumStepper from './NumStepper.svelte';
	import { loadFor, perSideText } from './plates.js';

	/** view: { name, kg (Eingabe als Text), setup: { base, sides } }; avail: verfügbare Scheiben; onapply(kg). */
	let { open = false, view = null, avail = [], onapply, onclose } = $props();

	let target = $state('');
	$effect.pre(() => {
		const v = view;
		untrack(() => { if (v) target = v.kg || String(v.setup?.base ?? ''); });
	});
	const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
	const kgText = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
	const t = $derived(num(target));
	const r = $derived(view && Number.isFinite(t) ? loadFor(t, view.setup, avail) : null);
	const sides = $derived(view?.setup?.sides === 1 ? 1 : 2);
	const lead = (perSide) => (!perSide.length ? 'Ohne Scheiben' : sides === 2 ? `Je Seite: ${perSideText(perSide)}` : `Scheiben: ${perSideText(perSide)}`);
	const same = $derived(view && Number.isFinite(t) && Math.abs(num(view.kg) - t) < 0.001);
	// Höhe der Scheibe nach Gewicht gestaffelt (nur CSS), damit große und kleine auf einen Blick unterscheidbar sind
	const plateH = (kg) => `${Math.round(26 + Math.min(25, kg) * 1.6)}px`;
	const shortName = (name) => String(name || '').split(',')[0];
</script>

<BottomSheet {open} {onclose} title={view ? `Scheiben – ${shortName(view.name)}` : ''}>
	{#if view}
		<NumStepper bind:value={target} step={2.5} max={1000} label="Zielgewicht (kg)" name="Zielgewicht" />
		{#if r?.exact}
			<div class="res" role="status">
				<p class="big">{lead(r.perSide)}</p>
				{#if r.perSide.length}
					<ol class="plates" aria-hidden="true">
						{#each r.perSide as p, i (i)}<li style:--h={plateH(p)}>{kgText(p)}</li>{/each}
					</ol>
				{/if}
				<p class="mute">Leergewicht {kgText(view.setup.base)}&nbsp;kg · {sides === 2 ? 'beide Seiten' : 'eine Seite'}</p>
			</div>
			{#if !same}<button class="primary" onclick={() => onapply?.(r.kg)}>Übernehmen</button>{/if}
		{:else if r && !r.below}
			<div class="res" role="status">
				<p>Schon das Leergewicht wiegt {kgText(r.above.kg)}&nbsp;kg.</p>
			</div>
			<button class="primary" onclick={() => onapply?.(r.above.kg)}>{kgText(r.above.kg)}&nbsp;kg übernehmen</button>
		{:else if r}
			<div class="res" role="status">
				<p>{kgText(t)}&nbsp;kg geht mit deinen Scheiben nicht genau.</p>
			</div>
			<div class="alts">
				{#each [r.below, r.above].filter(Boolean) as a (a.kg)}
					<button class="alt" onclick={() => onapply?.(a.kg)}><b>{kgText(a.kg)}&nbsp;kg übernehmen</b><small>{lead(a.perSide)}</small></button>
				{/each}
			</div>
		{/if}
		<p class="mute foot"><a href="/einstellungen#scheiben">Scheiben einstellen</a> – die Einheit läuft weiter.</p>
		<button onclick={() => onclose?.()}>Schließen</button>
	{/if}
</BottomSheet>

<style>
	p { margin: 0; }
	.res { display: grid; gap: 8px; padding: 12px; border-radius: var(--card-radius); background: var(--soft); }
	.big { font: 700 26px/1.1 var(--disp); font-variant-numeric: tabular-nums; }
	.plates { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
	.plates li {
		min-width: 40px; height: var(--h); padding: 0 8px; border-radius: var(--radius-control); display: grid; place-items: center;
		background: var(--ink); color: var(--bg); font: 700 var(--fs-base) var(--font-sans); font-variant-numeric: tabular-nums;
	}
	/* untereinander: „62,5 kg übernehmen“ bricht bei 360 px sonst um, die beiden Knöpfe wären ungleich */
	.alts { display: grid; gap: 8px; }
	.alt { min-height: 60px; flex-direction: column; gap: 2px; padding: 8px 12px; text-align: center; }
	.alt b { font-size: var(--fs-base); }
	.alt small { font-size: var(--fs-xs); color: var(--mute); font-weight: 500; overflow-wrap: anywhere; }
	.foot { font-size: var(--fs-sm); }
</style>
