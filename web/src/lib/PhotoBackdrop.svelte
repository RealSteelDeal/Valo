<!--
	Stockfoto als Hintergrund oben (Wunsch Lukas 19. 12. 2026, Varianten E1 und F1): auf Schritt 1 der Einheit und hinter
	Titel und Häkchen der Zusammenfassung. Dasselbe Foto wie die Heute-Karte (`heroPhoto` je Art und Geschlecht, `turn` =
	gespeicherte Einheiten beim Start, `device` = Gerät des Ausdauer-Teils), nach unten in den Seitenhintergrund
	verlaufend; Deko (`alt=""`, `aria-hidden`). Das Modul lädt erst nach dem ersten Bild (Bundle-Budget), mit ihm die
	Fotos der anderen Geschlechter (`heroSrcs` über `photoSrc`: alle in fester Reihenfolge, damit weder Menge noch
	Reihenfolge der Anfragen das Geschlecht verraten).
	Liegt absolut in seinem positionierten Elternteil; der Inhalt darüber braucht `position: relative`.
-->
<script>
	import { onMount } from 'svelte';
	import { readProfile, profileField } from './profile.js';

	let { kind = 'kraft', turn = 0, device = '', height = '300px', class: cls = '' } = $props();
	let sex = $state(readProfile().sex);
	/** @type {typeof import('./stockPhotos.js') | null} */
	let mod = $state(null);
	let broken = $state(null);
	const photo = $derived(mod ? mod.heroPhoto(kind, sex, { turn, device }) : null);
	onMount(() => {
		const off = profileField.on((v) => (sex = readProfile(v).sex));
		let live = true;
		import('./stockPhotos.js').then((m) => { if (live) mod = m; }).catch(() => {});
		return () => { live = false; off?.(); };
	});
</script>

<span class="pb {cls}" style:--pb-h={height} aria-hidden="true">
	{#if photo && photo !== broken}<img use:mod.photoSrc={{ photo, srcs: mod.heroSrcs(kind, { turn, device }) }} width={photo.w} height={photo.h} alt="" decoding="async" onerror={() => (broken = photo)} />{/if}
</span>

<style>
	.pb { position: absolute; inset: 0 0 auto; height: var(--pb-h); overflow: hidden; pointer-events: none; z-index: 0; }
	/* breiter als das Handy steht das Foto in der Spalte statt am Fensterrand: seitlich auslaufen statt harter Kante */
	@media (min-width: 640px) {
		.pb { -webkit-mask-image: linear-gradient(90deg, transparent, oklch(0 0 0) 14%, oklch(0 0 0) 86%, transparent); mask-image: linear-gradient(90deg, transparent, oklch(0 0 0) 14%, oklch(0 0 0) 86%, transparent); }
	}
	.pb img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 30%; }
	.pb::after {
		content: ''; position: absolute; inset: 0;
		background: linear-gradient(180deg, color-mix(in oklab, var(--background) 35%, transparent) 0%, color-mix(in oklab, var(--background) 10%, transparent) 30%, color-mix(in oklab, var(--background) 70%, transparent) 70%, var(--background) 100%);
	}
</style>
