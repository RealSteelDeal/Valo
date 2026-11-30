<script>
	import { page } from '$app/state';

	// Hauptnavigation unten wie in nativen Apps; in der laufenden Einheit und beim Bearbeiten ausgeblendet.
	const TABS = [
		{ href: '/', label: 'Start', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
		{ href: '/einheiten/', label: 'Einheiten', icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01' },
		{ href: '/auswertung', label: 'Auswertung', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
		{ href: '/einstellungen', label: 'Einstellungen', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z' }
	];
	const norm = (p) => p.replace(/\/$/, '') || '/';
	const active = (href) => (href === '/' ? norm(page.url.pathname) === '/' : norm(page.url.pathname).startsWith(norm(href)));
</script>

<nav class="tabbar" aria-label="Hauptnavigation">
	{#each TABS as t (t.href)}
		<a href={t.href} aria-current={active(t.href) ? 'page' : undefined}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
			<span>{t.label}</span>
		</a>
	{/each}
</nav>

<style>
	.tabbar {
		position: fixed; inset: auto 0 0 0; z-index: 8; display: grid; grid-template-columns: repeat(4, 1fr);
		padding: 6px max(8px, env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
		border-top: 1px solid var(--line);
	}
	a { display: grid; justify-items: center; gap: 2px; min-height: 52px; padding-top: 4px; color: var(--mute); text-decoration: none; font: 600 11px Inter, sans-serif; border-radius: 12px; }
	a[aria-current='page'] { color: var(--acc); }
	a:active { background: var(--soft); }
	svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
</style>
