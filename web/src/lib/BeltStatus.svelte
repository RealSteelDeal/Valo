<script>
	import BluetoothConnected from '@lucide/svelte/icons/bluetooth-connected';
	import BluetoothSearching from '@lucide/svelte/icons/bluetooth-searching';
	import BluetoothOff from '@lucide/svelte/icons/bluetooth-off';
	import HeartOff from '@lucide/svelte/icons/heart-off';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Settings from '@lucide/svelte/icons/settings';
	import CircleExclamationPoint from '@lucide/svelte/icons/circle-exclamation-point';
	import Info from '@lucide/svelte/icons/info';
	import { beltStatus, connect, openSettings, savedDevice } from '$lib/hr';
	import { glowWhen } from '$lib/motion';
	import { failReason } from '$lib/safeSend';

	// Status des Pulsgurts mit der passenden Aktion („Erneut suchen“, „Einstellungen öffnen“).
	// status = Status des nativen Moduls; bpm/zone = Live-Wert; error + onrestart: Aufzeichnung startete nicht
	// (Text aus hr.startErrorOf); D14 b: Wechselt der Gurt auf „verbunden“, leuchtet die Statuszeile einmal grün
	// (900 ms; nicht, wenn er beim Öffnen schon verbunden ist). relink: nur neu koppeln hilft, dann Weg in die Einstellungen statt „Erneut versuchen“.
	let { status = '', bpm = null, zone = '', error = '', relink = false, onrestart = null } = $props();
	const st = $derived(beltStatus(status));
	const Icon = $derived(status === 'connected' ? BluetoothConnected : status === 'noData' ? HeartOff : st.tone === 'wait' ? BluetoothSearching : BluetoothOff);
	let busy = $state(false);
	let actionError = $state('');

	async function run(fn) {
		busy = true;
		actionError = '';
		try { await fn(); } catch (e) { actionError = failReason(e); }
		busy = false;
	}
	const retry = () => run(async () => { const d = savedDevice(); if (d) await connect(d.id); });
	const settings = () => run(openSettings);
	const restart = () => run(async () => { await onrestart?.(); });
</script>

<div class="belt-status" data-state={status || 'pending'}>
	<p class="bs-line bs-state" role="status" use:glowWhen={{ on: status === 'connected', tone: 'ok', ms: 900 }}>
		<Icon class="bs-ico" aria-hidden="true" />
		<span>{#if status === 'connected'}<b>{st.text}</b>{#if bpm}{' · '}{bpm} /min{#if zone}{' · '}{zone}{/if}{:else}{' · '}wartet auf den ersten Wert{/if}{:else}{st.text}{/if}</span>
	</p>
	<!-- „Erneut versuchen“ startet die Aufzeichnung und verbindet; ein zweites „Erneut suchen“ daneben wäre doppelt. -->
	{#if error}
		<p class="bs-err" role="alert"><CircleExclamationPoint class="bs-ico" aria-hidden="true" /><span>{error}</span></p>
		{#if relink}
			<p class="bs-line bs-hint"><Info class="bs-ico" aria-hidden="true" /><span>Gurt unter Einstellungen → Puls & Verbindungen → Pulsgurt entfernen und neu koppeln. Die Einheit bleibt erhalten.</span></p>
			<a class="btn primary" href="/einstellungen#pulsgurt"><Settings aria-hidden="true" />Zum Pulsgurt</a>
		{:else if onrestart}<button class="primary" disabled={busy} onclick={restart}><RefreshCw aria-hidden="true" />Erneut versuchen</button>{/if}
	{/if}
	{#if st.action === 'retry' && !error}
		<button class="primary" disabled={busy} onclick={retry}><RefreshCw aria-hidden="true" />{st.label}</button>
	{:else if st.action === 'settings'}
		<button class={error ? '' : 'primary'} disabled={busy} onclick={settings}><Settings aria-hidden="true" />Einstellungen öffnen</button>
	{/if}
	{#if actionError}<p class="bs-err" role="alert"><CircleExclamationPoint class="bs-ico" aria-hidden="true" /><span>{actionError}</span></p>{/if}
</div>

<style>
	.belt-status { display: grid; gap: 10px; }
	.bs-line, .bs-err { display: flex; gap: 10px; align-items: flex-start; margin: 0; font-size: var(--fs-lg); line-height: 1.35; }
	.bs-line { color: var(--ink); }
	.bs-err { color: var(--destructive-ink); font-weight: 600; }
	.belt-status :global(.bs-ico) { flex: none; width: 22px; height: 22px; margin-top: -1px; }
	.bs-line :global(.bs-ico) { color: var(--info-ink); }
	.belt-status[data-state='connected'] .bs-state :global(.bs-ico) { color: var(--zone-in); }
	/* Größe wie die übrigen Knöpfe (globaler Stil), nur Abstand und Icon. */
	.belt-status :is(button, .btn) { gap: 8px; }
	.belt-status :is(button, .btn) :global(svg) { width: 18px; height: 18px; }
</style>
