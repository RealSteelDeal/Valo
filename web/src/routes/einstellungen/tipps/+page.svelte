<script>
	// Einstellungen → „Tipps und Erfolge“: Hauptschalter, Arten und Ausgeblendetes der Tipps (users.tips), „Erfolge zeigen“
	// (users.progress.show). Beides am Konto, auf allen Geräten gleich, sofort gespeichert.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import Message from '$lib/Message.svelte';
	import { tipsState, ACTIVE_TIP_CATS, setTipsOn, setCat, resetHidden, hiddenCount, tipsOn, catOn } from '$lib/tips';
	import { progress as progressField } from '$lib/progressField';
	import { showAchievements, withShow } from '$lib/achieve';

	let tipsV = $state(tipsState.get());
	let tipsLocked = $state(tipsState.locked());
	let tipsMsg = $state('');
	const hiddenTips = $derived(hiddenCount(tipsV));
	function resetTips() {
		tipsV = resetHidden();
		tipsMsg = 'Zurückgesetzt';
	}

	const catsOn = $derived(ACTIVE_TIP_CATS.filter((c) => catOn(tipsV, c.key)).length);
	const catsText = $derived(catsOn === ACTIVE_TIP_CATS.length ? `alle ${ACTIVE_TIP_CATS.length} Arten` : `${catsOn} von ${ACTIVE_TIP_CATS.length} Arten`);
	let showOn = $state(showAchievements(progressField.get()));
	function toggleShow(on) {
		showOn = on;
		progressField.set(withShow($state.snapshot(progressField.get()), on));
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const unTips = tipsState.on((v, st) => { tipsV = v; tipsLocked = !!st?.locked; });
		const unProg = progressField.on((v) => (showOn = showAchievements(v)));
		tipsState.sync();
		progressField.sync();
		return () => { unTips(); unProg(); };
	});
</script>

<main>
	<PageHeader title="Tipps und Erfolge" back="/einstellungen" />

	<h2 class="tl-group-label">Tipps</h2>
	{#if tipsLocked}
		<div class="card tl-set"><LockedNote text="Deine Tipp-Einstellungen sind verschlüsselt und auf diesem Gerät noch gesperrt. Bis dahin zeigt die App keine Tipps." /></div>
	{:else}
		<div class="card tl-set tl-set--list">
			<SettingRow title="Tipps anzeigen" help="Höchstens ein Tipp je Seite, nie als Mitteilung. Die Quelle steht hinter dem Info-Knopf." checked={tipsOn(tipsV)} onchange={(e) => (tipsV = setTipsOn(e.currentTarget.checked))} />
			<Disclosure id="tipp-arten" class="arten">
				{#snippet summary()}Welche Tipps?{' · '}<span class="sumv">{catsText}</span>{/snippet}
				{#each ACTIVE_TIP_CATS as c (c.key)}
					<SettingRow title={c.label} checked={catOn(tipsV, c.key)} disabled={!tipsOn(tipsV)} onchange={(e) => (tipsV = setCat(c.key, e.currentTarget.checked))} />
				{/each}
			</Disclosure>
		</div>
		{#if hiddenTips > 0}<button class="tl-textbtn" onclick={resetTips}>Ausgeblendete Tipps zurücksetzen ({hiddenTips})</button>{/if}
		{#if tipsMsg}<Message class="msg" kind="ok" text={tipsMsg} />{/if}
	{/if}

	<h2 class="tl-group-label" id="erfolge">Erfolge</h2>
	<div class="card tl-set tl-set--list">
		<SettingRow title="Erfolge zeigen" help="Serie auf Start, Meilensteine und Bestwerte in Gold. Aus: keine Feier; Serie und Bestwerte stehen weiter im Verlauf. Gilt auf allen deinen Geräten." checked={showOn} onchange={(e) => toggleShow(e.currentTarget.checked)} />
	</div>
</main>

<style>
	.card :global(.arten) { border-top: 1px solid var(--border); }
	.sumv { font-weight: 400; color: var(--muted-foreground); }
</style>
