<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import { EXPERIENCE, WORK, MINUTES } from '$lib/coach';
	import Disclosure from '$lib/Disclosure.svelte';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import Stepper from '$lib/Stepper.svelte';
	import { useOnb } from './context.js';

	// Schritt „Training“: Erfahrung, Tage, Minuten, Arbeit.
	let { info, why } = $props();
	const wz = useOnb();
	const form = $derived(wz.form);
	const kraftView = $derived(wz.kraftView);
	const minutesView = $derived(wz.minutesView);
</script>

<div class="ob-q">
	<p class="ob-qhead"><b id="ob-exp">Wie lange trainierst du schon Kraft?</b>{@render info('exp', 'Erfahrung')}</p>
	{@render why('Danach richtet sich die Vorgabe für die Zahl der Kraft-Einheiten [2]. Es ist nur eine Vorgabe, viele Pläne funktionieren [1].', 'exp')}
	<div class="ob-cards" role="radiogroup" use:radioGroup aria-labelledby="ob-exp">
		{#each EXPERIENCE as o (o.key)}
			<ChoiceCard title={o.label} checked={form.experience === o.key} onclick={() => (form.experience = form.experience === o.key ? '' : o.key)} />
		{/each}
	</div>
</div>
<div class="ob-q ob-row">
	<span class="ob-lbl">Kraft: Tage pro Woche</span>
	<Stepper value={kraftView} min={1} max={6} label="Kraft: Tage pro Woche" onchange={(v) => (form.kraft = v)} />
</div>
{#if Number(kraftView) === 1}<p class="ob-small" role="note">Leitlinien nennen mindestens 2× Kraft pro Woche.</p>{/if}
<div class="ob-q">
	<span class="ob-lbl" id="ob-min">Minuten je Kraft-Einheit</span>
	<div class="ob-chips" role="radiogroup" use:radioGroup aria-labelledby="ob-min">
		{#each MINUTES as m (m)}
			<Chip checked={minutesView === m} onclick={() => (form.minutes = m)}>{m}</Chip>
		{/each}
	</div>
</div>
<Disclosure variant="info" summary="Arbeit überwiegend sitzend?">
	<Segment options={WORK} value={form.work} label="Arbeit" cols={2} size="sm" deselect onchange={(k) => (form.work = k)} />
	<p class="ob-small">Bei sitzender Arbeit achtet der Plan-Check auf Hüfte und Rumpf.</p>
</Disclosure>

<style>
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-qhead { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); align-items: center; column-gap: 4px; font-size: var(--fs-lg); line-height: 1.4; }
	.ob-q { display: grid; gap: 8px; }
	.ob-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.ob-lbl { font-weight: 600; font-size: var(--fs-lg); }
	.ob-cards { display: grid; gap: 8px; }
	.ob-chips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
</style>
