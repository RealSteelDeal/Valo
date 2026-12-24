<!--
	Sheet „Teilen“ (P56-2, Konzept extras-p56.md 3.4): Vorschau des fertigen Bilds (4 : 5), Segment „Einheit | Bestwert“
	(nur mit einem echten Bestwert), Chips je Bestwert, Schalter für Routinenname, Dauer und Sätze, Ausdauer und Bestwert;
	Hauptaktion „Als Bild teilen“ bzw. „Bild sichern“ fest unten. Das Bild entsteht auf dem Gerät (Canvas) und wird nach
	jeder Änderung neu gezeichnet (150 ms entprellt, G), damit das Teilen direkt im Tipp passiert. Inhalt nur über die
	Whitelist `shareContent`. data: { started, kind, name, duration_min, sets, zone2, records }.
-->
<script>
	import { radioGroup } from './radioGroup.js';
	import BottomSheet from './BottomSheet.svelte';
	import Segment from './Segment.svelte';
	import Chip from './Chip.svelte';
	import SettingRow from './SettingRow.svelte';
	import Message from './Message.svelte';
	import InfoButton from './InfoButton.svelte';
	import { holder } from './gesture.js';
	import { shareContent, shareableRecords, altText, fileName, layout, drawCard, CARD_W, CARD_H, SHARE_DEFAULTS } from './shareCard.js';
	import { fileOutMode, giveFile, SHARE_FAILED } from './fileOut.js';
	import { isNative } from './platform.js';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Download from '@lucide/svelte/icons/download';

	let { open = false, data = null, onclose } = $props();
	let whereOpen = $state(false);
	const keep = holder();
	const view = $derived(keep(open && data ? data : null));

	let kind = $state('einheit');
	let recIdx = $state(0);
	let opts = $state({ ...SHARE_DEFAULTS });
	let file = $state(null);
	let url = $state('');
	let mode = $state(null);
	let busy = $state(false);
	let fail = $state('');

	const recs = $derived(view ? shareableRecords(view.records) : []);
	const content = $derived(view ? shareContent(kind, view, { ...opts, recordIndex: recIdx }) : null);
	const alt = $derived(content ? altText(content) : '');

	$effect(() => {
		if (!open) { kind = 'einheit'; recIdx = 0; opts = { ...SHARE_DEFAULTS }; fail = ''; }
	});

	// Farben aus den Tokens des aktuellen Themes und Modus (inkl. eigener Farben) als sRGB für das Canvas
	async function colors() {
		const { parseOklch, toHex } = await import('./color.js');
		const cs = getComputedStyle(document.documentElement);
		const get = (v) => { const raw = cs.getPropertyValue(v).trim(); const c = parseOklch(raw); return c ? toHex(c) : raw; };
		return { bg: get('--background'), card: get('--card'), fg: get('--foreground'), muted: get('--muted-foreground'), primary: get('--primary'), record: get('--record-ink'), line: get('--border') };
	}
	const fontOf = (v, fallback) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fallback;

	async function render(c) {
		const heading = fontOf('--font-heading', 'sans-serif');
		const sans = fontOf('--font-sans', 'sans-serif');
		await Promise.all([document.fonts?.load?.(`800 88px ${heading}`), document.fonts?.load?.(`600 40px ${sans}`)].map((p) => Promise.resolve(p).catch(() => {})));
		const canvas = document.createElement('canvas');
		canvas.width = CARD_W;
		canvas.height = CARD_H;
		const ctx = canvas.getContext('2d');
		const measure = (t, f) => { ctx.font = f; return ctx.measureText(t).width; };
		drawCard(ctx, layout(c, measure, { heading, sans }), await colors());
		const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
		return blob ? new File([blob], fileName(c.kind, view.started), { type: 'image/png' }) : null;
	}

	let timer;
	let seq = 0;
	$effect(() => {
		const c = content;
		if (!c) return;
		const n = ++seq;
		// Bis das neue Bild steht, gibt es keins zum Teilen: sonst ginge kurz das alte hinaus (BAUST-04)
		file = null;
		clearTimeout(timer);
		timer = setTimeout(async () => {
			const f = await render($state.snapshot(c)).catch(() => null);
			if (n !== seq || !f) return;
			const next = URL.createObjectURL(f);
			const old = url;
			file = f;
			url = next;
			mode = fileOutMode(f);
			if (old) URL.revokeObjectURL(old);
		}, 150);
		return () => clearTimeout(timer);
	});
	$effect(() => () => { if (url) URL.revokeObjectURL(url); });

	// In der iPhone-App landet ein Download nirgends (SW-05): dort kein „Bild sichern“
	const canDownload = !isNative();
	function give() {
		if (!file || !mode || busy) return;
		fail = '';
		busy = true;
		// ohne await davor: die Nutzeraktivierung bleibt erhalten
		giveFile(file, mode).catch(() => { fail = canDownload ? 'Teilen ging nicht. Mit „Bild sichern“ lädst du das Bild stattdessen herunter.' : SHARE_FAILED; }).finally(() => { busy = false; });
	}
	function save() {
		if (!file) return;
		giveFile(file, 'download');
	}
</script>

<BottomSheet {open} {onclose} title="Teilen" class="sharesheet">
	{#if view && content}
		<div class="sh" data-share>
			<div class="pv">
				{#if url}<img src={url} alt={alt} data-share-preview />{:else}<div class="ph" role="img" aria-label={alt}></div>{/if}
			</div>
			{#if recs.length}
				<Segment label="Kartenart" options={[{ value: 'einheit', label: 'Einheit' }, { value: 'bestwert', label: 'Bestwert' }]} bind:value={kind} />
				{#if recs.length > 1 && (kind === 'bestwert' || opts.record)}
					<div class="chips" role="radiogroup" use:radioGroup aria-label="Bestwert">
						{#each recs as r, i (r.key)}<Chip checked={recIdx === i} glow={false} onclick={() => (recIdx = i)}>{r.name}</Chip>{/each}
					</div>
				{/if}
			{/if}
			{#if kind === 'einheit'}
				<div class="rows">
					<SettingRow title="Routinenname" bind:checked={opts.name} />
					<SettingRow title="Dauer und Sätze" bind:checked={opts.stats} />
					{#if Math.round(Number(view.zone2) || 0) > 0}<SettingRow title="Ausdauer" bind:checked={opts.ausdauer} />{/if}
					{#if recs.length}<SettingRow title="Bestwert" bind:checked={opts.record} />{/if}
				</div>
			{/if}
			<!-- L-T31: die Grenze bleibt sichtbar (Folge der Handlung), wo das Bild entsteht, hinter dem Info-Knopf (L-T00) -->
			<p class="mute note noteline">Ohne Puls, Körperdaten und Profil.<InfoButton small kind="info" title="Wo entsteht das Bild?" controls="share-where" bind:open={whereOpen} /></p>
			{#if whereOpen}<div class="tl-bubble" id="share-where"><b class="tl-bubble-title">Wo entsteht das Bild?</b>Das Bild entsteht auf diesem Gerät.</div>{/if}
			{#if fail}
				<Message kind="error" text={fail} />
				{#if canDownload}<button type="button" class="tl-textbtn" onclick={save}>Bild sichern</button>{/if}
			{/if}
			<div class="shbar">
				<button class="primary" disabled={!file || busy} aria-busy={busy} onclick={give} data-share-go>
					{#if mode === 'download'}<Download aria-hidden="true" />Bild sichern{:else}<Share2 aria-hidden="true" />Als Bild teilen{/if}
				</button>
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.sh { display: grid; gap: 12px; }
	.pv { display: grid; justify-items: center; }
	.pv img, .ph { width: min(100%, 36svh * 0.8); aspect-ratio: 4 / 5; border-radius: var(--card-radius); border: 1px solid var(--border); background: var(--muted); }
	.chips { display: flex; flex-wrap: wrap; gap: 8px; }
	.rows { display: grid; }
	.note { margin: 0; font-size: var(--fs-md); }
	.noteline { display: flex; align-items: center; gap: 2px; }
	.shbar {
		position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); z-index: 1;
		margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
		background: var(--card); border-top: 1px solid var(--border);
	}
	.shbar .primary { width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
	.shbar :global(svg) { width: 20px; height: 20px; }
</style>
