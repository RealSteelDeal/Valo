<script>
	// Vorschaubild links am Namen eines Schritts der Einheit (ruhige Einheit, 18. 12. 2026): bei Kraft- und Dehnübungen
	// (`exercise`) das Bild der Übung, bei Ausdauer das erste Bild des gewählten Geräts; klein (`small`, `deco`) auch in
	// den Gerät-Kacheln. Strichzeichnung inline in der Textfarbe, wie in der Anleitung. Bis das Bild geladen ist, ohne Netz
	// (noch nicht im Cache) und bei Aktivitäten ohne Bild (draußen) steht bei Geräten das Piktogramm der Aktivität in der
	// Fläche, bei Übungen bleibt sie leer; ohne Status-Text, der Hinweis „Bild noch nicht geladen“ steht im Namen der
	// Fläche und groß in der Anleitung.
	// Mit `onopen` ist die Fläche ein Knopf: Sie öffnet die Anleitung (ExerciseSheet) mit diesem Gerät bzw. dieser Übung
	// (großes Bild und Bildnachweis direkt am Bild, CC BY-SA 3(a)(2)). Als Knopf trägt sie einen Rahmen in --control-border
	// (≥ 3 : 1 wie jedes Bedienelement) und unten rechts das Info-Symbol; die bloße Anzeige (draußen) hat beides nicht,
	// damit man antippbar und nicht antippbar unterscheidet.
	import { onMount } from 'svelte';
	import Info from '@lucide/svelte/icons/info';
	import { activityThumb, exerciseThumb, thumbAlt, loadSvg, cachedSvg, loadProblem } from './media.js';
	import ActivityIcon from './ActivityIcon.svelte';

	/** key: Aktivität bzw. mit `exercise` der Key einer Übung; label: ihr Name; help: Name des Knopfs; onopen: öffnet die Anleitung;
	    deco: nur Schmuck in einem Knopf mit eigenem Namen, small: 32 px */
	let { key, label, help = '', exercise = false, onopen = null, deco = false, small = false } = $props();

	// Übungen (18. 12. 2026): Bild der Kraft- bzw. Dehnübung; bis es geladen ist, bleibt die Fläche leer (kein Piktogramm)
	const thumb = $derived(exercise ? exerciseThumb(key) : activityThumb(key));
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
	const alt = $derived(exercise && shown !== 'bild' ? `${label}: Bild noch nicht geladen${shown === 'offline' ? ' – es braucht einmal Netz.' : ''}` : thumbAlt(label, shown, thumb?.media.note));
</script>

{#snippet inner()}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- eigene SVG-Datei, über safeSvg (media.js) geprüft -->
	{#if shown === 'bild'}{@html svg}{:else if !exercise}<ActivityIcon {key} class="pict" />{/if}
{/snippet}

{#if onopen}
	<button type="button" class="thumb" data-thumb={key} data-state={shown} aria-label="{help} – {alt}" aria-haspopup="dialog" onclick={onopen}>{@render inner()}<span class="tap" aria-hidden="true"><Info /></span></button>
{:else if deco}
	<!-- Bild in einem Knopf mit eigenem Namen (Gerät-Kacheln): nur Schmuck -->
	<span class="thumb" class:small data-thumb={key} data-state={shown} aria-hidden="true">{@render inner()}</span>
{:else}
	<div class="thumb" data-thumb={key} data-state={shown} role="img" aria-label={alt} aria-busy={shown === 'laden'}>{@render inner()}</div>
{/if}

<style>
	.thumb {
		position: relative; width: 56px; height: 56px; flex: none; padding: 4px; display: grid; place-items: center; overflow: hidden;
		background: var(--muted); color: var(--foreground); border: 0; border-radius: var(--radius-control);
	}
	.thumb.small { width: 32px; height: 32px; padding: 2px; background: transparent; }
	.thumb.small :global(svg.pict) { width: 22px; height: 22px; }
	button.thumb { border: 1px solid var(--control-border); }
	.thumb :global(svg) { width: 100%; height: 100%; display: block; }
	.thumb :global(svg.pict) { width: 30px; height: 30px; }
	.tap {
		position: absolute; right: 2px; bottom: 2px; width: 18px; height: 18px; display: grid; place-items: center;
		border-radius: 50%; background: var(--card); color: var(--icon);
	}
	.thumb .tap :global(svg) { width: 14px; height: 14px; }
</style>
