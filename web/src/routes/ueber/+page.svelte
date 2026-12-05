<script>
	// Über die App (Freunde-Paket 3.7 „/ueber“, D20): öffentlich, ohne Anmeldung und ohne TabBar. Stand der App
	// (Build) und des Servers (Commit aus /api/about), Betreiberangaben, Links zu Datenschutz, Lizenzen und
	// Bildnachweisen, Quellen der Rechnungen.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { version } from '$app/environment';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import { operatorLines, serverLocation, shortVersion, loadAbout, appBuild, aboutState } from '$lib/privacy';
	import Info from '@lucide/svelte/icons/info';
	import UserRound from '@lucide/svelte/icons/user-round';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Calculator from '@lucide/svelte/icons/calculator';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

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
	<PageHeader title="Über die App" {back} sub="Trainingslog: Trainings im Studio erfassen und auswerten." />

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
		<a class="btn planlink" href="/datenschutz"><span><b>Datenschutz</b><small>Was gespeichert wird und deine Rechte</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
		<a class="btn planlink" href="/ueber/lizenzen"><span><b>Lizenzen</b><small>Schriften, Symbole und Bibliotheken</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
		<a class="btn planlink" href="/einstellungen/bildnachweise"><span><b>Bildnachweise</b><small>Herkunft und Lizenzen der Übungsbilder</small></span><ChevronRight class="chev" aria-hidden="true" /></a>
	</section>

	<section>
		<SectionTitle icon={Calculator} title="Grundlagen der Rechnungen" />
		<ul class="plain">
			<li><b>Kalorien:</b> Grundumsatz nach Schofield (FAO/WHO/UNU 2004), Aktivitäten mit den MET-Werten des 2024 Adult Compendium of Physical Activities; angezeigt als Bereich.</li>
			<li><b>Körper:</b> BMI nach WHO, eingeordnet nach NICE NG246; Taille zu Größe nach NICE NG246.</li>
			<li><b>Puls:</b> HFmax nach Tanaka, Zone 2 über die Herzfrequenzreserve (Karvonen) bzw. HFmax; nur zur Orientierung, der Sprechtest entscheidet.</li>
			<li><b>Training:</b> Hinweise, Tipps und Planvorschläge nennen ihre Quellen jeweils unter dem i-Knopf. Die Hilfetexte zu den Übungen sind allgemeines Trainingswissen, nicht fachlich geprüft.</li>
		</ul>
	</section>
</main>

<style>
	.doc { max-width: 65ch; }
	.doc p, .doc li { font-size: 17px; line-height: 1.6; }
	.doc p { margin: 8px 0 0; }
	.doc p.muted { color: var(--mute); font-size: 15px; }
	section { margin-top: var(--section-gap); }
	.plain { margin: 0; padding-left: 20px; display: grid; gap: 8px; }
	.facts { margin: 0; display: grid; gap: 8px; }
	.facts div { display: grid; grid-template-columns: minmax(0, 9em) minmax(0, 1fr); gap: 8px; }
	.facts dt { color: var(--mute); }
	.facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
	.planlink { width: 100%; justify-content: space-between; text-align: left; min-height: var(--row-min-sub); padding: 8px var(--card-pad); gap: 10px; }
	.planlink + .planlink { margin-top: 8px; }
	.planlink span:first-child { display: grid; }
	.planlink small { font-weight: 400; color: var(--mute); font-size: 13px; }
	.planlink :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
</style>
