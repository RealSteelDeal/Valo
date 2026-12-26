<script>
	import Dots from '$lib/Dots.svelte';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import BeltStatus from '$lib/BeltStatus.svelte';
	import HrImportSettings from '$lib/HrImportSettings.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Message from '$lib/Message.svelte';
	import { live } from '$lib/live.svelte.js';
	import { useSettings } from './context.js';

	// Akkordeon „Puls & Verbindungen“ der Einstellungen: Ruhe- und Maximalpuls, Pulsgurt, Apple Health, Puls-Import. Zustand und Abläufe kommen aus der Seite (context.js).
	const cfg = useSettings();
	const { choose, connectHealth, disconnectHealth, findBelt, forget, healthOk, hrOk, measureRest, profBlur, profChanged, profText, showErr, takeWeight, toBirthYear } = cfg;
	const pulsTeaser = $derived(cfg.pulsTeaser);
	const pulsFlags = $derived(cfg.pulsFlags);
	const acc = $derived(cfg.acc);
	const profFrom = $derived(cfg.profFrom);
	const profState = $derived(cfg.profState);
	const profLocked = $derived(cfg.profLocked);
	const profLockMsg = $derived(cfg.profLockMsg);
	const prof = $derived(cfg.prof);
	const profErr = $derived(cfg.profErr);
	const zones = $derived(cfg.zones);
	const measuring = $derived(cfg.measuring);
	const hrDev = $derived(cfg.hrDev);
	const scanning = $derived(cfg.scanning);
	const found = $derived(cfg.found);
	const hrMsg = $derived(cfg.hrMsg);
	const hrDenied = $derived(cfg.hrDenied);
	const healthOn = $derived(cfg.healthOn);
	const weightHint = $derived(cfg.weightHint);
	const healthMsg = $derived(cfg.healthMsg);


</script>

<Disclosure variant="teaser" id="puls" level={3} icon={HeartPulse} title="Puls & Verbindungen" teaser={pulsTeaser} flags={pulsFlags} bind:open={acc.puls}>
	<div class="profile hrprof" data-unsaved={profFrom === 'hr' && (profState === 'speichert' || profState === 'ungültig') ? '' : undefined}>
		<p class="mute intro">Für den Ausdauer-Puls in der Einheit. Der Bereich ist eine Orientierung, entscheidend ist der Sprechtest.</p>
		{#if profLocked}
			<LockedNote text="Ruhepuls und HFmax stehen im verschlüsselten Körperprofil, das auf diesem Gerät noch gesperrt ist." />
			{#if profLockMsg && profFrom === 'hr'}<Message kind="error" text={profLockMsg} />{/if}
		{:else}
		<div class="pgrid two">
			<label>Ruhepuls (/min) <input id="hr-rest" inputmode="numeric" bind:value={prof.hr_rest} oninput={() => profChanged('hr')} onblur={() => profBlur('hr_rest')} aria-invalid={!!showErr('hr_rest')} placeholder="optional" />{#if showErr('hr_rest')}<small class="perr">{profErr.hr_rest}</small>{/if}</label>
			<label>Maximalpuls (HFmax, /min) <input id="hr-max" inputmode="numeric" bind:value={prof.hr_max} oninput={() => profChanged('hr')} onblur={() => profBlur('hr_max')} aria-invalid={!!showErr('hr_max')} placeholder={zones && !prof.hr_max ? `≈ ${zones.max}` : 'optional'} />{#if showErr('hr_max')}<small class="perr">{profErr.hr_max}</small>{/if}</label>
		</div>
		<p class="save" aria-live="polite"><OkText text={profFrom === 'hr' ? profText(profState) : ''} ok={profState === 'gespeichert'} saved /></p>
		{#if zones}
			<p class="need" role="status"><span>Ausdauer-Puls <b>{zones.z2[0]}–{zones.z2[1]} /min</b></span><small><Dots parts={[`HFmax\u00a0${zones.max}`, zones.source, zones.rest ? `Ruhepuls\u00a0${zones.rest}` : '', `nach ${zones.method}`]} /></small></p>
		{:else}
			<p class="mute">Für den Ausdauer-Puls fehlt dein Geburtsjahr. Kennst du deinen Maximalpuls, trag ihn oben ein.</p>
			<button type="button" class="tl-textbtn tobirth" onclick={toBirthYear}>Geburtsjahr im Körperprofil eintragen</button>
		{/if}
		<Disclosure summary="Wie wird der Ausdauer-Puls berechnet?">
			<ul class="method">
				<li><b>HFmax</b> geschätzt nach Tanaka (2001): 208 − 0,7 × Alter. Einzelne Menschen weichen um etwa ±11 Schläge ab. Misst der Gurt in einer Einheit mehr (Mittel über 5&nbsp;s, damit Ausreißer nicht zählen), gilt der gemessene Wert. Eine eigene Angabe, etwa aus einem Belastungstest, hat Vorrang.</li>
				<li><b>Ausdauer-Puls</b> = moderater Bereich nach ACSM: mit Ruhepuls 40–59&nbsp;% der Herzfrequenzreserve (Karvonen), sonst 64–76&nbsp;% der HFmax. Diese Prozentwerte stammen aus Sekundärquellen und sind nicht am Original geprüft.</li>
				<li><b>Ruhepuls</b> morgens nach dem Aufwachen messen – oder mit dem Gurt: 2 Minuten ruhig sitzen, die App nimmt das niedrigste 30-Sekunden-Mittel.</li>
				<li><b>Sprechtest:</b> Im Ausdauer-Puls kannst du in ganzen Sätzen sprechen, aber nicht singen. Passt das nicht zum Bereich, gilt dein Gefühl.</li>
			</ul>
		</Disclosure>
		{/if}
		{#if hrOk}
			<div class="belt" id="pulsgurt">
				<h4 class="tl-group-label">Pulsgurt</h4>
				{#if measuring}
					{#if measuring.since}
						<p role="status"><b>Ruhig sitzen …</b> noch {measuring.left}&nbsp;s · {measuring.bpm ?? '–'} /min</p>
					{:else}
						<p class="mute">Die 2 Minuten beginnen mit dem ersten Messwert.</p>
						<BeltStatus status={measuring.state} />
					{/if}
					<button onclick={() => cfg.stopMeasure?.(false)}>Abbrechen</button>
				{:else if hrDev}
					<p class="on"><span class="dot" aria-hidden="true"></span>{hrDev.name}</p>
					<div class="row-btns">
						<button onclick={measureRest} disabled={!!live.s || profLocked}>Ruhepuls messen</button>
						<button onclick={forget}>Gurt entfernen</button>
					</div>
					{#if live.s}<p class="mute">Erst die laufende Einheit beenden.</p>
					{:else if profLocked}<p class="mute">Ruhepuls messen geht erst nach dem Entsperren: Er steht im verschlüsselten Körperprofil.</p>{/if}
				{:else}
					<p class="mute">Brustgurt mit Bluetooth (z.&nbsp;B. Polar H10): Puls über die ganze Einheit, auch bei gesperrtem Bildschirm.</p>
					<button class="wide" onclick={findBelt} disabled={scanning}>{scanning ? 'Suche läuft …' : 'Pulsgurt koppeln'}</button>
					{#if found?.length}
						<ul class="found">
							{#each found as d (d.id)}<li><button onclick={() => choose(d)}>{d.name}</button></li>{/each}
						</ul>
					{/if}
				{/if}
				{#if hrMsg}<Message class="msg" text={hrMsg} />{/if}
				{#if hrDenied}<BeltStatus status="unauthorized" />{/if}
			</div>
		{/if}
		<HrImportSettings onstate={(v) => (cfg.hri = v)} />
		{#if healthOk}
			<div class="belt health">
				<h4 class="tl-group-label">Apple Health</h4>
				{#if healthOn}
					<p class="on"><span class="dot" aria-hidden="true"></span>Verbunden</p>
					<p class="mute">Gespeicherte Einheiten kommen als Workout mit Dauer und geschätzten aktiven kcal in Health, mit Gurt auch mit Pulsverlauf. Spätere Änderungen oder Löschen hier erreichen Health nicht.</p>
					{#if weightHint}
						<p role="status">Health: <b>{String(weightHint.kg).replace('.', ',')}&nbsp;kg</b> vom {weightHint.date.toLocaleDateString('de-AT')} · Profil: {prof.weight_kg || '–'}&nbsp;kg</p>
						<button onclick={takeWeight}>Gewicht übernehmen</button>
					{/if}
					<button onclick={disconnectHealth}>Health trennen</button>
				{:else}
					<p>Einheiten nach dem Speichern als Workout in Health eintragen (Trainings- und Bewegungsring) und das Gewicht aus Health fürs Profil vorschlagen.</p>
					<button class="wide" onclick={connectHealth}>Mit Health verbinden</button>
				{/if}
				{#if healthMsg}<Message class="msg" text={healthMsg} />{/if}
			</div>
		{/if}
	</div>
</Disclosure>

<style>
	.intro { margin: 0; font-size: var(--fs-md); }
	.on { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); }
	.row-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.wide { width: 100%; }
	.tobirth { justify-self: start; }
	.profile { display: grid; gap: 12px; }
	.pgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pgrid.two { grid-template-columns: 1fr 1fr; }
	.belt { display: grid; gap: 10px; border-top: 1px solid var(--border); padding-top: 12px; }
	.belt p, .belt h4 { margin: 0; }
	.found { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.found button { width: 100%; min-height: 48px; text-align: left; }
	.pgrid label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); align-content: start; }
	.pgrid input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	.profile .save { margin: 0; min-height: 0; }
	.need { display: flex; flex-wrap: wrap; gap: 2px 6px; margin: 0; background: var(--muted); border-radius: var(--radius-control); padding: 10px 12px; font-size: var(--fs-base); }
	.need span { white-space: nowrap; }
	.need small { flex-basis: 100%; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.method { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: var(--fs-md); }
	.save { min-height: 22px; margin: 0 2px; font-size: var(--fs-md); color: var(--muted-foreground); }
	@media (max-width: 379px) { .row-btns { grid-template-columns: 1fr; } }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
