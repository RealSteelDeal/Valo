<script>
	// Lizenzen (Freunde-Paket 3.7 „/ueber“): Schriften (OFL), Symbole (Lucide, ISC), Bibliotheken der App und des
	// Servers; die Übungsbilder (CC BY-SA) mit Urheber je Bild stehen auf den Bildnachweisen. Öffentlich, ohne TabBar.
	import { goto } from '$app/navigation';
	import PageHeader from '$lib/PageHeader.svelte';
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
					<span>{f.use} · © {f.holder} · {licenseName(f.license)}</span>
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
				<li><b>{l.name}</b><span>© {l.holder} · {licenseName(l.license)}</span></li>
			{/each}
		</ul>
	</section>

	<section>
		<SectionTitle icon={Server} title="Server" />
		<ul class="list card">
			{#each SERVER_LIBRARIES as l (l.name)}
				<li><b>{l.name}</b><span>© {l.holder} · {licenseName(l.license)}</span></li>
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
		<a class="btn planlink" href="/einstellungen/bildnachweise"><span><b>Bildnachweise</b><small>Urheber und Lizenz (CC BY-SA) je Bild</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
	</section>
</main>

<style>
	.doc { max-width: 65ch; }
	section { margin-top: var(--section-gap); }
	.list { list-style: none; margin: 0; padding: 4px 14px; display: grid; }
	.list li { display: grid; gap: 2px; padding: 10px 0; font-size: 15px; overflow-wrap: anywhere; }
	.list li + li { border-top: 1px solid var(--line); }
	.list span { color: var(--mute); }
	.muted { color: var(--mute); font-size: 15px; margin: 8px 0 0; }
	.links { display: grid; }
	a:not(.btn) { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; width: fit-content; color: var(--info-ink); font-weight: 600; }
	a :global(svg) { width: 16px; height: 16px; flex: none; }
	.planlink { width: 100%; justify-content: space-between; text-align: left; min-height: var(--row-min-sub); padding: 8px var(--card-pad); gap: 10px; }
	.planlink span:first-child { display: grid; }
	.planlink small { font-weight: 400; color: var(--mute); font-size: 13px; }
	.planlink :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
