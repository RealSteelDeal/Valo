<script>
	// „Hilfe und Info“ (bis 28. 12. 2026 „Über die App“; Freunde-Paket 3.7 „/ueber“, D20): öffentlich, ohne Anmeldung und ohne TabBar. Stand der App
	// (Build) und des Servers (Commit aus /api/about), Betreiberangaben, Links zu Datenschutz, Lizenzen und
	// Bildnachweisen, Quellen der Rechnungen.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { version } from '$app/environment';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import { operatorLines, serverLocation, shortVersion, loadAbout, appBuild, aboutState } from '$lib/privacy';
	import Info from '@lucide/svelte/icons/info';
	import UserRound from '@lucide/svelte/icons/user-round';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Calculator from '@lucide/svelte/icons/calculator';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Shield from '@lucide/svelte/icons/shield';
	import FileText from '@lucide/svelte/icons/file-text';
	import Images from '@lucide/svelte/icons/images';

	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import SettingLink from '$lib/SettingLink.svelte';
	import { openReport } from '$lib/report.svelte.js';

	let about = $state(null);
	let loaded = $state(false);
	onMount(() => {
		loadAbout().then((a) => { about = a; loaded = true; });
	});
	const state = $derived(aboutState(loaded, about));
	const operator = $derived(operatorLines(about, state));

	function back() {
		if (history.length > 1) history.back();
		else goto(pb.authStore.isValid ? '/einstellungen' : '/');
	}
</script>

<main class="doc">
	<PageHeader title="Hilfe und Info" {back} sub="Valo: Einheiten im Studio erfassen und auswerten." />

	{#if pb.authStore.isValid}
		<!-- L-Z10: Melden auch als Zeile, öffnet dasselbe Sheet wie die Sprechblase oben -->
		<div class="tl-acc report"><SettingLink icon={MessageCircle} title="Fehler oder Idee melden" aria-haspopup="dialog" data-report-row onclick={openReport} /></div>
	{/if}

	<section>
		<SectionTitle icon={Info} title="Stand" />
		<dl class="facts card" aria-busy={state === 'loading'}>
			<div><dt>App</dt><dd>{appBuild(version)}</dd></div>
			<div><dt>Server</dt><dd>{shortVersion(about?.version, state)}</dd></div>
		</dl>
	</section>

	<section>
		<SectionTitle icon={UserRound} title="Betreiber" />
		<dl class="facts card" aria-busy={state === 'loading'}>
			{#each operator as o (o.label)}<div><dt>{o.label}</dt><dd>{o.value}</dd></div>{/each}
			<div><dt>Server-Standort</dt><dd>{serverLocation(about, state)}</dd></div>
		</dl>
		{#if state === 'offline'}<p class="muted" role="status">Diese Angaben kommen vom Server; ohne Netz stehen sie hier nicht.</p>{/if}
		<p>Privates Angebot ohne Werbung und ohne Bezahlung. Die App ersetzt keine ärztliche oder therapeutische Beratung.</p>
	</section>

	<section>
		<SectionTitle icon={ScrollText} title="Rechtliches" />
		<!-- Link-Zeilen wie in den Einstellungen statt umrandeter Knöpfe (Korrektur B2, B44) -->
		<div class="tl-acc">
			<a class="tl-acc-link" href="/datenschutz"><span class="dc-icon" aria-hidden="true"><Shield /></span><span class="dc-body"><span class="dc-title">Datenschutz</span><span class="dc-teaser">Was gespeichert wird und deine Rechte</span></span><ChevronRight class="dc-chev" aria-hidden="true" /></a>
			<a class="tl-acc-link" href="/ueber/lizenzen"><span class="dc-icon" aria-hidden="true"><FileText /></span><span class="dc-body"><span class="dc-title">Lizenzen</span><span class="dc-teaser">Schriften, Symbole und Bibliotheken</span></span><ChevronRight class="dc-chev" aria-hidden="true" /></a>
			<a class="tl-acc-link" href="/einstellungen/bildnachweise"><span class="dc-icon" aria-hidden="true"><Images /></span><span class="dc-body"><span class="dc-title">Bildnachweise</span><span class="dc-teaser">Herkunft und Lizenzen der Übungsbilder</span></span><ChevronRight class="dc-chev" aria-hidden="true" /></a>
		</div>
	</section>

	<section>
		<SectionTitle icon={Calculator} title="Grundlagen der Rechnungen" />
		<p>Die Anleitungen zu den Übungen sind allgemeines Trainingswissen, nicht fachlich geprüft.</p>
		<!-- L-T56: Quellenliste mit mehreren Absätzen als Disclosure (Ebene 2), nicht als Info-Blase -->
		<Disclosure summary="Quellen" class="srcs">
			<ul class="plain">
				<li><b>Kalorien:</b> Grundumsatz nach Schofield (FAO/WHO/UNU 2004), Aktivitäten mit den MET-Werten des 2024 Adult Compendium of Physical Activities; angezeigt als Bereich.</li>
				<li><b>Körper:</b> BMI nach WHO, eingeordnet nach NICE NG246; Taille zu Größe nach NICE NG246.</li>
				<li><b>Puls:</b> HFmax nach Tanaka, Ausdauer-Puls über die Herzfrequenzreserve (Karvonen) bzw. HFmax; nur zur Orientierung, der Sprechtest entscheidet.</li>
				<li><b>Training:</b> Hinweise, Tipps und Planvorschläge nennen ihre Quellen jeweils unter dem i-Knopf.</li>
			</ul>
		</Disclosure>
	</section>
</main>

<style>
	.doc { max-width: 65ch; }
	.doc p, .doc li { font-size: var(--fs-xl); line-height: 1.6; }
	.doc p { margin: 8px 0 0; }
	.doc p.muted { color: var(--muted-foreground); font-size: var(--fs-base); }
	section { margin-top: var(--section-gap); }
	.report { margin-top: var(--section-head-gap); }
	.plain { margin: 8px 0 0; padding-left: 20px; display: grid; gap: 8px; }
	.doc :global(.srcs) { margin-top: 12px; }
	.facts { margin: 0; display: grid; gap: 8px; }
	.facts div { display: grid; grid-template-columns: minmax(0, 9em) minmax(0, 1fr); gap: 8px; }
	.facts dt { color: var(--muted-foreground); }
	.facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
</style>
