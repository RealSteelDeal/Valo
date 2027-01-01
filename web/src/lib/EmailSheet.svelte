<!--
	„E-Mail ändern“ (Freunde F9, 1. 1. 2027): neue Adresse und Passwort, dann der Code, den der Server an die neue Adresse
	schickt. Code statt Link, weil ein Link aus der Mail am iPhone Safari öffnet und nicht die installierte App. `pending` =
	offener Wechsel { email, expires } der Seite: Lädt die App beim Blick ins Postfach neu, geht es beim Code weiter.
	Nur mit Netz. Fehler erst nach dem Versuch, am Feld. Kein Autofokus (BottomSheet).
-->
<script>
	import { tick, untrack } from 'svelte';
	import BottomSheet from './BottomSheet.svelte';
	import Message from './Message.svelte';
	import { holder } from './gesture.js';
	import { loadEmailChange, requestEmailChange, confirmEmailChange, emailError, emailPending, devicePending } from './accountApi.js';
	import { noConnection } from './safeSend.js';
	import { fmtClock } from './invite.js';
	import { netOnly } from './words.js';

	let { open = false, online = true, pending = null, onpending, onclose, ondone } = $props();

	let step = $state('ask');
	let email = $state('');
	let pw = $state('');
	let code = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null); // { field, text, gone? } vom Server
	let resent = $state(false);
	let lost = false; // Antwort auf „Code schicken“ blieb aus: Der Code kann trotzdem unterwegs sein
	let waiting = $state(false);
	let sentEl = $state(null);
	const keep = holder();
	const view = $derived(keep(open ? { step, to: pending?.email || '', until: fmtClock(pending?.expires) } : null));

	$effect(() => {
		if (!open) { lost = false; email = ''; pw = ''; code = ''; tried = false; fail = null; busy = false; resent = false; waiting = false; return; }
		untrack(() => { fail = null; busy = false; step = emailPending(pending) ? 'code' : 'ask'; if (step === 'code') email = pending.email; });
		// wie „Passwort ändern“ (L-T53): der Satz zum Hochladen steht nur, wenn auf dem Gerät etwas wartet
		devicePending().then((p) => (waiting = !!(p.waiting || p.activities || p.photos || p.photosUnknown || p.unsent || p.deletes))).catch(() => {});
	});

	const errMail = $derived(tried && !email.trim() ? 'Bitte die neue E-Mail eingeben.' : fail?.field === 'email' ? fail.text : '');
	const errPw = $derived(tried && !pw ? 'Bitte dein Passwort eingeben.' : fail?.field === 'password' ? fail.text : '');
	const digits = $derived(code.replace(/\s/g, ''));
	const errCode = $derived(tried && !/^\d{6}$/.test(digits) ? 'Der Code hat 6 Ziffern.' : fail?.field === 'code' ? fail.text : '');

	function toAsk() {
		step = 'ask';
		code = ''; tried = false; fail = null; resent = false;
	}
	async function send(again = false) {
		fail = null;
		resent = false;
		busy = true;
		try {
			const sent = lost ? await loadEmailChange() : null;
			onpending?.(sent && sent.email === email.trim() ? sent : await requestEmailChange({ email, password: pw }));
			lost = false;
			code = ''; tried = false;
			resent = again;
			step = 'code';
			await tick();
			sentEl?.focus();
		} catch (err) {
			lost = !again && noConnection(err);
			fail = emailError(err);
			if (fail.field === 'email' || fail.field === 'password') step = 'ask';
		}
		busy = false;
	}
	function request(e) {
		e.preventDefault();
		tried = true;
		if (email.trim() && pw && !busy) send();
	}
	// Nach einem Neuladen kennt die App das Passwort nicht mehr: dann zurück zum ersten Schritt
	function again() {
		if (busy) return;
		if (email && pw) send(true);
		else toAsk();
	}
	async function confirm(e) {
		e.preventDefault();
		tried = true;
		fail = null;
		resent = false;
		if (!/^\d{6}$/.test(digits) || busy) return;
		busy = true;
		try {
			const r = await confirmEmailChange(digits);
			onpending?.(null);
			ondone?.(r);
		} catch (err) {
			const f = emailError(err);
			if (f.gone || f.field === 'email') onpending?.(null);
			if (f.field === 'email') toAsk();
			fail = f;
		}
		busy = false;
	}
</script>

<BottomSheet {open} {onclose} onback={view?.step === 'code' && !busy ? toAsk : undefined} title={view?.step === 'code' ? 'Code eingeben' : 'E-Mail ändern'}>
	{#if view?.step === 'code'}
		<form class="em" onsubmit={confirm} novalidate data-email-code>
			{#if view.to}<p tabindex="-1" bind:this={sentEl}>{resent ? 'Neuer Code' : 'Code'} an <b>{view.to}</b> geschickt. Er gilt bis {view.until}.</p>{/if}
			<label>Code
				<input class="code" type="text" inputmode="numeric" autocomplete="one-time-code" spellcheck="false" bind:value={code} oninput={() => fail?.field === 'code' && (fail = null)} aria-invalid={!!errCode} />
				{#if errCode}<small class="perr" role="alert">{errCode}</small>{/if}
			</label>
			<p class="mute">Nichts angekommen? Sieh auch im Spam-Ordner nach.</p>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">{netOnly('E-Mail ändern')}</p>{/if}
			<button class="primary" disabled={busy || !online} aria-busy={busy}>E-Mail ändern</button>
			<button type="button" class="tl-textbtn again" disabled={busy || !online} onclick={again}>Neuen Code schicken</button>
		</form>
	{:else if view}
		<form class="em" onsubmit={request} novalidate data-email-ask>
			<label>Neue E-Mail
				<input type="email" autocomplete="email" autocapitalize="off" spellcheck="false" bind:value={email} oninput={() => fail?.field === 'email' && (fail = null)} aria-invalid={!!errMail} />
				{#if errMail}<small class="perr" role="alert">{errMail}</small>{/if}
			</label>
			<label>Passwort
				<input type="password" autocomplete="current-password" bind:value={pw} oninput={() => fail?.field === 'password' && (fail = null)} aria-invalid={!!errPw} />
				{#if errPw}<small class="perr" role="alert">{errPw}</small>{/if}
			</label>
			<p class="mute">Du bekommst einen Code an die neue Adresse. Nach dem Ändern werden andere Geräte abgemeldet.{#if waiting}{' '}Was hier noch nicht hochgeladen ist, lädt die App vorher hoch.{/if}</p>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">{netOnly('E-Mail ändern')}</p>{/if}
			<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Schickt …' : 'Code schicken'}</button>
		</form>
	{/if}
</BottomSheet>

<style>
	.em { display: grid; gap: 12px; }
	.em label { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.em label small { font-weight: 400; font-size: var(--fs-sm); }
	.em input { width: 100%; }
	.em .code { font-variant-numeric: tabular-nums; letter-spacing: 0.2em; }
	.em p { margin: 0; font-size: var(--fs-base); overflow-wrap: anywhere; }
	.em p:focus { outline: none; }
	.em p.mute { font-size: var(--fs-md); }
	.again { justify-self: center; }
	.perr { color: var(--destructive-ink); }
	.em input[aria-invalid='true'] { border: 2px solid var(--destructive); }
</style>
