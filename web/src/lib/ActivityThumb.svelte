<script>
	// Vorschaubild auf der Timer-Karte der Einheit: erstes Bild des gewählten Geräts (Strichzeichnung inline in der
	// Textfarbe, wie in der Übungshilfe), klein neben dem Titel, damit Timer-Ring und Bedienung im ersten Blick bleiben.
	// Bis das Bild geladen ist, ohne Netz (noch nicht im Cache) und bei Aktivitäten ohne Bild (draußen) steht das
	// Piktogramm der Aktivität in der Fläche – wie der Platzhalter der Übungshilfe, ohne Status-Text auf der Karte; der
	// Hinweis „Bild noch nicht geladen“ steht im Namen der Fläche und groß in der Übungshilfe.
	// Mit `onopen` ist die Fläche der Hilfe-Knopf der Karte: Sie öffnet die Übungshilfe mit diesem Gerät (großes Bild und
	// Bildnachweis direkt am Bild, CC BY-SA 3(a)(2)). Als Knopf trägt sie einen Rahmen in --control-border (≥ 3 : 1 wie jedes
	// Bedienelement) und unten rechts das Info-Symbol des bisherigen Hilfe-Knopfs; die bloße Anzeige (draußen) hat beides
	// nicht, damit man antippbar und nicht antippbar unterscheidet.
	import { onMount } from 'svelte';
	import Info from '@lucide/svelte/icons/info';
	import { activityThumb, thumbAlt, loadSvg, cachedSvg, loadProblem } from './media.js';
	import ActivityIcon from './ActivityIcon.svelte';

	/** key: Aktivität; label: ihr Name; help: Name des Knopfs („Hilfe zu Ausdauer“); onopen: öffnet die Übungshilfe */
	let { key, label, help = '', onopen = null } = $props();

	const thumb = $derived(activityThumb(key));
	let svg = $state('');
	/** '' | 'offline' | 'missing' */
	let failed = $state('');
	let attempt = $state(0);
	$effect(() => {
		const u = thumb?.url;
		attempt;
		svg = u ? cachedSvg(u) : '';
		failed = '';
		if (!u || svg) return;
		let alive = true;
		loadSvg(u).then((t) => { if (alive) svg = t; }).catch((e) => { if (alive) failed = loadProblem(e); });
		return () => { alive = false; };
	});
	onMount(() => {
		const retry = () => { if (failed === 'offline') attempt++; };
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	});

	const shown = $derived(!thumb ? 'piktogramm' : svg ? 'bild' : failed || 'laden');
	const alt = $derived(thumbAlt(label, shown, thumb?.media.note));
</script>

{#snippet inner()}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- eigene SVG-Datei, über safeSvg (media.js) geprüft -->
	{#if shown === 'bild'}{@html svg}{:else}<ActivityIcon {key} class="pict" />{/if}
{/snippet}

{#if onopen}
	<button type="button" class="thumb" data-thumb={key} data-state={shown} aria-label="{help} – {alt}" aria-haspopup="dialog" onclick={onopen}>{@render inner()}<span class="tap" aria-hidden="true"><Info /></span></button>
{:else}
	<div class="thumb" data-thumb={key} data-state={shown} role="img" aria-label={alt} aria-busy={shown === 'laden'}>{@render inner()}</div>
{/if}

<style>
	.thumb {
		position: relative; width: 56px; height: 56px; flex: none; padding: 4px; display: grid; place-items: center; overflow: hidden;
		background: var(--muted); color: var(--foreground); border: 0; border-radius: var(--radius-control);
	}
	button.thumb { border: 1px solid var(--control-border); }
	.thumb :global(svg) { width: 100%; height: 100%; display: block; }
	.thumb :global(svg.pict) { width: 30px; height: 30px; }
	.tap {
		position: absolute; right: 2px; bottom: 2px; width: 18px; height: 18px; display: grid; place-items: center;
		border-radius: 50%; background: var(--card); color: var(--icon);
	}
	.thumb .tap :global(svg) { width: 14px; height: 14px; }
</style>
