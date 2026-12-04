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
	.tabbar {
		position: fixed; inset: auto 0 0 0; z-index: 8; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr));
		padding: 6px max(4px, env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
		border-top: 1px solid var(--line);
	}
	a { display: grid; justify-items: center; gap: 2px; min-height: 52px; padding-top: 4px; color: var(--mute); text-decoration: none; font: 600 11px var(--font-sans); letter-spacing: -0.01em; white-space: nowrap; border-radius: 12px; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
	a[aria-current] { color: var(--acc); }
	.pill { display: grid; place-items: center; width: 52px; height: 30px; border-radius: 999px; transition: background-color 150ms ease, transform 160ms var(--ease-out); }
	a[aria-current] .pill { background: color-mix(in oklch, var(--acc) 16%, transparent); }
	a:active .pill { transform: scale(0.94); background: color-mix(in oklch, var(--ink) 8%, transparent); transition-duration: 60ms; }
	a[aria-current]:active .pill { background: color-mix(in oklch, var(--acc) 24%, transparent); }
	@media (prefers-reduced-motion: reduce) { a:active .pill { transform: none; } }
	.pill :global(svg) { width: 22px; height: 22px; }
	/* fünf Beschriftungen nebeneinander: unter 390 px etwas kleiner, sonst berühren sich „Auswertung“ und „Einstellungen“ */
	@media (max-width: 389px) { a { font-size: 10px; } .pill { width: 48px; } }
</style>
