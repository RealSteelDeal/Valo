<script>
	import { onMount } from 'svelte';
	import { listOut, listFlip } from '$lib/motion';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import LineChart from '$lib/LineChart.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { holder } from '$lib/gesture';
	import { fmtNum } from '$lib/chart';
	import { dayKey } from '$lib/phase';
	import { readProfile, saveProfile, validateProfile, profileValues, profileField } from '$lib/profile';
	import {
		MEASURES, MEASURE, measureValue, bodyLog, saveEntry, deleteEntry, series, latest, trend, movingAverage,
		weeklyRate, goalForecast, bmi, bmiClass, waistToHeight, whtrClass, bodyCsv, profileFromLog, milestoneState, milestoneView, chartMilestones, weeksUntil
	} from '$lib/body';
	import { bodyMore, syncGoalStart, markSeen } from '$lib/bodyMore';
	import Flag from '@lucide/svelte/icons/flag';
	import Check from '@lucide/svelte/icons/check';
	import Scale from '@lucide/svelte/icons/scale';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Target from '@lucide/svelte/icons/target';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Ruler from '@lucide/svelte/icons/ruler';
	import Percent from '@lucide/svelte/icons/percent';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Download from '@lucide/svelte/icons/download';
	import Trash from '@lucide/svelte/icons/trash';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import List from '@lucide/svelte/icons/list';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import ActivityRow from '$lib/ActivityRow.svelte';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Plus from '@lucide/svelte/icons/plus';
	import { readActivityQueue, onActivityQueue, flushActivitiesIfWaiting } from '$lib/activityOutbox';

	const RANGES = [['30', '30 T', 30], ['90', '90 T', 90], ['365', '1 J', 365], ['all', 'Alle', null]];
	const RANGE_OPTS = RANGES.map(([key, label]) => ({ key, label }));
	const emptyForm = () => Object.fromEntries(MEASURES.map((m) => [m.key, '']));
	const today = () => dayKey(new Date());

	let log = $state(bodyLog.get());
	let prof = $state(readProfile());
	const pv = $derived(profileValues(prof));
	let more = $state(bodyMore.get());
	// Erst nach dem Abgleich prüfen, ob der Start der Zwischenziele passt und was neu erreicht ist, damit ein anderes
	// Gerät den Hinweis nicht ein zweites Mal auslöst.
	let ready = $state(false);
	let mileMsg = $state('');

	let fDate = $state(today());
	let form = $state(emptyForm());
	// Eingetippt, aber noch nicht gespeichert: Ein Update lädt dann nicht neu (appUpdate.js).
	const formDirty = $derived(Object.values(form).some((v) => String(v ?? '').trim()));
	let formMsg = $state(null);
	const existing = $derived(log.find((e) => e.date === fDate));

	let metric = $state('kg');
	let range = $state('90');
	let showAll = $state(false);

	const kgS = $derived(series(log, 'kg'));
	const lastKg = $derived(kgS.at(-1) ?? null);
	const avg = $derived(movingAverage(kgS));
	const rate = $derived(weeklyRate(kgS));
	const change = $derived(trend(log, 30));
	const goal = $derived(goalForecast(lastKg?.value, pv.goal_kg, rate));
	// Zwischenziele nur zum gespeicherten Start desselben Ziels; sonst setzt der $effect unten erst einen neuen Start.
	const goalStart = $derived(more.goal && pv.goal_kg != null && Math.round(more.goal.kg * 100) === Math.round(pv.goal_kg * 100) ? more.goal : null);
	const miles = $derived(milestoneState(avg, goalStart, { rate }));
	// Kachel misst „erreicht“ am letzten Eintrag, die Zwischenziele am Ø 7 Tage: Ist das Ziel laut Kachel erreicht,
	// entfällt die Unterzeile, sonst stünde „erreicht“ neben einem offenen Zwischenziel.
	const nextMile = $derived(miles?.next && !miles.next.goal && !goal?.reached ? miles.next : null);
	const mileView = $derived(milestoneView(miles));
	const bmiV = $derived(bmi(lastKg?.value, pv.height_cm));
	const waist = $derived(latest(log, 'waist'));
	const whtr = $derived(waistToHeight(waist?.value, pv.height_cm));
	const fat = $derived(latest(log, 'fat'));
	const fatChange = $derived(trend(log, 30, new Date(), 'fat'));

	const metrics = $derived(MEASURES.filter((m) => m.key === 'kg' || log.some((e) => e[m.key] != null)));
	// Verschwindet der letzte Wert des gewählten Maßes, zeigt der Verlauf wieder das Gewicht.
	const shown = $derived(metrics.some((x) => x.key === metric) ? metric : 'kg');
	const m = $derived(MEASURE[shown]);
	const chart = $derived.by(() => {
		const all = series(log, shown);
		const days = RANGES.find((r) => r[0] === range)[2];
		const from = days ? dayKey(new Date(Date.now() - days * 864e5)) : '';
		const inRange = (p) => p.date >= from;
		const toPt = (p) => ({ date: new Date(p.date + 'T12:00'), value: p.value });
		const pts = all.filter(inRange).map(toPt);
		// 7-Tage-Mittel über den ganzen Verlauf rechnen, damit der Anfang des Ausschnitts nicht zu wenig Werte hat.
		const tr = shown === 'kg' ? movingAverage(all).filter(inRange).map(toPt) : null;
		const g = shown === 'kg' ? pv.goal_kg : null;
		const vals = pts.concat(tr ?? []).map((p) => p.value).concat(g ?? []);
		const marks = shown === 'kg' ? chartMilestones(miles).map((x) => ({ value: x.kg, label: `Zwischenziel ${fmt(x.kg)} kg${x.reached ? ' erreicht' : ''}`, reached: !!x.reached })) : [];
		return { pts, tr, goal: g, marks, yMin: vals.length ? Math.floor(Math.min(...vals) - 1) : 0, older: all.length > pts.length };
	});

	const fmt = (v, d = 1) => fmtNum(v, d);
	const signed = (v, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v))}${unit ? ` ${unit}` : ''}`;
	const fmtDay = (key, opts = { day: '2-digit', month: '2-digit', year: 'numeric' }) => new Date(key + 'T12:00').toLocaleDateString('de-AT', opts);
	const entryText = (e) => MEASURES.filter((x) => e[x.key] != null).map((x) => (x.key === 'kg' ? `${fmt(e.kg)} kg` : `${x.label} ${fmt(e[x.key])} ${x.unit}`)).join(' · ');
	const shortDay = (key) => fmtDay(key, { day: 'numeric', month: 'numeric' });
	/** Zeile der Liste „Zwischenziele“: Zustand, Icon und Text (Musterbuch `charts` → „Zwischenziele“). */
	function mileRow(x) {
		const isNext = miles.next?.kg === x.kg && miles.next?.goal === x.goal;
		const state = x.reached ? 'done' : isNext ? 'next' : 'open';
		const when = isNext ? weeksUntil(miles.next.date) : '';
		const meta = x.reached ? `erreicht am ${shortDay(x.reached)}` : isNext ? ['nächstes', when].filter(Boolean).join(' · ') : 'danach';
		return { state, icon: x.reached ? Check : x.goal ? Target : Flag, meta: x.goal ? (x.reached || isNext ? `Ziel · ${meta}` : 'Ziel') : meta };
	}
	function mileText(kgs) {
		const g = miles?.list.find((x) => x.goal);
		if (g && kgs.includes(g.kg)) return `Ziel ${fmt(g.kg)} kg erreicht.`;
		const list = kgs.map((v) => `${fmt(v)} kg`);
		return list.length > 1 ? `Zwischenziele ${list.slice(0, -1).join(', ')} und ${list.at(-1)} erreicht.` : `Zwischenziel ${list[0]} erreicht.`;
	}
	// Start der Zwischenziele angleichen (Ziel anderswo geändert) und neu Erreichtes einmal melden. Schreibt nur hier,
	// nie beim Rendern; nach dem Schreiben kommt der neue Stand über bodyMore.on() und die Bedingung ist erfüllt.
	$effect(() => {
		if (!ready) return;
		if (syncGoalStart({ goalKg: pv.goal_kg, log: $state.snapshot(log), profileKg: pv.weight_kg })) return;
		const fresh = miles?.fresh ?? [];
		if (!fresh.length) return;
		mileMsg = mileText(fresh);
		markSeen(fresh);
	});

	const WHTR_TEXT = { gesund: 'gesunder Bereich', 'erhöht': 'erhöhtes Gesundheitsrisiko', hoch: 'weiter erhöhtes Risiko' };

	/** Eingaben prüfen: { values } oder { error }. Leere Felder: `keepEmpty` = als '' mitgeben (löschen). */
	function collect(values, keepEmpty) {
		const out = {};
		for (const x of MEASURES) {
			const raw = String(values[x.key] ?? '').trim();
			if (!raw) { if (keepEmpty) out[x.key] = ''; continue; }
			if (measureValue(x.key, raw) == null) return { error: `${x.label}: bitte ${fmt(x.min, 0)}–${fmt(x.max, 0)} ${x.unit}` };
			out[x.key] = raw;
		}
		return { values: out };
	}

	async function afterSave(keys, setMsg = () => {}) {
		if (!metrics.some((x) => x.key === metric)) metric = 'kg'; // letzter Wert des gewählten Maßes gelöscht
		profileFromLog(log, keys);
		await bodyLog.sync();
		profileFromLog(bodyLog.get(), keys); // nach dem Zusammenführen kann ein anderes Gerät Neueres haben
		if (bodyLog.pending()) setMsg('Auf dem Gerät gespeichert – wird übertragen, sobald Netz da ist.');
	}

	function save() {
		if (!fDate || fDate > today()) { formMsg = { text: 'Bitte ein Datum bis heute wählen.', ok: false }; return; }
		const r = collect(form, false);
		if (r.error) { formMsg = { text: r.error, ok: false }; return; }
		if (!Object.keys(r.values).length) { formMsg = { text: 'Bitte mindestens einen Wert eintragen.', ok: false }; return; }
		log = saveEntry(fDate, r.values);
		form = emptyForm();
		formMsg = { text: 'Gespeichert', ok: true };
		afterSave(Object.keys(r.values), (t) => (formMsg = { text: t, ok: true }));
	}

	// Eintrag bearbeiten / löschen
	const keepEdit = holder();
	let edit = $state(null);
	const ev = $derived(keepEdit(edit));
	function openEdit(e) {
		edit = { date: e.date, values: Object.fromEntries(MEASURES.map((x) => [x.key, e[x.key] != null ? fmt(e[x.key]) : ''])), err: '', confirm: false };
	}
	function saveEdit() {
		const r = collect(edit.values, true);
		if (r.error) { edit.err = r.error; return; }
		const date = edit.date, before = log.find((e) => e.date === date) || {};
		log = saveEntry(date, r.values);
		const after = log.find((e) => e.date === date) || {};
		edit = null;
		afterSave(MEASURES.map((x) => x.key).filter((k) => before[k] !== after[k]));
	}
	function removeEdit() {
		if (!edit.confirm) { edit.confirm = true; return; }
		const date = edit.date, before = log.find((e) => e.date === date) || {};
		log = deleteEntry(date);
		edit = null;
		afterSave(Object.keys(before).filter((k) => k !== 'date'));
	}

	// Größe und Ziel (am Körperprofil)
	const keepGoal = holder();
	let goalEdit = $state(null);
	const gv = $derived(keepGoal(goalEdit));
	const goalErr = $derived(goalEdit ? validateProfile({ ...readProfile(), ...goalEdit }) : {});
	function openGoal() {
		goalEdit = { height_cm: prof.height_cm, goal_kg: prof.goal_kg ? String(prof.goal_kg).replace('.', ',') : '' };
	}
	function saveGoal() {
		if (goalErr.height_cm || goalErr.goal_kg) return;
		prof = { ...readProfile(), height_cm: goalEdit.height_cm, goal_kg: goalEdit.goal_kg };
		saveProfile(prof);
		// Neues Ziel = neuer Start der Zwischenziele (aktuelles Ø 7 Tage); dasselbe Ziel behält seinen Start.
		const v = profileValues(prof);
		syncGoalStart({ goalKg: v.goal_kg, log: $state.snapshot(log), profileKg: v.weight_kg });
		goalEdit = null;
	}

	function download() {
		const blob = new Blob(['﻿' + bodyCsv(log)], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `koerper-${today()}.csv`;
		document.body.append(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 2000);
	}

	// Aktivitäten außerhalb des Studios (Ebene 2): die letzten 3 aus Server und Warteschlange; wartende gehen vor.
	const ACT_NOTICE = { gespeichert: ['ok', 'Aktivität gespeichert.'], wartet: ['status', 'Offline – wird gespeichert und später hochgeladen.'], geloescht: ['ok', 'Aktivität gelöscht.'] };
	let actNotice = $state(null);
	let actServer = $state(null); // null = lädt
	let actOffline = $state(false);
	let actQueue = $state(readActivityQueue());
	// Eben hochgeladen: bleibt sichtbar, auch wenn ein gleichzeitig laufender Abruf ihn noch nicht kannte.
	let actUploaded = $state([]);
	const activities = $derived.by(() => {
		const waiting = new Set(actQueue.map((a) => a.client_id));
		const known = new Set((actServer || []).map((a) => a.id));
		const server = actServer ? [...actServer, ...actUploaded.filter((a) => !known.has(a.id))] : null;
		return [
			...actQueue.map((a) => ({ ...a, pending: true, href: `/koerper/aktivitaet?pending=${encodeURIComponent(a.client_id)}` })),
			...(server || []).filter((a) => !waiting.has(a.client_id)).map((a) => ({ ...a, href: `/koerper/aktivitaet?id=${encodeURIComponent(a.id)}` }))
		]
			.sort((x, y) => new Date(String(y.started).replace(' ', 'T')) - new Date(String(x.started).replace(' ', 'T')))
			.slice(0, 3);
	});
	const ACT_FIELDS = 'id,started,duration_min,type,intensity,km,client_id';
	async function loadActivities() {
		try {
			actServer = (await pb.collection('activities').getList(1, 3, { sort: '-started', fields: ACT_FIELDS })).items;
			actOffline = false;
		} catch {
			actServer = actServer ?? [];
			actOffline = true;
		}
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const n = new URLSearchParams(location.search).get('aktivitaet');
		if (ACT_NOTICE[n]) {
			actNotice = ACT_NOTICE[n];
			history.replaceState(history.state, '', location.pathname);
		}
		const offBody = bodyLog.on((v) => (log = v));
		const offProf = profileField.on(() => (prof = readProfile()));
		const offMore = bodyMore.on((v) => (more = v));
		// Eben hochgeladen: in die Liste übernehmen, bis der nächste Abruf ihn ohnehin bringt.
		const offAct = onActivityQueue((items, uploaded) => {
			actQueue = items;
			if (uploaded) actUploaded = [...actUploaded.filter((a) => a.id !== uploaded.id), uploaded];
		});
		Promise.all([bodyLog.sync(), profileField.sync(), bodyMore.sync()]).finally(() => (ready = true));
		loadActivities();
		flushActivitiesIfWaiting(); // nach einem gescheiterten Upload nicht erst beim nächsten Kaltstart
		return () => { offBody(); offProf(); offMore(); offAct(); };
	});
</script>

<main>
	<PageHeader title="Körper" />
	{#if actNotice}<Message class="actnotice" kind={actNotice[0]} box text={actNotice[1]} />{/if}
	{#if mileMsg}<p class="milemsg" role="status"><OkText text={mileMsg} ok /></p>{/if}

	<section class="card entry">
		<SectionTitle icon={PencilLine} title="Eintragen" />
		<form novalidate data-unsaved={formDirty ? '' : undefined} onsubmit={(e) => { e.preventDefault(); save(); }}>
			<div class="row">
				<label class="date">Tag <input type="date" bind:value={fDate} max={today()} /></label>
				<label>Gewicht (kg) <input inputmode="decimal" bind:value={form.kg} placeholder={lastKg ? fmt(lastKg.value) : 'z. B. 75,5'} aria-label="Gewicht in kg" /></label>
			</div>
			<Disclosure class="more" summary="Körperfett und Umfänge" style="--dc-size: 15px">
				<div class="grid2">
					{#each MEASURES.filter((x) => x.key !== 'kg') as x (x.key)}
						{@const prev = latest(log, x.key)}
						<label>{x.label} ({x.unit}) <input inputmode="decimal" bind:value={form[x.key]} placeholder={prev ? fmt(prev.value) : 'optional'} /></label>
					{/each}
				</div>
				<p class="mute small">Taille: Mitte zwischen unterster Rippe und Beckenkamm (knapp über dem Bauchnabel), normal ausatmen, dann messen. Alle Umfänge immer an derselben Stelle und zur gleichen Tageszeit.</p>
			</Disclosure>
			{#if existing}<p class="mute small">Für diesen Tag gibt es schon Werte ({entryText(existing)}). Neue Werte ersetzen sie, leere Felder bleiben.</p>{/if}
			<button class="primary">Speichern</button>
			{#if formMsg}<p class="mute small" role="status"><OkText text={formMsg.text} ok={formMsg.ok} /></p>{/if}
		</form>
	</section>

	<section class="tiles" aria-label="Kennzahlen">
		<div class="tile">
			<span class="k"><Scale aria-hidden="true" />Gewicht</span>
			<b class="v">{lastKg ? `${fmt(lastKg.value)}` : '–'}<small>&nbsp;kg</small></b>
			<span class="mute">{lastKg ? (avg.length > 1 ? `Ø 7 Tage ${fmt(avg.at(-1).value)} kg` : fmtDay(lastKg.date)) : 'noch kein Eintrag'}</span>
		</div>
		<div class="tile">
			<span class="k"><TrendingUp aria-hidden="true" />30 Tage</span>
			<b class="v">{change ? signed(change.diff) : '–'}<small>&nbsp;kg</small></b>
			<span class="mute">{change ? `seit ${fmtDay(change.from.date, { day: '2-digit', month: '2-digit' })}` : 'ab dem 2. Eintrag'}</span>
		</div>
		<button class="tile act" onclick={openGoal}>
			<span class="k"><Target aria-hidden="true" />Ziel</span>
			{#if goal}
				<b class="v">{goal.reached ? 'erreicht' : signed(goal.rest)}{#if !goal.reached}<small>&nbsp;kg</small>{/if}</b>
				<span class="mute">{goal.reached ? `Ziel ${fmt(pv.goal_kg)} kg` : goal.date ? `≈ ${goal.date.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: '2-digit' })} bei ${signed(rate, 'kg')}/Woche` : `bis ${fmt(pv.goal_kg)} kg`}</span>
			{:else}
				<b class="v">–</b>
				<span class="mute">{pv.goal_kg ? 'erst Gewicht eintragen' : 'Ziel festlegen'}</span>
			{/if}
			{#if nextMile}<span class="mute nextmile"><span class="nw">nächstes: {fmt(nextMile.kg)}&nbsp;kg</span>{#if nextMile.date}{' '}<span class="nw">· {weeksUntil(nextMile.date)}</span>{/if}</span>{/if}
		</button>
		<button class="tile act" onclick={openGoal}>
			<span class="k"><Gauge aria-hidden="true" />BMI</span>
			<b class="v">{bmiV != null ? fmt(bmiV) : '–'}</b>
			<span class="mute">{bmiV != null ? bmiClass(bmiV) : pv.height_cm ? 'erst Gewicht eintragen' : 'Größe eintragen'}</span>
		</button>
		<div class="tile">
			<span class="k"><Ruler aria-hidden="true" />Taille/Größe</span>
			<b class="v">{whtr != null ? fmt(whtr, 2) : '–'}</b>
			<span class="mute">{whtr == null ? (waist ? 'Größe fehlt' : 'Taille messen') : bmiV != null && bmiV >= 35 ? 'bei BMI ab 35 nicht eingeordnet' : (WHTR_TEXT[whtrClass(whtr)] ?? 'unter 0,4')}</span>
		</div>
		<div class="tile">
			<span class="k"><Percent aria-hidden="true" />Körperfett</span>
			<b class="v">{fat ? fmt(fat.value) : '–'}<small>&nbsp;%</small></b>
			<span class="mute">{fatChange ? `${signed(fatChange.diff, '%')} seit ${fmtDay(fatChange.from.date, { day: '2-digit', month: '2-digit' })}` : fat ? fmtDay(fat.date) : 'optional'}</span>
		</div>
	</section>

	<section>
		<SectionTitle icon={ChartLine} title="Verlauf" />
		<div class="ctl">
			<label class="field">Wert
				<select value={shown} onchange={(e) => (metric = e.currentTarget.value)}>
					{#each metrics as x (x.key)}<option value={x.key}>{x.label}</option>{/each}
				</select>
			</label>
			<Segment options={RANGE_OPTS} value={range} label="Zeitraum" size="sm" onchange={(v) => (range = v)} />
		</div>
		{#if chart.pts.length > 1}
			<LineChart points={chart.pts} trend={chart.tr} trendLabel="Ø 7 Tage" goal={chart.goal} marks={chart.marks} yMin={chart.yMin} label="{m.label} im Verlauf" unit={m.unit} fmt={(v) => fmt(v)} />
			{#if shown === 'kg'}
				<p class="mute small">Linie = Ø 7 Tage, Punkte = Einträge.{#if rate != null}{' '}Tempo der letzten 4 Wochen: <b>{signed(rate, 'kg')}/Woche</b>.{/if}</p>
			{/if}
		{:else}
			<p class="mute empty">{chart.older ? 'In diesem Zeitraum gibt es weniger als zwei Einträge – längeren Zeitraum wählen.' : `Ab zwei Einträgen erscheint hier der Verlauf (${m.label}).`}</p>
		{/if}
	</section>

	{#if miles && miles.list.length > 1}
		<section aria-labelledby="mile-title">
			<SectionTitle icon={Flag} title="Zwischenziele" id="mile-title" />
			<ol class="steps">
				{#each mileView as part (part.type === 'row' ? `${part.m.goal}-${part.m.kg}` : part.type)}
					{#if part.type === 'row'}
						{@render mileLine(part.m)}
					{:else if part.type === 'older'}
						<li class="step done">
							<span class="stepic"><Check aria-hidden="true" /></span>
							<span class="txt"><b>{fmt(part.items[0].kg)}–{fmt(part.items.at(-1).kg)}&nbsp;kg</b><span>{part.items.length} Zwischenziele erreicht</span></span>
						</li>
					{:else}
						<li class="stepmore">
							<Disclosure summary="Weitere Zwischenziele ({part.items.length})" style="--dc-size: 15px">
								<ol class="steps">
									{#each part.items as m (m.kg)}{@render mileLine(m)}{/each}
								</ol>
							</Disclosure>
						</li>
					{/if}
				{/each}
			</ol>
			<p class="mute small">Erreicht zählt, sobald Ø 7 Tage den Wert erreicht.</p>
		</section>
	{/if}

	{#snippet mileLine(x)}
		{@const r = mileRow(x)}
		<li class="step {r.state}">
			<span class="stepic"><r.icon aria-hidden="true" /></span>
			<span class="txt"><b>{fmt(x.kg)}&nbsp;kg</b><span>{r.meta}</span></span>
		</li>
	{/snippet}

	{#if log.length}
		<section>
			<SectionTitle icon={List} title="Einträge" />
			<ul class="list">
				{#each [...log].reverse().slice(0, showAll ? undefined : 20) as e (e.date)}
					<li out:listOut animate:listFlip>
						<button onclick={() => openEdit(e)} aria-label="Eintrag vom {fmtDay(e.date)} bearbeiten">
							<span class="txt"><b>{fmtDay(e.date, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</b><span>{entryText(e)}</span></span>
							<ChevronRight class="chev" aria-hidden="true" />
						</button>
					</li>
				{/each}
			</ul>
			{#if log.length > 20 && !showAll}<button class="all" onclick={() => (showAll = true)}>Alle {log.length} Einträge anzeigen</button>{/if}
			<button class="all" onclick={download}><Download aria-hidden="true" />Körperdaten als CSV</button>
		</section>
	{/if}

	<section aria-labelledby="act-title">
		<SectionTitle icon={Footprints} title="Aktivitäten" id="act-title" />
		{#if activities.length}
			<ul class="list acts">
				{#each activities as a (a.href)}<li><ActivityRow {a} href={a.href} /></li>{/each}
			</ul>
		{:else if actServer !== null}
			<p class="mute small">Bewegung außerhalb des Studios, z. B. Radfahren oder Wandern.</p>
		{/if}
		{#if actOffline}<p class="mute small actoff">Offline – hochgeladene Aktivitäten erscheinen mit Netz.</p>{/if}
		<a class="btn all" href="/koerper/aktivitaet?neu"><Plus aria-hidden="true" />Aktivität eintragen</a>
		{#if activities.length}<a class="alllink" href="/einheiten/">Alle in Einheiten</a>{/if}
	</section>

	<Disclosure class="info" summary="Wie wird gerechnet?" style="--dc-size: 15px">
		<ul class="method">
			<li><b>Ø 7 Tage:</b> je Eintrag der Durchschnitt aller Einträge der 7 Tage bis zu diesem Tag. Glättet Schwankungen von Tag zu Tag.</li>
			<li><b>Tempo und Prognose:</b> Ausgleichsgerade durch die Einträge der letzten 4 Wochen (ab 14 Tagen Abstand und 4 Einträgen). Die Prognose teilt den Rest bis zum Ziel durch dieses Tempo – nur, wenn es in die richtige Richtung geht. Eine Schätzung, keine Zusage.</li>
			<li><b>Zwischenziele</b> liegen alle 2 kg zwischen deinem Gewicht beim Festlegen des Ziels (Ø 7 Tage) und dem Ziel, mit mindestens 1 kg Abstand zu beiden. Erreicht ist eines, sobald Ø 7 Tage es erreicht – einzelne Tage zählen nicht, weil Wasser und Mahlzeiten das Gewicht schwanken lassen. Einmal erreicht, bleibt es erreicht. Die Schritte legt die App fest; sie sind keine Empfehlung zum Tempo.</li>
			<li><b>BMI</b> = Gewicht ÷ Größe² (WHO-Faktenblatt „Obesity and overweight“). Einordnung nach der Leitlinie NICE NG246, Empfehlung 1.9.10: 18,5–24,9 gesundes Gewicht, 25–29,9 Übergewicht, 30–34,9 / 35–39,9 / ab 40 Adipositas Grad 1 / 2 / 3. Für Menschen südasiatischer, chinesischer, anderer asiatischer, nahöstlicher, schwarzafrikanischer oder afrokaribischer Herkunft gelten niedrigere Schwellen: Übergewicht 23–27,4, Adipositas ab 27,5 (1.9.11). Mit viel Muskelmasse (1.9.12) und ab 65 Jahren (1.9.13) ist der BMI nur mit Vorsicht zu deuten.</li>
			<li><b>Taille/Größe</b> nach NICE NG246, Empfehlung 1.9.14: 0,4–0,49 kein erhöhtes Gesundheitsrisiko, 0,5–0,59 erhöhtes, ab 0,6 weiter erhöhtes Risiko. Gilt bei einem BMI unter 35, für alle Geschlechter und Herkünfte, auch bei viel Muskelmasse.{#if bmiV != null && bmiV >= 35}{' '}Bei deinem BMI gilt diese Einordnung laut Leitlinie nicht.{/if}</li>
			<li><b>Taille messen</b> (NICE NG246, Box 1): unterste Rippe und Oberkante des Beckens ertasten, Maßband in der Mitte dazwischen anlegen (knapp über dem Bauchnabel), normal ausatmen, dann messen.</li>
			<li><b>Körperfett</b> trägst du aus deiner Waage oder Messung ein; die App rechnet damit noch nicht.</li>
			<li>Das neueste Gewicht gilt auch für Grundumsatz und Kalorien; Gewicht und Körperfett stehen danach auch im Körperprofil.</li>
		</ul>
	</Disclosure>
</main>

<BottomSheet open={!!edit} onclose={() => (edit = null)} title={ev ? fmtDay(ev.date, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''}>
	{#if ev}
		<form class="grid2" onsubmit={(e) => { e.preventDefault(); saveEdit(); }}>
			{#each MEASURES as x (x.key)}
				<label>{x.label} ({x.unit}) <input inputmode="decimal" bind:value={ev.values[x.key]} placeholder="–" /></label>
			{/each}
			<button class="primary wide">Speichern</button>
		</form>
		{#if ev.err}<p class="mute small" role="alert"><OkText text={ev.err} ok={false} /></p>{/if}
		<p class="mute small">Ein leeres Feld entfernt diesen Wert.</p>
		<button class={ev.confirm ? 'danger' : ''} onclick={removeEdit}><Trash aria-hidden="true" />{ev.confirm ? 'Wirklich löschen?' : 'Eintrag löschen'}</button>
	{/if}
</BottomSheet>

<BottomSheet open={!!goalEdit} onclose={() => (goalEdit = null)} title="Größe und Ziel">
	{#if gv}
		<form class="grid2" onsubmit={(e) => { e.preventDefault(); saveGoal(); }}>
			<label>Größe (cm) <input inputmode="numeric" bind:value={gv.height_cm} aria-invalid={!!goalErr.height_cm} placeholder="z. B. 175" />{#if goalErr.height_cm}<small class="perr">{goalErr.height_cm}</small>{/if}</label>
			<label>Zielgewicht (kg) <input inputmode="decimal" bind:value={gv.goal_kg} aria-invalid={!!goalErr.goal_kg} placeholder="optional" />{#if goalErr.goal_kg}<small class="perr">{goalErr.goal_kg}</small>{/if}</label>
			<button class="primary wide" disabled={!!(goalErr.height_cm || goalErr.goal_kg)}>Speichern</button>
		</form>
		<p class="mute small">Die Größe braucht der BMI und Taille/Größe. Leeres Zielgewicht = kein Ziel.</p>
	{/if}
</BottomSheet>

<style>
	section { margin-top: var(--section-gap); }

	.entry form { display: grid; gap: 12px; }
	.row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	label { display: grid; gap: 4px; font-size: 13px; color: var(--mute); min-width: 0; }
	label input, label select { width: 100%; min-width: 0; font-weight: 600; color: var(--ink); }
	.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.grid2 .wide { grid-column: 1 / -1; }
	:global(details.more[open]) .grid2 { margin-bottom: 8px; }
	.small { font-size: 13px; margin: 0; }
	.tiles { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.tile { display: grid; gap: 4px; align-content: start; justify-content: stretch; justify-items: start; text-align: left; padding: 10px 12px; border-radius: var(--radius-control); background: var(--soft); border: 0; color: var(--ink); font: inherit; min-height: 44px; }
	.tile.act { cursor: pointer; }
	.tile.act:active { background: color-mix(in oklch, var(--ink) 8%, var(--soft)); }
	.k { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--mute); }
	.k :global(svg) { width: 14px; height: 14px; flex: none; color: var(--icon); }
	.v { font: 700 var(--num-md)/1.1 var(--disp); font-variant-numeric: tabular-nums; }
	.v small { font: 500 14px var(--font-sans); color: var(--mute); }
	.tile .mute { font-size: 13px; line-height: 1.3; }
	.ctl { display: grid; gap: 10px; margin-bottom: 12px; }
	.field { font-size: 14px; }

	.empty { margin: 8px 0 0; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.list button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px var(--card-pad); min-height: var(--row-min); border: 0; border-radius: 0; background: transparent; color: var(--ink); text-align: left; font: inherit; font-size: 15px; }
	.list button:active { background: var(--soft); }
	.txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.txt span { color: var(--mute); font-size: 14px; overflow-wrap: anywhere; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.all { width: 100%; margin-top: 10px; gap: 8px; }
	.all :global(svg), button :global(svg) { width: 18px; height: 18px; }
	:global(.actnotice) { margin-top: 14px; font-weight: 600; }
	.acts { margin-bottom: 0; }
	.actoff { margin-top: 8px; }
	a.all { display: flex; align-items: center; justify-content: center; }
	.alllink { display: flex; align-items: center; justify-content: center; min-height: 44px; margin-top: 4px; color: var(--primary-ink); font-weight: 600; text-decoration: none; }
	main > :global(details.info) { margin-top: 20px; }
	.method { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: 14px; color: var(--mute); }
	.method b { color: var(--ink); }
	.danger { background: var(--destructive); border: 0; color: var(--destructive-foreground); }
	.perr { color: var(--destructive-ink); font-size: 12px; }
	.milemsg { margin: 14px 0 0; font-weight: 600; }
	.steps { list-style: none; margin: 0; padding: 0; display: grid; }
	.step { position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; }
	.step + .step::before { content: ''; position: absolute; left: 17px; top: -12px; height: 24px; width: 2px; background: var(--border); }
	.stepic { position: relative; z-index: 1; display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; background: var(--muted); color: var(--muted-foreground); }
	.stepic :global(svg) { width: 18px; height: 18px; }
	.stepmore { padding-left: 48px; }
	.stepmore .steps { padding-bottom: 4px; }
	.nextmile .nw { white-space: nowrap; }
	.step.done .stepic { background: var(--success); color: var(--on-success); }
	.step.next .stepic { background: var(--primary-soft); color: var(--primary-ink); box-shadow: inset 0 0 0 2px var(--primary-ink); }
</style>
