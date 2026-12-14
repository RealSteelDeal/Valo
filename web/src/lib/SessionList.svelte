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
	import { readOutbox, onOutbox, readUploaded, recentUploads } from '$lib/outbox';
	import { loadSessionStats, pendingStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	import { shoulderOf } from '$lib/stats';
	import { readActivityQueue, onActivityQueue, flushActivitiesIfWaiting } from '$lib/activityOutbox';
	import ActivityRow from '$lib/ActivityRow.svelte';
	import Skeleton from '$lib/Skeleton.svelte';
	import EmptyState from '$lib/EmptyState.svelte';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	// `cache`: Server-Stand je Seitenaufruf von /verlauf (Abrufe als Promises), damit ein Segmentwechsel nicht neu lädt
	let { cache = null } = $props();
	const profile = profileValues(readProfile());
	const kcalOf = (kind, duration_min, cardio) => sessionEnergy({ kind, duration_min, cardio }, profile)?.active;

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

	const metaOf = (r) => [r.rpe ? `Anstrengung ${r.rpe}/10` : '', r.shoulder != null ? `Schulter ${r.shoulder}` : ''].filter(Boolean).join(' · ');
	const fallbackName = (kind) => (kind === 'kraft' ? 'Kraft' : 'Ausdauer');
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
				shoulder: shoulderOf(s),
				hr: s.hr_avg,
				kind: s.kind,
				pending: false
			})),
			...recentUploads(uploaded, offline ? '' : serverAt)
				.filter((u) => !pendingIds.has(u.client_id) && !(server || []).some((s) => s.id === u.sessionId || (u.client_id && s.client_id === u.client_id)))
				.map((u) => ({
					href: `/einheiten/bearbeiten?id=${encodeURIComponent(u.sessionId)}`,
					started: new Date(u.session.started),
					name: u.session.title || catalog.templates.find((t) => (u.tplId ? t.id === u.tplId : t.key === u.tplKey))?.name || fallbackName(u.session.kind),
					duration: u.session.duration_min,
					line: summaryParts({ kind: u.session.kind, ...pendingStats(u), setsPlanned: u.session.sets_planned, kcal: kcalOf(u.session.kind, u.session.duration_min, u.cardio) }),
					rpe: u.session.rpe,
					shoulder: shoulderOf(u.session),
					hr: u.session.hr_avg,
					kind: u.session.kind,
					pending: false
				})),
			...outbox.map((o) => ({
				href: `/einheiten/bearbeiten?pending=${encodeURIComponent(o.client_id)}`,
				started: new Date(o.session.started),
				name: o.session.title || catalog.templates.find((t) => (o.tplId ? t.id === o.tplId : t.key === o.tplKey))?.name || o.tplKey || fallbackName(o.session.kind),
				duration: o.session.duration_min,
				line: summaryParts({ kind: o.session.kind, ...pendingStats(o), setsPlanned: o.session.sets_planned, kcal: kcalOf(o.session.kind, o.session.duration_min, o.cardio) }),
				rpe: o.session.rpe,
				shoulder: shoulderOf(o.session),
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
		const at = new Date().toISOString();
		const sessions = pb.collection('sessions')
			.getFullList({ sort: '-started', fields: 'id,template,kind,started,duration_min,shoulder,shoulder_none,rpe,sets_planned,client_id,hr_avg' })
			.then((list) => ({ list, offline: false, at }), () => ({ list: [], offline: true, at: '' }));
		const stats = sessions.then((r) => (r.offline ? null : loadSessionStats(r.list.map((x) => x.id))));
		const acts = pb.collection('activities')
			.getFullList({ sort: '-started', fields: 'id,started,duration_min,type,intensity,km,client_id' })
			.catch(() => null);
		return { sessions, stats, acts };
	}

	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
	const fmtTime = (d) => d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });

	onMount(() => {
		const q = new URLSearchParams(location.search);
		// Wie im Körper-Tab: „wartet“ ist ein Status, kein Erfolg (noch nicht hochgeladen).
		const ACT = { gespeichert: ['ok', 'Aktivität gespeichert.'], wartet: ['status', 'Aktivität gespeichert – wird später hochgeladen.'], geloescht: ['ok', 'Aktivität gelöscht.'] };
		const text = q.has('gespeichert') ? 'Änderungen gespeichert.' : q.has('geloescht') ? 'Einheit gelöscht.' : q.has('nachgetragen') ? 'Einheit nachgetragen.' : '';
		notice = text ? ['ok', text] : ACT[q.get('aktivitaet')] || null;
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
				server = r.list;
				offline = r.offline;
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
		const online = () => offline && refetch();
		window.addEventListener('online', online);
		flushActivitiesIfWaiting();
		return () => { alive = false; offAct(); offOut(); window.removeEventListener('online', online); };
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
	{#if offline}<p class="mute">Ohne Netz steht hier nur, was noch nicht hochgeladen ist.</p>{/if}

	{#if server === null}
		<!-- A4 c: Gerüst statt Text, sichtbar erst nach 300 ms (kürzere Ladezeiten blitzen nicht) -->
		<Skeleton kind="list" label="Einheiten werden geladen …" testid="list-skeleton" class="slist-skel" />
	{:else if !rows.length && !offline}
		<!-- Leerzustand (Einfach 3.3, R7 EmptyState): Titel, ein Satz, eine Aktion -->
		<EmptyState icon={ListChecks} title="Noch keine Einheiten" text="Starte deine erste Einheit auf der Startseite – oder trag eine vergangene nach." card class="slist-empty" data-empty="">
			<a class="btn primary" href="/">Zur Startseite</a>
		</EmptyState>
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
										<small>{[r.duration < 1 ? '< 1\u00a0min' : `${r.duration}\u00a0min`, ...r.line].join(' · ')}</small>
										{#if metaOf(r) || r.hr}<small>{metaOf(r)}{#if r.hr}{#if metaOf(r)}{' · '}{/if}<Heart class="hi" aria-hidden="true" />Ø {r.hr}{/if}</small>{/if}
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
	:global(.slist-skel), :global(.slist-empty) { margin-top: var(--section-gap); }
	section { margin-top: var(--section-gap); }
	.month { margin: 0 0 8px; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.list a { -webkit-touch-callout: none; display: flex; gap: 12px; align-items: center; padding: 10px var(--card-pad); min-height: var(--row-min-sub); color: var(--ink); text-decoration: none; }
	.list a:active { background: var(--soft); }
	.what { flex: 1; display: grid; line-height: 1.35; min-width: 0; }
	/* Datum immer rechts neben dem Namen, ein langer Name bricht in seiner Spalte um: gleiche Zeilenform für kurze
	   („Kraft“) und lange Namen (UX-Prüfung G-W22; vorher rutschte das Datum nur bei langen in die zweite Zeile) */
	.top { display: flex; justify-content: space-between; align-items: baseline; column-gap: 8px; }
	.top b { min-width: 0; }
	.what small { font-size: var(--fs-sm); color: var(--mute); }
	.what b { font-size: var(--fs-lg); overflow-wrap: anywhere; }
	.when { white-space: nowrap; flex: none; }
	.what :global(.hi) { width: 12px; height: 12px; vertical-align: -1px; margin-right: 2px; fill: currentColor; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
