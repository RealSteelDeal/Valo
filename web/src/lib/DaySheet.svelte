<!--
	Tag-Sheet (L-S01, L-S04, L-T23; Gruppe G15, Variante A „Tipp auf den Tag“): ein Sheet für jeden Tag der Leiste „Diese
	Woche“ auf Start und im Tab Plan. Abschnitt „Nur diese Woche“ (Verschieben auf einen anderen Tag, Auslassen, Hierher
	holen, Zurück auf den ursprünglichen Tag; `once` am Plan-Eintrag) und „Jede Woche“ (zweiter Schritt „Jeden Freitag“:
	Routine, Uhrzeit, Soll – sammelt und speichert einmal, Speicherart a nach Muster M-05). Eine Hauptaktion je Zustand:
	heute „STARTEN“ (bei laufender Einheit „EINHEIT FORTSETZEN“, Muster M-11), sonst „NUR DIESE WOCHE VERSCHIEBEN“ bzw.
	„SPEICHERN“. Speichern macht die Seite (`onsave(plan, text)` → Promise; sie zeigt den Rückgängig-Hinweis, M-01);
	ohne Netz ist die Hauptaktion gesperrt (M-06). Namen nach Muster M-13 (`routineLabel`), Wörter nach M-09.
-->
<script>
	import { tick } from 'svelte';
	import { weekdayMon } from './dates.js';
	import BottomSheet from './BottomSheet.svelte';
	import Dots from './Dots.svelte';
	import KindIcon from './KindIcon.svelte';
	import NetOnly from './NetOnly.svelte';
	import Message from './Message.svelte';
	import { radioGroup } from './radioGroup.js';
	import { holder } from './gesture.js';
	import { net } from './net.svelte.js';
	import { routineLabel } from './routineName.js';
	import { approxMin } from './format.js';
	import { WORD_SKIP_WEEK, LIVE_RESUME } from './words.js';
	import { actionError } from './safeSend.js';
	import { WEEKDAYS, planEntry } from './notify.js';
	import { dayEntries, setDay, withOnce, changeFor, resetWeek, mondayKey, isOptional, routineFor } from './schedule.js';
	import { weekSlots, moveChoices, skipText } from './today.js';
	import { dayKey } from './phase.js';
	import Play from '@lucide/svelte/icons/play';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Moon from '@lucide/svelte/icons/moon';
	import { withFrom } from './backTarget.js';
	import Check from '@lucide/svelte/icons/check';
	import Undo2 from '@lucide/svelte/icons/undo-2';

	let {
		open = false, onclose, day = null, entries = [], plan = [], list = [], now = new Date(), since = null,
		running = false, reminder = true, onstart, onsave, minutes = null, von = '', activities = [], paused = () => false
	} = $props();

	const keep = holder();
	// holder hält nur Wahres fest: Montag ist Index 0, deshalb als Objekt
	const sel = $derived(keep(open && day != null ? { day } : null)?.day ?? null);
	const days = $derived(weekSlots({ entries, plan, list, now, since, activities, paused }));
	const ti = $derived(weekdayMon(now));
	const d = $derived(sel == null ? null : days[sel]);
	const slot = $derived(d?.slots[0] || null);
	const week = $derived(mondayKey(now));
	const dayLong = (x) => WEEKDAYS[x.date.getDay()];
	const dateText = (x) => `${x.date.getDate()}.${x.date.getMonth() + 1}.`;
	const KIND = { kraft: 'Kraft', ausdauer: 'Ausdauer' };
	// Routinenname ohne Art und ohne den Wochentag, der schon daneben steht („Mittwoch · Ausdauer“ am Mittwoch → Art)
	const nameOf = (s, day = '') => (s?.routine && routineLabel(s.routine.name, { kind: false, day })) || KIND[s?.kind] || 'Kraft';
	// Einträge, die diese Woche von hier weg verschoben bzw. ausgelassen sind (Zurück, Doch machen)
	const away = $derived(d ? dayEntries(plan, d.date.getDay()).map((e) => ({ e, o: changeFor(e, week) })).filter((x) => x.o?.skip || (x.o && x.o.day != null && x.o.day !== x.e.day)) : []);

	let step = $state('day'); // day | move | plan
	let choice = $state(null);
	let busy = $state(false);
	let err = $state('');
	$effect(() => {
		if (!open) return;
		step = 'day';
		choice = null;
		err = '';
	});

	const choices = $derived(d && slot ? moveChoices(days, slot, now) : []);
	const picked = $derived(choices.find((c) => c.i === choice) || null);
	const suggest = $derived(choices.find((c) => c.pick) || null);
	const isToday = $derived(!!d && d.i === ti);
	const missed = $derived(!!slot && !slot.done && d.i < ti);
	const canMove = $derived(!!slot && !slot.done && choices.some((c) => c.ok));
	const todayFree = $derived(choices.find((c) => c.i === ti && c.ok) || null);
	// Hierher holen: offene Termine dieser Woche an anderen Tagen (nicht Bonus in der Vergangenheit)
	const fetchable = $derived(d && !slot && d.i >= ti && !d.before ? days.flatMap((x) => x.slots).filter((x) => !x.done && x.i !== d.i && !(x.bonus && x.i < ti)) : []);

	async function save(next, text) {
		if (busy) return;
		busy = true;
		err = '';
		try {
			await onsave?.(next, text);
			onclose?.();
		} catch (e) {
			err = actionError(e);
		} finally {
			busy = false;
		}
	}
	const moveTo = (s, target) => save(withOnce(plan, s.entry, week, { day: target.date.getDay() }), `${nameOf(s, dayLong(days[s.i]))} auf ${target.long} verschoben, nur diese Woche`);
	const skip = (s) => save(withOnce(plan, s.entry, week, { skip: true }), `${nameOf(s, dayLong(days[s.i]))} am ${dayLong(days[s.i])} ausgelassen, nur diese Woche`);
	const restore = (e) => save(resetWeek(plan, e, week), `${nameOf({ routine: routineFor(e, list), kind: e.kind }, WEEKDAYS[e.day])} wieder am ${WEEKDAYS[e.movedFrom ?? e.day]}${e.timeFrom ? ` um ${e.timeFrom}` : ''}`);

	// ---------- Jede Woche (L-S04): sammeln, einmal speichern ----------
	let form = $state(null); // { routine (id|''), time, counts }
	const base = $derived(d ? dayEntries(plan, d.date.getDay())[0] || null : null);
	// KEEP: bisheriger Eintrag ohne (bekannte) Routine, z. B. Altdaten nur mit Art – bleibt mit Art und Verweis erhalten
	const KEEP = '-';
	const baseForm = $derived(base ? { routine: routineFor(base, list)?.id || KEEP, time: base.time, counts: !isOptional(base) } : { routine: '', time: '', counts: true });
	const dirty = $derived(step === 'plan' && !!form && (form.routine !== baseForm.routine || form.time !== baseForm.time || form.counts !== baseForm.counts));
	const lastTime = $derived(plan.find((e) => e && /^\d{2}:\d{2}$/.test(e.time))?.time || '16:00');
	// Zurück zum Tag: Fokus auf den Knopf, der den Schritt geöffnet hat („Verschieben …“ bzw. „Im Wochenplan ändern“)
	async function backToDay() {
		const from = step;
		step = 'day';
		err = '';
		await tick();
		document.querySelector(`[data-testid="day-sheet"] [data-step="${from}"]`)?.focus();
	}
	function openPlan() {
		form = { ...baseForm };
		step = 'plan';
	}
	function pickRoutine(r) {
		if (!r) { form = { ...form, routine: '' }; return; }
		// neuer Tag: Uhrzeit und Soll nach Art vorbelegen; bestehender Tag: Soll bleibt (BS-4)
		form = base ? { ...form, routine: r.id } : { routine: r.id, time: form.time || lastTime, counts: r.kind !== 'ausdauer' };
	}
	function savePlan() {
		const wd = d.date.getDay();
		const r = list.find((x) => x.id === form.routine) || null;
		if (!r && form.routine !== KEEP) return save(setDay(plan, wd, null), `Jeden ${WEEKDAYS[wd]}: Ruhetag`);
		if (!/^\d{2}:\d{2}$/.test(form.time)) { err = 'Bitte eine Uhrzeit wählen.'; return; }
		const made = r ? planEntry(wd, form.time, r, !form.counts) : planEntry(wd, form.time, null, !form.counts, base);
		const entry = { ...made, ...(base?.once ? { once: base.once } : {}), ...(base?.ahead ? { ahead: base.ahead } : {}) };
		const soll = form.counts ? 'zählt zum Soll' : base && baseForm.counts ? 'zählt nicht mehr zum Soll' : 'Bonus';
		save(setDay(plan, wd, entry), `Jeden ${WEEKDAYS[wd]}: ${(r && routineLabel(r.name, { kind: false, day: WEEKDAYS[wd] })) || KIND[r?.kind || base.kind] || 'Kraft'} um ${form.time}, ${soll}`);
	}

	const title = $derived(!d ? '' : step === 'plan' ? `Jeden ${dayLong(d)}` : `${dayLong(d)}, ${dateText(d)}`);
	const headLine = $derived(slot ? [nameOf(slot, dayLong(d)) === KIND[slot.kind] ? '' : nameOf(slot, dayLong(d)), KIND[slot.kind], slot.entry.time, slot.bonus ? 'Bonus' : 'zählt zum Soll', slot.routine && minutes ? `ca. ${approxMin(minutes(slot.routine))} min` : ''].filter(Boolean).join(' · ') : '');
</script>

<BottomSheet {open} {onclose} {title} dirty={dirty} backAsks onback={step !== 'day' ? backToDay : undefined}>
	{#if d}
		<div class="dsheet" data-testid="day-sheet" data-day={d.key}>
			{#if step === 'day'}
				{#if !slot}<p class="dfree" data-testid="day-free">Kein Termin an diesem Tag.</p>{/if}
				{#if slot}
					<p class="dhead"><KindIcon kind={slot.kind} size="sm" /><span><Dots text={headLine} />{#if slot.entry.movedFrom != null}<small>verschoben von {WEEKDAYS[slot.entry.movedFrom].slice(0, 2)}</small>{:else if slot.entry.timeFrom}<small>nur diese Woche, sonst {slot.entry.timeFrom}</small>{/if}</span></p>
				{/if}
				{#if slot?.done}
					<p class="dstate" data-testid="day-done"><Check aria-hidden="true" />{slot.doneOn === d.i ? 'Erledigt' : `Erledigt am ${WEEKDAYS[days[slot.doneOn].date.getDay()]}`}</p>
				{/if}

				{#if slot && !slot.done && isToday}
					<!-- heute: STARTEN bleibt die Hauptaktion, Verschieben ist ein zweiter Schritt (Gegenprüfung 2) -->
					{#if running}
						<a class="primary dmain" href="/einheit">{LIVE_RESUME}</a>
					{:else if slot.routine}
						<button type="button" class="primary dmain" aria-label="Starten: {routineLabel(slot.routine.name)}" onclick={() => onstart?.(slot.routine)}><Play aria-hidden="true" />Starten</button>
					{/if}
					{#if canMove}<button type="button" class="secondary" data-step="move" onclick={() => (step = 'move')}>Verschieben …</button>{/if}
					<button type="button" class="tl-textbtn dskip" disabled={!net.online || busy} onclick={() => skip(slot)}>{WORD_SKIP_WEEK}<small>{skipText(days, slot)}</small></button>
				{:else if slot && !slot.done}
					<section class="dsec" aria-labelledby="only-week">
						<h3 id="only-week" class="tl-group-label">Nur diese Woche</h3>
						{#if missed}
							<p class="dlead">{dayLong(d)} ist ausgefallen. Wann passt „{nameOf(slot, dayLong(d))}“ noch?</p>
						{/if}
						{@render dayChips()}
						{#if todayFree && !missed && d.i > ti}
							<button type="button" class="secondary" disabled={!net.online || busy} onclick={() => moveTo(slot, todayFree)}>Heute machen</button>
						{/if}
						<button type="button" class="tl-textbtn dskip" disabled={!net.online || busy} onclick={() => skip(slot)}>{WORD_SKIP_WEEK}<small>{skipText(days, slot)}</small></button>
						{#if missed}
							<a class="tl-textbtn" href={withFrom(`/einheiten/bearbeiten?neu&tag=${dayKey(d.date)}`, von)} onclick={() => onclose?.()}>Doch trainiert? {dayLong(d)} nachtragen</a>
						{/if}
					</section>
				{/if}

				{#each away as x (`${x.e.day}|${x.e.time}|${x.e.routine || ''}`)}
					<div class="daway">
						<p>{nameOf({ routine: routineFor(x.e, list), kind: x.e.kind }, WEEKDAYS[x.e.day])}{x.o.skip ? ' ist diese Woche ausgelassen.' : ` ist diese Woche am ${WEEKDAYS[x.o.day]}.`}</p>
						<button type="button" class="tl-textbtn" disabled={!net.online || busy} onclick={() => restore(x.e)}><Undo2 aria-hidden="true" />{x.o.skip ? 'Doch machen' : `Zurück auf ${WEEKDAYS[x.e.day]}`}</button>
					</div>
				{/each}
				{#if slot && (slot.entry.movedFrom != null || slot.entry.timeFrom)}
					<button type="button" class="tl-textbtn" disabled={!net.online || busy} onclick={() => restore(slot.entry)}><Undo2 aria-hidden="true" />Zurück auf {slot.entry.movedFrom != null ? WEEKDAYS[slot.entry.movedFrom] : slot.entry.timeFrom}</button>
				{/if}

				{#if fetchable.length}
					<section class="dsec" aria-labelledby="fetch-h">
						<h3 id="fetch-h" class="tl-group-label">Hierher holen (nur diese Woche)</h3>
						<ul class="dlist">
							{#each fetchable as s (`${s.i}|${s.entry.time}|${s.entry.routine || ''}`)}
								<li><button type="button" class="drow" disabled={!net.online || busy} onclick={() => moveTo(s, { date: d.date, long: dayLong(d) })}>
									<KindIcon kind={s.kind} size="sm" /><span>{dayLong(days[s.i])} · {nameOf(s, dayLong(days[s.i]))}</span><ChevronRight class="chev" aria-hidden="true" />
								</button></li>
							{/each}
						</ul>
					</section>
				{/if}

				<section class="dsec" aria-labelledby="every-week">
					<h3 id="every-week" class="tl-group-label">Jede Woche</h3>
					<button type="button" class="drow" data-step="plan" onclick={openPlan}><span>{base ? 'Im Wochenplan ändern' : 'Einheit einplanen'}</span><ChevronRight class="chev" aria-hidden="true" /></button>
				</section>

				{#if err}<Message kind="error">{err}</Message>{/if}
				{#if slot && !slot.done && !isToday && canMove}
					<div class="tl-sheet-foot mbar">
						<NetOnly verb="Verschieben" />
						{#if net.online && !picked}<p class="mnote">Wähle einen Tag.</p>{/if}
						<button type="button" class="primary" disabled={!picked || !net.online || busy} onclick={() => moveTo(slot, picked)}>Nur diese Woche verschieben</button>
					</div>
				{/if}
			{:else if step === 'move'}
				{@render dayChips()}
				{#if err}<Message kind="error">{err}</Message>{/if}
				<div class="tl-sheet-foot mbar">
					<NetOnly verb="Verschieben" />
					{#if net.online && !picked}<p class="mnote">Wähle einen Tag.</p>{/if}
					<button type="button" class="primary" disabled={!picked || !net.online || busy} onclick={() => moveTo(slot, picked)}>Nur diese Woche verschieben</button>
				</div>
			{:else if step === 'plan' && form}
				<div class="opts" role="radiogroup" use:radioGroup={{ follow: false }} aria-label="Routine am {dayLong(d)}">
					{#each list as r (r.id)}
						<button type="button" role="radio" class="opt" aria-checked={form.routine === r.id} onclick={() => pickRoutine(r)}>
							<KindIcon kind={r.kind} size="sm" /><span class="otx">{routineLabel(r.name)}</span>{#if form.routine === r.id}<Check class="ok" aria-hidden="true" />{/if}
						</button>
					{/each}
					{#if base && !routineFor(base, list)}
						<button type="button" role="radio" class="opt" aria-checked={form.routine === KEEP} onclick={() => (form = { ...form, routine: KEEP })}>
							<KindIcon kind={base.kind} size="sm" /><span class="otx">{KIND[base.kind] || 'Kraft'} (ohne Routine)</span>{#if form.routine === KEEP}<Check class="ok" aria-hidden="true" />{/if}
						</button>
					{/if}
					{#if base}
						<button type="button" role="radio" class="opt" aria-checked={!form.routine} onclick={() => pickRoutine(null)}>
							<span class="restico" aria-hidden="true"><Moon /></span><span class="otx">Ruhetag</span>{#if !form.routine}<Check class="ok" aria-hidden="true" />{/if}
						</button>
					{/if}
				</div>
				{#if form.routine}
					<label class="trow">Uhrzeit <input type="time" lang="de-AT" value={form.time} onchange={(e) => (form = { ...form, time: e.currentTarget.value })} required /></label>
					<label class="switchrow">
						<span><b>Zählt zum Soll</b><small>{form.counts ? 'Kraft und Ausdauer dieser Routine zählen zum Soll' : 'Bonus – zählt nicht zum Soll'}</small></span>
						<input type="checkbox" role="switch" class="switch" checked={form.counts} onchange={(e) => (form = { ...form, counts: e.currentTarget.checked })} />
					</label>
				{/if}
				{#if form.routine}<p class="foot mute">
					{#if reminder}Eine Erinnerung kommt nur, wenn die Einheit dann noch offen ist.{:else}Erinnerungen sind aus.{' '}<a href="/einstellungen/mitteilungen">Mitteilungen ansehen</a>{/if}
				</p>{/if}
				{#if err}<Message kind="error">{err}</Message>{/if}
				<div class="tl-sheet-foot mbar">
					<NetOnly verb="Wochenplan ändern" />
					<button type="button" class="primary" disabled={!dirty || !net.online || busy} onclick={savePlan}>Speichern</button>
				</div>
			{/if}
		</div>
	{/if}
</BottomSheet>

{#snippet dayChips()}
	<p class="tl-group-label dchips-l" id="move-to">Verschieben auf</p>
	<div class="dchips" role="radiogroup" aria-labelledby="move-to" use:radioGroup>
		{#each choices as c (c.i)}
			<button type="button" role="radio" class="dchip" aria-checked={choice === c.i} disabled={!c.ok} aria-label="{c.short} {c.date.getDate()}.{c.ok ? (c.pick ? ', Vorschlag' : '') : `, ${c.why}`}" onclick={() => (choice = c.i)}>
				<span class="cl">{c.short}</span><span class="cd">{c.date.getDate()}</span>{#if c.pick}<span class="cpick" aria-hidden="true"></span>{/if}
			</button>
		{/each}
	</div>
	{#if picked}
		<p class="dgap" role="status">{picked.text || `Am ${picked.long}.`} Gilt nur diese Woche.</p>
	{:else if suggest}
		<p class="dgap">Vorschlag: {suggest.long}{suggest.text ? `. ${suggest.text}` : '.'}</p>
	{/if}
{/snippet}

<style>
	.dsheet { display: grid; gap: 12px; }
	.dhead { display: flex; align-items: center; gap: 10px; margin: 0; font-size: var(--fs-base); line-height: 1.35; }
	.dhead > span { display: grid; min-width: 0; }
	.dhead small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.dfree { margin: 0; color: var(--muted-foreground); font-size: var(--fs-base); }
	.dstate { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--success-ink); font-size: var(--fs-base); font-weight: 600; }
	.dstate :global(svg) { width: 18px; height: 18px; }
	.dmain { width: 100%; gap: 8px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }
	.dmain :global(svg) { width: 20px; height: 20px; }
	.dsec { display: grid; gap: 8px; }
	.dsec h3 { margin: 4px 0 0; }
	.dlead { margin: 0; font-size: var(--fs-base); line-height: 1.4; }
	.dskip { display: grid; justify-items: start; text-align: left; min-height: 44px; }
	.dskip small { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); }
	.daway { display: grid; gap: 2px; }
	.daway p { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	:global(.dsheet .tl-textbtn svg) { width: 18px; height: 18px; }
	.dlist { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
	.drow { display: flex; align-items: center; gap: 12px; width: 100%; min-height: var(--row-min); padding: 4px 8px; border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card); text-align: left; font-size: var(--fs-lg); font-weight: 500; justify-content: flex-start; }
	.drow span { flex: 1; min-width: 0; }
	.drow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.dchips-l { margin: 0; }
	/* sieben Felder je ≥ 44 px auch bei 360 px: etwas in den Rand des Sheets */
	.dchips { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; margin-inline: -6px; }
	.dchip { position: relative; min-height: 56px; padding: 4px 0; display: grid; justify-items: center; align-content: center; gap: 2px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); font-weight: 500; }
	.dchip:disabled { border-style: dashed; color: var(--muted-foreground); background: transparent; }
	.dchip[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.cl { font-size: var(--fs-xs); font-weight: 600; }
	.cd { font-size: var(--fs-lg); font-variant-numeric: tabular-nums; }
	.cpick { position: absolute; top: 4px; right: 4px; width: 6px; height: 6px; border-radius: 50%; background: var(--primary-ink); }
	.dgap { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); line-height: 1.4; }
	.mbar .primary { width: 100%; }
	.mnote { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.opts { display: grid; gap: 2px; }
	.opt { justify-content: flex-start; gap: 12px; min-height: 52px; padding: 3px 7px; border: 1px solid transparent; background: transparent; text-align: left; font-weight: 500; font-size: var(--fs-lg); }
	.opt[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.otx { flex: 1; min-width: 0; }
	.opt :global(.ok) { width: 22px; height: 22px; color: var(--primary-ink); flex: none; }
	.restico { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--muted); color: var(--muted-foreground); }
	.restico :global(svg) { width: 18px; height: 18px; }
	.trow { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-weight: 600; }
	.trow input { width: 140px; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: var(--fs-lg); }
	.switchrow small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.4; }
	.foot { margin: 0; font-size: var(--fs-md); }
	.foot a { color: var(--info-ink); display: inline-flex; min-height: 44px; align-items: center; }
</style>
