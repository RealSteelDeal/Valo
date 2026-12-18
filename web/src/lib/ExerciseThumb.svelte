<script>
	// Vorschaubild einer Übung in Listen und Kacheln (Katalog, 18. 12. 2026): erstes Bild der Folge als Maske in der
	// Textfarbe (die Strichzeichnungen nutzen currentColor, als <img> blieben sie schwarz). Ohne Bild bzw. bevor es
	// geladen ist das Symbol der Bewegung wie im Platzhalter der Anleitung. Rein dekorativ: der Name steht daneben.
	import { mediaOf, mediaUrl } from './media.js';
	import { patternIcon } from './patternIcons.js';
	let { ex, size = 'md', class: cls = '' } = $props();
	const frame = $derived(mediaOf(ex?.key)?.item.frames[0] || null);
	const Icon = $derived(patternIcon(ex));
</script>

<span class="tl-thumb tl-thumb--{size} {cls}" aria-hidden="true">
	{#if !frame}<Icon class="ph" />{:else}<span class="img" style:--src="url('{mediaUrl(frame)}')"></span>{/if}
</span>

<style>
	.tl-thumb { position: relative; flex: none; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius-control); background: var(--muted); color: var(--foreground); }
	.tl-thumb--md { width: 64px; height: 64px; }
	.tl-thumb--lg { width: 100%; height: 128px; border-radius: 0; }
	.img { position: absolute; inset: 4px; background: currentColor; mask: var(--src) center / contain no-repeat; -webkit-mask: var(--src) center / contain no-repeat; }
	.tl-thumb :global(.ph) { width: 26px; height: 26px; color: var(--icon); }
</style>
