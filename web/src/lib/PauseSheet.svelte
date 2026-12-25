<!--
	„Pause einlegen“ (Wochenplanung neu, Lukas 20. 12. 2026, Konzept docs/konzepte/wochenplan-pause.md Abschnitt 3;
	vorher L-S07 mit fünf Wochen-Kacheln). Oben ein Satz, was die Pause tut, darunter genau zwei Vorschläge (`pauseSuggestions`,
	der erste vorgewählt mit Marke „Vorschlag“) und „Eigener Zeitraum“ (Monatskalender im selben Sheet, „Zurück“ führt
	zurück). Auf den Tag genau, bis 8 Wochen, rückwirkend bis 14 Tage, ohne Wartezeit (`progressField.js`, alle (G)).
	„Ausgefallenes pausieren“ nur bei echten Ausfällen (`missedKraft`): mit Netz lädt das Sheet den Auswertungsstand neu,
	ohne Netz nur, wenn der lokale Stand jünger ist als der letzte fragliche Tag. Seit 22. 12. 2026 (Revision von „kein
	Grund-Feld“, Konzept 3.5) mit freiwilligem Grund (`ReasonPicker`, eigenes verschlüsseltes Kontofeld `break_notes`), nur
	mit Einwilligung a2 (`reasonAllowed`). Speichert lokal zuerst (Kontofeld, offline nachgereicht); die Seite zeigt den Hinweis mit
	Rückgängig (`ondone(text, undo)`). Dasselbe Sheet im Plan und im Verlauf (Serie).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import ChoiceCard from './ChoiceCard.svelte';
	import RangeCalendar from './RangeCalendar.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ReasonPicker from './ReasonPicker.svelte';
	import ReasonWay from './ReasonWay.svelte';
	import LockedNote from './LockedNote.svelte';
	import { breakNotes, reasonOf, reasonAllowed, setReason, restoreNotes } from './breakNotes.js';
	import { radioGroup } from './radioGroup.js';
	import { dayKey, phaseAt, cachedPhaseLog } from './phase.js';
	import { pb } from './pb.js';
	import { parsePbDate } from './legacy.js';
	import { holidayOn } from './holidays.js';
	import { weekSlots } from './today.js';
	import { knownEntries, cachedStatsData, loadStatsData, STATS_FRESH_MS, buildActivities } from './stats.js';
	import { readActivityQueue, readUploadedActivities, recentActivityUploads } from './activityOutbox.js';
	import {
		progress, pauseSpans, pausedDays, breakGoal, breakBounds, breakAllowed, addBreak, changeBreakEnd, endBreak, dropBreak,
		changePauses, revertPauses, weekdayDay, BREAK_MAX_DAYS
	} from './progressField.js';
	import { sollMinutes } from './goal.js';
	import { pauseSuggestions, missedKraft, trainedDays, hasTrained, slotsIn, slotsText, spanText, spanShort, offFor } from './pause.js';

	/**
	 * plan, list: Wochenplan und Routinen; minutes(routine): geschätzte Dauer; goal: Wochenstart → Soll (goalOf);
	 * preset { from, to }: gleich „Eigener Zeitraum“ mit diesem Zeitraum (Wochenart „Pause“ im Wochen-Ritual).
	 */
	let { open = false, plan = [], list = [], minutes = () => 0, catalog = null, since: sinceProp = null, goal = null, preset = null, onclose, ondone } = $props();
	// Tage vor der Kontoerstellung zählen nie als ausgefallen
	const since = $derived(sinceProp || (Number.isFinite(parsePbDate(pb.authStore.record?.created)) ? new Date(parsePbDate(pb.authStore.record?.created)) : null));

	let prog = $state(progress.get());
	$effect(() => progress.on((v) => (prog = v)));
	let data = $state.raw(cachedStatsData());
	let view = $state('main');
	let pick = $state(0);
	let from = $state('');
	let to = $state('');
	let reason = $state('');
	let notes = $state(breakNotes.get());
	$effect(() => breakNotes.on((v) => (notes = v)));
	let reasonOn = $state(false);
	// Ohne passende Einwilligung (a2) bzw. gesperrt: Hinweis statt Chips, damit der Weg zum Grund sichtbar bleibt
	let reasonWay = $state('');
	let here = $state('/plan'); // Rückweg nach der Einwilligung
	$effect(() => {
		if (!open) return;
		view = preset ? 'range' : 'main';
		pick = 0;
		from = preset?.from || '';
		to = preset?.to || '';
		reasonOn = reasonAllowed();
		reasonWay = reasonOn ? '' : breakNotes.locked() ? 'locked' : 'consent';
		here = typeof location === 'undefined' ? '/plan' : location.pathname + location.search;
		data = cachedStatsData();
		if (typeof navigator === 'undefined' || navigator.onLine) loadStatsData({ maxAge: STATS_FRESH_MS }).then((d) => { if (open) data = d; });
	});

	// beim Öffnen neu: das Sheet kann über Mitternacht offen bleiben, die Seite nicht
	const now = $derived(open ? new Date() : new Date(0));
	const today = $derived(dayKey(now));
	// Abzüge vom Ausdauer-Soll wie das Soll selbst (`sollMinutes`, aktuelle Phase), nicht die ganze Zeitschätzung
	const soll = (r) => sollMinutes(r, { phaseKey: phaseAt(cachedPhaseLog(), new Date()), exercises: catalog?.exercises || [] });
	const ctx = $derived({ plan, list, minutes, soll });
	const paused = $derived(pausedDays(prog));
	const entries = $derived(catalog ? knownEntries(data, catalog) : []);
	const activities = $derived(buildActivities(data, readActivityQueue(), recentActivityUploads(readUploadedActivities(), data?.at)));
	const missedAll = $derived(open ? missedKraft({ entries, plan, list, now, since, activities, goal: goal ? breakGoal(goal, prog) : null, paused }) : []);
	// Ohne Netz nur mit einem Stand, der jünger ist als der letzte fragliche Tag (sonst fehlt vielleicht eine Einheit)
	const missed = $derived(missedAll.length && data?.offline && !(data.at && data.at.slice(0, 10) > missedAll.at(-1)) ? [] : missedAll);
	const weekOpen = $derived(open ? weekSlots({ entries, plan, list, now, since, activities, paused }).some((d) => d.key >= today && d.slots.some((s) => !s.done && !s.paused)) : false);
	const trained = $derived(open ? trainedDays({ entries, plan, list, now, since, activities }) : []);
	const sug = $derived(open ? pauseSuggestions({ prog, now, plan, list, minutes, missed, weekOpen, trained }) : { items: [], span: null });
	const bounds = $derived(breakBounds(now));
	const chosen = $derived(view === 'range' ? null : sug.items[pick] || null);
	const rangeCount = $derived(from && to ? slotsIn({ ...ctx, from, to }) : null);
	const rangeTrained = $derived(!!(from && to && hasTrained(trained, from, to)));
	const rangeOk = $derived(!!(from && to && !rangeTrained && breakAllowed(prog, from, to, now)));
	// Grund: bei einer neuen bzw. verlängerten Pause, vorbelegt mit dem Grund der laufenden
	const spanReason = $derived(sug.span ? reasonOf(notes, sug.span.from) : '');
	$effect(() => { if (open) reason = spanReason; });
	const askReason = $derived(reasonOn && (view === 'range' || (!!chosen && chosen.kind !== 'end' && chosen.kind !== 'drop')));

	function mark(k) {
		const n = slotsIn({ ...ctx, from: k, to: k }).total;
		return { planned: n, holiday: holidayOn(k), paused: paused(k), trained: trained.includes(k) };
	}
	// Erster Tipp = Beginn, zweiter = Ende; ein früherer Tag oder ein Zeitraum über 8 Wochen beginnt neu
	const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
	function pickDay(k) {
		if (from && from === to && k > from && span(from, k) <= BREAK_MAX_DAYS) to = k;
		else {
			from = k;
			to = k;
		}
	}

	// `start`: Beginn der Pause, deren Grund gilt; Gründe zu Pausen, die es danach nicht mehr gibt, fallen weg
	function save(fn, text, start = '', why = '') {
		const at = new Date();
		const change = changePauses((p) => fn(p, at));
		if (!change) return;
		const keep = new Set(pauseSpans(progress.get()).map((p) => p.from));
		const notesBefore = reasonOn || why === '' ? setReason(start, why, keep) : null;
		onclose?.();
		ondone?.(text, () => {
			revertPauses(change);
			if (notesBefore) restoreNotes(notesBefore, start);
		});
	}
	const off = (f, t) => offFor(ctx, f, t);
	function go() {
		if (view === 'range') {
			if (!rangeOk) return;
			const [f, t] = [from, to];
			return save((p, at) => addBreak(p, { from: f, to: t, off: off(f, t) }, at), f < today ? `Pausiert: ${spanText(f, t)}` : `Pause ${spanText(f, t)}`, f, reason);
		}
		const it = chosen;
		if (!it) return;
		const span = sug.span;
		if (it.kind === 'extend') return save((p, at) => changeBreakEnd(p, span, it.to, off(span.from, it.to), at), `Pause verlängert bis ${weekdayDay(it.to)}`, span.from, reason);
		if (it.kind === 'end') return save((p, at) => endBreak(p, span, at, off), 'Pause beendet, ab heute gilt dein Plan', span.from, spanReason);
		if (it.kind === 'drop') return save((p) => dropBreak(p, span), 'Geplante Pause gelöscht', span.from, '');
		save((p, at) => addBreak(p, { from: it.from, to: it.to, off: off(it.from, it.to) }, at), it.from < today ? `Pausiert: ${spanText(it.from, it.to)}` : `Pause ${spanText(it.from, it.to)}`, it.from, reason);
	}
	const goLabel = $derived.by(() => {
		if (view === 'range') return from && to ? (from < today ? `${spanShort(from, to)} pausieren` : `Pause ${spanShort(from, to)}`) : 'Zeitraum wählen';
		const it = chosen;
		if (!it) return 'Pause einlegen';
		if (it.kind === 'extend') return `Bis ${weekdayDay(it.to)} verlängern`;
		if (it.kind === 'end') return 'Pause heute beenden';
		if (it.kind === 'drop') return 'Geplante Pause löschen';
		return it.from < today ? `${spanShort(it.from, it.to)} pausieren` : `Pause ${spanShort(it.from, it.to)}`;
	});
	const hint = (it) => (it.note ? (it.kind === 'end' || it.kind === 'drop' ? it.note || spanText(it.from, it.to) : `${spanText(it.from, it.to)} · ${it.note}`) : `${spanText(it.from, it.to)} · ${slotsText(it.count)}`);
	const status = $derived(sug.span ? (sug.span.from <= today ? `Pause bis ${weekdayDay(sug.span.to)}.` : `Pause geplant: ${spanText(sug.span.from, sug.span.to)}.`) : '');
</script>

<BottomSheet {open} {onclose} title={view === 'range' ? 'Eigener Zeitraum' : 'Pause einlegen'} onback={view === 'range' && !preset ? () => (view = 'main') : undefined}>
	<div class="psheet" data-testid="pause-sheet" data-view={view}>
		{#if view === 'main'}
			<p class="plead">{reasonOn ? '' : 'Urlaub, krank oder viel los: '}Pausierte Termine erinnern nicht und zählen nicht zum Soll. Deine Serie bleibt.</p>
			{#if status}<p class="pstatus" data-testid="pause-status">{status}</p>{/if}
			{#if sug.items.length}
				<p class="tl-group-label" id="pause-sug">{sug.span ? 'Deine Pause' : 'Vorschläge'}</p>
				<div class="plist" role="radiogroup" aria-labelledby="pause-sug" use:radioGroup>
					{#each sug.items as it, i (it.id)}
						<ChoiceCard checked={pick === i} title={it.title} hint={hint(it)} onclick={() => (pick = i)} data-testid="pause-{it.id}">
							{#if i === 0 && !sug.span}<span class="pbadge">Vorschlag</span>{/if}
						</ChoiceCard>
					{/each}
				</div>
			{:else if !sug.span}
				<p class="pnote">Gerade keine Termine, die eine Pause bräuchten.</p>
			{/if}
			{#if !sug.span}
				<button type="button" class="prow" onclick={() => (view = 'range')} data-testid="pause-custom">
					<span><b>Eigener Zeitraum</b><small>Von und bis im Kalender wählen</small></span>
					<ChevronRight aria-hidden="true" />
				</button>
				{#if sug.lage === 'ausgefallen'}<p class="pnote">Dieser Vorschlag kommt nur, wenn in den letzten 14 Tagen ein Krafttermin ohne Einheit blieb.</p>{/if}
			{/if}
			{#if askReason}<ReasonPicker value={reason} onchange={(v) => (reason = v)} />{:else if reasonWay === 'consent' && !sug.span}<ReasonWay ziel={here} />{:else if reasonWay === 'locked' && !sug.span}<LockedNote text="Der Grund deiner Pausen ist verschlüsselt und auf diesem Gerät noch gesperrt." />{/if}
		{:else}
			<div class="pfields" aria-live="polite">
				<span class="pf" data-on={!to || from === to ? '' : undefined}><small>Von</small><b>{from ? weekdayDay(from) : 'Tippen'}</b></span>
				<span class="pf" data-on={from && to && from !== to ? '' : undefined}><small>Bis</small><b>{to ? weekdayDay(to) : '–'}</b></span>
			</div>
			<RangeCalendar {from} {to} min={bounds.min} max={bounds.max} {today} {mark} onpick={pickDay} />
			<p class="pnote">Punkte: geplante Termine · roter Punkt: Feiertag. Rückwirkend bis 14 Tage, ohne Tage mit Einheit, höchstens 8 Wochen.</p>
			{#if rangeTrained}<p class="pnote warn">Im Zeitraum liegt ein Tag mit Einheit, der lässt sich nicht pausieren.</p>{:else if from && to && !rangeOk}<p class="pnote warn">Der Zeitraum überschneidet sich mit einer Pause.</p>{/if}
			<!-- auch im eigenen Zeitraum (Wochenart „Pause“ im Ritual) der Weg zum Grund, wenn er noch nicht wählbar ist (25. 12. 2026) -->
			{#if askReason}<ReasonPicker id="pause-reason-range" value={reason} onchange={(v) => (reason = v)} />{:else if reasonWay === 'consent'}<ReasonWay ziel={here} />{:else if reasonWay === 'locked'}<LockedNote text="Der Grund deiner Pausen ist verschlüsselt und auf diesem Gerät noch gesperrt." />{/if}
		{/if}
		<div class="pbar">
			{#if view === 'range' && rangeCount}<p class="pnote">{rangeCount.total ? `${slotsText(rangeCount).replace(':', ' pausiert:')}` : 'Keine Termine in diesem Zeitraum'}</p>{/if}
			<button type="button" class="primary" disabled={view === 'range' ? !rangeOk : !chosen} onclick={go} data-testid="pause-go">{goLabel}</button>
		</div>
	</div>
</BottomSheet>

<style>
	.psheet { display: grid; gap: 12px; }
	.plead { margin: 0; font-size: var(--fs-base); line-height: 1.4; }
	.pstatus { margin: 0; font-size: var(--fs-base); font-weight: 600; }
	.plist { display: grid; gap: 8px; }
	.pbadge { display: inline-block; margin-top: 4px; padding: 1px 6px; border-radius: 999px; background: var(--primary); color: var(--primary-foreground); font-size: var(--fs-xs); font-weight: 700; letter-spacing: .02em; }
	.prow { min-height: 56px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 12px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); color: var(--foreground); text-align: left; font: inherit; }
	.prow span { display: grid; gap: 2px; }
	.prow b { font-size: var(--fs-lg); font-weight: 600; }
	.prow small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.prow :global(svg) { width: 20px; height: 20px; color: var(--muted-foreground); }
	.pfields { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.pf { display: grid; gap: 2px; padding: 8px 12px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); }
	.pf small { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.pf b { font-size: var(--fs-lg); font-weight: 600; }
	.pf[data-on] { border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.pbar { position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); display: grid; gap: 8px; margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom)); background: var(--card); border-top: 1px solid var(--border); }
	.pbar .primary { width: 100%; }
	.pnote { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.pnote.warn { color: var(--destructive-ink); }
</style>
