<!--
	„Passwort vergessen?“ beim Anmelden (Konzept freunde.md 3.5): Schritt 1 schickt einen Code an die E-Mail des Kontos
	(F9, 1. 1. 2027), Schritt 2 setzt damit das neue Passwort. Code statt Link, weil ein Link aus der Mail am iPhone Safari
	öffnet und nicht die installierte App. „Ich habe schon einen Code“ führt direkt zu Schritt 2: nach dem Neuladen beim
	Blick ins Postfach und für den Code der Person, die eingeladen hat (F7, gleiches Format). Ob es zur Adresse ein Konto
	gibt, sagt die App nie. Danach ist das Gerät angemeldet wie nach „Anmelden“ (`resetPassword` aus accountApi.js
	entscheidet wie `signIn` über lokale Daten eines anderen Kontos; die Seite übernimmt). Reißt die Antwort nach 2xx ab
	(`reachedServer`), gilt das Passwort schon: `onsaved` schließt und der Login sagt es. Fehler erst nach dem Versuch, am
	Feld. Nur mit Netz. Kein Autofokus (BottomSheet). Lädt erst beim Öffnen (Erstaufruf).
-->
<script>
	import { tick, untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import Message from './Message.svelte';
	import { holder } from './gesture.js';
	import { netOnly } from './words.js';
	import { resetPassword, requestResetMail, emailError, PASSWORD_MIN } from './accountApi.js';
	import { normalizeCode, resetError } from './invite.js';
	import { loadAbout, contactMailOf } from './about.js';
	import InfoButton from './InfoButton.svelte';
	import Skeleton from './Skeleton.svelte';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';

	let { open = false, email: initial = '', online = true, onclose, ondone, onsaved } = $props();

	let step = $state('mail');
	let sentTo = $state(''); // Adresse, an die der Code ging; '' = Code schon vorhanden
	let resent = $state(false);
	let sentEl = $state(null);
	let email = $state('');
	let code = $state('');
	let pw = $state('');
	let showPw = $state(false);
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null); // { field, text } vom Server
	// „Kein Zugriff auf diese E-Mail?“: Code der einladenden Person bzw. Kontakt zum Betreiber (L-Z12), zur Laufzeit aus /api/about
	let contactOpen = $state(false);
	let contact = $state(undefined); // undefined = lädt, '' = keine Angabe
	let encOpen = $state(false);
	let failed = $state(false); // Laden gescheitert: Das sagt nichts darüber, ob es einen Kontakt gibt
	async function showContact() {
		contactOpen = !contactOpen;
		if (!contactOpen || contact !== undefined) return;
		failed = false;
		const a = await loadAbout();
		if (a) contact = typeof a.operator?.contact === 'string' ? a.operator.contact.trim() : '';
		failed = !a;
	}
	let run = 0; // Öffnung: Was eine ältere noch zurückbekommt, zählt nicht mehr
	const keep = holder();
	const view = $derived(keep(open ? { step, sentTo, resent } : null));

	$effect(() => {
		run++;
		if (open) email = untrack(() => initial);
		else { step = 'mail'; sentTo = ''; resent = false; code = ''; pw = ''; showPw = false; tried = false; fail = null; busy = false; contactOpen = false; encOpen = false; }
	});

	const errMail = $derived(tried && !email.trim() ? 'Bitte die E-Mail eingeben.' : fail?.field === 'email' ? fail.text : '');
	const errCode = $derived(tried && !normalizeCode(code).ok ? 'Der Code hat 8 Zeichen, z.\u00a0B. 7KQ4-M2XD.' : fail?.field === 'code' ? fail.text : '');
	const errPw = $derived(tried && pw.length < PASSWORD_MIN ? `Mindestens ${PASSWORD_MIN} Zeichen.` : fail?.field === 'password' ? fail.text : '');

	function go(to) {
		step = to;
		code = ''; tried = false; fail = null; resent = false;
	}
	function ownCode() { sentTo = ''; go('code'); }
	async function send(again = false) {
		fail = null;
		busy = true;
		const mine = run;
		const to = email.trim();
		try {
			await requestResetMail(to);
			if (mine !== run) return;
			sentTo = to;
			go('code');
			resent = again;
			await tick();
			sentEl?.focus();
		} catch (err) {
			if (mine === run) fail = emailError(err);
		} finally {
			if (mine === run) busy = false;
		}
	}
	function request(e) {
		e.preventDefault();
		tried = true;
		if (email.trim() && !busy) send();
	}
	async function submit(e) {
		e.preventDefault();
		tried = true;
		fail = null;
		const c = normalizeCode(code);
		if (!email.trim() || !c.ok || pw.length < PASSWORD_MIN || busy) return;
		busy = true;
		const mine = run;
		try {
			const res = await resetPassword({ email, code: c.code, password: pw });
			ondone?.(res);
		} catch (err) {
			const f = resetError(err);
			if (mine !== run && !f.saved) return;
			// Antwort abgerissen, Passwort aber gesetzt: Ein zweiter Versuch scheiterte nur noch am verbrauchten Code –
			// zurück zum Login mit dem Hinweis.
			if (f.saved && onsaved) { busy = false; onsaved({ email: email.trim(), text: f.text }); return; }
			fail = f;
		}
		busy = false;
	}
</script>

<BottomSheet {open} {onclose} onback={view?.step === 'code' && !busy ? () => go('mail') : undefined} title={view?.step === 'code' ? 'Neues Passwort' : 'Passwort vergessen?'}>
	{#snippet mailField()}
		<label>E-Mail
			<input type="email" autocomplete="username" autocapitalize="off" spellcheck="false" bind:value={email} readonly={busy} oninput={() => fail?.field === 'email' && (fail = null)} aria-invalid={!!errMail} />
			{#if errMail}<small class="perr" role="alert">{errMail}</small>{/if}
		</label>
	{/snippet}
	{#if view?.step === 'mail'}
		<form class="fg" onsubmit={request} novalidate data-forgot-mail>
			{@render mailField()}
			<p class="mute">Du bekommst einen Code an diese Adresse. Damit setzt du ein neues Passwort.</p>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">{netOnly('Passwort zurücksetzen')}</p>{/if}
			<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Schickt …' : 'Code schicken'}</button>
			<button type="button" class="tl-textbtn mid" disabled={busy} onclick={ownCode}>Ich habe schon einen Code</button>
			<button type="button" class="tl-textbtn mid" aria-expanded={contactOpen} aria-controls="fg-contact" data-no-mail onclick={showContact}>Kein Zugriff auf diese E-Mail?</button>
			{#if contactOpen}
				<div id="fg-contact" class="contact" data-operator-contact>
					<p>Die Person, die dich eingeladen hat, kann dir in der App einen Code erzeugen.</p>
					{#if failed}<p class="mute">Die Kontaktangabe des Betreibers gibt es nur mit Netz.</p>
					{:else if contact === undefined}<Skeleton kind="lines" rows={1} label="Kontakt wird geladen …" testid="contact-skel" />
					{:else if contactMailOf(contact)}<p>Sonst hilft der Betreiber:</p><a class="tl-textbtn" href="mailto:{contactMailOf(contact)}">{contactMailOf(contact)}</a>
					{:else if contact}<p>Sonst hilft der Betreiber: {contact}</p>{/if}
				</div>
			{/if}
		</form>
	{:else if view}
		<form class="fg" onsubmit={submit} novalidate data-forgot-code>
			{#if view.sentTo}
				<p tabindex="-1" bind:this={sentEl} data-sent>Gibt es zu <b>{view.sentTo}</b> ein Konto, ist ein {view.resent ? 'neuer ' : ''}Code dorthin unterwegs. Er gilt 30&nbsp;Minuten.</p>
				<!-- für die Passwortverwaltung: zu welchem Konto das neue Passwort gehört -->
				<input class="sr-only" type="email" autocomplete="username" value={view.sentTo} readonly tabindex="-1" aria-hidden="true" />
			{:else}{@render mailField()}{/if}
			<label>Code
				<input type="text" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX" bind:value={code} oninput={() => fail?.field === 'code' && (fail = null)} aria-invalid={!!errCode} />
				{#if errCode}<small class="perr" role="alert">{errCode}</small>{/if}
			</label>
			{#if view.sentTo}
				<div class="resend">
					<p class="mute">Nichts angekommen? Sieh auch im Spam-Ordner nach.</p>
					<button type="button" class="tl-textbtn" disabled={busy || !online} onclick={() => send(true)}>Neuen Code schicken</button>
				</div>
			{/if}
			<div class="fld">
				<label for="fg-new">Neues Passwort</label>
				<div class="pwrow">
					<input id="fg-new" type={showPw ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={pw} oninput={() => fail?.field === 'password' && (fail = null)} aria-invalid={!!errPw} aria-describedby={errPw ? 'fg-err' : 'fg-hint'} />
					<button type="button" class="eye" aria-label="Passwort anzeigen" aria-pressed={showPw} onclick={() => (showPw = !showPw)}>
						{#if showPw}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
					</button>
				</div>
				{#if errPw}<small id="fg-err" class="perr" role="alert">{errPw}</small>{:else}<small id="fg-hint" class="mute">Mindestens {PASSWORD_MIN} Zeichen.</small>{/if}
			</div>
			<div class="encrow">
				<p class="mute">Andere Geräte werden abgemeldet, Passkeys entfernt.</p>
				<InfoButton small kind="info" title="Verschlüsselte Angaben?" controls="fg-enc" bind:open={encOpen} />
			</div>
			{#if encOpen}<p id="fg-enc" class="tl-bubble"><b class="tl-bubble-title">Verschlüsselte Angaben?</b>Verschlüsselte Angaben öffnest du weiter mit deiner Passphrase bzw. dem Wiederherstellungscode – das Passwort ändert daran nichts.</p>{/if}
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">{netOnly('Passwort zurücksetzen')}</p>{/if}
			<div class="tl-sheet-foot fgbar"><button class="primary wide" disabled={busy || !online} aria-busy={busy}>{busy ? 'Setzt …' : 'Passwort setzen'}</button></div>
		</form>
	{/if}
</BottomSheet>

<style>
	.fg { display: grid; gap: 12px; }
	.fg label, .fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.fg label small, .fld small { font-weight: 400; font-size: var(--fs-sm); }
	.fg input:not(.sr-only) { width: 100%; }
	.pwrow { display: flex; gap: 8px; align-items: center; }
	.pwrow input { flex: 1; min-width: 0; }
	.eye { flex: none; display: grid; place-items: center; width: 44px; height: var(--control-h); padding: 0; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--card); color: var(--foreground); }
	.eye[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); color: var(--primary-ink); }
	.eye :global(svg) { width: 20px; height: 20px; }
	.fg p { margin: 0; font-size: var(--fs-md); }
	.perr { color: var(--destructive-ink); }
	.fg p { overflow-wrap: anywhere; }
	.fg p:focus { outline: none; }
	.mid { justify-self: center; }
	.resend { display: grid; justify-items: start; }
	.resend button { padding-inline: 0; }
	.contact { display: grid; gap: 4px; }
	.encrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.fg input[aria-invalid='true'] { border: 2px solid var(--destructive); }
</style>
