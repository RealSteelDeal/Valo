<script>
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Segment from '$lib/Segment.svelte';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import { CARDIO_TYPES, cardioType, setCardioType, cardioEmpty } from '$lib/edit';
	import { editFields, detailLabel } from '$lib/cardio';
	import { useEdit } from './context.js';

	// Ausdauer-Teile im Bearbeiten: je Teil Gerät, Dauer, Gerätewerte und Ø Puls; hinzufügen und entfernen. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useEdit();
	const { addCardio, cdetOpen, deviceOptions, hasDetail, removeCardio, show } = st;
	const form = $derived(st.form);
	const mode = $derived(st.mode);


</script>

<SectionTitle icon={HeartPulse} title="Ausdauer" class="sec" />
<section class="card ex">
	{#each form.cardio as c, i (i)}
		{@const type = cardioType(c)}
		{@const fields = editFields(c.device, c)}
		<div class="cardio" data-edit="cardio:{i}" class:dropping={mode === 'new' && cardioEmpty(c)} data-dropping={mode === 'new' && cardioEmpty(c) ? '' : undefined}>
			<Segment class="seg4" size="sm" cols={3} options={CARDIO_TYPES} value={type} label="Art Ausdauer-Teil {i + 1}" onchange={(k) => setCardioType(c, k)} />
			<!-- Natives Auswahlfeld (kompakt, 8 Werte plus Altwerte); das Piktogramm der gewählten Aktivität steht davor -->
			<span class="dsel" data-device={c.device}>
				{#if c.device}<ActivityIcon key={c.device} />{/if}
				<select bind:value={c.device} aria-label="Aktivität Ausdauer-Teil {i + 1}" class:withicon={!!c.device}>
					{#each deviceOptions(c.device) as [v, l] (v)}<option value={v}>{l}</option>{/each}
				</select>
			</span>
			<!-- × am Zeilenende, weg vom Segment (L-E24); Löschen mit Rückgängig -->
			<button class="rm" aria-label="Ausdauer-Teil {i + 1} löschen" onclick={() => removeCardio(i)}><X /></button>
			<!-- „geplant 28 min“ steht hier statt im Platzhalter: der schnitt bei 360 px auf „geplant 2“ ab (Prüfung 23. 12. 2026, V-003) -->
			{#if c.plannedMin || (c.from && c.device)}<small class="from mute">{#if c.plannedMin}geplant {c.plannedMin}&nbsp;min{/if}{#if c.plannedMin && c.from && c.device}{' · '}{/if}{#if c.from && c.device}wie am {new Date(c.from).getDate()}.{new Date(c.from).getMonth() + 1}.{/if}</small>{/if}
			<label class="min"><input inputmode="decimal" bind:value={c.minutes} placeholder={c.plannedMin ? String(c.plannedMin) : undefined} aria-label="Minuten Ausdauer-Teil {i + 1}" data-field={`minutes.${i}`} aria-invalid={!!show(`minutes.${i}`)} />min</label>
			<!-- Ø Puls in der Hauptzeile wie auf der Timer-Karte (L-E03), daneben die Minuten -->
			<label class="min hr"><input inputmode="numeric" bind:value={c.avg_hr} placeholder="Ø Puls" aria-label="Ø Puls Ausdauer-Teil {i + 1}" />/min</label>
			<!-- „Gerätewerte“ (L-V14, seit der Puls in der Hauptzeile steht): meist leer, deshalb zu; offen, sobald ein Wert gesetzt ist -->
			{#if fields.length}
			<Disclosure class="cdet" summary="Gerätewerte" bind:open={() => (cdetOpen.has(c) ? cdetOpen.get(c) : hasDetail(c)), (v) => cdetOpen.set(c, v)}>
				<div class="details">
					{#each fields as f (f)}
						<label>{detailLabel(f, c.device)}<input inputmode="decimal" bind:value={c[f]} aria-label="{detailLabel(f, c.device)} Ausdauer-Teil {i + 1}" placeholder="–" /></label>
					{/each}
				</div>
			</Disclosure>
			{/if}
		</div>
	{:else}
		<p class="mute none">Kein Ausdauer-Teil.</p>
	{/each}
	<button class="add" onclick={addCardio}><Plus aria-hidden="true" />Ausdauer-Teil</button>
</section>

<style>
	label { display: grid; gap: 6px; font-size: var(--fs-base); }
	label input { width: 100%; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.cardio :global(.cdet) { grid-column: 1 / -1; }
	.ex { margin-top: 10px; display: grid; gap: 8px; }
	.rm { width: 44px; padding: 0; background: transparent; color: var(--muted-foreground); }
	.rm :global(svg) { width: 20px; height: 20px; }
	.add { background: transparent; border-style: dashed; gap: 6px; }
	.add :global(svg) { width: 18px; height: 18px; }
	.cardio { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; gap: 8px; align-items: center; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
	.cardio :global(.seg4) { grid-column: 1 / -1; }
	/* zwei Zeilen à zwei Feldern: „Aufwärmen“ passt in vier Spalten bei 360–390 px nicht ohne Trennung (Konzept 7) */
	/* Aktivität in einer eigenen Zeile: Mit Piktogramm passen lange Namen („Laufen (draußen)“) bei 360 px sonst nicht */
	.dsel { position: relative; display: block; min-width: 0; grid-column: 1 / 3; }
	.dsel select { width: 100%; }
	.dsel select.withicon { padding-left: 38px; }
	.dsel :global(.act-ico) { position: absolute; left: 10px; top: 50%; translate: 0 -50%; width: 20px; height: 20px; pointer-events: none; color: var(--foreground); }
	.min { display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); grid-column: 1; min-width: 0; }
	.min.hr { grid-column: 2 / -1; }
	.min input { flex: 1; min-width: 0; text-align: center; font-weight: 600; }
	.details { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
	@media (min-width: 640px) { .details { grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); } }
	.details label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.details input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	.none { margin: 4px 0; }
	.dropping { opacity: 0.75; }
	.from { grid-column: 1 / -1; font-size: var(--fs-sm); margin-top: -4px; }
	[data-edit] { scroll-margin-top: 80px; }
</style>
