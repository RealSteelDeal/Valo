<!--
	„Verschlüsselte Angaben zurücksetzen“ (Freunde F-E5, Konzept freunde-e2e.md 7.7 c): zweimal fragen in einem Sheet
	wie „Konto löschen“ (keine gestapelten Sheets).
	1. „… zurücksetzen?“: was verloren geht (mit der Zahl der verschlüsselten bzw. wartenden Fortschrittsfotos; solange
	   gezählt wird, die Fotos allgemein), was bleibt; ist dieses
	   Gerät entsperrt, zuerst der Weg ohne Verlust („Schlüssel neu erzeugen“) und „Erst exportieren“; „Weiter zum Zurücksetzen“ als Rahmen.
	2. „Wirklich zurücksetzen?“ mit dem Login-Passwort und „Angaben endgültig zurücksetzen“ (einziger gefüllter Gefahr-Knopf);
	   der Fokus liegt auf „Abbrechen“. Nur mit Netz.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import Message from './Message.svelte';
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { holder } from './gesture.js';
	import { resetVault, resetPhotoCount, resetLostText, setupErrorText } from './vaultSetup.js';

	let { open = false, online = true, unlocked = false, onclose, onrekey, ondone } = $props();

	let step = $state('ask');
	let photos = $state(undefined); // undefined = wird gezählt, null = unbekannt
	let pw = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null); // { field: 'pw' | null, text }
	let cancelBtn = $state(null);
	const keep = holder();
	const view = $derived(keep(open ? { step, photos, unlocked } : null));
	const errPw = $derived(tried && !pw ? 'Bitte dein Passwort eingeben.' : fail?.field === 'pw' ? fail.text : '');

	$effect(() => {
		if (open) {
			step = 'ask'; pw = ''; tried = false; fail = null; busy = false; photos = undefined;
			resetPhotoCount().then((n) => (photos = n));
		}
	});

	// Zweite Frage im selben Sheet: Fokus auf „Abbrechen“ – nie auf „Zurücksetzen“, kein Autofokus im Passwortfeld.
	async function next() {
		step = 'confirm';
		await tick();
		cancelBtn?.focus();
	}

	async function reset(e) {
		e.preventDefault();
		tried = true;
		fail = null;
		if (!pw || busy) return;
		busy = true;
		try {
			const res = await resetVault(pw);
			busy = false;
			ondone?.(res);
		} catch (err) {
			fail = { field: err?.code === 'password' ? 'pw' : null, text: setupErrorText(err) };
			busy = false;
		}
	}
</script>

<!-- Rückfrage (L-Z22, M-05): kein ×, „Abbrechen“ unten; im zweiten Schritt „Zurück“ zur ersten Frage -->
<BottomSheet {open} {onclose} close={false} onback={view?.step === 'confirm' && !busy ? () => (step = 'ask') : undefined} title={view?.step === 'confirm' ? 'Wirklich zurücksetzen?' : 'Angaben zurücksetzen?'}>
	{#if view?.step === 'confirm'}
		<form class="rs" onsubmit={reset} novalidate data-reset-confirm>
			<p>Die verschlüsselten Angaben werden am Server und auf diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.</p>
			<label>Passwort zur Bestätigung
				<input type="password" autocomplete="current-password" bind:value={pw} oninput={() => fail?.field && (fail = null)} aria-invalid={!!errPw} />
				<small class="hint">Das Passwort, mit dem du dich anmeldest, nicht die Passphrase.</small>
				{#if errPw}<small class="perr">{errPw}</small>{/if}
			</label>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">Zurücksetzen geht nur mit Netz.</p>{/if}
			<button class="danger" disabled={busy || !online} aria-busy={busy}>{busy ? 'Setzt zurück …' : 'Angaben endgültig zurücksetzen'}</button>
			<button type="button" class="secondary" disabled={busy} onclick={onclose} bind:this={cancelBtn}>Abbrechen</button>
		</form>
	{:else if view}
		<div class="rs" data-reset-ask>
			{#if view.unlocked}
				<Message kind="info" box text="Dieses Gerät ist entsperrt. Mit „Schlüssel neu erzeugen“ behältst du deine Angaben und bekommst eine neue Passphrase und einen neuen Code." />
				<button type="button" class="secondary" onclick={onrekey}>Schlüssel neu erzeugen</button>
			{/if}
			<p aria-busy={view.photos === undefined}>
				Gelöscht werden am Server und auf diesem Gerät: {resetLostText(view.photos === undefined ? null : view.photos)}.
			</p>
			{#if view.photos === undefined}<p class="mute" aria-live="polite">Fortschrittsfotos werden gezählt …</p>{/if}
			<p class="mute">Einheiten, Routinen, Wochenplan und Soll bleiben. Danach kannst du die Verschlüsselung neu einrichten.</p>
			<p class="mute">Das lässt sich nicht rückgängig machen – auch nicht durch den Betreiber.</p>
			{#if view.unlocked}<button type="button" class="secondary" onclick={() => goto('/einstellungen/daten#export')}>Erst exportieren</button>{/if}
			<button type="button" class="danger-out" disabled={!online} onclick={next}>Weiter zum Zurücksetzen</button>
			{#if !online}<p class="mute" role="status">Zurücksetzen geht nur mit Netz.</p>{/if}
			<button type="button" class="secondary" onclick={onclose}>Abbrechen</button>
		</div>
	{/if}
</BottomSheet>

<style>
	.rs { display: grid; gap: 10px; }
	.rs p { margin: 0; font-size: var(--fs-base); }
	.rs p.mute { font-size: var(--fs-md); color: var(--muted-foreground); }
	.rs label { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.rs label small { font-weight: 400; font-size: var(--fs-sm); }
	.hint { color: var(--muted-foreground); }
	.perr { color: var(--destructive-ink); }
	.rs input[aria-invalid='true'] { border: 2px solid var(--destructive); }
</style>
