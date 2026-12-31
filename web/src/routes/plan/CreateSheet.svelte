<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import { usePlan } from './context.js';

	// Sheet „Neue Routine“: Name und Startpunkt.
	const pl = usePlan();
	const { create, focusName } = pl;
	const coachLocked = $derived(pl.coachLocked);
	const creating = $derived(pl.creating);
	const cName = $derived(pl.cName);
	const cStart = $derived(pl.cStart);
	const cTried = $derived(pl.cTried);
	const cMsg = $derived(pl.cMsg);
	const starters = $derived(pl.starters);
	const isAB = $derived(pl.isAB);
	const moreStarts = $derived(pl.moreStarts);
	const cErr = $derived(pl.cErr);
	const cBusy = $derived(pl.cBusy);
	const abNames = $derived(pl.abNames);
</script>

{#snippet starterCard(o)}
	{@const abLocked = o.key === 'ab' && coachLocked}
	<ChoiceCard class="scard" title={o.label} hint={o.hint} checked={cStart === o.key} disabled={abLocked} onclick={() => (pl.cStart = o.key)}>
		{#if abLocked}<small class="lockwhy">Erst entsperren: braucht dein Trainingsprofil mit den Einschränkungen</small>{/if}
	</ChoiceCard>
{/snippet}

<BottomSheet open={creating} onclose={() => (pl.creating = false)} title="Neue Routine">
	<!-- L-S09: erst der Name (Fokus), darunter „Beginnen mit“; der Knopf sagt, was angelegt wird -->
	<form class="rform" onsubmit={(e) => { e.preventDefault(); create(); }}>
		<div class="cname">
			<p class="abnames" class:off={!isAB} inert={!isAB}>Legt „{abNames[0]}“ und „{abNames[1]}“ an.</p>
			<label class:off={isAB} inert={isAB}>Name <input use:focusName bind:value={() => cName, (v) => (pl.cName = v)} maxlength="60" placeholder="z.&nbsp;B. Kraft B" enterkeyhint="done" autocomplete="off" aria-invalid={cTried && !!cErr} aria-describedby={cTried && cErr ? 'cname-err' : undefined} />{#if !isAB && cTried && cErr}<small class="perr" id="cname-err">{cErr}</small>{/if}</label>
		</div>
		<div class="starts" role="radiogroup" use:radioGroup aria-label="Beginnen mit">
			<span class="lbl">Beginnen mit</span>
			{#each starters.filter((o) => !o.more) as o (o.key)}
				{@render starterCard(o)}
			{/each}
			{#if starters.some((o) => o.more)}
				<Disclosure class="morestarts" summary="Weitere Startpunkte" bind:open={() => moreStarts, (v) => (pl.moreStarts = v)}>
					<div class="mstarts">
						{#each starters.filter((o) => o.more) as o (o.key)}
							{@render starterCard(o)}
						{/each}
					</div>
				</Disclosure>
			{/if}
		</div>
		{#if cMsg}<p class="perr" role="alert">{cMsg}</p>{/if}
		<!-- fest unten: „Weitere Startpunkte“ schob den Knopf sonst aus dem Bild (S-023) -->
		<div class="tl-sheet-foot"><button class="primary big" disabled={cBusy} aria-busy={cBusy}>{cBusy ? 'Legt an …' : isAB ? '2 Routinen anlegen' : 'Routine anlegen'}</button></div>
	</form>
</BottomSheet>

<style>
	.rform { display: grid; gap: 14px; }
	.rform label { display: grid; gap: 6px; font-weight: 600; }
	.rform input { width: 100%; font-weight: 400; }
	.rform .primary { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.starts, .mstarts { display: grid; gap: 6px; }
	.lbl { font-weight: 600; }
	.cname { display: grid; }
	.cname > * { grid-area: 1 / 1; align-self: start; }
	.cname .off { visibility: hidden; }
	.abnames { margin: 0; padding: 10px 12px; border-radius: var(--radius-control); background: var(--muted); font-size: var(--fs-base); line-height: 1.4; }
	.perr { color: var(--destructive-ink); font-size: var(--fs-sm); font-weight: 400; margin: 0; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
