<script>
	import { radioGroup } from './radioGroup.js';
	// Übungsbild in der Übungshilfe (Hilfe-Sheet, Picker-Details): Strichzeichnung in der Textfarbe der App (SVG inline,
	// currentColor), Bildfolge über „1 · 2 · 3“ durchschaltbar (kein automatisches Abspielen), bei Cardio-Übungen je
	// Gerät (Chips unter dem Bild mit sichtbarer Beschriftung „Gerät im Bild“). Darunter Hinweis bei ähnlicher
	// Ausführung, Kurz-Nachweis und der Nachweis des Bilds zum Aufklappen – ohne Seitenwechsel, weil das Bild nur in
	// Sheets steht (Einheit, Nachtragen, Trainingsprofil); die Sammelseite liegt unter Einstellungen → „Über die App“.
	// Ohne Bild bei globalen Übungen ein neutraler Platzhalter mit dem Symbol des Musters; eigene Übungen ohne Fläche.
	import { onMount } from 'svelte';
	import { mediaChoices, initialChoice, mediaUrl, creditLine, frameCredit, altText, loadSvg, cachedSvg, loadProblem } from './media.js';
	import { patternOf } from './exercises.js';
	import Segment from './Segment.svelte';
	import Chip from './Chip.svelte';
	import Disclosure from './Disclosure.svelte';
	import ExternalLink from '@lucide/svelte/icons/external-link';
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

	/** ex: Übung aus dem Katalog ({ key, name, kind, pattern, user, … }); `device` = in der Einheit gewähltes Gerät (vorausgewählt) */
	let { ex } = $props();

	// Symbol je Muster für den Platzhalter (G): nur zur Orientierung, kein Ersatz für ein Bild.
	const PATTERN_ICONS = {
		knie: Footprints, huefte: PersonStanding, druck_h: MoveHorizontal, druck_v: MoveUp, zug_h: HandGrab, zug_v: MoveDown,
		rumpf: Shield, arm: BicepsFlexed, bein_iso: Footprints, schulterpflege: Accessibility, cardio: HeartPulse, dehnen: StretchHorizontal
	};

	const choices = $derived(mediaChoices(ex));
	let picked = $state(null);
	const choiceId = $derived(picked ?? initialChoice(choices, ex?.device));
	let frameKey = $state(0);
	const choice = $derived(choices.find((c) => c.id === choiceId) || choices[0]);
	const item = $derived(choice?.item);
	const frame = $derived(item ? item.frames[Math.min(frameKey, item.frames.length - 1)] : null);
	const url = $derived(frame ? mediaUrl(frame) : '');
	const placeholder = $derived(!choices.length && ex && !ex.user);
	const Icon = $derived(PATTERN_ICONS[patternOf(ex)] || Dumbbell);
	const frameOptions = $derived(item ? item.frames.map((f, i) => ({ key: i, label: String(i + 1), aria: f.label })) : []);
	const credit = $derived(item && frame ? frameCredit(item, frame) : null);
	const uid = $props.id();

	let svg = $state('');
	/** '' | 'offline' (noch nicht im Cache, kein Netz) | 'missing' (Bild fehlt oder ungültig) */
	let failed = $state('');
	let attempt = $state(0);
	$effect(() => {
		const u = url;
		attempt;
		if (!u) return;
		let alive = true;
		svg = cachedSvg(u);
		failed = '';
		if (!svg) loadSvg(u).then((t) => { if (alive) svg = t; }).catch((e) => { if (alive) failed = loadProblem(e); });
		return () => { alive = false; };
	});
	// Wieder Netz: ein fehlendes Bild gleich neu laden, ohne das Sheet zu schließen.
	onMount(() => {
		const retry = () => { if (failed === 'offline') attempt++; };
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	});
	function pickChoice(id) {
		picked = id;
		frameKey = 0;
	}
</script>

{#if item && frame}
	<figure class="media" data-media={choice.dir}>
		<!-- Ohne Bild keine Rolle img: Sonst läse ein Screenreader die Zeichnung vor und nicht den Hinweis. -->
		{#if failed}
			<div class="stage off">
				<p><ImageOff aria-hidden="true" />{failed === 'offline' ? 'Bild noch nicht geladen – es braucht einmal Netz.' : 'Bild gerade nicht verfügbar.'}</p>
			</div>
		{:else}
			<div class="stage" role="img" aria-label={altText(choice.id === 'own' ? ex.name : choice.label, item, frame)} aria-busy={!svg}>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- eigene SVG-Datei, über safeSvg (media.js) geprüft -->
				{#if svg}{@html svg}{/if}
			</div>
		{/if}
		{#if frameOptions.length > 1 && !failed}
			<Segment class="frames" size="sm" label="Bild der Bildfolge" options={frameOptions} optionLabel={(o) => o.aria} bind:value={frameKey} />
		{/if}
		{#if choices.length > 1}
			<div class="devices">
				<span class="devlabel" id="{uid}-dev">Gerät im Bild</span>
				<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="{uid}-dev">
					{#each choices as c (c.id)}
						<Chip glow={false} checked={c.id === choice.id} onclick={() => pickChoice(c.id)}>{c.label}</Chip>
					{/each}
				</div>
			</div>
		{/if}
		<figcaption>
			{#if choice.note}<p class="similar">{choice.note}</p>{/if}
			<p class="credit">{creditLine(item, frame)}</p>
			{#if credit}
				<Disclosure summary="Bildnachweis" variant="info" class="credits">
					<div class="credbody">
						<p>„{credit.title}“{credit.original ? ` (${credit.original})` : ''} von {credit.author} ({credit.source}){credit.ai ? ', KI-generiert' : ''}, {credit.license}.</p>
						<a href={credit.url} target="_blank" rel="noopener">Quelle<ExternalLink aria-hidden="true" /></a>
						{#if credit.up}
							<p>Nach der {credit.up.name}-Datei „{credit.up.file}“ von {credit.up.author}, {credit.up.license}.</p>
							<a href={credit.up.url} target="_blank" rel="noopener">Vorlage<ExternalLink aria-hidden="true" /></a>
						{/if}
						<p><b>Änderungen für die App:</b>{' '}{credit.changes}</p>
						<a href={credit.licenseUrl} target="_blank" rel="noopener">Lizenz {credit.license}<ExternalLink aria-hidden="true" /></a>
						<!-- kein Link: das Sheet liegt oft über der Einheit, ein Seitenwechsel würde sie verlassen -->
						<p class="all">Alle Bildnachweise stehen in den Einstellungen unter „Über die App“.</p>
					</div>
				</Disclosure>
			{/if}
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
	/* Ohne Bild so niedrig wie der Platzhalter, damit Ausführung und Hinweise im ersten Blick bleiben. */
	.stage.off { height: auto; min-height: 96px; }
	.off p { margin: 0; display: grid; justify-items: center; gap: 6px; font-size: var(--fs-md); color: var(--mute); text-align: center; }
	.off :global(svg) { width: 24px; height: 24px; }
	.devices { display: grid; gap: 4px; }
	.devlabel { font-size: var(--fs-md); color: var(--mute); }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	figcaption { display: grid; gap: 2px; }
	figcaption p { margin: 0; }
	.similar { font-size: var(--fs-md); color: var(--ink); }
	.credit { font-size: var(--fs-sm); color: var(--mute); }
	.credbody { display: grid; gap: 2px; padding-bottom: 4px; font-size: var(--fs-md); overflow-wrap: anywhere; }
	.credbody a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; font-weight: 600; color: var(--info-ink); }
	.credbody a :global(svg) { width: 16px; height: 16px; flex: none; }
	.all { color: var(--mute); }
	.empty { display: grid; justify-items: center; align-content: center; gap: 6px; min-height: 96px; background: var(--muted); color: var(--mute); border-radius: var(--radius-control); font-size: var(--fs-md); }
	.empty :global(svg) { width: 28px; height: 28px; }
</style>
