<script>
	import { GOALS, FOCUS_GROUPS, MAX_FOCUS } from '$lib/coach';
	import Disclosure from '$lib/Disclosure.svelte';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Stepper from '$lib/Stepper.svelte';
	import { useOnb } from './context.js';

	// Schritt „Ziele“: Ziele, Ausdauer-Tage, Schwerpunkte, was schwerfällt.
	let { info, why } = $props();
	const wz = useOnb();
	const { EASE_LABEL, GOAL_OPTIONS, easeNotNeeded, goalToggle, toggleEase, toggleFocus } = wz;
	const form = $derived(wz.form);
	const pform = $derived(wz.pform);
	const bodyOk = $derived(wz.bodyOk);
	const ausdauerView = $derived(wz.ausdauerView);
	const chosenGoals = $derived(wz.chosenGoals);
	const weightLine = $derived(wz.weightLine);
	const ease = $derived(wz.ease);
	const autoKeys = $derived(wz.autoKeys);
	const pErr = $derived(wz.pErr);
	const focusMsg = $derived(wz.focusMsg);
</script>

<div class="ob-q">
	<p class="ob-qhead"><b id="ob-goal">Was ist dir wichtig?</b>{@render info('goal', 'Ziele')}</p>
	{@render why('Im Planvorschlag verschieben Ziele nur Vorgaben. Gesundheit, Ausdauer und Gewicht ändern die Ausdauer-Minuten pro Woche [6][71]. Kraft ändert den Wdh-Bereich der ersten Hauptübung [72], Muskelaufbau Sätze und Pausen [9][77].', 'goal')}
	<div class="ob-chips ob-wrap" role="group" aria-labelledby="ob-goal">
		{#each GOALS as g (g.key)}
			<Chip check pressed={form.goals[g.key] > 0} onclick={() => goalToggle(g.key)}>{g.label}</Chip>
		{/each}
	</div>
</div>
{#if bodyOk && form.goals.gewicht > 0}
	<label class="ob-field">Zielgewicht
		<span class="ob-unit"><input inputmode="decimal" bind:value={pform.goal_kg} aria-invalid={pErr.goal_kg ? 'true' : undefined} /><span aria-hidden="true">kg</span></span>
		{#if pErr.goal_kg}<small class="ob-err">{pErr.goal_kg}</small>{/if}
		{#if weightLine}<small class="ob-small">{weightLine}</small>{/if}
	</label>
{/if}
<div class="ob-q ob-row">
	<span class="ob-lbl">Ausdauer: Tage pro Woche</span>
	<Stepper value={ausdauerView} min={0} max={6} label="Ausdauer: Tage pro Woche" onchange={(v) => (form.ausdauer = v)} />
</div>
{#if chosenGoals.length}
	<Disclosure variant="info" summary="Wie wichtig?">
		{#each chosenGoals as g (g.key)}
			<div class="ob-goalrow">
				<span id="og-{g.key}">{g.label}</span>
				<Segment size="sm" options={GOAL_OPTIONS} value={form.goals[g.key]} labelledby="og-{g.key}" optionLabel={(w) => `${w.label}: ${g.label}`} onchange={(k) => (form.goals[g.key] = k)} />
			</div>
		{/each}
	</Disclosure>
{/if}
<Disclosure variant="info" summary="Etwas besonders trainieren?">
	<p class="ob-small">Höchstens {MAX_FOCUS}. Etwa 10 Sätze pro Woche je Muskelgruppe.</p>
	<div class="ob-chips ob-wrap">
		{#each FOCUS_GROUPS as g (g.key)}
			<Chip check pressed={form.focus.includes(g.key)} onclick={() => toggleFocus(g.key)}>{g.label}</Chip>
		{/each}
	</div>
	{#if focusMsg}<p class="ob-small" role="status">{focusMsg}</p>{/if}
</Disclosure>
{#if bodyOk}
	<Disclosure variant="info" summary={autoKeys.length && ease.open.length ? 'Was fällt dir schwer? Automatisch an' : 'Was fällt dir schwer?'}>
		<SettingRow title="Am Boden" help="Hinlegen, Aufstehen, Stütz auf den Händen" checked={!!ease.floor} onchange={(e) => toggleEase('floor', e.currentTarget.checked)} />
		<SettingRow title="Stoßbelastung" help={ease.impact === 'restriction' ? 'an wegen deiner Einschränkung' : 'Laufen, Sprünge'} checked={!!ease.impact} disabled={ease.impact === 'restriction'} onchange={(e) => toggleEase('impact', e.currentTarget.checked)} />
		{#if autoKeys.length && ease.open.length}
			<div class="ob-auto" data-ease-auto>
				<p class="ob-small">{autoKeys.map((k) => EASE_LABEL[k]).join(' und ')}: automatisch an (BMI&nbsp;≥&nbsp;30)</p>
				<button type="button" class="tl-textbtn tl-textbtn--info" onclick={() => easeNotNeeded(ease.open)}>Nicht nötig</button>
			</div>
		{/if}
		<p class="ob-small">Ändert nur die Reihenfolge im Vorschlag, nichts fällt weg.</p>
	</Disclosure>
{/if}

<style>
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-qhead { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); align-items: center; column-gap: 4px; font-size: var(--fs-lg); line-height: 1.4; }
	.ob-q { display: grid; gap: 8px; }
	.ob-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.ob-lbl { font-weight: 600; font-size: var(--fs-lg); }
	.ob-chips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
	.ob-chips.ob-wrap { display: flex; flex-wrap: wrap; }
	.ob-field { display: grid; gap: 4px; font-size: var(--fs-base); font-weight: 600; align-content: start; }
	.ob-field input { width: 100%; font-size: 16px; font-weight: 400; }
	.ob-unit { position: relative; display: block; }
	.ob-unit input { padding-right: 44px; }
	.ob-unit > span { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-weight: 400; color: var(--muted-foreground); pointer-events: none; }
	.ob-err { font-size: var(--fs-sm); font-weight: 400; color: var(--destructive-ink); }
	.ob-field .ob-small { font-weight: 400; }
	.ob-goalrow { display: grid; gap: 4px; margin-top: 8px; }
	.ob-auto { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
</style>
