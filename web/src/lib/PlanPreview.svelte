<!--
	Vorschau eines Planvorschlags (suggestPlan) für das Onboarding und seinen Neustart (Einfach E7, Konzept 3.8; früher die
	Vorschau im Sheet „Plan vorschlagen“, A17). Ebene 1: Kopfzeile, Ziel- und BMI-Zeile mit Info-Knopf (N10), Warnungen,
	Woche mit dem Schalter „Ausdauer zählt zum Soll“. Ebene 2: je Routine zugeklappt („ca. 60 min · 8 Übungen“) mit
	„Warum?“ je Übung, Hinweise, „So trainierst du mit diesem Plan“, Sätze je Muskelgruppe und Plan-Check vorher/nachher.
	Ändert nichts; das „Warum?“-Sheet ist das einzige Sheet (nichts gestapelt).
-->
<script>
	import { approxMin, keepRange } from './format.js';
	import Dots from './Dots.svelte';
	import InfoButton from './InfoButton.svelte';
	import { routineLabel } from './routineName.js';
	import WhySheet from './WhySheet.svelte';
	import VolumeTable from './VolumeTable.svelte';
	import Disclosure from './Disclosure.svelte';
	import { compareChecks, orderSources } from './suggest.js';
	import { volumeRows } from './volume.js';
	import { dayShort, WEEK_ORDER } from './schedule.js';
	import { WEEKDAYS } from './notify.js';
	import { sourceOf } from './sources.js';
	import { trackingOf } from './exercises.js';
	import Info from '@lucide/svelte/icons/info';

	let { result, exercises = [], list = [], currentCheck = null, counts = $bindable(true), onease = null } = $props();

	let why = $state(null);

	const byKey = $derived(Object.fromEntries(exercises.map((e) => [e.key, e])));
	const routineName = (e) => routineLabel(e.routineId ? list.find((r) => r.id === e.routineId)?.name || 'Ausdauer' : result.routines[e.routineIndex]?.name || '');
	// „zählt zum Soll“ sagt der Schalter darunter; die Zeile nennt nur die Ausnahme „(Bonus)“ (K8)
	const week = $derived(
		WEEK_ORDER.map((day) => {
			const e = result.plan.find((x) => x.day === day);
			if (e) return { day, text: `${routineName(e)}${e.kind === 'ausdauer' && !counts ? ' (Bonus)' : ''}`, time: e.time, kind: e.kind };
			const r = result.replaced.find((x) => x.day === day);
			if (r) return { day, text: `${routineLabel(r.routine?.name) || 'Trainingstag'} → wird Ruhetag`, replaced: true };
			return { day, text: 'Ruhetag', rest: true };
		})
	);
	// Ruhetage in einer Zeile „Ruhetage: Di · Do · So“ wie im Wochenplan (N25, Korrektur B14); „→ wird Ruhetag“ bleibt einzeln
	const restDays = $derived(week.filter((w) => w.rest).map((w) => w.day));
	const hasEndurance = $derived(result.plan.some((e) => e.kind === 'ausdauer'));
	const kraftMinutes = $derived(result.minutes.filter((_, i) => result.routines[i].kind === 'kraft').map(approxMin));
	const sameMinutes = $derived(new Set(kraftMinutes).size === 1);
	const headLine = $derived(
		`${result.frame.kraft}× Kraft · ${result.splitLabel} · ${sameMinutes ? 'je ' : ''}ca.\u00a0${sameMinutes ? kraftMinutes[0] : `${Math.min(...kraftMinutes)}–${Math.max(...kraftMinutes)}`}\u00a0min`
	);
	const cmp = $derived(compareChecks(currentCheck?.items || [], result.check.items));
	// Spalten „Aktuell | Vorschlag“ über die Soll/Ist-Felder von volumeRows
	const rows = $derived(
		volumeRows({ soll: currentCheck?.volume || { muscles: {}, groups: {} }, ist: result.volume }).map((r) => ({
			...r,
			cur: r.soll,
			new: r.ist,
			muscles: r.muscles.map((m) => ({ ...m, cur: m.soll, new: m.ist }))
		}))
	);
	const exerciseCount = (r) => r.blocks.filter((b) => b.type === 'sets').reduce((n, b) => n + b.items.length, 0);

	const shorts = (sources) => sources.map((s) => (typeof s === 'number' ? sourceOf(s)?.short : s === 'F' ? 'Faustregel' : s === 'G' ? 'App-Vorgabe' : '')).filter(Boolean).join(', ');
	const itemText = (it) => {
		const ex = byKey[it.exercise];
		const time = trackingOf(ex) === 'time';
		return [ex?.name || it.exercise, `${it.sets}\u00a0×\u00a0${keepRange(it.reps)}${time ? '\u00a0s' : ''}`];
	};
	const blockText = (b) => {
		if (b.type === 'cardio') return `${b.name} · ${Math.round((b.items[0]?.seconds || 0) / 60)}\u00a0min`;
		if (b.type === 'check') return `${b.name} · ${b.items.map((it) => byKey[it.exercise]?.name || it.exercise).join(', ')}`;
		return b.name;
	};
	function openWhy(r, it) {
		const reasons = r.reasons[it.id] || [];
		why = { title: byKey[it.exercise]?.name || it.exercise, sources: orderSources(reasons.flatMap((x) => x.sources)), data: { lines: reasons.map((x) => x.text) } };
	}
	// Ziele (coachGoals.js): eine Zeile, die Gründe je Ziel im „Warum?“
	function openGoals() {
		const g = result.goals;
		if (g) why = { title: 'Deine Ziele', sources: orderSources(g.reasons.flatMap((x) => x.sources)), data: { lines: g.reasons.map((x) => x.text) } };
	}
	function openEase() {
		const e = result.ease;
		if (e) why = { title: 'Reihenfolge der Übungen', sources: orderSources(e.sources), data: { lines: e.lines }, ease: true };
	}
	function easeNotNeeded() {
		const e = result.ease;
		why = null;
		if (e?.auto) onease?.(e.open);
	}
</script>

<div class="pp" data-plan-preview>
	<div class="pp-head">
		<b class="pp-line" data-head><Dots text={headLine} /></b>
		{#if result.goals}
			<p class="pp-why">
				<span>{result.goals.line}</span>
				<InfoButton class="pp-i" label="Warum: Deine Ziele" onclick={openGoals} />
			</p>
		{/if}
		{#if result.ease}
			<div class="pp-ease" data-ease-line>
				<p class="pp-why">
					<span>{result.ease.line}</span>
					<InfoButton class="pp-i" label="Warum: Reihenfolge der Übungen" onclick={openEase} />
				</p>
				{#if result.ease.auto && onease}
					<button type="button" class="tl-textbtn tl-textbtn--info pp-not" onclick={easeNotNeeded}>Nicht nötig</button>
				{/if}
			</div>
		{/if}
	</div>

	{#if result.warnings.length}
		<div class="pp-warn" role="note">
			<Info aria-hidden="true" />
			<ul>{#each result.warnings as w (w.id)}<li>{w.text}</li>{/each}</ul>
		</div>
	{/if}

	<section class="pp-sec" aria-labelledby="pp-week">
		<h2 class="tl-group-label" id="pp-week">Woche</h2>
		<ul class="pp-weeklist" data-week-preview>
			{#each week.filter((w) => !w.rest) as w (w.day)}
				<li class:replaced={w.replaced} data-day={w.day}>
					<b>{dayShort(w.day)}</b>
					<span>{w.text}</span>
					{#if w.time}<small>{w.time}</small>{/if}
				</li>
			{/each}
			{#if restDays.length}
				<li class="rest restline" data-rest={restDays.join(',')}><span aria-hidden="true">Ruhetage: {restDays.map(dayShort).join(' · ')}</span><span class="sr-only">Ruhetage: {restDays.map((d) => WEEKDAYS[d]).join(', ')}</span></li>
			{/if}
		</ul>
		{#if hasEndurance}
			<label class="pp-switch">
				<span><b>Ausdauer zählt zum Soll</b><small>Aus: Bonus-Tag, zählt nicht zum Soll</small></span>
				<input type="checkbox" role="switch" class="switch" bind:checked={counts} />
			</label>
		{/if}
	</section>

	<section class="pp-sec" aria-labelledby="pp-routines">
		<h2 class="tl-group-label" id="pp-routines">Routinen</h2>
		<div class="tl-acc">
			{#each result.routines as r, ri (ri)}
				{@const n = exerciseCount(r)}
				<Disclosure variant="teaser" level={3} title={routineLabel(r.name)} teaser={`ca.\u00a0${approxMin(result.minutes[ri])}\u00a0min${n ? ` · ${n} ${n === 1 ? 'Übung' : 'Übungen'}` : ''}${result.sets[ri] ? ` · ${result.sets[ri]} Sätze` : ''}`}>
					<ul class="pp-blocks">
						{#each r.blocks as b, bi (bi)}
							{#if b.type === 'sets'}
								<li class="pp-bname">{b.name}</li>
								{#each b.items as it (it.id)}
									<li class="pp-item">
										<span class="pp-grp">{it.group || ''}</span>
										<span class="pp-itx"><span>{itemText(it)[0]}</span><span class="sr-only">{' · '}</span><span class="pp-val">{itemText(it)[1]}</span></span>
										<InfoButton class="pp-i" label="Warum: {byKey[it.exercise]?.name || it.exercise}" onclick={() => openWhy(r, it)} />
									</li>
								{/each}
							{:else}
								<li class="pp-btx">{blockText(b)}{#if b.optional}<small>{' · '}weglassbar</small>{/if}</li>
							{/if}
						{/each}
					</ul>
				</Disclosure>
			{/each}
		</div>
	</section>

	<div class="pp-more">
		{#if result.notes.length}
			<Disclosure variant="info" summary="Weitere Hinweise ({result.notes.length})">
				<ul class="pp-notes">{#each result.notes as n (n.id)}<li>{n.text}</li>{/each}</ul>
			</Disclosure>
		{/if}
		{#if result.intro.length}
			<Disclosure variant="info" summary="So trainierst du mit diesem Plan">
				<ul class="pp-notes">
					{#each result.intro as t (t.text)}<li>{t.text}{#if shorts(t.sources)}<small>{' '}({shorts(t.sources)})</small>{/if}</li>{/each}
				</ul>
			</Disclosure>
		{/if}
		<Disclosure variant="info" summary="Sätze je Muskelgruppe">
			<!-- Ohne eigenen Plan (erstes Onboarding) keine Spalte „Aktuell“ voller Nullen (Ebene 1 (7)) -->
			<VolumeTable {rows} cols={currentCheck ? ['cur', 'new'] : ['new']} labels={{ name: 'Muskelgruppe', cur: 'Aktuell', new: 'Vorschlag' }} />
		</Disclosure>
		<!-- Ohne eigenen Plan und ohne Hinweis kein „Plan-Check: 0 Hinweise“: mit Info-Zeilen „keine Hinweise“, sonst weg
		     (Ebene 1 (6)/(7), Korrektur B2, B43) -->
		{#if currentCheck || cmp.after || cmp.lines.length || cmp.infos.length}
		<Disclosure variant="info" summary="Plan-Check: {cmp.after ? `${cmp.after} ${cmp.after === 1 ? 'Hinweis' : 'Hinweise'}` : 'keine Hinweise'}">
			{#if currentCheck || cmp.after}<p class="pp-text">{#if currentCheck}Aktuell {cmp.before} {cmp.before === 1 ? 'Hinweis' : 'Hinweise'}{' · '}{/if}Vorschlag {cmp.after} {cmp.after === 1 ? 'Hinweis' : 'Hinweise'}</p>{/if}
			<ul class="pp-lines">
				{#each cmp.lines as l, i (i)}<li class={l.kind}>{currentCheck ? l.text : l.text.replace(/^Neu: /, '')}</li>{/each}
				{#each cmp.infos as it (it.key)}<li class="info">Info: {it.title}</li>{/each}
			</ul>
		</Disclosure>
		{/if}
	</div>
</div>

<WhySheet item={why} onclose={() => (why = null)} onnever={why?.ease && result.ease?.auto && onease ? easeNotNeeded : null} neverLabel="Nicht nötig" />

<style>
	.pp { display: grid; gap: var(--section-gap); }
	.pp-head { display: grid; gap: 6px; }
	.pp-line { font-size: var(--fs-xl); line-height: 1.35; }
	.pp-why { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); column-gap: 4px; align-items: center; font-size: var(--fs-base); line-height: 1.4; overflow-wrap: anywhere; }
	.pp-ease { display: grid; justify-items: start; }
	.pp-not { padding: 0 2px; }
	.pp-warn { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 10px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--muted); }
	.pp-warn :global(svg) { width: 20px; height: 20px; color: var(--info-ink); }
	.pp-warn ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: var(--fs-md); line-height: 1.4; overflow-wrap: anywhere; }
	.pp-sec { display: grid; gap: var(--section-head-gap); }
	.pp-sec h2 { margin: 0; }
	.pp-weeklist { list-style: none; margin: 0; padding: 0 var(--card-pad); display: grid; border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.pp-weeklist li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 8px; align-items: baseline; padding: 8px 0; border-top: 1px solid var(--border); font-size: var(--fs-base); overflow-wrap: anywhere; }
	.pp-weeklist li:first-child { border-top: 0; }
	.pp-weeklist b { color: var(--muted-foreground); }
	.pp-weeklist small { font-size: var(--fs-sm); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.pp-weeklist .rest span { color: var(--muted-foreground); }
	.pp-weeklist .restline { grid-template-columns: minmax(0, 1fr); }
	.pp-weeklist .replaced span { font-weight: 600; }
	.pp-switch { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min-sub); cursor: pointer; }
	.pp-switch b { display: block; font-size: var(--fs-lg); }
	.pp-switch small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.4; }
	.pp-blocks { list-style: none; margin: 0; padding: 0; display: grid; }
	.pp-btx { padding: 6px 0; font-size: var(--fs-md); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.pp-bname { padding: 6px 0 2px; font-size: var(--fs-md); font-weight: 600; }
	.pp-item { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(44px, auto); column-gap: 4px; align-items: center; min-height: 44px; border-top: 1px solid var(--border); font-size: var(--fs-base); }
	.pp-grp { font-weight: 600; color: var(--muted-foreground); }
	/* Name bricht um, die Vorgabe „3 × 10–12“ steht rechts und bleibt zusammen (K-012) */
	.pp-itx { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 4px 0; }
	.pp-itx > span:first-child { min-width: 0; overflow-wrap: anywhere; }
	.pp-val { flex: none; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.pp :global(.pp-i) { margin: 0; justify-self: end; }
	.pp-more { display: grid; gap: 4px; }
	.pp-notes { margin: 4px 0 0; padding-left: 20px; display: grid; gap: 6px; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); overflow-wrap: anywhere; }
	.pp-notes small { font-size: var(--fs-sm); }
	.pp-text { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.pp-lines { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 4px; font-size: var(--fs-md); line-height: 1.4; overflow-wrap: anywhere; }
	.pp-lines .info { color: var(--muted-foreground); }
</style>
