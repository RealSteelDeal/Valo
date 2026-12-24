<!--
	„Passwort ändern“ (Freunde-Paket F4, Konzept freunde.md 3.4, freunde-e2e.md 7.6): aktuelles und neues Passwort,
	danach meldet dieses Gerät sich gleich neu an, andere Geräte werden abgemeldet. Nur mit Netz. Fehler erst nach dem
	Versuch, am Feld. Kein Autofokus (BottomSheet).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import Message from './Message.svelte';
	import { holder } from './gesture.js';
	import { pb } from './pb.js';
	import { changePassword, accountError, PASSWORD_MIN, devicePending } from './accountApi.js';
	import { netOnly } from './words.js';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';

	let { open = false, online = true, onclose, ondone } = $props();

	let oldPw = $state('');
	let newPw = $state('');
	// Neues Passwort zum Nachsehen anzeigen (G): Ein Tippfehler meldet sonst alle anderen Geräte mit einem unbekannten
	// Passwort ab, und zurücksetzen geht nur mit dem Code der einladenden Person bzw. über den Betreiber.
	let showNew = $state(false);
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null); // { field, text } vom Server
	const keep = holder();
	const view = $derived(keep(open ? { e2e: !!pb.authStore.record?.e2e_on } : null));

	const errOld = $derived(tried && !oldPw ? 'Bitte das aktuelle Passwort eingeben.' : fail?.field === 'old' ? fail.text : '');
	const errNew = $derived(tried && newPw.length < PASSWORD_MIN ? `Mindestens ${PASSWORD_MIN} Zeichen.` : fail?.field === 'new' ? fail.text : '');

	// L-T53: der Satz zum Hochladen steht nur, wenn auf dem Gerät etwas wartet (einblenden nach Bedarf)
	let waiting = $state(false);
	$effect(() => {
		if (!open) { oldPw = ''; newPw = ''; showNew = false; tried = false; fail = null; busy = false; waiting = false; return; }
		devicePending().then((p) => (waiting = !!(p.waiting || p.activities || p.photos || p.photosUnknown || p.unsent || p.deletes))).catch(() => {});
	});

	async function submit(e) {
		e.preventDefault();
		tried = true;
		fail = null;
		if (!oldPw || newPw.length < PASSWORD_MIN || busy) return;
		busy = true;
		try {
			const r = await changePassword({ oldPassword: oldPw, password: newPw });
			ondone?.(r);
		} catch (err) {
			fail = accountError(err);
		}
		busy = false;
	}
</script>

<BottomSheet {open} {onclose} title="Passwort ändern">
	{#if view}
		<form class="pw" onsubmit={submit} novalidate>
			<label>Aktuelles Passwort
				<input type="password" autocomplete="current-password" bind:value={oldPw} oninput={() => fail?.field === 'old' && (fail = null)} aria-invalid={!!errOld} />
				{#if errOld}<small class="perr">{errOld}</small>{/if}
			</label>
			<div class="fld">
				<label for="pw-new">Neues Passwort</label>
				<div class="pwrow">
					<input id="pw-new" type={showNew ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={newPw} oninput={() => fail?.field === 'new' && (fail = null)} aria-invalid={!!errNew} aria-describedby={errNew ? 'pw-err' : 'pw-hint'} />
					<button type="button" class="eye" aria-label="Passwort anzeigen" aria-pressed={showNew} onclick={() => (showNew = !showNew)}>
						{#if showNew}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
					</button>
				</div>
				{#if errNew}<small id="pw-err" class="perr">{errNew}</small>{:else}<small id="pw-hint" class="mute">Mindestens {PASSWORD_MIN} Zeichen.</small>{/if}
			</div>
			{#if view.e2e}<p class="mute">Deine Passphrase für verschlüsselte Angaben bleibt gleich.</p>{/if}
			<p class="mute">Andere Geräte werden danach abgemeldet.{#if waiting}{' '}Was hier noch nicht hochgeladen ist, lädt die App vorher hoch.{/if}</p>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">{netOnly('Passwort ändern')}</p>{/if}
			<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Ändert …' : 'Passwort ändern'}</button>
		</form>
	{/if}
</BottomSheet>

<style>
	.pw { display: grid; gap: 12px; }
	.pw label, .fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.pw label small, .fld small { font-weight: 400; font-size: var(--fs-sm); }
	.pwrow { display: flex; gap: 8px; align-items: center; }
	.pwrow input { flex: 1; min-width: 0; }
	.eye { flex: none; display: grid; place-items: center; width: 44px; height: var(--control-h); padding: 0; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--card); color: var(--foreground); }
	.eye[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); color: var(--primary-ink); }
	.eye :global(svg) { width: 20px; height: 20px; }
	.pw p { margin: 0; font-size: var(--fs-md); }
	.perr { color: var(--destructive-ink); }
	.pw input[aria-invalid='true'] { border: 2px solid var(--destructive); }
</style>
