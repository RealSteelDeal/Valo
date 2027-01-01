<script>
	import UnitField from '$lib/UnitField.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import Segment from '$lib/Segment.svelte';
	import { useOnb } from './context.js';

	// Schritt „Über dich“: Angaben fürs Körperprofil.
	const wz = useOnb();
	const pform = $derived(wz.pform);
	const pErr = $derived(wz.pErr);
</script>

<p class="ob-lead">Damit rechnet die App Kalorien, BMI und deinen Ausdauer-Puls. Gewicht und Größe können die Reihenfolge der Übungen ändern, ab 65 Jahren kommen Übungen fürs Gleichgewicht dazu.</p>
<div class="ob-grid">
	<label class="ob-field">Geburtsjahr
		<input inputmode="numeric" autocomplete="bday-year" bind:value={pform.birth_year} placeholder="z.&nbsp;B. 1985" aria-invalid={pErr.birth_year ? 'true' : undefined} />
		{#if pErr.birth_year}<small class="ob-err">{pErr.birth_year}</small>{/if}
	</label>
	<div class="ob-field ob-full">
		<span id="ob-sex">Geschlecht</span>
		<Segment options={[{ key: 'm', label: 'Mann' }, { key: 'f', label: 'Frau' }, { key: '', label: 'Keine Angabe', neutral: true }]} value={pform.sex} labelledby="ob-sex" size="sm" fit onchange={(k) => (pform.sex = k)} />
	</div>
	<label class="ob-field">Gewicht
		<UnitField label="Gewicht" unit="kg" bind:value={pform.weight_kg} placeholder="z.&nbsp;B. 78,5" aria-invalid={pErr.weight_kg ? 'true' : undefined} />
		{#if pErr.weight_kg}<small class="ob-err">{pErr.weight_kg}</small>{/if}
	</label>
	<label class="ob-field">Größe
		<UnitField label="Größe" unit="cm" bind:value={pform.height_cm} placeholder="z.&nbsp;B. 178" aria-invalid={pErr.height_cm ? 'true' : undefined} />
		{#if pErr.height_cm}<small class="ob-err">{pErr.height_cm}</small>{/if}
	</label>
</div>
<Disclosure variant="info" summary="Mehr angeben: Taille, Ruhepuls">
	<div class="ob-grid">
		<label class="ob-field">Taille
			<UnitField label="Taille" unit="cm" bind:value={pform.waist} aria-invalid={pErr.waist ? 'true' : undefined} />
			{#if pErr.waist}<small class="ob-err">{pErr.waist}</small>{/if}
		</label>
		<label class="ob-field">Ruhepuls
			<UnitField label="Ruhepuls" unit="/min" mode="numeric" bind:value={pform.hr_rest} aria-invalid={pErr.hr_rest ? 'true' : undefined} />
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
	.ob-err { font-size: var(--fs-sm); font-weight: 400; color: var(--destructive-ink); }
</style>
