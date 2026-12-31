<script>
	import Dots from '$lib/Dots.svelte';
	import HealthHrButton from '$lib/HealthHrButton.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Activity from '@lucide/svelte/icons/activity';
	import { importInfo } from '$lib/hrImport';
	import { useEdit } from './context.js';

	// Karte „Puls“ im Bearbeiten: Quelle und Werte des Pulses, aus Health holen, entfernen. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useEdit();
	const { dropHr, hrResult, replaceHr, zones } = st;
	const hrInfo = $derived(st.hrInfo);
	const healthBtn = $derived(st.healthBtn);
	const viewing = $derived(st.viewing);
	const hrAsk = $derived(st.hrAsk);
	const hrMsg = $derived(st.hrMsg);
	const hrBusy = $derived(st.hrBusy);
	const hrSession = $derived(st.hrSession);


</script>

{#if hrInfo || (healthBtn && !viewing) || hrAsk || hrMsg}
	<SectionTitle icon={Activity} title="Puls" class="sec" />
	<section class="card hrinfo">
		{#if hrInfo}
			<p class="big"><b>Ø {hrInfo.avg} · max {hrInfo.max}&nbsp;/min</b>{#if zones}<small><Dots parts={[`Ausdauer-Puls (${zones.z2[0]}–${zones.z2[1]}): ${hrInfo.zones.z2}\u00a0min`, `darüber ${hrInfo.zones.above}\u00a0min`, `darunter ${hrInfo.zones.below}\u00a0min`]} /></small>{/if}</p>
			{#if hrInfo.source === 'health'}
				<p class="mute src">Aus Apple Health übernommen{hrInfo.meta?.source ? ` (Quelle: ${hrInfo.meta.source})` : ''}, nicht änderbar.</p>
				{#if hrInfo.meta}<p class="mute src">{importInfo(hrInfo.meta)}{hrInfo.meta.filled ? ' · Lücken bis 60\u00a0s mit dem letzten Wert gefüllt' : ''}</p>{/if}
				{#if !viewing}<button class="danger-out hrclear" disabled={hrBusy} onclick={() => (st.hrClear = true)}>Puls entfernen</button>{/if}
			{:else}
				<p class="mute src">Vom Pulsgurt aufgezeichnet, nicht änderbar.</p>
			{/if}
		{:else if healthBtn && !viewing}
			<HealthHrButton session={hrSession} onresult={hrResult} />
		{/if}
		{#if hrAsk}
			<div class="hrask" role="status">
				<p>Puls aus Apple Health liegt vor{hrAsk.avg ? ` (Ø ${hrAsk.avg})` : ''} · {importInfo(hrAsk.info)}. Den Puls vom Gurt damit ersetzen?</p>
				<div class="row-btns">
					<button class="primary" disabled={hrBusy} onclick={replaceHr}>Puls ersetzen</button>
					<button disabled={hrBusy} onclick={dropHr}>Gurt-Werte behalten</button>
				</div>
			</div>
		{/if}
		{#if hrMsg}<p class="src" role="status">{hrMsg}</p>{/if}
	</section>
{/if}

<style>
	.hrinfo { margin-top: 10px; display: grid; gap: 8px; }
	.hrinfo .big { margin: 0; display: grid; }
	.hrinfo .big b { font-size: var(--fs-3xl); }
	.hrinfo .big small, .src { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.src { margin: 0; }
	.danger-out { width: 100%; margin-top: 28px; color: var(--destructive-ink); background: transparent; }
	.hrclear { margin-top: 4px; }
	.hrask { display: grid; gap: 8px; border-top: 1px solid var(--border); padding-top: 10px; }
	.hrask p { margin: 0; font-size: var(--fs-base); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
