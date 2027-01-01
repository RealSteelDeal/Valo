<script>
	// Einstellungen → „Körper und Puls“: Körperprofil (Geschlecht, Geburtsjahr, Größe, Körperfett) und die Angaben für den
	// Ausdauer-Puls. Speichert je Feld von selbst (profileForm.svelte.js); Gewicht wird nur im Tab „Körper“ eingetragen.
	import UnitField from '$lib/UnitField.svelte';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import Dots from '$lib/Dots.svelte';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import { profileForm, profileStateText } from '$lib/profileForm.svelte.js';
	import { profileValues, unsavedFieldsText, weightShown } from '$lib/profile';
	import { dailyNeed } from '$lib/energy';
	import { bodyLog } from '$lib/body';
	import { seenMax, rememberSeenMax, hrZones } from '$lib/hr';

	// wie im Onboarding mit „Keine Angabe“ (K29)
	const SEX = [{ key: 'm', label: 'Mann' }, { key: 'f', label: 'Frau' }, { key: '', label: 'Keine Angabe', neutral: true }];
	const form = profileForm();
	let bodyV = $state([]);
	const weightNow = $derived(weightShown(form.saved, bodyV));
	const need = $derived(Object.keys(form.err).length ? null : dailyNeed(profileValues(form.prof)));
	const fmtK = (v) => (Math.round(v / 10) * 10).toLocaleString('de-AT'); // Schätzung: auf 10 gerundet (K-020)
	let seen = $state(seenMax());
	const zones = $derived(form.err.birth_year || form.err.hr_rest || form.err.hr_max ? null : hrZones(profileValues(form.prof), seen));

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		pb.collection('sessions').getList(1, 1, { sort: '-hr_max', fields: 'hr_max' })
			.then((r) => { rememberSeenMax(r.items[0]?.hr_max); seen = seenMax(); })
			.catch(() => {});
		const unBody = bodyLog.on((v, st) => (bodyV = st?.locked ? [] : v));
		if (!bodyLog.locked?.()) bodyV = bodyLog.get();
		return unBody;
	});
</script>

<main>
	<PageHeader title="Körper und Puls" back="/einstellungen" />

	{#if form.locked}
		<div class="locked">
			<LockedNote main text="Dein Körperprofil ist verschlüsselt und auf diesem Gerät noch gesperrt." />
			{#if form.lockMsg}<Message kind="error" text={form.lockMsg} />{/if}
		</div>
	{:else}
	<h2 class="tl-group-label">Körper</h2>
	<div class="card tl-set" id="koerperprofil" data-unsaved={form.unsaved && form.from === 'body' ? '' : undefined}>
		<div class="field">
			<span>Geschlecht</span>
			<Segment options={SEX} value={form.prof.sex || ''} label="Geschlecht" fit onchange={(v) => { form.prof.sex = v; form.changed(); }} />
		</div>
		<div class="pgrid">
			<label>Geburtsjahr <input id="birth-year" inputmode="numeric" bind:value={form.prof.birth_year} oninput={() => form.changed()} onblur={() => form.blur('birth_year')} aria-invalid={!!form.shown('birth_year')} placeholder="z.&nbsp;B. 1985" />{#if form.shown('birth_year')}<small class="perr">{form.err.birth_year}</small>{/if}</label>
			<label>Körperfett <UnitField label="Körperfett" unit="%" id="body-fat" bind:value={form.prof.body_fat_pct} oninput={() => form.changed()} onblur={() => form.blur('body_fat_pct')} aria-invalid={!!form.shown('body_fat_pct')} placeholder="z.&nbsp;B. 20" />{#if form.shown('body_fat_pct')}<small class="perr">{form.err.body_fat_pct}</small>{/if}</label>
			<label>Größe <UnitField label="Größe" unit="cm" mode="numeric" id="height-cm" bind:value={form.prof.height_cm} oninput={() => form.changed()} onblur={() => form.blur('height_cm')} aria-invalid={!!form.shown('height_cm')} placeholder="z.&nbsp;B. 178" />{#if form.shown('height_cm')}<small class="perr">{form.err.height_cm}</small>{/if}</label>
		</div>
		<!-- L-Z02: Gewicht hat einen Ort zum Eintragen (Tab Körper); hier nur der Wert -->
		<div class="wshow" data-weight-shown>
			<span>Gewicht</span>
			<b>{weightNow || 'Noch nicht eingetragen'}</b>
			<button type="button" class="tl-textbtn" onclick={() => goto('/koerper')}>Neues Gewicht eintragen</button>
		</div>
		<p class="save" aria-live="polite"><OkText text={form.from === 'body' ? profileStateText(form.state) : ''} ok={form.state === 'gespeichert'} saved /></p>
		{#if need}
			<p class="need" role="status"><span>Grundumsatz <b>ca. {fmtK(need.bmr)}&nbsp;kcal</b> am Tag</span><span class="sr-only">{' · '}</span><span>Alltag ohne Einheiten <b>{fmtK(need.low)}–{fmtK(need.high)}&nbsp;kcal</b> am Tag</span></p>
		{:else}
			<p class="mute">Geschlecht, Geburtsjahr und Gewicht eintragen, dann rechnet die App Grundumsatz und die kcal deiner Einheiten.</p>
		{/if}
		<Disclosure summary="Wie wird gerechnet?">
			<p class="mute">Für Grundumsatz, Kalorien und BMI. Die Angaben bleiben an deinem Konto, alle Geräte rechnen gleich.</p>
			<ul class="method">
				<li><b>Grundumsatz</b> nach Schofield aus Geschlecht, Alter und Gewicht (FAO/WHO/UNU 2004, Tabelle 5.2), mit dem dort angegebenen Standardfehler{#if need}{' '}(± {need.see}&nbsp;kcal je Tag){/if}.</li>
				<li><b>Alltag ohne Einheiten:</b> Grundumsatz × 1,40–1,53 – Untergrenze „sitzend/leicht aktiv“ (Tabelle 5.3) bis zum FAO-Beispiel Büroarbeit (Tabelle 5.1). An Tagen mit Einheit kommen die aktiven kcal der Einheit dazu.</li>
				<li><b>Einheiten und Aktivitäten:</b> MET-Werte des 2024 Adult Compendium je Aktivität und Intensität (Watt, km/h, Steigung). Angezeigt werden <b>aktive</b> kcal: Brutto minus dein Grundumsatz in derselben Zeit. Angezeigt wird immer ein Bereich, ohne Angabe der Intensität ist er breiter. Liegt dein Tempo oder deine Wattzahl zwischen zwei Einträgen, nimmt die App den niedrigeren; Steigung auf dem Laufband rechnet sie wie Bergaufgehen. Diese Zuordnung ist von der App festgelegt.</li>
				<li><b>Körperfett</b> wird gespeichert, fließt aber noch nicht ein: Die dafür nötige Formel (fettfreie Masse) ist noch nicht am Original geprüft.</li>
				<li>Alle Werte sind Schätzungen. Auch Sportuhren liegen in Vergleichsstudien oft deutlich daneben, meist zu hoch.</li>
			</ul>
		</Disclosure>
	</div>

	<h2 class="tl-group-label">Puls</h2>
	<div class="card tl-set" id="ausdauer-puls" data-unsaved={form.unsaved && form.from === 'hr' ? '' : undefined}>
		<div class="pgrid two">
			<label>Ruhepuls <UnitField label="Ruhepuls" unit="/min" mode="numeric" id="hr-rest" bind:value={form.prof.hr_rest} oninput={() => form.changed('hr')} onblur={() => form.blur('hr_rest')} aria-invalid={!!form.shown('hr_rest')} placeholder="z.&nbsp;B. 60" />{#if form.shown('hr_rest')}<small class="perr">{form.err.hr_rest}</small>{/if}</label>
			<label>Maximalpuls (HFmax) <UnitField label="Maximalpuls (HFmax)" unit="/min" mode="numeric" id="hr-max" bind:value={form.prof.hr_max} oninput={() => form.changed('hr')} onblur={() => form.blur('hr_max')} aria-invalid={!!form.shown('hr_max')} placeholder={zones && !form.prof.hr_max ? `ca.\u00a0${zones.max}` : 'z.\u00a0B. 185'} />{#if form.shown('hr_max')}<small class="perr">{form.err.hr_max}</small>{/if}</label>
		</div>
		<p class="save" aria-live="polite"><OkText text={form.from === 'hr' ? profileStateText(form.state) : ''} ok={form.state === 'gespeichert'} saved /></p>
		{#if zones}
			<p class="need" role="status"><span>Ausdauer-Puls <b>{zones.z2[0]}–{zones.z2[1]}&nbsp;/min</b></span><small><Dots parts={[`HFmax\u00a0${zones.max}`, zones.source, zones.rest ? `Ruhepuls\u00a0${zones.rest}` : '', `nach ${zones.method}`]} /></small></p>
		{:else}
			<p class="mute">Für den Ausdauer-Puls fehlt dein Geburtsjahr. Kennst du deinen Maximalpuls, trag ihn oben ein.</p>
		{/if}
		<Disclosure summary="Wie wird der Ausdauer-Puls berechnet?">
			<p class="mute">Der Bereich gilt in der Einheit als Orientierung, entscheidend ist der Sprechtest.</p>
			<ul class="method">
				<li><b>HFmax</b> geschätzt nach Tanaka (2001): 208 − 0,7 × Alter. Einzelne Menschen weichen um etwa ±11 Schläge ab. Misst der Gurt in einer Einheit mehr (Mittel über 5&nbsp;s, damit Ausreißer nicht zählen), gilt der gemessene Wert. Eine eigene Angabe, etwa aus einem Belastungstest, hat Vorrang.</li>
				<li><b>Ausdauer-Puls</b> = moderater Bereich nach ACSM: mit Ruhepuls 40–59&nbsp;% der Herzfrequenzreserve (Karvonen), sonst 64–76&nbsp;% der HFmax. Diese Prozentwerte stammen aus Sekundärquellen und sind nicht am Original geprüft.</li>
				<li><b>Ruhepuls</b> morgens nach dem Aufwachen messen – oder mit dem Gurt: 2 Minuten ruhig sitzen, die App nimmt das niedrigste 30-Sekunden-Mittel.</li>
				<li><b>Sprechtest:</b> Im Ausdauer-Puls kannst du in ganzen Sätzen sprechen, aber nicht singen. Passt das nicht zum Bereich, gilt dein Gefühl.</li>
			</ul>
		</Disclosure>
	</div>
	{/if}
</main>

<ConfirmSheet open={form.guard.open} title="Eingabe verwerfen?" text={unsavedFieldsText(form.err)} confirmLabel="Eingabe verwerfen" cancelLabel="Korrigieren" onconfirm={form.guard.confirm} onclose={form.fix} />

<style>
	.field { display: grid; gap: 6px; font-size: var(--fs-base); }
	.pgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 8px; }
	/* Beschriftung, Feld, Fehler je in einer gemeinsamen Zeile: bricht eine Beschriftung um, bleiben die Felder auf einer Höhe */
	.pgrid label { display: grid; grid-row: span 3; grid-template-rows: subgrid; font-size: var(--fs-sm); color: var(--muted-foreground); align-content: start; }
	.pgrid input { width: 100%; font-weight: 600; color: var(--foreground); }
	.pgrid input::placeholder { font-weight: 400; }
	.wshow { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.wshow b { color: var(--foreground); font-size: var(--fs-base); }
	.wshow .tl-textbtn { margin-left: auto; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	.need { display: grid; gap: 2px; background: var(--muted); border-radius: var(--radius-control); padding: 10px 12px; font-size: var(--fs-base); }
	.need small { flex-basis: 100%; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.method { margin: 6px 0 0; padding-left: 20px; display: grid; gap: 6px; font-size: var(--fs-md); }
	.save { font-size: var(--fs-md); color: var(--muted-foreground); }
	.save:empty { display: none; }
	.locked { margin-top: var(--section-gap); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
