<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog } from '$lib/data';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import { loadSessionStats, pendingStats, summaryParts } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	const profile = profileValues(readProfile());
	const kcalOf = (kind, duration_min, cardio) => sessionEnergy({ kind, duration_min, cardio }, profile)?.active;

	let catalog = $state(cachedCatalog());
	let server = $state(null);
	let offline = $state(false);
	let outbox = $state(readOutbox());
	let notice = $state('');
	let stats = $state({});

	const tplName = (s) => catalog.templates.find((t) => t.id === s.template)?.name || (s.kind === 'kraft' ? 'Krafttag' : 'Ausdauertag');

	const rows = $derived.by(() => {
		const pendingIds = new Set(outbox.map((o) => o.client_id));
		const list = [
			...(server || []).filter((s) => !s.client_id || !pendingIds.has(s.client_id)).map((s) => ({
				href: `/einheiten/bearbeiten?id=${encodeURIComponent(s.id)}`,
				started: new Date(s.started.replace(' ', 'T')),
				name: tplName(s),
				duration: s.duration_min,
				line: summaryParts({ kind: s.kind, sets: stats[s.id]?.sets ?? 0, setsPlanned: s.sets_planned, zone2: stats[s.id]?.zone2, kcal: stats[s.id] && kcalOf(s.kind, s.duration_min, stats[s.id].cardio) }),
				rpe: s.rpe,
				shoulder: s.shoulder,
				hr: s.hr_avg,
				pending: false
			})),
			...outbox.map((o) => ({
				href: `/einheiten/bearbeiten?pending=${encodeURIComponent(o.client_id)}`,
				started: new Date(o.session.started),
				name: catalog.templates.find((t) => t.key === o.tplKey)?.name || o.tplKey,
				duration: o.session.duration_min,
				line: summaryParts({ kind: o.session.kind, ...pendingStats(o), setsPlanned: o.session.sets_planned, kcal: kcalOf(o.session.kind, o.session.duration_min, o.cardio) }),
				rpe: o.session.rpe,
				shoulder: o.session.shoulder,
				hr: o.session.hr_avg,
				pending: true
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

	const fmtDay = (d) => d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' });
	const fmtTime = (d) => d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const q = new URLSearchParams(location.search);
		notice = q.has('gespeichert') ? 'Änderungen gespeichert.' : q.has('geloescht') ? 'Einheit gelöscht.' : '';
		loadCatalog().then((c) => (catalog = c));
		pb.collection('sessions')
			.getFullList({ sort: '-started', fields: 'id,template,kind,started,duration_min,shoulder,rpe,sets_planned,client_id,hr_avg' })
			.then((list) => { server = list; return loadSessionStats(list.map((x) => x.id)); })
			.then((st) => st && (stats = st))
			.catch(() => { offline = true; server = []; });
		return onOutbox((items) => (outbox = items));
	});
</script>

<main>
	<header>
		<a class="back" href="/" aria-label="Zurück zur Startseite">‹</a>
		<h1>Einheiten</h1>
	</header>

	{#if notice}<p class="notice" role="status">✓ {notice}</p>{/if}
	{#if offline}<p class="mute">Offline – hier stehen nur Einheiten, die noch nicht hochgeladen sind.</p>{/if}

	{#if server === null}
		<p class="mute">Einheiten werden geladen …</p>
	{:else if !rows.length}
		<p class="mute">Noch keine Einheit erfasst.</p>
	{:else}
		{#each rows as m (m.label)}
			<section>
				<h2 class="sec">{m.label}</h2>
				<ul class="list">
					{#each m.rows as r (r.href)}
						<li>
							<a href={r.href}>
								<span class="when"><b>{fmtDay(r.started)}</b><small>{fmtTime(r.started)}</small></span>
								<span class="what">
									<b>{r.name}</b>
									<small>{[`${r.duration} min`, ...r.line].join(' · ')}</small>
									<small>{r.rpe ? `Anstrengung ${r.rpe} · ` : ''}Schulter {r.shoulder}{r.hr ? ` · ♥ Ø ${r.hr}` : ''}</small>
									{#if r.pending}<small class="pend">○ noch nicht hochgeladen</small>{/if}
								</span>
								<span class="chev" aria-hidden="true">›</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</main>

<style>
	header { display: flex; align-items: center; gap: 12px; }
	.back { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--soft); color: var(--ink); text-decoration: none; font-size: 26px; line-height: 1; padding-bottom: 3px; }
	.notice { margin: 14px 0 0; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, #2f9e8f 14%, var(--card)); font-weight: 600; }
	section { margin-top: 22px; }
	.sec { font: 600 13px Inter, sans-serif; text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.list a { display: grid; grid-template-columns: 92px minmax(0, 1fr) 16px; gap: 10px; align-items: center; padding: 12px 14px; min-height: 64px; color: var(--ink); text-decoration: none; }
	.list a:active { background: var(--soft); }
	.when, .what { display: grid; line-height: 1.3; }
	.when b { white-space: nowrap; }
	.when small, .what small { font-size: 13px; color: var(--mute); }
	.what b { font-size: 16px; }
	.pend { color: var(--sup) !important; }
	.chev { font-size: 24px; color: var(--mute); }
</style>
