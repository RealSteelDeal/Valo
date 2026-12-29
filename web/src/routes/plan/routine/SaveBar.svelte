<script>
	import ActionBar from '$lib/ActionBar.svelte';
	import OkText from '$lib/OkText.svelte';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import { useEditor } from './context.js';

	// Speicherleiste: Speichern, Stand eines anderen Geräts (geändert oder gelöscht), ohne Netz.
	const ed = useEditor();
	const { leaveGone, loadOther, save } = ed;
	const form = $derived(ed.form);
	const online = $derived(ed.online);
	const saving = $derived(ed.saving);
	const msg = $derived(ed.msg);
	const clash = $derived(ed.clash);
	const ok = $derived(ed.ok);
	const barIn = $derived(ed.barIn);
	const dirty = $derived(ed.dirty);
</script>

{#if dirty || ok || msg}
	<ActionBar class="savebar" bind:height={() => barIn, (v) => (ed.barIn = v)}>
		{#if msg}<p class="msg" role="alert">{msg}</p>{/if}
		{#if ok}<p class="okmsg" role="status"><OkText text={ok} ok /></p>{/if}
		{#if dirty && !form.blocks.length}
			<!-- L-S18: nur der Name – „Speichern“ als Outline, die Hauptaktion bleibt „Block hinzufügen“ -->
			<p class="offl" id="empty-note">Noch leer</p>
			<button class="secondary" aria-describedby="empty-note" onclick={() => save()}>Speichern</button>
		{:else if dirty && clash === 'gone'}
			<p class="msg" role="alert">Diese Routine wurde inzwischen auf einem anderen Gerät gelöscht. Wiederhergestellt steht sie nicht mehr im Wochenplan.</p>
			<button class="primary" disabled={!online || saving} onclick={() => save(true)}>Routine wiederherstellen</button>
			<button class="secondary" disabled={saving} onclick={leaveGone}>Änderungen verwerfen</button>
		{:else if dirty && clash}
			<p class="msg" role="alert">Diese Routine wurde inzwischen auf einem anderen Gerät geändert. Welcher Stand soll gelten?</p>
			<button class="primary" disabled={!online || saving} onclick={() => save(true)}>Meinen Stand speichern</button>
			<button class="secondary" disabled={!online || saving} onclick={loadOther}>Anderen Stand laden</button>
		{:else if dirty}
			{#if !online}<p class="offl"><CloudOff aria-hidden="true" />Speichern geht nur mit Netz. Der Entwurf bleibt auf diesem Gerät.</p>{/if}
			<button class="primary" disabled={!online || saving} onclick={() => save()}>{saving ? 'Speichert …' : 'Speichern'}</button>
		{/if}
	</ActionBar>
{/if}

<style>
	.msg { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.okmsg { margin: 0; font-size: var(--fs-md); }
	.offl { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.offl :global(svg) { width: 16px; height: 16px; }
</style>
