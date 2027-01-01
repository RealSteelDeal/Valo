<script module>
	// Segment „Einheiten“ in „Verlauf“ (V20 b, vorher Seite /einheiten): alle Einheiten (inkl. wartender) und
	// chronologisch dazwischen die Aktivitäten außerhalb.
	// E7 b: Die Zeilen erscheinen nur nach dem ersten Laden in dieser App-Sitzung nacheinander, danach (Tab-Wechsel) sofort.
	let staggered = false;
</script>

<script>
	import { serverDate } from './dates.js';
	import { onMount } from 'svelte';
	import Dots from './Dots.svelte';
	import { transientError } from './safeSend.js';
	import { staggerDelay } from '$lib/motion';
	import { loadCatalog, cachedCatalog } from '$lib/data';
	import { readOutbox, onOutbox, readUploaded, recentUploads } from '$lib/outbox';
	import { pendingStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues, profileField } from '$lib/profile';
	import { shoulderOf, cachedStatsData, loadStatsData, STATS_FRESH_MS } from '$lib/stats';
	import { asksShoulder, coach } from '$lib/coach';
	import { countsAsSet } from '$lib/sets';
	import { hiddenIds, onDeleteWait } from '$lib/deleteHidden';
	import StartEmpty from '$lib/StartEmpty.svelte';
	import { netOnly } from '$lib/words';
	import { routineLabel } from '$lib/routineName.js';
	import { readActivityQueue, onActivityQueue, flushActivitiesIfWaiting } from '$lib/activityOutbox';
	import ActivityRow from '$lib/ActivityRow.svelte';
	import MonthCalendar from '$lib/MonthCalendar.svelte';
	import Segment from '$lib/Segment.svelte';
	import { readListView, writeListView, readListRoutine, writeListRoutine, routineChoices, filterRows, lastLine } from '$lib/monthCalendar.js';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Chip from '$lib/Chip.svelte';
	import { radioGroup } from '$lib/radioGroup.js';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import Skeleton from '$lib/Skeleton.svelte';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import { progress, pausedDays } from '$lib/progressField';
	import { breakNotes, reasonOf, reasonAllowed, setReason, restoreNotes } from '$lib/breakNotes';
	import { pauseRows, pauseOnDay } from '$lib/pauseRows.js';
	import { dayKey } from '$lib/phase';
	import ReasonIcon from '$lib/ReasonIcon.svelte';
	import ReasonPicker from '$lib/ReasonPicker.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import ReasonWay from '$lib/ReasonWay.svelte';
	// `cache`: Server-Stand je Seitenaufruf von /verlauf (Abrufe als Promises), damit ein Segmentwechsel nicht neu lädt
	let { cache = null } = $props();
	let profile = $state.raw(profileValues(readProfile()));
	$effect(() => profileField.on((v) => (profile = profileValues(readProfile(v)))));
	const kcalOf = (kind, duration_min, cardio, prep_done) => sessionEnergy({ kind, duration_min, cardio, prep_done }, profile);

	let catalog = $state(cachedCatalog());
	let server = $state(null);
	let offline = $state(false);
	let outbox = $state(readOutbox());
	// Eben hochgeladen (tl-outbox-done), solange der Serverstand älter ist als der Upload (A14)
	let uploaded = $state(readUploaded());
	let serverAt = $state('');
	let notice = $state(null); // [kind, text]
	let stats = $state({});
	// Aktivitäten außerhalb des Studios stehen chronologisch zwischen den Einheiten (Konzept koerper-p4.md 3.1.1).
	let actsServer = $state([]);
	// Eben hochgeladen: bleibt in der Liste, auch wenn ein gleichzeitig laufender Abruf ihn noch nicht kannte.
	let actsUploaded = $state([]);
	const acts = $derived([...actsServer, ...actsUploaded.filter((a) => !actsServer.some((x) => x.id === a.id))]);
	let actQueue = $state(readActivityQueue());
	// Gerade gelöscht und noch zurückholbar (L-W05): steht in keiner Zeile mehr
	let hidden = $state(hiddenIds());
	// Ohne Netz (L-V13): Stand aus tl-stats statt nur der wartenden Einheiten
	let staleAt = $state('');
	// „Liste | Kalender“ (L-W01, G38 A): Vorgabe Liste, Wahl je Gerät
	let view = $state(readListView());
	// Filter nach Routine (L-W01, GP-30): über Liste und Kalender, Wahl je Gerät; der Knopf heißt wie die Wahl
	let routineV = $state(readListRoutine());
	let filterOpen = $state(false);
	// Pausen (22. 12. 2026): als gestreifte Zeile in der Liste (nur „Alle Routinen“) und gestreifte Tage im Kalender
	let prog = $state(progress.get());
	let notes = $state(breakNotes.get());
	let reasonFor = $state(null); // Pause, deren Grund das Sheet zeigt
	let reasonOk = $state(false);
	let reasonUndo = $state(null);

	/** Server-Einheiten und ihre Kennzahlen aus dem Auswertungs-Cache (ohne Netz). */
	function fromCache() {
		const c = cachedStatsData();
		if (!c?.at || !Array.isArray(c.sessions)) return null;
		return { list: byStart(c.sessions), stats: statsOf(c), acts: Array.isArray(c.activities) ? c.activities : [], at: c.at };
	}
	const byStart = (list) => [...list].sort((a, b) => String(b.started).localeCompare(String(a.started)));
	/** Sätze (nur Arbeitssätze) und Ausdauer-Minuten je Einheit aus dem Auswertungsstand. */
	function statsOf(c) {
		const st = Object.fromEntries(c.sessions.map((x) => [x.id, { sets: 0, zone2: 0, cardio: [] }]));
		for (const x of c.sets || []) if (st[x.session] && countsAsSet(x)) st[x.session].sets++;
		for (const x of c.cardio || []) if (st[x.session]) { st[x.session].cardio.push(x); st[x.session].zone2 += Number(x.minutes) || 0; }
		return st;
	}
	const staleText = (at) => {
		const d = new Date(at);
		return `Stand vom ${d.getDate()}.${d.getMonth() + 1}., ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
	};

	// Schulterwert nur mit Schulter-Einschränkung im Profil (Lukas 31. 12. 2026)
	let coachV = $state(coach.get());
	$effect(() => coach.on((v) => (coachV = v)));
	const showShoulder = $derived(asksShoulder(coachV));
	const metaOf = (r) => [r.rpe ? `Anstrengung ${r.rpe}/10` : '', showShoulder && r.shoulder != null ? `Schulter ${r.shoulder}` : ''].filter(Boolean);
	const fallbackName = (kind) => (kind === 'kraft' ? 'Kraft' : 'Ausdauer');
	const tplName = (s) => s.title || catalog.templates.find((t) => t.id === s.template)?.name || fallbackName(s.kind);
	/** Routine einer wartenden bzw. eben hochgeladenen Einheit: ID, sonst über den Schlüssel der Vorlage. */
	const tplIdOf = (x) => x.tplId || (x.tplKey && catalog.templates.find((t) => t.key === x.tplKey)?.id) || '';

	const flat = $derived.by(() => {
		const pendingIds = new Set(outbox.map((o) => o.client_id));
		const list = [
			...(server || []).filter((s) => (!s.client_id || !pendingIds.has(s.client_id)) && !hidden.has(s.id)).map((s) => ({
				href: `/einheiten/bearbeiten?id=${encodeURIComponent(s.id)}&von=verlauf`,
				started: serverDate(s.started),
				name: tplName(s),
				routine: s.template || '',
				duration: s.duration_min,
				line: summaryParts({ kind: s.kind, sets: stats[s.id]?.sets, setsPlanned: s.sets_planned, zone2: stats[s.id]?.zone2, kcal: stats[s.id] && kcalOf(s.kind, s.duration_min, stats[s.id].cardio, s.prep_done) }),
				rpe: s.rpe,
				shoulder: shoulderOf(s),
				hr: s.hr_avg,
				kind: s.kind,
				z2: stats[s.id]?.zone2,
				pending: false
			})),
			...recentUploads(uploaded, offline ? '' : serverAt)
				.filter((u) => !pendingIds.has(u.client_id) && !hidden.has(u.sessionId) && !(server || []).some((s) => s.id === u.sessionId || (u.client_id && s.client_id === u.client_id)))
				.map((u) => ({
					href: `/einheiten/bearbeiten?id=${encodeURIComponent(u.sessionId)}&von=verlauf`,
					started: serverDate(u.session.started),
					name: u.session.title || catalog.templates.find((t) => (u.tplId ? t.id === u.tplId : t.key === u.tplKey))?.name || fallbackName(u.session.kind),
					routine: tplIdOf(u),
					duration: u.session.duration_min,
					line: summaryParts({ kind: u.session.kind, ...pendingStats(u), setsPlanned: u.session.sets_planned, kcal: kcalOf(u.session.kind, u.session.duration_min, u.cardio, u.session.prep_done) }),
					rpe: u.session.rpe,
					shoulder: shoulderOf(u.session),
					hr: u.session.hr_avg,
					kind: u.session.kind,
					z2: pendingStats(u).zone2,
					pending: false
				})),
			...outbox.map((o) => ({
				href: `/einheiten/bearbeiten?pending=${encodeURIComponent(o.client_id)}&von=verlauf`,
				started: serverDate(o.session.started),
				name: o.session.title || catalog.templates.find((t) => (o.tplId ? t.id === o.tplId : t.key === o.tplKey))?.name || o.tplKey || fallbackName(o.session.kind),
				routine: tplIdOf(o),
				duration: o.session.duration_min,
				line: summaryParts({ kind: o.session.kind, ...pendingStats(o), setsPlanned: o.session.sets_planned, kcal: kcalOf(o.session.kind, o.session.duration_min, o.cardio, o.session.prep_done) }),
				rpe: o.session.rpe,
				shoulder: shoulderOf(o.session),
				hr: o.session.hr_avg,
				kind: o.session.kind,
				z2: pendingStats(o).zone2,
				pending: true,
				rejected: !!o.error && !transientError({ status: o.errorStatus })
			})),
			...actQueue.filter((a) => !hidden.has(a.client_id)).map((a) => ({ act: a, href: `/koerper/aktivitaet?pending=${encodeURIComponent(a.client_id)}&von=einheiten`, started: serverDate(a.started) })),
			...acts.filter((a) => (!a.client_id || !actQueue.some((q) => q.client_id === a.client_id)) && !hidden.has(a.id)).map((a) => ({
				act: a,
				href: `/koerper/aktivitaet?id=${encodeURIComponent(a.id)}&von=einheiten`,
				started: serverDate(a.started)
			}))
		].sort((a, b) => b.started - a.started);
		return list;
	});
	const choices = $derived(routineChoices(flat, Object.fromEntries(catalog.templates.map((t) => [t.id, routineLabel(t.name)]))));
	// Eine gemerkte Routine ohne Einheiten (z. B. alle gelöscht) gilt als „Alle Routinen“
	const picked = $derived(choices.find((c) => c.key === routineV) ?? null);
	const shown = $derived(picked ? filterRows(flat, picked.key) : flat);
	const pauses = $derived(picked ? [] : pauseRows(prog, notes, dayKey(new Date())));
	const listed = $derived(pauses.length ? [...shown, ...pauses].sort((a, b) => b.started - a.started) : shown);
	const pauseDay = $derived(pauseOnDay(prog, notes));
	function openReason(p) {
		reasonFor = p;
		reasonOk = reasonAllowed();
		reasonUndo = null;
	}
	function pickReason(id) {
		const before = setReason(reasonFor.from, id, { has: pausedDays(prog) }, reasonFor.to);
		if (before && !reasonUndo) reasonUndo = before;
		reasonFor = { ...reasonFor, reason: id };
	}
	function pickRoutine(key) {
		routineV = key;
		writeListRoutine(key);
		filterOpen = false;
	}
	const rows = $derived.by(() => {
		const months = [];
		for (const r of listed) {
			const label = r.started.toLocaleDateString('de-AT', { month: 'long', year: 'numeric' });
			if (months.at(-1)?.label !== label) months.push({ label, rows: [] });
			months.at(-1).rows.push(r);
		}
		return months;
	});

	// Versatz der ersten 6 Zeilen über alle Monate (staggerDelay), nur beim ersten Laden
	let stagger = $state(false);
	const order = $derived(new Map(rows.flatMap((m) => m.rows).slice(0, 6).map((r, i) => [r.href, staggerDelay(i)])));

	// Ein Abruf für Liste, Kennzahlen und Aktivitäten (Code-Review 23. 12. 2026, SEITEN-01, LOG1-07): Der Verlauf lädt
	// den Auswertungsstand ohnehin (`loadStatsData`, zwei Aufrufer teilen sich einen Abruf). Vorher holte die Liste
	// Einheiten und Aktivitäten ein zweites Mal und ab 31 Einheiten alle Sätze und Ausdauer-Teile des Kontos dazu.
	function fetchList() {
		const all = loadStatsData({ maxAge: STATS_FRESH_MS });
		const sessions = all.then((d) => (d.offline ? { list: [], offline: true, at: '' } : { list: byStart(d.sessions), offline: false, at: d.at }), () => ({ list: [], offline: true, at: '' }));
		const stats = all.then((d) => (d.offline ? null : statsOf(d)), () => null);
		const acts = all.then((d) => (d.offline || !Array.isArray(d.activities) ? null : byStart(d.activities)), () => null);
		return { sessions, stats, acts };
	}

	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
	const fmtTime = (d) => d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });

	onMount(() => {
		const q = new URLSearchParams(location.search);
		// Wie im Körper-Tab: „wartet“ ist ein Status, kein Erfolg (noch nicht hochgeladen).
		const ACT = { gespeichert: ['ok', 'Aktivität gespeichert.'], wartet: ['status', 'Aktivität gespeichert – wird später hochgeladen.'], geloescht: ['ok', 'Aktivität gelöscht.'] };
		const text = q.has('gespeichert') ? 'Änderungen gespeichert.' : q.has('geloescht') ? 'Einheit gelöscht.' : q.has('nachgetragen') ? 'Einheit nachgetragen.' : '';
		notice = text ? ['ok', text] : q.get('aktivitaet') === 'gespeichert' ? ['ok', activitySavedLine(Number(q.get('min')) || 0, q.has('doppelt'))] : ACT[q.get('aktivitaet')] || null;
		loadCatalog().then((c) => (catalog = c));
		let alive = true;
		let latest = null;
		const apply = (src, first) => {
			latest = src;
			src.sessions.then((r) => {
				if (!alive || latest !== src) return;
				if (first) {
					stagger = !staggered;
					staggered = true;
					if (stagger) setTimeout(() => (stagger = false), 1000);
				}
				// Ein erneuter Abruf ohne Netz ersetzt keinen bekannten Serverstand
				if (r.offline && server && !offline) return;
				const cached = r.offline ? fromCache() : null;
				server = cached ? cached.list : r.list;
				if (cached) { stats = cached.stats; actsServer = cached.acts; }
				offline = r.offline;
				staleAt = cached ? cached.at : '';
				serverAt = r.at;
			});
			src.stats.then((st) => alive && latest === src && st && (stats = st));
			src.acts.then((list) => alive && latest === src && list && (actsServer = list));
		};
		// Neu holen, sobald eine wartende Einheit hochgeladen ist bzw. das Netz zurück ist: Sonst verschwände die Zeile
		// mit der Outbox, ohne als Server-Einheit wiederzukommen (Korrektur A14).
		const refetch = () => {
			const src = fetchList();
			if (cache) cache.src = src;
			apply(src, false);
		};
		apply(cache ? (cache.src ||= fetchList()) : fetchList(), true);
		const offAct = onActivityQueue((items, done) => {
			actQueue = items;
			if (done) actsUploaded = [...actsUploaded.filter((a) => a.id !== done.id), done];
		});
		const offOut = onOutbox((items) => {
			const gone = outbox.some((o) => !items.some((x) => x.client_id === o.client_id));
			outbox = items;
			uploaded = readUploaded();
			if (gone) refetch();
		});
		const offWait = onDeleteWait(() => (hidden = hiddenIds()));
		const offProg = progress.on((v) => (prog = v));
		const offNotes = breakNotes.on((v) => (notes = v));
		const online = () => offline && refetch();
		window.addEventListener('online', online);
		flushActivitiesIfWaiting();
		return () => { alive = false; offAct(); offOut(); offWait(); offProg(); offNotes(); window.removeEventListener('online', online); };
	});
	import KindIcon from '$lib/KindIcon.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Heart from '@lucide/svelte/icons/heart';
	import CircleAlert from '@lucide/svelte/icons/circle-exclamation-point';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Message from '$lib/Message.svelte';
	import { placePhoto } from '$lib/stockPhotos.js';
	import { activitySavedLine } from '$lib/momentLines.js';
</script>

<div class="sessions">
	{#if notice}<Message class="notice" kind={notice[0]} box text={notice[1]} />{/if}
	{#if offline}<p class="mute offline" data-offline="">{#if staleAt}{staleText(staleAt)}<br />{netOnly('Hochgeladene Einheiten ändern und löschen', true)}{:else}Hier steht nur, was noch nicht hochgeladen ist.{/if}</p>{/if}

	{#if server === null}
		<!-- A4 c: Gerüst statt Text, sichtbar erst nach 300 ms (kürzere Ladezeiten blitzen nicht) -->
		<Skeleton kind="list" label="Einheiten werden geladen …" testid="list-skeleton" class="slist-skel" />
	{:else if !rows.length && !offline}
		<!-- Leerzustand (Einfach 3.3, R7 EmptyState): Titel, ein Satz, eine Aktion -->
		<!-- L-V24/L-T77: ein Satz, Outline „Einheit starten“; läuft eine Einheit, „Einheit fortsetzen“ (L-V27) -->
		<StartEmpty icon={ListChecks} photo={placePhoto('willkommen')} title="Noch keine Einheit" text="Starte deine erste Einheit oder trag eine vergangene nach." size="large" card class="slist-empty" data-empty="" />
	{:else}
		<Segment options={[{ key: 'liste', label: 'Liste' }, { key: 'kalender', label: 'Kalender' }]} bind:value={view} label="Ansicht" size="sm" class="lview" onchange={writeListView} />
		{#if choices.length > 1}
			<div class="filter" data-routine-filter>
				<button type="button" class="fbtn" class:on={!!picked} aria-haspopup="dialog" onclick={() => (filterOpen = true)}><ListFilter aria-hidden="true" />{picked ? picked.label : 'Alle Routinen'}</button>
				{#if picked}<small class="flast">{lastLine(picked.last)}</small>{/if}
			</div>
		{/if}
		{#if view === 'kalender'}
			<MonthCalendar rows={shown} pauseDay={picked ? undefined : pauseDay} />
		{:else}
		{#each rows as m (m.label)}
			<section>
				<h2 class="tl-eyebrow month">{m.label}</h2>
				<ul class="list">
					{#each m.rows as r (r.href)}
						<li class:tl-stagger={stagger && order.has(r.href)} style:--stagger={stagger && order.has(r.href) ? `${order.get(r.href)}ms` : null}>
							{#if r.pause}
								<button type="button" class="prow" data-hatch data-pause={r.pause.from} data-reason={r.pause.reason || undefined} aria-haspopup="dialog" onclick={() => openReason(r.pause)}>
									<span class="picon"><ReasonIcon id={r.pause.reason} /></span>
									<span class="what">
										<span class="top"><b>{r.pause.title}</b></span>
										<small>{r.pause.when}</small>
										<small><Dots text={r.pause.line} /></small>
									</span>
									<ChevronRight class="chev" aria-hidden="true" />
								</button>
							{:else if r.act}
								<ActivityRow a={{ ...r.act, pending: r.href.includes('pending=') }} href={r.href} />
							{:else}
								<a href={r.href}>
									<KindIcon kind={r.kind} size="sm" />
									<span class="what">
										<span class="top"><b>{routineLabel(r.name).replace(/ · /g, '\u00a0·\u00a0')}</b></span>
										<small><Dots parts={[`${fmtDay(r.started)}, ${fmtTime(r.started)}`, r.duration < 1 ? '< 1\u00a0min' : `${r.duration}\u00a0min`, ...r.line]} /></small>
										{#if metaOf(r).length || r.hr}<small class="tl-dots"><span class="tl-dots-in">{#each metaOf(r) as m, i (m)}<span class="tl-dot">{#if i}<span class="tl-dot-sep">{' · '}</span>{/if}{m}</span>{/each}{#if r.hr}<span class="tl-dot">{#if metaOf(r).length}<span class="tl-dot-sep">{' · '}</span>{/if}<Heart class="hi" aria-hidden="true" />Ø&nbsp;{r.hr}</span>{/if}</span></small>{/if}
										{#if r.rejected}<small class="rejected"><CircleAlert aria-hidden="true" />Nicht hochgeladen – bitte prüfen</small>{:else if r.pending}<Badge variant="secondary" class="pend mt-1 h-6 w-fit gap-1"><CloudUpload />noch nicht hochgeladen</Badge>{/if}
									</span>
									<ChevronRight class="chev" aria-hidden="true" />
								</a>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
		{/if}
	{/if}
</div>

<!-- Grund einer Pause nachtragen bzw. ändern: Wahl gilt sofort, Rückgängig im Sheet -->
<BottomSheet open={!!reasonFor} onclose={() => (reasonFor = null)} title="Grund der Pause">
	{#if reasonFor}
		<div class="rsheet" data-testid="pause-reason-sheet">
			<p class="rwhen">{reasonFor.when}</p>
			{#if reasonOk}
				<ReasonPicker id="pause-reason-later" value={reasonFor.reason} onchange={pickReason} />
				{#if reasonUndo}<button type="button" class="tl-textbtn rundo" onclick={() => { restoreNotes(reasonUndo, reasonFor.from, reasonFor.to); reasonFor = { ...reasonFor, reason: reasonOf(breakNotes.get(), reasonFor.from, reasonFor.to) }; reasonUndo = null; }}>Rückgängig</button>{/if}
			{:else if breakNotes.locked()}
				<LockedNote text="Der Grund deiner Pausen ist verschlüsselt und auf diesem Gerät noch gesperrt." />
			{:else}
				<ReasonWay ziel="/verlauf?tab=einheiten" />
			{/if}
			{#if reasonFor.current}<a class="tl-textbtn rundo" href="/plan?pause">Pause ändern oder beenden</a>{/if}
		</div>
	{/if}
</BottomSheet>

<!-- Wahl gilt sofort (keine Speicherart a): nur × zum Schließen, kein „Abbrechen“ (M-05) -->
<BottomSheet open={filterOpen} onclose={() => (filterOpen = false)} title="Routine wählen">
	<div class="fchoices" role="radiogroup" aria-label="Routine" use:radioGroup={{ follow: false }}>
		<Chip checked={!picked} glow={false} onclick={() => pickRoutine('')}>Alle Routinen</Chip>
		{#each choices as c (c.key)}
			<Chip checked={picked?.key === c.key} glow={false} onclick={() => pickRoutine(c.key)}>{c.label}</Chip>
		{/each}
	</div>
	<p class="mute fhint">Gilt für Liste und Kalender. Sonstige Aktivitäten stehen nur unter „Alle Routinen“.</p>
</BottomSheet>

<style>
	:global(.notice) { margin-top: 14px; font-weight: 600; }
	:global(.slist-skel), :global(.slist-empty) { margin-top: var(--section-gap); }
	section { margin-top: var(--section-gap); }
	.sessions :global(.lview) { margin-top: var(--section-gap); }
	.month { margin: 0 0 8px; }
	.filter { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 10px; }
	.fbtn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; max-width: 100%; overflow-wrap: anywhere; text-align: left; }
	.fbtn.on { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-ink); }
	.fbtn :global(svg) { width: 18px; height: 18px; flex: none; }
	.flast { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.fchoices { display: flex; flex-wrap: wrap; gap: 8px; }
	.fhint { margin: 12px 0 0; font-size: var(--fs-md); }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--border); }
	.list a { -webkit-touch-callout: none; display: flex; gap: 12px; align-items: center; padding: 10px var(--card-pad); min-height: var(--row-min-sub); color: var(--foreground); text-decoration: none; }
	.list a:active { background: var(--muted); }
	.what { flex: 1; display: grid; line-height: 1.35; min-width: 0; }
	/* Datum immer rechts neben dem Namen, ein langer Name bricht in seiner Spalte um: gleiche Zeilenform für kurze
	   („Kraft“) und lange Namen (UX-Prüfung G-W22; vorher rutschte das Datum nur bei langen in die zweite Zeile) */
	.top { display: flex; justify-content: space-between; align-items: baseline; column-gap: 8px; }
	.top b { min-width: 0; }
	.what small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.what .rejected { display: flex; align-items: center; gap: 4px; margin-top: 4px; color: var(--destructive-ink); font-weight: 600; }
	.rejected :global(svg) { width: 16px; height: 16px; flex: none; }
	.what b { font-size: var(--fs-lg); overflow-wrap: anywhere; }
	.what :global(.hi) { width: 12px; height: 12px; vertical-align: -1px; margin-right: 2px; fill: currentColor; }
	.prow { -webkit-touch-callout: none; width: 100%; display: flex; gap: 12px; align-items: center; padding: 10px var(--card-pad); min-height: var(--row-min-sub); border: 0; border-radius: 0; background: repeating-linear-gradient(135deg, var(--muted) 0 6px, transparent 6px 12px); color: var(--foreground); font: inherit; text-align: left; }
	.prow:active { background: var(--muted); }
	@media (hover: hover) and (pointer: fine) { .prow:hover { background-color: var(--hover-tint); } }
	.picon { display: grid; place-items: center; width: 40px; height: 40px; flex: none; border: 1px solid var(--border); border-radius: var(--radius-md, 10px); background: var(--card); color: var(--muted-foreground); }
	.picon :global(svg) { width: 20px; height: 20px; }
	.rsheet { display: grid; gap: 12px; }
	.rwhen { margin: 0; font-size: var(--fs-base); font-weight: 600; }
	.rundo { justify-self: start; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
</style>
