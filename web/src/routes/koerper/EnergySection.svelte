<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import Utensils from '@lucide/svelte/icons/utensils';
	import { PROTEIN_PORTION_G } from '$lib/nutrition';
	import { useBody } from './context.js';

	// „Energie und Eiweiß“ (P56-1).
	const bd = useBody();
	const { kcal } = bd;
	const profLock = $derived(bd.profLock);
	const logLocked = $derived(bd.logLocked);
	const energy = $derived(bd.energy);
</script>

{#if !logLocked && !profLock && !energy.hidden}
	{#snippet energyTeaser()}<span class="tl-dots"><span class="tl-dots-in"><span class="tl-dot">{#if energy.need}Alltag <b>{kcal(energy.need.low)}–{'\u2060'}{kcal(energy.need.high)}{'\u00a0'}kcal</b>{:else}Braucht das Körperprofil{/if}</span>{#if energy.protein && !energy.protein.perKg}<span class="tl-dot"><span class="tl-dot-sep">{' · '}</span>Eiweiß <b>{energy.protein.low}–{'\u2060'}{energy.protein.high}{'\u00a0'}g</b></span>{/if}</span></span>{/snippet}
	<div class="tl-acc nutri">
		<Disclosure variant="teaser" id="energie" icon={Utensils} title="Energie und Eiweiß" teaser={energyTeaser}>
			<dl class="erows" data-testid="energy">
				{#if energy.need}
					<div><dt>Alltag ohne Einheiten</dt><dd>{kcal(energy.need.low)}–{kcal(energy.need.high)}{'\u00a0'}kcal am Tag</dd></div>
					{#if energy.active}<div data-testid="energy-active"><dt>Einheiten und Aktivitäten</dt><dd>im Schnitt +{kcal(energy.active.low)}–{kcal(energy.active.high)}{'\u00a0'}kcal am Tag <span class="mute">(letzte 7 Tage)</span></dd></div>{/if}
				{/if}
				{#if energy.protein?.perKg}
					<div data-testid="energy-protein"><dt>Eiweiß</dt><dd>1,4–2,0{'\u00a0'}g je kg Körpergewicht</dd></div>
				{:else if energy.protein}
					<div data-testid="energy-protein"><dt>Eiweiß</dt><dd>{energy.protein.low}–{energy.protein.high}{'\u00a0'}g am Tag</dd></div>
				{/if}
			</dl>
			{#if energy.missingProfile}
				<p class="mute small">Für die Rechnung braucht die App Geschlecht, Jahrgang und Gewicht. <a class="tl-textbtn" href="/einstellungen/koerper">Ergänzen</a></p>
			{/if}
			{#if !energy.protein}
				<p class="mute small">Trag dein Gewicht ein, dann steht hier die Eiweißmenge. <a class="tl-textbtn" href="#f-kg">Gewicht eintragen</a></p>
			{:else if energy.protein.perKg}
				<p class="mute small" data-testid="energy-bmi">Bei einem BMI ab 30 rechnet die App hier nicht in Gramm, weil die Quelle dazu nichts sagt. Die passende Menge klärst du am besten mit einer Ernährungsfachkraft.</p>
			{:else}
				<!-- L-T24: die Grenze von 1,6 g steht unter „Wie wird gerechnet?“ (Dublette entfernt) -->
				<p class="mute small">Am besten über den Tag verteilt, etwa {PROTEIN_PORTION_G[0]}–{PROTEIN_PORTION_G[1]}{'\u00a0'}g je Portion.</p>
			{/if}
			<p class="mute small">Gilt laut Quelle für die meisten gesunden, trainierenden Menschen. Bei einer Erkrankung oder einer verordneten Ernährung mit dem Behandlungsteam klären.</p>
		</Disclosure>
	</div>
{/if}

<style>
	.small { font-size: var(--fs-sm); margin: 0; }
	.nutri { margin-top: var(--section-gap); }
	.nutri p.small { margin: 0 0 8px; line-height: 1.45; }
	.erows { margin: 0 0 8px; display: grid; gap: 8px; }
	.erows div { display: grid; gap: 2px; }
	.erows dt { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.erows dd { margin: 0; font-size: var(--fs-lg); font-weight: 600; }
	.erows dd .mute { font-weight: 400; font-size: var(--fs-sm); }
</style>
