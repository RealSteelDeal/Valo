<script>
	// Einstellungen → „Konto und Sicherheit“ (Freunde F4, F-E4): E-Mail, Passwort, Passkeys, Verschlüsselung (eigene Seite),
	// Konto löschen. Alles außer der Verschlüsselung braucht Netz.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import NetOnly from '$lib/NetOnly.svelte';
	import OkText from '$lib/OkText.svelte';
	import SettingLink from '$lib/SettingLink.svelte';
	import EmailSheet from '$lib/EmailSheet.svelte';
	import PasswordSheet from '$lib/PasswordSheet.svelte';
	import PasskeySettings from '$lib/PasskeySettings.svelte';
	import DeleteAccountSheet from '$lib/DeleteAccountSheet.svelte';
	import { net } from '$lib/net.svelte.js';
	import { endLogin, loadEmailChange, emailPending, EMAIL_RELOGIN_URL } from '$lib/accountApi';
	import { passkeySupported } from '$lib/passkey';
	import { vaultStatus, vaultNote, refreshVaultStatus, onVaultChange } from '$lib/vaultSetup';
	import { breakNotes } from '$lib/breakNotes';
	import Trash from '@lucide/svelte/icons/trash';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import ShieldAlert from '@lucide/svelte/icons/shield-exclamation-point';
	import LockOpen from '@lucide/svelte/icons/lock-open';
	import LockIcon from '@lucide/svelte/icons/lock';

	const canPasskey = passkeySupported();
	const online = $derived(net.online);
	let email = $state(pb.authStore.record?.email || '');
	let pwOpen = $state(false);
	let pwMsg = $state('');
	let delOpen = $state(false);
	async function passwordDone(r) {
		pwOpen = false;
		if (r === 'relogin') { await endLogin(); location.replace('/'); return; } // geändert, neue Anmeldung kam nicht zustande: Daten bleiben
		pwMsg = 'Passwort geändert. Andere Geräte werden abgemeldet.';
	}
	// Verschlüsselung: Symbol je Stand wie auf der Seite selbst (Korrektur B2, B41)
	let vaultSt = $state(vaultStatus());
	const VAULT_ICONS = { off: [LockOpen, 'lock-open'], needed: [ShieldAlert, 'shield-exclamation-point'], locked: [LockIcon, 'lock'] };
	const vaultIcon = $derived(VAULT_ICONS[vaultSt] ?? [ShieldCheck, 'shield-check']);
	const VAULT_WORD = { off: 'Aus', needed: 'Einrichten', locked: 'Entsperren', open: 'An' };
	// Pausengründe nur auf diesem Gerät (nie Klartext am Server): auch bei „Aus“ nennen
	let notesLocal = $state(breakNotes.localOnly());
	$effect(() => breakNotes.on(() => (notesLocal = breakNotes.localOnly())));
	const vaultInfo = $derived(vaultNote(vaultSt, undefined, notesLocal));

	// E-Mail ändern (F9): offener Wechsel vom Server, falls die App beim Blick ins Postfach neu geladen hat
	let mailOpen = $state(false);
	let mailMsg = $state('');
	let change = $state(null);
	// abgelaufen: Hinweis von selbst weg
	$effect(() => {
		if (!change) return;
		const t = setTimeout(() => (change = null), Math.max(0, new Date(change.expires).getTime() - Date.now()));
		return () => clearTimeout(t);
	});
	async function emailDone(r) {
		mailOpen = false;
		if (r === 'relogin') { await endLogin(); location.replace(EMAIL_RELOGIN_URL); return; }
		mailMsg = 'E-Mail geändert. Andere Geräte werden abgemeldet.';
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const un = pb.authStore.onChange(() => (email = pb.authStore.record?.email || ''));
		loadEmailChange().then((p) => (change ??= p));
		refreshVaultStatus().then(() => (vaultSt = vaultStatus()));
		const unVault = onVaultChange(() => (vaultSt = vaultStatus()));
		return () => { un(); unVault(); };
	});
</script>

<main>
	<PageHeader title="Konto und Sicherheit" back="/einstellungen" />

	<h2 class="tl-group-label">Anmeldung</h2>
	<div class="tl-acc" id="anmeldung">
		<SettingLink title="E-Mail" value={email} disabled={!online} aria-haspopup="dialog" data-email onclick={() => { mailMsg = ''; pwMsg = ''; mailOpen = true; }} />
		<SettingLink title="Passwort ändern" disabled={!online} aria-haspopup="dialog" onclick={() => { mailMsg = ''; pwMsg = ''; pwOpen = true; }} />
	</div>
	<div class="notes">
		<NetOnly verb="E-Mail und Passwort ändern" />
		{#if mailMsg}<p class="mute" role="status"><OkText text={mailMsg} ok saved /></p>{/if}
		{#if pwMsg}<p class="mute" role="status"><OkText text={pwMsg} ok saved /></p>{/if}
		{#if online && !mailOpen && emailPending(change)}
			<p class="mute">Code an {change.email} geschickt.</p>
			<button type="button" class="tl-textbtn" data-email-resume onclick={() => (mailOpen = true)}>Code eingeben</button>
		{/if}
	</div>

	{#if canPasskey}<PasskeySettings {online} />{/if}

	<h2 class="tl-group-label">Schutz</h2>
	<div class="tl-acc">
		<SettingLink id="verschluesselung" icon={vaultIcon[0]} title="Verschlüsselung" value={VAULT_WORD[vaultSt] ?? 'An'} todo={vaultSt === 'needed' || vaultSt === 'locked'} href="/einstellungen/sicherheit" data-vault={vaultSt} data-icon={vaultIcon[1]} />
	</div>
	{#if vaultInfo}<p class="mute notes" data-vault-note>{vaultInfo}</p>{/if}

	<div class="tl-acc del" id="konto-loeschen">
		<SettingLink icon={Trash} title="Konto löschen" danger disabled={!online} aria-haspopup="dialog" onclick={() => (delOpen = true)} />
	</div>
	<div class="notes">
		<NetOnly verb="Konto löschen" />
		<p class="mute">Löscht alles am Server und auf diesem Gerät. Vorher fragt die App noch einmal nach.</p>
	</div>
</main>

<EmailSheet open={mailOpen} {online} pending={change} onpending={(p) => (change = p)} onclose={() => (mailOpen = false)} ondone={emailDone} />
<PasswordSheet open={pwOpen} {online} onclose={() => (pwOpen = false)} ondone={passwordDone} />
<DeleteAccountSheet open={delOpen} {online} onclose={() => (delOpen = false)} onexport={() => { delOpen = false; goto('/einstellungen/daten#export'); }} />

<style>
	.notes { display: grid; gap: 4px; justify-items: start; margin: 8px 0 0; font-size: var(--fs-md); }
	.notes p { margin: 0; overflow-wrap: anywhere; font-size: var(--fs-md); }
	.del { margin-top: var(--section-gap); }
</style>
