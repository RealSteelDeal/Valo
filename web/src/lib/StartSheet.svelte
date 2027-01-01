<!--
	Sheet „Einheit starten“ (L-S08, Gruppe G13, Muster M-11): auf Start über die Zeile „Andere Routine starten“ bzw.
	„Einheit starten“ und über `/?starten` (Leerzustände im Verlauf, START_SHEET_HREF). Liste der Routinen („ca. 70 min ·
	Mo, Fr“), je Zeile rechts „Starten“; ein Tipp startet sofort. Darunter „Ohne Routine starten“ (leere Einheit, geht ohne
	Netz). Zeilen sind Listenknöpfe, keine Primärfläche (Ebene 1, ersterblick). Läuft schon eine Einheit: oben „Läuft: …“
	mit Outline „Fortsetzen“, alle Zeilen gesperrt mit LIVE_BLOCKED (auch im Namen). Ganz unten der „Intervall-Timer“
	(1. 1. 2027): ein Werkzeug, keine Einheit, deshalb nie gesperrt.
-->
<script>
	import Dots from './Dots.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import KindIcon from './KindIcon.svelte';
	import { routineLabel } from './routineName.js';
	import { live, elapsedSec } from './live.svelte.js';
	import { LIVE_BLOCKED } from './words.js';
	import { routineDays } from './schedule.js';
	import { approxMin } from './format.js';
	import Play from '@lucide/svelte/icons/play';
	import Timer from '@lucide/svelte/icons/timer';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ListPlus from '@lucide/svelte/icons/list-plus';

	/** list: Routinen (wie auf Start), minutes(r) → geschätzte Minuten; onstart(r), onfree() starten und schließen. */
	let { open = false, list = [], plan = [], minutes = () => 0, onstart, onfree, onclose } = $props();

	let now = $state(Date.now());
	$effect(() => {
		if (!open || !live.s) return;
		now = Date.now();
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});
	const running = $derived(!!live.s);
	const clock = (sec) => {
		const h = Math.floor(sec / 3600);
		const m = Math.floor((sec % 3600) / 60);
		const s = sec % 60;
		return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
	};
	const since = (iso) => new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
	const meta = (r) => [`ca. ${approxMin(minutes(r))} min`, routineDays(plan, r, list)].filter(Boolean).join(' · ');
	const label = (text) => (running ? `${text} – ${LIVE_BLOCKED}` : text);
</script>

<BottomSheet {open} {onclose} title="Einheit starten">
	<div class="ss" data-testid="start-sheet">
		{#if running}
			<div class="ss-live" data-testid="start-sheet-live">
				<span class="ss-tx"><b>Läuft: {routineLabel(live.s.plan?.name) || 'Einheit'}</b><small>{clock(elapsedSec(live.s.clock, now))} · seit {since(live.s.startedAt)}</small></span>
				<a class="secondary ss-resume" href="/einheit" onclick={() => onclose?.()}>Fortsetzen</a>
			</div>
		{/if}
		<ul class="ss-list">
			{#each list as r (r.id)}
				<li>
					<button type="button" class="ss-row" disabled={running} aria-label={label(`${routineLabel(r.name)} starten`)} onclick={() => onstart?.(r)}>
						<KindIcon kind={r.kind} size="sm" />
						<span class="ss-tx"><b>{routineLabel(r.name)}</b><small><Dots text={meta(r)} /></small></span>
						<span class="ss-go" aria-hidden="true"><Play />Starten</span>
					</button>
				</li>
			{/each}
			<li>
				<button type="button" class="ss-row" disabled={running} aria-label={label('Ohne Routine starten')} onclick={() => onfree?.()} data-testid="start-free">
					<span class="ss-ico" aria-hidden="true"><ListPlus /></span>
					<span class="ss-tx"><b>Ohne Routine starten</b><small>Übungen unterwegs wählen · geht auch ohne Netz</small></span>
					<span class="ss-go" aria-hidden="true"><Play />Starten</span>
				</button>
			</li>
		</ul>
		{#if running}<p class="ss-blocked mute" role="note">{LIVE_BLOCKED}.</p>{/if}
		<a class="ss-row ss-tool" href="/intervall?von=start" onclick={() => onclose?.()} data-testid="start-interval">
			<span class="ss-ico" aria-hidden="true"><Timer /></span>
			<span class="ss-tx"><b>Intervall-Timer</b><small>Nur ein Timer, keine Einheit</small></span>
			<ChevronRight class="ss-chev" aria-hidden="true" />
		</a>
	</div>
</BottomSheet>

<style>
	.ss { display: grid; gap: 12px; }
	.ss-live { display: flex; align-items: center; gap: 12px; padding: var(--card-pad); border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ss-resume { flex: none; display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 16px; text-decoration: none; }
	.ss-list { list-style: none; margin: 0; padding: 0; display: grid; }
	.ss-list li + li { border-top: 1px solid var(--border); }
	.ss-row {
		display: flex; align-items: center; gap: 12px; width: 100%; min-height: var(--row-min-sub); padding: 8px 2px;
		border: 0; border-radius: 0; background: transparent; color: var(--foreground); text-align: left; font: inherit;
	}
	.ss-row:disabled { opacity: 1; color: var(--muted-foreground); }
	.ss-row:disabled .ss-go { color: var(--muted-foreground); }
	.ss-tx { display: grid; gap: 2px; flex: 1; min-width: 0; }
	.ss-tx b { font-size: var(--fs-lg); font-weight: 600; overflow-wrap: anywhere; }
	.ss-tx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.ss-ico { display: grid; place-items: center; width: 32px; height: 32px; flex: none; color: var(--icon); }
	.ss-ico :global(svg) { width: 20px; height: 20px; }
	.ss-go { display: inline-flex; align-items: center; gap: 4px; flex: none; color: var(--primary-ink); font-size: var(--fs-base); font-weight: 600; }
	.ss-go :global(svg) { width: 16px; height: 16px; }
	.ss-tool { border-top: 1px solid var(--border); text-decoration: none; }
	.ss-tool :global(.ss-chev) { width: 20px; height: 20px; flex: none; color: var(--muted-foreground); }
	.ss-blocked { margin: 0; font-size: var(--fs-md); }
</style>
