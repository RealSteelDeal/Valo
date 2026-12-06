<script>
	// Wochenplan: immer 7 Zeilen Mo–So, je Tag eine Routine oder Ruhetag. Antippen öffnet das Sheet des
	// Tages; jede Änderung geht sofort an onchange(neuerPlan, text) – die Seite speichert und zeigt
	// „Rückgängig“. Altdaten mit mehreren Einträgen je Tag: die Zeile zeigt den ersten (+1).
	import BottomSheet from './BottomSheet.svelte';
	import KindIcon from './KindIcon.svelte';
	import { WEEKDAYS, planEntry } from './notify.js';
	import { WEEK_ORDER, dayShort, dayEntries, setDay, routineFor, isOptional } from './schedule.js';
	import { holder } from './gesture.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Check from '@lucide/svelte/icons/check';
	import Moon from '@lucide/svelte/icons/moon';

	let { plan = [], list = [], reminder = true, onchange } = $props();

	const rows = $derived(
		WEEK_ORDER.map((day) => {
			const all = dayEntries(plan, day);
			const e = all[0] || null;
			const r = routineFor(e, list);
			return { day, e, r, more: all.length - 1, name: e ? r?.name || (e.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag') : 'Ruhetag', kind: e ? r?.kind || e.kind : '' };
		})
	);

	let openDay = $state(null);
	const keep = holder();
	const view = $derived(keep(openDay == null ? null : rows.find((x) => x.day === openDay)));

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
		apply(planEntry(view.day, time, view.r, isOptional(view.e)), time);
	}
	function setCounts(on) {
		if (!view.e) return;
		apply(planEntry(view.day, view.e.time, view.r, !on), on ? 'zählt zum Wochen-Soll' : 'Bonus');
	}
</script>

<ul class="week card" aria-label="Wochenplan">
	{#each rows as x (x.day)}
		<li>
			<button class="dayrow" class:rest={!x.e} onclick={() => (openDay = x.day)} aria-label="{WEEKDAYS[x.day]}: {x.name}{x.e ? `, ${x.e.time}${isOptional(x.e) ? ', Bonus' : ''}` : ''}">
				<span class="dl">{dayShort(x.day)}</span>
				{#if x.e}<KindIcon kind={x.kind} size="sm" />{:else}<span class="restico" aria-hidden="true"><Moon /></span>{/if}
				<span class="txt">
					<b>{x.name}{#if x.more > 0}<span class="more">+{x.more}</span>{/if}</b>
					{#if x.e}<small>{x.e.time}{isOptional(x.e) ? ' · Bonus' : ''}</small>{/if}
				</span>
				<ChevronRight class="chev" aria-hidden="true" />
			</button>
		</li>
	{/each}
</ul>

<BottomSheet open={openDay != null} onclose={() => (openDay = null)} title={view ? WEEKDAYS[view.day] : ''}>
	{#if view}
		<div class="opts" role="radiogroup" aria-label="Routine am {WEEKDAYS[view.day]}">
			{#each list as r (r.id)}
				<button role="radio" class="opt" aria-checked={view.r?.id === r.id && !!view.e} onclick={() => pick(r)}>
					<KindIcon kind={r.kind} size="sm" />
					<span class="otx">{r.name}</span>
					{#if view.r?.id === r.id && view.e}<Check class="ok" aria-hidden="true" />{/if}
				</button>
			{/each}
			<button role="radio" class="opt" aria-checked={!view.e} onclick={() => pick(null)}>
				<span class="restico" aria-hidden="true"><Moon /></span>
				<span class="otx">Ruhetag</span>
				{#if !view.e}<Check class="ok" aria-hidden="true" />{/if}
			</button>
		</div>
		{#if view.e}
			<label class="trow">Uhrzeit <input type="time" value={view.e.time} onchange={(e) => setTime(e.currentTarget.value)} required /></label>
			<label class="switchrow">
				<span><b>Zählt zum Wochen-Soll</b><small>{isOptional(view.e) ? 'Bonus – zählt nicht ins Soll' : 'Krafttage und Zone 2 dieser Routine zählen ins Soll'}</small></span>
				<input type="checkbox" role="switch" checked={!isOptional(view.e)} class="switch" onchange={(e) => setCounts(e.currentTarget.checked)} />
			</label>
		{/if}
		<p class="foot mute">
			{#if reminder}Erinnerung nur, wenn an dem Tag noch keine Einheit erfasst ist.{:else}Erinnerungen sind aus – <a href="/einstellungen#mitteilungen">Einstellungen</a>{/if}
		</p>
	{/if}
</BottomSheet>

<style>
	.week { list-style: none; margin: 0; padding: 0; overflow: hidden; }
	.week li + li { border-top: 1px solid var(--line); }
	.dayrow { width: 100%; min-height: var(--row-min-sub); justify-content: flex-start; gap: 12px; padding: 6px 12px; border: 0; border-radius: 0; background: transparent; text-align: left; font-weight: 400; }
	.dl { width: 28px; flex: none; font: 600 18px var(--disp); color: var(--mute); }
	.txt { flex: 1; display: grid; min-width: 0; line-height: 1.25; }
	.txt b { font-size: 16px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.txt small { font-size: 13px; color: var(--mute); }
	.rest .txt b { font-weight: 500; color: var(--mute); }
	.more { margin-left: 6px; padding: 0 6px; border-radius: var(--radius-control); background: var(--soft); font-size: 12px; color: var(--ink); vertical-align: 2px; }
	.restico { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--soft); color: var(--mute); }
	.restico :global(svg) { width: 18px; height: 18px; }
	.dayrow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.opts { display: grid; gap: 2px; }
	.opt { justify-content: flex-start; gap: 12px; min-height: 52px; padding: 4px 8px; border: 0; background: transparent; text-align: left; font-weight: 500; font-size: 16px; }
	.opt[aria-checked='true'] { background: var(--soft); }
	.otx { flex: 1; min-width: 0; }
	.opt :global(.ok) { width: 22px; height: 22px; color: var(--icon); flex: none; }
	.trow { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-weight: 600; }
	.trow input { width: 140px; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: 16px; }
	.switchrow small { display: block; font-size: 13px; color: var(--mute); line-height: 1.4; }
	.foot { margin: 4px 0 0; }
	.foot a { color: var(--info-ink); display: inline-flex; min-height: 44px; align-items: center; }
</style>
