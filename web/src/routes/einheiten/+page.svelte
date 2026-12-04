<script>
	import Check from '@lucide/svelte/icons/check';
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
		notice = q.has('gespeichert') ? 'Änderungen gespeichert.' : q.has('geloescht') ? 'Einheit gelöscht.' : q.has('nachgetragen') ? 'Einheit nachgetragen.' : '';
		loadCatalog().then((c) => (catalog = c));
		pb.collection('sessions')
			.getFullList({ sort: '-started', fields: 'id,template,kind,started,duration_min,shoulder,rpe,sets_planned,client_id,hr_avg' })
			.then((list) => { server = list; return loadSessionStats(list.map((x) => x.id)); })
			.then((st) => st && (stats = st))
			.catch(() => { offline = true; server = []; });
		return onOutbox((items) => (outbox = items));
	});
	import KindIcon from '$lib/KindIcon.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Heart from '@lucide/svelte/icons/heart';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '$lib/components/ui/button';
</script>

<main>
	<header>
		<h1>Einheiten</h1>
		<Button variant="outline" href="/einheiten/bearbeiten?neu" aria-label="Einheit nachtragen"><Plus aria-hidden="true" />Nachtragen</Button>
	</header>

	{#if notice}<p class="notice" role="status"><Check aria-hidden="true" />{notice}</p>{/if}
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
								<KindIcon kind={r.kind} size="sm" />
								<span class="what">
									<span class="top"><b>{r.name}</b><small class="when">{fmtDay(r.started)} · {fmtTime(r.started)}</small></span>
									<small>{[`${r.duration} min`, ...r.line].join(' · ')}</small>
									<small>{r.rpe ? `Anstrengung ${r.rpe} · ` : ''}Schulter {r.shoulder}{#if r.hr}{' · '}<Heart class="hi" aria-hidden="true" />Ø {r.hr}{/if}</small>
									{#if r.pending}<Badge variant="secondary" class="pend mt-1 h-6 w-fit gap-1"><CloudUpload />noch nicht hochgeladen</Badge>{/if}
								</span>
								<ChevronRight class="chev" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</main>

<style>
	header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.notice { margin: 14px 0 0; padding: 10px 12px; border-radius: 12px; background: color-mix(in oklab, var(--success) 14%, var(--card)); font-weight: 600; display: flex; gap: 8px; align-items: center; }
	.notice :global(svg) { width: 18px; height: 18px; flex: none; color: var(--success); }
	section { margin-top: 22px; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 0 0 8px; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
	.list li + li { border-top: 1px solid var(--line); }
	.list a { -webkit-touch-callout: none; display: flex; gap: 12px; align-items: center; padding: 12px 14px; min-height: 64px; color: var(--ink); text-decoration: none; }
	.list a:active { background: var(--soft); }
	.what { flex: 1; display: grid; line-height: 1.35; }
	.top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; column-gap: 8px; }
	.what small { font-size: 13px; color: var(--mute); }
	.what b { font-size: 16px; overflow-wrap: anywhere; }
	.when { white-space: nowrap; flex: none; }
	.what :global(.hi) { width: 12px; height: 12px; vertical-align: -1px; margin-right: 2px; fill: currentColor; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
