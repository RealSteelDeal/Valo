<script>
	import ChoiceCard from './ChoiceCard.svelte';
	import { THEME_CHOICES } from './appearance.js';

	// Theme-Karten (Redesign R4, Konzept 5.3): Radio-Karten mit Mini-Vorschau (Kopf, Karte mit Knopf, Tab-Leiste) im
	// gerade aufgelösten Modus. Die Vorschau liest je Theme eigene Tokens (--pv-<theme>-…, erzeugt von scripts/tokens.mjs),
	// damit sie unabhängig vom gewählten Theme richtig aussieht; sie ist aria-hidden, die Karte trägt Name und Kurztext.
	let { value, labelledby, onchange } = $props();

	// Pfeiltasten wie bei einer Radiogruppe: wählen und den Fokus mitnehmen
	function keydown(e, i) {
		const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
		if (!step) return;
		e.preventDefault();
		const next = THEME_CHOICES[(i + step + THEME_CHOICES.length) % THEME_CHOICES.length];
		onchange(next.key);
		e.currentTarget.parentElement.querySelector(`[data-theme-choice='${next.key}']`)?.focus();
	}
</script>

<div class="themes" role="radiogroup" aria-labelledby={labelledby}>
	{#each THEME_CHOICES as c, i (c.key)}
		<ChoiceCard checked={value === c.key} title={c.label} hint={c.hint} data-theme-choice={c.key} tabindex={value === c.key ? 0 : -1} onclick={() => onchange(c.key)} onkeydown={(e) => keydown(e, i)}>
			{#snippet lead()}
				<span class="pv" aria-hidden="true"
					style:--b="var(--pv-{c.key}-background)" style:--c="var(--pv-{c.key}-card)" style:--f="var(--pv-{c.key}-foreground)"
					style:--mf="var(--pv-{c.key}-muted-foreground)" style:--p="var(--pv-{c.key}-primary)" style:--pf="var(--pv-{c.key}-primary-foreground)"
					style:--ps="var(--pv-{c.key}-primary-soft)" style:--l="var(--pv-{c.key}-border)" style:--i="var(--pv-{c.key}-icon)"
					style:--hf="var(--pv-{c.key}-font-heading)" style:--hw="var(--pv-{c.key}-heading-weight)" style:--hc="var(--pv-{c.key}-heading-case)"
					style:--cr="var(--pv-{c.key}-card-radius)" style:--br="var(--pv-{c.key}-btn-radius)" style:--cb="var(--pv-{c.key}-card-border-width)">
					<span class="pv-title">Hallo</span>
					<span class="pv-card"><span class="pv-ico"></span><span class="pv-btn"></span></span>
					<span class="pv-tabs"><i></i><i></i><i></i></span>
				</span>
			{/snippet}
		</ChoiceCard>
	{/each}
</div>

<style>
	.themes { display: grid; gap: 8px; }
	/* Vorschau 88 × 72 px: ein Bildschirm im Kleinen; feste Maße, weil sie ein Bild ist, keine Bedienfläche */
	.pv {
		flex: none; width: 88px; height: 72px; box-sizing: border-box; display: grid; grid-template-rows: auto 1fr auto; gap: 4px; overflow: hidden;
		padding: 6px 6px 0; border-radius: 8px; border: 1px solid var(--control-border); background: var(--b); color: var(--f);
	}
	.pv-title { font: var(--hw) var(--fs-sm)/1 var(--hf); text-transform: var(--hc); letter-spacing: -0.01em; }
	.pv-card {
		display: flex; align-items: center; gap: 4px; padding: 4px; min-height: 0;
		background: var(--c); border: var(--cb) solid var(--l); border-radius: min(var(--cr), 8px);
	}
	.pv-ico { width: 10px; height: 10px; flex: none; border-radius: 2px; border: 2px solid var(--i); }
	.pv-btn { flex: 1; height: 12px; border-radius: min(var(--br), 6px); background: var(--p); }
	.pv-tabs { display: flex; justify-content: space-around; align-items: center; height: 14px; margin: 0 -6px; padding: 0 6px; background: var(--c); border-top: 1px solid var(--l); }
	.pv-tabs i { width: 10px; height: 4px; border-radius: 2px; background: var(--mf); }
	.pv-tabs i:first-child { background: var(--p); }
</style>
