<!--
	Aufklapp-Bereich (details/summary). Chevron rechts wie in iOS-Listen: Er zeigt nach unten und dreht sich
	beim Öffnen, damit man sieht, dass sich die Zeile aufklappen lässt. Die ganze Zeile ist tippbar.
	summary: Text oder Snippet; trail: optionaler Zusatz vor dem Chevron (z. B. „Ändern“).
	variant: 'default' (fett, Textfarbe), 'info' (Erklärung, 14 px in --info-ink) oder 'teaser' (Akkordeon mit Stand,
	Verschlanken N8): title (bzw. summary) 16/600, darunter teaser (Text oder Snippet, Werte in <b>) in 13 px, höchstens
	2 Zeilen, keine Frage; optional icon (Lucide-Komponente) bzw. lead (Snippet, z. B. Piktogramm einer Cardio-Aktivität) links und flags = [{ text, tone: 'avoid' | 'ask' | 'info' | 'error' | 'changed' }] –
	„Nie verstecken“-Inhalte nur mit Markierung im Teaser (N9), die nie abgeschnitten wird; 'info' für Handlungsbedarf
	ohne Gesundheitsbezug („1 offener Puls-Import“, N14), 'error' für eine Eingabe, die nicht gespeichert ist, 'changed' für „geändert“ (N15). Mehrere dürfen offen sein.
	danger: Zeile einer endgültigen Aktion (Konto löschen): Icon und Titel in --destructive-ink.
	Ein Anker auf die id (#id beim Laden oder später) und ein Feldfehler (invalid) im Inhalt öffnen den Bereich.
	Nie darin: Hauptaktion, Fehler, Rückfragen, Upload-Status. L-Z11: Steht nach dem Öffnen von Hand zu wenig vom
	Inhalt im Blick, scrollt die Seite den Kopf nach oben. A3 b (Revision 28. 12. 2026): Beim Öffnen von Hand klappt der Inhalt
	auf (420 ms), die Höhe springt; Schließen sofort. Reduziert, beim Laden offen, per Anker und Feldfehler: sofort.
-->
<script>
	import { onMount } from 'svelte';
	import { EASE_OUT, play, reducedMotion } from './motion.js';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import Info from '@lucide/svelte/icons/info';
	import CircleAlert from '@lucide/svelte/icons/circle-exclamation-point';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Dots from './Dots.svelte';

	let {
		summary, title, teaser, icon: Icon, lead, flags = [], level, trail, children, open = $bindable(), variant = 'default',
		danger = false, class: cls = '', id, ...rest
	} = $props();

	const isTeaser = $derived(variant === 'teaser');
	const heading = $derived(title ?? summary);
	const TONES = { avoid: ShieldExclamationPoint, ask: ShieldQuestionMark, info: Info, error: CircleAlert, changed: PencilLine };
	const toneOf = (f) => (TONES[f.tone] ? f.tone : 'avoid');

	// b6 (28. 12. 2026): Der Inhalt klappt an der Oberkante auf wie eine Mappe. In einem Sheet ohne Überschwingen, bei hohem
	// Inhalt weniger davon, sonst schlüge die Unterkante sichtbar aus.
	const UNFOLD_MS = 420;
	function unfold(c) {
		const over = el.closest('[data-slot="sheet-content"]') ? 0 : Math.min(5, 1500 / Math.max(1, c.offsetHeight));
		const at = (deg, opacity, offset) => ({ opacity, transform: `perspective(700px) rotateX(${deg}deg)`, transformOrigin: '50% 0', offset });
		return [at(-62, 0, 0), at(over, 1, 0.7), at(0, 1, 1)];
	}

	let el = $state();
	let tapped = false; // nur ein Öffnen von Hand (Tipp, Enter/Leertaste, Feldfehler) blendet ein
	function toggled() {
		const run = tapped;
		tapped = false;
		if (!run || !el?.open) return;
		inView();
		if (reducedMotion()) return;
		for (const c of el.children) {
			if (c.tagName !== 'SUMMARY') play(c, unfold(c), { duration: UNFOLD_MS, easing: EASE_OUT });
		}
	}
	// L-Z11: Nach dem Öffnen von Hand soll der neue Inhalt im Blick stehen. Liegen weniger als SEEN_PX davon über der
	// Tab-Leiste, scrollt die Seite, bis der Kopf oben unter der Mini-Leiste steht (reduziert: sofort). (G)
	const SEEN_PX = 120;
	const TOP_PX = 64;
	function inView() {
		const sum = el.querySelector(':scope > summary');
		if (!sum) return;
		// nur die Leiste unten zählt; im breiten Fenster steht die Navigation links (Oberkante 0)
		const bar = document.querySelector('nav.tabbar')?.getBoundingClientRect().top ?? innerHeight;
		const bottom = bar > innerHeight / 2 ? Math.min(innerHeight, bar) : innerHeight;
		const contentTop = sum.getBoundingClientRect().bottom;
		const contentEnd = el.getBoundingClientRect().bottom;
		const seen = Math.min(bottom, contentEnd) - contentTop;
		if (seen >= SEEN_PX || seen >= contentEnd - contentTop) return;
		const by = sum.getBoundingClientRect().top - TOP_PX;
		if (by > 0) scrollBy({ top: by, behavior: reducedMotion() ? 'instant' : 'smooth' });
	}

	onMount(() => {
		if (!id) return;
		const check = () => { if (location.hash === `#${id}`) open = true; };
		check();
		addEventListener('hashchange', check);
		return () => removeEventListener('hashchange', check);
	});
</script>

{#snippet text(value)}{#if typeof value === 'function'}{@render value()}{:else}{value}{/if}{/snippet}

<details {...rest} {id} class={['disclosure', cls, danger && 'dc-danger']} data-variant={variant} bind:this={el} bind:open ontoggle={toggled} oninvalidcapture={() => (open = true)}>
	<summary onclick={() => (tapped = true)}>
		{#if isTeaser}
			{#if lead}<span class="dc-icon" aria-hidden="true">{@render lead()}</span>{:else if Icon}<span class="dc-icon" aria-hidden="true"><Icon /></span>{/if}
			<span class="dc-body">
				<span class="dc-title" role={level ? 'heading' : undefined} aria-level={level}>{@render text(heading)}</span>
				{#if teaser}{#if typeof teaser === 'string' && teaser.includes(' · ')}<span class="dc-teaser dc-dots"><Dots text={teaser} /></span>{:else}<span class="dc-teaser">{@render text(teaser)}</span>{/if}{/if}
				{#if flags.length}
					<span class="tl-flags">
						{#each flags as f, i (`${i}:${f.text}`)}
							{@const FlagIcon = TONES[toneOf(f)]}
							<span class="tl-flag tl-flag--{toneOf(f)}"><FlagIcon aria-hidden="true" />{f.text}</span>
						{/each}
					</span>
				{/if}
			</span>
		{:else}
			<span class="dc-label">{@render text(summary)}</span>
		{/if}
		{#if trail}{@render trail()}{/if}
		<ChevronDown class="dc-chev" aria-hidden="true" />
	</summary>
	{#if isTeaser}<div class="dc-content">{@render children?.()}</div>{:else}{@render children?.()}{/if}
</details>

<style>
	summary {
		list-style: none;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: var(--dc-min, 44px);
		font-weight: 600;
		font-size: var(--dc-size, inherit);
		color: var(--foreground);
		cursor: pointer;
		border-radius: var(--radius-control);
		-webkit-user-select: none;
		user-select: none;
	}
	summary::-webkit-details-marker { display: none; }
	summary::marker { content: ''; }
	summary:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
	[data-variant='info'] > summary { font-size: var(--dc-size, var(--fs-md)); color: var(--info-ink); }
	.dc-label { flex: 1; min-width: 0; }
	summary :global(.dc-chev) {
		flex: none;
		width: 20px;
		height: 20px;
		color: var(--info-ink);
		transition: transform 200ms var(--ease-out);
	}
	details[open] > summary :global(.dc-chev) { transform: rotate(180deg); }
	@media (hover: hover) and (pointer: fine) {
		summary:hover .dc-label, summary:hover .dc-title { text-decoration: underline; text-underline-offset: 3px; }
	}
	@media (prefers-reduced-motion: reduce) {
		summary :global(.dc-chev) { transition: none; }
	}

	/* Akkordeon mit Teaser (N8): Zeile ≥ --acc-row-min als eigene Fläche; in .tl-acc ohne Rand, mit Trennlinie (unten) */
	[data-variant='teaser'] {
		background: var(--card);
		border: var(--card-border-width) solid var(--border);
		border-radius: var(--card-radius);
		box-shadow: var(--card-shadow);
	}
	/* In der Gruppe .tl-acc (N8/N14) ohne eigenen Kasten, nur Trennlinie: hier statt in app.css, weil diese
	   ungeschichtete Regel sonst die Aufhebung in @layer components überstimmt (Review E2) */
	:global(.tl-acc) > [data-variant='teaser'] { border: 0; border-radius: 0; box-shadow: none; background: transparent; }
	:global(.tl-acc > :is(.tl-acc-link, .disclosure)) + [data-variant='teaser'] { border-top: 1px solid var(--border); }
	[data-variant='teaser'] > summary {
		min-height: var(--acc-row-min);
		gap: 12px;
		padding: 10px 14px;
		font-weight: 400;
		border-radius: var(--card-radius);
	}
	.dc-icon { flex: none; display: grid; place-items: center; width: 32px; color: var(--icon); }
	.dc-icon :global(svg) { width: var(--acc-icon); height: var(--acc-icon); }
	.dc-body { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.dc-title { margin: 0; font: var(--acc-title-font); color: var(--foreground); text-transform: none; letter-spacing: normal; font-stretch: normal; }
	.dc-danger .dc-icon, .dc-danger .dc-title { color: var(--destructive-ink); }
	.dc-teaser {
		font-size: var(--acc-teaser-size);
		line-height: 1.35;
		color: var(--muted-foreground);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	/* Punktkette: Glieder bleiben zusammen (Dots); zwei Zeilen über die Höhe statt line-clamp, das mit Blöcken nicht kürzt */
	.dc-teaser.dc-dots { display: block; max-height: 2.7em; }
	.dc-teaser :global(b) { font-weight: 700; color: var(--foreground); }
	.dc-content { padding: 0 14px 14px; }
</style>
