<script>
	import { radioGroup } from './radioGroup.js';
	// Wochenplan als Wochenleiste (Refresh 8. 12. 2026, Mockup „Plan“): sieben Tage wie der Kalender auf Start,
	// Ruhetage leer. Ein Tipp wählt den Tag (aria-pressed), darunter steht er mit Routine, Uhrzeit, Soll und Dauer und
	// „Ändern“ bzw. am Ruhetag „Trainingstag hinzufügen“; beides öffnet das Sheet des Tages. Jede Änderung geht sofort
	// an onchange(neuerPlan, text) – die Seite speichert und zeigt „Rückgängig“. Altdaten mit mehreren Einträgen je Tag:
	// der Tag zeigt den ersten (+1). `minutes(r)` liefert „ca. X min“ der Routine (optional).
	import BottomSheet from './BottomSheet.svelte';
	import KindIcon from './KindIcon.svelte';
	import { WEEKDAYS, planEntry } from './notify.js';
	import { WEEK_ORDER, dayShort, dayEntries, setDay, routineFor, isOptional } from './schedule.js';
	import { holder } from './gesture.js';
	import Check from '@lucide/svelte/icons/check';
	import Moon from '@lucide/svelte/icons/moon';
	import Plus from '@lucide/svelte/icons/plus';

	let { plan = [], list = [], reminder = true, onchange, minutes = null } = $props();

	const all = $derived(
		WEEK_ORDER.map((day) => {
			const entries = dayEntries(plan, day);
			const e = entries[0] || null;
			const r = routineFor(e, list);
			return { day, e, r, more: entries.length - 1, name: e ? r?.name || (e.kind === 'kraft' ? 'Kraft' : 'Ausdauer') : 'Ruhetag', kind: e ? r?.kind || e.kind : '' };
		})
	);
	const rows = $derived(all.filter((x) => x.e));
	const today = new Date().getDay();
	// gewählter Tag: anfangs heute (wie der Kalender auf Start)
	let selDay = $state(today);
	const sel = $derived(all.find((x) => x.day === selDay));

	let openDay = $state(null);
	// `fromAdd`: Sheet aus „Trainingstag hinzufügen“ – „Ruhetag“ ist dort keine Auswahl (der Tag soll ja Trainingstag werden)
	let fromAdd = $state(false);
	const keep = holder();
	const view = $derived(keep(openDay == null ? null : { ...all.find((x) => x.day === openDay), fromAdd }));
	const close = () => { openDay = null; fromAdd = false; };
	function openSel() {
		fromAdd = !sel.e;
		openDay = sel.day;
	}
	const subOf = (x) => [x.e.time, isOptional(x.e) ? 'Bonus' : 'zählt zum Soll', x.r && minutes ? `ca. ${minutes(x.r)}\u00a0min` : ''].filter(Boolean).join(' · ');

	function apply(entry, text) {
		const day = view.day;
		onchange?.(setDay(plan, day, entry), `${WEEKDAYS[day]}: ${text}`);
	}
	function pick(r) {
		if (!r) return apply(null, 'Ruhetag');
		const time = view.e?.time || '16:00';
		apply(planEntry(view.day, time, r, r.kind === 'ausdauer'), r.name);
	}
	function setTime(time) {
		if (!view.e || !/^\d{2}:\d{2}$/.test(time) || time === view.e.time) return;
		apply(planEntry(view.day, time, view.r, isOptional(view.e), view.e), time);
	}
	function setCounts(on) {
		if (!view.e) return;
		apply(planEntry(view.day, view.e.time, view.r, !on, view.e), on ? 'zählt zum Wochen-Soll' : 'Bonus');
	}
</script>

<div class="week card" data-week>
	<ul class="strip" aria-label="Wochenplan">
		{#each all as x (x.day)}
			<li>
				<button class:dayrow={!!x.e} class="dday" class:today={x.day === today} aria-pressed={x.day === selDay} data-day={x.day} data-kind={x.kind} onclick={() => (selDay = x.day)} aria-label="{dayShort(x.day)}{x.more > 0 ? ` +${x.more}` : ''} {x.e ? x.e.time : 'Ruhe'} – {WEEKDAYS[x.day]}: {x.e ? `${x.name}${isOptional(x.e) ? ', Bonus' : ''}` : 'Ruhetag'}">
					<span class="dl">{dayShort(x.day)}</span>
					<span class="dot" class:rest={!x.e}>{#if x.e}<KindIcon kind={x.kind} size="xs" />{/if}{#if x.more > 0}<span class="more">+{x.more}</span>{/if}</span>
					<span class="dt">{x.e ? x.e.time : 'Ruhe'}</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if sel}
		<div class="detail" data-detail={sel.day}>
			<span class="dtx">
				{#if sel.e}
					<b>{WEEKDAYS[sel.day]} · {sel.name}</b>
					<small>{subOf(sel)}</small>
				{:else}
					<b>{WEEKDAYS[sel.day]} · Ruhetag</b>
					<small>{rows.length ? 'Tippe einen anderen Tag an oder trag hier ein Training ein.' : 'Noch kein Trainingstag'}</small>
				{/if}
			</span>
			{#if sel.e}
				<button class="secondary chg" onclick={openSel} aria-label="{WEEKDAYS[sel.day]} ändern">Ändern</button>
			{:else}
				<button class="secondary chg" onclick={openSel} aria-label="Trainingstag hinzufügen: {WEEKDAYS[sel.day]}"><Plus aria-hidden="true" />Training</button>
			{/if}
		</div>
	{/if}
</div>

<BottomSheet open={openDay != null} onclose={close} title={view ? WEEKDAYS[view.day] : ''}>
	{#if view}
		{#if view.fromAdd && !view.e}
			<p class="mute addintro">Welche Routine am {WEEKDAYS[view.day]}? Danach Uhrzeit und Soll.</p>
		{/if}
		<div class="opts" role="radiogroup" use:radioGroup={{ follow: false }} aria-label="Routine am {WEEKDAYS[view.day]}">
			{#each list as r (r.id)}
				<button role="radio" class="opt" aria-checked={view.r?.id === r.id && !!view.e} onclick={() => pick(r)}>
					<KindIcon kind={r.kind} size="sm" />
					<span class="otx">{r.name}</span>
					{#if view.r?.id === r.id && view.e}<Check class="ok" aria-hidden="true" />{/if}
				</button>
			{/each}
			{#if view.e || !view.fromAdd}
				<button role="radio" class="opt" aria-checked={!view.e} onclick={() => pick(null)}>
					<span class="restico" aria-hidden="true"><Moon /></span>
					<span class="otx">Ruhetag</span>
					{#if !view.e}<Check class="ok" aria-hidden="true" />{/if}
				</button>
			{/if}
		</div>
		{#if view.e}
			<label class="trow">Uhrzeit <input type="time" value={view.e.time} onchange={(e) => setTime(e.currentTarget.value)} required /></label>
			<label class="switchrow">
				<span><b>Zählt zum Wochen-Soll</b><small>{isOptional(view.e) ? 'Bonus – zählt nicht ins Soll' : 'Kraft und Ausdauer dieser Routine zählen ins Soll'}</small></span>
				<input type="checkbox" role="switch" checked={!isOptional(view.e)} class="switch" onchange={(e) => setCounts(e.currentTarget.checked)} />
			</label>
		{/if}
		<p class="foot mute">
			{#if reminder}Erinnerung nur, wenn an dem Tag noch keine Einheit erfasst ist.{:else}Erinnerungen sind aus – <a href="/einstellungen#mitteilungen">Einstellungen</a>{/if}
		</p>
	{/if}
</BottomSheet>

<style>
	.week { padding: 6px 4px 0; overflow: hidden; }
	/* Wochenleiste: sieben gleich breite Tage, je ≥ 44 px breit bei 360 px (G) */
	.strip { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0; }
	.dday { width: 100%; min-height: 76px; display: grid; justify-items: center; align-content: center; gap: 5px; padding: 6px 0; border: 1px solid transparent; border-radius: var(--card-radius); background: transparent; font-weight: 400; }
	/* gewählt getönt wie ChoiceCard (N7): 1 px Rand + 1 px inset, damit nichts springt */
	.dday[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.dl { font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); }
	.dday.today .dl { color: var(--foreground); text-decoration: underline; text-underline-offset: 3px; }
	.dday[aria-pressed='true'] .dl, .dday[aria-pressed='true'] .dt { color: var(--primary-ink); }
	.dot { position: relative; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%; }
	.dot.rest { border: 1.5px dashed var(--control-border); }
	.dt { font-size: var(--fs-xs); line-height: 1.2; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.more { position: absolute; right: -6px; top: -4px; padding: 0 4px; border-radius: var(--radius-control); background: var(--muted); font-size: var(--fs-xs); color: var(--foreground); }
	.detail { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); margin: 6px -4px 0; padding: 8px 12px; border-top: 1px solid var(--border); }
	.dtx { flex: 1; min-width: 0; display: grid; gap: 2px; line-height: 1.3; }
	.dtx b { font-size: var(--fs-base); font-weight: 600; }
	.dtx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.chg { flex: none; gap: 4px; }
	.chg :global(svg) { width: 18px; height: 18px; }
	.restico { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--soft); color: var(--mute); }
	.restico :global(svg) { width: 18px; height: 18px; }
	.dayrow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.restline { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: var(--row-min); padding: 2px 4px 2px 12px; }
	.days + .restline { border-top: 1px solid var(--line); }
	.resttx { min-width: 0; font-size: var(--fs-md); color: var(--mute); }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	.addintro { margin: 0 0 8px; font-size: var(--fs-md); line-height: 1.4; }
	.opts { display: grid; gap: 2px; }
	.opt { justify-content: flex-start; gap: 12px; min-height: 52px; padding: 3px 7px; border: 1px solid transparent; background: transparent; text-align: left; font-weight: 500; font-size: var(--fs-lg); }
	/* Gewählt getönt wie ChoiceCard (N7, Korrektur B2, B37): 1 px Rand + 1 px inset, damit nichts springt */
	.opt[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.otx { flex: 1; min-width: 0; }
	.opt :global(.ok) { width: 22px; height: 22px; color: var(--mute); flex: none; }
	.opt[aria-checked='true'] :global(.ok) { color: var(--primary-ink); }
	.trow { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-weight: 600; }
	.trow input { width: 140px; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: var(--fs-lg); }
	.switchrow small { display: block; font-size: var(--fs-sm); color: var(--mute); line-height: 1.4; }
	.foot { margin: 4px 0 0; }
	.foot a { color: var(--info-ink); display: inline-flex; min-height: 44px; align-items: center; }
</style>
