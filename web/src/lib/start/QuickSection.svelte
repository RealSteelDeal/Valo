<script>
	import Skeleton from '$lib/Skeleton.svelte';
	import Zap from '@lucide/svelte/icons/zap';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Play from '@lucide/svelte/icons/play';
	import Timer from '@lucide/svelte/icons/timer';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Check from '@lucide/svelte/icons/check';
	import Scale from '@lucide/svelte/icons/scale';
	import Lock from '@lucide/svelte/icons/lock';
	import OkText from '$lib/OkText.svelte';
	import { lastText } from '$lib/quick';
	import { useStart } from './context.js';

	// Schnellzugriff auf Start: Gewicht und eigene Messwerte eintragen, sonstige Aktivität, Verknüpfungen. Zustand und Abläufe kommen aus der Seite (context.js).
	const st = useStart();
	const { kgText, openStart, pointOf, qLocked, qText, quickSave, saveQuick } = st;
	const allRows = $derived(st.allRows);
	const firstLocked = $derived(st.firstLocked);
	const todayKg = $derived(st.todayKg);
	const weightFx = $derived(st.weightFx);
	const kgAvg = $derived(st.kgAvg);
	const quickKg = $derived(st.quickKg);
	const kgSeries = $derived(st.kgSeries);
	const today = $derived(st.today);
	const quickErr = $derived(st.quickErr);
	const todayKey = $derived(st.todayKey);
	const qv = $derived(st.qv);
	const qerr = $derived(st.qerr);
	const catalog = $derived(st.catalog);
	const hasToday = $derived(st.hasToday);
	const nextUp = $derived(st.nextUp);
	const shown = $derived(st.shown);


</script>

<section class="qsec" aria-labelledby="quick-title">
	<h2 id="quick-title" class="tl-group-label qhead"><Zap aria-hidden="true" />Schnellzugriff</h2>
	{#if allRows.length}
	<div class="rowbox qgroup">
		{#each allRows as o (o.key)}
			{#if o.kind === 'measure' && qLocked(o)}
				{#if o.key === firstLocked}
					<!-- Gesperrt (F-E4, 7.8): kein Formular, aber der Weg zum Entsperren; keine Primärfläche -->
					<a class="qrow bodyrow lockedrow" href="/einstellungen/sicherheit" data-testid="body-locked">
						<Lock class="ico" aria-hidden="true" />
						<span class="txt">{o.label}<span class="mute">{' · '}auf diesem Gerät gesperrt</span></span>
						<span class="unlock">Entsperren</span>
						<ChevronRight class="chev" aria-hidden="true" />
					</a>
				{/if}
			{:else if o.key === 'kg'}
				{#if todayKg != null}
					<a class="qrow bodyrow" class:flash={weightFx} href="/koerper">
						<Scale class="ico" aria-hidden="true" />
						<span class="txt">Heute <b>{kgText(todayKg)}&nbsp;kg</b>{#if kgAvg != null}<span class="mute">{' · '}Ø 7 Tage {kgText(kgAvg)}&nbsp;kg</span>{/if}</span>
						<span class="okc-wrap" class:tl-draw={weightFx}><Check class="okc" aria-label="eingetragen" /></span>
						<ChevronRight class="chev" aria-hidden="true" />
					</a>
				{:else}
					<form class="qrow quick" data-unsaved={quickKg.trim() ? '' : undefined} onsubmit={(e) => { e.preventDefault(); quickSave(); }}>
						<span class="qtxt"><label class="qlabel" for="quick-kg">Gewicht</label><small>{lastText(kgSeries.at(-1) ? { date: kgSeries.at(-1).date, value: kgSeries.at(-1).value } : null, 'kg', today)}</small></span>
						<span class="kgfield"><input id="quick-kg" inputmode="decimal" bind:value={() => quickKg, (v) => (st.quickKg = v)} placeholder={kgSeries.length ? kgText(kgSeries.at(-1).value) : ''} aria-label="Gewicht heute in kg" aria-invalid={quickErr ? 'true' : undefined} aria-describedby={quickErr ? 'quick-err' : undefined} /><span class="unit" aria-hidden="true">kg</span></span>
						<button class="secondary">Eintragen</button>
					</form>
					{#if quickErr}<p class="mute qerr" id="quick-err" role="alert"><OkText text={quickErr} ok={false} /></p>{/if}
				{/if}
			{:else if o.kind === 'measure'}
				{@const pt = pointOf(o)}
				{#if pt && pt.date === todayKey}
					<a class="qrow bodyrow" href="/koerper" data-quick={o.key}>
						<Scale class="ico" aria-hidden="true" />
						<span class="txt">{o.label} heute <b>{qText(pt.value)}{o.unit ? ` ${o.unit}` : ''}</b></span>
						<Check class="okc" aria-label="eingetragen" />
						<ChevronRight class="chev" aria-hidden="true" />
					</a>
				{:else}
					<form class="qrow quick" data-quick={o.key} data-unsaved={qv[o.key]?.trim() ? '' : undefined} onsubmit={(e) => { e.preventDefault(); saveQuick(o); }}>
						<span class="qtxt"><label class="qlabel" for="quick-{o.key}">{o.label}</label><small>{lastText(pt, o.unit, today)}</small></span>
						<span class="kgfield"><input id="quick-{o.key}" inputmode="decimal" value={qv[o.key] ?? ''} oninput={(e) => (st.qv = { ...qv, [o.key]: e.currentTarget.value })} placeholder={pt ? qText(pt.value) : ''} aria-label="{o.label} heute{o.unit ? ` in ${o.unit}` : ''}" aria-invalid={qerr[o.key] ? 'true' : undefined} aria-describedby={qerr[o.key] ? `quick-err-${o.key}` : undefined} />{#if o.unit}<span class="unit" aria-hidden="true">{o.unit}</span>{/if}</span>
						<button class="secondary">Eintragen</button>
					</form>
					{#if qerr[o.key]}<p class="mute qerr" id="quick-err-{o.key}" role="alert"><OkText text={qerr[o.key]} ok={false} /></p>{/if}
				{/if}
			{:else if o.kind === 'routine'}
				{#if !catalog.templates.length}
					<Skeleton kind="list" rows={1} label="Routinen werden geladen …" testid="routines-skeleton" />
				{:else}
					<!-- L-S08: öffnet das Sheet „Einheit starten“ (Routinen und ohne Routine), Start bleibt der Tab -->
					<button type="button" class="qrow otherrow" aria-haspopup="dialog" onclick={openStart} data-testid="other-routine">
						<Play class="ico" aria-hidden="true" />
						<span class="txt"><b>{hasToday || nextUp ? 'Andere Routine starten' : 'Einheit starten'}</b><small>{shown.length} {shown.length === 1 ? 'Routine' : 'Routinen'} oder ohne Routine</small></span>
						<ChevronRight class="chev" aria-hidden="true" />
					</button>
				{/if}
			{:else if o.kind === 'interval'}
				<a class="qrow otherrow" href="/intervall?von=start" data-testid="quick-interval">
					<Timer class="ico" aria-hidden="true" />
					<span class="txt"><b>{o.label}</b><small>{o.hint}</small></span>
					<ChevronRight class="chev" aria-hidden="true" />
				</a>
			{:else}
				<a class="qrow otherrow" href="/koerper/aktivitaet?neu&von=start" data-testid="quick-activity">
					<Footprints class="ico" aria-hidden="true" />
					<span class="txt"><b>{o.label}</b><small>{o.hint}</small></span>
					<ChevronRight class="chev" aria-hidden="true" />
				</a>
			{/if}
		{/each}
	</div>
	{/if}
	<button type="button" class="tl-textbtn qedit" aria-haspopup="dialog" onclick={() => (st.quickOpen = true)}>Schnellzugriff anpassen</button>
</section>

<style>
	.otherrow { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); padding: 8px var(--card-pad); color: var(--foreground); text-decoration: none; }
	.otherrow:active { background: var(--muted); }
	button.otherrow { width: 100%; border: 0; border-radius: 0; background: transparent; font: inherit; text-align: left; justify-content: flex-start; }
	.otherrow .txt { flex: 1; display: grid; gap: 1px; min-width: 0; line-height: 1.25; }
	.otherrow .txt b { font-size: var(--fs-lg); font-weight: 600; }
	.otherrow .txt small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.otherrow :global(.ico) { width: 20px; height: 20px; color: var(--primary-ink); flex: none; }
	.otherrow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	/* Zeilen und Zeilengruppen (Gewicht, Weitere Routinen, Zuletzt) sind keine Karten (Ebene 1, Regel 3), sie sehen
	   nur so begrenzt aus wie die Akkordeon-Gruppen der Einstellungen */
	.rowbox { background: var(--card); border: var(--card-border-width) solid var(--border); border-radius: var(--card-radius); box-shadow: var(--card-shadow); }
	.quick { display: flex; align-items: center; gap: 8px; min-height: var(--row-min-sub); padding: 8px 8px 8px var(--card-pad); }
	.qtxt { flex: 1; min-width: min-content; display: grid; gap: 2px; line-height: 1.25; }
	.qtxt small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.quick :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	/* Beschriftung nie schmaler als ihr längstes Wort (bei 360 px schob sich sonst das Feld darüber) */
	.qlabel { display: block; font-size: var(--fs-base); font-weight: 600; }
	.kgfield { position: relative; flex: 0 1 104px; min-width: 88px; }
	.kgfield input { width: 100%; padding-right: 32px; font-weight: 600; color: var(--foreground); }
	.kgfield input::placeholder { font-weight: 400; }
	.kgfield .unit { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: var(--fs-base); color: var(--muted-foreground); pointer-events: none; }
	.quick .secondary { flex: none; padding: 0 14px; }
	.qerr { margin: 0; padding: 0 var(--card-pad) 8px; }
	/* Schnellzugriff: Gruppenbeschriftung mit Blitz, gestrichelter Rand = anpassbar, Zeilen mit Trennlinie */
	.qsec { margin-top: var(--section-gap); }
	.qhead { display: flex; align-items: center; gap: 8px; margin-top: 0; }
	.qhead :global(svg) { width: 14px; height: 14px; }
	.qgroup { border-color: var(--border); /* durchgezogen: gestrichelt heißt sonst „hinzufügen“ (S30) */ box-shadow: none; background: transparent; overflow: hidden; }
	.qgroup > :global(* + .qrow) { border-top: 1px solid var(--border); }
	.qedit { margin-top: 2px; }
	.bodyrow { display: flex; align-items: center; gap: 10px; min-height: var(--row-min); padding: 10px var(--card-pad); color: var(--foreground); text-decoration: none; font-size: var(--fs-base); }
	.bodyrow:active { background: var(--muted); }
	.bodyrow .txt { flex: 1; }
	.bodyrow :global(.ico) { width: 20px; height: 20px; color: var(--icon); flex: none; }
	.bodyrow :global(.okc) { width: 18px; height: 18px; color: var(--success-ink); flex: none; }
	.bodyrow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.lockedrow .unlock { flex: none; color: var(--info-ink); font-weight: 600; }
	/* F3 b: Gewichtszeile einmal 1 s --success-soft (nur Deckkraft); D8 b nur Häkchen ohne Ring */
	.bodyrow { position: relative; }
	.bodyrow.flash::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--success-soft); pointer-events: none; opacity: 0; animation: w-flash 1s var(--ease-out) backwards; }
	.bodyrow > * { position: relative; }
	.okc-wrap { display: inline-grid; flex: none; }
	label { display: grid; gap: 4px; font-size: var(--fs-base); }
	@keyframes w-flash { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) {
		.bodyrow.flash::before { animation: none; }
	}
</style>
