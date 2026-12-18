<script>
	// Steuerung der laufenden Einheit (aus +page.svelte gelöst, Prüfung B4) und Beenden-Sheet mit Zuständen (Muster M-04,
	// L-E23, Texte L-T15): 'menu' nach dem Ende über die Uhr (Zurück zur Einheit, Zum Start, Verwerfen, Melden; laufend pausiert die Uhr selbst), 'end' offene Schritte, 'discard' Rückfrage zum Verwerfen
	// bzw. Einheit ohne zählenden Satz, 'forgot' vergessene Einheit (L-G01). Zustand 3 „alles erledigt“ hat kein Sheet:
	// „Einheit beenden“ steht dann im Panel „Geschafft“.
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ReportButton from '$lib/ReportButton.svelte';
	import { LIVE_END, WORD_KEEP_GOING } from '$lib/words.js';
	import { NBSP } from '$lib/format.js';
	import House from '@lucide/svelte/icons/house';

	/**
	 * view: 'menu' | 'end' | 'discard' | 'forgot' (bleibt beim Ausblenden stehen)
	 * empty: noch kein zählender Satz und unter EMPTY_MIN Ausdauer; cardioMin: Ausdauer-Minuten bisher
	 * lastAt: Zeit der letzten Eingabe (Text, z. B. „18:42“), lastDay: „gestern“ | „heute“ | Datum
	 */
	let { open = false, view = 'menu', time = '', ended = false, running = false, progress = '', openNames = [], empty = false, cardioMin = 0, lastAt = '', lastDay = '', onview, onend, onendlast, ondiscard, onresume, ontoggle, onclose } = $props();
	// Schulter-Vorbereitung steht immer im sichtbaren Teil (nie verstecken), danach höchstens drei weitere Namen
	const sorted = $derived([...openNames].sort((a, b) => Number(/schulter/i.test(b)) - Number(/schulter/i.test(a))));
	let allOpen = $state(false);
	const shown = $derived(allOpen || sorted.length <= 3 ? sorted : sorted.slice(0, 3));
	const title = $derived(view === 'end' ? 'Einheit beenden?' : view === 'discard' ? 'Einheit verwerfen?' : view === 'forgot' ? `Einheit von ${lastDay} noch offen` : 'Einheit');
</script>

<BottomSheet {open} {onclose} {title} class="ctlsheet">
	{#if view === 'end'}
		<!-- Stand der Einheit (ruhige Einheit 18. 12. 2026: die Zahl „x/y Sätze“ steht nicht mehr im Kopf) -->
		<p class="state"><span class="num">{time}</span>{' · '}{progress}</p>
		{#if sorted.length}<p>Noch offen: {shown.join(', ')}{#if !allOpen && sorted.length > 3}{' '}<button class="tl-textbtn more" onclick={() => (allOpen = true)}>und {sorted.length - 3} weitere</button>{/if}.</p>{/if}
		<p>Die Zeit stoppt jetzt, danach kurze Abschlussfragen.</p>
		<button class="primary" onclick={onend}>{LIVE_END}</button>
		<!-- ✕ in der Kopfzeile (18. 12. 2026): hier liegen alle Wege aus der Einheit, auch der zum Start ohne Beenden -->
		<a class="btn secondary home" href="/" onclick={onclose}><House aria-hidden="true" />Zum Start, Einheit läuft weiter</a>
		<button class="danger-out" onclick={() => onview('discard')}>Einheit verwerfen</button>
		<button class="tl-textbtn" onclick={onclose}>{WORD_KEEP_GOING}</button>
		<ReportButton text before={onclose} />
	{:else if view === 'discard'}
		{#if empty}
			<p>{cardioMin > 0 ? `Noch kein Satz, ${cardioMin}${NBSP}min Ausdauer. Einen Termin erledigt das erst ab 10${NBSP}min.` : 'Noch kein Satz erfasst. Ohne Sätze zählt die Einheit nicht.'}</p>
		{:else}
			<p>Alle erfassten Sätze gehen verloren. Das lässt sich nicht rückgängig machen.</p>
		{/if}
		<button class="danger" onclick={ondiscard}>Einheit verwerfen</button>
		{#if empty && !ended}<button class="tl-textbtn" onclick={onend}>Trotzdem speichern</button>
			<a class="btn secondary home" href="/" onclick={onclose}><House aria-hidden="true" />Zum Start, Einheit läuft weiter</a>
			<button class="tl-textbtn" onclick={onclose}>{WORD_KEEP_GOING}</button>
		{:else}<button class="tl-textbtn" onclick={ended ? onclose : () => onview('end')}>{WORD_KEEP_GOING}</button>{/if}
		{#if !ended}<ReportButton text before={onclose} />{/if}
	{:else if view === 'forgot'}
		<p>Letzte Eingabe {lastAt}. Beenden setzt das Ende auf diese Zeit; im Abschluss lässt es sich ändern.</p>
		<button class="primary" onclick={onendlast}>{LIVE_END}</button>
		<button onclick={onclose}>Fortsetzen</button>
	{:else}
		<p class="big"><span class="num">{time}</span><span class="mute">{ended ? 'beendet' : running ? 'läuft' : 'pausiert'} · {progress}</span></p>
		{#if ended}
			<button class="primary" onclick={onresume}>Zurück zur Einheit</button>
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
	:global(.ctlsheet) button.more { min-height: 44px; font-size: inherit; padding: 0; display: inline; }
	/* Verwerfen mit Abstand unter der Hauptaktion (L-E23: 24 px), rot als Textknopf */
	.home { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; font-size: var(--fs-xl); text-decoration: none; }
	.home :global(svg) { width: 20px; height: 20px; }
	.state { color: var(--muted-foreground); }
	.big { display: grid; }
	.big .num { font: var(--num-weight) calc(var(--num-xl) - 4px)/1 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; }
</style>
