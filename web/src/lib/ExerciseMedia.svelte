<script>
	// Übungsbild in der Übungshilfe (Hilfe-Sheet, Picker-Details): Strichzeichnung in der Textfarbe der App (SVG inline,
	// currentColor), Bildfolge über „1 · 2 · 3“ durchschaltbar (kein automatisches Abspielen), bei Cardio-Übungen je
	// Gerät. Darunter Hinweis bei ähnlicher Ausführung und Kurz-Nachweis mit Link zur Nachweis-Seite.
	// Ohne Bild bei globalen Übungen ein neutraler Platzhalter mit dem Symbol des Musters; eigene Übungen ohne Fläche.
	import { mediaChoices, mediaUrl, creditLine, creditsHref, altText, loadSvg, cachedSvg } from './media.js';
	import { patternOf } from './exercises.js';
	import Segment from './Segment.svelte';
	import Chip from './Chip.svelte';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import Footprints from '@lucide/svelte/icons/footprints';
	import PersonStanding from '@lucide/svelte/icons/person-standing';
	import MoveHorizontal from '@lucide/svelte/icons/move-horizontal';
	import MoveUp from '@lucide/svelte/icons/move-up';
	import MoveDown from '@lucide/svelte/icons/move-down';
	import HandGrab from '@lucide/svelte/icons/hand-grab';
	import Shield from '@lucide/svelte/icons/shield';
	import BicepsFlexed from '@lucide/svelte/icons/biceps-flexed';
	import Accessibility from '@lucide/svelte/icons/accessibility';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';

	/** ex: Übung aus dem Katalog ({ key, name, kind, pattern, user, … }) */
	let { ex } = $props();

	// Symbol je Muster für den Platzhalter (G): nur zur Orientierung, kein Ersatz für ein Bild.
	const PATTERN_ICONS = {
		knie: Footprints, huefte: PersonStanding, druck_h: MoveHorizontal, druck_v: MoveUp, zug_h: HandGrab, zug_v: MoveDown,
		rumpf: Shield, arm: BicepsFlexed, bein_iso: Footprints, schulterpflege: Accessibility, cardio: HeartPulse, dehnen: StretchHorizontal
	};

	const choices = $derived(mediaChoices(ex));
	let choiceId = $state('own');
	let frameKey = $state(0);
	const choice = $derived(choices.find((c) => c.id === choiceId) || choices[0]);
	const item = $derived(choice?.item);
	const frame = $derived(item ? item.frames[Math.min(frameKey, item.frames.length - 1)] : null);
	const url = $derived(frame ? mediaUrl(frame) : '');
	const placeholder = $derived(!choices.length && ex && !ex.user);
	const Icon = $derived(PATTERN_ICONS[patternOf(ex)] || Dumbbell);
	const frameOptions = $derived(item ? item.frames.map((f, i) => ({ key: i, label: String(i + 1), aria: f.label })) : []);

	let svg = $state('');
	let failed = $state(false);
	$effect(() => {
		const u = url;
		if (!u) return;
		let alive = true;
		svg = cachedSvg(u);
		failed = false;
		if (!svg) loadSvg(u).then((t) => { if (alive) svg = t; }).catch(() => { if (alive) failed = true; });
		return () => { alive = false; };
	});
	function pickChoice(id) {
		choiceId = id;
		frameKey = 0;
	}
</script>

{#if item && frame}
	<figure class="media" data-media={choice.dir}>
		{#if choices.length > 1}
			<div class="devices" role="radiogroup" aria-label="Gerät im Bild">
				{#each choices as c (c.id)}
					<Chip checked={c.id === choice.id} onclick={() => pickChoice(c.id)}>{c.label}</Chip>
				{/each}
			</div>
		{/if}
		<div class="stage" role="img" aria-label={altText(choice.id === 'own' ? ex.name : choice.label, item, frame)} aria-busy={!svg && !failed}>
			{#if svg}
				{@html svg}
			{:else if failed}
				<span class="off"><ImageOff aria-hidden="true" />Bild ohne Netz noch nicht geladen</span>
			{/if}
		</div>
		{#if frameOptions.length > 1}
			<Segment class="frames" size="sm" label="Bild der Bildfolge" options={frameOptions} optionLabel={(o) => o.aria} bind:value={frameKey} />
		{/if}
		<figcaption>
			{#if choice.note}<p class="similar">{choice.note}</p>{/if}
			<p class="credit">{creditLine(item, frame)}</p>
			<a class="credlink" href={creditsHref(choice.dir)}>Bildnachweis</a>
		</figcaption>
	</figure>
{:else if placeholder}
	<div class="media empty" role="img" aria-label="Noch kein Bild für diese Übung">
		<Icon aria-hidden="true" />
		<span>Noch kein Bild</span>
	</div>
{/if}

<style>
	.media { margin: 0 0 4px; display: grid; gap: 8px; }
	.stage { display: grid; place-items: center; height: min(60vw, 260px); background: var(--muted); color: var(--foreground); border-radius: var(--radius-control); padding: 8px; overflow: hidden; }
	.stage :global(svg) { width: 100%; height: 100%; display: block; }
	.off { display: grid; justify-items: center; gap: 6px; font-size: 14px; color: var(--mute); text-align: center; }
	.off :global(svg) { width: 24px; height: 24px; }
	.devices { display: flex; flex-wrap: wrap; gap: 6px; }
	figcaption { display: grid; gap: 2px; }
	figcaption p { margin: 0; }
	.similar { font-size: 14px; color: var(--ink); }
	.credit { font-size: 13px; color: var(--mute); }
	.credlink { display: inline-flex; align-items: center; min-height: 44px; width: fit-content; font-size: 14px; font-weight: 600; color: var(--info-ink); }
	.empty { display: grid; justify-items: center; align-content: center; gap: 6px; min-height: 96px; background: var(--muted); color: var(--mute); border-radius: var(--radius-control); font-size: 14px; }
	.empty :global(svg) { width: 28px; height: 28px; }
</style>
