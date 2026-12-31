<!--
	Neue Passphrase zweimal mit Stärke (4 Balken und Wort, `aria-live`) – Einrichten, Passphrase ändern, Schlüssel neu
	(freunde-e2e.md 5.2, 7.2, 7.7). Fehler erst nach dem Versuch (`tried`); geprüft wird über `passphraseErrors`.
-->
<script>
	import SecretInput from './SecretInput.svelte';
	import { passphraseStrength, passphraseErrors, MIN_PASSPHRASE } from './vaultSetup.js';

	let { pass1 = $bindable(''), pass2 = $bindable(''), tried = false, label = 'Passphrase' } = $props();
	let show = $state(false);
	const strength = $derived(passphraseStrength(pass1));
	const errs = $derived(tried ? passphraseErrors(pass1, pass2) : { first: '', second: '' });
</script>

<div class="fld">
	<label for="pp1">{label}</label>
	<SecretInput id="pp1" bind:value={pass1} bind:show autocomplete="new-password" invalid={!!errs.first} describedby={errs.first ? 'pp-strength pp-err' : 'pp-strength'} label="Passphrase anzeigen" />
	<div class="meter" id="pp-strength" aria-live="polite">
		<span class="bars" aria-hidden="true">{#each [1, 2, 3, 4] as b (b)}<i class:on={strength.bars >= b} data-bars={strength.bars}></i>{/each}</span>
		<!-- nach einem Versuch steht „Mindestens 12 Zeichen.“ schon als Fehler darunter: nicht doppelt -->
		{#if strength.word || !errs.first}<small>{strength.word ? `Stärke: ${strength.word}` : `Mindestens ${MIN_PASSPHRASE} Zeichen.`}</small>{/if}
	</div>
	{#if errs.first}<small class="perr" id="pp-err">{errs.first}</small>{/if}
</div>
<label class="fld">{label} wiederholen
	<input type={show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={pass2} aria-invalid={!!errs.second} />
	{#if errs.second}<small class="perr">{errs.second}</small>{/if}
</label>

<style>
	.fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.fld small { font-weight: 400; font-size: var(--fs-sm); }
	.fld input[aria-invalid='true'] { border: 2px solid var(--destructive); }
	.meter { display: flex; gap: 10px; align-items: center; }
	.bars { display: flex; gap: 4px; }
	.bars i { display: block; width: 28px; height: 6px; border-radius: 3px; background: var(--muted); border: 1px solid var(--control-border); }
	.bars i.on { background: var(--primary); border-color: var(--primary); }
	.bars i.on[data-bars='1'] { background: var(--destructive); border-color: var(--destructive); }
	.meter small { color: var(--muted-foreground); }
	.perr { color: var(--destructive-ink); }
</style>
