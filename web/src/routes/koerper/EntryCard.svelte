<script>
	import OkText from '$lib/OkText.svelte';
	import { listIn, listOut, listFlip } from '$lib/motion';
	import Disclosure from '$lib/Disclosure.svelte';
	import { MEASURE, latest } from '$lib/body';
	import { fieldLabel, unitSuffix, moreLatest, MORE_ACTIVE_MAX } from '$lib/bodyMore';
	import { Badge } from '$lib/components/ui/badge';
	import { lastText } from '$lib/quick';
	import Dots from '$lib/Dots.svelte';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Eye from '@lucide/svelte/icons/eye';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Minus from '@lucide/svelte/icons/minus';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import { useBody } from './context.js';

	// Messwerte eintragen: heute schon eingetragen als eine Zeile, sonst das Formular mit Gewicht, Tag und weiteren Werten.
	const bd = useBody();
	const { checkField, chipDay, closeForm, entryText, fmt, hideField, openAdd, openForm, openPicker, recheck, save, showField, today, yesterday } = bd;
	const log = $derived(bd.log);
	const more = $derived(bd.more);
	const moreLocked = $derived(bd.moreLocked);
	const fDate = $derived(bd.fDate);
	const form = $derived(bd.form);
	const formDirty = $derived(bd.formDirty);
	const fFuture = $derived(bd.fFuture);
	const formBlock = $derived(bd.formBlock);
	const formMsg = $derived(bd.formMsg);
	const formErr = $derived(bd.formErr);
	const moreOpen = $derived(bd.moreOpen);
	const adjusting = $derived(bd.adjusting);
	const infoOpen = $derived(bd.infoOpen);
	const fields = $derived(bd.fields);
	const hidden = $derived(bd.hidden);
	const ownFull = $derived(bd.ownFull);
	const existing = $derived(bd.existing);
	const todayDay = $derived(bd.todayDay);
	const compact = $derived(bd.compact);
	const lastKg = $derived(bd.lastKg);
	const entryFx = $derived(bd.entryFx);
	const entryFlashDay = $derived(bd.entryFlashDay);
</script>

{#if compact}
	<section class="card entry todayrow" class:flash={entryFx} data-entered="">
		<PencilLine class="tico" aria-hidden="true" />
		<p class="ttext">Heute{' '}<b>{todayDay.std.kg != null ? `${fmt(todayDay.std.kg)}\u00a0kg` : entryText(todayDay)}</b></p>
		<button type="button" class="tl-textbtn" onclick={() => openForm(today())} aria-label="Ändern: heutiger Eintrag">Ändern</button>
		<button type="button" class="tl-textbtn addday" onclick={() => openForm(yesterday())} aria-label="Tag: anderen Tag eintragen"><Plus aria-hidden="true" />Tag</button>
	</section>
	{#if formMsg}<p class="mute small tmsg" role="status"><OkText text={formMsg.text} ok={formMsg.ok} saved ring={!entryFlashDay} /></p>{/if}
{:else}
<!-- Prüfung B5: Abschnittstitel über der Karte (Titeltreppe, Karten ohne Icon), nicht gleichlautend mit der Hauptaktion; „Maße“ würde versal zu „MASSE“ -->
<SectionTitle icon={PencilLine} title="Messwerte" />
<section class="card entry" aria-label="Messwerte eintragen">
	<form novalidate data-unsaved={formDirty ? '' : undefined} onfocusin={() => (bd.formOpen = true)} onsubmit={(e) => { e.preventDefault(); save(); }}>
		<div class="ehead">
			<span class="wlab"><label class="wlabel" for="f-kg">Gewicht</label><small class="wlast"><Dots text={lastText(lastKg, 'kg')} /></small></span>
			<span class="datechip" class:future={fFuture}>
				<CalendarDays aria-hidden="true" /><span>{chipDay(fDate)}</span><ChevronDown aria-hidden="true" />
				<input type="date" class="dateinput" bind:value={() => fDate, (v) => (bd.fDate = v)} max={today()} aria-label="Tag" onclick={openPicker} />
			</span>
		</div>
		{#if formBlock}<p class="fblock" id="fblock" class:bad={fFuture} data-testid="form-block">{formBlock}</p>{/if}
		<div class="wrow">
			<span class="kgfield">
				<input id="f-kg" inputmode="decimal" bind:value={form.kg} placeholder="Gewicht" aria-label="Gewicht in kg" aria-invalid={formErr?.key === 'kg' || undefined} aria-describedby={formErr?.key === 'kg' ? 'ferr' : formBlock ? 'fblock' : undefined} oninput={() => recheck(MEASURE.kg)} onblur={() => checkField(MEASURE.kg)} />
				<span class="kgunit" aria-hidden="true">kg</span>
			</span>
			<button class="primary" disabled={!!formBlock} aria-describedby={formBlock ? 'fblock' : undefined}>Eintragen</button>
		</div>
		{#if formErr?.key === 'kg'}<small id="ferr" class="perr" role="alert">{formErr.text}</small>{/if}
		<button type="button" class="tl-textbtn moretoggle" aria-expanded={moreOpen} aria-controls="more-fields" onclick={() => (bd.moreOpen = !moreOpen)}>
			{#if moreOpen}<Minus aria-hidden="true" />{:else}<Plus aria-hidden="true" />{/if}Körperfett, Umfänge und mehr
		</button>
		<div class="more" id="more-fields" hidden={!moreOpen}>
			{#if fields.length && !moreLocked}<div class="mtools"><button type="button" class="tl-textbtn" onclick={() => (bd.adjusting = !adjusting)}>{adjusting ? 'Fertig' : 'Felder anpassen'}</button></div>{/if}
			{#if fields.length}
				<div class="grid2">
					{#each fields as x (x.key)}
						{@const prev = x.own ? moreLatest(more, x.key) : latest(log, x.key)}
						<div class="fld">
							<div class="fhead">
								<span class="fname">
									<label for="f-{x.key}">{fieldLabel(x)}</label>
									{#if x.key === 'waist' && !x.own}<InfoButton small kind="info" title="So misst du die Taille" controls="waist-how" bind:open={infoOpen.waist} />{/if}
									{#if x.own}<Badge variant="secondary" class="h-6 w-fit">Eigener</Badge>{/if}
								</span>
								{#if adjusting && !moreLocked}<button type="button" class="rm" aria-label="{x.label} ausblenden" onclick={() => hideField(x)}><EyeOff aria-hidden="true" /></button>{/if}
							</div>
							<input id="f-{x.key}" inputmode="decimal" bind:value={form[x.key]} placeholder="optional" aria-invalid={formErr?.key === x.key || undefined} aria-describedby={formErr?.key === x.key ? 'ferr' : undefined} oninput={() => recheck(x)} onblur={() => checkField(x)} />
							{#if prev}<small class="flast">zuletzt {fmt(prev.value)}{unitSuffix(x.unit)}</small>{/if}
							{#if formErr?.key === x.key}<small id="ferr" class="perr" role="alert">{formErr.text}</small>{/if}
						</div>
					{/each}
				</div>
				<!-- über die ganze Breite: in der halben Spalte lief der Text über 9 bis 13 Zeilen (V-009) -->
				{#if infoOpen.waist && fields.some((x) => x.key === 'waist' && !x.own)}<p class="tl-bubble" id="waist-how"><b class="tl-bubble-title">So misst du die Taille</b>Mitte zwischen unterster Rippe und Beckenkamm, knapp über dem Bauchnabel. Normal ausatmen, dann messen. Alle Umfänge immer an derselben Stelle und zur gleichen Tageszeit.</p>{/if}
			{/if}
			{#if moreLocked}
				<p class="mute small">Eigene Messwerte sind verschlüsselt – erst auf diesem Gerät entsperren. Bis dahin lässt sich auch nichts ausblenden.</p>
			{:else}
				<button type="button" class="addm" onclick={openAdd} disabled={ownFull}><Plus aria-hidden="true" />Messwert hinzufügen</button>
				{#if ownFull}<p class="mute small">Höchstens {MORE_ACTIVE_MAX} eigene Messwerte – blende einen aus, um einen neuen anzulegen.</p>{/if}
			{/if}
			{#if hidden.length}
				<Disclosure class="hiddenm" summary="Ausgeblendete Messwerte ({hidden.length})" style="--dc-size: var(--fs-md)">
					<ul class="hlist">
						{#each hidden as x (x.key)}
							<li in:listIn out:listOut animate:listFlip>
								<span>{x.label}{#if x.own}{' '}<Badge variant="secondary" class="h-6 w-fit">Eigener</Badge>{/if}</span>
								<button type="button" class="show" onclick={() => showField(x)} disabled={x.own && ownFull} aria-label="Wieder zeigen: {x.label}"><Eye aria-hidden="true" />Wieder zeigen</button>
							</li>
						{/each}
					</ul>
					<p class="mute small">Ausblenden ändert nur dieses Formular. Werte bleiben im Verlauf, in den Einträgen und im CSV.</p>
				</Disclosure>
			{/if}
		</div>
		{#if existing}<p class="mute small">Für diesen Tag gibt es schon Werte ({entryText(existing)}). Neue Werte ersetzen sie, leere Felder bleiben.</p>{/if}
		{#if formMsg}<p class="mute small" role="status"><OkText text={formMsg.text} ok={formMsg.ok} saved /></p>{/if}
		{#if todayDay}<button type="button" class="tl-textbtn closeform" onclick={closeForm}>Abbrechen</button>{/if}
	</form>
</section>
{/if}

<style>
	section { margin-top: var(--section-gap); }

	.entry form { display: grid; gap: 12px; }
	.fblock { margin: 0; font-size: var(--fs-md); color: var(--foreground); }
	.fblock.bad { color: var(--destructive-ink, var(--destructive)); }
	.datechip.future { color: var(--destructive-ink, var(--destructive)); border-color: currentColor; }
	.flast { font-size: var(--fs-xs); color: var(--muted-foreground); }
	label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); min-width: 0; }
	.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.more .grid2 { margin-bottom: 8px; }
	.more[hidden] { display: none; }
	.small { font-size: var(--fs-sm); margin: 0; }
	/* Eintragen (N12, V8 b): Kopfzeile „Gewicht“ mit Datums-Chip, darunter Feld und Hauptaktion gleich hoch (--control-h-lg) */
	.ehead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.wlabel { display: block; font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.datechip {
		position: relative; display: inline-flex; align-items: center; gap: 6px; min-height: var(--touch); padding: 0 10px;
		border: 1px solid var(--control-border); border-radius: var(--chip-radius); background: var(--card); color: var(--foreground); font: 600 var(--fs-base)/1.2 var(--font-sans); white-space: nowrap;
	}
	.datechip :global(svg) { width: 18px; height: 18px; flex: none; color: var(--icon); }
	.datechip:has(.dateinput:focus-visible) { outline: 3px solid var(--ring); outline-offset: 2px; }
	/* Das echte Datumsfeld liegt unsichtbar über dem Chip: Tippen öffnet die Datumsauswahl des Systems */
	/* inset -1px: deckt auch den Rand des Chips ab, damit die Trefferfläche volle 44 px hat */
	.dateinput { position: absolute; inset: -1px; width: calc(100% + 2px); height: calc(100% + 2px); min-height: 0; padding: 0; border: 0; opacity: 0; cursor: pointer; font-size: 16px; }
	.wrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; }
	@media (min-width: 640px) { .wrow { grid-template-columns: minmax(0, 240px) auto; justify-content: start; } } /* drei Ziffern brauchen keine ganze Spalte */
	.kgfield { position: relative; display: block; min-width: 0; }
	.kgfield input { width: 100%; height: var(--control-h-lg); padding-right: 40px; font-weight: 600; color: var(--foreground); }
	.kgunit { position: absolute; right: 12px; top: 50%; translate: 0 -50%; color: var(--muted-foreground); font-size: var(--fs-lg); pointer-events: none; }
	.wrow .primary { height: var(--control-h-lg); min-height: var(--control-h-lg); padding: 0 18px; }
	.moretoggle { justify-self: start; color: var(--foreground); }
	.moretoggle :global(svg) { width: 18px; height: 18px; }
	/* heute eingetragen (V14 a, N17): eine Zeile statt des Formulars */
	.todayrow { position: relative; display: flex; align-items: center; gap: 4px; min-height: var(--row-min); padding: 4px 4px 4px var(--card-pad); }
	/* F3 b: Fläche einmal 1 s --success-soft, nur Deckkraft einer Ebene unter dem Inhalt */
	.todayrow.flash::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--success-soft); pointer-events: none; opacity: 0; animation: entry-flash 1s var(--ease-out) backwards; }
	.todayrow > * { position: relative; }
	@keyframes entry-flash { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { .todayrow.flash::before { animation: none; } }
	.todayrow :global(.tico) { width: 20px; height: 20px; color: var(--icon); flex: none; margin-right: 8px; }
	.ttext { flex: 1; min-width: 0; margin: 0; font-size: var(--fs-base); }
	.todayrow .tl-textbtn { flex: none; padding: 0 8px; }
	.addday { display: inline-flex; align-items: center; gap: 2px; }
	.addday :global(svg) { width: 16px; height: 16px; }
	.tmsg { margin-top: 8px; }
	.closeform { justify-self: start; }
	.wlab { display: grid; gap: 2px; min-width: 0; }
	.wlast { font-size: var(--fs-sm); color: var(--muted-foreground); }
	button :global(svg) { width: 18px; height: 18px; }
	.fld { display: grid; gap: 4px; min-width: 0; align-content: end; }
	/* Felder einer Zeile fluchten (N12): Name, Eingabe und Fehlertext je eine Zeile des Rasters (subgrid). Ein
	   zweizeiliger Name schiebt beide Eingaben gleich, ein Fehlertext wächst nur nach unten. */
	.grid2 { align-items: start; }
	.grid2 > .fld { grid-row: span 3; grid-template-rows: subgrid; row-gap: 0; }
	.grid2 > .fld > :first-child { align-self: end; margin-bottom: 4px; }
	.grid2 > .fld > .perr { margin-top: 4px; }
	.fhead { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px; min-height: 32px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	/* Name bricht an Leerzeichen um (nur ein überlanges Wort mitten drin), das Badge rutscht bei Bedarf in die nächste Zeile. */
	.fname { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; min-width: 0; }
	.fname label { display: block; min-width: 0; overflow-wrap: break-word; }
	.fname :global([data-slot='badge']) { flex: none; }
	.rm { flex: none; display: grid; place-items: center; width: 44px; height: 44px; min-height: 44px; margin: -6px -10px -6px -6px; padding: 0; border: 0; background: transparent; color: var(--muted-foreground); }
	.rm :global(svg) { width: 18px; height: 18px; }
	.fld input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	.addm { width: 100%; gap: 8px; margin-top: 4px; }
	.mtools { display: flex; justify-content: flex-end; margin: -4px 0 4px; }
	:global(details.hiddenm) { margin-top: 8px; }
	.hlist { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; }
	.hlist li { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; font-size: var(--fs-base); }
	.hlist li > span { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
	.show { flex: none; gap: 6px; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	/* Fehler sichtbar am Feld, nicht nur für Screenreader (wie RestrictionSheet, ItemSheet). */
	input[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
