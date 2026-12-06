<script module>
	// Segment „Einheiten“ in „Verlauf“ (V20 b, vorher Seite /einheiten): alle Einheiten (inkl. wartender) und
	// chronologisch dazwischen die Aktivitäten außerhalb.
	// E7 b: Die Zeilen erscheinen nur nach dem ersten Laden in dieser App-Sitzung nacheinander, danach (Tab-Wechsel) sofort.
	let staggered = false;
</script>

<script>
	import { onMount } from 'svelte';
	import { staggerDelay } from '$lib/motion';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog } from '$lib/data';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import { loadSessionStats, pendingStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	import { readActivityQueue, onActivityQueue, flushActivitiesIfWaiting } from '$lib/activityOutbox';
	import ActivityRow from '$lib/ActivityRow.svelte';
	// `cache`: Server-Stand je Seitenaufruf von /verlauf (Abrufe als Promises), damit ein Segmentwechsel nicht neu lädt
	let { cache = null } = $props();
	const profile = profileValues(readProfile());
	const kcalOf = (kind, duration_min, cardio) => sessionEnergy({ kind, duration_min, cardio }, profile)?.active;

	let catalog = $state(cachedCatalog());
	let server = $state(null);
	let offline = $state(false);
	let outbox = $state(readOutbox());
	let notice = $state(null); // [kind, text]
	let stats = $state({});
	// Aktivitäten außerhalb des Studios stehen chronologisch zwischen den Einheiten (Konzept koerper-p4.md 3.1.1).
	let actsServer = $state([]);
	// Eben hochgeladen: bleibt in der Liste, auch wenn ein gleichzeitig laufender Abruf ihn noch nicht kannte.
	let actsUploaded = $state([]);
	const acts = $derived([...actsServer, ...actsUploaded.filter((a) => !actsServer.some((x) => x.id === a.id))]);
	let actQueue = $state(readActivityQueue());

	const fallbackName = (kind) => (kind === 'kraft' ? 'Krafttag' : 'Ausdauertag');
	const tplName = (s) => s.title || catalog.templates.find((t) => t.id === s.template)?.name || fallbackName(s.kind);

	const rows = $derived.by(() => {
		const pendingIds = new Set(outbox.map((o) => o.client_id));
		const list = [
			...(server || []).filter((s) => !s.client_id || !pendingIds.has(s.client_id)).map((s) => ({
				href: `/einheiten/bearbeiten?id=${encodeURIComponent(s.id)}`,
				started: new Date(s.started.replace(' ', 'T')),
				name: tplName(s),
				duration: s.duration_min,
				line: summaryParts({ kind: s.kind, sets: stats[s.id]?.sets, setsPlanned: s.sets_planned, zone2: stats[s.id]?.zone2, kcal: stats[s.id] && kcalOf(s.kind, s.duration_min, stats[s.id].cardio) }),
				rpe: s.rpe,
				shoulder: s.shoulder,
				hr: s.hr_avg,
				kind: s.kind,
				pending: false
			})),
			...outbox.map((o) => ({
				href: `/einheiten/bearbeiten?pending=${encodeURIComponent(o.client_id)}`,
				started: new Date(o.session.started),
				name: o.session.title || catalog.templates.find((t) => (o.tplId ? t.id === o.tplId : t.key === o.tplKey))?.name || o.tplKey || fallbackName(o.session.kind),
				duration: o.session.duration_min,
				line: summaryParts({ kind: o.session.kind, ...pendingStats(o), setsPlanned: o.session.sets_planned, kcal: kcalOf(o.session.kind, o.session.duration_min, o.cardio) }),
				rpe: o.session.rpe,
				shoulder: o.session.shoulder,
				hr: o.session.hr_avg,
				kind: o.session.kind,
				pending: true
			})),
			...actQueue.map((a) => ({ act: a, href: `/koerper/aktivitaet?pending=${encodeURIComponent(a.client_id)}&von=einheiten`, started: new Date(a.started) })),
			...acts.filter((a) => !a.client_id || !actQueue.some((q) => q.client_id === a.client_id)).map((a) => ({
				act: a,
				href: `/koerper/aktivitaet?id=${encodeURIComponent(a.id)}&von=einheiten`,
				started: new Date(String(a.started).replace(' ', 'T'))
			}))
		].sort((a, b) => b.started - a.started);
		const months = [];
		for (const r of list) {
			const label = r.started.toLocaleDateString('de-AT', { month: 'long', year: 'numeric' });
			if (months.at(-1)?.label !== label) months.push({ label, rows: [] });
			months.at(-1).rows.push(r);
		}
		return months;
	});

	// Versatz der ersten 6 Zeilen über alle Monate (staggerDelay), nur beim ersten Laden
	let stagger = $state(false);
	const order = $derived(new Map(rows.flatMap((m) => m.rows).slice(0, 6).map((r, i) => [r.href, staggerDelay(i)])));

	function fetchList() {
		const sessions = pb.collection('sessions')
			.getFullList({ sort: '-started', fields: 'id,template,kind,started,duration_min,shoulder,rpe,sets_planned,client_id,hr_avg' })
			.then((list) => ({ list, offline: false }), () => ({ list: [], offline: true }));
		const stats = sessions.then((r) => (r.offline ? null : loadSessionStats(r.list.map((x) => x.id))));
		const acts = pb.collection('activities')
			.getFullList({ sort: '-started', fields: 'id,started,duration_min,type,intensity,km,client_id' })
			.catch(() => null);
		return { sessions, stats, acts };
	}

	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' });
	const fmtTime = (d) => d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });

	onMount(() => {
		const q = new URLSearchParams(location.search);
		// Wie im Körper-Tab: „wartet“ ist ein Status, kein Erfolg (noch nicht hochgeladen).
		const ACT = { gespeichert: ['ok', 'Aktivität gespeichert.'], wartet: ['status', 'Offline – wird gespeichert und später hochgeladen.'], geloescht: ['ok', 'Aktivität gelöscht.'] };
		const text = q.has('gespeichert') ? 'Änderungen gespeichert.' : q.has('geloescht') ? 'Einheit gelöscht.' : q.has('nachgetragen') ? 'Einheit nachgetragen.' : '';
		notice = text ? ['ok', text] : ACT[q.get('aktivitaet')] || null;
		loadCatalog().then((c) => (catalog = c));
		let alive = true;
		const src = cache ? (cache.src ||= fetchList()) : fetchList();
		src.sessions.then((r) => {
			if (!alive) return;
			stagger = !staggered;
			staggered = true;
			if (stagger) setTimeout(() => (stagger = false), 1000);
			server = r.list;
			offline = r.offline;
		});
		src.stats.then((st) => alive && st && (stats = st));
		src.acts.then((list) => alive && list && (actsServer = list));
		const offAct = onActivityQueue((items, uploaded) => {
			actQueue = items;
			if (uploaded) actsUploaded = [...actsUploaded.filter((a) => a.id !== uploaded.id), uploaded];
		});
		const offOut = onOutbox((items) => (outbox = items));
		flushActivitiesIfWaiting();
		return () => { alive = false; offAct(); offOut(); };
	});
	import KindIcon from '$lib/KindIcon.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Heart from '@lucide/svelte/icons/heart';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Message from '$lib/Message.svelte';
</script>

<div class="sessions">
	{#if notice}<Message class="notice" kind={notice[0]} box text={notice[1]} />{/if}
	{#if offline}<p class="mute">Offline – hier steht nur, was noch nicht hochgeladen ist.</p>{/if}

	{#if server === null}
		<!-- A4 c: Gerüst statt Text, sichtbar erst nach 300 ms (kürzere Ladezeiten blitzen nicht) -->
		<div class="skel" aria-busy="true" data-testid="list-skeleton">
			<span class="sr-only">Einheiten werden geladen …</span>
			{#each [0, 1, 2] as i (i)}<span class="tl-skeleton srow" aria-hidden="true"></span>{/each}
		</div>
	{:else if !rows.length}
		<!-- Leerzustand (Einfach 3.3): ein Satz, eine Aktion -->
		<section class="card empty" data-empty="">
			<p>Hier erscheinen deine Trainings. Starte eins auf der Startseite – oder trag ein vergangenes nach.</p>
			<a class="btn primary" href="/">Zur Startseite</a>
		</section>
	{:else}
		{#each rows as m (m.label)}
			<section>
				<h2 class="tl-eyebrow month">{m.label}</h2>
				<ul class="list">
					{#each m.rows as r (r.href)}
						<li class:tl-stagger={stagger && order.has(r.href)} style:--stagger={stagger && order.has(r.href) ? `${order.get(r.href)}ms` : null}>
							{#if r.act}
								<ActivityRow a={{ ...r.act, pending: r.href.includes('pending=') }} href={r.href} />
							{:else}
								<a href={r.href}>
									<KindIcon kind={r.kind} size="sm" />
									<span class="what">
										<span class="top"><b>{r.name}</b><small class="when">{fmtDay(r.started)} · {fmtTime(r.started)}</small></span>
										<small>{[`${r.duration} min`, ...r.line].join(' · ')}</small>
										<small>{r.rpe ? `Anstrengung ${r.rpe}/10 · ` : ''}Schulter {r.shoulder}{#if r.hr}{' · '}<Heart class="hi" aria-hidden="true" />Ø {r.hr}{/if}</small>
										{#if r.pending}<Badge variant="secondary" class="pend mt-1 h-6 w-fit gap-1"><CloudUpload />noch nicht hochgeladen</Badge>{/if}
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
</div>

<style>
	:global(.notice) { margin-top: 14px; font-weight: 600; }
	.skel { display: grid; gap: 8px; margin-top: var(--section-gap); }
	.srow { display: block; height: var(--row-min-sub); border-radius: var(--card-radius); }
	section { margin-top: var(--section-gap); }
	.month { margin: 0 0 8px; }
	.empty { display: grid; gap: 12px; }
	.empty p { margin: 0; font-size: 15px; line-height: 1.45; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.list a { -webkit-touch-callout: none; display: flex; gap: 12px; align-items: center; padding: 10px var(--card-pad); min-height: var(--row-min-sub); color: var(--ink); text-decoration: none; }
	.list a:active { background: var(--soft); }
	.what { flex: 1; display: grid; line-height: 1.35; }
	.top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; column-gap: 8px; }
	.what small { font-size: 13px; color: var(--mute); }
	.what b { font-size: 16px; overflow-wrap: anywhere; }
	.when { white-space: nowrap; flex: none; }
	.what :global(.hi) { width: 12px; height: 12px; vertical-align: -1px; margin-right: 2px; fill: currentColor; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
