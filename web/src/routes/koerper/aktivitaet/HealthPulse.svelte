<script>
	import { tick } from 'svelte';
	import Activity from '@lucide/svelte/icons/activity';
	import Message from '$lib/Message.svelte';
	import PermissionCard from '$lib/PermissionCard.svelte';
	import { NATIVE_APP_NAME } from '$lib/brand';
	import { averagePulse, pulseNeedsConsent, TOO_LITTLE_PULSE } from '$lib/health';
	import { serverDate } from '$lib/dates.js';
	import { failReason } from '$lib/safeSend';
	import { keepRange } from '$lib/format.js';

	// „Aus Health holen“ neben dem Feld „Ø Puls“ (iPhone-App, nur mit verbundenem Health): liest den Puls für die Zeit im
	// Formular und trägt den Durchschnitt ein. Gespeichert wird erst mit „Speichern“, der Wert bleibt änderbar.
	// `timeError` nennt, was an Startzeit oder Dauer nicht stimmt; dann gibt es keinen Zeitraum zum Lesen.
	let { started, minutes, timeError = '', value = $bindable() } = $props();
	let button = $state();
	let busy = $state(false);
	let explain = $state(false);
	let filled = $state(null); // { value, started, minutes, text }: gilt nur, solange der Wert im Feld steht
	let problem = $state('');

	const note = $derived(!filled || filled.value !== value ? '' : filled.started === started && filled.minutes === minutes ? filled.text : 'Zeit geändert. Den Puls noch einmal holen.');

	const time = (ms) => new Date(ms).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });

	async function run(read) {
		problem = '';
		filled = null;
		if (timeError) { problem = timeError; return; }
		busy = true;
		try { await read(); } catch (e) { problem = `Puls nicht geholt: ${failReason(e)}`; } finally { busy = false; }
	}
	const ask = () => run(async () => {
		if (await pulseNeedsConsent()) explain = true;
		else await fetchPulse();
	});
	async function fetchPulse() {
		const span = { started, minutes };
		const start = +serverDate(started);
		const end = start + minutes * 60000;
		const before = value;
		const avg = await averagePulse(start, end);
		if (value !== before) return; // inzwischen selbst eingetippt
		if (!avg) { problem = TOO_LITTLE_PULSE; return; }
		value = String(avg);
		filled = { ...span, value, text: `Aus Health für ${keepRange(`${time(start)}–${time(end)}`)}` };
	}
	async function closeCard() {
		explain = false;
		await tick();
		button?.focus();
	}
	async function proceed() {
		await closeCard();
		await run(fetchPulse);
	}
</script>

<button type="button" class="get" bind:this={button} aria-disabled={busy} onclick={() => !busy && ask()}>{busy ? 'Wird geholt …' : 'Aus Health holen'}</button>
{#if explain}
	<div class="hprow"><PermissionCard icon={Activity} title="Puls aus Health lesen" text="Beim ersten Mal fragt iOS, ob {NATIVE_APP_NAME} die Herzfrequenz lesen darf. Gelesen wird nur die Zeit dieser Aktivität, gespeichert nur der Durchschnitt." onproceed={proceed} onlater={closeCard} /></div>
{/if}
{#if problem}<Message class="hprow" text={problem} />{:else if note}<Message class="hprow" text={note} />{/if}

<style>
	.get { align-self: end; min-height: var(--control-h); padding-inline: 8px; }
	.hprow, :global(.tl-msg.hprow) { grid-column: 1 / -1; }
</style>
