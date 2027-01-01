<script>
	// Einstellungen → „Pulsgurt und Health“: Pulsgurt koppeln und Ruhepuls messen (iPhone-App), „Puls aus Apple Health“
	// (Web-App) und Apple Health. Ruhepuls und Gewicht landen im Körperprofil (profileForm.svelte.js).
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import BeltStatus from '$lib/BeltStatus.svelte';
	import HrImportSettings from '$lib/HrImportSettings.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import Message from '$lib/Message.svelte';
	import OkText from '$lib/OkText.svelte';
	import PermissionCard from '$lib/PermissionCard.svelte';
	import Activity from '@lucide/svelte/icons/activity';
	import Bluetooth from '@lucide/svelte/icons/bluetooth';
	import { NATIVE_APP_NAME } from '$lib/brand';
	import { live } from '$lib/live.svelte.js';
	import { profileForm, profileStateText } from '$lib/profileForm.svelte.js';
	import { pulseTitle } from '$lib/hrImport';
	import { failReason } from '$lib/safeSend';
	import { hrSupported, scan, connect, disconnect, listen, savedDevice, saveDevice, restingFrom, knownState } from '$lib/hr';
	import { healthSupported, healthEnabled, enableHealth, disableHealth, latestWeight, weightDiffers } from '$lib/health';

	const REST_SEC = 120;
	const form = profileForm({ fields: false });
	const hrOk = hrSupported();
	let hrDev = $state(savedDevice());
	let found = $state(null);
	let scanning = $state(false);
	let hrMsg = $state('');
	let hrDenied = $state(false); // Suche scheiterte, weil Bluetooth für die App nicht erlaubt ist
	let measuring = $state(null);
	let stopMeasure = null;

	// Vor dem Systemdialog die eigene Erklärung, einmal je Besuch der Seite: danach hat iOS schon gefragt
	let explain = $state(''); // 'hr' | 'health'
	let hrAsked = false;
	const askBelt = () => (hrAsked ? findBelt() : (explain = 'hr'));

	async function findBelt() {
		explain = '';
		hrAsked = true;
		scanning = true;
		hrMsg = '';
		hrDenied = false;
		found = null;
		try {
			found = await scan(8);
			if (!found.length) hrMsg = 'Kein Gurt gefunden. Gurt anlegen, Elektroden anfeuchten und noch einmal suchen.';
		} catch (e) {
			// Nicht erlaubt: Status mit „Einstellungen öffnen“ als Hauptaktion (wie in der Einheit), kein Fließtext.
			hrDenied = e?.code === 'unauthorized';
			hrMsg = hrDenied ? '' : `Suche hat nicht geklappt: ${failReason(e)}`;
		}
		scanning = false;
	}
	function choose(d) {
		saveDevice(d);
		hrDev = d;
		found = null;
		hrMsg = `${d.name} gekoppelt. In der Einheit verbindet sich die App automatisch.`;
	}
	function forget() {
		saveDevice(null);
		hrDev = null;
		hrMsg = '';
	}
	// Ruhepuls: 2 min ruhig sitzen, niedrigstes 30-s-Mittel. Die 2 min laufen erst ab dem ersten Messwert; bis dahin
	// (und nach einem Ausfall des Gurts, der die Messung neu beginnen lässt) steht nur der Gurt-Status mit seiner Aktion da.
	async function measureRest() {
		if (form.locked) return; // Ruhepuls steht im Körperprofil; gesperrt gäbe es nichts zu speichern
		let list = [];
		hrMsg = '';
		hrDenied = false;
		measuring = { left: REST_SEC, bpm: null, state: '', since: 0 };
		const restart = () => { list = []; measuring.since = 0; measuring.bpm = null; measuring.left = REST_SEC; };
		let un = () => {};
		const handlers = {
			onHr: (e) => {
				if (!measuring) return;
				if (!measuring.since) { restart(); measuring.since = Date.now(); }
				list.push(e);
				measuring.bpm = e.bpm;
				measuring.state = 'connected';
			},
			onStatus: (e) => {
				if (!measuring) return;
				measuring.state = e.state;
				if (e.state !== 'connected' && measuring.since) restart();
			}
		};
		try {
			un = await listen(handlers);
			await connect(hrDev.id);
		} catch (e) {
			un();
			measuring = null;
			hrMsg = `Verbinden hat nicht geklappt: ${failReason(e)}`;
			return;
		}
		// Bluetooth aus oder Gurt schon verbunden, aber still: Das Modul meldet keinen Wechsel, also Stand abfragen.
		knownState().then((st) => { if (measuring && !measuring.state && st) measuring.state = st; });
		const iv = setInterval(() => {
			if (!measuring?.since) return;
			const left = REST_SEC - Math.floor((Date.now() - measuring.since) / 1000);
			if (left > 0) measuring.left = left;
			else stop(true);
		}, 1000);
		function stop(done) {
			clearInterval(iv);
			un();
			disconnect();
			measuring = null;
			stopMeasure = null;
			if (!done) return;
			const r = restingFrom(list);
			if (r) { form.prof.hr_rest = String(r); form.changed('hr'); hrMsg = `Ruhepuls ${r} gemessen und eingetragen.`; }
			else hrMsg = 'Zu wenige Messwerte – sitzt der Gurt richtig?';
		}
		stopMeasure = stop;
	}

	const healthOk = healthSupported();
	let healthOn = $state(healthEnabled());
	let healthMsg = $state('');
	let healthWeight = $state(null);
	const weightHint = $derived(!form.locked && healthWeight && weightDiffers(healthWeight.kg, form.prof.weight_kg) ? healthWeight : null);
	async function loadWeight() {
		try { healthWeight = await latestWeight(); } catch { healthWeight = null; }
	}
	async function connectHealth() {
		explain = '';
		healthMsg = '';
		try {
			await enableHealth();
			healthOn = true;
			healthMsg = 'Verbunden. Neue Einheiten landen nach dem Speichern in Health.';
			loadWeight();
		} catch (e) {
			healthMsg = `Verbinden mit Health hat nicht geklappt: ${failReason(e)}`;
		}
	}
	function disconnectHealth() {
		disableHealth();
		healthOn = false;
		healthWeight = null;
		healthMsg = 'Getrennt. Die Freigaben selbst verwaltest du in der Health-App unter Teilen → Apps.';
	}
	function takeWeight() {
		form.prof.weight_kg = String(weightHint.kg);
		form.changed();
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		if (healthOn) loadWeight();
		return () => stopMeasure?.(false);
	});
</script>

<main data-unsaved={form.unsaved ? '' : undefined}>
	<PageHeader title={pulseTitle()} back="/einstellungen" />

	{#if form.lockMsg}<Message kind="error" text={form.lockMsg} />{/if}
	{#if form.locked && (hrOk || healthOk)}<div class="card tl-set"><LockedNote text="Ruhepuls und Gewicht stehen im verschlüsselten Körperprofil, das auf diesem Gerät noch gesperrt ist." /></div>{/if}
	{#if hrOk}
		<h2 class="tl-group-label">Pulsgurt</h2>
		<div class="card tl-set" id="pulsgurt">
			{#if measuring}
				{#if measuring.since}
					<p role="status"><b>Ruhig sitzen …</b> noch {measuring.left}&nbsp;s · {measuring.bpm ?? '–'}&nbsp;/min</p>
				{:else}
					<p class="mute">Die 2 Minuten beginnen mit dem ersten Messwert.</p>
					<BeltStatus status={measuring.state} />
				{/if}
				<button onclick={() => stopMeasure?.(false)}>Abbrechen</button>
			{:else if hrDev}
				<p class="on"><span class="dot" aria-hidden="true"></span>{hrDev.name}</p>
				<div class="row-btns">
					<button onclick={measureRest} disabled={!!live.s || form.locked}>Ruhepuls messen</button>
					<button onclick={forget}>Gurt entfernen</button>
				</div>
				{#if live.s}<p class="mute">Erst die laufende Einheit beenden.</p>{/if}
			{:else}
				<p class="mute">Brustgurt mit Bluetooth (z.&nbsp;B. Polar H10): Puls über die ganze Einheit, auch bei gesperrtem Bildschirm.</p>
				{#if explain === 'hr'}
					<PermissionCard icon={Bluetooth} title="Pulsgurt koppeln" text="Beim ersten Mal fragt iOS nach Bluetooth. {NATIVE_APP_NAME} nutzt es nur, um deinen Gurt zu finden und den Puls zu lesen." onproceed={findBelt} onlater={() => (explain = '')} />
				{:else}
					<button class="wide" onclick={askBelt} disabled={scanning}>{scanning ? 'Suche läuft …' : 'Pulsgurt koppeln'}</button>
				{/if}
				{#if found?.length}
					<ul class="found">
						{#each found as d (d.id)}<li><button onclick={() => choose(d)}>{d.name}</button></li>{/each}
					</ul>
				{/if}
			{/if}
			{#if hrMsg}<Message class="msg" text={hrMsg} />{/if}
			{#if hrDenied}<BeltStatus status="unauthorized" />{/if}
			{#if form.from === 'hr' && form.state}<p class="mute" aria-live="polite"><OkText text={profileStateText(form.state)} ok={form.state === 'gespeichert'} saved /></p>{/if}
		</div>
	{/if}
	<HrImportSettings heading={hrOk} />
	{#if healthOk}
		<h2 class="tl-group-label">Apple Health</h2>
		<div class="card tl-set" id="apple-health">
			{#if healthOn}
				<p class="on"><span class="dot" aria-hidden="true"></span>Verbunden</p>
				<p class="mute">Gespeicherte Einheiten kommen als Workout mit Dauer und geschätzten aktiven kcal in Health, mit Gurt auch mit Pulsverlauf. Spätere Änderungen oder Löschen hier erreichen Health nicht. Bei sonstigen Aktivitäten holst du den Ø Puls mit einem Tipp aus Health.</p>
				{#if weightHint}
					<p role="status">Health: <b>{String(weightHint.kg).replace('.', ',')}&nbsp;kg</b> vom {weightHint.date.toLocaleDateString('de-AT')} · Profil: {form.prof.weight_kg || '–'}&nbsp;kg</p>
					<button onclick={takeWeight}>Gewicht übernehmen</button>
				{/if}
				<button onclick={disconnectHealth}>Health trennen</button>
			{:else}
				<p>Einheiten nach dem Speichern als Workout in Health eintragen (Trainings- und Bewegungsring) und das Gewicht aus Health fürs Profil vorschlagen. Bei sonstigen Aktivitäten holst du den Ø Puls mit einem Tipp aus Health.</p>
				{#if explain === 'health'}
					<PermissionCard icon={Activity} title="Mit Health verbinden" text="Beim ersten Mal zeigt iOS eine Liste der Freigaben. Du wählst jede einzeln und kannst sie in der Health-App jederzeit ändern." onproceed={connectHealth} onlater={() => (explain = '')} />
				{:else}
					<button class="wide" onclick={() => (explain = 'health')}>Mit Health verbinden</button>
				{/if}
			{/if}
			{#if healthMsg}<Message class="msg" text={healthMsg} />{/if}
			{#if form.from === 'body' && form.state}<p class="mute" aria-live="polite"><OkText text={profileStateText(form.state)} ok={form.state === 'gespeichert'} saved /></p>{/if}
		</div>
	{/if}
</main>

<style>
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; }
	.found { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.found button { width: 100%; min-height: 48px; text-align: left; }
	@media (max-width: 379px) { .row-btns { grid-template-columns: 1fr; } }
</style>
