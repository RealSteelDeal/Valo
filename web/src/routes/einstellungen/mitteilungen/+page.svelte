<script>
	// Einstellungen → „Mitteilungen“: Erlaubnis und Test auf diesem Gerät, Arten am Konto (users.notify), Vorlauf der
	// Erinnerung, „Woche planen“ und „Ans Wiegen erinnern“ (eigene Kontofelder).
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import PermissionCard from '$lib/PermissionCard.svelte';
	import Bell from '@lucide/svelte/icons/bell';
	import Share from '@lucide/svelte/icons/share';
	import NetOnly from '$lib/NetOnly.svelte';
	import Segment from '$lib/Segment.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Chip from '$lib/Chip.svelte';
	import Message from '$lib/Message.svelte';
	import { isNative } from '$lib/platform';
	import { APP_NAME, NATIVE_APP_NAME } from '$lib/brand.js';
	import { LEAD_CHOICES, reminderHint, remindLead, validLead } from '$lib/remindLead';
	import { weighHint, WEIGH_DAYS, weighRemind, validWeigh } from '$lib/weighRemind';
	import { planRemindText, planRemind, validPlanRemind, PLAN_REMIND_DAYS } from '$lib/planRemind';
	import { actionError } from '$lib/safeSend';
	import { net } from '$lib/net.svelte.js';
	import { refreshAuthOrLeave } from '$lib/accountApi';
	import { readNotify, saveNotify, adoptSaved, weeklyHint } from '$lib/notify';
	import { asksShoulder } from '$lib/coach';
	import { pushSupport, pushLost, permission, deviceEnabled, enablePush, disablePush, sendTest, refreshPush, isIos } from '$lib/push';
	import { localEnabled, localPermission, enableLocal, disableLocal, localTest } from '$lib/localNotify';
	import { remoteActive, syncRemote } from '$lib/apnsPush';
	import { doneArea } from '$lib/deviceSetup';
	import { notifySave } from '$lib/notifySave.svelte.js';

	const TOGGLES = [
		['rest', 'Pausen- und Timer-Ende', 'Am Ende von Satzpause, Aufwärmen und Ausdauer, auch bei gesperrtem Bildschirm. Mit „Erfolge zeigen“ bei Ausdauer auch zur Halbzeit und 3\u00a0min vor Schluss.'],
		['reminder', 'Erinnerung an die Einheit', ''],
		['catchup', 'Ausgefallenes nachholen', 'Am Morgen, nachdem eine geplante Kraft-Einheit ausgefallen ist, mit einem freien Tag als Vorschlag. Vorgabe: aus.'],
		['upload', 'Hinweis aufs Hochladen', 'Wenn eine Einheit 12 Stunden nach dem Start noch nicht am Server ist.'],
		['weekly', 'Wochenrückblick', weeklyHint(pb.authStore.record, asksShoulder())]
	];

	let n = $state(readNotify());
	let base = readNotify(); // Stand, von dem `n` ausging
	// Vorlauf der Erinnerung (L-N04): eigenes Kontofeld, wirkt sofort, Rückgängig über das Segment
	let leadV = $state(String(remindLead.get()));
	function pickLead(v) {
		leadV = v;
		remindLead.set(validLead(v));
		doneArea('mitteilungen');
		refreshPush();
	}
	// Erinnerung ans Wiegen (L-W04): eigenes Kontofeld wie der Vorlauf, wirkt sofort, auch ohne Netz (Abgleich später)
	let weighV = $state(weighRemind.get());
	function setWeigh(patch) {
		weighV = validWeigh({ ...$state.snapshot(weighV), ...patch });
		weighRemind.set(weighV);
		doneArea('mitteilungen');
		refreshPush();
	}
	// Erinnerung „Woche planen“ (Wochenplanung neu, 20. 12. 2026): eigenes Kontofeld, wirkt sofort, auch ohne Netz
	let planV = $state(planRemind.get());
	function setPlan(patch) {
		planV = validPlanRemind({ ...$state.snapshot(planV), ...patch });
		planRemind.set(planV);
		doneArea('mitteilungen');
		refreshPush();
	}
	const PLAN_MODES = [{ value: 'review', label: 'Mit dem Rückblick' }, { value: 'day', label: 'Eigener Tag' }];
	const PLAN_DAY_CHOICES = PLAN_REMIND_DAYS.map(([value, label]) => ({ value, label }));
	const toggleWeighDay = (d) => setWeigh({ days: weighV.days.includes(d) ? weighV.days.filter((x) => x !== d) : [...weighV.days, d] });
	let support = $state('ok');
	let perm = $state('default');
	let enabled = $state(false);
	let lost = $state(false); // Abo verworfen, neues ging nicht (push.js)
	let busy = $state(false);
	let msg = $state('');
	let saveState = $state(notifySave.failed ? 'fehler' : '');
	let timer;
	const online = $derived(net.online);
	// Ohne Mitteilungen auf diesem Gerät (nicht installiert, Browser ohne) wirken die Arten noch nicht (UX-Prüfung K10)
	const noPush = $derived(support === 'install' || support === 'none');

	function refreshStatus() {
		support = pushSupport();
		if (support === 'native') {
			enabled = localEnabled();
			localPermission().then((p) => (perm = p)).catch(() => {});
			return;
		}
		perm = permission();
		enabled = deviceEnabled();
		lost = pushLost();
	}

	// Seite verlassen oder App in den Hintergrund, bevor die Wartezeit um ist (SEITEN-06): Schalter sofort speichern
	function flushPending() {
		if (timer) { clearTimeout(timer); timer = null; persist(true); }
	}
	const onHide = () => { if (document.visibilityState === 'hidden') flushPending(); };

	async function persist(leaving = false) {
		saveState = 'speichert';
		try {
			const sent = $state.snapshot(n);
			base = await saveNotify(sent, { keepalive: leaving, base });
			// Vom anderen Gerät Übernommenes auch hier zeigen, sonst gälte es beim nächsten Schalter als eigene Änderung
			n = adoptSaved($state.snapshot(n), sent, base);
			saveState = 'gespeichert';
			notifySave.failed = false;
			refreshPush();
		} catch {
			// L-Z18: der Schalter zeigt nie einen Stand, den der Server nicht hat – zurück auf den gespeicherten
			n = base = readNotify();
			saveState = 'fehler';
			notifySave.failed = true;
		}
	}
	function changed() {
		doneArea('mitteilungen');
		clearTimeout(timer);
		saveState = 'speichert';
		timer = setTimeout(() => { timer = null; persist(); }, 500);
	}

	async function run(fn, ok) {
		doneArea('mitteilungen'); // eingeschaltet oder bewusst aus: keine Aufforderung mehr
		busy = true;
		explain = false;
		msg = '';
		try {
			const r = await fn();
			msg = ok(r);
		} catch (e) {
			const m = e?.message || '';
			msg = m === 'denied' ? 'Mitteilungen wurden abgelehnt. Oben steht, wie du sie wieder erlaubst.' : m === 'dismissed' ? 'Noch keine Erlaubnis. Zum Einschalten noch einmal tippen und „Erlauben“ wählen.' : actionError(e);
		}
		busy = false;
		refreshStatus();
	}
	const native = () => support === 'native';
	// iPhone-App, iOS hat noch nicht gefragt: erst die eigene Erklärung
	let explain = $state(false);
	const askFirst = () => (native() && perm === 'prompt' ? (explain = true) : enable());
	const enable = () => run(native() ? enableLocal : enablePush, () => 'Eingeschaltet. Schick dir zum Prüfen eine Testmitteilung.');
	const disable = () => run(native() ? disableLocal : disablePush, () => 'Auf diesem Gerät ausgeschaltet.');
	// iPhone-App am Server angemeldet: Die Testmitteilung nimmt denselben Weg wie die Erinnerungen (Server, Apple).
	const viaServer = () => !native() || remoteActive();
	// Hat der Server das Abo dieses iPhones inzwischen gelöscht, meldet die App es neu an und versucht es noch einmal
	const serverTest = () => sendTest().catch(async (e) => { if (!native()) throw e; await syncRemote({ force: true }); return sendTest(); });
	const test = () => run(viaServer() ? serverTest : localTest, (r) => (viaServer() ? `Gesendet an ${r.sent} ${r.sent === 1 ? 'Gerät' : 'Geräte'}${r.device && r.sent > 1 ? ', auch an dieses' : ''}.` : 'Kommt in 3 Sekunden – App dafür ruhig schließen.'));

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		refreshStatus();
		const sync = () => { if (saveState !== 'speichert') n = base = readNotify(); };
		const un = pb.authStore.onChange(sync);
		refreshAuthOrLeave().then((r) => r === 'ok' && sync());
		const unLead = remindLead.on((v) => (leadV = String(v)));
		const unWeigh = weighRemind.on((v) => (weighV = v));
		const unPlan = planRemind.on((v) => (planV = v));
		remindLead.sync();
		weighRemind.sync();
		planRemind.sync();
		document.addEventListener('visibilitychange', onHide);
		addEventListener('pagehide', flushPending);
		return () => {
			un(); unLead(); unWeigh(); unPlan();
			document.removeEventListener('visibilitychange', onHide);
			removeEventListener('pagehide', flushPending);
			flushPending();
		};
	});
</script>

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
<p class="save" class:err={saveState === 'fehler'} aria-live="polite">
	<OkText text={saveState === 'speichert' ? 'Speichert …' : saveState === 'gespeichert' ? 'Gespeichert' : saveState === 'fehler' ? 'Nicht gespeichert. Noch einmal umschalten.' : ''} ok={saveState === 'gespeichert'} saved />
</p>
{/snippet}

<main>
	<PageHeader title="Mitteilungen" back="/einstellungen" />

	<h2 class="tl-group-label">Auf diesem Gerät</h2>
	<div class="card tl-set device">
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
			{#if isNative() || isIos()}<p><b>Blockiert.</b> Erlauben unter iOS-Einstellungen → Mitteilungen → {isNative() ? NATIVE_APP_NAME : `Name der App auf deinem Home-Bildschirm (meist „${APP_NAME}“)`}, dann hier noch einmal einschalten.</p>
			{:else}<p><b>Blockiert.</b> Erlaube Mitteilungen für diese Seite in den Einstellungen des Browsers, dann hier noch einmal einschalten.</p>{/if}
			{#if enabled && support === 'native'}<button onclick={disable}>Ausschalten</button>{/if}
		{:else if enabled}
			<p class="on"><span class="dot" aria-hidden="true"></span>Aktiv auf diesem Gerät</p>
			<div class="row-btns">
				<button disabled={busy} onclick={test}>Test senden</button>
				<button disabled={busy} onclick={disable}>Ausschalten</button>
			</div>
		{:else}
			{#if lost}<p data-testid="push-lost"><b>Mitteilungen sind hier ausgegangen.</b> Der Browser hat sie abgemeldet. Einmal neu einschalten.</p>
			{:else}<p>Pausenende, Erinnerungen und Wochenrückblick als Mitteilung aufs Handy.</p>{/if}
			{#if support === 'native'}<p class="mute">Die App plant die Mitteilungen direkt am iPhone, auch ohne Netz. Ist die Web-App auf diesem iPhone ebenfalls mit Mitteilungen aktiv, dort ausschalten – sonst kommen Erinnerungen doppelt.</p>{/if}
			{#if explain}
				<PermissionCard icon={Bell} title="Mitteilungen einschalten" text="Gleich fragt iOS, ob {NATIVE_APP_NAME} dir etwas schicken darf. Was kommt, wählst du hier unten selbst." onproceed={enable} onlater={() => (explain = false)} />
			{:else}
				<button class="wide" disabled={busy} onclick={askFirst}>Mitteilungen einschalten</button>
			{/if}
			{#if lost}<button class="wide" disabled={busy} onclick={disable}>Ausgeschaltet lassen</button>{/if}
		{/if}
		{#if msg}<Message class="msg" text={msg} />{/if}
	</div>

	<h2 class="tl-group-label">Was soll sich melden?</h2>
	<div class="card tl-set">
		{#if noPush}
			<Disclosure summary="Arten vorab wählen">{@render kinds()}</Disclosure>
		{:else}
			{@render kinds()}
		{/if}
	</div>
</main>

<style>
	.device ol { padding-left: 22px; display: grid; gap: 4px; }
	.leadrow { display: grid; gap: 6px; padding: 0 0 10px; }
	.leadlabel { font-size: var(--fs-md); color: var(--muted-foreground); }
	.weighdays { display: flex; flex-wrap: wrap; gap: 6px; }
	.weightime { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.weightime input { min-height: var(--control-h); width: 8.5em; }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; }
	.shr { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; }
	.shr :global(svg) { width: 16px; height: 16px; }
	.save { min-height: 22px; margin: 0 2px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.save.err { color: var(--destructive-ink); }
	@media (max-width: 379px) { .row-btns { grid-template-columns: 1fr; } }
	.list + .list { border-top: 1px solid var(--border); }
</style>
