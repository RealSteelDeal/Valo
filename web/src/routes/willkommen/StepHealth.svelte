<script>
	import { CLEARANCE, MED_QUESTION, MED_EXAMPLES, LEGACY_SHOULDER, MAX_RESTRICTIONS, restrictionsDecided, showLegacyCard } from '$lib/coach';
	import Message from '$lib/Message.svelte';
	import Segment from '$lib/Segment.svelte';
	import OkText from '$lib/OkText.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import { useOnb } from './context.js';

	// Schritt „Gesundheit“: ärztlich zu klären, Einschränkungen.
	let { info, why } = $props();
	const wz = useOnb();
	const { adoptLegacy, declineLegacy, noRestrictions, removeRestriction, restrictionTitle, tagList } = wz;
	const coachV = $derived(wz.coachV);
	const form = $derived(wz.form);
	const restrictions = $derived(wz.restrictions);
</script>

<div class="ob-q" role="group" aria-labelledby="ob-med">
	<p class="ob-qhead"><b id="ob-med">{MED_QUESTION}</b>{@render info('med', 'Gesundheit')}</p>
	<p class="ob-small" data-med-examples>{MED_EXAMPLES}</p>
	{@render why('Diese Punkte sind die Grundlage des ACSM-Screenings [4]; ausführlicher ist der PAR-Q+ [5].', 'med')}
	<Segment options={CLEARANCE} value={form.medical_clearance} label="Ärztlich zu klären" size="sm" deselect onchange={(k) => (form.medical_clearance = k)} />
	{#if form.medical_clearance === 'ja'}<Message kind="info" text="Bitte vor anstrengenden Einheiten ärztlich klären. Der Plan bleibt ein Vorschlag." />{/if}
</div>
<div class="ob-q" role="group" aria-labelledby="ob-res">
	<p class="ob-qhead"><b id="ob-res">Einschränkungen</b>{@render info('res', 'Einschränkungen')}</p>
	{@render why('Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin.', 'res')}
	<p class="ob-small">Einschränkungen speichert die App gleich, auch wenn du danach ohne Angaben weitergehst.</p>
	{#if showLegacyCard(coachV)}
		<div class="ob-rest">
			<b>Vorschlag: Schulter · operiert</b>
			<p class="ob-small"><b>Meiden:</b>{' '}{tagList(LEGACY_SHOULDER.avoid)}</p>
			<p class="ob-small"><b>Nur Hinweis:</b>{' '}{tagList(LEGACY_SHOULDER.ask)}</p>
			<div class="ob-racts">
				<button type="button" class="secondary" onclick={adoptLegacy}>Übernehmen</button>
				<button type="button" class="secondary" onclick={declineLegacy}>Nicht übernehmen</button>
			</div>
		</div>
	{/if}
	{#each restrictions as r, i (i)}
		<div class="ob-rest">
			<b>{restrictionTitle(r)}</b>
			{#if r.avoid.length}<p class="ob-small"><b>Meiden:</b>{' '}{tagList(r.avoid)}</p>{/if}
			{#if r.ask.length}<p class="ob-small"><b>Nur Hinweis:</b>{' '}{tagList(r.ask)}</p>{/if}
			<button type="button" class="tl-textbtn ob-del" onclick={() => removeRestriction(i)}><Trash aria-hidden="true" />Löschen</button>
		</div>
	{/each}
	{#if restrictionsDecided(coachV) && !restrictions.length && !showLegacyCard(coachV)}<p class="ob-small"><OkText text="Keine Einschränkungen" ok /></p>{/if}
	<div class="ob-racts">
		{#if !restrictionsDecided(coachV) && !showLegacyCard(coachV)}<button type="button" class="secondary" onclick={noRestrictions}>Keine</button>{/if}
		{#if restrictions.length < MAX_RESTRICTIONS}<button type="button" class="secondary gap-2" onclick={() => (wz.sheet = { index: -1 })}><Plus aria-hidden="true" />Hinzufügen</button>{/if}
	</div>
</div>

<style>
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-qhead { margin: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(44px, auto); align-items: center; column-gap: 4px; font-size: var(--fs-lg); line-height: 1.4; }
	.ob-q { display: grid; gap: 8px; }
	.ob-rest { display: grid; gap: 4px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ob-racts { display: flex; flex-wrap: wrap; gap: 8px; }
	.ob-racts button { flex: 1 1 auto; white-space: nowrap; }
	.ob-del { justify-self: start; gap: 6px; color: var(--destructive-ink); }
</style>
