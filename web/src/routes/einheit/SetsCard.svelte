<script>
	import RirPicker from '$lib/RirPicker.svelte';
	import WarmupRow from '$lib/WarmupRow.svelte';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import TrendingDown from '@lucide/svelte/icons/trending-down';
	import Trophy from '@lucide/svelte/icons/trophy';
	import TipLine from '$lib/TipLine.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Check from '@lucide/svelte/icons/check';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import Timer from '@lucide/svelte/icons/timer';
	import { isWork } from '$lib/sets';
	import { live, persist } from '$lib/live.svelte.js';
	import { formatSet } from '$lib/exercises';
	import { RIR_ASK, lastLabel, lastHint } from '$lib/cardline';
	import { dropLabel } from '$lib/loadRef.js';
	import { useSession } from './context.js';
	import StepperCol from './StepperCol.svelte';

	// Karte einer Kraftübung am Schritt: Regler für Gewicht und Wiederholungen bzw. Sekunden, Aufwärmsätze, Satzkacheln,
	// „+ Satz“ und die eine Hinweiszeile darunter (Letztes Mal, Steigerung, Reserve-Frage, Tipp).
	// Zustand und Abläufe kommen aus der Seite (context.js).
	let { it } = $props();
	const e = useSession();
	const { addKg, addSet, applyHint, askable, dropLine, exByKey, fmt, hintFor, hintTaken, hintTitle, hintValue, hintWhy, isDone, last, lineOf, openHistory, pickRir, previewOf, removeAdded, removeWarmups, setAria, setCount, setsOf, shiftNote, sollText, step, tapSet, tapWarm, tileText, toggleWatch, warmOf } = e;
	const s = $derived(live.s);
	const now = $derived(e.now);
	const recordMarks = $derived(e.recordMarks);
	const nextUp = $derived(e.nextUp);
	const rirInRest = $derived(e.rirInRest);
	const rirAsk = $derived(e.rirAsk);
	const whyOpen = $derived(e.whyOpen);
	const lineTip = $derived(e.lineTip);
	const notes = $derived(e.notes);

	const more = $derived(setsOf(it).filter(Boolean).length >= it.sets);
	const preview = $derived(previewOf(it));
	const sn = $derived(shiftNote(it));
	const line = $derived(lineOf(it));
</script>

{#if !isDone(it) && s.inputs[it.key]}
	{@const inp = s.inputs[it.key]}
	{#if it.tracking === 'time'}
		<!-- Wie die Kraftkarte (Prüfung 18. 12. 2026, E2): Regler nebeneinander, Beschriftung darunter, Stoppuhr und „+ Gewicht“ wie „+ Satz“ -->
		<div class="steppers" class:one={!inp.addKg}>
			<StepperCol field inputmode="numeric" bind:value={inp.sec} onchange={persist} aria-label="Sekunden {it.name}" minus="Sekunden {it.name} weniger" plus="Sekunden {it.name} mehr" onstep={(d) => step(it, 'sec', d)} cap="Sekunden" />
			{#if inp.addKg}
				<StepperCol field inputmode="decimal" placeholder="0" bind:value={inp.kg} onchange={persist} aria-label="Zusatzgewicht {it.name}" aria-describedby="ll-{it.id}" minus="Zusatzgewicht {it.name} weniger" plus="Zusatzgewicht {it.name} mehr" onstep={(d) => step(it, 'kg', d)} cap={dropLabel(exByKey[it.key] ?? it, it.tracking)} capId="ll-{it.id}" />
			{/if}
		</div>
		<div class="addrow timerow">
			<button class="addset watch" class:running={!!inp.watch} aria-pressed={!!inp.watch} onclick={() => toggleWatch(it)} aria-label={inp.watch ? `${fmt((now - inp.watch) / 1000)} · Stopp: Stoppuhr ${it.name} stoppen und übernehmen` : `Start: Stoppuhr ${it.name}`}>
				<Timer aria-hidden="true" />{inp.watch ? `${fmt((now - inp.watch) / 1000)} · Stopp` : 'Start'}
			</button>
			{#if !inp.addKg}<button class="addset" onclick={() => addKg(it)}><Plus aria-hidden="true" />Gewicht</button>{/if}
		</div>
	{:else}
		<!-- Ruhige Karte (18. 12. 2026): Regler nebeneinander, Beschriftung mit Bezug und Einheit darunter (L-E05) -->
		{@const cap = it.tracking === 'bodyweight' ? '' : dropLabel(exByKey[it.key] ?? it, it.tracking)}
		<div class="steppers" class:one={it.tracking === 'bodyweight'}>
			{#if it.tracking !== 'bodyweight'}
				<StepperCol field inputmode="decimal" placeholder="0" bind:value={inp.kg} onchange={persist} aria-label="Gewicht {it.name}" aria-describedby="ll-{it.id}" minus="Gewicht {it.name} weniger" plus="Gewicht {it.name} mehr" onstep={(d) => step(it, 'kg', d)} cap={cap} capId="ll-{it.id}" />
			{/if}
			<StepperCol field inputmode="numeric" bind:value={inp.reps} onchange={persist} aria-label="Wiederholungen {it.name}" minus="Wiederholungen {it.name} weniger" plus="Wiederholungen {it.name} mehr" onstep={(d) => step(it, 'reps', d)} cap="Wiederholungen" />
		</div>
	{/if}
{/if}
{#if warmOf(it).length}
	<WarmupRow list={warmOf(it)} name={it.name} ontap={(i) => tapWarm(it, i)} onremove={() => removeWarmups(it)} />
{/if}
<div class="setrow">
	<div class="sets" style="--n:{Math.min(setCount(it), 4)}">
		{#each Array(setCount(it)) as _, i (i)}
			{@const x = setsOf(it)[i]}
			{@const best = !!x && !!recordMarks[`${it.id}:${i}`]}
			{@const up = !x && nextUp?.id === it.id && nextUp.index === i}
			{@const added = !x && i >= it.sets && i === setCount(it) - 1}
			{@const soll = !x ? preview[i - setsOf(it).length] : null}
			<div class="setcell">
				<button class="set" class:best class:next={up} class:later={!x && !up} class:check={!!x?.check} aria-pressed={!!x} data-set="{it.id}:{i}" aria-label={setAria(it, i, x, best, soll) + (x?.check ? ', prüfen' : '')} onclick={(e) => tapSet(it, i, e)}>
					<!-- Ruhige Kachel (18. 12. 2026): nur Werte; Satznummer, Anstrengung und Soll stehen im Namen -->
					{#if x}
						<span class="sv">{#if best}<Trophy class="setok" aria-hidden="true" />{:else}<Check class="setok" aria-hidden="true" />{/if}{tileText(x, it.tracking)}</span>
						{#if x.check}<small class="chk">{x.check === 'nokg' ? 'ohne Gewicht · prüfen' : 'prüfen'}</small>{/if}
						{#if x.drops?.length}<small class="eff">{dropLine(x, it.tracking)}</small>{/if}
					{:else}
						<span class="sv" class:soll={!!soll}>{soll ? sollText(soll, it.tracking) : `Satz ${i + 1}`}</span>
					{/if}
				</button>
				{#if added}<button class="unadd" aria-label="Satz {i + 1} entfernen" onclick={() => removeAdded(it)}><X aria-hidden="true" /></button>{/if}
			</div>
		{/each}
	</div>
	{#if more}
		<!-- L-E10: „+ Satz“ unter dem Raster, sobald die geplanten Sätze stehen; Aufwärm-/Drop-Satz liegt seit der ruhigen Karte (18. 12. 2026) im Menü ⋯ -->
		<div class="addrow">
			<button class="addset" onclick={() => addSet(it)} aria-label="Satz: weiteren Satz zu {it.name} anlegen"><Plus aria-hidden="true" />Satz</button>
		</div>
	{/if}
</div>
{#if sn}<p class="shiftnote" data-shift={it.id}>{sn}</p>{/if}
{#if !isDone(it) || askable(it)}
<!-- Ruhige Einheit (Skizze 18. 12. 2026): eine Hinweiszeile unter den Kacheln – „Letztes Mal Satz n“, „Erstes Mal …“
     bzw. Steigern/Leichter als getönte Zeile (Tipp = Warum und Übernehmen), sonst Reserve-Frage oder Tipp -->
<div class="hl" data-line={line}>
	{#if line === 'rir' && rirInRest}
		<!-- Während der Pause steht die Reserve-Frage im Pausen-Panel (ruhige Karte 18. 12. 2026) -->
		<span class="rirwait" aria-hidden="true"></span>
	{:else if line === 'rir'}
		<RirPicker compact reveal title="Satz {rirAsk.index + 1}: {RIR_ASK}" label="Wiederholungen in Reserve, Satz {rirAsk.index + 1} {it.name}" onpick={(v) => pickRir(it, rirAsk.index, v)} />
	{:else if line === 'load'}
		{@const h = hintFor(it)}
		{@const taken = hintTaken(it, h)}
		{@const [titleText, titleValue] = hintTitle(h)}
		<div class="prog-hint" data-why={it.id} class:taken class:down={h.type === 'down'}>
			<button class="ph-row" aria-expanded={!!whyOpen[it.id]} aria-controls="why-{it.id}" aria-label="{titleText} {titleValue}{taken ? ', übernommen' : ''}: Warum und Übernehmen" onclick={() => (whyOpen[it.id] = !whyOpen[it.id])}>
				{#if h.type === 'down'}<TrendingDown aria-hidden="true" />{:else}<TrendingUp aria-hidden="true" />{/if}
				<b class="ph-title">{titleText}{' '}<span class="ph-val">{titleValue}</span></b>
				{#if taken}<span class="ok-mark"><Check aria-hidden="true" />übernommen</span>{/if}
				<ChevronRight class="chev" aria-hidden="true" />
			</button>
			{#if whyOpen[it.id]}
				<div class="ph-more" id="why-{it.id}">
					<p class="tl-bubble">{hintWhy(h)}</p>
					{#if !taken}<button class="secondary" onclick={() => applyHint(it, h)} aria-label="Übernehmen: {h.type === 'down' ? 'Rückstufung' : h.type === 'hold' ? 'Wiedereinstieg' : 'Steigerung'} für {it.name}, {hintValue(h)}">Übernehmen</button>{/if}
				</div>
			{/if}
		</div>
	{:else if line === 'tip'}
		<TipLine compact tip={lineTip.tip} />
	{:else}
		{@const ls = lastHint({ sets: (last[it.key] || []).filter(isWork), index: setsOf(it).filter(isWork).length, format: (x) => formatSet(x, it.tracking) })}
		{@const lt = ls ? '' : lastLabel({ tracking: it.tracking, reps: it.reps })}
		{#if ls}
			<button class="last" onclick={() => openHistory(it)} aria-label="{ls.lead} {ls.value}: Verlauf und Notiz zu {it.name}">
				<span class="lt">{ls.lead}{' '}<b>{ls.value}</b></span>
			</button>
		{:else}
			<button class="last" class:first={lt.startsWith('Erstes Mal')} onclick={() => openHistory(it)} aria-label="{lt}: Verlauf und Notiz zu {it.name}">
				<span class="lt">{lt}</span>
				<ChevronRight aria-hidden="true" />
			</button>
		{/if}
		<!-- Technik-Hinweis der Routine steht seit der ruhigen Karte (18. 12. 2026) im Menü ⋯ und in der Anleitung -->
		{#if notes[it.key]}<p class="note"><NotebookPen aria-hidden="true" />{notes[it.key]}</p>{/if}
	{/if}
</div>
{/if}

<style>
	.steppers { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
	:global(.it) .steppers { gap: 8px; margin-top: 6px; }
	.steppers.one { grid-template-columns: 1fr; }
	/* Eine Hinweiszeile fester Höhe (G): so hoch wie die Reserve-Frage, damit nach einem Satz nichts springt */
	.hl { margin-top: 10px; display: grid; align-content: start; }
	.hl .note { margin: 0; font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.hl .note { color: var(--foreground); font-weight: 600; }
	.hl .note :global(svg) { width: 14px; height: 14px; vertical-align: -2px; margin-right: 4px; }
	.last { width: 100%; display: flex; justify-content: center; align-items: center; gap: 2px; text-align: center; padding: 0 12px; min-height: 44px; background: transparent; border: 0; color: var(--muted-foreground); font-size: var(--fs-md); font-weight: 400; }
	.last b { color: var(--foreground); font-weight: 600; }
	.last.first { background: var(--primary-soft); color: var(--primary-ink); font-weight: 600; justify-content: space-between; text-align: left; border-radius: var(--radius-control); }
	.last .lt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.last.first .lt { white-space: normal; }
	.last :global(svg) { width: 16px; height: 16px; flex: none; }
	/* Steigerung/Rückstufung in der Hinweiszeile: Titel mit Wert und „i“ (Begründung in der Blase), darunter „Übernehmen“.
	   Ohne Fläche, damit die Zeile so hoch bleibt wie die Reserve-Frage (N18). */
	.prog-hint { display: grid; gap: 8px; }
	.ph-row { display: flex; align-items: center; gap: 8px; min-height: 44px; width: 100%; padding: 0 12px; border: 0; background: var(--primary-soft); color: var(--primary-ink); text-align: left; border-radius: var(--radius-control); }
	.prog-hint.down .ph-row { background: var(--info-soft); color: var(--info-ink); }
	.ph-row > :global(svg) { width: 18px; height: 18px; flex: none; }
	.ph-row > :global(.chev) { margin-left: auto; width: 16px; height: 16px; }
	.ph-title { font-size: var(--fs-base); line-height: 1.3; min-width: 0; }
	.ph-val { white-space: nowrap; }
	.ph-more { display: grid; gap: 8px; justify-items: start; }
	.prog-hint .tl-bubble { margin: 0; justify-self: stretch; }
	.prog-hint .secondary { min-height: 44px; padding-inline: 14px; }
	.ok-mark { font-size: var(--fs-md); font-weight: 600; color: var(--success-ink); min-height: 44px; display: inline-flex; align-items: center; gap: 4px; }
	.ok-mark :global(svg) { width: 16px; height: 16px; }
	.timerow { margin-top: 10px; }
	.watch { font-variant-numeric: tabular-nums; }
	.watch.running { background: var(--primary); border-color: var(--primary); color: var(--primary-foreground); }
	.setrow { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin-top: 6px; }
	.setcell { position: relative; display: grid; min-width: 0; }
	/* L-E08: spätere Sätze sichtbar schwächer (gestrichelt), der nächste trägt „antippen“ und den orangen Rand */
	.set.later { border-style: dashed; }
	/* M-12: auffälliger Satz mit Text „prüfen“, nicht nur Farbe */
	.set.check { border-color: var(--warning); }
	.unadd { position: absolute; top: -10px; right: -10px; width: 44px; height: 44px; min-height: 44px; padding: 0; display: grid; place-items: center; background: transparent; border: 0; color: var(--muted-foreground); }
	.unadd :global(svg) { width: 18px; height: 18px; padding: 3px; border-radius: 50%; background: var(--card); border: 1px solid var(--border); }
	.addrow { display: flex; gap: 12px; align-items: center; }
	.addset { flex: 1; min-height: 44px; background: transparent; }
	.addset :global(svg) { width: 18px; height: 18px; }
	.sets { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 6px; }
	/* Nächster Satz in Supersatz-Reihenfolge: betonter Rahmen, keine Fläche (gewählt ist nie eine Aktionsfläche, N7) */
	.set.next { border-color: var(--primary); }
	.set { min-height: 56px; flex-direction: column; gap: 0; padding: 4px; font-size: var(--fs-lg); border-width: 2px; scroll-margin-bottom: var(--reveal-bottom, 120px); }
	.set small { font: 500 var(--fs-xs) var(--font-sans); opacity: .9; overflow-wrap: anywhere; }
	/* Ruhige Kachel: nur Werte (18. 12. 2026), 360 px ohne Umbruch */
	.set .sv { display: inline-flex; align-items: center; gap: 2px; font-size: var(--fs-lg); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.set .sv.soll { color: var(--muted-foreground); }
	.set.next .sv.soll { color: var(--foreground); }
	.shiftnote { margin: 6px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.set[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink); }
	.set .eff { font-weight: 600; opacity: .85; }
	/* Auf der Tönung reicht -ink nur knapp (≥ 4,5 : 1): dort keine Abschwächung über die Deckkraft */
	.set[aria-pressed='true'] small, .set[aria-pressed='true'] .eff { opacity: 1; }
	/* B1 c: bis die Füllung vom Tipp-Punkt (fillFrom, data-fx) fertig ist, bleibt die Fläche ungetönt; die Tönung kommt
	   über den Kreis. Der Rand steht schon wie am Ende (meist war der Satz als nächster ohnehin so umrandet). `:global`, weil
	   nur motion.js das Attribut setzt: Svelte entfernte die Regel sonst als ungenutzt. */
	.set[aria-pressed='true']:global([data-fx='fill']) { background: var(--card); color: var(--foreground); border-color: var(--primary); }
	.chk { color: var(--warning-ink, var(--foreground)); font-weight: 600; }
	:global(.it.ok) .setrow { margin-top: 10px; }
</style>
