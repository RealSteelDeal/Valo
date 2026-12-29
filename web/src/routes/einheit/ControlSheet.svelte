<script>
	// Steuerung der laufenden Einheit (aus +page.svelte gelöst, Prüfung B4) und Beenden-Sheet mit Zuständen (Muster M-04,
	// L-E23, Texte L-T15): 'menu' nach dem Ende über die Uhr (Zurück zur Einheit, Zum Start, Verwerfen, Melden; laufend pausiert die Uhr selbst), 'end' offene Schritte, 'discard' Rückfrage zum Verwerfen
	// bzw. Einheit ohne zählenden Satz, 'forgot' vergessene Einheit (L-G01). Zustand 3 „alles erledigt“ hat kein Sheet:
	// „Einheit beenden“ steht dann im Panel „Geschafft“.
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { focusSoon } from '$lib/focusSoon.js';
	import Message from '$lib/Message.svelte';
	import ReportButton from '$lib/ReportButton.svelte';
	import { LIVE_END, WORD_KEEP_GOING } from '$lib/words.js';
	import { NBSP } from '$lib/format.js';
	import House from '@lucide/svelte/icons/house';

	/**
	 * view: 'menu' | 'end' | 'discard' | 'forgot' (bleibt beim Ausblenden stehen)
	 * empty: noch kein zählender Satz und unter EMPTY_MIN Ausdauer; cardioMin: Ausdauer-Minuten bisher
	 * lastAt: Zeit der letzten Eingabe (Text, z. B. „18:42“), lastDay: „gestern“ | „heute“ | Datum
	 */
	let { open = false, view = 'menu', time = '', ended = false, running = false, progress = '', prepOpen = '', empty = false, cardioMin = 0, lastAt = '', lastDay = '', onview, onend, onendlast, ondiscard, onresume, ontoggle, onclose } = $props();
	const title = $derived(view === 'end' ? 'Einheit beenden?' : view === 'discard' ? 'Einheit verwerfen?' : view === 'forgot' ? `Einheit von ${lastDay} noch offen` : ended ? 'Einheit beendet' : 'Einheit');
</script>

<!-- Rückfrage zum Verwerfen wie ConfirmSheet: kein × im Kopf, der Fokus steht auf dem Gegenknopf -->
<BottomSheet {open} {onclose} {title} close={view !== 'discard'} class="ctlsheet">
	{#if view === 'end'}
		<!-- Stand der Einheit (ruhige Einheit 18. 12. 2026: die Zahl „x/y Sätze“ steht nicht mehr im Kopf) -->
		<p class="state"><span class="num">{time}</span>{' · '}{progress}</p>
		<!-- Skizze komplett-11 (Lukas 18. 12. 2026): nur Zeit und Sätze; offene Übungen zeigt die Übersicht. Eine offene
		     Schulter-Vorbereitung bleibt sichtbar (Nie verstecken: Warnung beim Weglassen der Schulter-Vorbereitung). -->
		{#if prepOpen}<Message kind="warning" box class="warnline" text="{prepOpen} noch offen." />{/if}
		<button class="primary" onclick={onend}>{LIVE_END}</button>
		<!-- ✕ in der Kopfzeile (18. 12. 2026): hier liegen alle Wege aus der Einheit, auch der zum Start ohne Beenden. Weitermachen
		     geht nur über × (Lukas 29. 12. 2026, Bedienfragen 1 B); Verwerfen steht als Textknopf mit Abstand darunter -->
		<a class="btn secondary home" href="/" onclick={onclose}><House aria-hidden="true" /><span>Zum Start{' '}<small>Einheit läuft weiter</small></span></a>
		<button class="tl-textbtn drop" onclick={() => onview('discard')}>Einheit verwerfen</button>
		<ReportButton text before={onclose} />
	{:else if view === 'discard'}
		{#if empty}
			<p>{cardioMin > 0 ? `Noch kein Satz, ${cardioMin}${NBSP}min Ausdauer. Einen Termin erledigt das erst ab 10${NBSP}min.` : 'Noch kein Satz erfasst. Ohne Sätze zählt die Einheit nicht.'} Verwerfen lässt sich nicht rückgängig machen.</p>
		{:else}
			<p>Alle erfassten Sätze gehen verloren. Das lässt sich nicht rückgängig machen.</p>
		{/if}
		<button class="danger" onclick={ondiscard}>Einheit verwerfen</button>
		{#if empty && !ended}<button class="secondary" {@attach focusSoon} onclick={onclose}>{WORD_KEEP_GOING}</button>
			<button class="tl-textbtn" onclick={onend}>Trotzdem speichern</button>
			<a class="tl-textbtn home" href="/" onclick={onclose}><House aria-hidden="true" /><span>Zum Start{' '}<small>Einheit läuft weiter</small></span></a>
		{:else}<button class="secondary" {@attach focusSoon} onclick={onclose}>{ended ? 'Abbrechen' : WORD_KEEP_GOING}</button>{/if}
		{#if !ended}<ReportButton text before={onclose} />{/if}
	{:else if view === 'forgot'}
		<p>Letzte Eingabe {lastAt}. Beenden setzt das Ende auf diese Zeit; im Abschluss lässt es sich ändern.</p>
		<button class="primary" onclick={onendlast}>{LIVE_END}</button>
		<button class="secondary" onclick={onclose}>{WORD_KEEP_GOING}</button>
	{:else}
		<p class="big"><span class="num">{time}</span><span class="mute">{ended ? 'beendet' : running ? 'läuft' : 'pausiert'} · {progress}</span></p>
		{#if ended}
			<button class="primary" onclick={onresume}>Einheit wieder öffnen</button>
			<a class="btn secondary home" href="/" onclick={onclose}><House aria-hidden="true" />Zum Start, Abschluss wartet</a>
			<button class="danger-out" onclick={() => onview('discard')}>Einheit verwerfen</button>
		{:else}
			<button onclick={ontoggle}>{running ? 'Zeit pausieren' : 'Zeit fortsetzen'}</button>
		{/if}
		<!-- Melden hier statt in der engen Kopfzeile (Prüfung B6); erst das Sheet zu, nie zwei übereinander -->
		<ReportButton text before={onclose} />
	{/if}
</BottomSheet>

<style>
	:global(.ctlsheet) p { margin: 0 0 6px; }
	:global(.ctlsheet) button { min-height: 52px; font-size: var(--fs-xl); }
	.home { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; font-size: var(--fs-xl); text-decoration: none; }
	.home span { display: grid; line-height: 1.2; }
	.home small { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); }
	/* Verwerfen mit Abstand unter den harmlosen Wegen, rot als Textknopf */
	:global(.ctlsheet) .drop { justify-self: center; margin-top: 12px; min-height: 44px; color: var(--destructive-ink); font-size: var(--fs-base); }
	:global(.ctlsheet .tl-textbtn + .tl-report-row) { border-color: transparent; background: none; box-shadow: none; }
	.home :global(svg) { width: 20px; height: 20px; }
	.state { color: var(--muted-foreground); }
	.big { display: grid; }
	.big .num { font: var(--num-weight) calc(var(--num-xl) - 4px)/1 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; }
</style>
