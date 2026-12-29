<script>
	import { routineLabel } from '$lib/routineName.js';
	import { hasDraft } from '$lib/routine';
	import { dayName } from '$lib/plancheck';
	import { photoSrc, routinePhoto } from '$lib/stockPhotos';
	import { LIVE_BLOCKED } from '$lib/words.js';
	import { live } from '$lib/live.svelte.js';
	import Play from '@lucide/svelte/icons/play';
	import KindIcon from '$lib/KindIcon.svelte';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import { usePlan } from './context.js';

	// Inhalt einer Routinenkarte: Link mit Foto, Name und Eckdaten, ▷ und „Mehr“.
	let { r, days } = $props();
	const pl = usePlan();
	const { meta, startRoutine } = pl;
	const sex = $derived(pl.sex);
</script>

<a class="rlink" href="/plan/routine?id={encodeURIComponent(r.id)}">
	{@render thumb(r)}
	<span class="rtx">
		<b>{routineLabel(r.name)}</b>
		{#if days.length}<span class="sr-only">Im Wochenplan: {days.map(dayName).join(', ')}</span>{/if}
		{@render metaLines(r)}{#if hasDraft(r.id)}<span class="draft">Entwurf</span>{/if}
	</span>
</a>
<span class="racts">
	{@render goBtn(r)}
	{#if r.user}<button class="more" aria-label="Mehr zu {routineLabel(r.name)}" onclick={() => (pl.menuFor = r)}><Ellipsis aria-hidden="true" /></button>{/if}
</span>

{#snippet thumb(r)}
	{@const p = routinePhoto(r.kind, sex)}
	{#if p}<img class="rphoto" use:photoSrc={{ photo: p }} width={p.w} height={p.h} alt="" decoding="async" />{:else}<KindIcon kind={r.kind} />{/if}
{/snippet}

{#snippet metaLines(r)}
	<span class="rmeta">{#each meta(r) as m, i (i)}<small><m.icon aria-hidden="true" />{m.text}</small>{/each}</span>
{/snippet}

{#snippet goBtn(r)}
	<!-- Nur ▷ ohne Wort (Lukas 20. 12. 2026, vorher „▷ Starten“): das Wort nahm dem Namen den Platz; der Name des Knopfs
	     sagt „Starten: …“. Gesperrt bei laufender Einheit mit Satz unter der Liste (L-S05, M-11) -->
	<button class="go tl-textbtn" disabled={!!live.s} aria-label={live.s ? `Starten: ${routineLabel(r.name)} – ${LIVE_BLOCKED}` : `Starten: ${routineLabel(r.name)}`} onclick={() => startRoutine(r)}><Play aria-hidden="true" /></button>
{/snippet}

<style>
	.rlink { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 72px; padding: 10px 4px 10px 12px; color: var(--foreground); text-decoration: none; border-radius: var(--card-radius); }
	.rlink:active { background: var(--muted); }
	.rphoto { width: 56px; height: 56px; flex: none; object-fit: cover; border-radius: calc(var(--radius) * 0.9 + 4px); background: var(--muted); }
	.rtx { display: grid; min-width: 0; gap: 2px; }
	.rtx b { font-size: var(--fs-xl); font-weight: 600; line-height: 1.25; overflow-wrap: break-word; }
	/* Schmale Geräte (360 px): „Ganzkörper · Rücken“ passt neben Tagesspalte bzw. Griff, Foto und ▷/⋯ (übereinander) in eine Zeile (Lukas 20. 12. 2026) */
	@media (max-width: 380px) {
		.rlink { gap: 10px; padding-left: 10px; }
		.rphoto { width: 48px; height: 48px; }
		.rlink .rtx b { font-size: var(--fs-lg); }
	}
	.rtx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.rmeta { display: grid; }
	.rtx > .draft { justify-self: start; margin: 2px 0 0; }
	/* Icon in der ersten Zeile; mehrere Wochentage brechen nur nach dem Komma um */
	.rmeta small { display: flex; align-items: flex-start; gap: 6px; line-height: 1.35; }
	.rmeta small :global(svg) { width: 14px; height: 14px; flex: none; margin-top: calc((1.35em - 14px) / 2); color: var(--icon); }
	.draft { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: var(--radius-control); background: var(--primary-soft); color: var(--primary-ink); font-size: var(--fs-xs); font-weight: 600; }
	/* Starten: nur ▷ in --primary-ink, 44 × 44, nie gefüllt */
	.go { flex: none; width: 44px; height: 44px; min-height: 44px; padding: 0; justify-content: center; color: var(--primary-ink); }
	.go :global(svg) { width: 22px; height: 22px; }
	.more { width: 44px; height: 44px; flex: none; padding: 0; border: 0; border-radius: var(--radius-control); background: transparent; color: var(--muted-foreground); }
	.more :global(svg) { width: 22px; height: 22px; }
	.racts { flex: none; display: grid; align-content: center; padding-right: 2px; }
	@media (hover: hover) and (pointer: fine) {
		.rlink:hover { background: var(--muted); }
	}
</style>
