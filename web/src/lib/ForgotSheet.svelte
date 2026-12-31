<!--
	„Passwort vergessen?“ beim Anmelden (Freunde-Paket F7, Konzept freunde.md 3.5, D11): ohne Mail – mit einem Code der
	Person, die eingeladen hat (bzw. vom Betreiber), E-Mail und neuem Passwort. Danach ist das Gerät angemeldet wie nach
	„Anmelden“ (`resetPassword` aus accountApi.js entscheidet wie `signIn` über lokale Daten eines anderen Kontos; die
	Seite übernimmt). Reißt die Antwort nach 2xx ab (`reachedServer`), gilt das Passwort schon: `onsaved` schließt und
	der Login sagt es. Fehler erst nach dem Versuch, am Feld. Nur mit Netz. Kein Autofokus (BottomSheet).
-->
<script>
	import { untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import Message from './Message.svelte';
	import { holder } from './gesture.js';
	import { resetPassword, PASSWORD_MIN } from './accountApi.js';
	import { normalizeCode, resetError } from './invite.js';
	import { loadAbout, contactMailOf } from './about.js';
	import InfoButton from './InfoButton.svelte';
	import Skeleton from './Skeleton.svelte';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';

	let { open = false, email: initial = '', online = true, onclose, ondone, onsaved } = $props();

	let email = $state('');
	let code = $state('');
	let pw = $state('');
	let showPw = $state(false);
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null); // { field, text } vom Server
	// L-Z12: Kontakt zum Betreiber im Sheet aufklappen (kein Seitenwechsel, Eingaben bleiben); nur zur Laufzeit aus /api/about
	let contactOpen = $state(false);
	let contact = $state(undefined); // undefined = lädt, '' = keine Angabe
	let encOpen = $state(false);
	let failed = $state(false); // Laden gescheitert: Das sagt nichts darüber, ob es einen Kontakt gibt
	// Beim Öffnen schon laden (Prüfung 23. 12. 2026, K-037): Ohne Kontaktangabe gibt es den Weg nicht, dann sagt das eine Zeile
	async function loadContact() {
		if (contact !== undefined) return;
		const a = await loadAbout();
		if (a) contact = typeof a.operator?.contact === 'string' ? a.operator.contact.trim() : '';
	}
	async function showContact() {
		contactOpen = !contactOpen;
		if (!contactOpen || contact !== undefined) return;
		failed = false;
		await loadContact();
		failed = contact === undefined;
	}
	const keep = holder();
	const view = $derived(keep(open ? {} : null));

	$effect(() => {
		if (open) { email = initial; if (online) { failed = false; untrack(loadContact); } }
		else { code = ''; pw = ''; showPw = false; tried = false; fail = null; busy = false; contactOpen = false; encOpen = false; }
	});

	const errMail = $derived(tried && !email.trim() ? 'Bitte die E-Mail eingeben.' : '');
	const errCode = $derived(tried && !normalizeCode(code).ok ? 'Der Code hat 8 Zeichen, z.\u00a0B. 7KQ4-M2XD.' : fail?.field === 'code' ? fail.text : '');
	const errPw = $derived(tried && pw.length < PASSWORD_MIN ? `Mindestens ${PASSWORD_MIN} Zeichen.` : fail?.field === 'password' ? fail.text : '');

	async function submit(e) {
		e.preventDefault();
		tried = true;
		fail = null;
		const c = normalizeCode(code);
		if (!email.trim() || !c.ok || pw.length < PASSWORD_MIN || busy) return;
		busy = true;
		try {
			const res = await resetPassword({ email, code: c.code, password: pw });
			ondone?.(res);
		} catch (err) {
			const f = resetError(err);
			// Antwort abgerissen, Passwort aber gesetzt: Ein zweiter Versuch scheiterte nur noch am verbrauchten Code –
			// zurück zum Login mit dem Hinweis.
			if (f.saved && onsaved) { busy = false; onsaved({ email: email.trim(), text: f.text }); return; }
			fail = f;
		}
		busy = false;
	}
</script>

<BottomSheet {open} {onclose} title="Passwort vergessen?">
	{#if view}
		<form class="fg" onsubmit={submit} novalidate>
			<p class="mute">Frag die Person, die dich eingeladen hat, nach einem Code zum Zurücksetzen. Er gilt 30 Minuten und nur einmal.</p>
			<!-- Rückfall ohne einladende Person (Konzept freunde.md 3.5 Punkt 5, Korrektur A26; L-Z12: Kontakt im Sheet) -->
			{#if contact === '' && online}<p class="mute" data-no-contact>Hat dich niemand eingeladen, lässt sich das Passwort derzeit nicht zurücksetzen.</p>
			{:else}<button type="button" class="tl-textbtn nobody" aria-expanded={contactOpen} aria-controls="fg-contact" data-no-inviter onclick={showContact}>Ohne einladende Person: Betreiber kontaktieren</button>{/if}
			{#if contactOpen && !(contact === '' && online)}
				<div id="fg-contact" class="contact" data-operator-contact>
					{#if failed}<p class="mute">Die Kontaktangabe gibt es nur mit Netz.</p>
					{:else if contact === undefined}<Skeleton kind="lines" rows={1} label="Kontakt wird geladen …" testid="contact-skel" />
					{:else if contactMailOf(contact)}<p>Der Betreiber setzt dein Passwort zurück.</p><a class="tl-textbtn" href="mailto:{contactMailOf(contact)}">{contactMailOf(contact)}</a>
					{:else if contact}<p>Der Betreiber setzt dein Passwort zurück: {contact}</p>
					{:else}<p class="mute">Die Kontaktangabe gibt es nur mit Netz.</p>{/if}
				</div>
			{/if}
			<label>E-Mail
				<input type="email" autocomplete="username" autocapitalize="off" spellcheck="false" bind:value={email} aria-invalid={!!errMail} />
				{#if errMail}<small class="perr">{errMail}</small>{/if}
			</label>
			<label>Code
				<input type="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" bind:value={code} oninput={() => fail?.field === 'code' && (fail = null)} aria-invalid={!!errCode} />
				{#if errCode}<small class="perr">{errCode}</small>{/if}
			</label>
			<div class="fld">
				<label for="fg-new">Neues Passwort</label>
				<div class="pwrow">
					<input id="fg-new" type={showPw ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={pw} oninput={() => fail?.field === 'password' && (fail = null)} aria-invalid={!!errPw} aria-describedby={errPw ? 'fg-err' : 'fg-hint'} />
					<button type="button" class="eye" aria-label="Passwort anzeigen" aria-pressed={showPw} onclick={() => (showPw = !showPw)}>
						{#if showPw}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
					</button>
				</div>
				{#if errPw}<small id="fg-err" class="perr">{errPw}</small>{:else}<small id="fg-hint" class="mute">Mindestens {PASSWORD_MIN} Zeichen.</small>{/if}
			</div>
			<div class="encrow">
				<p class="mute">Andere Geräte werden abgemeldet, Passkeys entfernt.</p>
				<InfoButton small kind="info" title="Verschlüsselte Angaben?" controls="fg-enc" bind:open={encOpen} />
			</div>
			{#if encOpen}<p id="fg-enc" class="tl-bubble"><b class="tl-bubble-title">Verschlüsselte Angaben?</b>Verschlüsselte Angaben öffnest du weiter mit deiner Passphrase bzw. dem Wiederherstellungscode – das Passwort ändert daran nichts.</p>{/if}
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">Passwort zurücksetzen geht nur mit Netz.</p>{/if}
			<div class="tl-sheet-foot fgbar"><button class="primary wide" disabled={busy || !online} aria-busy={busy}>{busy ? 'Setzt …' : 'Passwort setzen'}</button></div>
		</form>
	{/if}
</BottomSheet>

<style>
	.fg { display: grid; gap: 12px; }
	.fg label, .fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.fg label small, .fld small { font-weight: 400; font-size: var(--fs-sm); }
	.fg input { width: 100%; }
	.pwrow { display: flex; gap: 8px; align-items: center; }
	.pwrow input { flex: 1; min-width: 0; }
	.eye { flex: none; display: grid; place-items: center; width: 44px; height: var(--control-h); padding: 0; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--card); color: var(--foreground); }
	.eye[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); color: var(--primary-ink); }
	.eye :global(svg) { width: 20px; height: 20px; }
	.fg p { margin: 0; font-size: var(--fs-md); }
	.perr { color: var(--destructive-ink); }
	.nobody { justify-self: start; margin-left: -4px; text-align: left; }
	.contact { display: grid; gap: 4px; }
	.encrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.fg input[aria-invalid='true'] { border: 2px solid var(--destructive); }
</style>
