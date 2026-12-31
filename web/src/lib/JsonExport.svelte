<!--
	Einstellungen → „Daten und Datenschutz“: alles vom Konto als JSON (Freunde-Paket F4, Konzept freunde.md 3.8). Nur mit Netz.
	Zustände wie im Musterbuch: bereit, läuft („Einheiten x von y“, Abbrechen), fertig (Dateiname, Größe, Herunterladen,
	Teilen, „Neu exportieren“), Fehler mit „Erneut versuchen“. Die Datei bleibt nur im Speicher der Seite. Ohne Netz ist
	der Knopf gesperrt, der Grund steht darüber (NetOnly).
-->
<script>
	import { onMount } from 'svelte';
	import NetOnly from './NetOnly.svelte';
	import { runExport, fileSize } from './exportData.js';
	import { saveFile, saveMode, NO_FILE_WAY, SHARE_FAILED } from './fileOut.js';
	import OkText from './OkText.svelte';
	import Message from './Message.svelte';
	import FileDown from '@lucide/svelte/icons/file-down';
	import Download from '@lucide/svelte/icons/download';
	import Share from '@lucide/svelte/icons/share';
	import { failReason } from '$lib/safeSend';

	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	let st = $state({ phase: 'idle' });
	let ctrl = null;
	let file = null; // Blob außerhalb von $state (kein Proxy um große Daten)

	const plural = (n, one, many) => `${n.toLocaleString('de-AT')} ${n === 1 ? one : many}`;
	// Vor der ersten Zahl (Hochladen, Zählen) „Wird vorbereitet …“; ohne Gesamtzahl unbestimmter Balken (Streifen wie im
	// Musterbuch), ohne Einheiten (0 von 0) voll.
	const progressText = $derived(st.phase !== 'running' ? '' : !st.ready ? 'Wird vorbereitet …' : st.total == null ? `${plural(st.done, 'Einheit', 'Einheiten')} gelesen` : `Einheiten ${Math.min(st.done, st.total).toLocaleString('de-AT')} von ${st.total.toLocaleString('de-AT')}`);
	const pct = $derived(st.phase !== 'running' || !st.ready || st.total == null ? null : st.total === 0 ? 100 : Math.min(100, Math.round((st.done / st.total) * 100)));

	async function start() {
		ctrl?.abort();
		ctrl = new AbortController();
		const signal = ctrl.signal;
		file = null;
		st = { phase: 'running', done: 0, total: null, ready: false };
		try {
			const r = await runExport({ signal, onProgress: (p) => { if (!signal.aborted) st = { phase: 'running', done: p.done, total: p.total, ready: true }; } });
			if (signal.aborted) return;
			file = new File([r.blob], r.name, { type: 'application/json' });
			st = { phase: 'done', name: r.name, size: r.size, pending: r.pending, localFields: r.localFields, decrypted: r.decrypted };
		} catch (e) {
			if (e?.name === 'AbortError' || signal.aborted) return;
			st = { phase: 'error', text: failReason(e) };
		}
	}
	function cancel() {
		ctrl?.abort();
		ctrl = null;
		st = { phase: 'idle', cancelled: true };
	}
	// „Teilen“ nur neben einem echten Download: In der iPhone-App ist „Herunterladen“ selbst das Teilen-Blatt (SW-05)
	const canShare = () => !!file && saveMode(file) === 'download' && !!navigator.canShare?.({ files: [file] });
	let noWay = $state('');
	const download = () => saveFile(file, st.name).then((r) => { noWay = r === 'none' ? NO_FILE_WAY : ''; }).catch(() => { noWay = SHARE_FAILED; });
	async function share() {
		try { await navigator.share({ files: [file] }); } catch { /* abgebrochen: Datei bleibt zum Herunterladen */ }
	}

	onMount(() => {
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		return () => { removeEventListener('online', on); removeEventListener('offline', off); ctrl?.abort(); };
	});
</script>

<div class="part jx" data-json-export>
	<p>Alle Angaben deines Kontos in einer Datei (JSON): Einheiten, Routinen, eigene Übungen, Aktivitäten, Körperdaten, Trainingsprofil, Einwilligungen. Fortschrittsfotos nur mit den Angaben dazu (Datum, Ansicht, Bildmaße) – die Bilder sicherst du auf der Fotos-Seite.</p>
	{#if st.phase !== 'running'}<NetOnly verb="Exportieren" show={!online} />{/if}
	{#if st.phase === 'running'}
		<p class="prog" role="status" aria-live="polite">{progressText}</p>
		<div class="bar" role="progressbar" aria-label="Export" aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct ?? undefined}><span style:--p={pct == null ? null : pct / 100} class:busy={pct == null}></span></div>
		<button class="tl-textbtn" onclick={cancel}>Abbrechen</button>
	{:else if st.phase === 'done'}
		<p role="status"><OkText text="Export fertig" ok /></p>
		<p class="mute file">{st.name}{' · '}{fileSize(st.size)}</p>
		{#if st.pending}<p class="mute">{st.pending === 1 ? 'Ein Eintrag' : `${st.pending} Einträge`} von diesem Gerät, die noch nicht hochgeladen sind, stehen mit „pending“ in der Datei.</p>{/if}
		{#if st.localFields}<p class="mute">Angaben, die noch nur auf diesem Gerät liegen (z.&nbsp;B. Körper- oder Trainingsprofil), stehen auch in der Datei, gesondert aufgeführt.</p>{/if}
		{#if st.decrypted === true}<p class="mute">Angaben, die am Server nur verschlüsselt liegen, stehen lesbar in der Datei.</p>{/if}
		{#if st.decrypted === false}<p class="mute">Dieses Gerät ist nicht entsperrt: Angaben, die am Server nur verschlüsselt liegen, bleiben in der Datei unlesbar.</p>{/if}
		<div class="btns">
			<button class="secondary" onclick={download}><Download aria-hidden="true" />Herunterladen</button>
			{#if canShare()}<button class="secondary" onclick={share}><Share aria-hidden="true" />Teilen</button>{/if}
		</div>
		{#if noWay}<p class="mute" role="status" data-no-file-way>{noWay}</p>{/if}
		<!-- Neuer Stand (z. B. nachdem Wartendes hochgeladen ist), ohne die Seite neu zu laden -->
		<button class="tl-textbtn" disabled={!online} onclick={start}>Neu exportieren</button>
	{:else}
		{#if st.phase === 'error'}<Message kind="error" text={st.text} />{/if}
		{#if st.cancelled}<p class="mute" role="status">Abgebrochen.</p>{/if}
		<button class="secondary" disabled={!online} onclick={start}><FileDown aria-hidden="true" />{st.phase === 'error' ? 'Erneut versuchen' : 'Daten exportieren'}</button>
	{/if}
</div>

<style>
	.jx { display: grid; gap: 8px; }
	.jx p { margin: 0; font-size: var(--fs-md); max-width: 60ch; }
	.jx button { gap: 8px; }
	.jx button :global(svg) { width: 18px; height: 18px; }
	.jx > .tl-textbtn { justify-self: start; }
	.file { overflow-wrap: anywhere; }
	.btns { display: flex; flex-wrap: wrap; gap: 8px; }
	.bar { height: 8px; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--muted); overflow: hidden; }
	/* Füllstand über scaleX statt width (Animationen M1: keine Übergänge auf Layout-Eigenschaften) */
	.bar span { display: block; height: 100%; background: var(--info); transform-origin: left; transform: scaleX(var(--p, 0)); transition: transform 200ms var(--ease-out); }
	/* Unbestimmt: ruhige Tönung, darüber der gemeinsame Schimmer tl-shimmer dreimal (A4 c, nichts läuft in Schleife) */
	.bar span.busy { position: relative; transform: none; background: var(--info-soft); }
	.bar span.busy::after {
		content: ''; position: absolute; inset: 0; transform: translateX(-100%);
		background: linear-gradient(90deg, transparent, var(--info) 40%, var(--info) 60%, transparent);
		animation: tl-shimmer 1.2s var(--ease-out) 3;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar span { transition: none; }
		.bar span.busy::after { animation: none; transform: none; right: 50%; opacity: 0.6; }
	}
</style>
