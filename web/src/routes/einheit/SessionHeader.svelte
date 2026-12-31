<script>
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import * as hrm from '$lib/hr';
	import PhotoBackdrop from '$lib/PhotoBackdrop.svelte';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Heart from '@lucide/svelte/icons/heart';
	import HeartOff from '@lucide/svelte/icons/heart-off';
	import X from '@lucide/svelte/icons/x';
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import { routineLabel } from '$lib/routineName.js';
	import { net } from '$lib/net.svelte.js';
	import { isWork } from '$lib/sets';
	import { live } from '$lib/live.svelte.js';
	import { progressText } from '$lib/progress';
	import { plannedDevice } from '$lib/photoTurn';
	import { useSession } from './context.js';

	// Kopfzeile der Einheit: Name der Routine, „Kein Netz“, Puls, Zeit mit Pause/Fortsetzen, ✕ und der Fortschrittsbalken.
	// Zustand und Abläufe kommen aus der Seite (context.js).
	const e = useSession();
	const { ZONE_LABEL, photoTurnNow, askEnd, dropped, fmt, setCount, setsOf, toggleClock } = e;
	const s = $derived(live.s);
	const plan = $derived(e.plan);
	const blocks = $derived(e.blocks);
	const cur = $derived(e.cur);
	const stepIdx = $derived(e.stepIdx);
	const previewStep = $derived(e.previewStep);
	const prog = $derived(e.prog);
	const elapsed = $derived(e.elapsed);
	const band = $derived(e.band);
	const compact = $derived(e.compact);
	const hr = $derived(e.hr);
	const hrError = $derived(e.hrError);
	const liveBpm = $derived(e.liveBpm);
	const liveZone = $derived(e.liveZone);

	let netOpen = $state(false); // Blase an „Kein Netz“ (L-E02)
	const curSplit = $derived.by(() => {
		if (!s || !cur || cur.kind !== 'sets') return { n: 0, d: 0 };
		const its = cur.items.filter((it) => it.type === 'sets' && !dropped(it));
		const n = its.reduce((a, it) => a + setCount(it), 0);
		const d = its.reduce((a, it) => a + Math.min(setCount(it), setsOf(it).filter(isWork).length), 0);
		return { n, d };
	});
	const beltProblem = $derived(!liveBpm && (!!hrError || hrm.beltStatus(hr.state).tone === 'problem'));
	const headPhoto = $derived(band === 'off' && !!s && !s.ended && stepIdx === 0 && !previewStep);
</script>

<!-- Ruhige Kopfzeile (18. 12. 2026, Lukas): Name klein, Zeit mit Pause/Fortsetzen, ✕ öffnet Beenden, Zum Start und Verwerfen;
     Fortschritt nur als Balken, „gekürzt“ in der Übersicht -->
<header class="bar" class:compact class:photohead={headPhoto}>
	{#if headPhoto}
		<!-- Lukas 19. 12. 2026: fehlt auf Schritt 1 der Platz für den Fotostreifen, liegt das Foto hinter der Kopfzeile -->
		<span class="headphoto" data-testid="head-photo"><PhotoBackdrop kind={plan.kind === 'ausdauer' ? 'ausdauer' : 'kraft'} turn={photoTurnNow} device={plannedDevice(blocks)} height="100%" /></span>
	{/if}
	<div class="ttl"><h1 class="rn">{routineLabel(plan.name)}</h1>{#if !s.ended && !s.clock.since}<span class="halt" data-testid="clock-paused">Zeit pausiert</span>{/if}</div>
	<div class="hbtns">
		{#if !net.online}<button class="hpill netoff" aria-expanded={netOpen} aria-controls="netbub" aria-label="Kein Netz" onclick={() => (netOpen = !netOpen)}><WifiOff aria-hidden="true" /></button>{/if}
		{#if s.hr}<button class="hpill hrv" data-z={liveZone} data-belt={hr.state || 'pending'} class:problem={beltProblem} onclick={() => (e.beltOpen = true)} aria-haspopup="dialog" aria-label={liveBpm ? `${liveBpm} – Puls vom Gurt${liveZone ? `, ${ZONE_LABEL[liveZone]}` : ''}` : beltProblem ? `Gurt? – Pulsgurt verbinden: ${hrError ? 'Aufzeichnung startet nicht' : hrm.beltStatus(hr.state).text}` : `– Kein Puls: ${hrm.beltStatus(hr.state).text}, Pulsgurt`}>{#if liveBpm}<Heart aria-hidden="true" />{liveBpm}{:else}<HeartOff class="hr-off" aria-hidden="true" />{beltProblem ? 'Gurt?' : '–'}{/if}</button>{/if}
		{#if s.ended}
			<button class="clock" onclick={() => (e.menu = 'menu')} aria-haspopup="dialog" aria-label="{fmt(elapsed)} – Steuerung öffnen"><span class="num">{fmt(elapsed)}</span><Ellipsis class="ic" aria-hidden="true" /></button>
		{:else}
			<button class="clock" class:paused={!s.clock.since} onclick={toggleClock} aria-label="{fmt(elapsed)} – {s.clock.since ? 'Zeit pausieren' : 'Zeit läuft nicht, fortsetzen'}">{#if s.clock.since}<Pause class="ic" aria-hidden="true" />{:else}<Play class="ic" aria-hidden="true" />{/if}<span class="num">{fmt(elapsed)}</span></button>
			<button class="xbtn" onclick={askEnd} aria-haspopup="dialog" aria-label="Beenden"><X aria-hidden="true" /></button>
		{/if}
	</div>
	{#if netOpen && !net.online}<p class="tl-bubble netbub" id="netbub">Sätze sind sicher gespeichert. Das Pausenende meldet sich nur bei offener App, andere Geräte sehen den Stand später.</p>{/if}
	<div class="prog" role="progressbar" aria-label="Fortschritt der Einheit" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(prog.pct * 100)} aria-valuetext="{Math.round(prog.pct * 100)}&nbsp;%, {progressText(prog)}, {prog.done} von {prog.total} Schritten erledigt">
		{#each prog.steps as p, i (p.id)}
			{#if !p.skipped}<span class="seg" data-seg={p.id} class:cur={i === stepIdx && !s.ended} class:split={i === stepIdx && !s.ended && curSplit.n > 1} class:full={p.done} style:flex-grow={p.weight}>{#if i === stepIdx && !s.ended && curSplit.n > 1}{#each Array(curSplit.n) as _, k (k)}<b class="sk" class:on={k < curSplit.d}></b>{/each}{:else}<i style:transform="scaleX({p.frac})"></i>{/if}</span>{/if}
		{/each}
	</div>
</header>

<style>
	.bar {
		position: sticky; top: 0; z-index: 5; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 10px; align-items: center;
		padding: calc(8px + var(--veil-pad) + env(safe-area-inset-top)) 16px 10px; margin-top: calc(-1 * env(safe-area-inset-top));
		background: color-mix(in srgb, var(--background) 88%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--border);
	}
	.ttl { position: relative; display: grid; line-height: 1.25; }
	.ttl { min-width: 0; }
	/* Routinenname klein und gedämpft (ruhiger Kopf 18. 12. 2026), einzeilig mit Auslassung (E-027, er dient nur der Orientierung; Vorrang haben Puls, Zeit und ✕); Anzeigename
	   nach M-13 („· Kraft“ statt „· Krafttag“), damit er neben „Kein Netz“, Zeit und ✕ bei 360/390 px in eine Zeile passt */
	.ttl .rn { margin: 0; font: 600 var(--fs-lg)/1.2 var(--font-sans); color: var(--muted-foreground); text-transform: none; letter-spacing: normal; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.ttl .halt { font: 700 var(--fs-sm)/1.2 var(--font-sans); color: var(--primary-ink); white-space: nowrap; }
	@media (max-width: 380px) {
		.bar { padding-inline: 12px; column-gap: 6px; }
		.hbtns { gap: 4px; }
		.clock { padding: 0 10px; }
		.ttl .rn { font-size: var(--fs-base); }
	}
	/* Kopf als Reihe runder Flächen: Kein Netz, Puls, Zeit, ✕ (alle 44 px) */
	.hpill { display: inline-flex; align-items: center; justify-content: center; gap: 4px; flex: none; min-height: 44px; min-width: 44px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--muted); color: var(--foreground); font: 700 var(--fs-lg) var(--font-sans); font-variant-numeric: tabular-nums; }
	.netoff { color: var(--muted-foreground); }
	.netoff :global(svg) { width: 18px; height: 18px; }
	.xbtn { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--muted); color: var(--foreground); }
	.xbtn :global(svg) { width: 22px; height: 22px; }
	.netbub { grid-column: 1 / -1; margin: 0; }
	.hbtns { display: flex; gap: 6px; align-items: center; }
	.bar.compact { padding-top: calc(4px + var(--veil-pad) + env(safe-area-inset-top)); padding-bottom: 6px; }
	.bar.compact .ttl .rn { font-size: var(--fs-base); }
	.hrv :global(svg) { width: 13px; height: 13px; margin-right: 2px; fill: currentColor; }
	.hrv :global(.hr-off) { fill: none; }
	/* Knopf mit 44 px Trefferfläche in der Unterzeile; die negativen Ränder halten die Zeilenhöhe. */
	.hrv { color: var(--muted-foreground); white-space: nowrap; gap: 2px; }
	.hrv.problem { color: var(--destructive-ink); }
	.hrv[data-z='z2'] { color: var(--zone-in); }
	.hrv[data-z='below'] { color: var(--zone-below); }
	.hrv[data-z='above'] { color: var(--zone-above); }
	.clock { gap: 6px; padding: 0 14px; background: var(--muted); color: var(--foreground); border: 1px solid var(--control-border); min-height: 44px; border-radius: 999px; }
	.clock .num { font: 700 var(--fs-2xl)/1 var(--font-sans); font-variant-numeric: tabular-nums; }
	.clock :global(.ic) { width: 16px; height: 16px; color: var(--muted-foreground); }
	/* Pausiert getönt statt gefüllt: die einzige gefüllte Fläche bleibt die Hauptaktion (UX-Prüfung E33) */
	.clock.paused { background: var(--primary-soft); border-color: var(--primary); color: var(--primary-ink, var(--foreground)); }
	.clock.paused :global(.ic) { color: inherit; }
	.bar.photohead { background: var(--background); overflow: hidden; }
	.bar.photohead > :global(*:not(.headphoto)) { position: relative; z-index: 1; }
	.headphoto { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
	.headphoto::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--background) 82%, transparent) 0%, color-mix(in srgb, var(--background) 45%, transparent) 70%, color-mix(in srgb, var(--background) 70%, transparent) 100%); }
	/* Fortschritt je Schritt: Segmente nach geschätzter Arbeitszeit breit, Füllung = erledigter Anteil. Die Spur hat
	   einen Rahmen in --control-border (≥ 3 : 1 gegen den Grund), sonst verschwinden offene Segmente im hellen Modus
	   (--muted auf --background ≈ 1,06 : 1); die Füllung deckt ihn. Das aktuelle Segment ist höher. */
	.prog { grid-column: 1 / -1; display: flex; align-items: center; gap: 3px; height: 10px; }
	/* Ohne overflow, damit das Leuchten (D5 c, tl-glow::after) sichtbar ist; die Füllung wächst über scaleX (M2) */
	.prog .seg { position: relative; flex: 1 1 0; min-width: 4px; height: 6px; background: var(--muted); box-shadow: inset 0 0 0 1px var(--control-border); border-radius: 3px; }
	.prog .seg.cur { height: 10px; border-radius: 4px; }
	.prog .seg i { display: block; height: 100%; border-radius: inherit; background: var(--primary); transform-origin: left center; transition: transform .3s var(--ease-out); }
	.prog .seg.full i { background: var(--success); }
	.prog .seg.split { display: flex; gap: 2px; background: none; box-shadow: none; }
	.prog .seg .sk { flex: 1; min-width: 3px; border-radius: 3px; background: var(--muted); box-shadow: inset 0 0 0 1.5px var(--primary); }
	.prog .seg .sk.on { background: var(--primary); }
	@media (min-width: 800px) {
		.bar { padding-inline: max(16px, calc(50% - 364px)); }
	}
	@media (prefers-reduced-motion: reduce) {
		.prog .seg i { transition: none; }
	}
</style>
