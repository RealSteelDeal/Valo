<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Flame from '@lucide/svelte/icons/flame';
	import { unit } from '$lib/format.js';
	import { useEdit } from './context.js';

	// Karte „Energie“ im Bearbeiten: geschätzter Verbrauch der Einheit mit ihren Teilen bzw. der Hinweis auf das fehlende Körperprofil. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useEdit();
	const { fk, missingProfile, profileReady, toProfile } = st;
	const energy = $derived(st.energy);
	const lastEnergy = $derived(st.lastEnergy);


</script>

<SectionTitle icon={Flame} title="Energie" class="sec" />
<section class="card energy">
	{#if !profileReady}
		<!-- L-V11 Zustand 1: Profil fehlt – nennt, was fehlt, mit „Körperprofil ergänzen“ (mit Eingaben erst nachfragen) -->
		<p class="mute">Für kcal fehlen {missingProfile}.</p>
		<button type="button" class="tl-textbtn proflink" onclick={toProfile}>Körperprofil ergänzen</button>
	{:else if !energy || !energy.parts.length}
		<!-- L-V11 Zustand 2: Dauer leer oder ungültig; mit ungültiger Eingabe die letzte gültige Zahl grau -->
		{#if lastEnergy}
			<p class="big stale"><b>{unit(fk(lastEnergy.active), 'kcal aktiv', { approx: true })}</b><small>rechnet nach gültiger Eingabe</small></p>
		{:else}
			<p class="mute">kcal erscheinen, sobald die Dauer stimmt.</p>
		{/if}
	{:else if energy}
		<p class="big"><b>{unit(fk(energy.active), 'kcal aktiv', { approx: true })}</b><small>Bereich {fk(energy.low)}–{unit(fk(energy.high), 'kcal')}</small></p>
		<!-- Teile, MET und Quellen auf Ebene 2 (V13; Ebene-1-Regel 4) -->
		<Disclosure class="ecalc" summary="Wie wird gerechnet?">
			<ul class="eparts">
				{#each energy.parts as p, i (i)}
					<li><span>{p.label}{#if p.assumed}{' (angenommen)'}{/if}{' · '}<span class="nobr">{fk(p.minutes)}&nbsp;min</span>{' · '}<span class="nobr">{String(p.met).replace('.', ',')} MET</span>{#if p.low !== p.high}{' '}<span class="nobr">({String(p.low).replace('.', ',')}–{String(p.high).replace('.', ',')})</span>{/if}</span><b>{fk(p.active)}&nbsp;kcal</b></li>
				{/each}
			</ul>
			<p class="mute src">Aktiv = MET-Wert × Gewicht × Dauer minus Grundumsatz in dieser Zeit; mit Grundumsatz ≈ {fk(energy.gross)}&nbsp;kcal. MET-Werte: 2024 Adult Compendium (Codes {[...new Set(energy.parts.flatMap((p) => p.codes))].join(', ')}). Grundumsatz: Schofield (FAO/WHO/UNU 2004).</p>
		</Disclosure>
	{/if}
</section>

<style>
	.energy { margin-top: 10px; display: grid; gap: 8px; }
	.energy :global(.proflink) { justify-self: start; }
	.energy .big { margin: 0; display: grid; }
	.energy .big b { font-size: var(--fs-3xl); }
	.energy .big small, .src { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.eparts { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: var(--fs-md); }
	.eparts li { display: flex; justify-content: space-between; gap: 10px; }
	/* Zahl und Einheit bzw. MET-Bereich nie getrennt umbrechen */
	.eparts li b, .eparts .nobr { white-space: nowrap; }
	.eparts li b { flex-shrink: 0; }
	.src { margin: 0; }
	.stale b { color: var(--muted-foreground); }
</style>
