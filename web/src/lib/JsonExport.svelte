<!--
	Einstellungen → Konto → „Daten“: alles vom Konto als JSON (Freunde-Paket F4, Konzept freunde.md 3.8). Nur mit Netz.
	Zustände wie im Musterbuch: bereit, läuft („Einheiten x von y“, Abbrechen), fertig (Dateiname, Größe, Herunterladen,
	Teilen), Fehler mit „Erneut versuchen“. Die Datei bleibt nur im Speicher der Seite.
-->
<script>
	import { onMount } from 'svelte';
	import { runExport, fileSize } from './exportData.js';
	import { downloadBlob } from './download.js';
	import OkText from './OkText.svelte';
	import Message from './Message.svelte';
	import FileDown from '@lucide/svelte/icons/file-down';
	import Download from '@lucide/svelte/icons/download';
	import Share from '@lucide/svelte/icons/share';

	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	let st = $state({ phase: 'idle' });
	let ctrl = null;
	let file = null; // Blob außerhalb von $state (kein Proxy um große Daten)

	const plural = (n, one, many) => `${n.toLocaleString('de-AT')} ${n === 1 ? one : many}`;
	const progressText = $derived(st.phase !== 'running' ? '' : st.total == null ? `${plural(st.done, 'Einheit', 'Einheiten')} gelesen` : `Einheiten ${Math.min(st.done, st.total).toLocaleString('de-AT')} von ${st.total.toLocaleString('de-AT')}`);
	const pct = $derived(st.phase === 'running' && st.total ? Math.min(100, Math.round((st.done / st.total) * 100)) : null);

	async function start() {
		ctrl?.abort();
		ctrl = new AbortController();
		const signal = ctrl.signal;
		file = null;
		st = { phase: 'running', done: 0, total: null };
		try {
			const r = await runExport({ signal, onProgress: (p) => { if (!signal.aborted) st = { phase: 'running', done: p.done, total: p.total }; } });
			if (signal.aborted) return;
			file = new File([r.blob], r.name, { type: 'application/json' });
			st = { phase: 'done', name: r.name, size: r.size, pending: r.pending, decrypted: r.decrypted };
		} catch (e) {
			if (e?.name === 'AbortError' || signal.aborted) return;
			st = { phase: 'error', text: e?.message || 'Export gerade nicht möglich – bitte später nochmal versuchen.' };
		}
	}
	function cancel() {
		ctrl?.abort();
		ctrl = null;
		st = { phase: 'idle', cancelled: true };
	}
	const canShare = () => !!file && !!navigator.canShare?.({ files: [file] });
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
	<h4 class="tl-group-label">Alles als Datei</h4>
	<p>Alle Angaben deines Kontos in einer Datei (JSON): Einheiten, Routinen, eigene Übungen, Aktivitäten, Körperdaten, Trainingsprofil, Einwilligungen. Fortschrittsfotos nur mit Datum und Ansicht – die Bilder sicherst du auf der Fotos-Seite.</p>
	{#if st.phase === 'running'}
		<p class="prog" role="status" aria-live="polite">{progressText}</p>
		<div class="bar" role="progressbar" aria-label="Export" aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct ?? undefined}><span style:width={pct == null ? '30%' : `${pct}%`} class:busy={pct == null}></span></div>
		<button class="tl-textbtn" onclick={cancel}>Abbrechen</button>
	{:else if st.phase === 'done'}
		<p role="status"><OkText text="Export fertig" ok /></p>
		<p class="mute file">{st.name}{' · '}{fileSize(st.size)}</p>
		{#if st.pending}<p class="mute">{st.pending === 1 ? 'Ein Eintrag' : `${st.pending} Einträge`} von diesem Gerät, die noch nicht hochgeladen sind, stehen mit „pending“ in der Datei.</p>{/if}
		{#if st.decrypted === true}<p class="mute">Angaben, die am Server nur verschlüsselt liegen, stehen lesbar in der Datei.</p>{/if}
		{#if st.decrypted === false}<p class="mute">Dieses Gerät ist nicht entsperrt: Angaben, die am Server nur verschlüsselt liegen, bleiben in der Datei unlesbar.</p>{/if}
		<div class="btns">
			<button class="secondary" onclick={() => downloadBlob(file, st.name)}><Download aria-hidden="true" />Herunterladen</button>
			{#if canShare()}<button class="secondary" onclick={share}><Share aria-hidden="true" />Teilen</button>{/if}
		</div>
	{:else}
		{#if st.phase === 'error'}<Message kind="error" text={st.text} />{/if}
		{#if st.cancelled}<p class="mute" role="status">Abgebrochen.</p>{/if}
		<button class="secondary" disabled={!online} onclick={start}><FileDown aria-hidden="true" />{st.phase === 'error' ? 'Erneut versuchen' : 'Daten exportieren'}</button>
		{#if !online}<p class="mute" role="status">Braucht Netz.</p>{/if}
	{/if}
</div>

<style>
	.jx { display: grid; gap: 8px; }
	.jx p { margin: 0; font-size: 14px; }
	.jx h4 { margin: 0; }
	.jx button { gap: 8px; }
	.jx button :global(svg) { width: 18px; height: 18px; }
	.jx > .tl-textbtn { justify-self: start; }
	.file { overflow-wrap: anywhere; }
	.btns { display: flex; flex-wrap: wrap; gap: 8px; }
	.bar { height: 8px; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--muted); overflow: hidden; }
	.bar span { display: block; height: 100%; background: var(--info); transition: width 200ms var(--ease-out); }
	@media (prefers-reduced-motion: reduce) { .bar span { transition: none; } }
</style>
