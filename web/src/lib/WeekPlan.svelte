<script>
	// Wochenplan (Verschlanken V18 b, N21/N25): je Trainingstag eine Zeile, die Ruhetage zusammengefasst in einer Zeile
	// „Ruhetage: Di · Do · Sa · So“ mit „+ Tag“ (öffnet die Wahl des Wochentags, danach das Sheet des Tages im selben
	// Sheet – keine gestapelten Sheets). Antippen einer Zeile öffnet das Sheet des Tages; jede Änderung geht sofort an
	// onchange(neuerPlan, text) – die Seite speichert und zeigt „Rückgängig“. Altdaten mit mehreren Einträgen je Tag:
	// die Zeile zeigt den ersten (+1).
	import BottomSheet from './BottomSheet.svelte';
	import KindIcon from './KindIcon.svelte';
	import { WEEKDAYS, planEntry } from './notify.js';
	import { WEEK_ORDER, dayShort, dayEntries, setDay, routineFor, isOptional } from './schedule.js';
	import { holder } from './gesture.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Check from '@lucide/svelte/icons/check';
	import Moon from '@lucide/svelte/icons/moon';
	import Plus from '@lucide/svelte/icons/plus';

	let { plan = [], list = [], reminder = true, onchange } = $props();

	const all = $derived(
		WEEK_ORDER.map((day) => {
			const entries = dayEntries(plan, day);
			const e = entries[0] || null;
			const r = routineFor(e, list);
			return { day, e, r, more: entries.length - 1, name: e ? r?.name || (e.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag') : 'Ruhetag', kind: e ? r?.kind || e.kind : '' };
		})
	);
	const rows = $derived(all.filter((x) => x.e));
	const rest = $derived(all.filter((x) => !x.e));

	let openDay = $state(null);
	// „+ Tag“: erst den Wochentag wählen (nur Ruhetage), dann im selben Sheet die Routine, danach Uhrzeit und Soll.
	// `fromAdd`: Tag aus „+ Tag“ – „Ruhetag“ ist dort keine Auswahl (der Tag soll ja Trainingstag werden), dafür „Anderer Tag“.
	let adding = $state(false);
	let fromAdd = $state(false);
	const keep = holder();
	const view = $derived(keep(adding ? { add: true } : openDay == null ? null : { ...all.find((x) => x.day === openDay), fromAdd }));
	const close = () => { openDay = null; adding = false; fromAdd = false; };
	function addDay() {
		openDay = null;
		adding = true;
	}
	function chooseDay(day) {
		openDay = day;
		fromAdd = true;
		adding = false;
	}
	function openRow(day) {
		fromAdd = false;
		openDay = day;
	}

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
	{#if rows.length}
		<ul class="days" aria-label="Wochenplan">
			{#each rows as x (x.day)}
				<li>
					<button class="dayrow" onclick={() => openRow(x.day)} aria-label="{WEEKDAYS[x.day]}: {x.name}, {x.e.time}{isOptional(x.e) ? ', Bonus' : ''}">
						<span class="dl">{dayShort(x.day)}</span>
						<KindIcon kind={x.kind} size="sm" />
						<span class="txt">
							<b>{x.name}{#if x.more > 0}<span class="more">+{x.more}</span>{/if}</b>
							<small>{x.e.time}{isOptional(x.e) ? ' · Bonus' : ''}</small>
						</span>
						<ChevronRight class="chev" aria-hidden="true" />
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	{#if rest.length}
		<div class="restline" data-rest={rest.map((x) => x.day).join(',')}>
			<!-- Kurzform sichtbar, ausgeschrieben für Screenreader (aria-label an einem span sagen sie nicht an) -->
			<span class="resttx">
				{#if rows.length}<span aria-hidden="true">Ruhetage: {rest.map((x) => dayShort(x.day)).join(' · ')}</span><span class="sr">Ruhetage: {rest.map((x) => WEEKDAYS[x.day]).join(', ')}</span>{:else}Noch kein Trainingstag{/if}
			</span>
			<button class="tl-textbtn addday" aria-label="Trainingstag hinzufügen" onclick={addDay}><Plus aria-hidden="true" />Tag</button>
		</div>
	{/if}
</div>

<BottomSheet open={openDay != null || adding} onclose={close} title={view?.add ? 'Trainingstag hinzufügen' : view ? WEEKDAYS[view.day] : ''}>
	{#if view?.add}
		<p class="mute addintro">Welcher Ruhetag wird ein Trainingstag? Danach wählst du die Routine, dann Uhrzeit und Soll.</p>
		<div class="opts" role="group" aria-label="Wochentag">
			{#each rest as x (x.day)}
				<button class="opt" onclick={() => chooseDay(x.day)}>
					<span class="dl">{dayShort(x.day)}</span>
					<span class="otx">{WEEKDAYS[x.day]}</span>
					<ChevronRight class="ok" aria-hidden="true" />
				</button>
			{/each}
		</div>
	{:else if view}
		{#if view.fromAdd && !view.e}
			<button class="tl-textbtn backday" onclick={addDay}><ChevronLeft aria-hidden="true" />Anderer Tag</button>
		{/if}
		<div class="opts" role="radiogroup" aria-label="Routine am {WEEKDAYS[view.day]}">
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
	.week { padding: 0; overflow: hidden; }
	.days { list-style: none; margin: 0; padding: 0; }
	.days li + li { border-top: 1px solid var(--line); }
	/* Zeile je Trainingstag ≥ 56 px (N21) */
	.dayrow { width: 100%; min-height: 56px; justify-content: flex-start; gap: 12px; padding: 6px 12px; border: 0; border-radius: 0; background: transparent; text-align: left; font-weight: 400; }
	.dl { width: 28px; flex: none; font: 600 18px var(--disp); color: var(--mute); }
	.txt { flex: 1; display: grid; min-width: 0; line-height: 1.25; }
	.txt b { font-size: 16px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.txt small { font-size: 13px; color: var(--mute); }
	.more { margin-left: 6px; padding: 0 6px; border-radius: var(--radius-control); background: var(--soft); font-size: 12px; color: var(--ink); vertical-align: 2px; }
	.restico { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--soft); color: var(--mute); }
	.restico :global(svg) { width: 18px; height: 18px; }
	.dayrow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.restline { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: var(--row-min); padding: 2px 4px 2px 12px; }
	.days + .restline { border-top: 1px solid var(--line); }
	.resttx { min-width: 0; font-size: 14px; color: var(--mute); }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	.addday { flex: none; gap: 4px; }
	.backday { gap: 2px; margin: 0 0 4px -6px; padding: 0 6px; }
	.backday :global(svg) { width: 18px; height: 18px; }
	.addday :global(svg) { width: 18px; height: 18px; }
	.addintro { margin: 0 0 8px; font-size: 14px; line-height: 1.4; }
	.opts { display: grid; gap: 2px; }
	.opt { justify-content: flex-start; gap: 12px; min-height: 52px; padding: 3px 7px; border: 1px solid transparent; background: transparent; text-align: left; font-weight: 500; font-size: 16px; }
	/* Gewählt getönt wie ChoiceCard (N7, Korrektur B2, B37): 1 px Rand + 1 px inset, damit nichts springt */
	.opt[aria-checked='true'] { background: var(--primary-soft); color: var(--primary-ink); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
	.otx { flex: 1; min-width: 0; }
	.opt :global(.ok) { width: 22px; height: 22px; color: var(--mute); flex: none; }
	.opt[aria-checked='true'] :global(.ok) { color: var(--primary-ink); }
	.trow { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-weight: 600; }
	.trow input { width: 140px; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: 16px; }
	.switchrow small { display: block; font-size: 13px; color: var(--mute); line-height: 1.4; }
	.foot { margin: 4px 0 0; }
	.foot a { color: var(--info-ink); display: inline-flex; min-height: 44px; align-items: center; }
</style>
