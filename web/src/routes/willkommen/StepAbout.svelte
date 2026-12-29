<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import Segment from '$lib/Segment.svelte';
	import { useOnb } from './context.js';

	// Schritt „Über dich“: Angaben fürs Körperprofil.
	const wz = useOnb();
	const pform = $derived(wz.pform);
	const pErr = $derived(wz.pErr);
</script>

<p class="ob-lead">Damit rechnet die App Kalorien, BMI und deinen Ausdauer-Puls. Gewicht und Größe können auch die Reihenfolge der Übungen im Vorschlag ändern, ab 65 schlägt der Plan Gleichgewicht vor.</p>
<div class="ob-grid">
	<label class="ob-field">Geburtsjahr
		<input inputmode="numeric" autocomplete="bday-year" bind:value={pform.birth_year} placeholder="z.&nbsp;B. 1985" aria-invalid={pErr.birth_year ? 'true' : undefined} />
		{#if pErr.birth_year}<small class="ob-err">{pErr.birth_year}</small>{/if}
	</label>
	<div class="ob-field ob-full">
		<span id="ob-sex">Geschlecht</span>
		<Segment options={[{ key: 'm', label: 'Mann' }, { key: 'f', label: 'Frau' }, { key: '', label: 'Keine Angabe', neutral: true }]} value={pform.sex} labelledby="ob-sex" size="sm" onchange={(k) => (pform.sex = k)} />
	</div>
	<label class="ob-field">Gewicht
		<span class="ob-unit"><input inputmode="decimal" bind:value={pform.weight_kg} placeholder="z.&nbsp;B. 78,5" aria-invalid={pErr.weight_kg ? 'true' : undefined} /><span aria-hidden="true">kg</span></span>
		{#if pErr.weight_kg}<small class="ob-err">{pErr.weight_kg}</small>{/if}
	</label>
	<label class="ob-field">Größe
		<span class="ob-unit"><input inputmode="decimal" bind:value={pform.height_cm} placeholder="z.&nbsp;B. 178" aria-invalid={pErr.height_cm ? 'true' : undefined} /><span aria-hidden="true">cm</span></span>
		{#if pErr.height_cm}<small class="ob-err">{pErr.height_cm}</small>{/if}
	</label>
</div>
<Disclosure variant="info" summary="Mehr angeben: Taille, Ruhepuls">
	<div class="ob-grid">
		<label class="ob-field">Taille
			<span class="ob-unit"><input inputmode="decimal" bind:value={pform.waist} aria-invalid={pErr.waist ? 'true' : undefined} /><span aria-hidden="true">cm</span></span>
			{#if pErr.waist}<small class="ob-err">{pErr.waist}</small>{/if}
		</label>
		<label class="ob-field">Ruhepuls
			<span class="ob-unit"><input inputmode="numeric" bind:value={pform.hr_rest} aria-invalid={pErr.hr_rest ? 'true' : undefined} /><span aria-hidden="true">/min</span></span>
			{#if pErr.hr_rest}<small class="ob-err">{pErr.hr_rest}</small>{/if}
		</label>
	</div>
	<p class="ob-small">Taille: Mitte zwischen unterster Rippe und Beckenkamm (knapp über dem Bauchnabel), normal ausatmen, dann messen. Sie dient als Gegenprobe zum BMI.</p>
</Disclosure>

<style>
	.ob-lead { margin: 0; font-size: var(--fs-xl); line-height: 1.45; }
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
	.ob-full { grid-column: 1 / -1; }
	.ob-field { display: grid; gap: 4px; font-size: var(--fs-base); font-weight: 600; align-content: start; }
	.ob-field input { width: 100%; font-size: 16px; font-weight: 400; }
	.ob-unit { position: relative; display: block; }
	.ob-unit input { padding-right: 44px; }
	.ob-unit > span { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-weight: 400; color: var(--muted-foreground); pointer-events: none; }
	.ob-err { font-size: var(--fs-sm); font-weight: 400; color: var(--destructive-ink); }
</style>
