<script>
	import DeviceSetupHint from '$lib/DeviceSetupHint.svelte';
	import MonthBars from '$lib/MonthBars.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { serverDate } from '$lib/dates.js';
	import { einheiten } from '$lib/monthStats';
	import { entryHref, shortName } from '$lib/today';
	import { backLine } from '$lib/trainerLines.js';
	import { net } from '$lib/net.svelte.js';
	import { routineLabel } from '$lib/routineName.js';
	import { Button } from '$lib/components/ui/button';
	import { startCalm, feierLocked } from '$lib/achieve';
	import { useStart } from './context.js';

	// Hinweise auf Start (leere Einheit, verpasst, Bilder fehlen, zurück nach Pause, Woche planen, neues Gerät, Monatsrückblick …): der wichtigste offen, die übrigen dahinter. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useStart();
	const { openMove, openReview, warmToday } = st;
	const hints = $derived(st.hints);
	const moreHints = $derived(st.moreHints);
	const emptyEntry = $derived(st.emptyEntry);
	const caught = $derived(st.caught);
	const mediaBusy = $derived(st.mediaBusy);
	const mediaHint = $derived(st.mediaHint);
	const away = $derived(st.away);
	const planWeekDue = $derived(st.planWeekDue);
	const planCount = $derived(st.planCount);
	const week = $derived(st.week);
	const todayRoutine = $derived(st.todayRoutine);
	const show = $derived(st.show);
	const entries = $derived(st.entries);
	const review = $derived(st.review);
	const reviewLine = $derived(st.reviewLine);


</script>

{#if hints.first}
	<div class="hints" data-testid="start-hints" data-first={hints.first}>
		{@render hint(hints.first)}
		{#if hints.rest.length}
			<button type="button" class="tl-textbtn morehints" aria-expanded={moreHints} onclick={() => (st.moreHints = !moreHints)}>{moreHints ? 'Weniger Hinweise' : hints.moreText}</button>
			{#if moreHints}{#each hints.rest as k (k)}{@render hint(k)}{/each}{/if}
		{/if}
	</div>
{/if}
{#snippet hint(k)}
	{#if k === 'empty_session'}
		<a class="hintrow card" href={entryHref(emptyEntry)} data-hint="empty_session">
			<span class="ctx"><b>Einheit ohne Sätze vom {['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][serverDate(emptyEntry.started).getDay()]}</b><small>Sie zählt für keinen Termin.</small></span>
			<span class="cgo">Löschen</span><ChevronRight class="cchev" aria-hidden="true" />
		</a>
	{:else if k === 'missed'}
		<button type="button" class="hintrow card" data-testid="catch-up" data-hint="missed" aria-haspopup="dialog" onclick={openMove}>
			<span class="ctx"><b>{caught.miss.label} ausgefallen</b><small>„{routineLabel(caught.miss.name, { kind: false, day: caught.miss.label }) || (caught.miss.slot.kind === 'ausdauer' ? 'Ausdauer' : 'Kraft')}“ noch diese Woche? Vorschlag: {caught.options[caught.pick].when}</small></span>
			<span class="cgo">Verschieben</span><ChevronRight class="cchev" aria-hidden="true" />
		</button>
	{:else if k === 'media_missing'}
		<!-- T3; ohne Netz nur der Satz (M-06), der Knopf kommt mit dem Netz -->
		{#if net.online}
			<button type="button" class="hintrow card" data-hint="media_missing" disabled={mediaBusy} onclick={() => warmToday(true)}>
				<span class="ctx"><b>{mediaHint.title}</b><small>Ohne Empfang fehlen im Studio sonst die Bilder der Übungen.</small></span>
				<span class="cgo">{mediaBusy ? 'Lädt …' : 'Jetzt laden'}</span><ChevronRight class="cchev" aria-hidden="true" />
			</button>
		{:else}
			<div class="hintrow card" data-hint="media_missing"><span class="ctx"><b>{mediaHint.title}</b><small>Laden geht nur mit Netz.</small></span></div>
		{/if}
	{:else if k === 'away'}
		<a class="hintrow card" href="/plan?pause" data-hint="away" data-testid="away-hint">
			<span class="ctx"><b>Länger nicht da?</b><small>{away.length}× Kraft ausgefallen. Als Pause zählt das nicht gegen dein Soll.</small></span>
			<span class="cgo">Pausieren</span><ChevronRight class="cchev" aria-hidden="true" />
		</a>
	{:else if k === 'plan_week'}
		<a class="hintrow card" href="/plan/woche?w={planWeekDue.key}" data-hint="plan_week">
			<span class="ctx"><b>KW {planWeekDue.kw} planen</b><small>{planWeekDue.text}. Kurz prüfen, dann steht die Woche.</small></span>
			<span class="cgo">Planen</span><ChevronRight class="cchev" aria-hidden="true" />
		</a>
	{:else if k === 'start_plan'}
		<div class="hintrow card col" data-hint="start_plan">
			<span class="ctx"><b>Dein Startplan steht</b><small>{planCount ? `${planCount}. ` : ''}In 2 Minuten an dich anpassen.</small></span>
			<Button href="/willkommen" variant="outline" class="secondary h-11">Plan anpassen</Button>
		</div>
	{:else if k === 'new_device'}
		<DeviceSetupHint onclose={() => (st.newDevice = false)} />
	{:else if k === 'welcome_back'}
		{@const back = backLine({ key: week?.key, routine: todayRoutine ? shortName(todayRoutine.name) : '', calm: !show || startCalm({ entries, week, locked: feierLocked() }) })}
		<div class="hintrow card" data-hint="welcome_back"><span class="ctx"><b>{back.title}</b>{#if back.sub}<small>{back.sub}</small>{/if}</span></div>
	{:else if k === 'month_review'}
		<!-- kein Sheet, das sich selbst öffnet: der Hinweis führt in den Verlauf zu „Deine Zahlen“ (Wunsch 18. 12. 2026) -->
		<a class="hintrow card" href="/verlauf#deine-zahlen" data-hint="month_review" data-testid="month-review" onclick={openReview}>
			<MonthBars values={review.months.map((x) => x.n)} grow />
			<span class="ctx"><b>{einheiten(review.n)} im {review.name}</b>{#if reviewLine}<small>{reviewLine}</small>{/if}</span>
			<ChevronRight class="cchev" aria-hidden="true" />
		</a>
	{/if}
{/snippet}

<style>
	.hints { display: grid; gap: 8px; margin-top: 12px; }
	.hintrow { display: flex; align-items: center; gap: 8px; width: 100%; min-height: var(--row-min-sub); padding: 10px var(--card-pad); color: var(--foreground); font: inherit; text-align: left; text-decoration: none; cursor: pointer; }
	.hintrow.col { display: grid; cursor: default; }
	div.hintrow { cursor: default; }
	.hintrow[data-hint='month_review'] { gap: 12px; }
	.hintrow :global(.cchev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.morehints { justify-self: start; min-height: 44px; }
	.ctx { flex: 1; display: grid; gap: 2px; min-width: 0; }
	.ctx b { font-size: var(--fs-base); }
	.ctx small { font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	.cgo { font-size: var(--fs-md); font-weight: 600; color: var(--primary-ink); }
</style>
