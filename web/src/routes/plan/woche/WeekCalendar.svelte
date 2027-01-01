<!--
	Kalender beim Planen (nur iPhone-App, Lukas 1. 1. 2027 „2 B“): beim ersten Mal die Erklärung vor dem Systemdialog (über den
	Terminen), danach ein Schalter darunter. Liest die belegten Zeiten der Woche ab `monday` nach `busy` (nur im Speicher, calendar.js); `null` = aus.
-->
<script>
	import { onMount, tick } from 'svelte';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import SettingRow from '$lib/SettingRow.svelte';
	import PermissionCard from '$lib/PermissionCard.svelte';
	import { calendarChoice, setCalendarChoice, calendarAuth, requestCalendar, busyTimes } from '$lib/calendar.js';
	import { openSettings } from '$lib/hr.js';
	import { NATIVE_APP_NAME } from '$lib/brand.js';

	let { monday, busy = $bindable(null), onasked = undefined } = $props();
	let choice = $state(calendarChoice());
	let explain = $state(false);
	let auth = $state('unknown');
	let failed = $state(false);
	let box = $state();

	async function read() {
		if (choice !== 'on') return;
		auth = await calendarAuth();
		if (auth !== 'granted') {
			busy = null;
			// Freigabe zurückgesetzt (z. B. neues iPhone): noch einmal erklären; kein Stand: Fehler mit „Erneut versuchen“
			if (auth === 'prompt') explain = true;
			failed = auth === 'unknown';
			return;
		}
		const to = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7);
		const list = await busyTimes(monday, to);
		// inzwischen ausgeschaltet: das Ergebnis gilt nicht mehr
		busy = choice === 'on' ? list : null;
		failed = !list;
	}
	$effect(() => {
		void monday;
		read();
	});
	onMount(() => {
		// zurück aus den iOS-Einstellungen oder dem Kalender: neu lesen
		const onShow = () => { if (document.visibilityState === 'visible') read(); };
		document.addEventListener('visibilitychange', onShow);
		return () => document.removeEventListener('visibilitychange', onShow);
	});

	async function set(on) {
		const asked = explain;
		setCalendarChoice(on);
		choice = on ? 'on' : 'off';
		explain = false;
		failed = false;
		if (!on) busy = null;
		onasked?.();
		// Die Karte verschwindet mit dem Tipp: Tastatur und Vorlesen gehen auf den Schalter
		if (asked) {
			await tick();
			box?.querySelector('input')?.focus({ preventScroll: true });
		}
	}
	async function toggle(on) {
		if (!on) return set(false);
		auth = await calendarAuth();
		if (auth === 'prompt') explain = true;
		else set(true);
	}
	async function proceed() {
		auth = await requestCalendar();
		set(true);
		read();
	}
</script>

<div class="wcal" data-testid="kalender" bind:this={box}>
	{#if !choice || explain}
		<PermissionCard icon={CalendarDays} focus={explain} title="Kalender einbeziehen?" text="{NATIVE_APP_NAME} sieht dann beim Planen, wann du belegt bist. Deine Termine bleiben auf dem iPhone." onproceed={proceed} onlater={() => set(false)} />
	{:else}
		<div class="card cal">
			<SettingRow title="Kalender einbeziehen" help="Zeigt beim Planen, wann du belegt bist. Deine Termine bleiben auf dem iPhone." checked={choice === 'on'} onchange={(e) => toggle(e.currentTarget.checked)} />
			{#if choice === 'on' && auth === 'denied'}
				<p role="status">{NATIVE_APP_NAME} darf deinen Kalender nicht lesen.</p>
				<button type="button" class="secondary" onclick={() => openSettings().catch(() => {})}>Einstellungen öffnen</button>
			{:else if choice === 'on' && failed}
				<p role="status">Der Kalender ließ sich nicht lesen.</p>
				<button type="button" class="secondary" onclick={read}>Erneut versuchen</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.wcal { margin-top: 14px; }
	.cal { display: grid; gap: 8px; padding-block: 4px; }
	.cal > :last-child:not(:first-child) { margin-bottom: 8px; }
	p { margin: 0; font-size: var(--fs-md); }
</style>
