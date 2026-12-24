<script>
	// „Zuletzt belastet“ (Paket 3, 3.4): Körperkarte vorn und hinten, Legende, darunter die Liste (immer sichtbar, sie ist
	// die Text-Alternative der Figur). Reine Daten: wann zuletzt und wie viele Sätze in 7 Tagen, keine Aussage zur Erholung.
	import BodyMap from './BodyMap.svelte';
	import Disclosure from './Disclosure.svelte';
	import { RECENCY_LABELS, recencyText, fmtSets } from './volume.js';

	/** rows aus `lastByGroup` */
	let { rows = [] } = $props();
	const levels = $derived(Object.fromEntries(rows.map((r) => [r.key, r.level])));
	const setsText = (n) => `${fmtSets(n)}\u00a0${fmtSets(n) === '1' ? 'Satz' : 'Sätze'}`;
	const summary = $derived(`Zuletzt belastet: ${rows.map((r) => `${r.label} ${recencyText(r.daysAgo)}`).join(', ')}`);
</script>

<div class="recent" data-testid="recent-load">
	<BodyMap {levels} {summary} />
	<ul class="rkey" aria-hidden="true">
		{#each RECENCY_LABELS as text, i (text)}<li><span class="sw s{i + 1}"></span>{text}</li>{/each}
	</ul>
	<ul class="rows">
		{#each rows as r (r.key)}
			<li data-group={r.key} data-level={r.level}>
				<span class="sw s{r.level}" aria-hidden="true"></span>
				<span class="nm">{r.label}</span>
				<span class="when">{recencyText(r.daysAgo)}{#if r.sets7 > 0 && r.daysAgo != null && r.daysAgo < 7}<span class="sets">{' · '}{setsText(r.sets7)}</span>{/if}</span>
			</li>
		{/each}
	</ul>
	<p class="note">Sätze: Arbeitssätze von heute und den sechs Tagen davor.</p>
	<Disclosure class="info" variant="info" summary="Was zeigt das?">
		<p class="note">
			Wann du eine Muskelgruppe zuletzt trainiert hast und wie viele Sätze es in den letzten 7&nbsp;Tagen waren. Wie schnell sich Muskeln erholen, ist von Mensch zu Mensch verschieden. Die App schätzt das nicht.
			Für den Muskelaufbau machte es bei gleicher Zahl an Sätzen pro Woche keinen Unterschied, ob an 1 oder an mehr als 5&nbsp;Tagen trainiert wurde [ACSM 2026].
			Für die Gesundheit empfehlen Leitlinien, jede große Muskelgruppe an 2–3&nbsp;Tagen pro Woche zu trainieren [ACSM 2011].
		</p>
	</Disclosure>
</div>

<style>
	.rkey { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 12px 0 4px; padding: 0; list-style: none; font-size: var(--fs-xs); color: var(--muted-foreground); }
	.rkey li { display: inline-flex; align-items: center; gap: 5px; }
	.sw { flex: none; display: inline-block; width: 14px; height: 14px; border-radius: 4px; border: 1.2px solid var(--chart-1); }
	.sw.s1 { background: var(--chart-1); }
	.sw.s2 { background: repeating-linear-gradient(45deg, var(--chart-1) 0 2px, color-mix(in oklch, var(--chart-1) 22%, transparent) 2px 4px); }
	.sw.s3 { background: color-mix(in oklch, var(--chart-1) 22%, transparent); }
	.sw.s4 { border: 1.2px dashed var(--muted-foreground); }
	.rows { list-style: none; margin: 8px 0 0; padding: 0; }
	.rows li { display: flex; align-items: center; gap: 4px 10px; min-height: 44px; padding: 6px 0; border-top: 1px solid var(--border); font-size: var(--fs-base); }
	.rows li:first-child { border-top: 0; }
	.nm { flex: none; font-weight: 600; }
	.when { flex: 1; min-width: 0; text-align: right; color: var(--muted-foreground); font-size: var(--fs-md); }
	.sets { font-variant-numeric: tabular-nums; white-space: nowrap; }
	.note { margin: 8px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted-foreground); }
</style>
