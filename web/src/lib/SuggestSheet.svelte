<!--
	„Plan vorschlagen“ auf /plan: Schritt 1 Rahmen (nur für die Vorschau, nichts ins Profil), Schritt 2 Vorschau
	(Ziel-Zeile mit „Warum?“, Routinen mit „Warum?“, Sätze je Gruppe, Plan-Check vorher/nachher, Woche), Schritt 3 nach dem Anlegen
	„Wochenplan übernehmen?“. Angelegt wird nur mit „Als neue Routinen anlegen“, der Wochenplan ändert sich
	erst mit „Übernehmen“ (über die Seite, mit Rückgängig). Bestehende Routinen bleiben unverändert.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import WhySheet from './WhySheet.svelte';
	import VolumeTable from './VolumeTable.svelte';
	import Stepper from './Stepper.svelte';
	import OkText from './OkText.svelte';
	import { Button } from './components/ui/button';
	import { suggestPlan, frameOf, compareChecks, orderSources } from './suggest.js';
	import { createRoutine } from './routine.js';
	import { planEntry } from './notify.js';
	import { volumeRows } from './volume.js';
	import { dayShort, WEEK_ORDER } from './schedule.js';
	import { sourceOf } from './sources.js';
	import { restrictionsDecided, FOCUS_GROUPS, MINUTES } from './coach.js';
	import { trackingOf } from './exercises.js';
	import { readCardioLast } from './sections.js';
	import { untrack } from 'svelte';
	import Info from '@lucide/svelte/icons/info';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	const SPLIT_OPTS = [{ key: 'ganzkoerper', label: 'Ganzkörper A/B' }, { key: 'ober_unter', label: 'Ober/Unter' }];

	let { open = false, onclose, exercises = [], list = [], own = [], plan = [], coach = {}, profile = {}, body = [], entries = [], currentCheck = null, phaseKey, oncreated, onapply, onease } = $props();

	let step = $state(1);
	let form = $state({ kraft: '2', ausdauer: '1', minutes: 60, split: 'ganzkoerper' });
	let result = $state(null);
	let created = $state([]);
	let err = $state('');
	let busy = $state(false);
	let counts = $state(true);
	let why = $state(null);
	let scroll = $state(0); // Scrollstand der Vorschau: bleibt, während „Warum?“ das Sheet kurz schließt
	let wasOpen = false;

	// Beim Öffnen: Rahmen aus Trainingsprofil und aktuellem Plan, wieder bei Schritt 1
	$effect.pre(() => {
		if (open && !wasOpen) {
			const f = frameOf({ coach, exercises, current: { plan, list }, phaseKey, profile: $state.snapshot(profile), body: $state.snapshot(body) });
			form = { kraft: String(f.kraft), ausdauer: String(Math.min(3, f.ausdauer)), minutes: f.minutes, split: f.split };
			step = 1;
			result = null;
			created = [];
			err = '';
			counts = true;
			scroll = 0;
		}
		wasOpen = open;
	});

	const num = (v, min, max, fb) => {
		const n = Math.round(Number(String(v).replace(',', '.')));
		return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
	};
	const kraftN = $derived(num(form.kraft, 1, 6, 2));
	const ausdauerN = $derived(num(form.ausdauer, 0, 3, 1));
	const byKey = $derived(Object.fromEntries(exercises.map((e) => [e.key, e])));
	const focusText = $derived((coach?.focus || []).map((k) => FOCUS_GROUPS.find((g) => g.key === k)?.label).filter(Boolean).join(', '));
	const nRestr = $derived(restrictionsDecided(coach) ? coach.restrictions.length : 0);
	const nGoals = $derived(Array.isArray(coach?.goals) ? coach.goals.filter((g) => g?.weight > 0).length : 0);
	const profileLine = $derived(
		[focusText && `Schwerpunkt ${focusText}`, nRestr && `${nRestr} ${nRestr === 1 ? 'Einschränkung' : 'Einschränkungen'}`, nGoals && `${nGoals} ${nGoals === 1 ? 'Ziel' : 'Ziele'}`].filter(Boolean).join(' · ') || 'nichts angegeben'
	);

	function preview() {
		const c = $state.snapshot(coach) || {};
		const frame = { ...c, days: { kraft: kraftN, ausdauer: ausdauerN }, minutes: form.minutes, prefs: { ...(c.prefs || {}), split: kraftN === 2 ? form.split : c.prefs?.split } };
		result = suggestPlan({ coach: frame, profile: $state.snapshot(profile), body: $state.snapshot(body), exercises: $state.snapshot(exercises), entries, current: { plan: $state.snapshot(plan), list: $state.snapshot(list) }, phaseKey, now: new Date(), cardioLast: readCardioLast() });
		easeSeen = easeKey;
		err = '';
		step = 2;
	}

	// „Was fällt schwer?“: nach „Nicht nötig“ bzw. Rückgängig rechnet die Vorschau neu (ohne bzw. wieder mit Automatik)
	const easeKey = $derived(JSON.stringify([coach?.prefs?.floor, coach?.prefs?.impact]));
	let easeSeen = '';
	$effect(() => {
		if (step === 2 && easeKey !== easeSeen) untrack(preview);
	});
	function openEase() {
		const e = result?.ease;
		if (e) why = { title: 'Reihenfolge der Übungen', sources: orderSources(e.sources), data: { lines: e.lines }, ease: true };
	}
	function easeNotNeeded() {
		const e = result?.ease;
		why = null;
		if (e?.auto) onease?.(e.open);
	}

	const routineName = (e) => (e.routineId ? list.find((r) => r.id === e.routineId)?.name || 'Ausdauer' : result.routines[e.routineIndex]?.name || '');
	const week = $derived(
		result
			? WEEK_ORDER.map((day) => {
					const e = result.plan.find((x) => x.day === day);
					if (e) return { day, text: `${routineName(e)}${e.kind === 'ausdauer' ? (counts ? ' (zählt zum Soll)' : ' (Bonus)') : ''}`, time: e.time, kind: e.kind };
					const r = result.replaced.find((x) => x.day === day);
					if (r) return { day, text: `${r.routine?.name || 'Trainingstag'} → wird Ruhetag`, replaced: true };
					return { day, text: 'Ruhetag', rest: true };
				})
			: []
	);
	const hasEndurance = $derived(!!result?.plan.some((e) => e.kind === 'ausdauer'));
	const sameMinutes = $derived(result ? new Set(result.minutes.slice(0, result.routines.filter((r) => r.kind === 'kraft').length)).size === 1 : false);
	const kraftMinutes = $derived(result ? result.minutes.filter((_, i) => result.routines[i].kind === 'kraft') : []);
	const headLine = $derived(
		result
			? `${result.frame.kraft} ${result.frame.kraft === 1 ? 'Krafttag' : 'Krafttage'} · ${result.splitLabel} · ${sameMinutes ? 'je ' : ''}ca. ${sameMinutes ? kraftMinutes[0] : `${Math.min(...kraftMinutes)}–${Math.max(...kraftMinutes)}`} min`
			: ''
	);
	const cmp = $derived(result ? compareChecks(currentCheck?.items || [], result.check.items) : null);
	// Spalten „Aktuell | Vorschlag“ über die Soll/Ist-Felder von volumeRows
	const rows = $derived(
		result
			? volumeRows({ soll: currentCheck?.volume || { muscles: {}, groups: {} }, ist: result.volume }).map((r) => ({
					...r,
					cur: r.soll,
					new: r.ist,
					muscles: r.muscles.map((m) => ({ ...m, cur: m.soll, new: m.ist }))
				}))
			: []
	);

	const shorts = (sources) => sources.map((s) => (typeof s === 'number' ? sourceOf(s)?.short : s === 'F' ? 'Faustregel' : s === 'G' ? 'Setzung' : '')).filter(Boolean).join(', ');
	const itemText = (it) => {
		const ex = byKey[it.exercise];
		const time = trackingOf(ex) === 'time';
		return `${ex?.name || it.exercise} · ${it.sets} × ${it.reps}${time ? ' s' : ''}`;
	};
	const blockText = (b) => {
		if (b.type === 'cardio') return `${b.name} · ${Math.round((b.items[0]?.seconds || 0) / 60)} min`;
		if (b.type === 'check') return `${b.name} · ${b.items.map((it) => byKey[it.exercise]?.name || it.exercise).join(', ')}`;
		return b.name;
	};
	function openWhy(r, it) {
		const reasons = r.reasons[it.id] || [];
		why = { title: byKey[it.exercise]?.name || it.exercise, sources: orderSources(reasons.flatMap((x) => x.sources)), data: { lines: reasons.map((x) => x.text) } };
	}
	// Ziele (coachGoals.js): eine Zeile in der Vorschau, die Gründe je Ziel im „Warum?“
	function openGoals() {
		const g = result?.goals;
		if (g) why = { title: 'Deine Ziele', sources: orderSources(g.reasons.flatMap((x) => x.sources)), data: { lines: g.reasons.map((x) => x.text) } };
	}

	async function create() {
		if (busy || !result) return;
		if (!navigator.onLine) {
			err = 'Kein Netz – Routinen lassen sich nur online anlegen.';
			return;
		}
		busy = true;
		err = '';
		const made = [];
		try {
			for (const r of result.routines) made.push(await createRoutine($state.snapshot({ name: r.name, kind: r.kind, blocks: r.blocks }), [...own, ...made]));
			created = made;
			step = 3;
			await oncreated?.();
		} catch (e) {
			const msg = !e?.status ? 'Kein Netz' : e?.response?.message || e?.message || 'Fehler';
			err = `Nicht angelegt: ${msg}${made.length ? `. Angelegt: ${made.map((r) => r.name).join(', ')}` : ''}`;
			if (made.length) await oncreated?.();
		} finally {
			busy = false;
		}
	}

	function apply() {
		const next = result.plan.map((e) => {
			const r = e.routineId ? list.find((x) => x.id === e.routineId) || { id: e.routineId, kind: e.kind } : created[e.routineIndex];
			return planEntry(e.day, e.time, r, e.kind === 'ausdauer' ? !counts : false);
		});
		onapply?.(next);
		onclose?.();
	}
</script>

<BottomSheet open={open && !why} {onclose} title="Plan vorschlagen" bind:scrollTop={scroll}>
	{#if step === 1}
		<div class="sg">
			<div class="sg-field">
				<span class="sg-lbl">Krafttage</span>
				<Stepper bind:value={form.kraft} min={1} max={6} label="Krafttage" />
			</div>
			<div class="sg-field">
				<span class="sg-lbl">Ausdauertage</span>
				<Stepper bind:value={form.ausdauer} min={0} max={3} label="Ausdauertage" />
			</div>
			<div class="sg-field">
				<span class="sg-lbl" id="sg-min">Minuten je Krafttag</span>
				<div class="sg-chips" role="radiogroup" aria-labelledby="sg-min">
					{#each MINUTES as m (m)}
						<Chip class="sg-chip" checked={form.minutes === m} onclick={() => (form.minutes = m)}>{m}</Chip>
					{/each}
				</div>
			</div>
			{#if kraftN === 2}
				<div class="sg-field">
					<span class="sg-lbl" id="sg-split">Aufteilung</span>
					<Segment options={SPLIT_OPTS} value={form.split === 'ober_unter' ? 'ober_unter' : 'ganzkoerper'} labelledby="sg-split" onchange={(k) => (form.split = k)} />
				</div>
			{/if}
			<p class="sg-prof">Aus deinem Trainingsprofil: {profileLine}<a href="/einstellungen/training">Trainingsprofil bearbeiten</a></p>
			<p class="sg-note">Es wird nichts geändert, bis du die Routinen anlegst.</p>
			<Button class="h-12 w-full text-base" onclick={preview}>Vorschau zeigen</Button>
		</div>
	{:else if step === 2 && result}
		<div class="sg">
			<div class="sg-head">
				<b>{headLine}</b>
				{#if result.goals}
					<p class="sg-goals">
						<span>{result.goals.line}</span>
						<button type="button" class="sg-why" aria-label="Warum: Deine Ziele" onclick={openGoals}>Warum?</button>
					</p>
				{/if}
				{#if result.ease}
					<div class="sg-ease" data-ease-line>
						<p class="sg-goals">
							<span>{result.ease.line}</span>
							<button type="button" class="sg-why" aria-label="Warum: Reihenfolge der Übungen" onclick={openEase}>Warum?</button>
						</p>
						{#if result.ease.auto && onease}
							<button type="button" class="sg-not" onclick={easeNotNeeded}>Nicht nötig</button>
						{/if}
					</div>
				{/if}
				<ul class="sg-intro">
					{#each result.intro as t (t.text)}<li>{t.text}{#if shorts(t.sources)}<small>{' '}({shorts(t.sources)})</small>{/if}</li>{/each}
				</ul>
			</div>
			{#if result.warnings.length}
				<div class="sg-warn" role="note">
					<Info aria-hidden="true" />
					<ul>{#each result.warnings as w (w.id)}<li>{w.text}</li>{/each}</ul>
				</div>
			{/if}
			{#if result.notes.length}
				<Disclosure class="sg-more" variant="info" summary="Weitere Hinweise ({result.notes.length})">
					<ul class="sg-notes">{#each result.notes as n (n.id)}<li>{n.text}</li>{/each}</ul>
				</Disclosure>
			{/if}

			{#each result.routines as r, ri (ri)}
				<section class="sg-card" aria-label={r.name}>
					<h3>{r.name}</h3>
					<p class="sg-meta">ca. {result.minutes[ri]} min{#if result.sets[ri]}{' · '}{result.sets[ri]} Sätze{/if}</p>
					<ul class="sg-blocks">
						{#each r.blocks as b, bi (bi)}
							{#if b.type === 'sets'}
								<li class="sg-bname">{b.name}</li>
								{#each b.items as it (it.id)}
									<li class="sg-item">
										<span class="sg-grp">{it.group || ''}</span>
										<span class="sg-itx">{itemText(it)}</span>
										<button type="button" class="sg-why" aria-label="Warum: {byKey[it.exercise]?.name || it.exercise}" onclick={() => openWhy(r, it)}>Warum?</button>
									</li>
								{/each}
							{:else}
								<li class="sg-btx">{blockText(b)}{#if b.optional}<small>{' · '}weglassbar</small>{/if}</li>
							{/if}
						{/each}
					</ul>
				</section>
			{/each}

			<section class="sg-sec">
				<h3>Sätze je Gruppe</h3>
				<VolumeTable {rows} cols={['cur', 'new']} labels={{ name: 'Gruppe', cur: 'Aktuell', new: 'Vorschlag' }} />
			</section>

			<section class="sg-sec">
				<h3>Plan-Check</h3>
				<p class="sg-text">Aktuell {cmp.before} {cmp.before === 1 ? 'Hinweis' : 'Hinweise'} · Vorschlag {cmp.after} {cmp.after === 1 ? 'Hinweis' : 'Hinweise'}</p>
				<ul class="sg-lines">
					{#each cmp.lines as l, i (i)}<li class={l.kind}>{l.text}</li>{/each}
					{#each cmp.infos as it (it.key)}<li class="info">Info: {it.title}</li>{/each}
				</ul>
			</section>

			<section class="sg-sec">
				<h3>Woche</h3>
				{@render weekList()}
				{#if hasEndurance}
					<label class="sg-switch">
						<span><b>Ausdauertag zählt zum Soll</b><small>Für 150 min Ausdauer pro Woche (WHO)</small></span>
						<input type="checkbox" role="switch" class="switch" bind:checked={counts} />
					</label>
				{/if}
			</section>

			{#if err}<p class="sg-err" role="alert">{err}</p>{/if}
			<Button class="h-12 w-full text-base" disabled={busy} aria-busy={busy} onclick={create}>{busy ? 'Legt an …' : 'Als neue Routinen anlegen'}</Button>
			<Button variant="outline" class="h-12 w-full text-base" onclick={() => (step = 1)}>Zurück</Button>
		</div>
	{:else if step === 3 && result}
		<div class="sg">
			<p class="sg-ok"><OkText ok text={`${created.length} ${created.length === 1 ? 'Routine' : 'Routinen'} angelegt. Deine bisherigen Routinen bleiben.`} /></p>
			<section class="sg-card" aria-label="Wochenplan übernehmen?">
				<h3>Wochenplan übernehmen?</h3>
				{@render weekList()}
				{#if hasEndurance}
					<label class="sg-switch">
						<span><b>Ausdauertag zählt zum Soll</b><small>Für 150 min Ausdauer pro Woche (WHO)</small></span>
						<input type="checkbox" role="switch" class="switch" bind:checked={counts} />
					</label>
				{/if}
			</section>
			<Button class="h-12 w-full text-base" onclick={apply}>Übernehmen</Button>
			<Button variant="outline" class="h-12 w-full text-base" onclick={() => onclose?.()}>Nicht jetzt</Button>
		</div>
	{/if}
</BottomSheet>

{#snippet weekList()}
	<ul class="sg-week">
		{#each week as w (w.day)}
			<li class:rest={w.rest} class:replaced={w.replaced}>
				<b>{dayShort(w.day)}</b>
				<span>{w.text}</span>
				{#if w.time}<small>{w.time}</small>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<WhySheet item={why} onclose={() => (why = null)} onnever={why?.ease && result?.ease?.auto && onease ? easeNotNeeded : null} neverLabel="Nicht nötig" />

<style>
	.sg { display: grid; gap: 14px; }
	.sg-field { display: grid; gap: 6px; }
	.sg-lbl { font-weight: 600; }
	.sg-chips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
	.sg-chips :global(.sg-chip) { padding: 0; font-variant-numeric: tabular-nums; }
	.sg-prof { margin: 0; display: grid; gap: 2px; font-size: 15px; line-height: 1.4; }
	.sg-prof a { display: inline-flex; align-items: center; min-height: 44px; width: fit-content; color: var(--info-ink); font-weight: 600; }
	.sg-note, .sg-text { margin: 0; font-size: 14px; line-height: 1.4; color: var(--mute); }
	.sg-head { display: grid; gap: 6px; }
	.sg-head b { font-size: 17px; }
	.sg-goals { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); column-gap: 4px; align-items: center; font-size: 15px; line-height: 1.4; overflow-wrap: anywhere; }
	.sg-ease { display: grid; justify-items: start; }
	.sg-not { min-height: 44px; padding: 0 4px; border: 0; background: transparent; color: var(--info-ink); font-size: 15px; font-weight: 600; }
	.sg-intro { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: 14px; line-height: 1.4; color: var(--mute); }
	.sg-intro small { font-size: 13px; }
	.sg-warn { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 10px; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--radius-control); background: var(--soft); }
	.sg-warn :global(svg) { width: 20px; height: 20px; color: var(--info-ink); }
	.sg-notes { margin: 4px 0 0; padding-left: 20px; display: grid; gap: 6px; font-size: 14px; line-height: 1.4; color: var(--mute); overflow-wrap: anywhere; }
	.sg-warn ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }
	.sg-card { display: grid; gap: 4px; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--card-radius); background: var(--card); }
	.sg-card h3, .sg-sec h3 { margin: 0; font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
	.sg-meta { margin: 0 0 4px; font-size: 14px; color: var(--mute); }
	.sg-blocks { list-style: none; margin: 0; padding: 0; display: grid; }
	.sg-btx { padding: 6px 0; font-size: 14px; color: var(--mute); overflow-wrap: anywhere; }
	.sg-bname { padding: 6px 0 2px; font-size: 14px; font-weight: 600; }
	.sg-item { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(44px, auto); column-gap: 4px; align-items: center; min-height: 44px; border-top: 1px solid var(--line); font-size: 15px; }
	.sg-grp { font-weight: 600; color: var(--mute); }
	.sg-itx { overflow-wrap: anywhere; padding: 4px 0; }
	.sg-why { min-width: 44px; min-height: 44px; padding: 0; border: 0; background: transparent; color: var(--info-ink); font-size: 13px; font-weight: 500; }
	.sg-sec { display: grid; gap: 8px; }
	.sg-lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }
	.sg-lines .info { color: var(--mute); }
	.sg-week { list-style: none; margin: 0; padding: 0; display: grid; }
	.sg-week li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 8px; align-items: baseline; padding: 6px 0; border-top: 1px solid var(--line); font-size: 15px; overflow-wrap: anywhere; }
	.sg-week li:first-child { border-top: 0; }
	.sg-week b { color: var(--mute); }
	.sg-week small { font-size: 13px; color: var(--mute); font-variant-numeric: tabular-nums; }
	.sg-week .rest span { color: var(--mute); }
	.sg-week .replaced span { font-weight: 600; }
	.sg-switch { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.sg-switch b { display: block; font-size: 16px; }
	.sg-switch small { display: block; font-size: 13px; color: var(--mute); line-height: 1.4; }
	.sg-err { margin: 0; color: var(--destructive-ink); font-size: 14px; }
	.sg-ok { margin: 0; font-size: 16px; font-weight: 600; }
</style>
