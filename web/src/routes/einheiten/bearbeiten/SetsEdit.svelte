<script>
	import ActivityThumb from '$lib/ActivityThumb.svelte';
	import { exerciseThumb } from '$lib/media.js';
	import InfoButton from '$lib/InfoButton.svelte';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { volumeOf, hasDumbbells, setsLine, plannedLine, exEmpty, setTileText } from '$lib/edit';
	import { effortText } from '$lib/sets';
	import { loadLabel, VOLUME_WHY } from '$lib/loadRef.js';
	import { useEdit } from './context.js';

	// Sätze im Bearbeiten: je Übung die Satzzeilen mit Gewicht, Wiederholungen und Art, Satz und Übung hinzufügen bzw. entfernen, Volumen. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useEdit();
	const { addSet, addSetAndOpen, catEx, openHelp, dropExercise, exErrKeys, exErrText, isOpen, openPicker, openSet, openSwap, removeSet, rowLabels, show, usePlanned, planAll } = st;
	const form = $derived(st.form);
	const dumbbells = $derived(hasDumbbells(form));
	let volHelp = $state(false);
	const mode = $derived(st.mode);
	const canPlanAll = $derived(form.exercises.filter((x) => exEmpty(x) && x.planned?.set).length > 1);
	const exOpen = $derived(st.exOpen);


</script>

<!-- Bild links am Namen wie in der Einheit, öffnet die Übungsseite (Lukas 29. 12. 2026, Bedienfragen 5 A) -->
{#snippet entry(ex)}
	{#if catEx(ex.key) && exerciseThumb(ex.key)}<ActivityThumb exercise key={ex.key} label={ex.name} help="Anleitung: {ex.name}" onopen={() => openHelp(ex.key)} />{/if}
{/snippet}

{#if form.exercises.length || form.kind === 'kraft' || mode === 'new'}
	<SectionTitle icon={Dumbbell} title="Sätze" class="sec" />
	<!-- Ein Tipp für den Normalfall „lief nach Plan“ (31. 12. 2026); füllt nur Übungen ohne Eingabe, 5 s Rückgängig -->
	{#if mode === 'new' && canPlanAll}<button type="button" class="secondary planall" onclick={planAll}>Alle wie geplant</button>{/if}
	{#each form.exercises as ex, i (ex.key)}
		{@const labels = rowLabels(ex.sets)}
		{@const opened = isOpen(ex, i)}
		<section class="card ex" data-ex={ex.key} data-edit="ex:{ex.key}" data-dropping={mode === 'new' && exEmpty(ex) ? '' : undefined}>
			{#if mode === 'new'}
				<!-- Kurzzeile (Einfach 3.3): Knopf mit aria-expanded blendet die Satzzeilen ein (N12) -->
				<div class="exhead">
					{@render entry(ex)}
					<button class="extoggle" aria-expanded={opened} aria-controls="ex-{i}" onclick={() => (exOpen[ex.key] = !opened)}>
						<span class="extx"><b>{ex.name}</b>{#if !opened}<small class="exline">{exEmpty(ex) ? plannedLine(ex) || 'Noch keine Werte' : setsLine(ex)}</small>{/if}</span>
						<ChevronDown class="exchev" aria-hidden="true" />
					</button>
				</div>
			{:else}
				<!-- L-E24/L-E05: Bezug der Übung (M-08) unter dem Namen, „Tauschen“ bucht die Sätze auf eine andere Übung um -->
				{@const ref = loadLabel(catEx(ex.key) || { key: ex.key }, ex.tracking)}
				<div class="exhead edithead">
					{@render entry(ex)}
					<div class="extx"><h3>{ex.name}</h3>{#if ref}<small class="loadref">{ref}</small>{/if}</div>
					<button type="button" class="tl-textbtn swapbtn" aria-label="Tauschen: {ex.name}" onclick={() => openSwap(ex, i)}>Tauschen</button>
				</div>
			{/if}
			{#if opened && mode !== 'new'}
			<!-- L-E24: Sätze als Kacheln wie in der Einheit; Tipp öffnet „Satz ändern“ -->
			<div class="exsets tiles" id="ex-{i}">
				{#each ex.sets as s, j (j)}
					{@const lb = labels[j]}
					{@const effort = effortText(s)}
					{@const bad = ['kg', 'reps', 'sec'].some((f) => show(`${f}.${i}.${j}`))}
					<button type="button" class="tile" class:typed={!!s.type} class:warm={s.type === 'warmup'} data-invalid={bad ? '' : undefined} aria-label="{lb.short} · {setTileText(s, ex.tracking)}{effort ? ` · ${effort}` : ''}: ändern, {ex.name}" onclick={() => openSet(ex, i, j, lb.short)}>
						<b>{lb.short}</b>
						<span class="tv">{setTileText(s, ex.tracking)}</span>
						{#if effort}<small>{effort.replace(' in ', ' in\u00a0')}</small>{/if}
					</button>
				{/each}
			</div>
			{#if exErrKeys(i).some(show)}<p class="err exerr" id="exerr-{i}">{exErrText(i)}</p>{/if}
			{#if ex.sets[0]?.type === 'drop'}<p class="mute hint">Ein Drop-Satz gehört hinter einen Arbeitssatz.</p>{/if}
			<button class="add" onclick={() => addSetAndOpen(ex, i)}><Plus aria-hidden="true" />Satz</button>
			{:else if opened}
			<div class="exsets" id="ex-{i}">
			{#if mode === 'new' && ex.planned}
				<!-- L-V06: Plan als Zeile statt grauer Vorwerte; „Wie geplant“ füllt die Werte von zuletzt (5 s Rückgängig) -->
				<p class="planned"><span>{plannedLine(ex)}</span>{#if ex.planned.set}<button type="button" class="tl-textbtn" aria-label="Wie geplant: {ex.name}" onclick={() => usePlanned(i)}>Wie geplant</button>{/if}</p>
			{/if}
			{#each ex.sets as s, j (j)}
				{@const lb = labels[j]}
				{@const effort = effortText(s)}
				<div class="set" class:timed={ex.tracking === 'time'}>
					<button class="no" class:typed={!!s.type} aria-label="{lb.short}{effort ? ` · ${effort}` : ''}: Art und Reserve ändern, {lb.long === lb.short ? '' : `${lb.long}, `}{ex.name}" onclick={() => openSet(ex, i, j, lb.short)}><span>{lb.short}<ChevronRight class="nochev" aria-hidden="true" /></span>{#if effort}<small>{effort.replace(' in ', ' in\u00a0')}</small>{/if}</button>
					{#if ex.tracking === 'time'}
						<input inputmode="numeric" bind:value={s.seconds} aria-label="Sekunden {ex.name} {lb.long}" data-field={`sec.${i}.${j}`} aria-invalid={!!show(`sec.${i}.${j}`)} aria-describedby={show(`sec.${i}.${j}`) ? `exerr-${i}` : undefined} />
						<span class="unit">s +</span>
						<input inputmode="decimal" bind:value={s.kg} aria-label="Zusatzgewicht {ex.name} {lb.long}" data-field={`kg.${i}.${j}`} aria-invalid={!!show(`kg.${i}.${j}`)} aria-describedby={show(`kg.${i}.${j}`) ? `exerr-${i}` : undefined} />
						<span class="unit">kg</span>
					{:else if ex.tracking === 'bodyweight'}
						<input class="wide" inputmode="numeric" bind:value={s.reps} aria-label="Wiederholungen {ex.name} {lb.long}" data-field={`reps.${i}.${j}`} aria-invalid={!!show(`reps.${i}.${j}`)} aria-describedby={show(`reps.${i}.${j}`) ? `exerr-${i}` : undefined} />
						<span class="unit">Wdh</span>
					{:else}
						<input inputmode="decimal" bind:value={s.kg} aria-label="{ex.tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'} {ex.name} {lb.long}" data-field={`kg.${i}.${j}`} aria-invalid={!!show(`kg.${i}.${j}`)} aria-describedby={show(`kg.${i}.${j}`) ? `exerr-${i}` : undefined} />
						<span class="unit">kg ×</span>
						<input inputmode="numeric" bind:value={s.reps} aria-label="Wiederholungen {ex.name} {lb.long}" data-field={`reps.${i}.${j}`} aria-invalid={!!show(`reps.${i}.${j}`)} aria-describedby={show(`reps.${i}.${j}`) ? `exerr-${i}` : undefined} />
					{/if}
					<button class="rm" aria-label="{lb.long} {ex.name} löschen" onclick={() => removeSet(i, j)}><X /></button>
				</div>
			{/each}
			{#if exErrKeys(i).some(show)}<p class="err exerr" id="exerr-{i}">{exErrText(i)}</p>{/if}
			{#if ex.sets[0]?.type === 'drop'}<p class="mute hint">Ein Drop-Satz gehört hinter einen Arbeitssatz.</p>{/if}
			<!-- „Nicht gemacht“ hier statt am Namen, damit der neben dem Bild Platz hat -->
			<div class="exfoot"><button class="add" onclick={() => addSet(ex)}><Plus aria-hidden="true" />Satz</button><button class="tl-textbtn notdone" onclick={() => dropExercise(i, `${ex.name}: nicht gemacht`)}>Nicht gemacht</button></div>
			</div>
			{/if}
		</section>
	{:else}
		<p class="mute none">Keine Übung erfasst.</p>
	{/each}
	<button class="add addex" onclick={openPicker}><Plus aria-hidden="true" />Übung hinzufügen</button>
	<!-- Volumen als Kontrollzeile am Ende der Sätze, ohne Werte nicht (Einfach 3.3) -->
	{#if volumeOf(form) > 0}<p class="vol">Volumen: {volumeOf(form).toLocaleString('de-AT')}&nbsp;kg{#if dumbbells}<InfoButton small kind="info" title="So wird das Volumen gerechnet" controls="vol-help" bind:open={volHelp} />{/if}</p>{#if dumbbells && volHelp}<p class="tl-bubble" id="vol-help"><b class="tl-bubble-title">So wird das Volumen gerechnet</b>{VOLUME_WHY}</p>{/if}{/if}
{/if}

<style>
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.err { color: var(--destructive-ink); font-size: var(--fs-sm); }
	.vol { margin: 10px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.exhead { display: flex; align-items: center; gap: 12px; }
	.exfoot { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
	.extoggle { flex: 1; min-width: 0; min-height: 48px; justify-content: space-between; gap: 8px; padding: 2px 0; border: 0; background: transparent; text-align: left; }
	.extx { display: grid; min-width: 0; gap: 1px; }
	.extx b { font-size: var(--fs-xl); font-weight: 600; overflow-wrap: anywhere; }
	.exline { font-size: var(--fs-md); color: var(--muted-foreground); font-weight: 400; overflow-wrap: anywhere; }
	.extoggle :global(.exchev) { flex: none; width: 20px; height: 20px; color: var(--muted-foreground); transition: transform 200ms var(--ease-out); }
	.extoggle[aria-expanded='true'] :global(.exchev) { transform: rotate(180deg); }
	.notdone { flex: none; font-size: var(--fs-md); padding: 0 6px; }
	.exsets { display: grid; gap: 8px; }
	.no span { display: inline-flex; align-items: center; gap: 2px; }
	.no :global(.nochev) { width: 14px; height: 14px; flex: none; }
	.ex { margin-top: 10px; display: grid; gap: 8px; }
	.ex h3 { margin: 0 0 2px; font-size: var(--fs-xl); }
	.set { display: grid; grid-template-columns: 70px minmax(0, 1fr) auto minmax(0, 1fr) 44px; gap: 6px; align-items: center; }
	.set input { width: 100%; text-align: center; font-weight: 600; }
	.no { display: grid; align-content: center; justify-items: start; gap: 0; min-height: 44px; padding: 0 4px; border: 0; border-radius: var(--radius-control); background: var(--muted); color: var(--muted-foreground); text-align: left; line-height: 1.15; min-width: 0; }
	.no span { font-size: var(--fs-md); font-weight: 600; white-space: nowrap; }
	.no.typed span { color: var(--foreground); }
	/* „4+ in Reserve“ bricht nur vor „in Reserve“ um (geschütztes Leerzeichen im Markup); drei Zeilen passen in 44 px */
	.no small { font-size: var(--fs-xs); max-width: 100%; }
	.hint { margin: 0; font-size: var(--fs-sm); }
	.unit { font-size: var(--fs-md); color: var(--muted-foreground); }
	.rm { width: 44px; padding: 0; background: transparent; color: var(--muted-foreground); }
	.rm :global(svg) { width: 20px; height: 20px; }
	.add { background: transparent; border-style: dashed; gap: 6px; }
	.add :global(svg) { width: 18px; height: 18px; }
	.addex { margin-top: 12px; width: 100%; }
	.set input.wide { grid-column: 2 / 4; }
	.set.timed { grid-template-columns: 70px minmax(0, 1fr) auto minmax(0, 1fr) auto 44px; }
	/* Satzkacheln wie in der Einheit (L-E24) */
	.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; }
	.tile { display: grid; justify-items: center; align-content: center; gap: 1px; min-height: 56px; padding: 6px 4px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); color: var(--foreground); line-height: 1.2; text-align: center; min-width: 0; }
	.tile b { font-size: var(--fs-md); font-weight: 600; }
	.tile .tv { font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
	.tile small { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.tile.warm b, .tile.warm .tv { color: var(--muted-foreground); }
	.tile[data-invalid] { border: 2px solid var(--destructive); }
	.edithead { justify-content: space-between; }
	.edithead .extx { flex: 1; }
	.edithead h3 { margin: 0; line-height: 1.25; overflow-wrap: anywhere; }
	.loadref { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.swapbtn { flex: none; }
	.planall { width: 100%; }
	.none { margin: 4px 0; }
	.planned { margin: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	[data-edit] { scroll-margin-top: 80px; }
</style>
