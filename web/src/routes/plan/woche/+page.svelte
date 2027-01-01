<script>
	import Dots from '$lib/Dots.svelte';
	import { refreshAuthOrLeave } from '$lib/accountApi';
	// „Deine neue Woche“ (Wochenplanung neu, Lukas 20. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md, Variante B):
	// die nächste Woche (bzw. am Montag diese, `planWeek`) in einem Blick, Wochenart (Wie immer · Wenig Zeit · Feiertage ·
	// Pause), Termine nur für diese Woche verschieben oder auslassen (`ahead` im Plan-Eintrag) und „Woche festlegen“.
	// Alles ist ein Entwurf, erst „Woche festlegen“ speichert (nur mit Netz, wie jeder Plan); ohne Änderung merkt es sich
	// nur, dass die Woche steht (`plan_remind.done`, auch ohne Netz). Pause speichert sofort (PauseSheet, eigene Rückgängig).
	// Lernt Zeiten und kennt den Kalender (Lukas 1. 1. 2027, „1 A, 2 B, 3 A“): Startest du an einem Wochentag meist zu einer
	// anderen Uhrzeit, fragt die Zeile danach (`usualTime.js`); die iPhone-App liest dazu belegte Zeiten (`WeekCalendar`,
	// `calendar.js`) und nennt bei einer Überschneidung die nächste freie Uhrzeit, im Sheet mit einem Tipp für diese Woche.
	// Einstiege: Mitteilung „Woche planen“ (/plan/woche), Plan-Tab ab Freitag, Start-Hinweis plan_week. ?w=JJJJ-MM-TT wählt
	// die Woche (nur diese oder eine spätere).
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { failedText } from '$lib/safeSend';
	import { cachedCatalog, loadCatalog, routines, fromLegacy } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { routineStats } from '$lib/routine';
	import { changePlan } from '$lib/planActions';
	import { mondayKey, sourceEntry } from '$lib/schedule';
	import { dayKey } from '$lib/phase.js';
	import { moveChoices } from '$lib/today';
	import { holidayOn } from '$lib/holidays';
	import { isoWeek, knownEntries, cachedStatsData } from '$lib/stats';
	import { goalLog, goalOf } from '$lib/goal';
	import { progress, pausedDays, pauseSpans } from '$lib/progressField';
	import { breakNotes, reasonOf, reasonAllowed, setReason, restoreNotes } from '$lib/breakNotes';
	import { showAchievements } from '$lib/achieve';
	import { currentWeek } from '$lib/localNotify';
	import { planRemind, planWeek } from '$lib/planRemind';
	import { WEEK_KINDS, weekTitle, ritualRows, patchWeek, setTime, onlyWeek, rebaseDraft, applyKind, shortChoice, kindOf, holidayNote, ritualLine } from '$lib/weekRitual';
	import { usualTime, keepTime, isKept, weeklyWord } from '$lib/usualTime.js';
	import { calendarSupported, calendarChoice, clashOf, clashText } from '$lib/calendar.js';
	import WeekCalendar from './WeekCalendar.svelte';
	import { BUDGET_CHOICES } from '$lib/budget';
	import { routineLabel } from '$lib/routineName.js';
	import { approxMin } from '$lib/format.js';
	import { shownDuration } from '$lib/duration.js';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { radioGroup } from '$lib/radioGroup.js';
	import { toaster, passToast } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import PageHeader from '$lib/PageHeader.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import PhotoBackdrop from '$lib/PhotoBackdrop.svelte';
	import Segment from '$lib/Segment.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import PauseSheet from '$lib/PauseSheet.svelte';
	import ReasonPicker from '$lib/ReasonPicker.svelte';
	import ReasonWay from '$lib/ReasonWay.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import KindIcon from '$lib/KindIcon.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CloudOff from '@lucide/svelte/icons/cloud-off';

	const now = new Date();
	const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
	const longDay = (d) => WEEKDAYS[d.getDay()];
	let catalog = $state(cachedCatalog());
	let saved = $state.raw(readNotify().plan || []);
	let draft = $state.raw(readNotify().plan || []);
	let progV = $state(progress.get());
	let gLog = $state(goalLog.get());
	let online = $state(true);
	let busy = $state(false);
	let msg = $state('');
	let monday = $state(planWeek(now));
	let kind = $state('normal');
	let choice = $state(45);
	let pauseOpen = $state(false);
	let moveFor = $state.raw(null); // raw: `moveChoices` vergleicht den Termin selbst, ein Proxy wäre ein anderer
	let target = $state(null);
	let barIn = $state(52);
	const toast = toaster();
	const keepMove = holder();
	const moveView = $derived(keepMove(moveFor));

	const list = $derived(routines(catalog.templates));
	// Dauer aus den eigenen Einheiten, sonst aus dem Modell der aktuellen Phase; auch „Wenig Zeit“ vergleicht mit ihr
	// (Lukas 25. 12. 2026, gleiche Zahl wie die Heute-Karte)
	const doneEntries = $derived(knownEntries(cachedStatsData(), catalog));
	const minutes = (r) => shownDuration(r, doneEntries, routineStats(fromLegacy(r, phaseAt(cachedPhaseLog(), new Date()), catalog.exercises), catalog.exercises).minutes).minutes;
	const paused = $derived(pausedDays(progV));
	const kw = $derived(isoWeek(monday).week);
	const canCalendar = calendarSupported();
	let calAsked = $state(!!calendarChoice());
	async function asked() {
		if (calAsked) return;
		calAsked = true;
		await tick();
		document.querySelector('[data-testid="kalender"] input')?.focus({ preventScroll: true });
	}
	let busyCal = $state.raw(null); // belegte Zeiten dieser Woche, nur im Speicher
	const today = dayKey(now);
	const showCal = $derived(canCalendar && week.rows.length > 0 && !allPaused);
	// andere Termine des Tags begrenzen den Vorschlag, sie sind keine Überschneidung
	// an einem anderen Tag gilt wieder die geplante Uhrzeit (`patchWeek`)
	const timeAt = (r, c) => (c.key === r.key ? r.slot.entry.time : r.timeFrom || r.slot.entry.time);
	const clashAt = (r, c = r) => (busyCal && !paused(c.key) && c.key >= today
		? clashOf({ date: c.date, time: timeAt(r, c), minutes: r.minutes, busy: busyCal, taken: week.rows.filter((x) => x.key === c.key && x.id !== r.id).map((x) => ({ time: x.slot.entry.time, minutes: x.minutes })), now })
		: null);
	let kept = $state(0);
	const usualFor = (r) => {
		void kept;
		const e = sourceEntry(r.slot.entry);
		if (r.paused || r.holiday || r.movedFrom || r.timeFrom) return null;
		const t = usualTime(e, { plan: draft, list, entries: doneEntries, now });
		return t && !isKept(e, t) ? t : null;
	};
	const kindWord = (r) => (r.kind === 'kraft' ? 'Kraft' : 'Ausdauer');
	// Routine „Ausdauer“ heißt wie ihre Art: dann nur die Art, nicht „Ausdauer · Ausdauer“ (wie `slotText`).
	const rowName = (r) => {
		const n = routineLabel(r.name, { kind: false, day: longDay(r.date) });
		return !r.bonus && n === kindWord(r) ? '' : n;
	};
	const week = $derived(ritualRows({ plan: draft, list, monday, paused, minutes, now }));
	// gar kein Termin: hier gibt es nichts festzulegen, der Weg führt in den Plan (S-010)
	const noDates = $derived(!week.rows.length && !week.skipped.length && !dirty);
	const allPaused = $derived(week.days.every((d) => d.paused));
	// Grund der Pause, die diese Woche trägt (25. 12. 2026): an der pausierten Woche sichtbar und änderbar, Wahl gilt
	// sofort (wie im Verlauf), Rückgängig im Hinweis
	let notes = $state(breakNotes.get());
	$effect(() => breakNotes.on((v) => (notes = v)));
	const weekPause = $derived(allPaused ? pauseSpans(progV).find((p) => p.from <= mondayKey(monday) && p.to >= mondayKey(monday)) || null : null);
	const reasonOk = $derived(!!weekPause && (void notes, reasonAllowed()));
	function pickReason(id) {
		const { from, to } = weekPause;
		const before = setReason(from, id, { has: pausedDays(progress.get()) }, to);
		if (before) toast.show(id ? 'Grund gespeichert' : 'Grund entfernt', () => restoreNotes(before, from, to));
	}
	const dirty = $derived(JSON.stringify(draft) !== JSON.stringify(saved));
	const note = $derived(holidayNote(week.rows));
	// vor „Feiertage“ lag ein Termin auf einem Feiertag (danach ist er verschoben, S-007)
	const hadHoliday = $derived(ritualRows({ plan: saved, list, monday, paused, minutes, now }).rows.some((r) => r.holiday && !r.paused));
	const hasHoliday = $derived(week.rows.some((r) => r.holiday && !r.paused));
	// Trainersatz zur Woche davor (T1), still bei „Erfolge zeigen“ aus
	const line = $derived.by(() => {
		const before = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 1);
		let last;
		try {
			last = currentWeek(knownEntries(cachedStatsData(), catalog), gLog, before, { templates: catalog.templates });
		} catch {
			last = null;
		}
		return ritualLine(last, { show: showAchievements(progV) });
	});
	// Foto nach der Art der ersten Kraft- bzw. Ausdauer-Einheit der Woche (Fotos von Menschen, genug Platz oben)
	const photoKind = $derived(week.rows.find((r) => !r.paused)?.kind === 'ausdauer' ? 'ausdauer' : 'kraft');

	function setKind(v) {
		if (v === 'pause') {
			pauseOpen = true;
			return;
		}
		dropMoveUndo();
		kind = v;
		if (v === 'short') choice = shortChoice(week.rows);
		draft = applyKind(draft, v, { list, monday, paused, minutes, choice, now });
	}
	function setChoice(v) {
		dropMoveUndo();
		choice = v;
		draft = applyKind(draft, 'short', { list, monday, paused, minutes, choice: v, now });
	}

	// Verschieben nur in dieser Woche (Sheet je Termin): Tage mit Grund, Vorschlag vorausgewählt
	const choices = $derived(moveView ? moveChoices(week.days, moveView.slot, monday > new Date() ? monday : new Date()).map((c) => ({ ...c, holiday: holidayOn(c.key), paused: paused(c.key), busy: c.ok && !!clashAt(moveView, c) })) : []);
	const free = (c) => c.ok && !c.paused;
	function openMove(row) {
		moveFor = row;
		target = (choices.find((c) => c.pick && free(c) && !c.busy) || null)?.key ?? null;
	}
	const moveClash = $derived(moveView ? clashAt(moveView) : null);
	const picked = $derived(choices.find((c) => c.key === target) || null);
	// „Rückgängig“ stellt den ganzen Entwurf von vorher her: nach jeder weiteren Änderung gilt es nicht mehr
	let moveUndo = false;
	function dropMoveUndo() {
		if (moveUndo) toast.dismiss();
		moveUndo = false;
	}
	function doMove() {
		if (!picked || !moveView) return;
		const r = moveView;
		const before = draft;
		draft = patchWeek(draft, r.slot.entry, monday, { day: picked.day }, now);
		moveFor = null;
		toast.show(`${nameFor(r)} auf ${picked.long} verschoben`, () => (draft = before));
		moveUndo = true;
	}
	const nameFor = (r) => routineLabel(r.name, { kind: false, day: longDay(r.date) }) || kindWord(r);
	/** Uhrzeit nur in dieser Woche (Vorschlag neben dem Kalender); null = wieder wie geplant. */
	function doTime(time) {
		const r = moveView;
		const before = draft;
		draft = patchWeek(draft, r.slot.entry, monday, { time }, now);
		moveFor = null;
		toast.show(`${nameFor(r)} am ${longDay(r.date)} um ${time || r.timeFrom}`, () => (draft = before));
		moveUndo = true;
	}
	// Die Frage verschwindet mit dem Tipp: Tastatur und Vorlesen gehen auf die Zeile
	const focusRow = async (r) => {
		await tick();
		document.querySelector(`button[data-row="${r.key}"][data-kind="${r.kind}"]`)?.focus();
	};
	function always(r, time) {
		const before = draft;
		draft = setTime(draft, r.slot.entry, time);
		toast.show(`${weeklyWord(r.date.getDay())} immer um ${time}`, () => (draft = before));
		moveUndo = true;
		focusRow(r);
	}
	function keep(r, time) {
		keepTime(sourceEntry(r.slot.entry), time);
		kept++;
		focusRow(r);
	}
	function doSkip() {
		const r = moveView;
		const before = draft;
		draft = patchWeek(draft, r.slot.entry, monday, { skip: true }, now);
		moveFor = null;
		toast.show(`In KW ${kw} ausgelassen`, () => (draft = before));
		moveUndo = true;
	}
	function unskip(e) {
		dropMoveUndo();
		draft = patchWeek(draft, e, monday, { skip: null }, now);
	}

	async function fix() {
		if (busy) return;
		msg = '';
		const key = mondayKey(monday);
		const doneBefore = planRemind.get().done;
		const markDone = () => planRemind.set({ ...planRemind.get(), done: key });
		if (!dirty) {
			markDone();
			passToast(`KW ${kw} steht`);
			goto('/plan');
			return;
		}
		if (!navigator.onLine) {
			online = false;
			return;
		}
		busy = true;
		try {
			const { saved: s, undo } = await changePlan($state.snapshot(draft), { prev: saved, templates: catalog.templates, exercises: catalog.exercises });
			saved = s.plan;
			draft = s.plan;
			markDone();
			passToast(`KW ${kw} festgelegt`, async () => {
				await undo();
				if (planRemind.get().done === key) planRemind.set({ ...planRemind.get(), done: doneBefore });
			});
			goto('/plan');
		} catch (e) {
			msg = failedText('Woche nicht festgelegt', e);
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		const w = new URLSearchParams(location.search).get('w');
		if (w && /^\d{4}-\d{2}-\d{2}$/.test(w)) {
			const [y, m, d] = w.split('-').map(Number);
			const pick = new Date(y, m - 1, d);
			// nur Montage ab dieser Woche
			if (pick.getDay() === 1 && mondayKey(pick) >= mondayKey(now)) monday = pick;
		}
		online = navigator.onLine;
		// Erst den Kontostand holen (Code-Review 23. 12. 2026, SEITEN-08): „Woche festlegen“ schreibt alle Einstellungen
		// der Mitteilungen samt Plan; ohne frischen Stand überschriebe es, was ein anderes Gerät inzwischen geändert hat.
		if (online) {
			refreshAuthOrLeave().then((r) => {
				if (r !== 'ok' || busy) return;
				const p = readNotify().plan || [];
				if (dirty) {
					dropMoveUndo();
					draft = rebaseDraft(saved, draft, p);
					saved = p;
					return;
				}
				saved = p;
				draft = p;
				kind = kindOf(ritualRows({ plan: draft, list: routines(catalog.templates), monday, paused, minutes, now }).rows);
			});
		}
		loadCatalog().then((c) => {
			catalog = c;
			const p = readNotify().plan || [];
			if (!dirty) {
				saved = p;
				draft = p;
			}
			kind = kindOf(ritualRows({ plan: draft, list: routines(c.templates), monday, paused, minutes, now }).rows);
		}).catch(() => {});
		kind = kindOf(week.rows);
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const unProg = progress.on((v) => (progV = v));
		const unGoal = goalLog.on((v) => (gLog = v));
		return () => {
			removeEventListener('online', on);
			removeEventListener('offline', off);
			unProg();
			unGoal();
		};
	});
</script>

<main class="page ritual" data-unsaved={dirty ? '' : undefined} style:padding-bottom="{barIn + 68}px" data-week={mondayKey(monday)}>
	<PhotoBackdrop kind={photoKind} height="300px" class="ritphoto" />
	<div class="over">
		<PageHeader title="Deine neue Woche" back="/plan" backLabel="Zurück zum Plan" sub={weekTitle(monday, kw)} />
		<p class="line" data-testid="ritual-line">{line}</p>

		<Segment options={WEEK_KINDS} value={kind} label="Art der Woche" size="sm" onchange={setKind} class="kinds" />
		{#if kind === 'short'}
			<div class="short">
				<span id="short-l" class="shortl">Höchstens je Einheit</span>
				<Segment options={BUDGET_CHOICES.map((c) => ({ value: c, label: `${c}\u00a0min` }))} value={choice} labelledby="short-l" size="sm" onchange={setChoice} />
			</div>
		{/if}
		{#if kind === 'holidays' && !hasHoliday && !hadHoliday}<p class="hint">In KW {kw} liegt kein Termin auf einem Feiertag.</p>{/if}
		{#if note && kind !== 'holidays'}<p class="hint" data-testid="holiday-note">{note} Mit „Feiertage“ wandern die Termine auf den Vorschlag.</p>{/if}

		{#if allPaused}
			<p class="empty">KW {kw} ist pausiert. Die Termine zählen nicht zum Soll, deine Serie bleibt.</p>
			{#if weekPause}
				<div class="why">
					{#if reasonOk}<ReasonPicker id="pause-reason-week" value={reasonOf(notes, weekPause.from, weekPause.to)} onchange={pickReason} />{:else if breakNotes.locked()}<LockedNote text="Der Grund deiner Pausen ist verschlüsselt und auf diesem Gerät noch gesperrt." />{:else}<ReasonWay ziel={`/plan/woche${location.search}`} />{/if}
				</div>
			{/if}
		{:else if noDates}
			<p class="empty">In KW {kw} steht noch kein Termin.</p>
			<a class="btn primary toplan" href="/plan">Trainingstage im Plan festlegen</a>
		{/if}

		{#if showCal && !calAsked}<WeekCalendar {monday} bind:busy={busyCal} onasked={asked} />{/if}
		<ul class="rows" aria-label="Termine in KW {kw}">
			{#each week.rows as r (r.id)}
				{@const clash = clashAt(r)}
				{@const usual = usualFor(r)}
				<li>
					<button type="button" class="row card" class:off={r.paused} data-kind={r.kind} data-row={r.key} aria-haspopup="dialog" disabled={r.paused} onclick={() => openMove(r)}>
						<KindIcon kind={r.kind} />
						<span class="tx">
							<b>{r.label}</b>
							<small><Dots text={[rowName(r), r.bonus ? 'Bonus' : kindWord(r), r.minutes ? (r.cut ? `höchstens ${r.minutes}\u00a0min` : `ca. ${approxMin(r.minutes)}\u00a0min`) : ''].filter(Boolean).join(' · ')} /></small>
							{#if r.paused}<small class="flag">Pausiert</small>
							{:else if r.holiday}<small class="flag warn">Feiertag{#if r.suggest}{' · '}Vorschlag: {r.suggest.short}., {r.suggest.date.getDate()}.{r.suggest.date.getMonth() + 1}.{/if}</small>{/if}
							{#if !r.paused && onlyWeek(r)}<small class="flag">{onlyWeek(r)}</small>{/if}
							{#if clash}<small class="flag warn" data-clash>{clashText(clash)}</small>{/if}
							{#if r.close}<small class="flag">Direkt nach Kraft am {r.close}</small>{/if}
						</span>
						{#if !r.paused}<ChevronRight class="chev" aria-hidden="true" />{/if}
					</button>
					{#if usual}
						<div class="usual" data-usual role="group" aria-label="Übliche Uhrzeit">
							<p>{weeklyWord(r.date.getDay())} startest du meist um <b>{usual}</b>.</p>
							<div class="uacts">
								<button type="button" class="secondary" onclick={() => always(r, usual)}>Immer {usual}</button>
								<button type="button" class="tl-textbtn" onclick={() => keep(r, usual)}>So lassen</button>
							</div>
						</div>
					{/if}
				</li>
			{/each}
			{#each week.skipped as s (s.label)}
				<li class="row card skipped" data-skipped>
					<KindIcon kind={s.kind} />
					<span class="tx">
						<b>{s.label}</b>
						<small><Dots text={`${routineLabel(s.routine?.name, { kind: false, day: WEEKDAYS[s.entry.day] }) || (s.kind === 'kraft' ? 'Kraft' : 'Ausdauer')} · in KW\u00a0${kw} ausgelassen`} /></small>
					</span>
					<button type="button" class="tl-textbtn" onclick={() => unskip(s.entry)}>Doch machen</button>
				</li>
			{/each}
		</ul>
		{#if showCal && calAsked}<WeekCalendar {monday} bind:busy={busyCal} />{/if}
	</div>
</main>

{#if !noDates}
<ActionBar class="savebar" bind:height={barIn}>
	{#if dirty && !online}<p class="offl"><CloudOff aria-hidden="true" />Woche festlegen geht nur mit Netz.</p>
	{:else if msg}<p class="err" role="alert">{msg}</p>
	{:else if week.rows.some((r) => !r.paused)}<p class="bhint">Termin antippen, um ihn nur in KW {kw} zu verschieben.</p>{/if}
	<button class="primary" disabled={busy || (dirty && !online)} onclick={fix}>{busy ? 'Speichert …' : 'Woche festlegen'}</button>
</ActionBar>
{/if}

<UndoToast toast={toast.current} bottom={barIn + 52} onundo={() => toast.undo()} />

<BottomSheet open={!!moveFor} onclose={() => (moveFor = null)} title="Termin verschieben">
	{#if moveView}
		<p class="lead"><b>{routineLabel(moveView.name, { kind: false, day: longDay(moveView.date) }) || (moveView.kind === 'kraft' ? 'Kraft' : 'Ausdauer')}, {moveView.label}</b><br />Nur in KW {kw}, danach wieder wie immer.</p>
		{#if moveClash}
			<p class="clash">{clashText(moveClash)}</p>
			{#if moveClash.free}<button type="button" class="secondary timebtn" onclick={() => doTime(moveClash.free)}>Nur diese Woche um {moveClash.free}</button>{/if}
		{/if}
		{#if moveView.timeFrom}<button type="button" class="tl-textbtn timebtn" onclick={() => doTime(null)}>Wieder um {moveView.timeFrom}</button>{/if}
		<div class="grid" role="radiogroup" aria-label="Neuer Tag" use:radioGroup>
			{#each choices as c (c.key)}
				<button type="button" role="radio" class="day" aria-checked={target === c.key} disabled={!free(c)} data-pick={c.pick ? '' : undefined} onclick={() => (target = c.key)}>
					<b>{c.short} {c.date.getDate()}.</b>
					<small>{c.paused ? 'pausiert' : !c.ok ? c.why : c.busy ? 'belegt' : c.holiday ? 'Feiertag' : c.pick ? 'Vorschlag' : 'frei'}</small>
				</button>
			{/each}
		</div>
		{#if picked?.text || picked?.busy}<p class="why">{[picked.text, picked.busy ? `Um ${timeAt(moveView, picked)} ist dort schon etwas im Kalender.` : ''].filter(Boolean).join(' ')}</p>{/if}
		<div class="foot">
			<button class="primary" disabled={!picked} onclick={doMove}>{picked ? `Auf ${picked.long} verschieben` : 'Tag wählen'}</button>
			<button type="button" class="tl-textbtn" onclick={doSkip}>In KW {kw} auslassen</button>
		</div>
	{/if}
</BottomSheet>

<PauseSheet open={pauseOpen} plan={saved} {list} {catalog} goal={goalOf(gLog, catalog.templates)} {minutes} preset={{ from: mondayKey(monday), to: dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)) }} onclose={() => (pauseOpen = false)} ondone={(text, undo) => { moveUndo = false; toast.show(text, undo); }} />

<style>
	.ritual { position: relative; }
	.over { position: relative; z-index: 1; padding-top: 150px; }
	:global(.ritphoto) { height: 300px; }
	/* Titel und Woche stehen auf der unteren Hälfte des Fotos: Schleier dort fast deckend (Prüfung S-044, im Hellen blass) */
	:global(.ritual .ritphoto::after) { background: linear-gradient(180deg, color-mix(in oklab, var(--background) 25%, transparent) 0%, color-mix(in oklab, var(--background) 10%, transparent) 22%, color-mix(in oklab, var(--background) 86%, transparent) 50%, var(--background) 82%); }
	.over :global(.tl-page-sub) { color: var(--foreground); }
	:global(.ritual .kinds) { margin: 4px 0 0; }
	.line { margin: 6px 0 14px; font-size: var(--fs-lg); line-height: 1.4; }
	.lead b { color: var(--foreground); font-weight: 600; }
	.short { display: grid; gap: 6px; margin-top: 12px; }
	.shortl { font-size: var(--fs-md); color: var(--muted-foreground); }
	.why { margin-top: 12px; }
	.hint, .empty { margin: 12px 0 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.toplan { width: 100%; margin-top: 14px; }
	.rows { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 8px; }
	.row { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px 14px; min-height: var(--row-min-sub); text-align: left; color: inherit; font: inherit; }
	button.row { border: 1px solid var(--control-border); }
	.row.off { opacity: 0.6; }
	.tx { flex: 1; display: grid; gap: 2px; min-width: 0; }
	.tx b { font-size: var(--fs-xl); font-weight: 600; }
	.tx small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.flag { font-weight: 600; }
	.flag.warn { color: var(--warning-ink); }
	.row :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.usual { display: grid; gap: 6px; margin-top: 6px; padding: 12px 14px; background: var(--muted); border-radius: var(--radius-md); }
	.usual p { margin: 0; font-size: var(--fs-base); line-height: 1.4; }
	.uacts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
	.uacts .secondary { flex: 1; }
	.clash { margin: 0 0 8px; font-size: var(--fs-md); font-weight: 600; color: var(--warning-ink); }
	.timebtn { margin: 0 0 14px; }
	.timebtn.secondary { width: 100%; }
	.skipped { border: 1px dashed var(--border); background: transparent; }
	.bhint, .offl, .err { margin: 0; text-align: center; font-size: var(--fs-md); color: var(--muted-foreground); display: flex; gap: 6px; justify-content: center; align-items: center; }
	.err { color: var(--destructive-ink); }
	.offl :global(svg) { width: 16px; height: 16px; }
	.lead, .why { margin: 0 0 12px; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.why { margin: 12px 0 0; }
	.grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
	.day { min-height: 56px; display: grid; gap: 2px; place-items: center; padding: 6px 2px; border: 1px solid var(--control-border); border-radius: var(--radius-md); background: var(--card); color: inherit; font: inherit; }
	.day b { font-size: var(--fs-base); }
	.day small { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.day[aria-checked='true'] { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-ink); }
	.day:disabled { opacity: 0.5; }
	.day[data-pick]:not(:disabled) small { color: var(--primary-ink); font-weight: 600; }
	.foot { display: grid; gap: 6px; margin-top: 16px; }
	.foot .primary { min-height: var(--btn-height); }
</style>
