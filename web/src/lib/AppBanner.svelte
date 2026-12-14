<!--
	Hinweisleiste der App (Redesign R7, banner.js): unten über der Tab-Leiste auf allen Seiten mit Tab-Leiste (F6 c);
	Seiten ohne Tab-Leiste (Einheit, Bearbeiten, Formulare) nennen „Nur mit Netz“ direkt am gesperrten Knopf
	(Designkonzept Prinzip 2). Zustände: offline, wieder online (2 s), Upload fehlgeschlagen mit „Erneut versuchen“,
	neue Version mit „Neu laden“ (nie während einer laufenden Einheit, nie in der iPhone-App). Status, kein Bedienelement:
	Kante dekorativ (`--border`), Aktion als Textknopf mit 44-px-Ziel. Darunter hält ein Abstand den Inhalt frei, und
	`--banner-lift` hebt den Rückgängig-Hinweis über die Leiste.
-->
<script>
	import { onMount } from 'svelte';
	import { readOutbox, onOutbox, flush } from './outbox';
	import { live } from './live.svelte.js';
	import { isNative } from './platform';
	import { reloadBlocker } from './appUpdate';
	import { offlinePlacement } from './motion';
	import { bannerKind, bannerText, reloadWait, uploadErrorText, BACK_ONLINE_MS } from './banner';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import Wifi from '@lucide/svelte/icons/wifi';
	import CloudAlert from '@lucide/svelte/icons/cloud-exclamation-point';
	import Sparkles from '@lucide/svelte/icons/sparkles';

	/** update: neue Version erkannt (`updated.current`); blockState: () => Zustand für reloadBlocker (Layout) */
	/** quiet: Fehlerseite – sie nennt „ohne Netz“ selbst, die Leiste „Offline“ wäre eine Dublette (Korrektur B2, B46) */
	let { update = false, blockState = () => ({}), quiet = false } = $props();
	let online = $state(true);
	let back = $state(false);
	let items = $state(readOutbox());
	let retrying = $state(false);
	let note = $state('');
	let h = $state(0);
	let backTimer;
	let noteTimer;

	const failedItem = $derived(items.find((x) => x.error));
	const shown = $derived(bannerKind({ online, back, failed: !!failedItem, update, running: !!live.s, native: isNative() }));
	const kind = $derived(quiet && shown === 'offline' ? null : shown);
	const place = offlinePlacement({ tabs: true });
	const ICONS = { offline: WifiOff, online: Wifi, failed: CloudAlert, update: Sparkles };
	const Icon = $derived(kind ? ICONS[kind] : null);

	onMount(() => {
		online = navigator.onLine;
		const on = () => {
			online = true;
			back = true;
			clearTimeout(backTimer);
			backTimer = setTimeout(() => (back = false), BACK_ONLINE_MS);
		};
		const off = () => { online = false; back = false; clearTimeout(backTimer); };
		addEventListener('online', on);
		addEventListener('offline', off);
		const un = onOutbox((list) => (items = list));
		return () => { removeEventListener('online', on); removeEventListener('offline', off); un(); clearTimeout(backTimer); clearTimeout(noteTimer); };
	});

	// Rückgängig-Hinweis (UndoToast) über die Leiste heben, solange sie steht
	$effect(() => {
		const root = document.documentElement;
		if (kind && h) root.style.setProperty('--banner-lift', `${h + 8}px`);
		else root.style.removeProperty('--banner-lift');
		return () => root.style.removeProperty('--banner-lift');
	});

	async function retry() {
		if (retrying) return;
		retrying = true;
		try { await flush(); } finally { retrying = false; items = readOutbox(); }
	}

	function reload() {
		// ausdrücklich gewählt: offenes Sheet, Fokus und Rückgängig-Hinweis halten nicht auf, ungespeicherte Eingaben schon
		const wait = reloadWait(reloadBlocker({ ...blockState(), sheet: false, typing: false, toast: false }));
		if (!wait) { location.reload(); return; }
		note = wait;
		clearTimeout(noteTimer);
		noteTimer = setTimeout(() => (note = ''), 4000);
	}
</script>

{#if kind}
	<div class="tl-banner" data-place={place} data-kind={kind} role="status" data-testid={kind === 'offline' ? 'offline-bar' : `banner-${kind}`} bind:offsetHeight={h}>
		<Icon aria-hidden="true" />
		<span class="txt">
			<span>{#if kind === 'offline'}<b>Kein Netz</b>{#if !items.length}{' · '}Gespeichertes wird später hochgeladen{/if}{:else}<b>{bannerText(kind)}</b>{/if}</span>
			{#if kind === 'failed'}<small>{uploadErrorText(failedItem?.errorStatus)}</small>{/if}
			{#if kind === 'update' && note}<small>{note}</small>{/if}
		</span>
		{#if kind === 'failed'}
			<button class="tl-textbtn act" disabled={retrying} onclick={retry}>{retrying ? 'Versucht …' : 'Erneut versuchen'}</button>
		{:else if kind === 'update'}
			<button class="tl-textbtn act" onclick={reload}>Neu laden</button>
		{/if}
	</div>
	<div class="space" style:height="{h + 16}px" aria-hidden="true"></div>
{/if}

<style>
	.tl-banner {
		position: fixed; z-index: 7; left: calc(16px + var(--nav-w, 0px)); right: 16px; bottom: calc(var(--banner-bottom, 76px) + env(safe-area-inset-bottom));
		margin: 0 auto; max-width: 560px; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 4px 4px 12px; box-sizing: border-box;
		border-radius: var(--card-radius); background: var(--surface-raised); border: 1px solid var(--border); box-shadow: var(--card-shadow);
		font-size: var(--fs-md); line-height: 1.3; color: var(--foreground); animation: banner-in 200ms var(--ease-out) backwards;
	}
	.tl-banner :global(svg) { width: 18px; height: 18px; color: var(--icon); flex: none; }
	.tl-banner[data-kind='online'] :global(svg) { color: var(--success-ink); }
	.tl-banner[data-kind='failed'] :global(svg) { color: var(--destructive-ink); }
	.txt { flex: 1; min-width: 0; display: grid; padding: 6px 0; }
	.txt small { font-size: var(--fs-sm); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.act { flex: none; }
	.space { flex: none; }
	/* Desktop: keine Tab-Leiste unten, die Navigation steht links */
	@media (min-width: 1024px) { .tl-banner { --banner-bottom: 16px; } }
	@keyframes banner-in { from { opacity: 0; transform: translateY(8px); } }
	@media (prefers-reduced-motion: reduce) {
		.tl-banner { animation: none; }
	}
</style>
