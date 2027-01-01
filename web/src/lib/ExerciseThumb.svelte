<script module>
	// Ein Beobachter für alle Vorschaubilder (Code-Review 23. 12. 2026, BAUST-09): Vorher legte jede der 132 Zeilen im
	// Katalog einen eigenen IntersectionObserver an.
	const waiting = new Map();
	let shared = null;
	function watch(node, hit) {
		shared ||= new IntersectionObserver((list) => {
			for (const x of list) {
				if (!x.isIntersecting) continue;
				waiting.get(x.target)?.();
				unwatch(x.target);
			}
		}, { rootMargin: '200px 0px' });
		waiting.set(node, hit);
		shared.observe(node);
	}
	function unwatch(node) {
		if (!waiting.delete(node)) return;
		shared?.unobserve(node);
	}
</script>

<script>
	// Vorschaubild einer Übung in Listen und Kacheln (Katalog, 18. 12. 2026): erstes Bild der Folge als Maske in der
	// Textfarbe (die Strichzeichnungen nutzen currentColor, als <img> blieben sie schwarz). Ohne Bild bzw. bevor es
	// geladen ist das Symbol der Bewegung wie im Platzhalter der Anleitung. Rein dekorativ: der Name steht daneben.
	import { mediaOf, mediaUrl } from './media.js';
	import { patternIcon } from './patternIcons.js';
	let { ex, size = 'md', at = 0, class: cls = '' } = $props(); // sm 48 px (Picker), md 64 px (Katalog), lg Kachel
	const frame = $derived(mediaOf(ex?.key)?.item.frames.at(at) || null);
	const Icon = $derived(patternIcon(ex));
	// Erst laden, wenn die Zeile in die Nähe des Bildschirms kommt (132 Zeilen; was Start schon vorab geholt hat, kommt aus dem Cache)
	let seen = $state(typeof IntersectionObserver === 'undefined');
	function lazy(node) {
		if (seen) return;
		watch(node, () => (seen = true));
		return { destroy: () => unwatch(node) };
	}
</script>

<span class="tl-thumb tl-thumb--{size} {cls}" aria-hidden="true" use:lazy>
	{#if !frame}<Icon class="ph" />{:else if seen}<span class="img" style:--src="url('{mediaUrl(frame)}')"></span>{/if}
</span>

<style>
	.tl-thumb { position: relative; flex: none; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius-control); background: var(--muted); color: var(--foreground); }
	.tl-thumb--sm { width: 48px; height: 48px; }
	.tl-thumb--sm .img { inset: 3px; }
	.tl-thumb--md { width: 64px; height: 64px; }
	.tl-thumb--lg { width: 100%; height: 128px; border-radius: 0; }
	.img { position: absolute; inset: 4px; background: currentColor; mask: var(--src) center / contain no-repeat; -webkit-mask: var(--src) center / contain no-repeat; }
	.tl-thumb :global(.ph) { width: 26px; height: 26px; color: var(--icon); }
</style>
