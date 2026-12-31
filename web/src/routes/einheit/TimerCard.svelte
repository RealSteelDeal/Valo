<script>
	import Target from '@lucide/svelte/icons/target';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import Check from '@lucide/svelte/icons/check';
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import { briskHintField, briskHint, BRISK_MEASURE } from '$lib/brisk';
	import { live, persist, timerLeft } from '$lib/live.svelte.js';
	import { activityFields, splitFields, extraOpen, moreLabel, detailLabel, ROWING_HINT } from '$lib/cardio';
	import { clock, ASK_MORE_SEC } from '$lib/countdown';
	import { MAX_SECONDS, phaseOf } from '$lib/sections';
	import { useSession } from './context.js';
	import DevicePick from './DevicePick.svelte';
	import LastBox from './LastBox.svelte';

	// Karte eines Ausdauer-Teils (Aufwärmen, Ausdauer, Cool-down) am Schritt: Gerätewahl, Ring mit Start/Pause,
	// Hinweise zur Überzeit, Dauer anpassen und die Gerätewerte. Zustand und Abläufe kommen aus der Seite (context.js).
	let { it } = $props();
	const e = useSession();
	const { actsOpen, durOpen, moreOpen, adjustDur, askMore, goalFor, hintShown, hintTimer, isDone, outdoorItem, overSec, pick, ranSec, secOf, sectionLabel, stageOf, suggestionFor, timer, toggleCheck, toggleTimer, zone2Block } = e;
	const s = $derived(live.s);
	const now = $derived(e.now);
	const restOn = $derived(e.restOn);
	const left = $derived(timerLeft(timer(it), now));
	const mins = $derived(Math.round(secOf(it) / 60));
	const over = $derived(overSec(it));
	const done = $derived(Math.min(1, Math.max(0, 1 - left / secOf(it))));
	const atMax = $derived(!timer(it).since && left <= 0 && ranSec(it) >= MAX_SECONDS);
	const stage = $derived(stageOf(it, left));
	const part = $derived(s.fin.parts?.[it.id]);
	const open = $derived(!!part?.device && extraOpen(part.device, part, moreOpen[it.id]));
	const sug = $derived(!part?.device || timer(it).since ? null : suggestionFor(part, activityFields(part.device)));
	// Ohne Gerät (Kacheln darüber), mit allen sechs Werten und vor dem ersten Start mit „Letztes Mal“ braucht die Karte den
	// Platz: kleinerer Ring. Nach dem Start zählt „Letztes Mal“ nicht mehr, sonst springt der Ring bei jeder Pause.
	// Sechs Werte (`beside`): START rückt neben den Ring, damit „Weniger Werte“ unter den Feldern Platz hat (30. 12. 2026)
	const full = $derived(!!part && (!part.device || open || (!!sug && left >= secOf(it))));
	// von Hand erledigt: Der Ring zeigt die Minuten, die zählen, nicht mehr die Restzeit (E-023)
	const noTimer = $derived(!!s.checks[it.id] && left > 0 && !timer(it).since);
	const ran = $derived(noTimer ? Math.round(ranSec(it) / 60) : 0);
	const hint = $derived(hintTimer(it) ? hintShown(it, left, over) : null);
</script>

{#if s.fin.parts?.[it.id]}
	{@const p = s.fin.parts[it.id]}
	{@const label = sectionLabel(it.id)}
	{#if !p.device || actsOpen[it.id]}
		<!-- Ruhige Einheit (18. 12. 2026): ohne Gerät gleich die Kacheln mit Bild auf der Karte, „Gerät ändern“ öffnet sie wieder -->
		{#if !p.device}<p class="askdev" id="askdev-{it.id}">{outdoorItem(it) ? 'Welche Aktivität?' : 'Welches Gerät?'}</p>{/if}
		<DevicePick thumbs {label} preset={it.cardio?.activity} value={p.device} onpick={(key) => pick(it.id, key)} />
	{/if}
{/if}
<!-- Überzeit (Lukas 19. 12. 2026): keine Box „Zeit um · weiter mit …“ mehr; „Geschafft“ steht im Ring, das Ziel im Panel („Gleich: …“) -->
<!-- Countdown-Hinweise (Lukas 18. 12. 2026): Platz reserviert, sobald der Timer gestartet ist, damit der Ring nicht springt; vor dem Start nicht, sonst rutscht START aus dem ersten Blick -->
{#if hintTimer(it) && (timer(it).since || left < secOf(it))}
	<div class="cdslot" class:over={full} data-hints={it.id} role="status">
		{#if hint}
			{#key hint.n}
				<div class="cdhint" data-spot={hint.spot} style:--hb="var(--count-{stage || 3})" style:--hon="var(--count-{stage || 3}-on)">
					<span class="big" aria-hidden="true">{#if hint.spot === 'done'}<Check strokeWidth={3} />{:else}{hint.big}{/if}</span>
					<span class="htx"><b>{hint.title}</b>{#if hint.sub}<small>{hint.sub}</small>{/if}</span>
				</div>
			{/key}
		{/if}
	</div>
{/if}
<div class="timer" data-timer={it.id} data-zone2={phaseOf(it) === 'ausdauer'} class:full class:beside={open} class:running={!!timer(it).since}>
	<div class="dial" data-stage={noTimer ? null : stage} style:--rc={stage && !noTimer ? `var(--count-${stage})` : left <= 0 || noTimer ? 'var(--count-3)' : null}>
		<!-- c5 (28. 12. 2026): der Ring füllt sich mit der Zeit; Stufen von 0,5 %, damit nicht jeder Takt neu zeichnet -->
		<span class="level" aria-hidden="true"><i style:transform="translateY({noTimer ? 0 : 100 - Math.round(done * 200) / 2}%)"></i></span>
		<svg viewBox="0 0 120 120" aria-hidden="true">
			<circle class="track" cx="60" cy="60" r="54" />
			<circle class="fill" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="{noTimer ? 100 : Math.min(100, (1 - left / secOf(it)) * 100)} 100" />
		</svg>
		{#if noTimer}
			<!-- „Ohne Timer erledigt“ steht im Ring, nicht mehr als Zeile unter „Start“ (E-023) -->
			<span class="donec"><Check strokeWidth={3} aria-hidden="true" />{ran || mins}&nbsp;min</span>
			<span class="tot">{ran ? 'erledigt' : 'ohne Timer'}</span>
		{:else if left <= 0}
			<span class="donec"><Check strokeWidth={3} aria-hidden="true" />Geschafft</span>
			{#if over >= 1}<span class="otc" role="timer" aria-label="+{clock(over)} Überzeit">+{clock(over)} Überzeit</span>{:else}<span class="tot">{mins}&nbsp;min</span>{/if}
		{:else}
			<span class="tm" data-len={clock(left).length} role="timer" aria-label="Restzeit {clock(left)}" style:color={stage >= 2 ? `var(--count-${stage}-ink)` : null}>{clock(left)}</span>
			<span class="tot">von {mins}&nbsp;min</span>
		{/if}
		<!-- Dauer ändern erst nach einem Tipp auf den Ring (E8; ruhige Einheit 18. 12. 2026 ohne sichtbares „Anpassen“), nur solange der Timer steht (Lukas 18. 12. 2026) -->
		{#if !timer(it).since}<button class="of" aria-expanded={!!durOpen[it.id]} aria-label="Anpassen – Dauer {sectionLabel(it.id)}, {mins}&nbsp;min" onclick={() => (durOpen[it.id] = !durOpen[it.id])}><span class="sr-only">Anpassen</span></button>{/if}
	</div>
	<div class="tbtns">
		<button class={isDone(it) || restOn ? 'secondary go' : 'primary go'} disabled={atMax} aria-describedby={atMax ? `max-${it.id}` : undefined} onclick={() => { if (noTimer) toggleCheck(it); toggleTimer(it); }}>{#if timer(it).since}<Pause aria-hidden="true" />{:else}<Play aria-hidden="true" />{/if}{timer(it).since ? 'Pause' : noTimer && !ran ? 'Doch mit Timer' : left <= 0 ? 'Verlängern' : left < secOf(it) ? 'Fortsetzen' : 'Start'}</button>
	</div>
</div>
<!-- Nach 1 min Überzeit: noch etwas dazu? (Lukas 18. 12. 2026); „+5 min“ verlängert das Soll, „Fertig“ hakt ab -->
{#if over >= ASK_MORE_SEC && !atMax && timer(it).since}
	<div class="askmore" data-ask={it.id} role="group" aria-labelledby="ask-{it.id}">
		<p id="ask-{it.id}">Noch etwas dranhängen?</p>
		<div><button onclick={() => askMore(it)}>+5&nbsp;min</button><button onclick={(e) => toggleCheck(it, e)}>Fertig</button></div>
	</div>
{:else if over >= 1 && !atMax && timer(it).since}<p class="hintline overnote">Zeit zählt weiter. Pause stoppt sie, › geht weiter.</p>
{:else if over >= 60 && !atMax}<p class="hintline overnote" data-over={it.id}>{Math.round(ranSec(it) / 60)} statt {mins}&nbsp;min – im Abschluss kannst du das bestätigen.</p>{/if}
{#if atMax}<p class="hintline maxline" id="max-{it.id}">Höchstens {MAX_SECONDS / 60}&nbsp;min je Teil – die Zeit ist um.{#if zone2Block(it)}{' '}Für mehr Zeit: „Weiteres Gerät“ im Menü ⋯.{/if}</p>{/if}
{#if durOpen[it.id]}
	<div class="dur" role="group" aria-label="Dauer {sectionLabel(it.id)}">
		<button onclick={() => adjustDur(it, -5)} aria-label="−5: Dauer {sectionLabel(it.id)} 5 Minuten kürzer">−5</button>
		<button onclick={() => adjustDur(it, -1)} aria-label="−1: Dauer {sectionLabel(it.id)} 1 Minute kürzer">−1</button>
		<span class="dv"><b>{mins}</b> min</span>
		<button onclick={() => adjustDur(it, 1)} aria-label="+1: Dauer {sectionLabel(it.id)} 1 Minute länger">+1</button>
		<button onclick={() => adjustDur(it, 5)} aria-label="+5: Dauer {sectionLabel(it.id)} 5 Minuten länger">+5</button>
	</div>
{/if}
{#if s.fin.parts?.[it.id]}
	{@const p = s.fin.parts[it.id]}
	{@const label = sectionLabel(it.id)}
	{#if p.device === 'rudern'}<p class="hintline">{ROWING_HINT}</p>{/if}
	{@const cf = activityFields(p.device)}
	{@const goal = s.checks[it.id] ? '' : goalFor(it, p)}
	{#if goal}<p class="goalline" data-goal={it.id}><Target aria-hidden="true" /><span>Ziel heute: {goal}</span></p>{/if}
	{#if p.device}
		{#if sug}<LastBox {p} {sug} {label} id={it.id} />{/if}
		{#if overSec(it) >= 1}<p class="hintline">Jetzt Werte vom Gerät ablesen</p>{/if}
		<!-- 18. 12. 2026: immer Ø Puls und die zwei Hauptwerte des Geräts, die drei weiteren hinter „Weitere Werte (3)“ -->
		{@const split = splitFields(p.device, open)}
		<!-- Tippen hält die Felder offen: ein geleertes Feld klappt sie sonst unter dem Finger zu -->
		<div class="nums vals" id="nums-{it.id}" onfocusin={() => { if (open) moreOpen[it.id] = true; }}>
			<label class:due={overSec(it) >= 1 || !!s.checks[it.id]}><span>Ø Puls</span><input inputmode="numeric" bind:value={p.avg_hr} onchange={persist} aria-label="Ø Puls {label}" placeholder="/min" /></label>
			{#each split.shown as f (f)}
				<label><span>{detailLabel(f, p.device)}</span><input inputmode="decimal" bind:value={p[f]} onchange={persist} aria-label="{detailLabel(f, p.device)} {label}" /></label>
			{/each}
		</div>
		<!-- 30. 12. 2026 (Lukas): derselbe Knopf klappt wieder zu; Ausgefülltes geht nicht verloren, der Knopf nennt es -->
		{@const moreText = moreLabel(p.device, p, open)}
		<button class="tl-textbtn morevals" aria-expanded={open} aria-controls="nums-{it.id}" aria-label="{moreText}, {label}" onclick={() => (moreOpen[it.id] = !open)}>{#if open}<ChevronUp aria-hidden="true" />{:else}<ChevronDown aria-hidden="true" />{/if}<span>{moreText}</span></button>
		{@const hf = zone2Block(it) ? briskHintField(p.device) : null}
		<!-- Der Messwert für „doppelt“ steht bei Rad, Rudern und Crosstrainer unter „Weitere Werte“: der Hinweis klappt sie auf -->
		{#if hf && cf.includes(hf) && BRISK_MEASURE[p.device].every((f) => !Number(p[f]))}<p class="hintline brisk" data-brisk-hint={it.id}><span>{briskHint(p.device)}</span>{#if split.more.includes(hf)}<button class="tl-textbtn" aria-label="{detailLabel(hf, p.device)} eintragen: {label}" onclick={() => (moreOpen[it.id] = true)}>{detailLabel(hf, p.device)} eintragen</button>{/if}</p>{/if}
	{/if}
{/if}

<style>
	.dial { -webkit-user-select: none; user-select: none; }
	.hintline { margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-top: 6px; }
	/* Cardio-Werte (18. 12. 2026): drei Spalten (Ø Puls + zwei Hauptwerte), Beschriftung einzeilig; „Letztes Mal“ als Fläche */
	/* Abstand zählt ab der Kante der Taste darüber (Relief, --key-h) */
	.vals { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: calc(14px + var(--key-h)); }
	/* Beschriftung unter dem Feld wie bei den Reglern der Kraftkarte */
	.vals label > span { order: 2; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.vals label.due input { border-color: var(--primary); border-width: 2px; }
	.hintline.brisk { display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; }
	.hintline.brisk .tl-textbtn { min-height: 44px; padding: 0 4px; }
	.goalline { display: flex; align-items: center; gap: 6px; margin: 6px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--foreground); }
	.goalline :global(svg) { width: 16px; height: 16px; flex: none; color: var(--info-ink); }
	.nums label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.nums input { width: 100%; text-align: center; font-weight: 600; color: var(--foreground); }
	/* Ring wie im Wochendiagramm: Zone 2 in --chart-1, Aufwärmen, Cardio und Cool-down in --chart-2 (G) */
	.timer { display: grid; justify-items: center; gap: 14px; margin-top: 14px; --rc: var(--chart-2); }
	.timer[data-zone2='true'] { --rc: var(--chart-1); }
	/* Zifferblatt nach Bildschirmhöhe: am iPhone 12 haben Ring, sechs Werte und „Danach“ zusammen Platz */
	.dial { position: relative; width: clamp(148px, 19vh, 196px); aspect-ratio: 1; display: grid; place-content: center; justify-items: center; border-radius: 50%; }
	.timer.full { gap: 10px; margin-top: 10px; }
	.timer.full .dial { width: clamp(140px, 17vh, 196px); }
	.timer.beside { grid-template-columns: auto minmax(0, 1fr); align-items: center; column-gap: 16px; margin-top: 4px; }
	.timer.beside .dial { width: clamp(132px, 15.6vh, 180px); }
	.level { position: absolute; inset: 7px; border-radius: 50%; overflow: hidden; }
	.level i { position: absolute; inset: 0; background: linear-gradient(180deg, color-mix(in oklch, var(--rc) 18%, transparent), color-mix(in oklch, var(--rc) 10%, transparent)); transition: transform 600ms var(--ease-out); }
	.dial svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
	/* Ring 6 px, in der letzten Stufe 7,5 (Lukas 18. 12. 2026); Farbe und Stärke blenden 600 ms über (Stufen statt Verlauf) */
	.dial circle { fill: none; stroke-width: 6; }
	.dial[data-stage='3'] .fill { stroke-width: 7.5; }
	.dial .track { stroke: var(--muted); }
	/* Läuft der Timer, ändert sich der Ring je Takt nur um Bruchteile eines Pixels: ohne Transition nicht dauernd neu zeichnen. */
	.dial .fill { stroke: var(--rc); stroke-linecap: round; transition: stroke 600ms var(--ease-out), stroke-width 600ms var(--ease-out); }
	.timer:not(.running) .dial .fill { opacity: .6; transition: stroke-dasharray 300ms var(--ease-out), stroke 600ms var(--ease-out), stroke-width 600ms var(--ease-out); }
	/* Zahlen je Theme (R4): Schrift, Gewicht, Laufweite und Größe über --num-* */
	.tm { position: relative; font: var(--num-weight) var(--num-xl)/1 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; transition: color 600ms var(--ease-out); }
	/* Länge der Uhr: 5 Zeichen (10:00) und 7 (1:00:00) kleiner, damit sie im Ring bleiben */
	.tm[data-len='5'] { font-size: calc(var(--num-xl) * 0.85); }
	.tm[data-len='7'] { font-size: calc(var(--num-xl) * 0.65); }
	.timer.full .tm { font-size: calc(var(--num-xl) * 0.85); }
	.timer.full .tm[data-len='5'] { font-size: calc(var(--num-xl) * 0.75); }
	.timer.full .tm[data-len='7'] { font-size: calc(var(--num-xl) * 0.55); }
	.donec { position: relative; display: flex; align-items: center; gap: 6px; font: 800 var(--fs-3xl)/1.1 var(--font-display); color: var(--count-3-ink); }
	.donec :global(svg) { width: 22px; height: 22px; }
	.otc { position: relative; margin-top: 4px; font-size: var(--fs-md); font-weight: 600; color: var(--count-3-ink); font-variant-numeric: tabular-nums; }
	/* Ring neben START ist noch kleiner: Uhr, „Geschafft“ und Überzeit bleiben innerhalb des Bogens */
	.timer.beside .tm[data-len='5'] { font-size: calc(var(--num-xl) * 0.62); }
	.timer.beside .tm[data-len='7'] { font-size: calc(var(--num-xl) * 0.46); }
	.timer.beside .donec { font-size: var(--fs-base); gap: 4px; }
	.timer.beside .donec :global(svg) { width: 18px; height: 18px; }
	.timer.beside .otc { font-size: var(--fs-xs); }
	.cdslot { min-height: 68px; margin-top: 10px; display: grid; align-items: center; }
	/* Alle sechs Werte offen: kein eigener Platz, der Hinweis liegt für seine Dauer über dem Titel */
	.cdslot.over { position: relative; z-index: 2; height: 0; min-height: 0; margin-top: 0; align-content: end; }
	.cdhint { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: var(--radius-control); background: var(--muted); border-left: 4px solid var(--hb); animation: cdin 260ms var(--ease-out) backwards; }
	.cdhint .big { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--hb); color: var(--hon); font: 800 var(--fs-3xl)/1 var(--font-display); font-variant-numeric: tabular-nums; transition: background-color 600ms var(--ease-out); }
	.cdhint .big :global(svg) { width: 22px; height: 22px; }
	.cdhint .htx { display: grid; gap: 2px; min-width: 0; }
	.cdhint .htx b { font-size: var(--fs-lg); font-weight: 700; }
	.cdhint .htx small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.askmore { margin-top: 12px; padding: 12px; border-radius: var(--radius-control); background: var(--muted); display: grid; gap: 10px; }
	.askmore p { margin: 0; font-weight: 700; font-size: var(--fs-lg); }
	.askmore div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
	/* „Anpassen“ öffnet die Dauer-Knöpfe (E8): Textknopf mit 44 px Trefferfläche im Ring */
	.tot { position: relative; margin-top: 4px; font-size: var(--fs-md); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	/* Tipp auf den Ring öffnet die Dauer-Knöpfe (E8): der ganze Ring ist der Knopf, „Anpassen“ nur für Screenreader */
	.of { position: absolute; inset: 0; border-radius: 50%; background: transparent; border: 0; padding: 0; min-height: 0; }
	.of:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
	.askdev { margin: 8px 0 6px; font-weight: 600; }
	.tbtns { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; width: 100%; }
	.go { min-height: 52px; font-size: var(--fs-xl); gap: 8px; }
	.go :global(svg) { width: 20px; height: 20px; }
	.dur { display: grid; grid-template-columns: 52px 52px minmax(0, 1fr) 52px 52px; gap: 6px; align-items: center; margin-top: 10px; }
	.dur button { min-height: 44px; padding: 0; font-variant-numeric: tabular-nums; }
	.dv { text-align: center; color: var(--muted-foreground); }
	.dv b { font: 700 22px var(--font-display); color: var(--foreground, inherit); }
	.morevals { max-width: 100%; display: inline-flex; align-items: center; gap: 4px; justify-self: start; margin-top: 2px; }
	.morevals span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.morevals :global(svg) { flex: none; width: 16px; height: 16px; }
	@keyframes cdin { from { opacity: 0; transform: translateY(6px); } }
	@media (prefers-reduced-motion: reduce) {
		.timer:not(.running) .dial .fill, .dial .fill, .tm { transition: none; }
		.cdhint { animation: none; }
		.level i { transition: none; }
	}
</style>
