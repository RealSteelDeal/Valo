<!--
	Kennzahlenzeile (Verschlanken N13, G): bis 3 Werte (ab 390 px 4), Beschriftung 12/600, Wert 20 px in der
	Überschriftenschrift, darunter optional ein Bezug (Soll, Zeitraum, Ø), ohne Icons. Leere Werte gehören nicht
	hierher: Der Aufrufer lässt sie weg bzw. bietet sie als Handlung an (nie „–“); weitere Werte stehen im Akkordeon
	„Weitere Werte“.
	items: [{ key?, label, value, unit?, lines?: [Text | { text, class, info? }], onclick?, title? }] – info = { label, onclick }:
	Info-Knopf am Ende der Zeile (nur in Zellen ohne onclick, sonst stünde ein Knopf im Knopf). – mit onclick ist die
	Zelle ein Knopf (zugänglicher Name aus title bzw. Beschriftung und Wert). Ein leerer Wert als Handlung:
	{ label, action: 'Ziel festlegen', onclick } (Text in --primary-ink statt eines Werts; nennt die Handlung die
	Beschriftung schon, entfällt diese).
-->
<script>
	import InfoButton from './InfoButton.svelte';

	let { items = [], class: cls = '', ...rest } = $props();

	const shown = $derived(items.filter((it) => it && ((it.value != null && it.value !== '') || (it.action && it.onclick))).slice(0, 4));
	const lineOf = (l) => (typeof l === 'string' ? { text: l } : l);
	// Handlung ohne Wert, die die Beschriftung schon nennt („Ziel festlegen“): Beschriftung nicht doppelt zeigen
	const isEmpty = (it) => it.value == null || it.value === '';
	const repeats = (it) => !!it.action && isEmpty(it) && it.action.toLowerCase().includes(String(it.label).toLowerCase());
</script>

{#snippet cell(it)}
	<!-- immer drei Zeilen (Beschriftung, Wert, Bezug): über subgrid stehen die Werte aller Zellen auf einer Linie, auch
	     wenn eine Beschriftung umbricht (N13) -->
	{#if !repeats(it)}<span class="tl-kpi-label">{it.label}</span>{/if}
	{#if it.action && (it.value == null || it.value === '')}
		<!-- ohne Beschriftung über Zeile 1 und 2: steht oben wie die Beschriftungen und streckt die Wertzeile nicht -->
		<span class="tl-kpi-action" class:tl-kpi-top={repeats(it)}>{it.action}</span>
	{:else}
		<span class="tl-kpi-value">{it.value}{#if it.unit}<small>{it.unit}</small>{/if}</span>
	{/if}
	<span class="tl-kpi-subs">
		{#each (it.lines || []).map(lineOf).filter((l) => l.text) as l, i (i)}
			{#if l.info && !it.onclick}
				<span class="tl-kpi-sub tl-kpi-sub--info {l.class || ''}"><span>{l.text}</span><InfoButton small label={l.info.label} onclick={l.info.onclick} /></span>
			{:else}
				<span class="tl-kpi-sub {l.class || ''}">{l.text}</span>
			{/if}
		{/each}
	</span>
{/snippet}

<ul {...rest} class="tl-kpi {cls}" style="--kpi-cols: {Math.min(shown.length, 3) || 1}; --kpi-cols-wide: {shown.length || 1}">
	{#each shown as it (it.key || it.label)}
		<li class="tl-kpi-item">
			{#if it.onclick}
				<button type="button" class="tl-kpi-cell" onclick={it.onclick} aria-label={it.title}>{@render cell(it)}</button>
			{:else}
				<div class="tl-kpi-cell">{@render cell(it)}</div>
			{/if}
		</li>
	{/each}
</ul>
