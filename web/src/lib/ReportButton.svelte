<script>
	// Melden (Bug/Idee): Sprechblase rechts oben auf jeder Seite, öffnet das Sheet im Layout (ReportSheet). Nur
	// angemeldet; nicht auf den Bildschirmen vor der Einwilligung (dort speichert die App noch nichts am Server).
	// `float`: liegt rechts oben über dem Kopf (Eltern `position: relative`), sonst im Fluss der Kopfzeile.
	// `text`: Zeile mit Icon und Text (Einheit: im Sheet „Training“, Prüfung B6); `before` schließt dort erst das Sheet.
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { page } from '$app/state';
	import { reportUi, openReport } from './report.svelte.js';
	import { normPath } from './nav.js';

	let { float = false, text = false, before = null, class: cls = '' } = $props();
	const HIDDEN = ['/einwilligung', '/willkommen', '/registrieren'];
	const show = $derived(reportUi.authed && !HIDDEN.includes(normPath(page.url.pathname)));
</script>

{#if show}
	{#if text}
		<button type="button" class="tl-report-row {cls}" aria-haspopup="dialog" onclick={() => { before?.(); openReport(); }}><MessageCircle aria-hidden="true" />Fehler oder Idee melden</button>
	{:else}
		<button type="button" class="tl-report {cls}" class:tl-report--float={float} aria-label="Fehler oder Idee melden" aria-haspopup="dialog" onclick={openReport}><MessageCircle aria-hidden="true" /></button>
	{/if}
{/if}
