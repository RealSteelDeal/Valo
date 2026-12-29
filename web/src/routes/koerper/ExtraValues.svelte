<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import { weeksUntil } from '$lib/body';
	import Gauge from '@lucide/svelte/icons/gauge';
	import InfoButton from '$lib/InfoButton.svelte';
	import { useBody } from './context.js';

	// „Weitere Werte“ (N13): BMI, Taille/Größe, Körperfett, Prognose und nächstes Zwischenziel; Fehlendes als Handlung.
	const bd = useBody();
	const { canField, fmt, focusField, openGoal } = bd;
	const pv = $derived(bd.pv);
	const infoOpen = $derived(bd.infoOpen);
	const nextMile = $derived(bd.nextMile);
	const bmiV = $derived(bd.bmiV);
	const waist = $derived(bd.waist);
	const whtr = $derived(bd.whtr);
	const fat = $derived(bd.fat);
	const bmiSub = $derived(bd.bmiSub);
	const whtrSub = $derived(bd.whtrSub);
	const fatSub = $derived(bd.fatSub);
	const forecast = $derived(bd.forecast);
	const teaserParts = $derived(bd.teaserParts);
	const extraAny = $derived(bd.extraAny);
</script>

{#if extraAny}
	{#snippet extraTeaser()}
		<span class="tl-dots"><span class="tl-dots-in">{#each teaserParts as t, i (i)}<span class="tl-dot">{#if i}<span class="tl-dot-sep">{' · '}</span>{/if}{t.text}{#if t.value}{' '}<b>{t.value}</b>{/if}</span>{/each}</span></span>
	{/snippet}
	<Disclosure variant="teaser" class="xvals" id="weitere-werte" icon={Gauge} title="Weitere Werte" teaser={extraTeaser}>
		<ul class="xlist">
			{#if bmiV != null}
				<li class="xrow">
					<span class="xhead"><span class="xk">BMI</span><InfoButton small label="Warum: BMI" controls="xi-bmi" bind:open={infoOpen.bmi} /></span>
					<span class="xv">{fmt(bmiV)}</span>
					<span class="xs">{bmiSub}</span>
					{#if infoOpen.bmi}<p class="tl-bubble xb" id="xi-bmi">Der BMI ordnet nur grob ein: Bei viel Muskelmasse, ab 65 Jahren und je nach Herkunft gelten andere Schwellen. Mehr unter „Wie wird gerechnet?“.</p>{/if}
				</li>
			{:else if !pv.height_cm}
				<li class="xrow"><span class="xk">BMI</span><button type="button" class="tl-textbtn xact" onclick={openGoal}>Größe eintragen</button></li>
			{/if}
			{#if whtr != null}
				<li class="xrow">
					<span class="xhead"><span class="xk">Taille/Größe</span><InfoButton small label="Warum: Taille/Größe" controls="xi-whtr" bind:open={infoOpen.whtr} /></span>
					<span class="xv">{fmt(whtr, 2)}</span>
					<span class="xs">{whtrSub}</span>
					{#if infoOpen.whtr}<p class="tl-bubble xb" id="xi-whtr">Taille/Größe ergänzt den BMI: Es zählt, wo das Gewicht sitzt, auch bei viel Muskelmasse. Messen und Einordnung unter „Wie wird gerechnet?“.</p>{/if}
				</li>
			{:else if waist && pv.height_cm == null}
				<li class="xrow"><span class="xk">Taille/Größe</span><button type="button" class="tl-textbtn xact" onclick={openGoal}>Größe eintragen</button></li>
			{:else if !waist && canField('waist')}
				<li class="xrow"><span class="xk">Taille/Größe</span><button type="button" class="tl-textbtn xact" onclick={() => focusField('waist')}>Taille messen</button></li>
			{/if}
			{#if fat}
				<li class="xrow"><span class="xk">Körperfett</span><span class="xv">{fmt(fat.value)}&nbsp;%</span><span class="xs">{fatSub}</span></li>
			{:else if canField('fat')}
				<li class="xrow"><span class="xk">Körperfett</span><button type="button" class="tl-textbtn xact" onclick={() => focusField('fat')}>Körperfett eintragen</button></li>
			{/if}
			{#if forecast}
				<li class="xrow"><span class="xk">Prognose</span><span class="xs xwide">{forecast}</span></li>
			{/if}
			{#if nextMile}
				<li class="xrow">
					<span class="xk">Zwischenziel</span>
					<span class="xs xwide nextmile"><span class="nw">nächstes: {fmt(nextMile.kg)}&nbsp;kg</span>{#if nextMile.date}{' '}<span class="nw">· {weeksUntil(nextMile.date)}</span>{/if}</span>
				</li>
			{/if}
		</ul>
	</Disclosure>
{/if}

<style>
	/* Weitere Werte (N13): Zeilen mit Wert und Einordnung, leere nur als Handlung */
	:global(details.xvals) { margin-top: 8px; }
	.xlist { list-style: none; margin: 0; padding: 0; display: grid; }
	.xrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 8px; padding: 8px 0; border-top: 1px solid var(--border); min-height: 44px; }
	.xrow:first-child { border-top: 0; }
	.xhead { display: flex; align-items: center; gap: 6px; min-width: 0; }
	.xk { font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.xv { justify-self: end; font: 700 var(--fs-2xl)/1.2 var(--font-heading); font-variant-numeric: tabular-nums; }
	.xs { grid-column: 1 / -1; font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	.xwide { grid-column: auto; justify-self: end; text-align: right; }
	.xact { justify-self: end; }
	.xb { grid-column: 1 / -1; }
	button :global(svg) { width: 18px; height: 18px; }
	.nextmile .nw { white-space: nowrap; }
</style>
