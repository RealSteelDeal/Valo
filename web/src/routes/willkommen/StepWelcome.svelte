<script>
	import { stagesIn } from '$lib/onboarding';
	import { useOnb } from './context.js';

	// Schritt „Willkommen“: Etappen, Standardplan ohne Fragen, später einrichten.
	const wz = useOnb();
	const { later, legacy, standard } = wz;
	const busy = $derived(wz.busy);
	const consentA = $derived(wz.consentA);
	const steps = $derived(wz.steps);
</script>

<p class="ob-lead">Ein paar Fragen zu dir, deiner Zeit und deinen Zielen, alle freiwillig. Danach schlägt die App Routinen und einen Wochenplan vor.</p>
<ol class="ob-stages" aria-label="Etappen">
	{#each stagesIn(steps) as s, i (s)}<li><span class="ob-num" aria-hidden="true">{i + 1}</span>{s}</li>{/each}
</ol>
<p class="ob-note">Alles lässt sich später ändern. Lässt du alles offen, startest du mit 2× Kraft und 1× Ausdauer pro Woche.</p>
<!-- Ohne Einwilligung A legt die App nichts an (F6, Server-Sperre): der Standardplan erst danach -->
{#if legacy || consentA === true}<button type="button" class="tl-textbtn ob-alt" disabled={busy} onclick={standard}>Ohne Fragen: Standardplan nehmen</button>{/if}
<button type="button" class="tl-textbtn ob-alt" onclick={later}>Später einrichten</button>

<style>
	.ob-lead { margin: 0; font-size: var(--fs-xl); line-height: 1.45; }
	.ob-note { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-stages { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
	.ob-stages li { display: flex; align-items: center; gap: 12px; font-size: var(--fs-lg); font-weight: 600; }
	.ob-num { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--control-border); font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
	.ob-alt { justify-self: start; }
</style>
