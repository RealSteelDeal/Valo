<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { MINUTES } from '$lib/coach';
	import PlanPreview from '$lib/PlanPreview.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import Stepper from '$lib/Stepper.svelte';
	import { useOnb } from './context.js';

	// Schritt „Plan“: Vorschlag ansehen, Tage und Minuten ändern.
	const wz = useOnb();
	const { easeNotNeeded, frame } = wz;
	const catalog = $derived(wz.catalog);
	const counts = $derived(wz.counts);
	const list = $derived(wz.list);
	const bodyOk = $derived(wz.bodyOk);
	const kraftView = $derived(wz.kraftView);
	const result = $derived(wz.result);
	const currentCheck = $derived(wz.currentCheck);
</script>

{#if result}
	<PlanPreview {result} exercises={catalog.exercises} {list} {currentCheck} bind:counts={() => counts, (v) => (wz.counts = v)} onease={bodyOk ? easeNotNeeded : null} />
	<Disclosure variant="info" summary="Tage und Minuten ändern">
		<div class="ob-fields">
		<p class="ob-small">Ändert dein Trainingsprofil sofort; der Vorschlag rechnet neu.</p>
		<div class="ob-row"><span class="ob-lbl">Kraft: Tage pro Woche</span><Stepper value={kraftView} min={1} max={6} label="Kraft: Tage pro Woche" onchange={(v) => frame('kraft', v)} /></div>
		<div class="ob-row"><span class="ob-lbl">Ausdauer: Tage pro Woche</span><Stepper value={String(result.frame.ausdauer)} min={0} max={6} label="Ausdauer: Tage pro Woche" onchange={(v) => frame('ausdauer', v)} /></div>
		<div class="ob-field"><span class="ob-lbl" id="ob-fmin">Minuten je Kraft-Einheit</span>
		<div class="ob-chips" role="radiogroup" use:radioGroup aria-labelledby="ob-fmin">
			{#each MINUTES as m (m)}<Chip checked={result.frame.minutes === m} onclick={() => frame('minutes', m)}>{m}</Chip>{/each}
		</div></div>
		{#if result.frame.kraft === 2}
			<div class="ob-field"><span class="ob-lbl" id="ob-split">Aufteilung</span>
			<Segment options={[{ key: 'ganzkoerper', label: 'Ganzkörper' }, { key: 'ober_unter', label: 'Ober-/Unterkörper' }]} value={result.frame.split} labelledby="ob-split" size="sm" onchange={(k) => frame('split', k)} /></div>
		{/if}
		<button type="button" class="tl-textbtn" onclick={() => (wz.picker = true)}>Übung gibt es in deinem Studio nicht?</button>
		</div>
	</Disclosure>
{:else}
	<Skeleton kind="card" rows={3} label="Übungen werden geladen …" testid="plan-skeleton" />
{/if}

<style>
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	/* Abstand vor der Beschriftung größer als danach, wie im Schritt „Erfahrung und Zeit“ (K-013) */
	.ob-fields { display: grid; gap: 20px; }
	.ob-field { display: grid; gap: 8px; }
	.ob-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.ob-lbl { font-weight: 600; font-size: var(--fs-lg); }
	.ob-chips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
</style>
