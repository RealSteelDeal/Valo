<!--
	Ladegerüst (Redesign R7, Designkonzept 11.4 „Ladeskelett“; Bewegung A4 c): Form wie das Ergebnis statt „… geladen …“.
	Blöcke aus `.tl-skeleton` (app.css): sichtbar erst nach 300 ms (kurze Ladezeiten blitzen nicht), Schimmer genau
	dreimal, bei reduzierter Bewegung statisch. Der Text steht nur für Screenreader (`aria-busy`).
	kind: list (Zeilen mit Icon und zwei Zeilen) · lines (nur Textzeilen, z. B. in einem Akkordeon) · card (Titel und Zeilen) · form (Beschriftung und Feld) · chart (Zahlen und Balken).
-->
<script>
	let { kind = 'list', rows = 3, label = 'Wird geladen …', testid = 'skeleton', class: cls = '' } = $props();
	const n = $derived(Array.from({ length: rows }, (_, i) => i));
	const BARS = [55, 80, 40, 95, 65, 30, 70];
</script>

<div class="tl-skel tl-skel--{kind} {cls}" aria-busy="true" data-testid={testid}>
	<span class="sr-only">{label}</span>
	{#if kind === 'list'}
		<div class="box" aria-hidden="true">
			{#each n as i (i)}
				<div class="tl-skel-row"><span class="tl-skeleton tl-skel-kind"></span><span class="tl-skel-lines"><span class="tl-skeleton tl-skel-line tl-skel-line--title"></span><span class="tl-skeleton tl-skel-line tl-skel-line--short"></span></span></div>
			{/each}
		</div>
	{:else if kind === 'lines'}
		<div class="box" aria-hidden="true">
			{#each n as i (i)}<span class="tl-skeleton tl-skel-line" class:tl-skel-line--short={i === rows - 1}></span>{/each}
		</div>
	{:else if kind === 'card'}
		<div class="card box" aria-hidden="true">
			<span class="tl-skeleton tl-skel-line tl-skel-line--title"></span>
			{#each n as i (i)}<span class="tl-skeleton tl-skel-line" class:tl-skel-line--short={i === rows - 1}></span>{/each}
		</div>
	{:else if kind === 'form'}
		<div class="card box" aria-hidden="true">
			{#each n as i (i)}
				<span class="tl-skel-field"><span class="tl-skeleton tl-skel-line tl-skel-line--short"></span><span class="tl-skeleton tl-skel-input"></span></span>
			{/each}
		</div>
	{:else}
		<div class="card box" aria-hidden="true">
			<span class="tl-skeleton tl-skel-line tl-skel-line--title"></span>
			<span class="tl-skel-chart">{#each BARS as h, i (i)}<span class="tl-skeleton" style:height="{h}%"></span>{/each}</span>
		</div>
	{/if}
</div>

<style>
	.box { display: grid; gap: 10px; }
	.tl-skel--list .box { gap: 0; background: var(--card); border: var(--card-border-width) solid var(--border); border-radius: var(--card-radius); }
	.tl-skel--form .box { gap: 16px; }
</style>
