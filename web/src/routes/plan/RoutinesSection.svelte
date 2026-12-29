<script>
	import { routineLabel } from '$lib/routineName.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { dayShort } from '$lib/schedule';
	import { LIVE_BLOCKED } from '$lib/words.js';
	import { listIn, listOut, listFlip } from '$lib/motion';
	import SortList from '$lib/SortList.svelte';
	import { live } from '$lib/live.svelte.js';
	import Play from '@lucide/svelte/icons/play';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Plus from '@lucide/svelte/icons/plus';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import RoutineCard from './RoutineCard.svelte';
	import { usePlan } from './context.js';

	// Routinen: im Wochenplan nach Wochentag, die übrigen zum Sortieren, freie Einheit, neue Routine.
	const pl = usePlan();
	const { openCreate, reorderUnplanned, startFreeNow } = pl;
	const list = $derived(pl.list);
	const weekdaysOf = $derived(pl.weekdaysOf);
	const planned = $derived(pl.planned);
	const unplanned = $derived(pl.unplanned);
	const unownedOnly = $derived(pl.unownedOnly);
</script>

<section id="routinen" aria-labelledby="routines-h">
	<SectionTitle icon={Dumbbell} title="Routinen" id="routines-h">
		{#snippet action()}
			<!-- „Neu“ und „Übungen“ oben im Kopf statt unter der Liste (L-S16): unten lagen sie hinter der Tab-Leiste -->
			<!-- in einer Spanne: zwei Kinder im Raster des Abschnittstitels brachen in eine zweite Zeile um -->
			<span class="headacts">
				<a class="tl-textbtn headbtn" href="/plan/uebungen">Übungen</a>
				<button class="tl-textbtn headbtn" onclick={openCreate} aria-label="Neu: Routine anlegen"><Plus aria-hidden="true" />Neu</button>
			</span>
		{/snippet}
	</SectionTitle>
	{#if !list.length}
		<Skeleton kind="list" rows={2} label="Routinen werden geladen …" testid="routines-skeleton" />
	{/if}
	{#if planned.length}
		<div class="rgroup" data-testid="routines-planned">
			<h3 class="rgh" id="rg-planned">Im Wochenplan{' '}<small>nach Wochentag</small></h3>
			<ul class="rlist plain" aria-labelledby="rg-planned">
				{#each planned as r (r.id)}
					<li in:listIn out:listOut animate:listFlip>
						<div class="rcard">
							<span class="rday" data-kind={r.kind} aria-hidden="true">
								<span class="rdl">{#each weekdaysOf.get(r.id) as d (d)}<span>{dayShort(d)}</span>{/each}</span>
								<span class="rdm">{#if r.kind === 'ausdauer'}<HeartPulse />{:else}<Dumbbell />{/if}</span>
							</span>
							<RoutineCard {r} days={weekdaysOf.get(r.id)} />
						</div>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
	{#if unplanned.length}
		<div class="rgroup" data-testid="routines-unplanned">
			<h3 class="rgh" id="rg-unplanned">Nicht im Wochenplan{#if !unownedOnly && unplanned.length > 1}{' '}<small>am Griff sortieren</small>{/if}</h3>
			{#if unownedOnly}
				<ul class="rlist plain" aria-labelledby="rg-unplanned">
					{#each unplanned as r (r.id)}
						<li in:listIn out:listOut animate:listFlip><div class="rcard free"><RoutineCard {r} days={[]} /></div></li>
					{/each}
				</ul>
			{:else}
				<SortList items={unplanned} key={(r) => r.id} label={(r) => routineLabel(r.name)} onmove={reorderUnplanned} class="rlist" insetBottom={100} sorting={unplanned.length > 1}>
					{#snippet row(r, _i, grip)}
						<div class="rcard free">
							{#if grip}<button {...grip}><GripVertical aria-hidden="true" /></button>{/if}
							<RoutineCard {r} days={[]} />
						</div>
					{/snippet}
				</SortList>
			{/if}
		</div>
	{/if}
	<!-- L-S08: Einheit ohne Routine, Übungen unterwegs wählen; geht ohne Netz -->
	<button class="freestart" data-testid="plan-free" disabled={!!live.s} aria-label={live.s ? `Ohne Routine starten – ${LIVE_BLOCKED}` : 'Ohne Routine starten'} onclick={startFreeNow}><Play aria-hidden="true" /><span class="rtx"><b>Ohne Routine starten</b><small>Übungen unterwegs wählen</small></span></button>
	{#if live.s}<p class="blocked mute" data-testid="live-blocked">{LIVE_BLOCKED}.</p>{/if}
	<button class="newr" onclick={openCreate}><Plus aria-hidden="true" />Neue Routine</button>
</section>

<style>
	section { margin-top: var(--section-gap); }
	:global(.rlist) { gap: 8px; }
	.plain { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.rcard { display: flex; align-items: stretch; gap: 0; min-height: 72px; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); }
	.rtx { display: grid; min-width: 0; gap: 2px; }
	.rtx b { font-size: var(--fs-xl); font-weight: 600; line-height: 1.25; overflow-wrap: break-word; }
	.rtx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.freestart { display: flex; align-items: center; width: 100%; margin-top: 8px; gap: 12px; padding: 10px 12px; min-height: var(--row-min-sub); background: var(--card); border: 1px dashed var(--border); border-radius: var(--card-radius); color: var(--foreground); font: inherit; text-align: left; justify-content: flex-start; }
	.freestart > :global(svg) { width: 20px; height: 20px; flex: none; color: var(--primary-ink); }
	.freestart .rtx b { font-size: var(--fs-lg); }
	.freestart:disabled { opacity: 0.55; }
	.headacts { display: flex; align-items: center; gap: 12px; }
	.headbtn { margin: -8px -4px -8px 0; gap: 2px; }
	.headbtn :global(svg) { width: 18px; height: 18px; }
	.blocked { margin: 8px 2px 0; font-size: var(--fs-md); }
	.rgroup + .rgroup { margin-top: 20px; }
	.rgh { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0 2px 8px; font-size: var(--fs-sm); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted-foreground); }
	.rgh small { font-size: var(--fs-sm); font-weight: 400; letter-spacing: 0; text-transform: none; }
	/* Tagesspalte wie die Wochenleiste: Kürzel groß, darunter der Kreis „geplant“ (gestrichelt, Symbol der Art) */
	.rday { flex: none; align-self: stretch; width: 56px; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 10px 0; border-right: 1px solid var(--border); }
	.rdl { display: grid; justify-items: center; font-size: var(--fs-base); font-weight: 800; line-height: 1.2; }
	.rdm { box-sizing: border-box; width: var(--day-size); height: var(--day-size); border-radius: 50%; display: grid; place-items: center; border: 2px dashed var(--primary); color: var(--primary-ink); }
	.rday[data-kind='ausdauer'] .rdm { border-color: var(--info); color: var(--info-ink); }
	.rdm :global(svg) { width: 16px; height: 16px; }
	/* Nicht im Wochenplan: gestrichelt wie ein freier Tag, Griff links */
	.rcard.free { border-style: dashed; }
	.rcard :global(.grip) { align-self: stretch; height: auto; }
	.newr { width: 100%; min-height: 52px; margin-top: 10px; gap: 8px; border-style: dashed; background: transparent; font-size: var(--fs-lg); }
	.newr :global(svg) { width: 20px; height: 20px; }
</style>
