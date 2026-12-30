<script>
	import StudioHint from '$lib/StudioHint.svelte';
	import Dots from '$lib/Dots.svelte';
	import KindIcon from '$lib/KindIcon.svelte';
	import * as Card from '$lib/components/ui/card';
	import InfoButton from '$lib/InfoButton.svelte';
	import Play from '@lucide/svelte/icons/play';
	import Clock from '@lucide/svelte/icons/clock';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import OkText from '$lib/OkText.svelte';
	import Timer from '@lucide/svelte/icons/timer';
	import ReasonIcon from '$lib/ReasonIcon.svelte';
	import { approxMin } from '$lib/format.js';
	import { resolveTemplate } from '$lib/data';
	import { learnedMinutes } from '$lib/duration.js';
	import { activityLabel } from '$lib/activity';
	import { live } from '$lib/live.svelte.js';
	import { doneParts, entryHref } from '$lib/today';
	import { LIVE_BLOCKED } from '$lib/words.js';
	import { routineLabel } from '$lib/routineName.js';
	import { weekdayDay, shortDay, pauseDaysOf } from '$lib/progressField';
	import { Button } from '$lib/components/ui/button';
	import { reasonLabel, reasonLine } from '$lib/breakNotes';
	import { pressWave } from '$lib/motion';
	import { doneId } from '$lib/achieve';
	import { useStart } from './context.js';

	// Heute-Karten auf Start: Pause, schon erledigt, heute geplant bzw. erledigt, nächste Einheit oder Nachholen, je mit Start und „Kürzer“. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useStart();
	const { actHref, DAY_SHORT_MO, durOf, flowText, mainExercises, openMove, start, stopPause } = st;
	const pausedHero = $derived(st.pausedHero);
	const pauseWhy = $derived(st.pauseWhy);
	const pauseNext = $derived(st.pauseNext);
	const pauseDays = $derived(st.pauseSpan ? pauseDaysOf(st.pauseSpan, st.today) : null);
	let pauseOpen = $state(false);
	const earlySlot = $derived(st.earlySlot);
	const hasToday = $derived(st.hasToday);
	const todayState = $derived(st.todayState);
	const todayRoutine = $derived(st.todayRoutine);
	const doneFx = $derived(st.doneFx);
	const againRoutine = $derived(st.againRoutine);
	const phaseKey = $derived(st.phaseKey);
	const catalog = $derived(st.catalog);
	const photos = $derived(st.photos);
	const sex = $derived(st.sex);
	const heroOpts = $derived(st.heroOpts);
	const studioArgs = $derived(st.studioArgs);
	const late = $derived(st.late);
	const todayEntry = $derived(st.todayEntry);
	const todayDur = $derived(st.todayDur);
	const todayShort = $derived(st.todayShort);
	const todayDurWhy = $derived(st.todayDurWhy);
	const durOpen = $derived(st.durOpen);
	const ti = $derived(st.ti);
	const runningToday = $derived(st.runningToday);
	const hero = $derived(st.hero);


</script>

{#if pausedHero}
	{@const photo = photos?.pausePhoto(sex, { turn: st.turnNow })}
	<!-- Pause (L-S07, Foto seit 30. 12. 2026, Lukas Variante A): statt STARTEN; starten geht über „Andere Routine starten“ -->
	<section class="heute" data-today="paused">
		<Card.Root class="tpl pause-card tl-hero gap-3 pb-(--card-pad) has-photo" data-state="paused">
			<span class="hero-photo pause-photo" aria-hidden="true">{#if photo && photos}<img use:photos.photoSrc={{ photo, srcs: photos.pauseSrcs() }} width={photo.w} height={photo.h} alt="" decoding="async" />{/if}</span>
			<Card.Content class="grid gap-3 px-(--card-pad)">
				<div class="grid gap-1">
					<div class="pwhy"><p class="tl-eyebrow why" data-reason={pauseWhy || undefined}>{#if pauseWhy}<ReasonIcon id={pauseWhy} />{reasonLabel(pauseWhy)}{:else}Pause{/if}</p><InfoButton small kind="info" title="Was heißt Pause?" controls="pause-info" bind:open={pauseOpen} /></div>
					<h3>{pauseDays.left === 1 ? 'Letzter Pausentag' : `Noch ${pauseDays.left} Tage Pause`}</h3>
				</div>
				{#if pauseOpen}<div class="tl-bubble" id="pause-info"><b class="tl-bubble-title">Was heißt Pause?</b>Keine Erinnerungen, pausierte Termine zählen nicht zum Soll.</div>{/if}
				{#if reasonLine(pauseWhy)}<p class="flow">{reasonLine(pauseWhy)}</p>{/if}
				{#if pauseDays.total > 1}<div>
					<!-- je Tag ein Strich, ab 22 Tagen ein durchgehender Balken; die Zahlen stehen als Text da -->
					{#if pauseDays.total > 21}
						<span class="pbar-days solid" aria-hidden="true"><i style:width="{(pauseDays.done / pauseDays.total) * 100}%"></i></span>
					{:else}
						<span class="pbar-days" aria-hidden="true">{#each { length: pauseDays.total }, i (i)}<i data-day-state={i < pauseDays.done ? 'past' : i === pauseDays.done ? 'today' : 'left'}></i>{/each}</span>
					{/if}
					<p class="pends"><span>seit {shortDay(st.pauseSpan.from)}</span>{' '}<span>bis {weekdayDay(st.pauseSpan.to)}</span></p>
				</div>{/if}
				{#if pauseNext}
					<div class="tpl-head" data-testid="pause-next">
						<KindIcon kind={pauseNext.routine.kind} />
						<p class="pnext"><span>Danach geht’s weiter</span>{' '}<b><Dots parts={[weekdayDay(pauseNext.key), ...routineLabel(pauseNext.routine.name).split(' · ')]} /></b></p>
					</div>
				{/if}
				<Button variant="outline" class="secondary h-11" onclick={stopPause}>Pause heute beenden</Button>
			</Card.Content>
		</Card.Root>
	</section>
{/if}
{#if earlySlot && !pausedHero}
	<!-- Termin-Modell (L-S02): heute schon an einem anderen Tag erledigt, ohne Zahl (die stehen in den Ringen) -->
	<section class="heute" data-today="early">
		<Card.Root class="tpl early-card gap-3 pb-(--card-pad)" data-state="early">
			<Card.Content class="grid gap-2 px-(--card-pad)">
				<p class="tl-eyebrow">Heute · {earlySlot.entry.time}</p>
				<h3><OkText text="Schon erledigt ({DAY_SHORT_MO[earlySlot.doneOn]})" ok /></h3>
				{#if earlySlot.routine}<p class="flow">{routineLabel(earlySlot.routine.name)}</p>{/if}
				{#if earlySlot.routine && !live.s}<Button variant="outline" class="secondary h-11" aria-label="Trotzdem starten: {routineLabel(earlySlot.routine.name)}" onclick={() => start(earlySlot.routine)}><Play class="size-5" />Trotzdem starten</Button>{/if}
			</Card.Content>
		</Card.Root>
	</section>
{/if}
{#if hasToday && !(pausedHero && !todayState.done.length)}
<section class="heute" data-today={todayRoutine ? 'planned' : 'done'}>
	{#if todayState.done.length}
		<Card.Root class="today-done gap-0 py-0" data-state="done">
			<ul class="done-list">
				{#each todayState.done as slot (slot.done.id)}
					{@const e = slot.done}
					{#if slot.act}
						<!-- Sonstige Aktivität am selben Tag erledigt den Ausdauer-Termin (Entscheidung 18. 12. 2026) -->
						<li data-done={doneId(e)} data-act="">
							<a href={actHref(e)}>
								<KindIcon kind="ausdauer" size="sm" />
								<span class="dtx">
									<span class="tl-eyebrow"><OkText text="Erledigt" ok saved={doneFx.includes(doneId(e))} /></span>
									<b>{activityLabel(e.type)}</b>
									<small><Dots parts={[`${e.duration}\u00a0min`, 'sonstige Aktivität']} /></small>
								</span>
								<ChevronRight class="chev" aria-hidden="true" />
							</a>
						</li>
					{:else}
					<li data-done={doneId(e)}>
						<a href={entryHref(e, 'start')}>
							<KindIcon kind={e.kind} size="sm" />
							<span class="dtx">
								<span class="tl-eyebrow"><OkText text="Erledigt" ok saved={doneFx.includes(doneId(e))} /></span>
								<b>{e.name}</b>
								<small><Dots parts={[...doneParts(e), ...(e.shoulder != null ? [`Schulter ${e.shoulder}`] : [])]} /></small>
							</span>
							<ChevronRight class="chev" aria-hidden="true" />
						</a>
					</li>
					{/if}
				{/each}
			</ul>
			{#if againRoutine && !live.s}
				<div class="again">
					<Button variant="outline" class="h-11 flex-1 text-(length:--fs-base)" aria-label="Nochmal starten: {routineLabel(againRoutine.name)}" onclick={() => start(againRoutine)}><Play />Nochmal starten</Button>
					<Button variant="outline" class="h-11" aria-label="Kürzer: {routineLabel(againRoutine.name)} gekürzt starten" onclick={() => (st.budgetFor = againRoutine)}><Timer class="size-5" aria-hidden="true" />Kürzer</Button>
				</div>
			{/if}
		</Card.Root>
	{/if}
	{#if todayRoutine && !pausedHero}
		{@const r = resolveTemplate(todayRoutine, phaseKey, catalog.exercises)}
		{@const photo = photos?.heroPhoto(todayRoutine.kind, sex, heroOpts)}
		<Card.Root class="tpl today-card planned tl-hero gap-3 pb-(--card-pad) has-photo" data-state="planned">
			<span class="hero-photo" aria-hidden="true">{#if photo && photos}<img use:photos.photoSrc={{ photo, srcs: photos.heroSrcs(todayRoutine.kind, heroOpts) }} width={photo.w} height={photo.h} alt="" decoding="async" />{/if}</span>
			<span class="hero-gloss" aria-hidden="true"><i></i></span>
			<Card.Content class="grid gap-3 px-(--card-pad)">
				<div class="tpl-head">
					<KindIcon kind={todayRoutine.kind} />
					<div class="grid gap-1">
						<StudioHint {...studioArgs} />
						<p class="tl-eyebrow">{late && !live.s ? late.eyebrow : `Heute · ${todayEntry.time}`}</p>
						<h3><Dots text={routineLabel(todayRoutine.name)} /></h3>
						<!-- Dauer aus den eigenen letzten Einheiten (23. 12. 2026); das Zeitbudget der Woche vergleicht mit derselben Zahl (25. 12. 2026) -->
						<span class="meta"><Clock class="size-3.5" />ca. {approxMin(todayDur.minutes)}&nbsp;min{#if todayShort}{' · '}diese Woche {todayShort}&nbsp;min{/if}{#if todayDurWhy}<InfoButton small title="ca. {approxMin(todayDur.minutes)}&nbsp;min" controls="dur-why" bind:open={() => durOpen, (v) => (st.durOpen = v)} />{/if}</span>
						{#if todayDurWhy && durOpen}<div class="tl-bubble durwhy" id="dur-why" data-testid="dur-why"><b class="tl-bubble-title">Warum ca.&nbsp;{approxMin(todayDur.minutes)}&nbsp;min?</b>{todayDurWhy}</div>{/if}
					</div>
				</div>
				<p class="flow"><Dots text={flowText(r)} /></p>
				{#if late && !live.s}<p class="flow late" data-testid="late-note">{late.note}{' '}<button type="button" class="tl-textbtn" aria-haspopup="dialog" onclick={() => (st.dayOpen = ti)}>Termin verschieben</button></p>{/if}
				{#if live.s}
					<!-- Läuft eine Einheit, ist „fortsetzen“ oben die einzige Hauptaktion (M-11); läuft genau diese, kein Satz
					     (Dublette, L-T20), sonst der gemeinsame Satz der Sperre -->
					{#if !runningToday}<p class="livenote" role="note">{LIVE_BLOCKED}.</p>{/if}
				{:else}
					<div class="startrow">
						<Button size="lg" class="primary h-12 flex-1" aria-label="Starten: {routineLabel(todayRoutine.name)}" onpointerdown={(e) => pressWave(e.currentTarget, e)} onclick={() => start(todayRoutine, todayShort, learnedMinutes(todayDur))}><Play class="size-5" />Starten</Button>
						<Button variant="outline" class="short h-12" aria-label="Kürzer: {routineLabel(todayRoutine.name)} gekürzt starten" onclick={() => (st.budgetFor = todayRoutine)}><Timer class="size-5" aria-hidden="true" />Kürzer</Button>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</section>
{/if}

<!-- Ruhetag: die nächste geplante Routine; nichts zu tun, deshalb keine gefüllte Hauptaktion (Ebene 1, Regel 1) -->
{#if hero}
	{@const r = resolveTemplate(hero.routine, phaseKey, catalog.exercises)}
	{@const ex = mainExercises(r)}
	<section class="heute" data-today={hero.catchUp ? 'catch' : 'next'}>
		<Card.Root class="tpl next-card tl-hero gap-3 pb-(--card-pad)" data-state="next">
			<Card.Content class="grid gap-3 px-(--card-pad)">
				<div class="tpl-head">
					<KindIcon kind={hero.routine.kind} />
					<div class="grid gap-1">
						<p class="tl-eyebrow">{hero.eyebrow}</p>
						<h3><Dots text={routineLabel(hero.routine.name)} /></h3>
						<span class="meta"><Clock class="size-3.5" />ca. {approxMin(durOf(hero.routine).minutes)}&nbsp;min</span>
					</div>
				</div>
				<p class="flow"><Dots text={flowText(r)} /></p>
				{#if ex.names.length}
					<ul class="exs" aria-label="Übungen">
						{#each ex.names as n, i (i)}<li>{n}</li>{/each}
						{#if ex.more}<li aria-label="und {ex.more} weitere">+{ex.more}</li>{/if}
					</ul>
				{/if}
				{#if !live.s}
					<div class="startrow">
						<Button variant="outline" class="secondary flex-1" aria-label="{hero.action}: {routineLabel(hero.routine.name)}" onclick={() => start(hero.routine)}><Play class="size-5" />{hero.action}</Button>
						<Button variant="outline" class="short h-11" aria-label="Kürzer: {routineLabel(hero.routine.name)} gekürzt starten" onclick={() => (st.budgetFor = hero.routine)}><Timer class="size-5" aria-hidden="true" />Kürzer</Button>
					</div>
				{/if}
				{#if hero.catchUp}
					<button type="button" class="tl-textbtn other-day" aria-haspopup="dialog" onclick={openMove}>Verschieben oder auslassen</button>
				{:else}
					<button type="button" class="tl-textbtn other-day" aria-haspopup="dialog" onclick={() => (st.dayOpen = ti)}>Termin verschieben</button>
				{/if}
			</Card.Content>
		</Card.Root>
	</section>
{/if}

<style>
	/* Kartentitel: dieselbe Regel steht in der Seite für „Plan einrichten“ */
	:global(.tpl) h3 { margin: 0; font: var(--card-title-weight) 22px/1.05 var(--card-title-font); font-stretch: var(--card-title-stretch); text-transform: var(--card-title-case); color: var(--heading); overflow-wrap: break-word; }
	/* eigener Klassenname: `.today` träfe in dieser Komponente auch den heutigen Kalendertag `li.today` */
	.heute { margin-top: 16px; display: grid; gap: 12px; }
	.durwhy { margin: 6px 0 0; }
	.late .tl-textbtn { display: inline-flex; min-height: 44px; align-items: center; }
	.tpl-head { display: flex; align-items: center; gap: 12px; }
	.done-list { list-style: none; margin: 0; padding: 0; }
	.done-list li + li { border-top: 1px solid var(--border); }
	.done-list a { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 10px var(--card-pad); color: var(--foreground); text-decoration: none; }
	.done-list a:active { background: var(--muted); }
	.dtx { flex: 1; display: grid; gap: 2px; min-width: 0; line-height: 1.25; }
	.dtx b { font-size: var(--fs-xl); font-weight: 600; overflow-wrap: anywhere; }
	.dtx small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.dtx .tl-eyebrow { color: var(--success-ink); }
	.why { display: inline-flex; align-items: center; gap: 6px; }
	.why :global(.tl-reason-icon) { width: 14px; height: 14px; }
	/* Pausen-Karte: ohne Schrägband, das Foto bleibt oben und läuft in die Kartenfläche aus */
	.hero-photo.pause-photo img { object-position: center 10%; }
	:global(.tpl.pause-card) { --hero-band-h: 0px; --hero-band-rise: 0px; }
	:global(:root:not([data-theme='puls'], [data-theme='klar']) .pause-card) .hero-photo { bottom: auto; height: 220px; }
	:global(:root:not([data-theme='puls'], [data-theme='klar']) .pause-card) .hero-photo::after { background: linear-gradient(180deg, transparent 35%, color-mix(in oklab, var(--card) 72%, transparent) 70%, var(--card) 100%); }
	.pwhy { display: flex; align-items: center; gap: 6px; }
	.pbar-days { display: flex; gap: 4px; }
	.pbar-days i { flex: 1; height: 8px; border-radius: 4px; background: color-mix(in oklab, var(--foreground) 22%, transparent); }
	.pbar-days [data-day-state='past'], .pbar-days.solid i { background: var(--primary); }
	.pbar-days [data-day-state='today'] { background: var(--primary); box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--primary); }
	.pbar-days.solid { border-radius: 4px; background: color-mix(in oklab, var(--foreground) 22%, transparent); }
	.pbar-days.solid i { flex: none; min-width: 8px; }
	.pends { display: flex; justify-content: space-between; margin: 8px 0 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.pnext { display: grid; min-width: 0; overflow-wrap: anywhere; gap: 1px; margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.pnext b { font-size: var(--fs-lg); color: var(--foreground); }
	.done-list :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.again { display: flex; align-items: center; gap: 8px; padding: 0 10px 12px 14px; }
	.meta { display: flex; align-items: center; gap: 4px; font-size: var(--fs-md); font-weight: 600; color: var(--muted-foreground); }
	.flow { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.startrow { display: flex; align-items: center; gap: 8px; }
	.exs { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
	.exs li { font-size: var(--fs-sm); line-height: 1.3; padding: 4px 8px; border-radius: var(--chip-radius); background: var(--muted); color: var(--foreground); }
	.livenote { margin: 0; font-size: var(--fs-base); color: var(--muted-foreground); }
	/* D11 b: Glanz über das Band der Heute-Karte (nur als Teil von D3 b): gleiche Lage und Kante wie .tl-hero::before */
	.hero-gloss { position: absolute; inset: 0 0 auto 0; height: 0; padding-top: calc(var(--hero-band-h) + var(--hero-band-rise)); clip-path: var(--hero-band-clip); overflow: hidden; pointer-events: none; z-index: 1; }
	.hero-gloss i { position: absolute; inset: 0; transform: translateX(-100%); background: linear-gradient(100deg, transparent 20%, color-mix(in oklab, var(--primary-foreground) 70%, transparent) 50%, transparent 80%); }
	.hero-photo { display: block; position: relative; margin: calc(-1 * var(--card-pad) - var(--hero-band-h) - var(--hero-band-rise)) 0 0; height: var(--hero-photo-h); overflow: hidden; background: var(--muted); }
	.hero-photo img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 30%; }
	:global(:root:not([data-theme='puls'], [data-theme='klar'])) .hero-photo { position: absolute; inset: 0; margin: 0; height: auto; }
	:global(:root:not([data-theme='puls'], [data-theme='klar'])) .hero-photo::after {
		content: ''; position: absolute; inset: 0;
		background: linear-gradient(180deg, transparent 0%, color-mix(in oklab, var(--card) 30%, transparent) 22%, color-mix(in oklab, var(--card) 82%, transparent) 40%, color-mix(in oklab, var(--card) 94%, transparent) 55%, var(--card) 75%);
	}
</style>
