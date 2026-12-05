<script>
	import { onMount } from 'svelte';
	import { readOutbox, onOutbox } from './outbox.js';
	import { recordText } from './summary.js';
	import TipCard from './TipCard.svelte';
	import { pickTips, readTipContext, shoulderRise } from './tips.js';
	import { celebrationAllowed, countUp, reducedMotion } from './motion.js';
	import { canFetchHealth, importInfo, nearbyText, NO_HR_TEXT } from './hrImport.js';
	import HealthHrButton from './HealthHrButton.svelte';

	let { sum } = $props();
	let outbox = $state(readOutbox());
	const waiting = $derived(!!sum && outbox.some((o) => o.client_id === sum.client_id));
	const records = sum?.records?.filter((r) => r.type !== 'first') ?? [];
	const firsts = sum?.records?.filter((r) => r.type === 'first') ?? [];
	const fmt = (v) => Math.round(v).toLocaleString('de-AT');
	const count = (node, to) => (celebrate ? countUp(node, { to, ms: 700, delay: 150, format: fmt }) : {});
	const date = sum ? new Date(sum.started).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }) : '';

	// Puls aus Apple Health (Web-App ohne Gurt): Die Kachel bleibt beim Stand des Speicherns, die Zeile darunter
	// zeigt nach dem Abholen, was angekommen ist – Anzahl und Abstand verraten, ob Polar Flow dicht genug schreibt.
	const healthOk = !!sum && !sum.hr && canFetchHealth();
	const hrSession = sum ? { started: sum.started, duration_min: sum.duration_min } : null;
	let hrNote = $state('');
	function hrResult(list) {
		if (!list) { hrNote = 'Abholen hat nicht geklappt – später erneut versuchen.'; return; }
		const mine = (state) => list.find((r) => r.target?.ref === sum.client_id && r.state === state);
		const done = mine('applied');
		hrNote = done ? `Puls aus Apple Health übernommen: Ø ${done.hr.avg} · max ${done.hr.max} – ${importInfo(done.info)}`
			: mine('busy') ? 'Wird gerade hochgeladen – gleich noch einmal versuchen.'
			: nearbyText(list, hrSession) || NO_HR_TEXT;
	}

	let tip = $state(null); // einmal beim Öffnen gewählt
	// C1 c: Kacheln erscheinen gestaffelt (50 ms), der Haken zeichnet sich, Zahlen zählen 700 ms hoch (Screenreader lesen
	// sofort den Endwert). Mit Schulterwert ab 4 oder steigendem Schulterwert (Prinzip 12) ohne Feier: nur gestaffelt,
	// Haken und Zahlen stehen. Keine Haptik. Reduziert: alles steht.
	let celebrate = $state(false);
	const still = reducedMotion();
	onMount(() => {
		if (sum) {
			const ctx = readTipContext(new Date());
			tip = pickTips(ctx, 'summary')[0] || null;
			celebrate = !still && celebrationAllowed({ shoulder: sum.shoulder, shoulderRise: !!shoulderRise(ctx.entries) });
		}
		return onOutbox((items) => (outbox = items));
	});
	import Check from '@lucide/svelte/icons/check';
	import Trophy from '@lucide/svelte/icons/trophy';
	import CloudCheck from '@lucide/svelte/icons/cloud-check';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Sparkles from '@lucide/svelte/icons/sparkles';
</script>

{#if sum}
	<main class="done" class:stagger={!still} class:celebrate>
		<div class="check" aria-hidden="true">{#key celebrate}<Check strokeWidth={3} class={celebrate ? "tl-draw" : ''} />{/key}</div>
		<h1>Einheit gespeichert</h1>
		<p class="mute sub">{sum.name} · {date}</p>
		{#if sum.budget}<p class="mute sub cut">Gekürzt auf {sum.budget.minutes} min (geplant ca. {sum.budget.from} min)</p>{/if}
		<p class="up" class:wait={waiting} role="status">{#if waiting}<CloudUpload aria-hidden="true" />Wird hochgeladen, sobald Netz da ist{:else}<CloudCheck aria-hidden="true" />Hochgeladen{/if}</p>

		<section class="tiles" aria-label="Kennzahlen">
			<div><span class="k">Dauer</span><b>{#key celebrate}<span use:count={sum.duration_min}>{sum.duration_min}</span>{/key}<small>&nbsp;min</small></b></div>
			{#if sum.kind === 'kraft' || sum.sets}<div><span class="k">Sätze</span><b>{#key celebrate}<span use:count={sum.sets}>{sum.sets}</span>{/key}<small>/{sum.setsPlanned}</small></b></div>{/if}
			{#if sum.zone2}<div><span class="k">Zone 2</span><b>{#key celebrate}<span use:count={Math.round(sum.zone2)}>{fmt(sum.zone2)}</span>{/key}<small>&nbsp;min</small></b></div>{/if}
			{#if sum.kcal}<div><span class="k">Aktiv</span><b>≈ {fmt(sum.kcal)}<small>&nbsp;kcal</small></b></div>{/if}
			{#if sum.hr}<div><span class="k">Puls</span><b>{sum.hr.avg}<small>&nbsp;Ø · max {sum.hr.max}</small></b></div>{/if}
		</section>
		{#if healthOk}
			<HealthHrButton session={hrSession} onresult={hrResult} />
			{#if hrNote}<p class="hrnote" role="status">{hrNote}</p>{/if}
		{/if}

		{#if records.length}
			<section class="card recs">
				<h2><Trophy class="ti" aria-hidden="true" />Neue Bestwerte</h2>
				<ul>
					{#each records as r (r.key)}
						<li><b>{r.name}</b><span>{recordText(r)}</span></li>
					{/each}
				</ul>
			</section>
		{/if}
		<TipCard {tip} compact />
		{#if firsts.length}
			<section class="card recs first">
				<h2><Sparkles class="ti" aria-hidden="true" />Zum ersten Mal</h2>
				<ul>
					{#each firsts as r (r.key)}
						<li><b>{r.name}</b><span>{recordText(r)}</span></li>
					{/each}
				</ul>
			</section>
		{/if}

		<a class="btn primary go" href="/">Fertig</a>
		<a class="btn go" href="/einheiten/">Alle Einheiten</a>
	</main>
{/if}

<style>
	.done { text-align: center; display: grid; gap: 12px; padding-top: 32px; }
	.check { width: 72px; height: 72px; margin: 0 auto; border-radius: 50%; display: grid; place-items: center; font-size: 36px; font-weight: 700; color: var(--on-success); background: var(--success); box-shadow: 0 0 0 8px color-mix(in oklch, var(--success) 20%, transparent); }
	.check :global(svg) { width: 38px; height: 38px; }
	:global(.ti) { width: 22px; height: 22px; color: var(--icon); vertical-align: -3px; margin-right: 6px; }
	.sub { margin: -6px 0 0; font-size: 15px; }
	.cut { margin-top: -10px; }
	.up { margin: 0; font-size: 14px; font-weight: 600; color: var(--success-ink); display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
	.up :global(svg) { width: 18px; height: 18px; }
	.up.wait { color: var(--info-ink); }
	.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 8px; margin-top: 8px; }
	.tiles div { background: var(--card); border: 1px solid var(--line); border-radius: var(--card-radius); padding: 12px 8px; display: grid; gap: 4px; }
	.k { font-size: 12px; font-weight: 600; color: var(--mute); text-transform: uppercase; letter-spacing: .05em; }
	.tiles b { font: 700 var(--num-md)/1 var(--disp); font-variant-numeric: tabular-nums; }
	.tiles small { font: 500 13px var(--font-sans); color: var(--mute); }
	.recs { text-align: left; display: grid; gap: 8px; }
	.recs h2 { font-size: 22px; }
	.recs ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.recs li { display: grid; }
	.recs li span { font-size: 14px; color: var(--mute); }
	.first h2 { font-size: 18px; }
	.first :global(.ti) { width: 18px; height: 18px; color: var(--mute); }
	.go { width: 100%; min-height: 52px; font-size: 17px; }
	.hrnote { margin: 0; font-size: 14px; text-align: left; }
	.go.primary { margin-top: 8px; }
	/* C1 c */
	.stagger > :global(*) { animation: tl-rise 320ms var(--ease-out) both; --rise-from: 8px; }
	.stagger > :global(:nth-child(2)) { animation-delay: 50ms; }
	.stagger > :global(:nth-child(3)) { animation-delay: 100ms; }
	.stagger > :global(:nth-child(4)) { animation-delay: 150ms; }
	.stagger > :global(:nth-child(5)) { animation-delay: 200ms; }
	.stagger > :global(:nth-child(n + 6)) { animation-delay: 250ms; }
	.celebrate .check { animation: check-pop 420ms var(--ease-spring) both; }
	.celebrate .check :global(.tl-draw) { --draw-delay: 180ms; }
	@keyframes check-pop { from { transform: scale(0.6); opacity: 0; } }
	.tiles b span { font-variant-numeric: tabular-nums; }
</style>
