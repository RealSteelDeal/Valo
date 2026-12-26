<script>
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { activeTab, sideTab, normPath } from '$lib/nav';
	import { reducedMotion, glowOnce } from '$lib/motion';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import House from '@lucide/svelte/icons/house';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import PersonStanding from '@lucide/svelte/icons/person-arms-spread';
	import Settings from '@lucide/svelte/icons/settings';
	import Wordmark from '$lib/Wordmark.svelte';

	// Hauptnavigation unten wie in nativen Apps; in der laufenden Einheit, beim Bearbeiten und im Routineneditor ausgeblendet.
	// Verschlanken V20 b (N24): Plan bekommt einen Tab, „Verlauf“ vereint Auswertung und Einheiten-Liste.
	const TABS = [
		{ href: '/', label: 'Start', icon: House },
		{ href: '/plan', label: 'Plan', icon: CalendarDays },
		{ href: '/verlauf', label: 'Verlauf', icon: ChartColumn },
		{ href: '/koerper', label: 'Körper', icon: PersonStanding },
		{ href: '/einstellungen', label: 'Einstellungen', icon: Settings }
	];
	const path = $derived(normPath(page.url.pathname));
	const current = $derived(activeTab(path) ?? sideTab(path));
	// Auf einer Unterseite ist der Tab nur hervorgehoben, nicht „die aktuelle Seite“.
	const aria = (href) => (normPath(href) !== current ? undefined : current === path ? 'page' : 'true');

	// E8 c: Zahl der wartenden Einheiten am Tab „Verlauf“ (vorher „Einheiten“) (Upload-Status, nie versteckt); leuchtet 750 ms, wenn sie
	// sich ändert, nicht beim Tab-Wechsel und nicht beim ersten Stand.
	let waiting = $state(readOutbox().length);
	let countEl = $state();
	let lastCount = waiting;
	$effect(() => onOutbox((items) => (waiting = items.length)));
	$effect(() => {
		const n = waiting;
		untrack(() => {
			if (n !== lastCount && n > 0 && countEl) glowOnce(countEl, { tone: 'primary', ms: 750 });
			lastCount = n;
		});
	});
	const waitText = (n) => `${n} ${n === 1 ? 'wartende Einheit' : 'wartende Einheiten'}`;

	// D7 b: Ein Anzeiger (Balken oben und Icon-Fläche) gleitet zum gewählten Tab (280 ms, nur transform); der Inhalt
	// wechselt sofort. Bis zur ersten Messung zeigt der Tab selbst Balken und Fläche (ohne JS bzw. erster Frame);
	// die erste Lage und jede Größenänderung springen, reduziert springt er immer.
	let nav = $state();
	let ind = $state(null); // { x, w }
	let glide = $state(false);
	function measure(animate) {
		const a = nav?.querySelector('a[aria-current]');
		// Desktop: Leiste links, kein gleitender Anzeiger (Lage über translateX passt nur waagrecht)
		if (!a || matchMedia('(min-width: 1024px)').matches) { ind = null; return; }
		glide = animate && !!ind && !reducedMotion();
		ind = { x: a.offsetLeft, w: a.offsetWidth };
	}
	$effect(() => {
		current; // neu messen, wenn der Tab wechselt (nach dem DOM-Update)
		untrack(() => measure(true));
	});
	$effect(() => {
		if (!nav || typeof ResizeObserver !== 'function') return;
		// Auch die Tabs selbst: Ihre Spalten ändern sich ohne Größenänderung der Leiste, z. B. wenn Inter die
		// Ersatzschrift ablöst (minmax(max-content, 1fr)); dazu einmal nach dem Laden der Schriften.
		const ro = new ResizeObserver(() => measure(false));
		ro.observe(nav);
		for (const a of nav.querySelectorAll('a')) ro.observe(a);
		let live = true;
		document.fonts?.ready?.then(() => { if (live) measure(false); });
		return () => { live = false; ro.disconnect(); };
	});
</script>

<nav class="tabbar" id="hauptnavigation" tabindex="-1" class:measured={!!ind} aria-label="Hauptnavigation" bind:this={nav}>
	<span class="brand" aria-hidden="true"><Wordmark mark /></span>
	{#if ind}<span class="ind" class:glide aria-hidden="true" style:width="{ind.w}px" style:transform="translateX({ind.x}px)"><span class="ind-pill"></span></span>{/if}
	{#each TABS as t (t.href)}
		{@const n = t.href === '/verlauf' ? waiting : 0}
		<a href={t.href} aria-current={aria(t.href)}>
			<span class="pill"><t.icon aria-hidden="true" />{#if n}<span class="count" bind:this={countEl} aria-hidden="true" data-testid="tab-waiting">{n > 99 ? '99+' : n}</span>{/if}</span>
			<span>{t.label}</span>{#if n}<span class="sr-only">{`, ${waitText(n)}`}</span>{/if}
		</a>
	{/each}
</nav>

<style>
	/* Studio-Form über Tokens (R2): Balken über dem aktiven Tab statt Pille; Beschriftung wächst mit der Leiste
	   (cqi = Leiste ohne Seitenabstand: 11 px ab etwa 386 px Breite, darunter nie unter 10,3 px, Konzept 7).
	   Spalten minmax(max-content, 1fr) statt minmax(0, 1fr): gleich breit, solange alles passt; ist eine Beschriftung
	   breiter (Ersatzschrift, auf ganze Pixel gerundete Glyphenbreiten), bekommt ihr Tab den Platz, statt in den Nachbarn
	   zu ragen. max-content, weil `* { min-width: 0 }` die min-content-Breite des Tabs auf die Pille drückt. */
	.tabbar {
		position: fixed; inset: auto 0 0 0; z-index: 8; display: grid; grid-template-columns: repeat(5, minmax(max-content, 1fr));
		container-type: inline-size;
		padding: 0 max(4px, env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));
		background: var(--tabbar-bg); -webkit-backdrop-filter: blur(var(--tabbar-blur)) saturate(1.6); backdrop-filter: blur(var(--tabbar-blur)) saturate(1.6);
		border-top: var(--tabbar-border);
	}
	a {
		position: relative; display: grid; justify-items: center; align-content: start; gap: 2px; min-height: 56px; padding-top: 10px;
		color: var(--tab-fg); text-decoration: none; font: var(--tab-label-font); font-size: clamp(10.3px, 2.92cqi, 11px);
		letter-spacing: var(--tab-label-tracking); white-space: nowrap; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none;
	}
	a { z-index: 1; }
	/* Rückfall bis zur ersten Messung: Balken und Fläche am Tab selbst (sofort, ohne Bewegung) */
	a::before { content: ''; position: absolute; inset: 0 12% auto; height: var(--tab-bar-h); background: var(--primary); opacity: 0; }
	.tabbar:not(.measured) a[aria-current]::before { opacity: 1; }
	a[aria-current] { color: var(--tab-active-fg); }
	.pill { display: grid; place-items: center; width: 52px; height: 28px; border-radius: var(--tab-pill-radius); transition: transform var(--dur-press) var(--ease-out); }
	.tabbar:not(.measured) a[aria-current] .pill { background: var(--tab-pill-bg); box-shadow: var(--tab-pill-ring); }
	a[aria-current] .pill { color: var(--tab-active-icon); }
	/* Gleitet der Anzeiger, wechselt die Icon-Farbe erst, wenn er ankommt (Puls: helles Icon auf der Akzent-Pille wäre
	   auf der Leiste kaum zu sehen) */
	a:active .pill { transform: scale(0.94); transition-duration: 60ms; }
	/* Gleitender Anzeiger: Breite des Tabs, Lage über translateX; Balken (12 % Einzug) und Icon-Fläche wie am Tab */
	.ind { position: absolute; top: 0; left: 0; height: 38px; z-index: 0; pointer-events: none; }
	.ind.glide { transition: transform var(--dur-tab) var(--ease-in-out); }
	.ind::before { content: ''; position: absolute; inset: 0 12% auto; height: var(--tab-bar-h); background: var(--primary); }
	.ind-pill { position: absolute; top: 10px; left: 50%; width: 52px; height: 28px; margin-left: -26px; border-radius: var(--tab-pill-radius); background: var(--tab-pill-bg); box-shadow: var(--tab-pill-ring); }
	/* Klar (R4): aktiver Tab zusätzlich mit Punkt unter der Beschriftung (--tab-dot, sonst 0) */
	.ind::after, .tabbar:not(.measured) a[aria-current]::after {
		content: ''; position: absolute; left: 50%; top: 54px; width: var(--tab-dot); height: var(--tab-dot); margin-left: calc(var(--tab-dot) / -2);
		border-radius: 50%; background: var(--tab-active-icon);
	}
	@media (prefers-reduced-motion: reduce) { a:active .pill { transform: none; } .ind.glide { transition: none; } }
	.pill :global(svg) { width: 22px; height: 22px; }
	.pill { position: relative; }
	/* Zähler wartender Einheiten: Hinweis-Rolle (wie „wartet“ sonst in --info-ink), keine Aktionsfläche */
	.count {
		position: absolute; top: -6px; left: calc(50% + 6px); min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box;
		border-radius: 9px; display: grid; place-items: center; font: 700 11px/1 var(--font-sans); font-variant-numeric: tabular-nums;
		background: var(--info); color: var(--on-info); box-shadow: 0 0 0 2px var(--background); letter-spacing: 0;
	}
	@media (max-width: 389px) { .pill, .ind-pill { width: 48px; } .ind-pill { margin-left: -24px; } }
	/* „Einstellungen“ ist die längste Beschriftung und stieß bei 360 px fast an den Rand: der letzte Reiter bekommt etwas mehr Platz */
	@media (max-width: 389px) { .tabbar { grid-template-columns: repeat(4, minmax(max-content, 1fr)) minmax(max-content, 1.15fr); } }
	.brand { display: none; }
	/* Desktop (ab 1024 px, Mockups Desk*): Navigation links, 220 px, Zeilen 44 px mit Icon und Text; der aktive Tab
	   getönt mit Kante links (wie Gewählt, N7), kein gleitender Anzeiger */
	@media (min-width: 1024px) {
		.tabbar {
			inset: 0 auto 0 0; width: var(--nav-w, 220px); display: flex; flex-direction: column; gap: 2px;
			padding: calc(28px + env(safe-area-inset-top)) 16px 16px; border-top: 0; border-right: 1px solid var(--border);
			background: var(--background); -webkit-backdrop-filter: none; backdrop-filter: none;
		}
		.brand { display: block; font-size: 24px; padding: 0 10px 12px; }
		/* Lockup mit Bildmarke (18. 12. 2026): 40 px hoch, damit die Schrift wie vorher 24 px bleibt (96 von 160 Einheiten) */
		.brand :global(.lockup) { height: 40px; }
		a {
			display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 10px; border-left: 3px solid transparent;
			border-radius: var(--radius-control); font: 600 var(--fs-base)/1.2 var(--font-sans); letter-spacing: 0; color: var(--muted-foreground);
		}
		@media (hover: hover) and (pointer: fine) { a:hover { color: var(--foreground); } }
		a[aria-current] { color: var(--foreground); background: var(--primary-soft); border-left-color: var(--primary); }
		a::before, a::after, .tabbar:not(.measured) a[aria-current]::after { display: none; }
		.pill, .tabbar:not(.measured) a[aria-current] .pill { width: 22px; height: 22px; background: none; box-shadow: none; }
		a[aria-current] .pill { color: var(--primary-ink); }
		.count { top: -8px; left: 12px; }
	}
</style>
