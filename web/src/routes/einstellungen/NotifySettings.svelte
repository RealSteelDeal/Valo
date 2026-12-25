<script>
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import Bell from '@lucide/svelte/icons/bell';
	import Share from '@lucide/svelte/icons/share';
	import NetOnly from '$lib/NetOnly.svelte';
	import Segment from '$lib/Segment.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Chip from '$lib/Chip.svelte';
	import Message from '$lib/Message.svelte';
	import { isNative } from '$lib/platform';
	import { APP_NAME, NATIVE_APP_NAME } from '$lib/brand.js';
	import { LEAD_CHOICES, reminderHint } from '$lib/remindLead';
	import { weighHint, WEIGH_DAYS } from '$lib/weighRemind';
	import { planRemindText } from '$lib/planRemind';
	import { useSettings } from './context.js';

	// Akkordeon „Mitteilungen“ der Einstellungen: Erlaubnis, Erinnerungen, Wochenrückblick, Testmitteilung. Zustand und Abläufe kommen aus der Seite (context.js).
	const cfg = useSettings();
	const { changed, disable, enable, pickLead, PLAN_DAY_CHOICES, PLAN_MODES, setPlan, setWeigh, test, TOGGLES, toggleWeighDay } = cfg;
	const notifyTeaser = $derived(cfg.notifyTeaser);
	const notifyFlags = $derived(cfg.notifyFlags);
	const acc = $derived(cfg.acc);
	const support = $derived(cfg.support);
	const perm = $derived(cfg.perm);
	const enabled = $derived(cfg.enabled);
	const busy = $derived(cfg.busy);
	const msg = $derived(cfg.msg);
	const leadV = $derived(cfg.leadV);
	const n = $derived(cfg.n);
	const online = $derived(cfg.online);
	const planV = $derived(cfg.planV);
	const weighV = $derived(cfg.weighV);
	const noPush = $derived(cfg.noPush);
	const saveState = $derived(cfg.saveState);


</script>

<Disclosure variant="teaser" id="mitteilungen" level={3} icon={Bell} title="Mitteilungen" teaser={notifyTeaser} flags={notifyFlags} bind:open={acc.mitteilungen}>
	<div class="device">
		<h4 class="tl-group-label">Auf diesem Gerät</h4>
		{#if support === 'install'}
			<p><b>Erst installieren.</b> Auf dem iPhone kommen Mitteilungen nur bei der installierten App an:</p>
			<ol>
				<li>In Safari auf <b class="shr"><Share aria-hidden="true" />Teilen</b> tippen (je nach iOS unten in der Leiste oder im Menü „⋯“).</li>
				<li><b>Zum Home-Bildschirm</b> wählen.</li>
				<li>Die App vom Home-Bildschirm öffnen und hier einschalten.</li>
			</ol>
		{:else if support === 'none'}
			<p data-no-push>Dieser Browser kann keine Mitteilungen. Am Handy geht es in Safari (iPhone) bzw. Chrome (Android).</p>
		{:else if perm === 'denied'}
			<!-- Web-App: iOS führt sie unter dem Namen vom Hinzufügen zum Home-Bildschirm; vor R6 installiert noch unter dem alten Namen -->
			<p><b>Blockiert.</b> Erlauben unter iOS-Einstellungen → Mitteilungen → {isNative() ? NATIVE_APP_NAME : `Name der App auf deinem Home-Bildschirm (meist „${APP_NAME}“)`}, dann hier noch einmal einschalten.</p>
			{#if enabled && support === 'native'}<button onclick={disable}>Ausschalten</button>{/if}
		{:else if enabled}
			<p class="on"><span class="dot" aria-hidden="true"></span>Aktiv auf diesem Gerät</p>
			<div class="row-btns">
				<button disabled={busy} onclick={test}>Test senden</button>
				<button disabled={busy} onclick={disable}>Ausschalten</button>
			</div>
		{:else}
			<p>Pausenende, Erinnerungen und Wochenrückblick als Mitteilung aufs Handy.</p>
			{#if support === 'native'}<p class="mute">Die App plant die Mitteilungen direkt am iPhone, auch ohne Netz. Ist die Web-App auf diesem iPhone ebenfalls mit Mitteilungen aktiv, dort ausschalten – sonst kommen Erinnerungen doppelt.</p>{/if}
			<button class="wide" disabled={busy} onclick={enable}>Mitteilungen einschalten</button>
		{/if}
		{#if msg}<Message class="msg" text={msg} />{/if}
	</div>
	{#snippet kinds()}
		<NetOnly verb="Mitteilungen ändern" />
		<div class="list">
			{#each TOGGLES as [key, label, hint] (key)}
				<SettingRow title={label} help={key === 'reminder' ? reminderHint(leadV) : hint} bind:checked={n[key]} disabled={!online} onchange={changed} />
				{#if key === 'reminder' && n.reminder}
					<div class="leadrow" data-remind-lead>
						<span class="leadlabel" id="lead-label">Wann</span>
						<Segment options={LEAD_CHOICES} value={leadV} labelledby="lead-label" size="sm" onchange={pickLead} />
					</div>
				{/if}
			{/each}
		</div>
		<div class="list weigh" data-plan-remind>
			<SettingRow title="Woche planen" help={planV.on ? `${planRemindText(planV, n.weekly !== false)}. Fragt, ob die nächste Woche so passt.` : 'Erinnert einmal pro Woche ans Planen. Vorgabe: mit dem Wochenrückblick.'} checked={planV.on} onchange={(e) => setPlan({ on: e.currentTarget.checked })} />
			{#if planV.on}
				<div class="leadrow">
					<span class="leadlabel" id="plan-mode">Wann</span>
					<Segment options={PLAN_MODES} value={planV.mode} labelledby="plan-mode" size="sm" onchange={(v) => setPlan({ mode: v })} />
				</div>
				{#if planV.mode === 'day'}
					<div class="leadrow">
						<span class="leadlabel" id="plan-day">Tag</span>
						<Segment options={PLAN_DAY_CHOICES} value={planV.day} labelledby="plan-day" size="sm" onchange={(v) => setPlan({ day: v })} />
						<label class="leadlabel weightime">Uhrzeit <input type="time" lang="de-AT" value={planV.time} onchange={(e) => e.currentTarget.value && setPlan({ time: e.currentTarget.value })} /></label>
					</div>
				{/if}
			{/if}
		</div>
		<div class="list weigh" data-weigh>
			<SettingRow title="Ans Wiegen erinnern" help={weighHint(weighV)} checked={weighV.on} onchange={(e) => setWeigh({ on: e.currentTarget.checked })} />
			{#if weighV.on}
				<div class="leadrow">
					<span class="leadlabel" id="weigh-days">Tage</span>
					<div class="weighdays" role="group" aria-labelledby="weigh-days">
						{#each WEIGH_DAYS as [d, short] (d)}
							<Chip pressed={weighV.days.includes(d)} onclick={() => toggleWeighDay(d)}>{short}</Chip>
						{/each}
					</div>
					<label class="leadlabel weightime">Uhrzeit <input type="time" lang="de-AT" value={weighV.time} onchange={(e) => e.currentTarget.value && setWeigh({ time: e.currentTarget.value })} /></label>
				</div>
			{/if}
		</div>
	{/snippet}
	{#if noPush}
		<Disclosure summary="Arten vorab wählen">{@render kinds()}</Disclosure>
	{:else}
		<h4 class="tl-group-label kinds">Was soll sich melden?</h4>
		{@render kinds()}
	{/if}
	<p class="save" class:err={saveState === 'fehler'} aria-live="polite">
		<OkText text={saveState === 'speichert' ? 'Speichert …' : saveState === 'gespeichert' ? 'Gespeichert' : saveState === 'fehler' ? 'Nicht gespeichert. Noch einmal umschalten.' : ''} ok={saveState === 'gespeichert'} saved />
	</p>
</Disclosure>

<style>
	.device { display: grid; gap: 10px; }
	.device p, .device ol, .device h4 { margin: 0; }
	.device p, .device ol { font-size: var(--fs-md); }
	.device ol { padding-left: 22px; display: grid; gap: 4px; }
	.kinds { margin: 4px 0 0; }
	.leadrow { display: grid; gap: 6px; padding: 0 0 10px; }
	.leadlabel { font-size: var(--fs-md); color: var(--muted-foreground); }
	.weighdays { display: flex; flex-wrap: wrap; gap: 6px; }
	.weightime { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.weightime input { min-height: var(--control-h); width: 8.5em; }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; }
	.list { padding: 0; }
	.shr { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; }
	.shr :global(svg) { width: 16px; height: 16px; }
	.save { min-height: 22px; margin: 0 2px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.save.err { color: var(--destructive-ink); }
	@media (max-width: 379px) { .row-btns { grid-template-columns: 1fr; } }
</style>
