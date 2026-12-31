<!--
	Untere Leisten der App (Muster M-07, seit C1 16. 12. 2026, von oben nach unten): „Hochladen“ (L-S20, solange
	Einheiten warten), „Einheit läuft“ (L-S05, nicht auf Start) und die Hinweisleiste; höchstens zwei auf Start, drei
	sonst (`bottomBars`), der Rückgängig-Hinweis steht darüber (`--banner-lift`).
	Hinweisleiste der App (Redesign R7, banner.js): unten über der Tab-Leiste auf allen Seiten mit Tab-Leiste (F6 c);
	Seiten ohne Tab-Leiste (Einheit, Bearbeiten, Formulare) nennen „Nur mit Netz“ direkt am gesperrten Knopf
	(Designkonzept Prinzip 2). Zustände: offline, wieder online (2 s), Upload fehlgeschlagen mit „Erneut versuchen“,
	neue Version mit „Neu laden“ (nie während einer laufenden Einheit, nie in der iPhone-App). Status, kein Bedienelement:
	Kante dekorativ (`--border`), Aktion als Textknopf mit 44-px-Ziel. Darunter hält ein Abstand den Inhalt frei, und
	`--banner-lift` hebt den Rückgängig-Hinweis über die Leiste.
-->
<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { readOutbox, onOutbox, flush } from './outbox';
	import { live } from './live.svelte.js';
	import { pb } from './pb';
	import { bottomBars } from './priority.js';
	import { isNative } from './platform';
	import { reloadBlocker, swFresh } from './appUpdate';
	import { offlinePlacement } from './motion';
	import { bannerKind, bannerText, reloadWait, liveBar, uploadBar, BACK_ONLINE_MS } from './banner';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Timer from '@lucide/svelte/icons/timer';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import Wifi from '@lucide/svelte/icons/wifi';
	import CloudAlert from '@lucide/svelte/icons/cloud-exclamation-point';
	import Sparkles from '@lucide/svelte/icons/sparkles';

	/** update: neue Version erkannt (`updated.current`); blockState: () => Zustand für reloadBlocker (Layout) */
	/** quiet: Fehlerseite – sie nennt „ohne Netz“ selbst, die Leiste „Offline“ wäre eine Dublette (Korrektur B2, B46) */
	/** path: aktuelle Seite („Einheit läuft“ nicht auf Start, dort führt die Karte zurück) */
	let { update = false, blockState = () => ({}), quiet = false, path = '' } = $props();
	let online = $state(true);
	let back = $state(false);
	let items = $state(readOutbox());
	let retrying = $state(false);
	let note = $state('');
	let h = $state(0);
	let backTimer;
	let noteTimer;

	const failedItem = $derived(items.find((x) => x.error));
	// „Upload fehlgeschlagen“ trägt seit L-S20 die Leiste „Hochladen“ (eine Stelle für alles Wartende)
	const shown = $derived(bannerKind({ online, back, failed: false, update, running: !!live.s, native: isNative() }));
	const banner = $derived(quiet && shown === 'offline' ? null : shown);
	let now = $state(Date.now());
	let failedAt = $state(0);
	let uploadedNote = $state(false);
	const up = $derived(uploadBar({ count: items.length, online, status: failedItem?.errorStatus || 0, code: (!failedItem?.sessionId && failedItem?.errorCode) || '', failed: !!failedItem, trying: retrying, failedAt }));
	const lv = $derived(live.s ? liveBar(live.s, now) : null);
	const start = $derived(path === '/');
	// „Daten und Datenschutz“ zeigt alles Wartende selbst, samt „Jetzt hochladen“ (30. 12. 2026)
	const ownList = $derived(path.replace(/\/$/, '') === '/einstellungen/daten');
	const bars = $derived(bottomBars({ upload: !!up && !(ownList && up.action !== 'relogin'), live: !!lv, banner: !!banner }, { start }));
	const kind = $derived(bars.includes('banner') ? banner : null);
	const any = $derived(bars.length > 0 || uploadedNote);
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
		const un = onOutbox((list) => {
			// Alles hochgeladen, während die Leiste stand: kurz „Hochgeladen“ statt still zu verschwinden (L-S20)
			if (items.length && !list.length) { uploadedNote = true; clearTimeout(upTimer); upTimer = setTimeout(() => (uploadedNote = false), BACK_ONLINE_MS); }
			if (!list.length) failedAt = 0;
			items = list;
		});
		const tick = setInterval(() => { if (live.s) { now = Date.now(); ringRest(); } }, 1000);
		return () => { removeEventListener('online', on); removeEventListener('offline', off); un(); clearInterval(tick); clearTimeout(backTimer); clearTimeout(noteTimer); clearTimeout(upTimer); };
	});
	let upTimer;
	// Ton am Pausenende auch außerhalb der Einheit (L-S05): derselbe wie dort, einmal, nur im Vordergrund.
	// Gemerkt nur hier: In `live.s` geschrieben, überschriebe ein zuschauendes Gerät die laufende Pause des anderen.
	let rungFor = 0;
	function ringRest() {
		const r = live.s?.rest;
		if (!r || live.s.ended || r.rang || rungFor === r.until || now < r.until || document.visibilityState !== 'visible') return;
		rungFor = r.until;
		if (now - r.until < 2000) import('./sound.js').then(({ beep }) => beep('end')).catch(() => {});
	}
	// Beim Seitenwechsel neu lesen: ein anderer Tab oder eine ältere Seite kann die Outbox ohne Meldung geändert haben
	$effect(() => {
		if (path) items = readOutbox();
	});

	// Rückgängig-Hinweis (UndoToast) über die Leiste heben, solange sie steht
	$effect(() => {
		const root = document.documentElement;
		if (any && h) root.style.setProperty('--banner-lift', `${h + 8}px`);
		else root.style.removeProperty('--banner-lift');
		return () => root.style.removeProperty('--banner-lift');
	});

	async function retry() {
		if (retrying) return;
		retrying = true;
		try { await flush({ fresh: true }); } finally {
			retrying = false;
			items = readOutbox();
			failedAt = items.length ? Date.now() : 0;
		}
	}
	// L-S20/L-G03: abgelaufene Anmeldung – abmelden ohne zu löschen; Start meldet neu an, die Outbox bleibt
	function relogin() {
		pb.authStore.clear();
		goto('/');
	}

	function reload() {
		// ausdrücklich gewählt: offenes Sheet, Fokus und Rückgängig-Hinweis halten nicht auf, ungespeicherte Eingaben schon
		const wait = reloadWait(reloadBlocker({ ...blockState(), sheet: false, typing: false, toast: false }));
		if (!wait) { swFresh({ wait: 3000 }).finally(() => location.reload()); return; }
		note = wait;
		clearTimeout(noteTimer);
		noteTimer = setTimeout(() => (note = ''), 4000);
	}
</script>

{#if any}
	<div class="tl-bars" data-place={place} bind:offsetHeight={h}>
		{#if bars.includes('upload') && up}
			<div class="tl-banner" data-kind="upload" data-state={up.action === 'relogin' ? 'auth' : failedAt || failedItem ? 'failed' : 'wait'} role="status" data-testid="upload-bar">
				{#if failedAt || failedItem || up.action === 'relogin'}<CloudAlert aria-hidden="true" />{:else}<CloudUpload aria-hidden="true" />{/if}
				<span class="txt"><b>{up.text}</b></span>
				{#if up.action === 'relogin'}
					<button class="tl-textbtn act" onclick={relogin}>Neu anmelden</button>
				{:else if up.action === 'retry'}
					<button class="tl-textbtn act" disabled={up.busy} onclick={retry}>{up.busy ? 'Lädt hoch …' : failedAt || failedItem ? 'Erneut versuchen' : 'Jetzt hochladen'}</button>
				{/if}
				{#if up.sub}<small class="upsub">{up.sub}</small>{/if}
			</div>
		{:else if uploadedNote && !items.length}
			<div class="tl-banner" data-kind="online" role="status" data-testid="upload-done"><CloudUpload aria-hidden="true" /><span class="txt"><b>Hochgeladen</b></span></div>
		{/if}
		{#if bars.includes('live') && lv}
			<!-- L-S05: ganze Leiste (≥ 48 px) öffnet die Einheit; Pause vorbei im Zustand von M-02 -->
			<a class="tl-banner livebar" href="/einheit" data-mode={lv.mode} data-testid="live-bar" aria-label="{lv.text}{lv.time ? `, ${lv.time}` : ''}: Einheit öffnen">
				{#if lv.mode === 'rest' || lv.mode === 'over'}<Timer aria-hidden="true" />{:else if lv.kind === 'ausdauer'}<HeartPulse aria-hidden="true" />{:else}<Dumbbell aria-hidden="true" />{/if}
				<span class="txt"><b>{lv.text}</b></span>
				{#if lv.time}<span class="ltime">{lv.time}</span>{/if}
				<ChevronRight aria-hidden="true" />
			</a>
		{/if}
		{#if kind}
			<div class="tl-banner" data-kind={kind} role="status" data-testid={kind === 'offline' ? 'offline-bar' : `banner-${kind}`}>
				<Icon aria-hidden="true" />
				<span class="txt">
					<span>{#if kind === 'offline'}<b>Kein Netz</b>{:else}<b>{bannerText(kind)}</b>{/if}</span>
					{#if kind === 'update' && note}<small>{note}</small>{/if}
				</span>
				{#if kind === 'update'}
					<button class="tl-textbtn act" onclick={reload}>Neu laden</button>
				{/if}
			</div>
		{/if}
	</div>
	<div class="space" style:height="{h + 16}px" aria-hidden="true"></div>
{/if}

<style>
	.tl-bars {
		position: fixed; z-index: 7; left: calc(16px + var(--nav-w, 0px)); right: 16px; bottom: calc(var(--banner-bottom, 76px) + env(safe-area-inset-bottom));
		margin: 0 auto; max-width: 560px; display: grid; gap: 8px;
	}
	.tl-banner {
		display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 4px 4px 12px; box-sizing: border-box;
		border-radius: var(--card-radius); background: var(--surface-raised); border: 1px solid var(--border); box-shadow: var(--card-shadow);
		font-size: var(--fs-md); line-height: 1.3; color: var(--foreground); transform-origin: 50% 100%; animation: banner-in 380ms var(--ease-out) backwards;
	}
	.tl-banner :global(svg) { width: 18px; height: 18px; color: var(--icon); flex: none; }
	.tl-banner[data-kind='online'] :global(svg) { color: var(--success-ink); }
	.tl-banner[data-kind='failed'] :global(svg) { color: var(--destructive-ink); }
	.txt { flex: 1; min-width: 0; display: grid; padding: 6px 0; }
	.txt small { font-size: var(--fs-sm); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.tl-banner[data-state='failed'] :global(svg:first-child), .tl-banner[data-state='auth'] :global(svg:first-child) { color: var(--destructive-ink); }
	.livebar { min-height: 48px; padding-right: 8px; text-decoration: none; color: var(--foreground); }
	.livebar .txt b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.ltime { flex: none; font-variant-numeric: tabular-nums; font-weight: 600; }
	.livebar[data-mode='rest'] { background: var(--rest-accent); border-color: var(--rest-accent); color: var(--on-rest-accent); }
	.livebar[data-mode='rest'] :global(svg) { color: currentColor; }
	/* Pause vorbei: Zustand wie die Einheit (M-02, main.signal) */
	.livebar[data-mode='over'] { background: var(--primary); border-color: var(--primary); color: var(--primary-foreground); }
	.livebar[data-mode='over'] :global(svg) { color: currentColor; }
	.act { flex: none; }
	/* Grund über die ganze Breite unter Titel und Knopf (K-032) */
	.tl-banner[data-kind='upload'] { flex-wrap: wrap; }
	.upsub { flex: 1 0 100%; margin-top: -8px; padding: 0 12px 8px 26px; box-sizing: border-box; font-size: var(--fs-sm); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.space { flex: none; }
	/* Desktop: keine Tab-Leiste unten, die Navigation steht links */
	@media (min-width: 1024px) { .tl-bars { --banner-bottom: 16px; left: var(--float-left, 16px); max-width: var(--float-w, 560px); margin: 0 auto 0 var(--float-margin, auto); } }
	@keyframes banner-in { from { opacity: 0; transform: perspective(600px) scale(.72) rotateX(-38deg); } 75% { opacity: 1; transform: perspective(600px) scale(1.02) rotateX(3deg); } }
	@media (prefers-reduced-motion: reduce) {
		.tl-banner { animation: none; }
	}
</style>
