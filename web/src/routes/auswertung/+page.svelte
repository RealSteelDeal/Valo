<script>
	import { onMount, untrack } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, routines } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { coach } from '$lib/coach';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import { readActivityQueue, onActivityQueue, readUploadedActivities, recentActivityUploads } from '$lib/activityOutbox';
	import { loadStatsData, buildEntries, buildActivities, exerciseSeries, shoulderSeries, weekSummary, toCsv, fmtDate, WHO_MINUTES, weekStart } from '$lib/stats';
	import { fmtNum } from '$lib/chart';
	import { sessionEnergy, activityEnergy, bmr } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	import { goalLog, goalOf, goalSince } from '$lib/goal';
	import { trackingOf } from '$lib/exercises';
	import { repRecords } from '$lib/records';
	import LineChart from '$lib/LineChart.svelte';
	import WeekChart from '$lib/WeekChart.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import { entriesVolume, avgVolume, volumeRows, planVolume, fmtSets, GROUPS, FOCUS_UNITS } from '$lib/volume';
	import { muscleLabel } from '$lib/muscles';
	import TipCard from '$lib/TipCard.svelte';
	import { pickTips, tipContext } from '$lib/tips';

	const TABS = [['woche', 'Woche'], ['uebung', 'Übungen'], ['schulter', 'Schulter'], ['export', 'Export']];
	// Kennzahlen je Erfassungsart: [Feld, Knopf, Einheit, Überschrift]
	const METRICS = {
		weight_reps: [['kg', 'Gewicht', 'kg', 'Schwerster Satz'], ['reps', 'Wdh', 'Wdh', 'Ø Wiederholungen pro Satz'], ['volume', 'Volumen', 'kg', 'Volumen (kg × Wdh)']],
		assisted: [['kg', 'Gegengewicht', 'kg', 'Geringstes Gegengewicht'], ['reps', 'Wdh', 'Wdh', 'Ø Wiederholungen pro Satz']],
		bodyweight: [['maxReps', 'Meiste Wdh', 'Wdh', 'Meiste Wiederholungen'], ['reps', 'Ø Wdh', 'Wdh', 'Ø Wiederholungen pro Satz']],
		time: [['seconds', 'Haltezeit', 's', 'Längste Haltezeit (s)'], ['kg', 'Zusatzgewicht', 'kg', 'Zusatzgewicht']]
	};

	let tab = $state('woche');
	let exKey = $state('bp');
	let metric = $state('kg');
	let data = $state(null);
	let catalog = $state(cachedCatalog());
	let outbox = $state(readOutbox());
	let gLog = $state(goalLog.get());
	let coachV = $state(coach.get());
	let notifyV = $state(readNotify());

	let actQueue = $state(readActivityQueue());
	let actUploaded = $state(readUploadedActivities());

	const entries = $derived(data ? buildEntries(data, outbox, catalog) : []);
	// Aktivitäten außerhalb (P4-2): zählen bei „Weitere Einheiten“, zählende Minuten bei „Weiteres Cardio“ und Summe.
	const activities = $derived(data ? buildActivities(data, actQueue, recentActivityUploads(actUploaded, data.at)) : []);
	const weeks = $derived(weekSummary(entries, { goal: goalOf(gLog, catalog.templates), activities }));
	const now = $derived(weeks[weeks.length - 1]);
	// Tabelle ab der Woche der ersten Einheit bzw. Aktivität statt Zeilen voller Nullen.
	const firstAt = $derived(Math.min(...[entries[0], activities[0]].filter(Boolean).map((x) => +new Date(String(x.started).replace(' ', 'T')))));
	const firstWeek = $derived(Number.isFinite(firstAt) ? weekStart(new Date(firstAt)) : null);
	const shownWeeks = $derived(firstWeek ? weeks.filter((k) => k.start >= firstWeek) : []);
	// Aktive kcal der laufenden Woche (Compendium-MET, Schofield-Grundumsatz); null ohne Körperprofil.
	const weekEnergy = $derived.by(() => {
		const profile = profileValues(readProfile());
		const end = new Date(now.start);
		end.setDate(end.getDate() + 7);
		const inWeek = (iso) => { const d = new Date(String(iso).replace(' ', 'T')); return d >= now.start && d < end; };
		const list = entries.filter((e) => inWeek(e.started)).map((e) => sessionEnergy({ kind: e.kind, duration_min: e.duration, cardio: e.cardio }, profile));
		if (list.some((x) => x === null) || !bmr(profile)) return null;
		// Aktivitäten außerhalb mit ihren kcal; „Sonstiges“ hat keinen MET-Wert und trägt nichts bei (G).
		for (const a of activities) if (inWeek(a.started)) {
			const x = activityEnergy({ type: a.type, intensity: a.intensity, duration_min: a.duration }, profile);
			if (x) list.push(x);
		}
		return list.reduce((a, x) => ({ active: a.active + x.active, low: a.low + x.low, high: a.high + x.high }), { active: 0, low: 0, high: 0 });
	});
	// Frühere Wochen ab hier behalten ihr Soll; ohne Eintrag im Verlauf (Rückfall) kein Datum.
	const since = $derived(goalSince(gLog, new Date()));
	const kraftEx = $derived(catalog.exercises.filter((e) => e.kind === 'kraft' && (!e.archived || e.key === exKey)).sort((a, b) => a.name.localeCompare(b.name, 'de')));
	const exTracking = $derived(trackingOf(catalog.exercises.find((e) => e.key === exKey)));
	const series = $derived(exerciseSeries(entries, exKey, exTracking));
	const metrics = $derived(METRICS[exTracking] || METRICS.weight_reps);
	// Meiste Wdh je Gewicht: höchstens 10 Zeilen sichtbar, der Rest aufklappbar
	const repRows = $derived(repRecords(entries, exKey, exTracking));
	const REP_LIMIT = 10;
	const metricDef = $derived(metrics.find((m) => m[0] === metric) || metrics[0]);
	const shoulder = $derived(shoulderSeries(entries));
	const pendingCount = $derived(entries.filter((e) => e.pending).length);
	const pendingActs = $derived(activities.filter((a) => a.pending).length);
	// Sätze je Muskelgruppe: laufende Woche und Ø der abgeschlossenen Wochen (höchstens 4)
	const volume = $derived.by(() => {
		const today = new Date();
		const from = weekStart(today);
		const to = new Date(from);
		to.setDate(to.getDate() + 7);
		const avg = avgVolume(entries, catalog.exercises, { now: today });
		const ist = entriesVolume(entries, catalog.exercises, { from, to });
		const soll = planVolume(notifyV.plan, routines(catalog.templates), catalog.exercises, { phaseKey: phaseAt(cachedPhaseLog(), today) });
		// Neutraler Hinweis nur nach 4 vollen Wochen: Schwerpunkt im Mittel unter etwa 10 Sätzen (ACSM 2026)
		const low = avg.weeks === 4 ? (coachV.focus || []).filter((g) => (avg.focus[g]?.sets ?? 0) < 10) : [];
		const focusNotes = low.map((g) => {
			const label = GROUPS.find((x) => x.key === g)?.label || g;
			const unit = (FOCUS_UNITS[g] || []).length > 1 ? `${muscleLabel(avg.focus[g]?.unit?.[0])} ` : '';
			return `Schwerpunkt ${label}: ${unit}im Schnitt ${fmtSets(avg.focus[g]?.sets || 0)} Sätze pro Woche in den letzten 4 abgeschlossenen Wochen. Für Muskelaufbau helfen etwa 10 [ACSM 2026].`;
		});
		return { rows: volumeRows({ soll, ist, avg }), labels: { name: 'Gruppe', soll: 'Soll', ist: 'diese Woche', avg: `Ø ${avg.weeks || 4} Wo.` }, focusNotes };
	});
	// Tipps: je Abschnitt höchstens einer, einmal gewählt, sobald die Daten da sind (Übung: je gewählter Übung).
	let sectionTips = $state({ woche: null, schulter: null });
	let exTip = $state(null);
	let tipsPicked = false;
	let exTipKey = null;
	function tipCtx() {
		const today = new Date();
		return tipContext({ entries, catalog, coach: coachV, profile: readProfile(), plan: notifyV.plan, list: routines(catalog.templates), now: today, goalLog: gLog, phaseKey: phaseAt(cachedPhaseLog(), today), goal: goalOf(gLog, catalog.templates) });
	}
	$effect(() => {
		if (!data || tipsPicked) return;
		tipsPicked = true;
		const ctx = untrack(tipCtx);
		sectionTips = {
			woche: pickTips(ctx, 'auswertung', { only: ['soll_missed', 'fatigue', 'streak'] })[0] || null,
			schulter: pickTips(ctx, 'auswertung', { only: ['shoulder_rise'] })[0] || null
		};
	});
	$effect(() => {
		const k = exKey;
		if (!data || k === exTipKey) return;
		exTipKey = k;
		exTip = pickTips(untrack(tipCtx), 'auswertung', { only: ['stagnation'], arg: k })[0] || null;
	});
	const csvRows = $derived(entries.reduce((a, e) => a + e.sets.length + e.cardio.length, 0) + activities.length);
	// Zeitraum des Exports über Einheiten und Aktivitäten
	const csvSpan = $derived.by(() => {
		const t = [...entries, ...activities].map((x) => +new Date(String(x.started).replace(' ', 'T'))).filter(Number.isFinite);
		return t.length ? [new Date(Math.min(...t)), new Date(Math.max(...t))] : null;
	});

	function syncUrl() {
		const u = new URL(location.href);
		u.searchParams.set('tab', tab);
		if (tab === 'uebung') u.searchParams.set('u', exKey); else u.searchParams.delete('u');
		replaceState(u, {});
	}
	function setTab(t) { tab = t; syncUrl(); }

	async function load() {
		catalog = await loadCatalog();
		goalLog.sync();
		data = await loadStatsData();
		actUploaded = readUploadedActivities();
	}

	function download() {
		const blob = new Blob(['﻿' + toCsv(entries, catalog.exercises, activities)], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `trainingslog-${new Date().toISOString().slice(0, 10)}.csv`;
		document.body.append(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 2000);
	}

	const fmtWhen = (iso) => new Date(iso).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
	// „2 Einheiten und 1 Aktivität noch nicht hochgeladen“
	function pendingText(n, m) {
		const parts = [n ? `${n} ${n === 1 ? 'Einheit' : 'Einheiten'}` : '', m ? `${m} ${m === 1 ? 'Aktivität' : 'Aktivitäten'}` : ''].filter(Boolean);
		return `${parts.join(' und ')} noch nicht hochgeladen`;
	}
	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' });

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const q = new URLSearchParams(location.search);
		if (q.get('tab') === 'gewicht') { goto('/koerper', { replaceState: true }); return; } // Gewicht ist jetzt unter „Körper“
		if (TABS.some((t) => t[0] === q.get('tab'))) tab = q.get('tab');
		if (q.get('u')) exKey = q.get('u');
		load();
		const offGoal = goalLog.on((v) => (gLog = v));
		const offCoach = coach.on((v) => (coachV = v));
		const offOutbox = onOutbox((items) => { outbox = items; if (!items.length) load(); });
		const offActs = onActivityQueue((items, rec) => {
			actQueue = items;
			if (rec) actUploaded = readUploadedActivities();
		});
		return () => { offGoal(); offCoach(); offOutbox(); offActs(); };
	});
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Sigma from '@lucide/svelte/icons/sigma';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Flame from '@lucide/svelte/icons/flame';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Download from '@lucide/svelte/icons/download';
	import Trophy from '@lucide/svelte/icons/trophy';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Play from '@lucide/svelte/icons/play';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import PageHeader from '$lib/PageHeader.svelte';
	import Segment from '$lib/Segment.svelte';
</script>

{#snippet repTable(rows)}
	<div class="tablewrap">
		<table class="reps">
			<thead><tr><th>{exTracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'}</th><th>Wdh</th><th>Datum</th></tr></thead>
			<tbody>
				{#each rows as r (r.kg)}
					<tr class:beaten={r.beaten}>
						<td>{fmtNum(r.kg, 2)}&nbsp;kg</td>
						<td><span class="rv">{r.reps}{#if r.trophy}<Trophy class="cup" aria-hidden="true" /><span class="sr-only">{' · '}jüngster nicht übertroffener Wert</span>{/if}{#if r.beaten}<span class="beat">{' '}übertroffen</span>{/if}</span></td>
						<td><span class="rv">{fmtDate(r.date)}{#if r.pending}<CloudUpload class="cloud" aria-hidden="true" /><span class="sr-only">{' · '}noch nicht hochgeladen</span>{/if}</span></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/snippet}

<main>
	<PageHeader title="Auswertungen" />

	<nav class="tabs" role="tablist" aria-label="Bereich">
		{#each TABS as [id, label] (id)}
			<button role="tab" id="tab-{id}" aria-selected={tab === id} aria-controls="panel" onclick={() => setTab(id)}>{label}</button>
		{/each}
	</nav>

	{#if !data}
		<p class="mute status">Daten werden geladen …</p>
	{:else}
		{#if data.offline || pendingCount || pendingActs}
			<p class="mute status">
				{#if data.offline}Offline · {data.at ? `Stand vom ${fmtWhen(data.at)}` : 'noch keine Daten geladen'}{/if}
				{#if data.offline && (pendingCount || pendingActs)} · {/if}
				{#if pendingCount || pendingActs}<span class="pend-note">{pendingText(pendingCount, pendingActs)} – bereits eingerechnet</span>{/if}
			</p>
		{/if}

		<div id="panel" role="tabpanel" aria-labelledby="tab-{tab}">
			{#if tab === 'woche'}
				<section class="card now">
					<h2>Diese Woche <span class="sub">KW {now.week}</span></h2>
					<div class="kpis">
						<div class="kpi">
							<span class="k"><Dumbbell aria-hidden="true" />Krafttage</span>
							<span class="v">{now.kraft}{#if now.kraftSoll}<small>{' / '}{now.kraftSoll}</small>{/if}</span>
							<span class="dots" aria-hidden="true">{#each Array(Math.max(now.kraftSoll, now.kraft)) as _, i}<i class:on={i < now.kraft}></i>{/each}</span>
						</div>
						<div class="kpi">
							<span class="k"><HeartPulse aria-hidden="true" />Zone 2</span>
							<span class="v">{fmtNum(now.zone2, 0)}<small>{now.soll ? ` / ${now.soll} min` : ' min'}</small></span>
							<span class="mute">Weiteres Cardio {fmtNum(now.warm, 0)}&nbsp;min{#if now.outside}{' '}(davon {fmtNum(now.outside, 0)}&nbsp;min außerhalb){/if}</span>
						</div>
						<div class="kpi">
							<span class="k"><Sigma aria-hidden="true" />Summe</span>
							<span class="v">{fmtNum(now.total, 0)}<small>{' min'}</small></span>
							<span class="mute">WHO-Richtwert {WHO_MINUTES} min</span>
						</div>
						<div class="kpi">
							<span class="k"><Gauge aria-hidden="true" />Trainingslast</span>
							<span class="v">{now.load ? fmtNum(now.load, 0) : '–'}</span>
							<span class="mute">{now.rated ? `Ø Anstrengung ${fmtNum(now.rpeAvg)} × Minuten` : 'Anstrengung im Abschluss angeben'}</span>
						</div>
						<div class="kpi">
							<span class="k"><Flame aria-hidden="true" />Aktive kcal</span>
							{#if weekEnergy}
								<span class="v">{weekEnergy.active ? `≈ ${fmtNum(weekEnergy.active, 0)}` : '–'}</span>
								<span class="mute">{weekEnergy.active ? `Bereich ${fmtNum(weekEnergy.low, 0)}–${fmtNum(weekEnergy.high, 0)}` : 'noch kein Training'}</span>
							{:else}
								<span class="v">–</span>
								<a class="btn profbtn" href="/einstellungen">Profil ausfüllen</a>
							{/if}
						</div>
						<div class="kpi">
							<span class="k"><Sparkles aria-hidden="true" />Weitere Einheiten</span>
							<span class="v">{now.bonus || '–'}</span>
							<span class="mute">nicht im Soll{#if now.outsideCount}{' · '}davon {now.outsideCount} außerhalb{/if}</span>
						</div>
					</div>
				</section>
				<TipCard tip={sectionTips.woche} compact class="sec-tip" />

				{#if !entries.length && !activities.length}
					<section class="card empty">
						<span class="eico" aria-hidden="true"><ChartColumn /></span>
						<h3>Noch keine Einheit</h3>
						<p class="mute">Nach deinem ersten Training siehst du hier Wochenziele, Ausdauer-Minuten, Trainingslast und den Verlauf pro Übung.</p>
						<a class="btn primary" href="/"><Play aria-hidden="true" />Training starten</a>
					</section>
				{:else}
				<section>
					<h3>Ausdauer-Minuten pro Woche</h3>
					<WeekChart {weeks} />
					<Disclosure class="info" variant="info" summary="Wie wird das Soll berechnet?">
						<p class="mute small">
							Soll aus deinem Wochenplan: {now.kraftSoll} {now.kraftSoll === 1 ? 'Krafttag' : 'Krafttage'} und Zone 2 {now.soll} min pro Woche (Tage mit „Bonus“ zählen nicht).
							{#if since && firstWeek && since >= firstWeek}Gilt ab {fmtDay(since)}, frühere Wochen behalten ihr Soll.{:else}Frühere Wochen behalten ihr Soll, wenn du den Plan änderst.{/if}
							WHO 150 bezieht sich auf die Summe aus Zone 2 und weiterem Cardio.
							Aktivitäten außerhalb des Studios zählen bei „Weitere Einheiten“, ihre Minuten ab mittlerer Intensität bei „Weiteres Cardio“ und in der Summe; zum Soll zählen sie nie.
						</p>
					</Disclosure>
				</section>

				<section class="vol">
					<h3>Sätze je Muskelgruppe <span class="sub">Soll aus deinem Wochenplan, Ist aus erfassten Arbeitssätzen</span></h3>
					<VolumeTable rows={volume.rows} cols={['soll', 'ist', 'avg']} labels={volume.labels} />
					{#each volume.focusNotes as n (n)}<p class="focusnote">{n}</p>{/each}
					<Disclosure class="info" variant="info" summary="Wie wird gezählt?">
						<p class="mute small">
							Gezählt werden erfasste Arbeitssätze. Der Hauptmuskel einer Übung bekommt einen ganzen Satz, jeder weitere beteiligte Muskel einen halben – das ist eine Setzung der App, keine Messung. Aufwärm- und Drop-Sätze zählen nicht.
							Muskelaufbau profitiert von etwa 10 oder mehr Sätzen je Muskelgruppe und Woche, über etwa 20 bringt es laut ACSM kaum mehr [ACSM 2026].
							Für die Gesundheit reicht weniger: zwei Tage pro Woche mit allen großen Muskelgruppen [WHO 2020].
						</p>
					</Disclosure>
				</section>

				{#if weeks.some((k) => k.load)}
					<section>
						<h3>Trainingslast pro Woche</h3>
						<LineChart
							points={weeks.map((k) => ({ date: k.start, value: k.load, pending: k.pending }))}
							label="Trainingslast der letzten {weeks.length} Wochen"
							fmt={(v) => fmtNum(v, 0)}
						/>
						<Disclosure class="info" variant="info" summary="Was ist Trainingslast?">
							<p class="mute small">Anstrengung (1–10) × Dauer in Minuten, summiert pro Woche (Session-RPE nach Foster). Eine relative Zahl: nur mit deinen eigenen Wochen vergleichen. Einheiten ohne Angabe zählen nicht.</p>
						</Disclosure>
					</section>
				{/if}

				<section>
					<h3>Wochen im Detail</h3>
					<div class="tablewrap">
						<table class="weeks">
							<thead><tr><th>KW</th><th>Kraft</th><th>Weitere Einheiten</th><th>Zone&nbsp;2</th><th>Weiteres Cardio</th><th>Summe</th><th>Last</th></tr></thead>
							<tbody>
								{#each [...shownWeeks].reverse() as k (k.key)}
									<tr class:pending={k.pending}>
										<td>{k.week}</td>
										<td>{k.kraft}{k.kraftSoll ? `/${k.kraftSoll}` : ''}</td>
										<td>{k.bonus || '–'}</td>
										<td>{fmtNum(k.zone2, 0)}{k.soll ? `/${k.soll}` : ''}</td>
										<td>{fmtNum(k.warm, 0)}{#if k.outside}<small class="outs">davon {fmtNum(k.outside, 0)} außerhalb</small>{/if}</td>
										<td>{fmtNum(k.total, 0)}</td>
										<td>{k.load ? fmtNum(k.load, 0) : '–'}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
				{/if}
			{:else if tab === 'uebung'}
				<section class="ctl">
					<label class="field">Übung
						<select bind:value={exKey} onchange={syncUrl}>
							{#each kraftEx as e (e.key)}<option value={e.key}>{e.name}</option>{/each}
						</select>
					</label>
					<Segment options={metrics.map(([key, label]) => ({ key, label }))} value={metricDef[0]} label="Kennzahl" size="sm" onchange={(v) => (metric = v)} />
				</section>
				<TipCard tip={exTip} compact class="sec-tip" />
				{#if series.length}
					<section>
						<h3>{metricDef[3]}</h3>
						<LineChart
							points={series.map((p) => ({ date: p.date, value: p[metricDef[0]], pending: p.pending }))}
							label="{kraftEx.find((e) => e.key === exKey)?.name}: {metricDef[1]} über {series.length} Einheiten"
							unit={metricDef[2]}
							fmt={(v) => fmtNum(v)}
						/>
						<div class="facts">
							<div><span class="k">Zuletzt</span><b>{fmtNum(series[series.length - 1][metricDef[0]])} {metricDef[2]}</b></div>
							<div><span class="k">Bestwert</span><b>{fmtNum((metrics === METRICS.assisted && metricDef[0] === 'kg' ? Math.min : Math.max)(...series.map((p) => p[metricDef[0]])))} {metricDef[2]}</b></div>
							<div><span class="k">Einheiten</span><b>{series.length}</b></div>
						</div>
					</section>
					<Disclosure summary="Werte als Tabelle">
						<div class="tablewrap">
							<table>
								{#if metrics === METRICS.time}
									<thead><tr><th>Datum</th><th>Sätze</th><th>Längste (s)</th><th>kg</th></tr></thead>
									<tbody>
										{#each [...series].reverse() as p, i (i)}
											<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{p.sets}</td><td>{fmtNum(p.seconds, 0)}</td><td>{fmtNum(p.kg)}</td></tr>
										{/each}
									</tbody>
								{:else}
								<thead><tr><th>Datum</th><th>Sätze</th><th>kg</th><th>Ø Wdh</th><th>Volumen</th></tr></thead>
								<tbody>
									{#each [...series].reverse() as p, i (i)}
										<tr class:pending={p.pending}><td>{fmtDay(p.date)}</td><td>{p.sets}</td><td>{fmtNum(p.kg)}</td><td>{fmtNum(p.reps)}</td><td>{fmtNum(p.volume, 0)}</td></tr>
									{/each}
								</tbody>
								{/if}
							</table>
						</div>
					</Disclosure>
					{#if exTracking === 'weight_reps' || exTracking === 'assisted'}
						<section class="reprec">
							<SectionTitle icon={Trophy} level={3} title="Meiste Wdh je Gewicht" intro={repRows.length ? 'Je Gewicht die meisten Wiederholungen in einem Arbeitssatz und der Tag, an dem du sie zuerst geschafft hast. Der Pokal steht beim jüngsten Wert, der nicht übertroffen ist.' : undefined} />
							{#if repRows.length}
								{@render repTable(repRows.slice(0, REP_LIMIT))}
								{#if repRows.length > REP_LIMIT}
									<Disclosure summary="Alle {exTracking === 'assisted' ? 'Gegengewichte' : 'Gewichte'} ({repRows.length - REP_LIMIT} weitere)">{@render repTable(repRows.slice(REP_LIMIT))}</Disclosure>
								{/if}
							{:else}
								<p class="mute">Bisher nur Sätze ohne {exTracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'} – die Tabelle erscheint mit dem ersten Satz mit {exTracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'}.</p>
							{/if}
						</section>
					{/if}
				{:else}
					<p class="mute empty">Für diese Übung gibt es noch keine erfassten Sätze.</p>
				{/if}
			{:else if tab === 'schulter'}
				<TipCard tip={sectionTips.schulter} compact class="sec-tip" />
				{#if shoulder.length}
					<section>
						<h3>Schulterwert pro Einheit <span class="sub">0 = keine Beschwerden</span></h3>
						<LineChart
							points={shoulder}
							label="Schulterwert über {shoulder.length} Einheiten, Skala 0 bis 10"
							yMin={0}
							yMax={10}
						/>
						<div class="facts">
							<div><span class="k">Zuletzt</span><b>{shoulder[shoulder.length - 1].value}</b></div>
							<div><span class="k">Ø letzte 5</span><b>{fmtNum(shoulder.slice(-5).reduce((a, p) => a + p.value, 0) / Math.min(5, shoulder.length))}</b></div>
							<div><span class="k">Einheiten</span><b>{shoulder.length}</b></div>
						</div>
					</section>
					<Disclosure summary="Werte als Tabelle">
						<div class="tablewrap">
							<table>
								<thead><tr><th>Datum</th><th>Einheit</th><th>Schulter</th></tr></thead>
								<tbody>
									{#each [...entries].reverse() as e (e.id)}
										<tr class:pending={e.pending}><td>{fmtDay(new Date(e.started))}</td><td class="nm">{e.name}</td><td>{e.shoulder}</td></tr>
									{/each}
								</tbody>
							</table>
						</div>
					</Disclosure>
				{:else}
					<p class="mute empty">Noch keine Einheit erfasst.</p>
				{/if}
			{:else}
				<section class="card export">
					<h2>CSV-Export</h2>
					<p>Alle Einheiten in einer Datei: eine Zeile pro Satz, Ausdauer- und Aufwärm-Eintrag und je Aktivität außerhalb des Studios, mit Datum und Einheit in jeder Zeile. Format für Excel: Semikolon und Dezimalkomma.</p>
					<p class="mute counts">{entries.length}&nbsp;{entries.length === 1 ? 'Einheit' : 'Einheiten'}{#if activities.length}{' · '}{activities.length}&nbsp;{activities.length === 1 ? 'Aktivität' : 'Aktivitäten'}&nbsp;außerhalb{/if} · {csvRows}&nbsp;{csvRows === 1 ? 'Zeile' : 'Zeilen'}{#if csvSpan}{' · '}{fmtDate(csvSpan[0])} bis {fmtDate(csvSpan[1])}{/if}</p>
					{#if pendingCount || pendingActs}<p class="mute">Noch nicht Hochgeladenes ist enthalten und in der Spalte „Status“ markiert.</p>{/if}
					<button class="primary" disabled={!csvRows} onclick={download}><Download aria-hidden="true" />CSV herunterladen</button>
				</section>
			{/if}
		</div>
	{/if}
</main>

<style>
	/* Klebt unter der Titelleiste (F2 b, --mini-bar-h), sonst verdeckte die Leiste die Reiter */
	.tabs {
		position: sticky; top: calc(env(safe-area-inset-top) + var(--mini-bar-h)); z-index: 2; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px;
		margin: 16px 0 4px; padding: 4px; background: var(--soft); border-radius: var(--radius-control);
	}
	.tabs button { border: 0; background: transparent; padding: 0 2px; font-size: 14px; }
	.tabs button[aria-selected='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px var(--shadow-color); }
	.status { margin: 10px 0 0; }
	:global(.sec-tip) { margin-top: 12px; }
	.pend-note::before, tr.pending td:first-child::after { content: ''; display: inline-block; width: 7px; height: 7px; border: 1.5px solid currentColor; border-radius: 50%; vertical-align: 1px; }
	.pend-note::before { margin-right: 6px; }
	tr.pending td:first-child::after { margin-left: 5px; color: var(--mute); }
	section { margin-top: var(--section-gap); }
	h2 .sub, h3 .sub { font: 500 14px var(--font-sans); color: var(--mute); }
	.vol h3 .sub { display: block; margin-top: 2px; }
	.focusnote { margin: 8px 0 0; font-size: 14px; line-height: 1.45; color: var(--mute); }
	h3 { font-size: 17px; margin: 0 0 10px; }
	.now h2 { font-size: var(--card-title-size); }
	.kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
	.kpi { display: grid; gap: 4px; align-content: start; padding: 10px 12px; border-radius: var(--radius-control); background: var(--soft); }
	/* Laufweite 0,02 em: „Trainingslast“ passt sonst bei 360 px nicht in die halbe Spalte */
	.k { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .02em; color: var(--mute); }
	.k :global(svg) { width: 14px; height: 14px; flex: none; }
	.eico { width: 52px; height: 52px; border-radius: var(--card-radius); display: grid; place-items: center; background: var(--icon-soft); color: var(--icon); }
	.eico :global(svg) { width: 26px; height: 26px; }
	.export button, .empty .btn { gap: 8px; }
	.export button :global(svg), .empty .btn :global(svg) { width: 20px; height: 20px; }
	.v { font: 700 var(--num-md)/1.1 var(--disp); }
	.v small { font: 500 15px var(--font-sans); color: var(--mute); }
	.kpi .mute { font-size: 13px; }
	.profbtn { margin-top: 4px; font-size: 14px; }
	.dots { display: flex; gap: 6px; margin-top: 2px; }
	.dots i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ink); }
	.dots i.on { background: var(--ink); }
	.small { font-size: 13px; margin: 8px 0 0; }
	.ctl { display: grid; gap: 12px; }
	.field { display: grid; gap: 4px; font-size: 14px; color: var(--mute); }
	.field select { width: 100%; color: var(--ink); }
	.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 14px; }
	.facts div { background: var(--soft); border: 0; border-radius: var(--radius-control); padding: 8px 10px; display: grid; }
	.facts b { font-size: 17px; }
	main :global(details.disclosure) { margin-top: 16px; }
	.tablewrap { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
	th { text-align: left; font-weight: 600; color: var(--mute); font-size: 13px; padding: 6px 6px 6px 0; border-bottom: 1px solid var(--line); }
	td { padding: 9px 6px 9px 0; border-bottom: 1px solid var(--line); white-space: nowrap; }
	td.nm { white-space: normal; overflow-wrap: anywhere; }
	/* sieben Spalten: bei 360 px reicht der Platz nur mit schmalerem Abstand */
	table.weeks th, table.weeks td { padding-right: 4px; }
	.outs { display: block; font-size: 11px; line-height: 1.2; color: var(--mute); white-space: normal; }
	.empty { margin-top: 24px; }
	.reprec { margin-top: var(--section-gap); }
	.reprec > p { margin: 0; font-size: 14px; line-height: 1.45; }
	.rv { display: inline-flex; align-items: center; gap: 6px; }
	.reps :global(.cup) { width: 18px; height: 18px; flex: none; color: var(--record-ink); }
	.reps :global(.cloud) { width: 16px; height: 16px; flex: none; color: var(--mute); }
	/* übertroffen: blass über die Textfarbe (Kontrast bleibt), dazu das Wort */
	.reps tr.beaten td { color: var(--mute); }
	.beat { font-size: 13px; }
	.export { display: grid; gap: 10px; margin-top: 20px; }
	.export p { margin: 0; }
	.export button { font-size: 17px; }
	.empty { display: grid; gap: 10px; margin-top: 16px; }
	.empty h3 { margin: 0; }
	.empty p { margin: 0; }
</style>
