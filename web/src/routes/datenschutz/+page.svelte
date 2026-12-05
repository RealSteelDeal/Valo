<script>
	// Datenschutzerklärung (Freunde-Paket 3.7, 6.3, D20/D21): öffentlich, ohne Anmeldung und ohne TabBar, vorgerendert
	// und über die App-Shell auch offline erreichbar. Betreiber, Standort und Sicherungen kommen zur Laufzeit aus
	// /api/about (bis zur Antwort „wird geladen …“, ohne Netz „ohne Netz nicht abrufbar“ mit Hinweis, fehlt ein Wert: „Angaben folgen“). Entwurf ohne Rechtsberatung (Konzept 10).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Message from '$lib/Message.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import {
		POLICY_VERSION, POLICY_DATE, DRAFT_NOTE, PRIVACY_SUMMARY, CORE_POINTS, DATA_CATEGORIES, LEGAL_BASIS, RECIPIENTS,
		RIGHTS, RETENTION, NOTIFY_TEXT, POLICY_CHANGES, backupRetention, operatorLines, serverLocation, loadAbout, aboutState, fmtDate
	} from '$lib/privacy';
	import { STORAGE, STORES, storageGroups } from '$lib/storageInfo';
	import UserRound from '@lucide/svelte/icons/user-round';
	import Database from '@lucide/svelte/icons/database';
	import LockOpen from '@lucide/svelte/icons/lock-open';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Clock from '@lucide/svelte/icons/clock';
	import Scale from '@lucide/svelte/icons/scale';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Bell from '@lucide/svelte/icons/bell';
	import FileText from '@lucide/svelte/icons/file-text';

	let about = $state(null);
	let loaded = $state(false);
	onMount(() => {
		loadAbout().then((a) => { about = a; loaded = true; });
	});
	const state = $derived(aboutState(loaded, about));
	const operator = $derived(operatorLines(about, state));
	const backups = $derived(backupRetention(about, state));
	const groups = storageGroups(STORAGE).filter((g) => g.items.length);

	function back() {
		if (history.length > 1) history.back();
		else goto(pb.authStore.isValid ? '/einstellungen' : '/');
	}
</script>

<main class="doc">
	<PageHeader title="Datenschutz" {back} sub="Was die App speichert, wer es sehen kann und welche Rechte du hast." />

	<p class="lead">{PRIVACY_SUMMARY}</p>
	<ul class="points">
		{#each CORE_POINTS as p (p)}<li>{p}</li>{/each}
	</ul>

	<section>
		<SectionTitle icon={UserRound} title="Wer verantwortlich ist" />
		<dl class="facts card" aria-busy={state === 'loading'}>
			{#each operator as o (o.label)}<div><dt>{o.label}</dt><dd>{o.value}</dd></div>{/each}
			<div><dt>Server-Standort</dt><dd>{serverLocation(about, state)}</dd></div>
		</dl>
		{#if state === 'offline'}<p class="muted" role="status">Diese Angaben kommen vom Server; ohne Netz stehen sie hier nicht.</p>{/if}
	</section>

	<section>
		<SectionTitle icon={Database} title="Was gespeichert wird und wofür" />
		<ul class="cats">
			{#each DATA_CATEGORIES as c (c.title)}
				<li><b>{c.title}</b><span>{c.text}</span><span class="muted">Wofür: {c.why}</span></li>
			{/each}
		</ul>
		<p>{LEGAL_BASIS}</p>
		<p>Die App richtet sich an Personen ab 14 Jahren. Sie ersetzt keine ärztliche oder therapeutische Beratung.</p>
	</section>

	<section>
		<SectionTitle icon={LockOpen} title="Verschlüsselung" />
		<p>Zwischen App und Server ist jede Verbindung verschlüsselt (HTTPS). Eine Verschlüsselung auf deinem Gerät, die auch der Betreiber nicht aufheben kann, gibt es noch nicht; deshalb liegen deine Angaben am Server lesbar (siehe oben). Passwörter liegen nur als Hash vor, auch der Betreiber kennt sie nicht; er kann ein Passwort aber zurücksetzen.</p>
	</section>

	<section>
		<SectionTitle icon={Share2} title="Wer Daten bekommt" />
		<ul class="plain">
			{#each RECIPIENTS as r (r)}<li>{r}</li>{/each}
		</ul>
	</section>

	<section>
		<SectionTitle icon={Clock} title="Wie lange gespeichert wird" />
		<ul class="plain">
			{#each RETENTION as r (r)}<li>{r}</li>{/each}
			<li data-testid="backups">{backups.text}</li>
		</ul>
	</section>

	<section>
		<SectionTitle icon={Scale} title="Deine Rechte" />
		<ul class="cats">
			{#each RIGHTS as r (r.title)}<li><b>{r.title}</b><span>{r.way}</span></li>{/each}
		</ul>
	</section>

	<section>
		<SectionTitle icon={Smartphone} title="Auf deinem Gerät" />
		<p>Die App speichert auf deinem Gerät nur, was sie zum Funktionieren braucht: deine Anmeldung, Zwischenstände für die Nutzung ohne Netz und Einstellungen dieses Geräts. Keine Cookies für Werbung oder Analyse, daher kein Cookie-Hinweis.</p>
		{#each groups as g (g.id)}
			<Disclosure class="store" summary="{g.title} ({g.items.length})">
				{#if g.note}<p class="muted">{g.note}</p>{/if}
				<ul class="cats">
					{#each g.items as e (e.key)}
						<li><code>{e.key}{e.prefix ? '…' : ''}</code><span>{e.purpose}</span><span class="muted">{STORES[e.store]} · gelöscht {e.until}</span></li>
					{/each}
				</ul>
			</Disclosure>
		{/each}
	</section>

	<section>
		<SectionTitle icon={Bell} title="Mitteilungen" />
		<p>{NOTIFY_TEXT}</p>
	</section>

	<section>
		<SectionTitle icon={FileText} title="Stand" />
		<p>Fassung {POLICY_VERSION} vom {fmtDate(POLICY_DATE)}. Ändert sich etwas Wesentliches, fragt die App dich erneut.</p>
		{#if POLICY_CHANGES[POLICY_VERSION]?.length}
			<Disclosure class="store changes" summary="Neu in Fassung {POLICY_VERSION}">
				<ul class="cats" data-testid="policy-changes">
					{#each POLICY_CHANGES[POLICY_VERSION] as c (c)}<li><span>{c}</span></li>{/each}
				</ul>
			</Disclosure>
		{/if}
		<Message kind="info" box text={DRAFT_NOTE} />
		<p><a class="link" href="/ueber">Über die App</a></p>
	</section>
</main>

<style>
	/* Lesbare Zeilenlänge für längeren Text (Konzept 3.7: höchstens 65 ch, 17 px / 1,6) */
	.doc { max-width: 65ch; }
	.doc p, .doc li { font-size: 17px; line-height: 1.6; }
	.doc p { margin: 0 0 10px; }
	section { margin-top: var(--section-gap); }
	.lead { font-weight: 600; }
	.points { margin: 0; padding-left: 20px; display: grid; gap: 6px; }
	.plain { margin: 0; padding-left: 20px; display: grid; gap: 8px; }
	.cats { list-style: none; margin: 0 0 10px; padding: 0; display: grid; gap: 12px; }
	.cats li { display: grid; gap: 2px; overflow-wrap: anywhere; }
	.muted, .cats .muted { color: var(--mute); font-size: 15px; }
	.facts { margin: 0 0 8px; display: grid; gap: 8px; }
	.facts div { display: grid; grid-template-columns: minmax(0, 9em) minmax(0, 1fr); gap: 8px; }
	.facts dt { color: var(--mute); }
	.facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
	code { font-family: var(--font-sans); font-size: 15px; font-weight: 600; }
	:global(.store) { margin-top: 4px; }
	.link { display: inline-flex; align-items: center; min-height: 44px; color: var(--info-ink); font-weight: 600; }
</style>
