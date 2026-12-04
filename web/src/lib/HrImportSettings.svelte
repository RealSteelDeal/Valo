<script>
	import { onMount } from 'svelte';
	import Disclosure from './Disclosure.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import OkText from './OkText.svelte';
	import HrShortcutGuide from './HrShortcutGuide.svelte';
	import { holder } from './gesture.js';
	import { isNative, apiBase } from './platform.js';
	import { readKeyStatus, refreshKeyStatus, createKey, revokeKey, syncHrImports, discardImport, importInfo, shortcutUrl } from './hrImport.js';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Copy from '@lucide/svelte/icons/copy';

	// Einstellungen → „Puls aus Apple Health“ (Web-App): Import-Schlüssel für den Kurzbefehl erzeugen, kopieren,
	// ersetzen, widerrufen; offene Importe ansehen und verwerfen. In der iPhone-App misst der Gurt selbst – dort
	// erscheint der Abschnitt nur, solange noch ein Schlüssel besteht (zum Widerrufen).
	let status = $state(readKeyStatus());
	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	let newKey = $state(''); // nur bis zum Verlassen der Seite sichtbar, nie gespeichert
	let copied = $state(false);
	let busy = $state(false);
	let msg = $state('');
	let ok = $state(false);
	let ask = $state(null); // 'renew' | 'revoke'
	const keepAsk = holder();
	const askView = $derived(keepAsk(ask));
	let open = $state([]);
	const native = isNative();
	const show = $derived(!native || status.exists);
	const endpoint = `${native ? apiBase() : typeof location === 'undefined' ? '' : location.origin}/api/hr/import`.replace(/([^:])\/\//, '$1/');

	const REASON = {
		unmatched: 'keine passende Einheit',
		ambiguous: 'passt zu mehreren Einheiten',
		ask: 'Gurt-Puls vorhanden – beim Bearbeiten der Einheit entscheiden',
		busy: 'Einheit wird gerade hochgeladen'
	};
	const REASON_FIRST = ['ask', 'busy'];
	const fmtDate = (v) => (v ? new Date(String(v).replace(' ', 'T')).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');
	const fmtTime = (v) => new Date(String(v).replace(' ', 'T')).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
	const fmtDay = (v) => new Date(String(v).replace(' ', 'T')).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });

	async function loadOpen() {
		if (!online) return;
		try {
			const list = await syncHrImports();
			// Je Import eine Zeile; ein Import kann mehrere Einheiten betreffen (eine bedient, eine mit Rückfrage).
			const rows = new Map();
			for (const r of list) {
				if (r.dropped || r.state === 'applied' || (rows.has(r.imp.id) && !REASON_FIRST.includes(r.state))) continue;
				rows.set(r.imp.id, { id: r.imp.id, from: r.imp.from, to: r.imp.to, info: r.info, reason: REASON[r.state] || '' });
			}
			open = [...rows.values()];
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
			msg = `Hat nicht geklappt: ${e?.response?.message || e?.message || 'kein Netz?'}`;
		}
		busy = false;
	}
	const generate = () => run(async () => { newKey = await createKey(); copied = false; ask = null; status = readKeyStatus(); });
	const revoke = () => run(async () => { await revokeKey(); newKey = ''; ask = null; status = readKeyStatus(); }, 'Widerrufen. Der Kurzbefehl kann nichts mehr senden.');
	async function copy() {
		try {
			await navigator.clipboard.writeText(newKey);
			copied = true;
		} catch {
			document.getElementById('hr-key')?.select();
			msg = 'Kopieren ging nicht – Schlüssel ist markiert, bitte selbst kopieren.';
		}
	}
	const drop = (row) => run(async () => { await discardImport(row.id); open = open.filter((x) => x.id !== row.id); });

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
	<section id="health-puls">
		<h2 class="sec"><HeartPulse aria-hidden="true" />Puls aus Apple Health</h2>
		<div class="card hri">
			{#if newKey}
				<p><b>Dein Import-Schlüssel</b> – wird nur jetzt angezeigt:</p>
				<input id="hr-key" class="key" readonly value={newKey} aria-label="Import-Schlüssel" onfocus={(e) => e.currentTarget.select()} />
				<button class="primary" onclick={copy}><Copy aria-hidden="true" />{copied ? 'Kopiert' : 'Kopieren'}</button>
				<p class="mute">Nur in deinen Kurzbefehl einfügen. Teile den Kurzbefehl nie mit eingetragenem Schlüssel.</p>
			{:else if status.exists}
				<p class="on"><span class="dot" aria-hidden="true"></span>Eingerichtet{status.created ? ` am ${fmtDate(status.created)}` : ''}{status.last_used ? `, zuletzt benutzt ${fmtDate(status.last_used)}` : ', noch nie benutzt'}</p>
			{:else}
				<p>Polar Flow schreibt deine Pulswerte nach Apple Health. Ein Kurzbefehl schickt sie an Trainingslog, die App ordnet sie der Einheit zu.</p>
				<button class="primary wide" disabled={busy || !online} onclick={generate}>Import-Schlüssel erzeugen</button>
			{/if}
			{#if status.exists}
				<div class="row-btns">
					<button disabled={busy || !online} onclick={() => (ask = 'renew')}>Neuen Schlüssel erzeugen</button>
					<button class="danger-text" disabled={busy || !online} onclick={() => (ask = 'revoke')}>Schlüssel widerrufen</button>
				</div>
			{/if}
			{#if !online}<p class="mute">Nur mit Netz.</p>{/if}
			{#if msg}<p class="msg" role="status"><OkText text={msg} {ok} /></p>{/if}

			{#if open.length}
				<div class="openimp">
					<h3>Offene Puls-Importe</h3>
					<ul>
						{#each open as row (row.id)}
							<li>
								<span><b>{fmtDay(row.from)} · {fmtTime(row.from)}–{fmtTime(row.to)}</b><small>{importInfo(row.info)}{row.info.source ? ` · ${row.info.source}` : ''}</small><small>{row.reason}</small></span>
								<button disabled={busy} aria-label="Import vom {fmtDay(row.from)} {fmtTime(row.from)} verwerfen" onclick={() => drop(row)}>Verwerfen</button>
							</li>
						{/each}
					</ul>
					<p class="mute">Werden nach 14 Tagen gelöscht.</p>
				</div>
			{/if}

			{#if !native}
				<Disclosure summary="So richtest du den Kurzbefehl ein">
					<HrShortcutGuide {endpoint} />
					{#if status.exists}<a class="btn test" href={shortcutUrl(null)}>Kurzbefehl jetzt starten (letzte 6 h)</a>{/if}
				</Disclosure>
			{/if}
		</div>
	</section>
{/if}

<BottomSheet open={!!ask} onclose={() => (ask = null)} title={askView === 'revoke' ? 'Schlüssel widerrufen?' : 'Neuen Schlüssel erzeugen?'}>
	{#if askView === 'revoke'}
		<p>Der Kurzbefehl kann danach keine Pulswerte mehr senden. Schon übernommene Werte bleiben.</p>
		<button class="danger" disabled={busy} onclick={revoke}>Widerrufen</button>
	{:else}
		<p>Der alte Kurzbefehl funktioniert dann nicht mehr. Den neuen Schlüssel dort eintragen.</p>
		<button class="primary" disabled={busy} onclick={generate}>Neuen Schlüssel erzeugen</button>
	{/if}
	<button onclick={() => (ask = null)}>Abbrechen</button>
</BottomSheet>

<style>
	section { margin-top: 24px; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; display: flex; align-items: center; gap: 6px; }
	.sec :global(svg) { width: 15px; height: 15px; color: var(--icon); }
	.hri { display: grid; gap: 10px; }
	.hri p { margin: 0; }
	.key { width: 100%; font: 500 16px ui-monospace, SFMono-Regular, Menlo, monospace; }
	.hri button :global(svg) { width: 18px; height: 18px; }
	.hri button { gap: 6px; }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); flex: none; }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; min-height: 52px; font-size: 17px; }
	.danger-text { color: var(--destructive-ink); }
	.msg { font-size: 14px; color: var(--mute); }
	.openimp { display: grid; gap: 6px; border-top: 1px solid var(--line); padding-top: 10px; }
	.openimp h3 { margin: 0; font-size: 16px; }
	.openimp ul { list-style: none; margin: 0; padding: 0; display: grid; }
	.openimp li { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 56px; }
	.openimp li + li { border-top: 1px solid var(--line); }
	.openimp span { display: grid; min-width: 0; }
	.openimp small { font-size: 13px; color: var(--mute); }
	.openimp li button { flex: none; background: transparent; color: var(--destructive-ink); }
	.test { width: 100%; margin-top: 10px; text-decoration: none; }
	.danger { background: var(--destructive); border: 0; color: var(--destructive-foreground); }
</style>
