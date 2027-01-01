<script>
	// Melden (Bug/Idee, entschieden 9. 12. 2026): ein Sheet für alle Seiten, im Layout eingehängt. Art, ein Textfeld,
	// optional ein Bild; darunter aufklappbar, was automatisch mitgeht (report.js: Technik, letzte Fehler ohne Inhalte,
	// Zustand der App ohne Gesundheits- und Körperdaten). Der Stand wird beim Öffnen einmal erfasst und so gesendet,
	// wie er angezeigt wird. Senden nur mit Netz; der Entwurf bleibt im Speicher stehen.
	import { onDestroy, untrack } from 'svelte';
	import { version } from '$app/env';
	import { page } from '$app/state';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import X from '@lucide/svelte/icons/x';
	import BottomSheet from './BottomSheet.svelte';
	import Segment from './Segment.svelte';
	import Disclosure from './Disclosure.svelte';
	import Message from './Message.svelte';
	import OkText from './OkText.svelte';
	import { reportUi } from './report.svelte.js';
	import { REPORT_KINDS, REPORT_TEXTS, REPORT_NOTE, REPORT_OFFLINE, REPORT_DONE, MAX_TEXT, MAX_IMAGE_BYTES, IMAGE_EDGE, buildContext, contextRows, recentErrors, checkReport, sendReport, reportErrorText } from './report.js';
	import { prepareImage, PhotoError } from './photos.js';
	import { appBuild } from './about.js';
	import { isNative } from './platform.js';
	import { themePref, resolvedMode, colorsPref } from './appearance.js';
	import { reducedMotion } from './motion.js';
	import { readOutbox } from './outbox.js';
	import { pendingActivities } from './activityOutbox.js';
	import { pendingPhotoCount } from './photoQueue.js';
	import { readConsent, consentStatus } from './consent.js';
	import { isLegacyAccount } from './legacy.js';
	import { live, elapsedSec } from './live.svelte.js';
	import { pb } from './pb.js';

	let { update = false } = $props();

	let context = $state(null);
	let image = $state(null); // { bytes: ArrayBuffer, url }
	let imageBusy = $state(false);
	let imageError = $state('');
	let error = $state('');
	let invalid = $state('');
	let sending = $state(false);
	let done = $state('');
	let online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
	let fileInput = $state();

	const texts = $derived(REPORT_TEXTS[reportUi.kind] || REPORT_TEXTS.bug);
	const length = $derived([...reportUi.text.trim()].length);
	const groups = $derived(context ? contextRows(context, { appText: appBuild, timeText: (v) => new Date(v).toLocaleString('de-AT') }) : []);

	async function snapshot() {
		const record = pb.authStore.record;
		const outbox = readOutbox();
		const failed = outbox.filter((x) => x.error);
		const s = live.s;
		let photos = 0;
		try { photos = await pendingPhotoCount(); } catch { /* kein IndexedDB */ }
		const standalone = matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
		return buildContext({
			tech: {
				app: version, at: new Date().toISOString(), path: page.url.pathname,
				platform: isNative() ? 'ios-app' : standalone ? 'pwa' : 'web',
				ua: navigator.userAgent, lang: navigator.language,
				screen: `${Math.round(innerWidth)}×${Math.round(innerHeight)}`, dpr: devicePixelRatio,
				theme: themePref(), mode: resolvedMode(), ownColors: Object.keys(colorsPref()).length > 0, reducedMotion: reducedMotion(),
				online: navigator.onLine, sw: !!navigator.serviceWorker?.controller,
				notify: typeof Notification === 'undefined' ? '' : Notification.permission
			},
			state: {
				updateReady: update,
				waitingSessions: outbox.length, failedSessions: failed.length, failedStatus: [...new Set(failed.map((x) => x.errorStatus || 0))],
				waitingActivities: pendingActivities(), waitingPhotos: photos,
				consent: consentStatus(readConsent()), legacy: isLegacyAccount(record), e2e: !!record?.e2e_on,
				live: s ? { kind: s.plan?.kind, minutes: elapsedSec(s.clock, Date.now()) / 60, paused: !s.clock?.since && !s.ended, ended: !!s.ended, resting: !!s.rest, blocks: s.plan?.blocks?.length, budget: !!s.plan?.budget } : null
			},
			errors: recentErrors()
		});
	}

	// Beim Öffnen: Stand der Seite einmal erfassen (so, wie er angezeigt und gesendet wird).
	$effect(() => {
		if (!reportUi.open) return;
		untrack(() => {
			done = '';
			error = '';
			invalid = '';
			online = navigator.onLine;
		});
		const net = () => (online = navigator.onLine);
		addEventListener('online', net);
		addEventListener('offline', net);
		return () => { removeEventListener('online', net); removeEventListener('offline', net); };
	});

	// Wechselt die Seite, während das Sheet offen ist (Tipp noch während eines Seitenwechsels), gilt die neue Seite.
	$effect(() => {
		if (!reportUi.open) return;
		const path = page.url.pathname;
		untrack(() => snapshot().then((c) => { if (reportUi.open && path === page.url.pathname) context = c; }));
	});

	onDestroy(() => { if (image?.url) URL.revokeObjectURL(image.url); });
	function dropImage() {
		if (image?.url) URL.revokeObjectURL(image.url);
		image = null;
		imageError = '';
	}

	async function pickImage(e) {
		const file = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (!file) return;
		imageBusy = true;
		imageError = '';
		try {
			const bytes = await prepareImage(file, IMAGE_EDGE, MAX_IMAGE_BYTES);
			dropImage();
			image = { bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) };
		} catch (err) {
			imageError = err instanceof PhotoError ? err.message : 'Bild ließ sich nicht lesen. Bitte ein anderes wählen.';
		} finally {
			imageBusy = false;
		}
	}

	async function submit(e) {
		e.preventDefault();
		if (sending) return;
		error = '';
		const bad = checkReport({ kind: reportUi.kind, text: reportUi.text });
		invalid = bad?.field === 'text' ? bad.text : '';
		if (bad) { if (bad.field !== 'text') error = bad.text; return; }
		sending = true;
		try {
			await sendReport({ kind: reportUi.kind, text: reportUi.text, context, image: image?.bytes || null });
			done = REPORT_DONE[reportUi.kind] || REPORT_DONE.bug;
			reportUi.text = '';
			dropImage();
		} catch (err) {
			error = reportErrorText(err);
		} finally {
			sending = false;
		}
	}

	function close() {
		if (sending) return;
		reportUi.open = false;
	}
</script>

<BottomSheet open={reportUi.open} onclose={close} title="Fehler oder Idee melden" busy={sending} class="report-sheet">
	{#if done}
		<p class="rp-done"><OkText ok text={done} saved /></p>
	{:else}
		<form class="rp" onsubmit={submit} novalidate>
			<Segment label="Art der Meldung" options={REPORT_KINDS.map((k) => ({ value: k.key, label: k.label }))} bind:value={reportUi.kind} />
			<label class="rp-field">
				<span class="rp-label">{texts.label}</span>
				<textarea rows="5" bind:value={reportUi.text} placeholder={texts.placeholder} aria-invalid={invalid ? 'true' : undefined} aria-describedby="rp-hint" oninput={() => (invalid = '')}></textarea>
			</label>
			{#if invalid}<Message kind="error" text={invalid} />{:else if length > MAX_TEXT - 200}<p class="rp-count" class:over={length > MAX_TEXT}>{length} von {MAX_TEXT} Zeichen</p>{/if}

			{#if image}
				<div class="rp-image">
					<img src={image.url} alt="Angehängtes Bild" />
					<span>Bild angehängt</span>
					<button type="button" class="tl-textbtn" onclick={dropImage}><X aria-hidden="true" />Entfernen</button>
				</div>
			{:else}
				<button type="button" class="secondary rp-pick" disabled={imageBusy} onclick={() => fileInput?.click()}><ImagePlus aria-hidden="true" />{imageBusy ? 'Bild wird verkleinert …' : 'Bild anhängen (optional)'}</button>
			{/if}
			<input bind:this={fileInput} class="sr-only" type="file" accept="image/*" tabindex="-1" aria-label="Bild auswählen" onchange={pickImage} />
			{#if imageError}<Message kind="error" text={imageError} />{/if}

			<p class="rp-note" id="rp-hint">{REPORT_NOTE}</p>
			<Disclosure variant="info" summary="Was automatisch mitgeht" class="rp-auto">
				<div class="rp-ctx" data-testid="report-context">
					{#each groups as g (g.title)}
						<p class="tl-group-label">{g.title}</p>
						{#if g.rows.length}
							<dl>
								{#each g.rows as r, i (i)}<div><dt>{r.label}</dt><dd>{r.value}</dd></div>{/each}
							</dl>
						{:else}
							<p class="rp-empty">{g.empty}</p>
						{/if}
					{/each}
					{#if image}<p class="rp-empty">Dazu dein Bild, verkleinert und ohne Standort- und Kameradaten.</p>{/if}
				</div>
			</Disclosure>

			{#if error}<Message kind="error" text={error} />{/if}
			{#if !online}<Message kind="info" text={REPORT_OFFLINE} />{/if}
			<button type="submit" class="primary" disabled={sending || !online}>{sending ? 'Wird gesendet …' : 'Senden'}</button>
		</form>
	{/if}
</BottomSheet>

<style>
	.rp { display: grid; gap: 12px; }
	.rp-field { display: grid; gap: 6px; }
	.rp-label { font: 600 var(--fs-md)/1.3 var(--font-sans); color: var(--foreground); }
	.rp textarea { min-height: 120px; resize: vertical; font-size: 16px; line-height: 1.4; }
	.rp-count { margin: -6px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); text-align: right; font-variant-numeric: tabular-nums; }
	.rp-count.over { color: var(--destructive-ink); font-weight: 600; }
	.rp-pick { justify-self: start; display: inline-flex; align-items: center; gap: 8px; }
	.rp-image { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; }
	.rp-image img { width: 56px; height: 56px; object-fit: cover; border-radius: var(--radius-control); border: 1px solid var(--control-border); }
	.rp-image span { font-size: var(--fs-md); }
	.rp-note { margin: 0; font-size: var(--fs-sm); line-height: 1.4; color: var(--muted-foreground); }
	.rp-ctx { display: grid; gap: 6px; padding-top: 4px; }
	.rp-ctx dl { display: grid; gap: 4px; margin: 0 0 8px; }
	.rp-ctx dl > div { display: grid; grid-template-columns: minmax(0, 11em) minmax(0, 1fr); gap: 8px; font-size: var(--fs-sm); line-height: 1.4; }
	.rp-ctx dt { color: var(--muted-foreground); }
	.rp-ctx dd { margin: 0; overflow-wrap: anywhere; }
	.rp-empty { margin: 0 0 8px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.rp-done { margin: 4px 0 8px; font-size: var(--fs-lg); }
</style>
