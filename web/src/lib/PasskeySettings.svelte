<!--
	Einstellungen → „Konto und Sicherheit“ (Passkeys W2, 13. 12. 2026): Passkeys dieses Kontos mit Name und letzter
	Benutzung, „Passkey hinzufügen“ (Face ID bzw. Touch ID bestätigt) und „Entfernen“ mit Rückfrage. Das Passwort bleibt
	gültig. Alles braucht Netz; im Browser und in der Home-Bildschirm-App über WebAuthn, in der iPhone-App über das native Modul (passkey.js).
-->
<script>
	import Skeleton from './Skeleton.svelte';
	import NetOnly from './NetOnly.svelte';
	import Message from './Message.svelte';
	import OkText from './OkText.svelte';
	import ConfirmSheet from './ConfirmSheet.svelte';
	import { addPasskey, listPasskeys, removePasskey, passkeyRows, passkeyError, deviceName } from './passkey.js';
	import Plus from '@lucide/svelte/icons/plus';

	let { online = true } = $props();

	let list = $state(null);
	let loadErr = $state('');
	let busy = $state(false);
	let msg = $state('');
	let ok = $state('');
	let confirm = $state(null);
	let confirmErr = $state('');

	const rows = $derived(passkeyRows(list));

	async function refresh() {
		try {
			list = await listPasskeys();
			loadErr = '';
		} catch (e) {
			loadErr = passkeyError(e) || 'Passkeys konnten nicht geladen werden.';
		}
	}
	$effect(() => {
		if (online) refresh();
	});

	async function add() {
		msg = '';
		ok = '';
		busy = true;
		try {
			await addPasskey(deviceName());
			ok = 'Passkey gespeichert';
			await refresh();
		} catch (e) {
			msg = passkeyError(e);
		}
		busy = false;
	}

	function ask(row) {
		confirmErr = '';
		ok = '';
		confirm = row;
	}
	async function remove() {
		busy = true;
		try {
			await removePasskey(confirm.id);
			confirm = null;
			await refresh();
		} catch (e) {
			confirmErr = passkeyError(e) || 'Löschen hat nicht geklappt – bitte noch einmal versuchen.';
		}
		busy = false;
	}
</script>

<h2 class="tl-group-label">Passkeys</h2>
<div class="card pk" data-testid="passkeys">
	<p class="mute">Mit einem Passkey meldest du dich per Face ID oder Touch ID an. Valo bekommt nur einen öffentlichen Schlüssel, nie dein Gesicht oder deinen Fingerabdruck. Das Passwort gilt weiter.</p>
	{#if loadErr && !list}
		<Message kind="error" text={loadErr} />
	{:else if !list}
		{#if online}<Skeleton kind="lines" rows={1} label="Passkeys werden geladen …" testid="passkey-skeleton" />{:else}<p class="mute" role="status">Passkey anlegen geht nur mit Netz.</p>{/if}
	{:else if rows.length}
		<ul class="rows">
			{#each rows as r (r.id)}
				<li>
					<span class="t">{r.title}</span>
					<span class="mute s">{r.sub}</span>
					<button class="tl-textbtn" disabled={!online || busy} onclick={() => ask(r)}>Entfernen</button>
				</li>
			{/each}
		</ul>
	{/if}
	{#if list}<NetOnly verb="Passkeys ändern" show={!online} />{/if}
	<button class="secondary" disabled={!online || busy} onclick={add}><Plus aria-hidden="true" />Passkey hinzufügen</button>
	{#if msg}<Message kind="error" text={msg} />{/if}
	{#if ok}<p class="mute" role="status"><OkText text={ok} ok saved /></p>{/if}
</div>

<ConfirmSheet
	open={!!confirm}
	title="Passkey entfernen?"
	text={confirm ? `„${confirm.title}“ meldet dich danach nicht mehr an. Lösche ihn danach auch in den Passwörtern deines Geräts.` : ''}
	confirmLabel="Passkey entfernen"
	{busy}
	onconfirm={remove}
	onclose={() => (confirm = null)}
>
	{#if confirmErr}<Message kind="error" text={confirmErr} />{/if}
</ConfirmSheet>

<style>
	.pk { display: grid; gap: 10px; }
	.pk p { margin: 0; font-size: var(--fs-md); }
	.pk > button { justify-self: start; gap: 6px; }
	.pk > button :global(svg) { width: 18px; height: 18px; flex: none; }
	.rows { list-style: none; margin: 0; padding: 0; display: grid; }
	.rows li { display: grid; gap: 2px; padding: 8px 0; min-height: var(--row-min-sub); border-top: 1px solid var(--border); }
	.rows li:first-child { border-top: 0; }
	.rows .t { font-weight: 600; font-size: var(--fs-base); overflow-wrap: anywhere; }
	.rows .s { font-size: var(--fs-sm); }
	.rows button { justify-self: start; }
</style>
