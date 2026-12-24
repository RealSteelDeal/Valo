<script>
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ReportButton from './ReportButton.svelte';
	import Dots from './Dots.svelte';
	import { APP_NAME } from './brand.js';

	// Seitenkopf (Konzept 7, Ebene 1): genau ein h1 je Seite. Unterseite mit Zurück-Knopf (`back` = Link oder Funktion)
	// und Unterzeile, optional mit Aktion rechts (Unterseite seit 18. 12. 2026, Übungen „Neu“), Startseite mit Überzeile (`eyebrow`).
	// Rechts oben die Sprechblase „Melden“ (ReportButton, nur angemeldet): mit Aktion im Fluss der Zeile hinter der
	// Aktion, sonst über der Ecke des Kopfs; Titel und Überzeile halten dafür rechts Platz frei (`--report`).
	// `bar`: Text der Titelleiste beim Scrollen (Vorgabe der Titel; Start nennt „Start“ statt des Grußes), false = keine.
	// `docTitle`: Titel des Browser-Tabs, Vorgabe „<Titel> · Valo“ (K39); false = die Seite setzt ihn selbst bzw. Start bleibt „Valo“.
	// `backText` (L-V03): Ziel als sichtbarer Text neben dem Pfeil („‹ Start“); der Name beginnt dann mit ihm.
	let { title, docTitle = undefined, sub = undefined, eyebrow = undefined, back = undefined, backLabel = 'Zurück', backText = '', long = false, action = undefined, extra = undefined, bar = undefined, class: cls = '' } = $props();
	const barText = $derived(bar === false ? '' : (bar ?? title));
	const doc = $derived(docTitle === false ? '' : (docTitle ?? `${title} · ${APP_NAME}`));

	// F2 b: Auf Tab-Seiten blendet oben eine schmale Leiste mit dem Titel ein, sobald der große Titel weggescrollt ist
	// (nur Deckkraft, 200 ms; reduziert sofort). Reine Orientierung: aria-hidden, das h1 bleibt die Überschrift.
	// Schon sobald das h1 oben anstößt (Anteil < 1), damit eine klebende Kopfzeile darunter nie ohne Leiste klebt.
	let heading = $state();
	let scrolled = $state(false);
	$effect(() => {
		if (back || !barText || !heading || typeof IntersectionObserver !== 'function') return;
		const io = new IntersectionObserver(([e]) => { scrolled = e.intersectionRatio < 1 && e.boundingClientRect.top < 0; }, { threshold: [0, 1] });
		io.observe(heading);
		return () => io.disconnect();
	});
</script>

<svelte:head>{#if doc}<title>{doc}</title>{/if}</svelte:head>

{#if !back && barText}<div class="tl-mini-bar" class:tl-mini-bar--show={scrolled} aria-hidden="true">{barText}</div>{/if}

<header class="tl-page-head {cls}" class:tl-page-head--sub={!!back} class:tl-page-head--action={!!action && !back} class:tl-page-head--subaction={!!action && !!back}>
	{#if back}
		{#if typeof back === 'string'}
			{#if backText}
				<a class="back back--text" href={back} aria-label="{backText}: {backLabel}"><ChevronLeft /><span>{backText}</span></a>
			{:else}
				<a class="back" href={back} aria-label={backLabel}><ChevronLeft /></a>
			{/if}
		{:else}
			<button type="button" class="back" aria-label={backLabel} onclick={back}><ChevronLeft /></button>
		{/if}
	{/if}
	{#if eyebrow}<p class="tl-eyebrow tl-page-eyebrow">{eyebrow}</p>{/if}
	<h1 bind:this={heading} class="tl-page-title" class:tl-page-title--long={long}>{title}</h1>
	{#if action}{@render action()}{/if}
	<ReportButton float={!action} />
	{#if sub}<p class="tl-page-sub sub">{#if String(sub).includes(' · ')}<Dots text={sub} />{:else}{sub}{/if}</p>{/if}
	{#if extra}<div class="tl-page-extra">{@render extra()}</div>{/if}
</header>

<style>
	/* Zurück mit Ziel als Text (L-V03): Pille statt Kreis, Mindesthöhe bleibt 44 px */
	.back--text { width: auto; display: inline-flex; gap: 2px; padding: 0 12px 0 6px; border-radius: 22px; font-size: var(--fs-md); font-weight: 600; }
	.back--text span { white-space: nowrap; }
</style>
