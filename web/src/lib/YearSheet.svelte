<script>
	// Sheet „Dein Jahr“ (Erfolge EF-4, Konzept docs/konzepte/erfolge.md H2): in voller Höhe, je Kennzahl eine Karte zum
	// Durchtippen (Antippen weiter, auf der letzten schließen; nach unten ziehen schließt wie jedes Sheet), Striche oben
	// zeigen den Stand. Die Zahl wächst einmal 0,9 → 1 über den Moment `jahr` (motion.js, hinter „Erfolge zeigen“), nicht
	// bei `calm` (J3) und nicht bei reduzierter Bewegung. Nur Zahlen aus den Einheiten, kein Vergleich, kein Teilen.
	import { untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { moments, queuePop } from './motion.js';
	import { yearLine } from './momentLines.js';
	import { yearSpanText } from './yearReview.js';

	/** cards: aus `yearCards`; calm: Feier gedämpft (Prinzip 12). */
	let { open = false, year, cards = [], calm = false, onclose } = $props();
	let idx = $state(0);
	let numEl = $state(null);
	const n = $derived(cards.length);
	const card = $derived(cards[Math.min(idx, Math.max(0, n - 1))]);
	const last = $derived(idx >= n - 1);

	// jedes Öffnen beginnt bei der ersten Karte
	$effect(() => {
		if (open) untrack(() => (idx = 0));
	});
	// je gezeigter Karte einmal die Zahl (nach dem Rendern, damit das Element den neuen Wert trägt); wer weitertippt,
	// während sie noch wächst, beendet die Bewegung, und die neue Zahl steht ohne verspätetes Wachsen da (queuePop)
	$effect(() => {
		const i = idx;
		if (!open || !numEl || calm) return;
		untrack(() => queuePop(moments, numEl, { current: () => open && idx === i }));
	});

	function next() {
		if (last) onclose?.();
		else idx += 1;
	}
</script>

<BottomSheet {open} {onclose} title="Dein Jahr {year}" class="yearsheet">
	{#if card}
		<div class="story tl-hero" data-testid="year-story" data-key={card.key}>
			<span class="pr" aria-hidden="true">{#each cards as c, i (c.key)}<i class:on={i <= idx}></i>{/each}</span>
			<div class="body" aria-live="polite" aria-atomic="true">
				<p class="eyebrow"><Sparkles aria-hidden="true" />{idx + 1}&nbsp;von&nbsp;{n}</p>
				<b class="num" bind:this={numEl} data-testid="year-num">{card.num}</b>
				<span class="ttl">{card.title}</span>
				{#if card.sub}<span class="sub">{card.sub}</span>{/if}
				<!-- Trainersatz zu den Zahlen (wording.md, Dein Jahr): nur auf der letzten Karte, nicht gedämpft -->
				{#if last && !calm}<span class="line" data-testid="year-line">{yearLine(year)}</span>{/if}
			</div>
			<p class="hint" aria-hidden="true">{last ? 'Antippen oder nach unten ziehen:\u00a0schließen' : 'Antippen:\u00a0weiter · nach unten ziehen:\u00a0schließen'}</p>
			<button type="button" class="tap" onclick={next} aria-label={last ? 'Rückblick schließen' : `Weiter: ${idx + 2} von ${n}`}></button>
		</div>
	{/if}
	<p class="foot">Gezählt aus deinen gespeicherten Einheiten in den Kalenderwochen {year}, vom {yearSpanText(year)}.</p>
</BottomSheet>

<style>
	/* volle Höhe des Sheets (BottomSheet begrenzt auf 88dvh) */
	:global(.yearsheet[data-slot='sheet-content']) { height: 88dvh; }
	.story {
		position: relative; display: flex; flex-direction: column; gap: 10px;
		min-height: max(320px, calc(88dvh - 150px - env(safe-area-inset-bottom))); padding-left: 20px; padding-right: 20px; padding-bottom: 20px;
	}
	.pr { display: flex; gap: 4px; }
	.pr i { flex: 1; height: 4px; border-radius: 2px; background: var(--control-border); }
	.pr i.on { background: var(--foreground); }
	.body { display: grid; gap: 8px; align-content: start; margin-top: 8px; }
	.eyebrow { display: flex; align-items: center; gap: 6px; margin: 0; font: 700 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .04em; color: var(--record-ink); }
	.eyebrow :global(svg) { width: 18px; height: 18px; flex: none; }
	.num {
		display: inline-block; justify-self: start; transform-origin: left bottom; margin-top: 12px;
		font-family: var(--font-heading); font-weight: var(--heading-weight); font-size: 72px; line-height: 1; font-stretch: var(--title-stretch);
		color: var(--foreground); font-variant-numeric: tabular-nums;
	}
	.ttl { font: 700 22px/1.2 var(--font-sans); color: var(--foreground); }
	.sub { font-size: var(--fs-lg); line-height: 1.4; color: var(--muted-foreground); }
	.line { margin-top: 8px; font-size: var(--fs-lg); font-weight: 600; line-height: 1.4; }
	.hint { margin: auto 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	/* die ganze Karte ist der Knopf; der Inhalt liegt darunter und bleibt lesbar */
	.tap { position: absolute; inset: 0; width: 100%; height: auto; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: inherit; background: transparent; cursor: pointer; }
	.tap:focus-visible { outline: 3px solid var(--ring); outline-offset: -4px; }
	.foot { margin: 4px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted-foreground); }
</style>
