<!--
	Sheet „Teilen“ für Wochenplan und Routine (L-S22, Paket C3): Segment „Als Bild | Als Text“, Bild zuerst (wie beim
	Teilen einer Einheit, gleiche Karte über drawCard). Text zum Einfügen in Nachrichten mit „Teilen“ (System-Teilen) bzw.
	„Kopieren“. Inhalt nur aus planShare.js (Whitelist, nie Gesundheitsangaben). Kann das Gerät keine Bilder weitergeben
	(iPhone-App ohne Teilen-Blatt für Dateien, fileOutMode null), gibt es nur den Text.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import Segment from './Segment.svelte';
	import Message from './Message.svelte';
	import { holder } from './gesture.js';
	import { drawCard, CARD_W, CARD_H } from './shareCard.js';
	import { planLayout, shareText, shareAlt, planFileName } from './planShare.js';
	import { fileOutMode, giveFile } from './fileOut.js';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Download from '@lucide/svelte/icons/download';
	import Copy from '@lucide/svelte/icons/copy';

	/** content: weekShare(...) bzw. routineShare(...) oder null (geschlossen) */
	let { open = false, content = null, onclose } = $props();
	const keep = holder();
	const c = $derived(keep(open && content ? content : null));

	let as = $state('bild');
	let file = $state(null);
	let url = $state('');
	let mode = $state(undefined);
	let busy = $state(false);
	let fail = $state('');
	let done = $state('');
	const text = $derived(c ? shareText(c) : '');
	const canShareText = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
	const imageOk = $derived(mode !== null);
	const shown = $derived(imageOk ? as : 'text');

	$effect(() => {
		if (!open) { as = 'bild'; fail = ''; done = ''; }
	});

	async function colors() {
		const { parseOklch, toHex } = await import('./color.js');
		const cs = getComputedStyle(document.documentElement);
		const get = (v) => { const raw = cs.getPropertyValue(v).trim(); const p = parseOklch(raw); return p ? toHex(p) : raw; };
		return { bg: get('--background'), card: get('--card'), fg: get('--foreground'), muted: get('--muted-foreground'), primary: get('--primary'), record: get('--record-ink'), line: get('--border') };
	}
	const fontOf = (v, fallback) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fallback;

	async function render(x) {
		const heading = fontOf('--font-heading', 'sans-serif');
		const sans = fontOf('--font-sans', 'sans-serif');
		await Promise.all([document.fonts?.load?.(`700 76px ${heading}`), document.fonts?.load?.(`700 44px ${sans}`)].map((p) => Promise.resolve(p).catch(() => {})));
		const canvas = document.createElement('canvas');
		canvas.width = CARD_W;
		canvas.height = CARD_H;
		const ctx = canvas.getContext('2d');
		const measure = (t, f) => { ctx.font = f; return ctx.measureText(t).width; };
		drawCard(ctx, planLayout(x, measure, { heading, sans }), await colors());
		const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
		return blob ? new File([blob], planFileName(x), { type: 'image/png' }) : null;
	}

	let seq = 0;
	$effect(() => {
		const x = c;
		if (!x) return;
		const n = ++seq;
		// Bis das neue Bild steht, gibt es keins zum Teilen: sonst ginge kurz das alte hinaus (BAUST-04)
		file = null;
		render($state.snapshot(x)).then((f) => {
			if (n !== seq || !f) return;
			const old = url;
			file = f;
			url = URL.createObjectURL(f);
			mode = fileOutMode(f);
			if (old) URL.revokeObjectURL(old);
		}).catch(() => {});
	});
	$effect(() => () => { if (url) URL.revokeObjectURL(url); });

	function giveImage() {
		if (!file || !mode || busy) return;
		fail = '';
		busy = true;
		// ohne await davor: die Nutzeraktivierung bleibt erhalten
		giveFile(file, mode).catch(() => { fail = 'Teilen ging nicht. Mit „Als Text“ kopierst du den Plan stattdessen.'; }).finally(() => { busy = false; });
	}
	function giveText() {
		fail = '';
		navigator.share({ text }).catch((e) => { if (e?.name !== 'AbortError') fail = 'Teilen ging nicht. Mit „Kopieren“ geht es auch.'; });
	}
	async function copy() {
		fail = '';
		done = '';
		try {
			await navigator.clipboard.writeText(text);
			done = 'Kopiert';
		} catch {
			fail = 'Kopieren ging nicht. Markiere den Text und kopiere ihn.';
		}
	}
</script>

<BottomSheet {open} {onclose} title="Teilen" class="sharesheet">
	{#if c}
		<div class="ps" data-plan-share>
			{#if imageOk}
				<Segment label="Teilen als" options={[{ value: 'bild', label: 'Als Bild' }, { value: 'text', label: 'Als Text' }]} bind:value={as} />
			{/if}
			{#if shown === 'bild'}
				<div class="pv">
					{#if url}<img src={url} alt={shareAlt(c)} data-plan-preview />{:else}<div class="ph" role="img" aria-label={shareAlt(c)}></div>{/if}
				</div>
			{:else}
				<pre class="txt" data-plan-text>{text}</pre>
			{/if}
			<p class="mute note">Ohne Einschränkungen, Trainingsprofil und Körperdaten.</p>
			{#if fail}<Message kind="error" text={fail} />{/if}
			{#if done}<p class="mute note" role="status">{done}</p>{/if}
			<div class="shbar">
				{#if shown === 'bild'}
					<button class="primary" disabled={!file || busy} aria-busy={busy} onclick={giveImage} data-plan-go>
						{#if mode === 'download'}<Download aria-hidden="true" />Bild sichern{:else}<Share2 aria-hidden="true" />Als Bild teilen{/if}
					</button>
				{:else if canShareText}
					<button class="primary" onclick={giveText}><Share2 aria-hidden="true" />Als Text teilen</button>
					<button class="secondary" onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
				{:else}
					<button class="primary" onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
				{/if}
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.ps { display: grid; gap: 12px; }
	.pv { display: grid; justify-items: center; }
	.pv img, .ph { width: min(100%, 36svh * 0.8); aspect-ratio: 4 / 5; border-radius: var(--card-radius); border: 1px solid var(--border); background: var(--muted); }
	.txt { margin: 0; max-height: 36svh; overflow: auto; padding: 12px; border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--muted); font: inherit; font-size: var(--fs-md); white-space: pre-wrap; overflow-wrap: anywhere; }
	.note { margin: 0; font-size: var(--fs-md); }
	.shbar {
		position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); z-index: 1; display: grid; gap: 8px;
		margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
		background: var(--card); border-top: 1px solid var(--border);
	}
	.shbar button { width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
	.shbar :global(svg) { width: 20px; height: 20px; }
</style>
