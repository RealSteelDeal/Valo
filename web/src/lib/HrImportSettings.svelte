<script>
	import { onMount } from 'svelte';
	import Disclosure from './Disclosure.svelte';
	import ConfirmSheet from './ConfirmSheet.svelte';
	import OkText from './OkText.svelte';
	import HrShortcutGuide from './HrShortcutGuide.svelte';
	import { isNative, apiBase } from './platform.js';
	import { readKeyStatus, refreshKeyStatus, createKey, revokeKey, syncHrImports, openImports, discardImport, importInfo, shortcutUrl, shortcutShareUrl } from './hrImport.js';
	import { actionError } from './safeSend.js';
	import Copy from '@lucide/svelte/icons/copy';

	// Einstellungen → „Puls & Verbindungen“ → „Puls aus Apple Health“ (Web-App, Verschlanken N14): Import-Schlüssel für
	// den Kurzbefehl erzeugen, kopieren, ersetzen, widerrufen; offene Importe ansehen und verwerfen. Einrichten ist eine
	// Nebenaktion (Rahmenknopf). In der iPhone-App misst der Gurt selbst – dort erscheint der Teil nur, solange noch ein
	// Schlüssel besteht (zum Widerrufen). onstate({ show, exists, open }) meldet den Stand für den Teaser des Akkordeons.
	// L-Z05: drei nummerierte Schritte (Schlüssel, Kurzbefehl hinzufügen, einmal ausführen); die lange Anleitung ist
	// Ebene 3 („Kurzbefehl selbst bauen“). Ohne fertigen iCloud-Link steht Schritt 2 als Verweis auf diese Anleitung.
	let { onstate } = $props();
	let status = $state(readKeyStatus());
	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	let newKey = $state(''); // nur bis zum Verlassen der Seite sichtbar, nie gespeichert
	let copied = $state(false);
	let busy = $state(false);
	let msg = $state('');
	let ok = $state(false);
	let ask = $state(null); // 'renew' | 'revoke'
	let open = $state([]);
	const native = isNative();
	const show = $derived(!native || status.exists);
	const shareUrl = shortcutShareUrl();
	const endpoint = `${native ? apiBase() : typeof location === 'undefined' ? '' : location.origin}/api/hr/import`.replace(/([^:])\/\//, '$1/');

	const REASON = {
		unmatched: 'keine passende Einheit',
		ambiguous: 'passt zu mehreren Einheiten',
		ask: 'Gurt-Puls vorhanden – beim Bearbeiten der Einheit entscheiden',
		busy: 'Einheit wird gerade hochgeladen'
	};
	const fmtDate = (v) => (v ? new Date(String(v).replace(' ', 'T')).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');
	const fmtTime = (v) => new Date(String(v).replace(' ', 'T')).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
	const fmtShort = (v) => { const d = new Date(String(v).replace(' ', 'T')); return `${d.getDate()}.${d.getMonth() + 1}.`; };
	const fmtDay = (v) => new Date(String(v).replace(' ', 'T')).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });

	async function loadOpen() {
		if (!online) return;
		try {
			// Je Import eine Zeile; ein Import kann mehrere Einheiten betreffen (eine bedient, eine mit Rückfrage).
			open = openImports(await syncHrImports()).map((r) => ({ ...r, reason: REASON[r.state] || '' }));
		} catch { /* offen bleibt, was da war */ }
	}

	async function run(fn, done) {
		busy = true;
		msg = '';
		ok = false;
		try {
			await fn();
			if (done) { msg = done; ok = true; }
		} catch (e) {
			msg = actionError(e, 'Keine Verbindung – nichts geändert. Mit Netz noch einmal versuchen.');
		}
		busy = false;
	}
	const generate = () => run(async () => { newKey = await createKey(); copied = false; ask = null; status = readKeyStatus(); });
	const revoke = () => run(async () => { await revokeKey(); newKey = ''; ask = null; status = readKeyStatus(); }, 'Widerrufen. Der Kurzbefehl kann nichts mehr senden.');
	async function copy() {
		try {
			await navigator.clipboard.writeText(newKey);
			copied = true;
			msg = '';
		} catch {
			document.getElementById('hr-key')?.select();
			msg = 'Kopieren ging nicht. Der Schlüssel ist markiert, kopiere ihn selbst.';
		}
	}
	const drop = (row) => run(async () => { await discardImport(row.id); open = open.filter((x) => x.id !== row.id); });

	$effect(() => { onstate?.({ show, exists: !!status.exists, open: open.length }); });

	onMount(() => {
		const on = () => { online = navigator.onLine !== false; if (online) loadOpen(); };
		addEventListener('online', on);
		addEventListener('offline', on);
		if (online) refreshKeyStatus().then((v) => (status = v)).catch(() => {});
		loadOpen();
		return () => { removeEventListener('online', on); removeEventListener('offline', on); };
	});
</script>

{#if show}
	<div class="hri" id="health-puls">
		<h4 class="tl-group-label">Puls aus Apple Health</h4>
		{#if !status.exists && !newKey}
			<p>Polar Flow schreibt deine Pulswerte nach Apple Health. Ein Kurzbefehl schickt sie an Valo, die App ordnet sie der Einheit zu.</p>
		{/if}
		<ol class="steps">
			<li class="step" data-step="1">
				<span class="sn" aria-hidden="true">1</span>
				<div class="sb">
					<b>Schlüssel erzeugen</b>
					{#if newKey}
						<p>Dein Import-Schlüssel – wird nur jetzt angezeigt:</p>
						<textarea id="hr-key" class="key" rows="2" readonly value={newKey} aria-label="Import-Schlüssel" onfocus={(e) => e.currentTarget.select()}></textarea>
						<button onclick={copy}><Copy aria-hidden="true" />{copied ? 'Kopiert' : 'Kopieren'}</button>
						<p class="mute">Nur in deinen Kurzbefehl einfügen. Teile den Kurzbefehl nie mit eingetragenem Schlüssel.</p>
					{:else if status.exists}
						<p class="on"><span class="dot" aria-hidden="true"></span>Eingerichtet{status.created ? ` am ${fmtDate(status.created)}` : ''}</p>
					{/if}
					{#if status.exists}
						<div class="row-btns">
							<button disabled={busy || !online} onclick={() => (ask = 'renew')}>Neuen Schlüssel erzeugen</button>
							<button class="danger-text" disabled={busy || !online} onclick={() => (ask = 'revoke')}>Schlüssel widerrufen</button>
						</div>
					{:else if !newKey}
						<button class="wide" disabled={busy || !online} onclick={generate}>Import-Schlüssel erzeugen</button>
					{/if}
				</div>
			</li>
			{#if !native}
				<li class="step" data-step="2">
					<span class="sn" aria-hidden="true">2</span>
					<div class="sb">
						<b>Kurzbefehl hinzufügen</b>
						{#if shareUrl}
							<a class="btn secondary wide" href={shareUrl} data-shortcut-add>Kurzbefehl hinzufügen</a>
							<p class="mute">Die Kurzbefehle-App fragt nach dem Schlüssel aus Schritt 1.</p>
						{:else}
							<p class="mute" data-shortcut-self>Den fertigen Kurzbefehl gibt es noch nicht. Bau ihn mit „Kurzbefehl selbst bauen“ unten.</p>
						{/if}
					</div>
				</li>
				<li class="step" data-step="3">
					<span class="sn" aria-hidden="true">3</span>
					<div class="sb">
						<b>Einmal ausführen</b>
						<p class="mute" data-last-import>{status.last_used ? `Letzter Import: ${fmtShort(status.last_used)}` : 'Noch kein Import'}</p>
						{#if status.exists}<a class="btn test" href={shortcutUrl(null)}>Kurzbefehl starten</a><p class="mute">Holt den Puls der letzten 6&nbsp;h.</p>{/if}
					</div>
				</li>
			{/if}
		</ol>
		{#if !online}<p class="mute">Puls-Import einrichten geht nur mit Netz.</p>{/if}
		{#if msg}<p class="msg" role="status"><OkText text={msg} {ok} saved /></p>{/if}

		{#if open.length}
			<div class="openimp">
				<h5>Offene Puls-Importe</h5>
				<ul>
					{#each open as row (row.id)}
						<li>
							<span><b>{fmtDay(row.from)} · {fmtTime(row.from)}–{fmtTime(row.to)}</b><small>{importInfo(row.info)}{row.info.source ? ` · ${row.info.source}` : ''}</small><small>{row.reason}</small></span>
							<button disabled={busy} aria-label="Verwerfen: Import vom {fmtDay(row.from)} {fmtTime(row.from)}" onclick={() => drop(row)}>Verwerfen</button>
						</li>
					{/each}
				</ul>
				<p class="mute">Werden nach 14 Tagen gelöscht.</p>
			</div>
		{/if}

		{#if !native}
			<Disclosure summary="Kurzbefehl selbst bauen">
				<HrShortcutGuide {endpoint} />
			</Disclosure>
		{/if}
	</div>
{/if}

<!-- Korrektur A43: Rückfragen über ConfirmSheet (R7), beim Widerrufen mit dem Fokus auf „Abbrechen“ -->
<ConfirmSheet
	open={!!ask}
	title={ask === 'revoke' ? 'Schlüssel widerrufen?' : 'Neuen Schlüssel erzeugen?'}
	text={ask === 'revoke' ? 'Der Kurzbefehl kann danach keine Pulswerte mehr senden. Schon übernommene Werte bleiben.' : 'Der alte Kurzbefehl funktioniert dann nicht mehr. Den neuen Schlüssel dort eintragen.'}
	confirmLabel={ask === 'revoke' ? 'Schlüssel widerrufen' : 'Neuen Schlüssel erzeugen'}
	danger={ask === 'revoke'}
	{busy}
	onconfirm={() => (ask === 'revoke' ? revoke() : generate())}
	onclose={() => (ask = null)}
/>

<style>
	.hri { display: grid; gap: 10px; border-top: 1px solid var(--border); padding-top: 12px; }
	.hri p, .hri h4 { margin: 0; }
	/* Fließtext im Akkordeon „Puls & Verbindungen“ wie die übrigen Erklärungen dort (14 px) */
	.hri p { font-size: var(--fs-md); }
	/* nur einmal sichtbar: der Schlüssel bricht um statt aus dem Feld zu laufen (K-088) */
	.key { width: 100%; font: 500 16px ui-monospace, SFMono-Regular, Menlo, monospace; resize: none; overflow-wrap: anywhere; word-break: break-all; }
	.hri button :global(svg) { width: 18px; height: 18px; }
	.hri button { gap: 6px; }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); flex: none; }
	.row-btns { display: grid; grid-template-columns: 1fr; gap: 8px; }
	.wide { width: 100%; }
	.danger-text { color: var(--destructive-ink); }
	.msg { font-size: var(--fs-md); color: var(--muted-foreground); }
	.openimp { display: grid; gap: 6px; border-top: 1px solid var(--border); padding-top: 10px; }
	.openimp h5 { margin: 0; font-size: var(--fs-lg); }
	.openimp ul { list-style: none; margin: 0; padding: 0; display: grid; }
	.openimp li { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 56px; }
	.openimp li + li { border-top: 1px solid var(--border); }
	.openimp span { display: grid; min-width: 0; }
	.openimp small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.openimp li button { flex: none; background: transparent; color: var(--destructive-ink); }
	.test { width: 100%; text-decoration: none; }
	.steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
	.step { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 10px; align-items: start; }
	.sn { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--muted); color: var(--foreground); font-weight: 700; font-size: var(--fs-md); }
	.sb { display: grid; gap: 8px; min-width: 0; }
	.sb > b { font-size: var(--fs-base); line-height: 28px; }
</style>
