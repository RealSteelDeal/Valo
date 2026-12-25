<script>
	import { approxMin, cutMin } from '$lib/format.js';
	// Übersicht der Schritte einer laufenden Einheit (aus +page.svelte gelöst, Prüfung B4)
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Timer from '@lucide/svelte/icons/timer';

	/**
	 * rows: [{ id, title, sub, status, state: 'done'|'cur'|'open', current }]; status rechts („4 von 4“, „10 min“, „offen“)
	 * L-E32: zuerst die Schritte, die Kürzung darunter zugeklappt; budget.cut = Anzahl gekürzter Übungen.
	 * L-E09: onadd öffnet „Übung hinzufügen“ (fehlt es, kein Knopf).
	 * L-S13: oncut öffnet „Rest kürzen“ (fehlt es, ist nichts mehr offen: kein Knopf).
	 */
	let { open = false, budget = null, rows = [], onpick, onadd = null, oncut = null, onend, endPrimary = false, onclose } = $props();
	const cutTitle = $derived(budget ? (budget.cut ? `${budget.cut} ${budget.cut === 1 ? 'Übung' : 'Übungen'} gekürzt` : `Gekürzt auf ca. ${cutMin(budget.to, budget.minutes)}\u00a0min`) : '');
</script>

<BottomSheet {open} {onclose} title="Übersicht" class="ovsheet">
	<ol class="ovlist">
		{#each rows as r, i (r.id)}
			<li>
				<button class="ovrow" class:open={r.state !== 'done'} aria-current={r.current ? 'step' : undefined} onclick={() => onpick(i)}>
					<span class="dot" data-st={r.state} aria-hidden="true">{#if r.state === 'done'}<Check strokeWidth={3} />{/if}</span>
					<span class="ovtxt"><b>{r.title}</b>{#if r.state === 'done'}<span class="sr-only">, erledigt</span>{/if}{#if r.sub}<small>{r.sub}</small>{/if}</span>
					<span class="ovst">{r.status}</span>
				</button>
			</li>
		{/each}
	</ol>
	{#if onadd}<button class="ovadd" onclick={onadd} aria-haspopup="dialog"><Plus aria-hidden="true" />Übung hinzufügen</button>{/if}
	{#if budget}
		<Disclosure title={cutTitle} teaser={`auf ca. ${cutMin(budget.to, budget.minutes)}\u00a0min, ${budget.learned ? 'meist' : 'geplant'} ca. ${approxMin(budget.from)}\u00a0min`} variant="teaser" class="budget">
			{#if budget.changes.length}<ul>{#each budget.changes as c, i (i)}<li>{c.replace(/ → /g, ' → ')}</li>{/each}</ul>{/if}
		</Disclosure>
	{/if}
	<div class="ovfoot">
		{#if oncut}<button class="ovcut" onclick={oncut} aria-haspopup="dialog"><Timer aria-hidden="true" />Rest kürzen</button>{/if}
		<!-- Am letzten Schritt führt › hierher: dann ist „Einheit beenden“ die Hauptaktion (18. 12. 2026) -->
		<button class:primary={endPrimary} class:wide={endPrimary} onclick={onend}>Einheit beenden</button>
	</div>
</BottomSheet>

<style>
	:global(.ovsheet .budget) ul { margin: 0; padding-left: 18px; color: var(--muted-foreground); font-size: var(--fs-md); }
	.ovadd, .ovcut { display: flex; width: 100%; justify-content: center; align-items: center; gap: 6px; }
	.ovadd { background: transparent; border-style: dashed; }
	:is(.ovadd, .ovcut) :global(svg) { width: 18px; height: 18px; flex: none; }
	.ovlist { list-style: none; margin: 0; padding: 0; display: grid; max-height: 58vh; overflow-y: auto; }
	.ovlist li { border-bottom: 1px solid var(--border); }
	.ovrow { width: 100%; display: flex; align-items: center; justify-content: flex-start; gap: 14px; text-align: left; padding: 8px 4px; min-height: 56px; background: transparent; border-color: transparent; border-radius: 0; }
	.ovrow[aria-current='step'] { background: var(--muted); }
	.ovrow .dot { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; border: 2px solid var(--border); color: var(--primary-ink); }
	.ovrow .dot[data-st='done'] { background: var(--primary-soft); border-color: var(--primary); } /* getönt wie die Haken (N7) */
	.ovrow .dot :global(svg) { width: 16px; height: 16px; }
	.ovrow .dot[data-st='cur'] { border-color: var(--primary); }
	.ovrow:active { transform: scale(0.98); }
	.ovfoot { display: grid; gap: 10px; }
	.ovtxt { display: grid; min-width: 0; flex: 1; }
	.ovtxt b { font-size: var(--fs-lg); font-weight: 400; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; } /* Supersatz mit beiden Übungen (B5) */
	.ovrow.open .ovtxt b { font-weight: 700; }
	.ovtxt small { font-size: var(--fs-sm); color: var(--muted-foreground); font-weight: 400; }
	.ovst { flex: none; font-size: var(--fs-base); color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	@media (prefers-reduced-motion: reduce) {
		.ovrow:active { transform: none; }
	}
</style>
