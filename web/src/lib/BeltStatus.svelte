<script>
	import BluetoothConnected from '@lucide/svelte/icons/bluetooth-connected';
	import BluetoothSearching from '@lucide/svelte/icons/bluetooth-searching';
	import BluetoothOff from '@lucide/svelte/icons/bluetooth-off';
	import HeartOff from '@lucide/svelte/icons/heart-off';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Settings from '@lucide/svelte/icons/settings';
	import CircleExclamationPoint from '@lucide/svelte/icons/circle-exclamation-point';
	import { beltStatus, connect, openSettings, savedDevice } from '$lib/hr';

	// Status des Pulsgurts mit der passenden Aktion („Erneut suchen“, „Einstellungen öffnen“).
	// status = Status des nativen Moduls; bpm/zone = Live-Wert; error + onrestart: Aufzeichnung startete nicht.
	let { status = '', bpm = null, zone = '', error = '', onrestart = null } = $props();
	const st = $derived(beltStatus(status));
	const Icon = $derived(status === 'connected' ? BluetoothConnected : status === 'noData' ? HeartOff : st.tone === 'wait' ? BluetoothSearching : BluetoothOff);
	let busy = $state(false);
	let actionError = $state('');

	async function run(fn) {
		busy = true;
		actionError = '';
		try { await fn(); } catch (e) { actionError = e?.message || 'Hat nicht geklappt.'; }
		busy = false;
	}
	const retry = () => run(async () => { const d = savedDevice(); if (d) await connect(d.id); });
	const settings = () => run(openSettings);
	const restart = () => run(async () => { await onrestart?.(); });
</script>

<div class="belt-status" data-state={status || 'pending'}>
	<p class="bs-line" role="status">
		<Icon class="bs-ico" aria-hidden="true" />
		<span>{#if status === 'connected'}<b>{st.text}</b>{#if bpm}{' · '}{bpm} /min{#if zone}{' · '}{zone}{/if}{:else}{' · '}wartet auf den ersten Wert{/if}{:else}{st.text}{/if}</span>
	</p>
	<!-- „Erneut versuchen“ startet die Aufzeichnung und verbindet; ein zweites „Erneut suchen“ daneben wäre doppelt. -->
	{#if error}
		<p class="bs-err" role="alert"><CircleExclamationPoint class="bs-ico" aria-hidden="true" /><span>Aufzeichnung startet nicht: {error}</span></p>
		{#if onrestart}<button class="primary" disabled={busy} onclick={restart}><RefreshCw aria-hidden="true" />Erneut versuchen</button>{/if}
	{/if}
	{#if st.action === 'retry' && !(error && onrestart)}
		<button class="primary" disabled={busy} onclick={retry}><RefreshCw aria-hidden="true" />Erneut suchen</button>
	{:else if st.action === 'settings'}
		<button class={error ? '' : 'primary'} disabled={busy} onclick={settings}><Settings aria-hidden="true" />Einstellungen öffnen</button>
	{/if}
	{#if actionError}<p class="bs-err" role="alert"><CircleExclamationPoint class="bs-ico" aria-hidden="true" /><span>{actionError}</span></p>{/if}
</div>

<style>
	.belt-status { display: grid; gap: 10px; }
	.bs-line, .bs-err { display: flex; gap: 10px; align-items: flex-start; margin: 0; font-size: 16px; line-height: 1.35; }
	.bs-line { color: var(--ink); }
	.bs-err { color: var(--destructive-ink); font-weight: 600; }
	.belt-status :global(.bs-ico) { flex: none; width: 22px; height: 22px; margin-top: -1px; }
	.bs-line :global(.bs-ico) { color: var(--info-ink); }
	.belt-status[data-state='connected'] .bs-line :global(.bs-ico) { color: var(--zone-in); }
	.belt-status button { gap: 8px; min-height: 48px; font-size: 16px; }
	.belt-status button :global(svg) { width: 18px; height: 18px; }
</style>
