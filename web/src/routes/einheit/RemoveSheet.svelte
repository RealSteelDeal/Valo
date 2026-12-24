<script>
	// „Nicht mehr in meinen Routinen“ aus der Einheit (L-E11): entfernen oder ersetzen in allen eigenen Routinen mit der
	// Übung, auf Wunsch „Lieber nicht“ im Trainingsprofil. Nur mit Netz (Muster M-06, kein Vormerken); „Lieber nicht“
	// nur mit Einwilligung B und entsperrtem Trainingsprofil (Gesundheitsangabe, nur mit dieser ausdrücklichen Handlung).
	import BottomSheet from '$lib/BottomSheet.svelte';
	import { routineLabel } from '$lib/routineName.js';
	import NetOnly from '$lib/NetOnly.svelte';
	import Chip from '$lib/Chip.svelte';
	import { radioGroup } from '$lib/radioGroup.js';
	import { net } from '$lib/net.svelte.js';

	/**
	 * view: { name, routines: [{ name }], suggestions: [{ key, name }], dislike: 'ok' | 'locked' | 'consent', disliked }
	 * onsave({ mode: 'remove' | 'replace', to, dislike }); busy, error von der Seite
	 */
	let { open = false, view = null, busy = false, error = '', onsave, onclose } = $props();
	let mode = $state('remove');
	let to = $state('');
	let dislike = $state(false);
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) { mode = 'remove'; to = view?.suggestions?.[0]?.key || ''; dislike = false; }
		wasOpen = open;
	});
	const n = $derived(view?.routines?.length || 0);
	const where = $derived(n ? `Steht in: ${view.routines.map((r) => routineLabel(r.name).replace(/ · /g, '\u00a0·\u00a0')).join(', ')}` : 'Die Übung steht in keiner eigenen Routine.');
	const canSave = $derived(net.online && !busy && (n > 0 || dislike) && (mode === 'remove' || !!to));
	const label = $derived(mode === 'replace' && n ? (n === 1 ? 'In der Routine ersetzen' : `In ${n} Routinen ersetzen`) : n ? (n === 1 ? 'Aus der Routine entfernen' : `Aus ${n} Routinen entfernen`) : 'Lieber nicht merken');
</script>

<BottomSheet {open} {onclose} title="Nicht mehr in meinen Routinen">
	{#if view}
		<p class="exname">{view.name}</p>
		<p class="where">{where}</p>
		{#if n}
			<div class="modes" role="radiogroup" use:radioGroup aria-label="Statt {view.name}">
				<Chip glow={false} checked={mode === 'remove'} onclick={() => (mode = 'remove')}>Nur entfernen</Chip>
				<Chip glow={false} checked={mode === 'replace'} disabled={!view.suggestions.length} onclick={() => (mode = 'replace')}>Ersetzen durch …</Chip>
			</div>
			{#if mode === 'replace'}
				<div class="tos" role="radiogroup" use:radioGroup aria-label="Ersetzen durch">
					{#each view.suggestions as x (x.key)}
						<Chip glow={false} checked={to === x.key} onclick={() => (to = x.key)}>{x.name}</Chip>
					{/each}
				</div>
			{:else if !view.suggestions.length}
				<p class="mute">Kein gleichwertiger Ersatz passend zu deinem Plan und deinen Geräten.</p>
			{/if}
		{/if}
		{#if view.dislike === 'ok'}
			<label class="tgl"><span>Auch künftig nicht vorschlagen<small>steht dann im Trainingsprofil unter „Lieber nicht“</small></span><input type="checkbox" role="switch" class="switch" bind:checked={dislike} disabled={view.disliked} /></label>
		{:else if view.dislike === 'locked'}
			<p class="mute why">Dafür erst die verschlüsselten Angaben entsperren. <a class="tl-textbtn" href="/einstellungen/sicherheit">Entsperren</a></p>
		{:else}
			<p class="mute why">Dafür braucht die App deine Einwilligung zu Gesundheitsangaben. <a class="tl-textbtn" href="/einstellungen#datenschutz">Einwilligungen ändern</a></p>
		{/if}
		<NetOnly verb="Routinen ändern" />
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<button class="primary" disabled={!canSave} onclick={() => onsave?.({ mode: n ? mode : 'none', to, dislike: dislike && !view.disliked })}>{busy ? 'Speichert …' : label}</button>
	{/if}
</BottomSheet>

<style>
	.exname { margin: 0; font-weight: 600; font-size: var(--fs-lg); }
	.where { margin: 0; font-size: var(--fs-base); color: var(--muted-foreground); }
	.modes, .tos { display: flex; flex-wrap: wrap; gap: 8px; }
	.tgl { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; font-size: var(--fs-lg); cursor: pointer; }
	.tgl span { display: grid; min-width: 0; }
	.tgl small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.why { margin: 0; }
	.err { margin: 0; color: var(--destructive-ink); font-size: var(--fs-md); }
	p { margin: 0; }
</style>
