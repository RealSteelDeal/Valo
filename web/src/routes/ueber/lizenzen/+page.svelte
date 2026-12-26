<script>
	// Lizenzen (Freunde-Paket 3.7 „/ueber“): Schriften (OFL), Symbole (Lucide, ISC), Bibliotheken der App und des
	// Servers; die Übungsbilder (CC BY-SA) mit Urheber je Bild stehen auf den Bildnachweisen. Öffentlich, ohne TabBar.
	import { goto } from '$app/navigation';
	import PageHeader from '$lib/PageHeader.svelte';
	import Dots from '$lib/Dots.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import { FONTS, LIBRARIES, SERVER_LIBRARIES, LICENSE_URLS } from '$lib/licenses';
	import { isNative, SERVER } from '$lib/platform';
	import Type from '@lucide/svelte/icons/type';
	import Package from '@lucide/svelte/icons/package';
	import Server from '@lucide/svelte/icons/server';
	import Images from '@lucide/svelte/icons/images';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	function back() {
		if (history.length > 1) history.back();
		else goto('/ueber');
	}
	// In der iPhone-App öffnet ein neuer Tab Safari; dort gibt es capacitor://localhost nicht (wie die Bildnachweise).
	const fileHref = (f) => (isNative() ? `${SERVER}${f}` : f);
	const licenseName = (l) => (l === 'OFL-1.1' ? 'SIL Open Font License 1.1' : `${l}-Lizenz`);
</script>

<main class="doc">
	<PageHeader title="Lizenzen" {back} sub="Freie Schriften, Symbole und Bibliotheken, aus denen die App besteht." />

	<section>
		<SectionTitle icon={Type} title="Schriften" />
		<ul class="list card">
			{#each FONTS as f (f.name)}
				<li>
					<b>{f.name}</b>
					<span><Dots parts={[f.use, `© ${f.holder}`, licenseName(f.license)]} /></span>
					{#if f.file}<a href={fileHref(f.file)} rel="external" target="_blank">Lizenztext<ExternalLink aria-hidden="true" /></a>{/if}
				</li>
			{/each}
		</ul>
		<p class="muted">Die Schriften liegen auf dem Server der App; sie werden nicht von fremden Servern geladen.</p>
		<a class="ext" href={LICENSE_URLS['OFL-1.1']} target="_blank" rel="noopener">SIL Open Font License 1.1<ExternalLink aria-hidden="true" /></a>
	</section>

	<section>
		<SectionTitle icon={Package} title="Bibliotheken der App" />
		<ul class="list card">
			{#each LIBRARIES as l (l.name)}
				<li><b>{l.name}</b><span><Dots parts={[`© ${l.holder}`, licenseName(l.license)]} /></span></li>
			{/each}
		</ul>
	</section>

	<section>
		<SectionTitle icon={Server} title="Server" />
		<ul class="list card">
			{#each SERVER_LIBRARIES as l (l.name)}
				<li><b>{l.name}</b><span><Dots parts={[`© ${l.holder}`, licenseName(l.license)]} /></span></li>
			{/each}
		</ul>
		<div class="links">
			<a class="ext" href={LICENSE_URLS.MIT} target="_blank" rel="noopener">MIT-Lizenz<ExternalLink aria-hidden="true" /></a>
			<a class="ext" href={LICENSE_URLS.ISC} target="_blank" rel="noopener">ISC-Lizenz<ExternalLink aria-hidden="true" /></a>
			<a class="ext" href={LICENSE_URLS['0BSD']} target="_blank" rel="noopener">0BSD-Lizenz<ExternalLink aria-hidden="true" /></a>
		</div>
	</section>

	<section>
		<SectionTitle icon={Images} title="Übungsbilder" />
		<div class="tl-acc"><a class="tl-acc-link" href="/einstellungen/bildnachweise"><span class="dc-icon" aria-hidden="true"><Images /></span><span class="dc-body"><span class="dc-title">Bildnachweise</span><span class="dc-teaser">Urheber und Lizenz (CC BY-SA) je Bild</span></span><ChevronRight class="dc-chev" aria-hidden="true" /></a></div>
	</section>
</main>

<style>
	.doc { max-width: 65ch; }
	section { margin-top: var(--section-gap); }
	.list { list-style: none; margin: 0; padding: 4px 14px; display: grid; }
	.list li { display: grid; gap: 2px; padding: 10px 0; font-size: var(--fs-base); overflow-wrap: anywhere; }
	.list li + li { border-top: 1px solid var(--border); }
	.list span { color: var(--muted-foreground); }
	.muted { color: var(--muted-foreground); font-size: var(--fs-base); margin: 8px 0 0; }
	.links { display: grid; }
	a:not(.btn, .tl-acc-link) { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; color: var(--info-ink); font-weight: 600; }
	a:not(.tl-acc-link) :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
