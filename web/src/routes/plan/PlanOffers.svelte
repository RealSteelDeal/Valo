<script>
	import { NEW_PLAN_PATH } from '$lib/planentry';
	import LockedNote from '$lib/LockedNote.svelte';
	import PlanCheck from '$lib/PlanCheck.svelte';
	import EmptyState from '$lib/EmptyState.svelte';
	import SearchX from '@lucide/svelte/icons/search-x';
	import Skeleton from '$lib/Skeleton.svelte';
	import { netOnly } from '$lib/words.js';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import WandSparkles from '@lucide/svelte/icons/wand-sparkles';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { usePlan } from './context.js';

	// „Plan einrichten“, Plan-Check, „Plan aktualisieren“ und „Plan vorschlagen“.
	const pl = usePlan();
	const { checkAction, checkHide } = pl;
	const online = $derived(pl.online);
	const coachLocked = $derived(pl.coachLocked);
	const entry = $derived(pl.entry);
	const update = $derived(pl.update);
	const checkShown = $derived(pl.checkShown);
	const setup = $derived(pl.setup);
	const list = $derived(pl.list);
</script>

{#if setup}
	<a class="updcard card" href="/willkommen" data-setup>
		<WandSparkles class="ui" aria-hidden="true" />
		<span class="uptx">
			<b>Plan einrichten</b>
			<small>Ein paar Fragen, dann Routinen und Wochenplan als Vorschlag.{#if !online}{' '}{netOnly('Plan vorschlagen')}{/if}</small>
		</span>
		<ChevronRight class="chev" aria-hidden="true" />
	</a>
{/if}
<!-- Solange kein eigener Plan gewählt ist („Plan einrichten“), kein Plan-Check zu einem Plan, den niemand gewählt hat -->
{#if coachLocked}
	<LockedNote text="Plan-Check, „Plan aktualisieren“ und „Plan vorschlagen“ brauchen dein Trainingsprofil mit den Einschränkungen. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />
{:else if !setup && pl.noCatalog}
	<EmptyState icon={SearchX} size="small" text="Katalog noch nicht geladen. Er braucht einmal Netz." data-testid="plan-ohne-katalog">
		<button class="secondary" onclick={pl.reload}>Erneut versuchen</button>
	</EmptyState>
{:else if !setup && !list.length}
	<!-- ohne Routinen gäbe es Hinweise zu einem leeren Plan (S-003) -->
	<Skeleton kind="list" rows={1} label="Plan-Check wird geladen …" testid="check-skeleton" />
{:else if !setup}
	<PlanCheck result={checkShown} onaction={checkAction} onhide={checkHide} />
{/if}
{#if update && !coachLocked}
	<a class="updcard card" href={entry.href} data-entry="update">
		<RefreshCw class="ui" aria-hidden="true" />
		<span class="uptx">
			<b>Plan aktualisieren</b>
			<!-- Zeile mit Teaser (V18 b): „9 Vorschläge · z. B. <erste Zeile>“; der Routinenname „A · B“ bricht nur als Ganzes um -->
			{#if update.count}
				<small>{update.count === 1 ? '1 Vorschlag' : `${update.count} Vorschläge`}{#if update.top}{update.count === 1 ? ': ' : ', z.\u00a0B. '}<span class="uptop">{update.top.replaceAll(' · ', '\u00a0·\u00a0')}</span>{/if}{#if !online}{' · Übernehmen geht nur mit Netz.'}{/if}</small>
			{:else}
				<small>Gerade keine Vorschläge</small>
			{/if}
		</span>
		<ChevronRight class="chev" aria-hidden="true" />
	</a>
{/if}
<!-- Neustart des Onboardings (E7, A17): ohne Kraft-Routine der Anlege-Pfad, mit ihr „Ganz neuen Plan vorschlagen“;
     neben der Karte „Plan einrichten“ entfällt er (ein Einstieg statt zwei, Ebene 1 (8)). Gesperrtes Trainingsprofil
     (F-E4): ohne Einschränkungen gewählt käme ein gemiedener Platz in den Plan, deshalb erst entsperren. -->
{#if !setup && coachLocked}
	<button class="suggest" disabled>
		<WandSparkles aria-hidden="true" /><span class="sgtx">{update ? 'Ganz neuen Plan vorschlagen' : 'Plan vorschlagen'}<small>Erst entsperren</small></span>
	</button>
{:else if !setup && update}
	<!-- Mit eigener Kraft-Routine der seltene Weg: Textknopf unter „Plan aktualisieren“ (V18 b) -->
	<a class="suggest tl-textbtn" href={NEW_PLAN_PATH}><WandSparkles aria-hidden="true" /><span class="sgtx">Ganz neuen Plan vorschlagen{#if !online}<small>Anlegen geht nur mit Netz.</small>{/if}</span></a>
{:else if !setup}
	<a class="suggest row" href={entry.href}>
		<WandSparkles aria-hidden="true" /><span class="sgtx">Plan vorschlagen{#if !online}<small>Anlegen geht nur mit Netz.</small>{/if}</span>
		<ChevronRight class="chev" aria-hidden="true" />
	</a>
{/if}

<style>
	.updcard { display: flex; align-items: center; gap: 12px; min-height: var(--row-min-sub); margin-top: 10px; padding: 10px 12px 10px 14px; color: var(--foreground); text-decoration: none; }
	.updcard:active { background: var(--muted); }
	/* Wie das Akkordeon „Plan-Check“ darüber (Korrektur B2, B38): Icon in einer 32-px-Spalte, Chevron in --info-ink, Titel bündig */
	.updcard :global(.ui) { width: var(--acc-icon); height: var(--acc-icon); margin-inline: calc((32px - var(--acc-icon)) / 2); flex: none; color: var(--icon); }
	.updcard :global(.chev) { width: 20px; height: 20px; flex: none; color: var(--info-ink); }
	.uptx { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.uptx b { font-size: var(--fs-lg); font-weight: 600; }
	.uptx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.uptop { font-size: var(--fs-md); line-height: 1.35; overflow-wrap: anywhere; }
	.suggest.row { display: flex; align-items: center; min-height: 52px; margin-top: 10px; padding: 6px 14px; gap: 10px; border: var(--btn-secondary-border) solid var(--btn-secondary-line); border-radius: var(--radius-control); color: var(--btn-secondary-fg); text-decoration: none; font-size: var(--fs-lg); }
	.suggest.row:active { background: var(--muted); }
	a.suggest.tl-textbtn { margin-top: 4px; }
	button.suggest { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; margin-top: 10px; padding: 6px 14px; background: transparent; font-family: inherit; }
	.suggest :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	.suggest :global(.chev) { margin-left: auto; color: var(--muted-foreground); }
	.sgtx { display: grid; text-align: left; }
	.sgtx small { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); }
	@media (hover: hover) and (pointer: fine) {
		.updcard:hover { background: var(--muted); }
	}
</style>
