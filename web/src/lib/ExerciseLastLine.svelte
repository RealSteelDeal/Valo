<!--
	Zeile „Zuletzt: 40 kg × 10 am 12.12. · Bestwert 45 kg × 8“ bzw. „Noch nicht gemacht.“ mit Textknopf „Dein Verlauf ›“
	(L-N01, Paket C3). Steht im Übungskatalog (ExerciseHelp) und im Sheet einer Übungszeile im Routinen-Editor (ItemSheet).
	`history()` liefert die bekannten Einheiten (Auswertungs-Cache plus Outbox, geht ohne Netz); `onnav(href)` übernimmt
	das Wechseln (der Editor sichert vorher seinen Entwurf), sonst ein normaler Link.
-->
<script>
	import { exerciseLast, lastLineText, historyHref } from './exerciseLast.js';
	import { trackingOf } from './exercises.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { ex = null, history = () => [], onnav = null } = $props();

	const info = $derived(ex ? exerciseLast(history() || [], ex.key, trackingOf(ex)) : null);
	const href = $derived(ex ? historyHref(ex.key) : '');
</script>

{#if ex}
	<p class="lastline" data-testid="ex-last">
		<span class="lt">{lastLineText(info)}</span>
		{#if info}
			<a class="tl-textbtn lv" {href} aria-label="Dein Verlauf: {ex.name}" onclick={(e) => { if (onnav) { e.preventDefault(); onnav(href); } }}>Dein Verlauf<ChevronRight aria-hidden="true" /></a>
		{/if}
	</p>
{/if}

<style>
	.lastline { display: flex; align-items: center; flex-wrap: wrap; gap: 0 8px; margin: 0; font-size: var(--fs-md); color: var(--mute); }
	.lt { flex: 1 1 12em; min-width: 0; }
	.lv { flex: none; min-height: 44px; gap: 2px; }
	.lv :global(svg) { width: 16px; height: 16px; }
</style>
