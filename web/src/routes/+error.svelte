<!--
	Fehlerseite (Redesign R7, errorPage.js): 404 → „Zur Startseite“; ohne Netz nicht geladene Seite → „Erneut versuchen“
	(lädt bei „online“ von selbst neu); unerwarteter Fehler → „Neu laden“ und „Zur Startseite“, technische Details
	zugeklappt mit „Kopieren“. Titel ist das `h1` und bekommt den Fokus; keine Tab-Leiste bei unbekannten Pfaden (nav.js).
-->
<script>
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import ReportButton from '$lib/ReportButton.svelte';
	import { APP_NAME } from '$lib/brand.js';
	import { version } from '$app/environment';
	import Disclosure from '$lib/Disclosure.svelte';
	import { errorKind, ERROR_TEXTS, errorDetails } from '$lib/errorPage';
	import SearchX from '@lucide/svelte/icons/search-x';
	import TriangleAlert from '@lucide/svelte/icons/triangle-exclamation-point';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import House from '@lucide/svelte/icons/house';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import Copy from '@lucide/svelte/icons/copy';

	let online = $state(true);
	let copied = $state(false);
	let copyFail = $state(false);
	let h1 = $state(null);
	const kind = $derived(errorKind({ status: page.status, message: page.error?.message, online }));
	const t = $derived(ERROR_TEXTS[kind]);
	const details = $derived(errorDetails({ status: page.status, message: page.error?.message, path: page.url.pathname, version }));
	const ICONS = { missing: SearchX, offline: WifiOff, error: TriangleAlert };
	const Icon = $derived(ICONS[kind]);

	onMount(() => {
		online = navigator.onLine;
		const on = () => { online = true; if (kind === 'offline') location.reload(); };
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		return () => { removeEventListener('online', on); removeEventListener('offline', off); };
	});

	// Titel bekommt den Fokus, nachdem SvelteKit ihn nach der Navigation zurückgesetzt hat
	afterNavigate(() => requestAnimationFrame(() => h1?.focus({ preventScroll: true })));

	async function copy() {
		copyFail = false;
		try { await navigator.clipboard.writeText(details); copied = true; } catch { copied = false; copyFail = true; }
	}
</script>

<svelte:head><title>{t.title} · {APP_NAME}</title></svelte:head>

<main class="errpage" data-error={kind}>
	<ReportButton float class="errreport" />
	<div class="head">
		<span class="ic ic--{kind}" aria-hidden="true"><Icon /></span>
		{#if kind === 'missing'}<p class="code">404</p>{/if}
		<h1 class="tl-page-title" tabindex="-1" bind:this={h1}>{t.title}</h1>
		<p class="txt">{t.text}</p>
	</div>
	<div class="acts">
		{#if kind === 'missing'}
			<a class="btn primary wide" href="/"><House aria-hidden="true" />{t.action}</a>
		{:else}
			<button class="primary wide" onclick={() => location.reload()}><RotateCw aria-hidden="true" />{t.action}</button>
			<a class="btn secondary wide" href="/"><House aria-hidden="true" />Zur Startseite</a>
		{/if}
		{#if kind === 'error'}
			<Disclosure summary="Technische Details" class="det">
				<pre>{details}</pre>
				<button class="secondary" onclick={copy}><Copy aria-hidden="true" />{copied ? 'Kopiert' : 'Kopieren'}</button>
				{#if copyFail}<p class="mute" role="status">Kopieren ging nicht. Markiere die Details und kopiere sie.</p>{/if}
			</Disclosure>
		{/if}
	</div>
</main>

<style>
	.errpage :global(.errreport) { top: calc(env(safe-area-inset-top) + 4px); right: 8px; }
	.errpage { position: relative; max-width: var(--page-max); padding: calc(env(safe-area-inset-top) + 56px) 16px calc(env(safe-area-inset-bottom) + 24px); display: grid; grid-template-columns: minmax(0, 528px); justify-content: center; gap: 24px; box-sizing: border-box; }
	.head { display: grid; justify-items: center; gap: 10px; text-align: center; }
	.ic { display: grid; place-items: center; width: 88px; height: 88px; border-radius: 50%; background: var(--muted); color: var(--icon); }
	.ic :global(svg) { width: 40px; height: 40px; }
	.ic--error { background: var(--destructive-soft); color: var(--destructive-ink); }
	.ic--offline { background: var(--info-soft); color: var(--info-ink); }
	.code { margin: 6px 0 0; font-size: var(--fs-base); font-weight: 700; letter-spacing: 0.12em; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	h1 { margin: 0; outline: none; }
	.txt { margin: 0; max-width: 34ch; font-size: var(--fs-lg); line-height: 1.5; color: var(--muted-foreground); }
	.acts { display: grid; gap: 8px; }
	.acts :global(svg) { width: 20px; height: 20px; flex: none; }
	.acts .btn, .acts button { gap: 8px; }
	pre { margin: 0 0 8px; padding: 12px; border-radius: var(--radius-control); background: var(--muted); font: 500 var(--fs-sm)/1.5 ui-monospace, Menlo, monospace; white-space: pre-wrap; overflow-wrap: anywhere; text-align: left; }
</style>
