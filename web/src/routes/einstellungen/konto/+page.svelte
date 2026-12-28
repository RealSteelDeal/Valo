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
	import PasswordSheet from '$lib/PasswordSheet.svelte';
	import PasskeySettings from '$lib/PasskeySettings.svelte';
	import DeleteAccountSheet from '$lib/DeleteAccountSheet.svelte';
	import { net } from '$lib/net.svelte.js';
	import { passkeySupported } from '$lib/passkey';
	import { loadAbout, emailChangeHref } from '$lib/privacy';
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
	function passwordDone(r) {
		pwOpen = false;
		if (r === 'relogin') { pb.authStore.clear(); location.replace('/'); return; } // geändert, neue Anmeldung kam nicht zustande: Daten bleiben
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

	// Kontakt des Betreibers für „E-Mail ändern“ (UX-Prüfung K13); ohne Angabe kein Verweis auf „Hilfe und Info“ (Sackgasse)
	let contact = $state(null);
	$effect(() => {
		if (contact !== null || !online) return;
		contact = '';
		// ohne Antwort wieder offen: mit Netz fragt der Effekt noch einmal
		loadAbout().then((a) => { contact = a ? (typeof a.operator?.contact === 'string' ? a.operator.contact.trim() : '') : (net.online ? '' : null); });
	});
	const contactMail = $derived(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact || ''));

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		const un = pb.authStore.onChange(() => (email = pb.authStore.record?.email || ''));
		refreshVaultStatus().then(() => (vaultSt = vaultStatus()));
		const unVault = onVaultChange(() => (vaultSt = vaultStatus()));
		return () => { un(); unVault(); };
	});
</script>

<main>
	<PageHeader title="Konto und Sicherheit" back="/einstellungen" />

	<h2 class="tl-group-label">Anmeldung</h2>
	<div class="tl-acc" id="anmeldung">
		<SettingLink title="E-Mail" value={email} data-email />
		<SettingLink title="Passwort ändern" disabled={!online} aria-haspopup="dialog" onclick={() => { pwMsg = ''; pwOpen = true; }} />
	</div>
	<div class="notes">
		<NetOnly verb="Passwort ändern" />
		{#if pwMsg}<p class="mute" role="status"><OkText text={pwMsg} ok saved /></p>{/if}
		{#if contactMail}
			<p class="mute">Die E-Mail-Adresse ändert vorerst der Betreiber.</p>
			<a class="tl-textbtn" href={emailChangeHref(contact, email)} data-mail-change>Änderung beim Betreiber anfragen</a>
		{:else if contact}
			<p class="mute">Die E-Mail-Adresse ändert vorerst der Betreiber. Kontakt: {contact}</p>
		{:else}
			<p class="mute">Die E-Mail-Adresse lässt sich hier noch nicht ändern.</p>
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

<PasswordSheet open={pwOpen} {online} onclose={() => (pwOpen = false)} ondone={passwordDone} />
<DeleteAccountSheet open={delOpen} {online} onclose={() => (delOpen = false)} onexport={() => { delOpen = false; goto('/einstellungen/daten#export'); }} />

<style>
	.notes { display: grid; gap: 4px; justify-items: start; margin: 8px 0 0; font-size: var(--fs-md); }
	.notes p { margin: 0; font-size: var(--fs-md); }
	.del { margin-top: var(--section-gap); }
</style>
