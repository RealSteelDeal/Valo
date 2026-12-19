<script>
	// Scheibenrechner in der Einheit: welche Scheiben je Seite für ein Zielgewicht (exakt, sonst die nächsten
	// erreichbaren Gewichte darunter und darüber). „Übernehmen“ setzt die kg-Eingabe der Übung. Bei Kurzhanteln
	// (`view.dumbbell`, Bezug „je Hantel“, L-E06) heißt es „Scheiben je Hantel“, „An jedem Ende“ und „Griff der Hantel“.
	import { untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import NumStepper from './NumStepper.svelte';
	import Chip from './Chip.svelte';
	import Message from './Message.svelte';
	import { loadFor, perSideText, PLATE_CHOICES, setAvailable } from './plates.js';

	/** view: { name, kg (Eingabe als Text), setup: { base, sides }, dumbbell? }; avail: verfügbare Scheiben; onapply(kg). */
	let { open = false, view = null, avail = [], onapply, onclose } = $props();

	let target = $state('');
	// „Scheiben ändern“ (L-Z01 Punkt 4): zweite Ansicht im selben Sheet mit „Zurück“, die Einheit wird nie verlassen
	let editing = $state(false);
	let own = $state(null); // gewählte Scheiben, bis der Aufrufer über plates.on nachzieht
	let hint = $state('');
	const list = $derived(own ?? avail);
	$effect(() => { if (!open) { editing = false; own = null; hint = ''; } });
	function toggle(p) {
		const on = list.includes(p);
		if (on && list.length === 1) { hint = 'Mindestens eine Scheibe bleibt ausgewählt.'; return; }
		hint = '';
		own = setAvailable(on ? list.filter((x) => x !== p) : [...list, p]).avail;
	}
	$effect.pre(() => {
		const v = view;
		untrack(() => { if (v) target = v.kg || String(v.setup?.base ?? ''); });
	});
	const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
	const kgText = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
	const t = $derived(num(target));
	const r = $derived(view && Number.isFinite(t) ? loadFor(t, view.setup, list) : null);
	const sides = $derived(view?.setup?.sides === 1 ? 1 : 2);
	const dumbbell = $derived(!!view?.dumbbell);
	const lead = (perSide) => (!perSide.length ? 'Ohne Scheiben' : sides === 2 ? `${dumbbell ? 'An jedem Ende' : 'Je Seite'}: ${perSideText(perSide)}` : `Scheiben: ${perSideText(perSide)}`);
	const same = $derived(view && Number.isFinite(t) && Math.abs(num(view.kg) - t) < 0.001);
	// Höhe der Scheibe nach Gewicht gestaffelt (nur CSS), damit große und kleine auf einen Blick unterscheidbar sind
	const plateH = (kg) => `${Math.round(26 + Math.min(25, kg) * 1.6)}px`;
	const shortName = (name) => String(name || '').split(',')[0];
</script>

<BottomSheet {open} {onclose} title={editing ? 'Verfügbare Scheiben' : view ? `${view.dumbbell ? 'Scheiben je Hantel' : 'Scheiben'} – ${shortName(view.name)}` : ''} onback={editing ? () => (editing = false) : undefined}>
	{#if view && editing}
		<p class="mute">Antippen wählt ab oder dazu (kg je Scheibe). Gilt für alle Übungen mit Scheiben.</p>
		<div class="pchips" role="group" aria-label="Verfügbare Scheiben">
			{#each PLATE_CHOICES as p (p)}
				{@const on = list.includes(p)}
				<Chip pressed={on} label={`${kgText(p)}\u00a0kg`} aria-disabled={on && list.length === 1 ? 'true' : undefined} onclick={() => toggle(p)}>{kgText(p)}</Chip>
			{/each}
		</div>
		{#if hint}<Message text={hint} />{/if}
	{:else if view}
		<NumStepper bind:value={target} step={dumbbell ? 2 : 2.5} max={1000} label={dumbbell ? 'Zielgewicht je Hantel (kg)' : 'Zielgewicht (kg)'} name="Zielgewicht" />
		{#if r?.exact}
			<div class="res" role="status">
				<p class="big">{lead(r.perSide)}</p>
				{#if r.perSide.length}
					<ol class="plates" aria-hidden="true">
						{#each r.perSide as p, i (i)}<li style:--h={plateH(p)}>{kgText(p)}</li>{/each}
					</ol>
				{/if}
				<p class="mute">{#if dumbbell}Griff der Hantel {kgText(view.setup.base)}&nbsp;kg{:else}Leergewicht {kgText(view.setup.base)}&nbsp;kg · {sides === 2 ? 'beide Seiten' : 'eine Seite'}{/if}</p>
			</div>
			{#if !same}<button class="primary" onclick={() => onapply?.(r.kg)}>Übernehmen</button>{/if}
		{:else if r && !r.below}
			<div class="res" role="status">
				<p>Schon {dumbbell ? 'der Griff' : 'das Leergewicht'} wiegt {kgText(r.above.kg)}&nbsp;kg.</p>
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
		<button type="button" class="secondary" onclick={() => (editing = true)}>Scheiben ändern</button>
	{/if}
</BottomSheet>

<style>
	p { margin: 0; }
	.res { display: grid; gap: 8px; padding: 12px; border-radius: var(--card-radius); background: var(--muted); }
	.big { font: 700 26px/1.1 var(--font-display); font-variant-numeric: tabular-nums; }
	.plates { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
	.plates li {
		min-width: 40px; height: var(--h); padding: 0 8px; border-radius: var(--radius-control); display: grid; place-items: center;
		background: var(--foreground); color: var(--background); font: 700 var(--fs-base) var(--font-sans); font-variant-numeric: tabular-nums;
	}
	/* untereinander: „62,5 kg übernehmen“ bricht bei 360 px sonst um, die beiden Knöpfe wären ungleich */
	.alts { display: grid; gap: 8px; }
	.alt { min-height: 60px; flex-direction: column; gap: 2px; padding: 8px 12px; text-align: center; }
	.alt b { font-size: var(--fs-base); }
	.alt small { font-size: var(--fs-xs); color: var(--muted-foreground); font-weight: 500; overflow-wrap: anywhere; }
	.pchips { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 6px; }
	.pchips :global(.tl-chip) { padding: 0 2px; font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.pchips :global(.tl-chip[aria-disabled='true']) { opacity: .7; }
</style>
