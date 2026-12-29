<script>
	import { ONBOARDING_FACTS, CONSENT_A_REQUIRED, REVOKE_A } from '$lib/privacy';
	import { CONSENT_TEXTS, CURRENT_TEXT } from '$lib/consent';

	// Schritt „Deine Daten“: Einwilligung A.
	let { info, why } = $props();
</script>

<p class="ob-lead">{CONSENT_A_REQUIRED}</p>
<ul class="ob-facts">
	{#each ONBOARDING_FACTS as f (f.label)}<li><b>{f.label}:</b>{' '}{f.text}</li>{/each}
</ul>
<div class="ob-consent" data-consent="a">
	<p class="ob-qhead"><b>Einwilligung</b>{@render info('daten', 'Deine Daten')}</p>
	{@render why('Trainings-, Körper- und Pulsdaten können Gesundheitsdaten sein; die App speichert sie nur mit deiner Einwilligung. Ohne sie speichert die App nichts am Server.', 'daten')}
	<p class="ob-text">{CONSENT_TEXTS[CURRENT_TEXT.a].text}</p>
	<p class="ob-small">{REVOKE_A}</p>
	<a class="ob-link" href="/datenschutz">Datenschutzerklärung lesen</a>
</div>

<style>
	.ob-lead { margin: 0; font-size: var(--fs-xl); line-height: 1.45; }
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-text { margin: 0; font-size: var(--fs-base); line-height: 1.5; }
	.ob-facts { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: var(--fs-base); line-height: 1.45; }
	.ob-consent { display: grid; gap: 8px; padding: var(--card-pad); border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ob-link { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); font-weight: 600; font-size: var(--fs-base); }
	.ob-qhead { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); align-items: center; column-gap: 4px; font-size: var(--fs-lg); line-height: 1.4; }
</style>
