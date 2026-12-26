<script>
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import User from '@lucide/svelte/icons/user';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import { goto } from '$app/navigation';
	import { useSettings } from './context.js';

	// Akkordeon „Körperprofil“ der Einstellungen: Geschlecht, Geburtsjahr, Größe, Gewicht, Aktivität im Alltag. Zustand und Abläufe kommen aus der Seite (context.js).
	const cfg = useSettings();
	const { fmtK, profBlur, profChanged, profText, SEX, showErr } = cfg;
	const profTeaser = $derived(cfg.profTeaser);
	const profFlags = $derived(cfg.profFlags);
	const acc = $derived(cfg.acc);
	const profLocked = $derived(cfg.profLocked);
	const profLockMsg = $derived(cfg.profLockMsg);
	const profFrom = $derived(cfg.profFrom);
	const profState = $derived(cfg.profState);
	const prof = $derived(cfg.prof);
	const profErr = $derived(cfg.profErr);
	const weightNow = $derived(cfg.weightNow);
	const need = $derived(cfg.need);


</script>

<Disclosure variant="teaser" id="koerperprofil" level={3} icon={User} title="Körperprofil" teaser={profTeaser} flags={profFlags} bind:open={acc.koerperprofil}>
	{#if profLocked}
		<LockedNote text="Dein Körperprofil ist verschlüsselt und auf diesem Gerät noch gesperrt." />
		{#if profLockMsg && profFrom === 'body'}<Message kind="error" text={profLockMsg} />{/if}
	{:else}
	<div class="profile" data-unsaved={profState === 'speichert' || profState === 'ungültig' ? '' : undefined}>
		<p class="mute intro">Für Grundumsatz, Kalorien und BMI. Bleibt an deinem Konto, alle Geräte rechnen gleich. Gewicht und Körperfett stehen auch im Tab „Körper“.</p>
		<div class="field">
			<span>Geschlecht</span>
			<Segment options={SEX} value={prof.sex || ''} label="Geschlecht" onchange={(v) => { prof.sex = v; profChanged(); }} />
		</div>
		<div class="pgrid">
			<label>Geburtsjahr <input id="birth-year" inputmode="numeric" bind:value={prof.birth_year} oninput={() => profChanged()} onblur={() => profBlur('birth_year')} aria-invalid={!!showErr('birth_year')} placeholder="z.&nbsp;B. 1985" />{#if showErr('birth_year')}<small class="perr">{profErr.birth_year}</small>{/if}</label>
			<label>Körperfett (%) <input id="body-fat" inputmode="decimal" bind:value={prof.body_fat_pct} oninput={() => profChanged()} onblur={() => profBlur('body_fat_pct')} aria-invalid={!!showErr('body_fat_pct')} placeholder="optional" />{#if showErr('body_fat_pct')}<small class="perr">{profErr.body_fat_pct}</small>{/if}</label>
			<label>Größe (cm) <input id="height-cm" inputmode="numeric" bind:value={prof.height_cm} oninput={() => profChanged()} onblur={() => profBlur('height_cm')} aria-invalid={!!showErr('height_cm')} placeholder="optional" />{#if showErr('height_cm')}<small class="perr">{profErr.height_cm}</small>{/if}</label>
		</div>
		<!-- L-Z02: Gewicht hat einen Ort zum Eintragen (Tab Körper); hier nur der Wert -->
		<div class="wshow" data-weight-shown>
			<span>Gewicht</span>
			<b>{weightNow || 'Noch nicht eingetragen'}</b>
			<button type="button" class="tl-textbtn" onclick={() => goto('/koerper')}>Neues Gewicht eintragen</button>
		</div>
		<p class="save" aria-live="polite"><OkText text={profFrom === 'body' ? profText(profState) : ''} ok={profState === 'gespeichert'} saved /></p>
		{#if need}
			<p class="need" role="status"><span>Grundumsatz <b>≈ {fmtK(need.bmr)}&nbsp;kcal</b></span><span class="sr-only">{' · '}</span><span>Alltag ohne Einheiten <b>{fmtK(need.low)}–{fmtK(need.high)}&nbsp;kcal</b></span></p>
		{:else}
			<p class="mute">Geschlecht, Geburtsjahr und Gewicht eintragen, dann rechnet die App Grundumsatz und die kcal deiner Einheiten.</p>
		{/if}
		<Disclosure summary="Wie wird gerechnet?">
			<ul class="method">
				<li><b>Grundumsatz</b> nach Schofield aus Geschlecht, Alter und Gewicht (FAO/WHO/UNU 2004, Tabelle 5.2), mit dem dort angegebenen Standardfehler{#if need}{' '}(± {need.see}&nbsp;kcal je Tag){/if}.</li>
				<li><b>Alltag ohne Einheiten:</b> Grundumsatz × 1,40–1,53 – Untergrenze „sitzend/leicht aktiv“ (Tabelle 5.3) bis zum FAO-Beispiel Büroarbeit (Tabelle 5.1). An Tagen mit Einheit kommen die aktiven kcal der Einheit dazu.</li>
				<li><b>Einheiten und Aktivitäten:</b> MET-Werte des 2024 Adult Compendium je Aktivität und Intensität (Watt, km/h, Steigung). Angezeigt werden <b>aktive</b> kcal: Brutto minus dein Grundumsatz in derselben Zeit. Ohne Intensitätsangabe wird ein Bereich gezeigt. Liegt dein Tempo oder deine Wattzahl zwischen zwei Einträgen, nimmt die App den niedrigeren; Steigung auf dem Laufband rechnet sie wie Bergaufgehen. Diese Zuordnung ist von der App festgelegt.</li>
				<li><b>Körperfett</b> wird gespeichert, fließt aber noch nicht ein: Die dafür nötige Formel (fettfreie Masse) ist noch nicht am Original geprüft.</li>
				<li>Alle Werte sind Schätzungen. Auch Sportuhren liegen in Vergleichsstudien oft deutlich daneben, meist zu hoch.</li>
			</ul>
		</Disclosure>
	</div>
	{/if}
</Disclosure>

<style>
	.intro { margin: 0; font-size: var(--fs-md); }
	.profile { display: grid; gap: 12px; }
	.profile .field { display: grid; gap: 6px; font-size: var(--fs-base); }
	.pgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pgrid label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); align-content: start; }
	.pgrid input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	.wshow { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.wshow b { color: var(--foreground); font-size: var(--fs-base); }
	.wshow .tl-textbtn { margin-left: auto; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	.profile .save { margin: 0; min-height: 0; }
	.need { display: flex; flex-wrap: wrap; gap: 2px 6px; margin: 0; background: var(--muted); border-radius: var(--radius-control); padding: 10px 12px; font-size: var(--fs-base); }
	.need span { white-space: nowrap; }
	.method { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: var(--fs-md); }
	.save { min-height: 22px; margin: 0 2px; font-size: var(--fs-md); color: var(--muted-foreground); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
