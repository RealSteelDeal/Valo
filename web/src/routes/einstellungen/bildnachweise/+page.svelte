<script>
	// Bildnachweise der Übungsbilder (CC BY-SA): je Ordner Verwendung, je Bild Urheber, Titel, Quelle (fester Commit),
	// Vorlage mit früheren Änderungen und Lizenz; unsere Änderungen einmal je Quelle; am Ende die Piktogramme der Cardio-Aktivitäten (eigene Zeichnungen) und die Stockfotos (Unsplash-Lizenz, 18. 12. 2026). Anker `m-<ordner>` je Bild, Sprungliste A–Z. Texte in Alltagssprache: technische Angaben (Dateinamen,
	// englische Vermerke der Vorlage) als Zitat gekennzeichnet; „currentColor“ nur in LICENSES.md und den Metadaten.
	import { goto } from '$app/navigation';
	import { EXERCISE_NAMES as names } from '$lib/exerciseNames';
	import { isNative, SERVER } from '$lib/platform';
	import { creditEntries, creditIndex, MEDIA_SOURCES, MEDIA_GAPS, originalOf, plainChanges, upstreamNoteLabel } from '$lib/media';
	import PageHeader from '$lib/PageHeader.svelte';
	import Dots from '$lib/Dots.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Images from '@lucide/svelte/icons/images';
	import Library from '@lucide/svelte/icons/library';
	import Scale from '@lucide/svelte/icons/scale';
	import Shapes from '@lucide/svelte/icons/shapes';
	import ActivityIcon from '$lib/ActivityIcon.svelte';
	import { ACTIVITIES } from '$lib/cardio';
	import Camera from '@lucide/svelte/icons/camera';
	import { PHOTO_CREDITS, PHOTO_LICENSE } from '$lib/stockPhotos.credits.js';

	// Namen fest im Code statt aus dem Katalog: Die Seite ist auch ohne Anmeldung erreichbar (über „Hilfe und Info“),
	// dann liefert die API keine Übungen, und ein leerer Katalog darf nicht als Kontodaten im Speicher landen.
	// Alphabetisch mit Sprungliste: 120 Karten sind sonst nur durch langes Scrollen zu finden (G)
	const index = creditIndex(creditEntries(names));
	const gaps = MEDIA_GAPS.map((k) => names[k] || k);
	const short = (sha) => sha.slice(0, 7);
	// Ein Eintrag je Foto, auch wenn es an zwei Stellen in zwei Größen liegt (Heute-Karte und Plan)
	const photos = [...new Map(Object.values(PHOTO_CREDITS).map((p) => [p.page, p])).values()].sort((a, b) => a.creator.localeCompare(b.creator, 'de'));
	// Die Dateien liegen auch ohne Anmeldung frei am Server (keine technische Sperre, CC BY-SA 4.0 Abschnitt 2(a)(5)(C)).
	const filesHref = isNative() ? `${SERVER}/media/LICENSES.md` : '/media/LICENSES.md';
	const photoFilesHref = isNative() ? `${SERVER}/fotos/LICENSES.md` : '/fotos/LICENSES.md';

	function back() {
		if (history.length > 1) history.back();
		else goto('/einstellungen');
	}
</script>

<main>
	<PageHeader title="Bildnachweise" {back} sub="Woher Übungsbilder und Fotos stammen und unter welcher Lizenz sie stehen." />

	<section>
		<SectionTitle icon={Scale} title="Lizenz" />
		<div class="card text">
			<!-- Gegliedert statt Absätze mit 40 Wörtern (UX-Prüfung K33); der Inhalt des Nachweises bleibt vollständig -->
			<p>Die Übungsbilder sind Strichzeichnungen aus offenen Sammlungen. Die Fotos von Menschen beim Training haben eine eigene Lizenz, siehe <a href="#fotos">Fotos beim Training</a>. Einige wenige hat die App selbst mit KI erzeugt, wo keine Sammlung eine passende Zeichnung hat.</p>
			<ul class="facts">
				<li>Lizenz: <b>Creative Commons Namensnennung – Weitergabe unter gleichen Bedingungen 4.0</b> (CC BY-SA 4.0). Unter diesen Bedingungen dürfen die Bilder geteilt und bearbeitet werden.</li>
				<li>Die App selbst steht nicht unter dieser Lizenz.</li>
			</ul>
			<p>Für die App sind die Bilder bearbeitet:</p>
			<ul class="facts">
				<li>Linien in der Textfarbe der App (hell und dunkel)</li>
				<li>leerer Rand beschnitten</li>
				<li>Pfade gerundet</li>
				<li>Größenangaben entfernt</li>
			</ul>
			<p>Was an den Bildern einer Quelle geändert ist, steht unter „Quellen“. Bearbeitete Bilder stehen weiter unter CC BY-SA 4.0.</p>
			<p>Ohne Gewähr: Die Lizenzgeber schließen Gewährleistung und Haftung aus (Abschnitt 5 der Lizenz).</p>
			<div class="links">
				<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener">CC BY-SA 4.0 (Übersicht)<ExternalLink aria-hidden="true" /></a>
				<a href="https://creativecommons.org/licenses/by-sa/4.0/legalcode.de" target="_blank" rel="noopener">CC BY-SA 4.0 (Lizenztext)<ExternalLink aria-hidden="true" /></a>
				<a href="https://creativecommons.org/licenses/by-sa/3.0/legalcode" target="_blank" rel="noopener">CC BY-SA 3.0 (Lizenztext, englisch)<ExternalLink aria-hidden="true" /></a>
				<a href={filesHref} rel="external" target="_blank">Alle Bilddateien und Nachweise (frei abrufbar)<ExternalLink aria-hidden="true" /></a>
			</div>
		</div>
	</section>

	<section>
		<SectionTitle icon={Library} title="Quellen" />
		<ul class="card sources">
			{#each Object.entries(MEDIA_SOURCES) as [id, s] (id)}
				<li>
					<b>{s.name}</b>
					{#if s.local}
						<span>Eigene Zeichnungen der App</span>
						<span>Lizenz {s.license}</span>
						<span><b>So entstanden:</b> {s.upstream.changes} {plainChanges(s.changes)}</span>
					{:else}
						<span>{s.author}{id === 'oea' ? ' · KI-generierte Zeichnungen, einzeln geprüft (laut Quelle)' : ''}</span>
						<span>Lizenz {s.license} · Stand {short(s.commit)}</span>
						<span><b>Änderungen für die App:</b> {plainChanges(s.changes)}</span>
						{#if id === 'ek'}<span class="muted">opentraining und wger führen die Everkinetic-Bilder als CC BY-SA 3.0, das Repository als 4.0; Bearbeitungen von 3.0-Material dürfen unter 4.0 stehen.</span>{/if}
						<a href={s.repo} target="_blank" rel="noopener">Quelle öffnen<ExternalLink aria-hidden="true" /></a>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	<section>
		<SectionTitle icon={Images} title="Je Bild" />
		<nav class="jump" aria-label="Nach Anfangsbuchstabe springen">
			{#each index.letters as l (l.letter)}
				<a href="#m-{l.dir}">{l.letter}</a>
			{/each}
		</nav>
		{#each index.sorted as e (e.dir)}
			<article class="card entry" id="m-{e.dir}">
				<h3>{e.users.join(', ')}</h3>
				<p class="muted"><Dots parts={[`„${e.item.title}“`, e.source.name]} /></p>
				<ol>
					{#each e.item.frames as f, i (f.file)}
						{@const orig = originalOf(f, i, e.item)}
						<li>
							{#if e.source.local}
								<span>{e.item.frames.length > 1 ? `Bild ${i + 1}` : 'Bild'}: „{e.item.title}“ ({f.label}), eigene Zeichnung der App, KI-erzeugt, {e.source.license}</span>
							{:else}
								<span>{e.item.frames.length > 1 ? `Bild ${i + 1}` : 'Bild'}: „{e.item.title}“{orig ? ` (${orig})` : ''} von {e.source.author}{e.item.ai ? ' (KI-generiert)' : ''}, {e.source.license}</span>
								<a href={f.url} target="_blank" rel="noopener">Quelle<ExternalLink aria-hidden="true" /></a>
							{/if}
							{#if f.up}
								<span>Nach der {e.source.upstream.name}-Datei „{f.up.title}“ von {e.source.upstream.author}, {e.source.upstream.license}.</span>
								<span class="muted">{upstreamNoteLabel(e.item.src)}: „{e.source.upstream.changes}“</span>
								<a href={f.up.url} target="_blank" rel="noopener">Vorlage<ExternalLink aria-hidden="true" /></a>
							{/if}
						</li>
					{/each}
				</ol>
				{#if e.item.ai && !e.source.local}<p class="muted">{e.source.upstream.changes} Vorlagen: {e.source.upstream.author}.</p>{/if}
			</article>
		{/each}
		{#if gaps.length}
			<p class="muted gaps">Noch ohne Bild (dort steht ein Symbol als Platzhalter): {gaps.join(', ')}. Dafür gibt es in den freien Quellen keine Zeichnung, die zur beschriebenen Ausführung passt.</p>
		{/if}
	</section>

	<section id="piktogramme">
		<SectionTitle icon={Shapes} title="Piktogramme" />
		<div class="card text">
			<p>Die kleinen Piktogramme der Ausdauer-Aktivitäten (Auswahl auf der Timer-Karte, im Abschluss, beim Bearbeiten einer Einheit und einer Routine) sind eigene Zeichnungen der App, ohne fremde Vorlage. Rad, „Gemischt“ und „Gerät nach Wahl“ nutzen Icons aus Lucide (ISC-Lizenz), wie die übrigen Symbole der App. Auch die Figur der Körperkarte „Zuletzt belastet“ im Verlauf ist eine eigene Zeichnung der App, ohne fremde Vorlage.</p>
			<p>Auf der Timer-Karte steht klein das erste Bild des gewählten Geräts aus der Liste oben; Antippen zeigt es groß mit seinem Nachweis. Ohne Bild (draußen) oder bevor es geladen ist, steht dort das Piktogramm.</p>
			<ul class="picts">
				{#each ACTIVITIES as a (a.key)}<li><ActivityIcon key={a.key} />{a.label}</li>{/each}
			</ul>
			<a href="https://lucide.dev/license" target="_blank" rel="noopener">Lucide-Lizenz (ISC)<ExternalLink aria-hidden="true" /></a>
		</div>
	</section>

	<section id="fotos">
		<SectionTitle icon={Camera} title="Fotos beim Training" />
		<div class="card text">
			<p>Die Fotos von Menschen beim Training (Anmelden, Willkommen, Heute-Karte, Routinen, leerer Verlauf) und beim Ausruhen (Pause) stammen von Unsplash. Die {PHOTO_LICENSE.name} erlaubt die Nutzung ohne Nennung; die App nennt die Fotografinnen und Fotografen trotzdem. Für die App sind die Fotos zugeschnitten und verkleinert.</p>
			<a href={PHOTO_LICENSE.url} target="_blank" rel="noopener">{PHOTO_LICENSE.name}<ExternalLink aria-hidden="true" /></a>
			<a href={photoFilesHref} rel="external" target="_blank">Alle Fotodateien und Nachweise (frei abrufbar)<ExternalLink aria-hidden="true" /></a>
		</div>
		<ul class="card sources-list" data-testid="photo-credits">
			{#each photos as p (p.page)}
				<li>
					<b>{p.title}</b>
					<span>Foto: {p.creator}</span>
					<a href={p.page} target="_blank" rel="noopener">Foto auf Unsplash<ExternalLink aria-hidden="true" /></a>
				</li>
			{/each}
		</ul>
	</section>
</main>

<style>
	section { margin-top: var(--section-gap); }
	.text { display: grid; gap: 10px; font-size: var(--fs-base); }
	.text p, .entry p { margin: 0; }
	.facts { margin: 0; padding-left: 1.2em; display: grid; gap: 4px; }
	/* Zweizeilige Links mit Abstand, Symbol hinter dem letzten Wort statt rechts mittig (Korrektur B2, B47) */
	.links { display: grid; gap: 4px; }
	.links a { display: block; padding: 10px 0; line-height: 1.4; }
	.links a :global(svg) { display: inline-block; vertical-align: -2px; margin-left: 6px; }
	a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; color: var(--info-ink); font-weight: 600; }
	a :global(svg) { width: 16px; height: 16px; flex: none; }
	.sources, .sources-list { list-style: none; margin: 0; padding: 4px 14px; display: grid; }
	.sources li, .sources-list li { display: grid; gap: 2px; padding: 10px 0 2px; font-size: var(--fs-base); }
	.sources li + li, .sources-list li + li { border-top: 1px solid var(--border); }
	.muted { color: var(--muted-foreground); font-size: var(--fs-md); }
	.entry { display: grid; gap: 6px; margin-bottom: 10px; scroll-margin-top: 16px; font-size: var(--fs-base); }
	.entry:target { border-color: var(--ring); }
	.entry h3 { margin: 0; font-size: var(--fs-xl); overflow-wrap: anywhere; }
	.entry ol { margin: 0; padding-left: 0; list-style: none; display: grid; gap: 4px; }
	.entry li { display: grid; gap: 0; padding-top: 6px; border-top: 1px solid var(--border); overflow-wrap: anywhere; }
	.gaps { margin: 6px 2px 0; }
	.picts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; font-size: var(--fs-base); }
	.picts li { display: flex; align-items: center; gap: 8px; min-width: 0; }
	.picts :global(.act-ico) { width: 24px; height: 24px; }
	.jump { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 12px; }
	.jump a { justify-content: center; min-width: 44px; min-height: 44px; border: 1px solid var(--control-border); border-radius: var(--radius-control); background: var(--card); }
</style>
