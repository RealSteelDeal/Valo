<script>
	// Übersicht der Schritte einer laufenden Einheit (aus +page.svelte gelöst, Prüfung B4)
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';

	/**
	 * rows: [{ id, title, sub, state: 'done'|'cur'|'open', current, frac, pause }]
	 * L-E32: zuerst die Schritte, die Kürzung darunter zugeklappt; budget.cut = Anzahl gekürzter Übungen.
	 * L-E09: onadd öffnet „Übung hinzufügen“ (fehlt es, kein Knopf).
	 */
	let { open = false, budget = null, rows = [], onpick, onadd = null, onend, endPrimary = false, onclose } = $props();
	const cutTitle = $derived(budget ? (budget.cut ? `${budget.cut} ${budget.cut === 1 ? 'Übung' : 'Übungen'} gekürzt` : `Gekürzt auf ${budget.to}\u00a0min`) : '');
</script>

<BottomSheet {open} {onclose} title="Übersicht" class="ovsheet">
	<ol class="ovlist">
		{#each rows as r, i (r.id)}
			<li>
				<button class="ovrow" aria-current={r.current ? 'step' : undefined} onclick={() => onpick(i)}>
					<span class="dot" data-st={r.state} aria-hidden="true">{#if r.state === 'done'}<Check strokeWidth={3} />{:else}{i + 1}{/if}</span>
					<span class="ovtxt"><b>{r.title}</b>{#if r.sub}<small>{r.sub}</small>{/if}
						{#if r.frac > 0}<span class="ovbar" aria-hidden="true"><i style:width="{r.frac * 100}%"></i></span>{/if}
					</span>
				</button>
				<!-- Pause bzw. Wechsel zum nächsten nicht weggelassenen Schritt, im selben Listeneintrag (Schrittzahl bleibt) -->
				{#if r.pause}<span class="ovpause">{r.pause}</span>{/if}
			</li>
		{/each}
	</ol>
	{#if onadd}<button class="ovadd" onclick={onadd} aria-haspopup="dialog"><Plus aria-hidden="true" />Übung hinzufügen</button>{/if}
	{#if budget}
		<Disclosure title={cutTitle} teaser={`auf ${budget.to}\u00a0min, geplant ca. ${budget.from}\u00a0min`} variant="teaser" class="budget">
			{#if budget.changes.length}<ul>{#each budget.changes as c, i (i)}<li>{c.replace(/ → /g, ' → ')}</li>{/each}</ul>{/if}
		</Disclosure>
	{/if}
	<div class="ovfoot">
		<!-- Am letzten Schritt führt › hierher: dann ist „Einheit beenden“ die Hauptaktion (18. 12. 2026) -->
		<button class:primary={endPrimary} class:wide={endPrimary} onclick={onend}>Einheit beenden</button>
	</div>
</BottomSheet>

<style>
	:global(.ovsheet .budget) ul { margin: 0; padding-left: 18px; color: var(--mute); font-size: var(--fs-md); }
	.ovadd { display: flex; width: 100%; justify-content: center; align-items: center; gap: 6px; background: transparent; border-style: dashed; }
	.ovadd :global(svg) { width: 18px; height: 18px; flex: none; }
	.ovlist { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-height: 58vh; overflow-y: auto; }
	.ovrow { width: 100%; display: flex; align-items: center; justify-content: flex-start; gap: 12px; text-align: left; padding: 8px 10px; min-height: 56px; background: transparent; border-color: transparent; }
	.ovrow[aria-current='step'] { background: var(--soft); border-color: var(--line); }
	.ovrow .dot { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font: 700 var(--fs-md) var(--font-sans); border: 2px solid var(--line); color: var(--mute); }
	.ovrow .dot[data-st='done'] { background: var(--success); border-color: var(--success); color: var(--on-success); }
	.ovrow .dot :global(svg) { width: 16px; height: 16px; }
	.ovrow .dot[data-st='cur'] { border-color: var(--primary); color: var(--primary-ink); }
	.ovrow:active { transform: scale(0.98); }
	.ovbar { display: block; height: 4px; margin-top: 6px; background: var(--soft); border-radius: 2px; overflow: hidden; max-width: 160px; }
	.ovbar i { display: block; height: 100%; background: var(--primary); }
	.ovfoot { display: grid; gap: 10px; }
	.ovpause { display: block; margin: 2px 0 0 25px; padding: 0 0 0 22px; border-left: 2px dashed var(--line); font-size: var(--fs-sm); line-height: 22px; color: var(--mute); }
	.ovtxt { display: grid; min-width: 0; }
	.ovtxt b { font-size: var(--fs-lg); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; } /* Supersatz mit beiden Übungen (B5) */
	.ovtxt small { font-size: var(--fs-sm); color: var(--mute); font-weight: 400; }
	@media (prefers-reduced-motion: reduce) {
		.ovrow:active { transform: none; }
	}
</style>
