<!--
	Eingabe für Passphrase bzw. Passwort mit „anzeigen“ (Auge-Knopf 44 px, `aria-pressed`), Verschlüsselung F-E4/F-E5.
	Beschriftung kommt von außen über `id` (label for=…).
-->
<script>
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';

	let { id, value = $bindable(''), show = $bindable(false), autocomplete = 'current-password', invalid = false, describedby, label = 'Passphrase anzeigen' } = $props();
</script>

<div class="pwrow">
	<input {id} type={show ? 'text' : 'password'} {autocomplete} autocapitalize="off" spellcheck="false" bind:value aria-invalid={!!invalid} aria-describedby={describedby} />
	<button type="button" class="eye" aria-label={label} aria-pressed={show} onclick={() => (show = !show)}>
		{#if show}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
	</button>
</div>

<style>
	.pwrow { display: flex; gap: 8px; align-items: center; }
	.pwrow input { flex: 1; min-width: 0; }
	.pwrow input[aria-invalid='true'] { border: 2px solid var(--destructive); }
	.eye { flex: none; display: grid; place-items: center; width: 44px; height: var(--control-h); padding: 0; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--card); color: var(--foreground); }
	.eye[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); color: var(--primary-ink); }
	.eye :global(svg) { width: 20px; height: 20px; }
</style>
