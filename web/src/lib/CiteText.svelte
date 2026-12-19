<!--
	Erklärtext mit Quellen: Nummern aus dem Trainer-Bericht („[2][13]“) erscheinen als Kurznamen, darunter je Quelle
	ein Link mit Evidenzart und darunter der Prüfstand (z. B. „nur Zusammenfassung geprüft“) – nicht im Linktext, damit
	der Linkname kurz bleibt. Für „Warum fragen wir das?“ im Trainingsprofil und im Sheet „Einschränkung“.
-->
<script>
	import { cite } from './sources.js';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	let { text = '', class: cls = '' } = $props();
	const c = $derived(cite(text));
</script>

<p class="cite-t {cls}">{c.text}</p>
{#if c.sources.length}
	<ul class="cite-src" aria-label="Quellen">
		{#each c.sources as s (s.n)}
			<li><a href={s.url} target="_blank" rel="noopener">{s.short} · {s.type}<ExternalLink aria-hidden="true" /></a>{#if s.note}<span class="cite-note">{s.note}</span>{/if}</li>
		{/each}
	</ul>
{/if}

<style>
	.cite-t { margin: 0 0 4px; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.cite-src { list-style: none; margin: 0 0 4px; padding: 0; display: flex; flex-wrap: wrap; column-gap: 16px; }
	.cite-src a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; color: var(--info-ink); font-size: var(--fs-md); font-weight: 600; text-decoration: none; }
	.cite-src li { display: flex; flex-direction: column; }
	.cite-src a :global(svg) { width: 14px; height: 14px; flex: none; }
	.cite-note { margin: 0 0 8px; font-size: var(--fs-md); line-height: 1.3; color: var(--muted-foreground); }
</style>
