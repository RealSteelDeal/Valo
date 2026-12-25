<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import { activitiesFor } from '$lib/cardio';
	import { activityThumb } from '$lib/media';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import ActivityThumb from '$lib/ActivityThumb.svelte';

	// Gerät bzw. Aktivität eines Ausdauer-Teils wählen: am Schritt mit Bild (`thumbs`), im Abschluss mit Piktogramm
	let { label, preset = '', value = '', thumbs = false, onpick } = $props();
</script>

<div class="acts" role="radiogroup" use:radioGroup aria-label="Aktivität {label}">
	{#each activitiesFor(preset) as a (a.key)}
		<button role="radio" aria-checked={value === a.key} onclick={() => onpick(a.key)}>{#if thumbs && activityThumb(a.key)}<ActivityThumb deco small key={a.key} label={a.label} />{:else}<ActivityIcon key={a.key} />{/if}<span>{a.label}</span></button>
	{/each}
</div>

<style>
	.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
	/* Icon links, Name daneben (bricht bei 360 px nicht um); das Piktogramm ist dekorativ, der Name bleibt der Name des Knopfs */
	.acts button { min-height: 48px; font-size: var(--fs-base); padding: 0 8px; justify-content: flex-start; gap: 8px; text-align: left; }
	.acts button :global(.act-ico) { width: 20px; height: 20px; flex: none; }
	.acts button span { min-width: 0; line-height: 1.15; text-wrap: balance; }
	.acts button[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	/* niedrige, breite Fenster: Gerätewahl in zwei statt vier Zeilen, START bleibt über der Leiste */
	@media (min-width: 800px) {
		.acts { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	}
</style>
