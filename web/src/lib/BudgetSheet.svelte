<script>
	import { approxMin, cutMin } from './format.js';
	import { radioGroup } from './radioGroup.js';
	// „Kürzer“: Routine vor dem Start auf eine Dauer kürzen. Die Vorschau rechnet mit derselben reinen
	// Funktion (cutPlan) und denselben Eingaben wie startSession, zeigt also genau das, was startet.
	import { untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import { routineLabel } from './routineName.js';
	import NumStepper from './NumStepper.svelte';
	import { sessionPlan } from './data.js';
	import { cutPlan, changeText, changeSummary, planSeconds, BUDGET_CHOICES } from './budget.js';
	import { shownDuration, learnedMinutes } from './duration.js';
	import { cutRest, restSeconds, REST_CHOICES } from './restCut.js';
	import CircleMinus from '@lucide/svelte/icons/circle-minus';
	import Timer from '@lucide/svelte/icons/timer';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Chip from '$lib/Chip.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import Dots from '$lib/Dots.svelte';
	import Message from '$lib/Message.svelte';

	/**
	 * routine: Vorlage aus dem Katalog; entries: Einheiten wie aus `buildEntries` (für die gelernte Dauer);
	 * onstart(minutes | null, learned | null): minutes null = ungekürzt starten, learned = gelernte Dauer für `startSession`.
	 */
	/** rest: { blocks, scale, tracking } = offener Rest der laufenden Einheit („Rest kürzen“, restCut.js); dann oncut(cut, minutes). */
	let { open = false, routine = null, catalog = null, phaseKey = 'a', entries = [], rest = null, onstart, oncut, onclose } = $props();

	const ICONS = { skip: CircleMinus, warm: Timer, cool: Timer, stretch: Dumbbell, sets: Dumbbell, zone2: HeartPulse };
	const OWN_MIN = $derived(rest ? 5 : 15);
	const OWN_MAX = 180;
	const CHOICES = $derived(rest ? REST_CHOICES : BUDGET_CHOICES);
	// „3 → 2“ nie umbrechen (bei 360 px stünde die 2 sonst allein in der nächsten Zeile)
	const keepArrow = (t) => t.replace(/ → /g, '\u00a0→\u00a0');

	const plan = $derived(rest ? { name: '', blocks: rest.blocks } : routine ? sessionPlan(routine, catalog.exercises, phaseKey) : null);
	// „geplant“ ist dieselbe Zahl wie auf der Heute-Karte: die gelernte Dauer, sobald es sie gibt (Lukas 25. 12. 2026)
	const learned = $derived(plan && !rest ? learnedMinutes(shownDuration(routine, entries, Math.round(planSeconds(plan.blocks) / 60))) : null);
	const planned = $derived(rest ? Math.round(restSeconds(rest.blocks, rest) / 60) : plan ? (learned ?? Math.round(planSeconds(plan.blocks) / 60)) : 0);
	let choice = $state(untrack(() => CHOICES[0]));
	let own = $state('40');
	// Vorauswahl je Routine: der größte Chip unter der Schätzung (61 → 60, 50 → 45, ≤ 30 → 30)
	$effect.pre(() => {
		// nur beim Öffnen: lädt der Verlauf nach (gelernte Dauer), bleibt die getroffene Wahl stehen
		const r = routine || (open && rest);
		untrack(() => {
			if (!r) return;
			const p = planned;
			choice = CHOICES.filter((c) => c < approxMin(p)).at(-1) ?? CHOICES[0];
			own = rest ? '15' : '40';
		});
	});
	const ownMin = $derived.by(() => {
		const n = Math.round(parseFloat(String(own).replace(',', '.')));
		return Number.isFinite(n) ? Math.min(OWN_MAX, Math.max(OWN_MIN, n)) : rest ? 15 : 40;
	});
	const minutes = $derived(choice === 'own' ? ownMin : choice);
	const cut = $derived(rest ? cutRest(rest.blocks, minutes, rest) : plan ? cutPlan(plan.blocks, minutes, { learned }) : null);
	const after = $derived(cut ? Math.round(cut.after / 60) : 0);
	// Untergrenze gerundet wie überall, aber nie auf oder unter dem gewählten Budget (47 bei 45 gewählt: „ca. 50“);
	// reicht die Kürzung nicht, nennen Fußzeile und Knopf dieselbe Zahl wie die Untergrenze (Prüfung 23. 12. 2026, E-004)
	const floorMin = $derived(cutMin(after, minutes));
	const shownMin = $derived(cut?.fits ? approxMin(after) : floorMin);
	// Nichts zu kürzen heißt nicht „passt“: Ohne Kürzbares (z. B. nur Cardio ohne Zone 2) bleibt die Dauer über
	// dem Budget. Gestartet wird dann ungekürzt, sonst stünde „Gekürzt auf …“ an einer unveränderten Einheit.
	const unchanged = $derived(!!cut && !cut.changes.length);
	// Die weggelassene Vorbereitung ist eine Warnung (Konzept 11.4, Warnbox), keine Zeile in der Liste der Kürzungen
	const listed = $derived(cut ? cut.changes.filter((c) => c.kind !== 'prep') : []);
	const limitText = $derived(rest ? `Kürzer als ca. ${floorMin}\u00a0min geht der Rest nicht.` : `Kürzer als ca. ${floorMin}\u00a0min geht es mit dieser Routine nicht.`);
	const prepCut = $derived(cut ? cut.changes.filter((c) => c.kind === 'prep') : []);
</script>

{#snippet cuts()}
	<ul>
		{#each listed as c, i (i)}
			{@const Icon = ICONS[c.kind] || Timer}
			<li><Icon aria-hidden="true" /><span>{keepArrow(changeText(c))}</span></li>
		{/each}
	</ul>
{/snippet}

<BottomSheet {open} {onclose} title={rest ? 'Wie viel Zeit hast du noch?' : 'Wie viel Zeit hast du?'} class="budgetsheet">
	{#if plan && cut}
		<!-- ohne Kürzbares ist „geplant“ dieselbe Dauer wie die Untergrenze: eine Zahl (Prüfung 23. 12. 2026, E-004) -->
		<p class="sub">{#if rest}Noch offen: ca.{:else}{routineLabel(plan.name)} – {learned ? 'meist' : 'geplant'} ca.{/if} {unchanged && !cut.fits ? floorMin : approxMin(planned)}&nbsp;min</p>
		<div class="chips" role="radiogroup" use:radioGroup aria-label="Zeit">
			{#each CHOICES as c (c)}
				<Chip checked={choice === c} onclick={() => (choice = c)}>{c}&nbsp;min</Chip>
			{/each}
			<Chip checked={choice === 'own'} onclick={() => (choice = 'own')}>Eigene</Chip>
		</div>
		{#if choice === 'own'}
			<NumStepper bind:value={own} step={5} clamp min={OWN_MIN} max={OWN_MAX} decimal={false} label="Eigene Zeit (min)" name="Eigene Zeit in Minuten" />
		{/if}
		<div class="preview" role="status">
			{#if unchanged && cut.fits}
				<p>Passt ohne Kürzen (ca. {approxMin(planned)}&nbsp;min).</p>
			{:else if unchanged}
				<p class="limit">{limitText}</p>
			{:else}
				{#if !cut.fits}<p class="limit">{limitText}</p>{/if}
				{#if listed.length}
					{#if listed.length > 2}
						<!-- erst die Entscheidung, die einzelnen Kürzungen auf Tipp (E-021) -->
						<p class="sum"><Dots text={changeSummary(listed)} /></p>
						<Disclosure variant="info" summary="{listed.length} Änderungen ansehen">{@render cuts()}</Disclosure>
					{:else}{@render cuts()}{/if}
				{/if}
				{#each prepCut as c, i (i)}
					<Message kind="warning" box class="prepwarn" text={changeText(c)} />
				{/each}
				<p class="foot">{rest ? 'Rest' : 'Gekürzt'} ca. {shownMin}&nbsp;min · Pausen bleiben gleich{rest ? ' · Erfasstes bleibt' : ' · Soll bleibt'}</p>
			{/if}
		</div>
		{#if rest}
			<!-- nichts zu kürzen: schließen ist die eine Aktion, die Einheit läuft weiter -->
			{#if unchanged}<button class="primary go" onclick={onclose}>Weiter trainieren</button>
			{:else}<button class="primary go" onclick={() => oncut?.(cut, minutes)}>Rest kürzen · ca. {shownMin}&nbsp;min</button>{/if}
		{:else if unchanged}
			<button class="primary go" onclick={() => onstart?.(null)}>{cut.fits ? 'Starten' : `Mit ca. ${floorMin}\u00a0min starten`}</button>
		{:else}
			<button class="primary go" onclick={() => onstart?.(minutes, learned)}>{cut.fits ? `Gekürzt starten · ca. ${approxMin(after)}\u00a0min` : `Mit ca. ${floorMin}\u00a0min starten`}</button>
		{/if}
	{/if}
</BottomSheet>

<style>
	p { margin: 0; }
	.sub { font-size: var(--fs-base); color: var(--muted-foreground); }
	.chips { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
	.chips :global(.tl-chip) { padding: 0 4px; font-variant-numeric: tabular-nums; }
	.preview { display: grid; gap: 8px; padding: 12px; border-radius: var(--card-radius); background: var(--muted); font-size: var(--fs-base); }
	.preview ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.preview li { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 8px; align-items: start; line-height: 1.35; overflow-wrap: anywhere; }
	.preview li :global(svg) { width: 18px; height: 18px; margin-top: 1px; color: var(--muted-foreground); }
	.preview :global(.prepwarn) { font-size: var(--fs-base); }
	.sum { font-weight: 600; }
	.limit { font-weight: 600; }
	.foot { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.go { min-height: var(--btn-height); font-size: var(--fs-xl); }
</style>
