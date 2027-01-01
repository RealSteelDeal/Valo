<script>
	// Intervall-Timer (Lukas 1. 1. 2027): Belastung und Pause im Wechsel, reines Werkzeug ohne Einheit und ohne Soll. Läuft er,
	// füllt der Abschnitt den Bildschirm: Belastung in Farbe, Pause ruhig, die Zahl groß genug für ein Handy am Boden.
	// Beenden erst nach „Anhalten“, damit ein Streifen über den Bildschirm nichts abbricht. Rechnen und Merken in interval.js.
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import PhotoBackdrop from '$lib/PhotoBackdrop.svelte';
	import { backOf } from '$lib/backTarget.js';
	import { clock, crossed } from '$lib/countdown.js';
	import { beep, endFresh, say, soundEnabled, unlockAudio } from '$lib/sound.js';
	import { haptic } from '$lib/haptic.js';
	import { keepAwake } from '$lib/wakeLock.js';
	import { play, reducedMotion, EASE_OUT } from '$lib/motion.js';
	import {
		KIND_LABEL, LIMITS, durText, intervalSpeech, pauseRun, ranSec, readInterval, resumeRun, segments, startRun, stateAt, stepInterval, totalSec, writeInterval
	} from '$lib/interval.js';
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';

	const saved = readInterval();
	let cfg = $state(saved.cfg);
	let run = $state(saved.run);
	let now = $state(Date.now());
	let back = $state(backOf('', 'start'));
	let numEl = $state(null);
	let goEl = $state(null);
	let startEl = $state(null);
	let soundOn = $state(true);

	const list = $derived(segments(cfg));
	const st = $derived(run ? stateAt(list, ranSec(run, now)) : null);
	const mode = $derived(!st ? 'setup' : st.done ? 'done' : run.since == null ? 'paused' : 'running');
	const ROWS = [['work', 'Belastung'], ['rest', 'Pause'], ['rounds', 'Runden']];
	const show = (key) => (key === 'rounds' ? String(cfg.rounds) : durText(cfg[key]));
	const nextText = $derived(!st?.seg ? '' : st.next ? `Danach: ${KIND_LABEL[st.next.kind]} ${durText(st.next.sec)}` : 'Danach: geschafft');

	const save = () => writeInterval($state.snapshot(cfg), $state.snapshot(run));
	function change(key, dir) {
		cfg[key] = stepInterval(key, cfg[key], dir);
		save();
	}
	function setRun(next) {
		now = Date.now();
		run = next;
		clearTimeout(talk);
		save();
	}
	// Zurück zum Einstellen: Der gedrückte Knopf ist weg, der Fokus geht auf „Starten“
	function reset() {
		setRun(null);
		tick().then(() => startEl?.focus({ preventScroll: true }));
	}
	function start() {
		unlockAudio();
		prevI = 0;
		prevLeft = null;
		setRun(startRun(Date.now()));
	}
	// Doppeltipp auf „Starten“: „Anhalten“ erscheint an derselben Stelle
	const toggle = () => { if (run.since != null && Date.now() - run.since < 600) return; unlockAudio(); setRun(run.since == null ? resumeRun(run, Date.now()) : pauseRun(run, Date.now())); };

	// Signale: letzte 3 s je ein Ton (Schalter „Vorwarnung“), am Wechsel der Ton vom Pausenende; war JS ausgesetzt, still
	let prevI = untrack(() => st?.i ?? 0);
	let prevLeft = null;
	let talk; // Ansage erst nach dem Ton, wie in der Einheit
	function step() {
		now = Date.now();
		if (!run || run.since == null) return;
		const s = st;
		if (s.i !== prevI) {
			if (endFresh(s.late)) {
				beep('end');
				haptic(s.done || s.seg.kind === 'work' ? 'success' : 'medium');
				const text = intervalSpeech(s, cfg.rounds);
				talk = setTimeout(() => say(text), soundEnabled() ? 450 : 0);
			}
			prevLeft = null;
			prevI = s.i;
			if (s.done) { save(); return; }
		}
		const marks = crossed([3, 2, 1], prevLeft, s.left);
		if (marks.length) {
			beep('warn');
			if (numEl && !reducedMotion()) play(numEl, [{ transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 400, easing: EASE_OUT });
		}
		prevLeft = s.left;
	}

	$effect(() => { if (mode === 'running') return keepAwake(); });
	// Der gedrückte Knopf verschwindet beim Wechsel der Ansicht: Fokus auf die neue Hauptaktion
	$effect(() => { if (mode === 'running' || mode === 'done') goEl?.focus({ preventScroll: true }); });

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		back = backOf(location.search, 'start');
		soundOn = soundEnabled();
		const iv = setInterval(step, 200);
		// Nach einem Neuladen läuft er weiter, iOS gibt den Ton erst mit einer Berührung frei: jeder Tipp entsperrt
		addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
		return () => {
			clearInterval(iv);
			clearTimeout(talk);
			removeEventListener('pointerdown', unlockAudio, { capture: true });
			// Anderswo in der App gäbe es kein Signal: verlassen hält an, zurück steht „Fortsetzen“
			if (run?.since != null && !st.done) writeInterval($state.snapshot(cfg), pauseRun(run, Date.now()));
			else if (st?.done) writeInterval($state.snapshot(cfg), null);
		};
	});
</script>

{#if mode === 'setup'}
	<main class="setup">
		<PageHeader title="Intervall-Timer" back={back.href} backText={back.text} sub="Belastung und Pause im Wechsel" />
		<div class="photo"><PhotoBackdrop kind="ausdauer" height="100%" /></div>
		<div class="card rows">
			{#each ROWS as [key, label] (key)}
				<div class="row" role="group" aria-label={label}>
					<span class="lbl">{label}</span>
					<button type="button" class="st" aria-label="{label} weniger" disabled={cfg[key] <= LIMITS[key][0]} onclick={() => change(key, -1)}><Minus aria-hidden="true" /></button>
					<output class="val" aria-live="polite" data-testid="iv-{key}">{show(key)}</output>
					<button type="button" class="st" aria-label="{label} mehr" disabled={cfg[key] >= LIMITS[key][1]} onclick={() => change(key, 1)}><Plus aria-hidden="true" /></button>
				</div>
			{/each}
		</div>
		<p class="sum" data-testid="iv-total">Gesamt <b>{durText(totalSec(cfg))}</b></p>
		<p class="mute note">Nur ein Timer: Er speichert keine Einheit. {#if soundOn}Lass die App offen: Bei gesperrtem Bildschirm oder stummem Handy kommt kein Ton.{:else}Der Ton ist aus, <a href="/einstellungen/studio">Ton einschalten</a>.{/if}</p>
	</main>
	<ActionBar><button class="primary go" bind:this={startEl} onclick={start}><Play aria-hidden="true" />Starten</button></ActionBar>
{:else}
	<main class="run" data-kind={mode === 'done' ? 'done' : st.seg.kind} data-mode={mode}>
		<h1 class="sr-only">Intervall-Timer</h1>
		{#if mode === 'done'}
			<div class="mid">
				<Check class="ok" strokeWidth={3} aria-hidden="true" />
				<p class="kind" role="status">Geschafft</p>
				<p class="next">{cfg.rounds} {cfg.rounds === 1 ? 'Runde' : 'Runden'} in {durText(totalSec(cfg))}</p>
			</div>
			<div class="acts">
				<button class="main" bind:this={goEl} onclick={reset}>Fertig</button>
				<button class="side" onclick={start}>Noch einmal</button>
			</div>
		{:else}
			<p class="round">Runde {st.seg.round} von {cfg.rounds}</p>
			<div class="mid">
				<p class="kind" role="status">{mode === 'paused' ? 'Angehalten' : KIND_LABEL[st.seg.kind]}</p>
				<p class="num" bind:this={numEl} data-len={clock(st.left).length} role="timer" aria-label="Restzeit {clock(st.left)}">{clock(st.left)}</p>
				<p class="next">{nextText}</p>
			</div>
			<div class="bar" aria-hidden="true">
				{#each list as seg, i (i)}{#if seg.kind !== 'ready'}<i data-seg={seg.kind} style:flex-grow={seg.sec}><b style:transform="scaleX({i < st.i ? 1 : i > st.i ? 0 : 1 - st.left / seg.sec})"></b></i>{/if}{/each}
			</div>
			<div class="acts">
				<button class="main" bind:this={goEl} onclick={toggle}>{#if mode === 'paused'}<Play aria-hidden="true" />Fortsetzen{:else}<Pause aria-hidden="true" />Anhalten{/if}</button>
				{#if mode === 'paused'}<button class="side" onclick={reset}>Timer beenden</button>{/if}
			</div>
		{/if}
	</main>
{/if}

<style>
	.setup { padding-bottom: calc(110px + env(safe-area-inset-bottom)); }
	.photo { position: relative; height: clamp(96px, 22vh, 190px); margin-top: 12px; border-radius: var(--card-radius) var(--card-radius) 0 0; overflow: hidden; }
	.rows { position: relative; margin-top: -20px; padding-block: 4px; }
	.row { display: grid; grid-template-columns: minmax(0, 1fr) 52px 92px 52px; align-items: center; gap: 4px; min-height: 72px; }
	.row + .row { border-top: 1px solid var(--border); }
	.lbl { font-size: var(--fs-xl); font-weight: 600; }
	.val { text-align: center; font: 700 var(--fs-3xl)/1 var(--font-sans); font-variant-numeric: tabular-nums; white-space: nowrap; }
	.st { width: 52px; height: 52px; padding: 0; display: grid; place-items: center; border: 0; border-radius: var(--radius-control); background: var(--muted); }
	.st :global(svg) { width: 22px; height: 22px; }
	.sum { margin: 16px 0 0; font-size: var(--fs-xl); }
	.go { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
	.note { margin: 6px 0 0; font-size: var(--fs-md); }

	.run {
		--run-ink: var(--foreground); --run-ground: var(--background);
		position: fixed; inset: 0 0 0 var(--nav-w, 0px); z-index: 30; max-width: none; margin: 0; display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto; gap: 16px;
		padding: calc(20px + env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
		background: var(--run-ground); color: var(--run-ink); text-align: center; -webkit-user-select: none; user-select: none;
	}
	.run[data-kind='work'] { --run-ground: var(--count-1); --run-ink: var(--count-1-on); }
	.run[data-kind='done'] { --run-ground: var(--count-3); --run-ink: var(--count-3-on); grid-template-rows: minmax(0, 1fr) auto; }
	.run p { margin: 0; }
	.round { font-size: var(--fs-3xl); font-weight: 700; font-variant-numeric: tabular-nums; }
	.mid { display: grid; align-content: center; justify-items: center; gap: 12px; min-width: 0; }
	.mid :global(.ok) { width: 72px; height: 72px; }
	.kind { font: 800 var(--num-lg)/1.1 var(--font-display); text-transform: var(--card-title-case); }
	.num { font: var(--num-weight) min(38vw, 30vh)/0.95 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; }
	.num[data-len='5'] { font-size: min(29vw, 30vh); }
	.next { font-size: var(--fs-3xl); font-weight: 600; }
	.bar { display: flex; gap: 3px; width: 100%; max-width: 520px; justify-self: center; }
	.bar i { flex: 1 1 0; min-width: 2px; height: 8px; border-radius: 4px; overflow: hidden; background: color-mix(in oklab, var(--run-ink) 24%, transparent); }
	.bar i[data-seg='rest'] { height: 4px; align-self: center; }
	.bar b { display: block; height: 100%; background: var(--run-ink); transform-origin: left; }
	.acts { display: grid; gap: 10px; width: 100%; max-width: 520px; justify-self: center; }
	.acts button { min-height: 56px; gap: 10px; border-radius: var(--radius-control); font: 700 var(--fs-2xl)/1.2 var(--font-sans); background-image: none !important; box-shadow: none; }
	.acts button :global(svg) { width: 22px; height: 22px; }
	.acts .main { border: 0; background-color: var(--run-ink); color: var(--run-ground); }
	.acts .side { border: 2px solid var(--run-ink); background-color: transparent; color: var(--run-ink); }
	/* Querformat am Handy: Knöpfe nebeneinander, alles enger */
	@media (max-height: 480px) {
		.run { gap: 8px; padding-top: calc(10px + env(safe-area-inset-top)); padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
		.mid { gap: 4px; }
		.acts { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
	}
	.acts button:focus-visible { outline: 3px solid var(--run-ink); outline-offset: 3px; }
</style>
