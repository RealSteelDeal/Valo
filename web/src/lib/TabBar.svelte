<script module>
	// Zuletzt besuchter Tab, damit /plan beim Tab bleibt, aus dem es geöffnet wurde (übersteht das Ausblenden der Leiste).
	let lastTab = null;
</script>

<script>
	import { page } from '$app/state';
	import { activeTab, normPath, TAB_PATHS } from '$lib/nav';
	import House from '@lucide/svelte/icons/house';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import PersonStanding from '@lucide/svelte/icons/person-standing';
	import Settings from '@lucide/svelte/icons/settings';

	// Hauptnavigation unten wie in nativen Apps; in der laufenden Einheit, beim Bearbeiten und im Routineneditor ausgeblendet.
	const TABS = [
		{ href: '/', label: 'Start', icon: House },
		{ href: '/einheiten/', label: 'Einheiten', icon: ListChecks },
		{ href: '/koerper', label: 'Körper', icon: PersonStanding },
		{ href: '/auswertung', label: 'Auswertung', icon: ChartColumn },
		{ href: '/einstellungen', label: 'Einstellungen', icon: Settings }
	];
	const path = $derived(normPath(page.url.pathname));
	const current = $derived(activeTab(path, lastTab));
	$effect(() => { if (TAB_PATHS.includes(path)) lastTab = path; });
	// Auf einer Unterseite ist der Tab nur hervorgehoben, nicht „die aktuelle Seite“.
	const aria = (href) => (normPath(href) !== current ? undefined : current === path ? 'page' : 'true');
</script>

<nav class="tabbar" aria-label="Hauptnavigation">
	{#each TABS as t (t.href)}
		<a href={t.href} aria-current={aria(t.href)}>
			<span class="pill"><t.icon aria-hidden="true" /></span>
			<span>{t.label}</span>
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
		position: fixed; inset: auto 0 0 0; z-index: 8; view-transition-name: tl-tabbar; /* steht beim Seitenwechsel still (A1) */ display: grid; grid-template-columns: repeat(5, minmax(max-content, 1fr));
		container-type: inline-size;
		padding: 0 max(4px, env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));
		background: var(--tabbar-bg); backdrop-filter: blur(var(--tabbar-blur)); -webkit-backdrop-filter: blur(var(--tabbar-blur));
		border-top: var(--tabbar-border);
	}
	a {
		position: relative; display: grid; justify-items: center; align-content: start; gap: 2px; min-height: 56px; padding-top: 10px;
		color: var(--tab-fg); text-decoration: none; font: var(--tab-label-font); font-size: clamp(10.3px, 2.92cqi, 11px);
		letter-spacing: var(--tab-label-tracking); white-space: nowrap; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none;
	}
	a::before { content: ''; position: absolute; inset: 0 12% auto; height: var(--tab-bar-h); background: var(--primary); transform: scaleX(0); transition: transform var(--dur-base) var(--ease-out); }
	a[aria-current] { color: var(--tab-active-fg); }
	a[aria-current]::before { transform: scaleX(1); }
	.pill { display: grid; place-items: center; width: 52px; height: 28px; border-radius: var(--tab-pill-radius); transition: background-color var(--dur-fast) ease, transform var(--dur-press) var(--ease-out); }
	a[aria-current] .pill { background: var(--tab-pill-bg); color: var(--tab-active-icon); }
	a:active .pill { transform: scale(0.94); transition-duration: 60ms; }
	@media (prefers-reduced-motion: reduce) { a:active .pill { transform: none; } a::before { transition: none; } }
	.pill :global(svg) { width: 22px; height: 22px; }
	@media (max-width: 389px) { .pill { width: 48px; } }
</style>
