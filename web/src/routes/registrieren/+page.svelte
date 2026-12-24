<script>
	// Registrierung nur mit Einladungscode (Freunde F8, Konzept freunde.md 3.2, D2, D6, D24, D26): öffentlich, ohne
	// TabBar. Schritt 1 Code (aus dem Fragment `#code=` übernommen und sofort aus der Adresse entfernt), Schritt 2
	// Formular mit Name (optional), E-Mail, Passwort und Einwilligung A; „Konto anlegen“ erst mit Häkchen. Vor dem
	// Anlegen fragt die Seite, wenn auf dem Gerät noch Daten eines anderen Kontos warten (D24). Danach angemeldet und
	// ins Onboarding (/willkommen). Entwurf ohne Passwort im sessionStorage (`regDraft.js`). Nur mit Netz.
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { checkInvite, normalizeCode, formatCode, fmtDay, registerError, codeFromHash } from '$lib/invite';
	import { readRegDraft, writeRegDraft, clearRegDraft } from '$lib/regDraft';
	import { registerPrecheck, registerAccount, PASSWORD_MIN } from '$lib/accountApi';
	import { CONSENT_TEXTS, CURRENT_TEXT, POLICY_VERSION, loadConsent } from '$lib/consent';
	import { NEW_ACCOUNT_POINTS, REVOKE_A } from '$lib/privacy';
	import PageHeader from '$lib/PageHeader.svelte';
	import Message from '$lib/Message.svelte';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';

	const authed = pb.authStore.isValid;
	let step = $state('code'); // 'code' | 'form'
	let code = $state('');
	let name = $state('');
	let email = $state('');
	let pw = $state('');
	let showPw = $state(false);
	let agreeA = $state(false);
	let invite = $state(null); // { inviter, expires }
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null); // { field, text, taken?, saved? }
	let online = $state(true);
	let askOther = $state(false);
	let ready = $state(false);

	const errCode = $derived(fail?.field === 'code' ? fail.text : tried && step === 'code' && !normalizeCode(code).ok ? 'Der Code hat 8 Zeichen, z.\u00a0B. 7KQ4-M2XD.' : '');
	const errMail = $derived(fail?.field === 'email' ? fail.text : tried && step === 'form' && !/^\S+@\S+$/.test(email.trim()) ? 'Bitte eine gültige E-Mail eingeben.' : '');
	const errPw = $derived(fail?.field === 'password' ? fail.text : tried && step === 'form' && pw.length < PASSWORD_MIN ? `Mindestens ${PASSWORD_MIN} Zeichen.` : '');
	const errName = $derived(fail?.field === 'name' ? fail.text : name.trim().length > 60 ? 'Höchstens 60 Zeichen.' : '');

	onMount(() => {
		online = navigator.onLine;
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const fromLink = codeFromHash(location.hash);
		// Code aus dem Link sofort aus der Adresse (Verlauf, Lesezeichen, Synchronisation; Konzept 3.1)
		if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
		const d = readRegDraft();
		if (d) { name = d.name; email = d.email; code = d.code; }
		if (fromLink) code = fromLink;
		ready = true;
		if (!authed && normalizeCode(code).ok && online) check();
		return () => { removeEventListener('online', on); removeEventListener('offline', off); };
	});

	$effect(() => {
		if (ready && !authed) writeRegDraft({ code, name, email });
	});

	async function check(e) {
		e?.preventDefault();
		tried = true;
		fail = null;
		const c = normalizeCode(code);
		if (!c.ok || busy) return;
		if (!online) { fail = { field: null, text: 'Keine Verbindung – zum Anlegen brauchst du Netz.' }; return; }
		busy = true;
		try {
			const r = await checkInvite(c.code);
			invite = { inviter: r.inviter || '', expires: r.expires };
			code = formatCode(c.code);
			step = 'form';
			tried = false;
		} catch (err) {
			fail = registerError(err);
		}
		busy = false;
	}

	// L-Z06: „Konto anlegen“ bleibt tippbar; fehlt das Häkchen, führt der Tipp hin (Fehler erst nach dem Versuch)
	let agreeTried = $state(false);
	let agreeBox = $state();
	async function toConsent() {
		agreeTried = true;
		await tick();
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		agreeBox?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
		agreeBox?.focus({ preventScroll: true });
	}

	async function submit(e) {
		e?.preventDefault();
		tried = true;
		fail = null;
		if (!agreeA && !errMail && !errPw && !errName) { toConsent(); return; }
		if (!agreeA) agreeTried = true;
		if (errMail || errPw || errName || !agreeA || busy) return;
		if (!online) { fail = { field: null, text: 'Keine Verbindung – zum Anlegen brauchst du Netz.' }; return; }
		busy = true;
		const pre = await registerPrecheck().catch(() => 'ask');
		busy = false;
		if (pre === 'ask') { askOther = true; return; }
		await redeem();
	}

	async function redeem() {
		askOther = false;
		busy = true;
		let res;
		try {
			res = await registerAccount({
				code: normalizeCode(code).code, email, password: pw, name,
				consent: { a: true, text: CURRENT_TEXT.a, policy: POLICY_VERSION }
			});
		} catch (err) {
			fail = registerError(err);
			busy = false;
			if (fail.field === 'code') { step = 'code'; invite = null; }
			return;
		}
		clearRegDraft();
		pw = '';
		const switched = await res.commit();
		await loadConsent().catch(() => {});
		if (switched) { location.replace('/willkommen'); return; }
		await goto('/willkommen', { replaceState: true });
	}

	function cancel() {
		clearRegDraft();
		goto('/', { replaceState: true });
	}
	function backToCode() {
		step = 'code';
		invite = null;
		fail = null;
		tried = false;
	}
</script>

<svelte:head><title>Konto anlegen · Valo</title></svelte:head>

<main class="reg" data-step={step}>
	<PageHeader docTitle={false} title="Konto anlegen" back="/" backLabel="Zurück zur Anmeldung" sub={step === 'form' && invite ? `Einladung${invite.inviter ? ` von ${invite.inviter}` : ''} · gültig bis ${fmtDay(invite.expires)}` : 'Nur mit Einladungscode'} />

	{#if authed}
		<Message kind="info" text="Du bist schon angemeldet. Ein neues Konto legst du an, nachdem du dich abgemeldet hast (Einstellungen, Bereich „Konto“)." />
		<a class="tl-textbtn" href="/">Zur Startseite</a>
	{:else if step === 'code'}
		<form class="rg" onsubmit={check} novalidate>
			<p class="lead">Code aus deiner Einladung eingeben.</p>
			<label>Einladungscode
				<input id="rg-code" type="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" bind:value={code} oninput={() => fail?.field === 'code' && (fail = null)} aria-invalid={!!errCode} />
				{#if errCode}<small class="perr">{errCode}</small>{/if}
			</label>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			<div class="rgbar">
				{#if !online}<p class="off" role="status"><CloudOff aria-hidden="true" />Zum Anlegen brauchst du Netz.</p>{/if}
				<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Prüft …' : 'Code prüfen'}</button>
				<button type="button" class="tl-textbtn" onclick={cancel}>Abbrechen</button>
			</div>
		</form>
	{:else}
		<form class="rg" onsubmit={submit} novalidate>
			<label>Name (optional)
				<input type="text" autocomplete="given-name" bind:value={name} aria-invalid={!!errName} aria-describedby="rg-name-hint" />
				{#if errName}<small class="perr">{errName}</small>{:else}<small id="rg-name-hint" class="mute">Für die Begrüßung. Wer dich eingeladen hat und wen du einlädst, sieht ihn.</small>{/if}
			</label>
			<label>E-Mail
				<input type="email" autocomplete="email" autocapitalize="off" spellcheck="false" bind:value={email} oninput={() => fail?.field === 'email' && (fail = null)} aria-invalid={!!errMail} />
				{#if errMail}<small class="perr">{errMail}</small>{/if}
				{#if fail?.taken}<a class="tl-textbtn" href="/" onclick={() => clearRegDraft()}>Stattdessen anmelden</a>{/if}
			</label>
			<div class="fld">
				<label for="rg-pw">Passwort</label>
				<div class="pwrow">
					<input id="rg-pw" type={showPw ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={pw} oninput={() => fail?.field === 'password' && (fail = null)} aria-invalid={!!errPw} aria-describedby={errPw ? 'rg-pw-err' : 'rg-pw-hint'} />
					<button type="button" class="eye" aria-label="Passwort anzeigen" aria-pressed={showPw} onclick={() => (showPw = !showPw)}>
						{#if showPw}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
					</button>
				</div>
				{#if errPw}<small id="rg-pw-err" class="perr">{errPw}</small>{:else}<small id="rg-pw-hint" class="mute">Mindestens {PASSWORD_MIN} Zeichen.</small>{/if}
			</div>

			<section class="box" aria-labelledby="rg-data">
				<h2 id="rg-data" class="tl-group-label">Deine Daten</h2>
				<ul class="facts">{#each NEW_ACCOUNT_POINTS as p (p)}<li>{p}</li>{/each}</ul>
				<a class="lnk" href="/datenschutz">Datenschutzerklärung lesen</a>
				<label class="check" data-consent="a">
					<input type="checkbox" bind:checked={agreeA} bind:this={agreeBox} aria-invalid={agreeTried && !agreeA ? 'true' : undefined} aria-describedby={agreeTried && !agreeA ? 'rg-agree-err' : undefined} />
					<span>{CONSENT_TEXTS[CURRENT_TEXT.a].text}</span>
				</label>
				{#if agreeTried && !agreeA}<small id="rg-agree-err" class="perr" role="alert">Bitte zustimmen, um das Konto anzulegen.</small>{/if}
				<p class="small">{REVOKE_A} Konto ab 14 Jahren.</p>
			</section>

			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			<div class="rgbar">
				{#if !online}<p class="off" role="status"><CloudOff aria-hidden="true" />Zum Anlegen brauchst du Netz.</p>
				{:else if !agreeA}<button type="button" class="tl-textbtn" data-to-consent onclick={toConsent}><ArrowDown aria-hidden="true" />Zur Einwilligung</button>{/if}
				<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Legt an …' : 'Konto anlegen'}</button>
				<button type="button" class="tl-textbtn" onclick={backToCode}>Anderen Code eingeben</button>
			</div>
		</form>
	{/if}
</main>

<ConfirmSheet open={askOther} title="Daten eines anderen Kontos" confirmLabel="Trotzdem verwerfen" onconfirm={redeem} onclose={() => (askOther = false)}
	text="Auf diesem Gerät warten noch Daten des Kontos, das hier zuletzt angemeldet war. Sie sind noch nicht am Server. Mit dem neuen Konto werden sie gelöscht und lassen sich nicht zurückholen – erst mit dem bisherigen Konto anmelden, damit sie hochgeladen werden." />

<style>
	.reg { padding-bottom: calc(170px + env(safe-area-inset-bottom)); }
	.rg { display: grid; gap: 14px; margin-top: var(--section-head-gap); }
	.lead { margin: 0; font-size: var(--fs-lg); line-height: 1.5; }
	.rg label, .fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.rg label small, .fld small { font-weight: 400; font-size: var(--fs-sm); }
	.rg input[type='text'], .rg input[type='email'], .rg input[type='password'] { width: 100%; }
	.pwrow { display: flex; gap: 8px; align-items: center; }
	.pwrow input { flex: 1; min-width: 0; }
	.eye { flex: none; display: grid; place-items: center; width: 44px; height: var(--control-h); padding: 0; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--card); color: var(--foreground); }
	.eye[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); color: var(--primary-ink); }
	.eye :global(svg) { width: 20px; height: 20px; }
	.perr { color: var(--destructive-ink); }
	.rg input[aria-invalid='true'] { border: 2px solid var(--destructive); }
	.box { display: grid; gap: 8px; padding: var(--card-pad); border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.box h2 { margin: 0; }
	.facts { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: var(--fs-base); line-height: 1.45; }
	.lnk { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); font-weight: 600; font-size: var(--fs-base); }
	.check { display: grid !important; grid-template-columns: 24px minmax(0, 1fr); gap: 12px; align-items: start; min-height: 44px; padding: 10px 0; font-weight: 400 !important; line-height: 1.5; cursor: pointer; }
	.check input { width: 22px; height: 22px; margin: 2px 0 0; accent-color: var(--primary); }
	.small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.rgbar {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
		display: grid; gap: 6px; justify-items: center;
		padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: var(--background); border-top: 1px solid var(--border);
	}
	.rgbar .primary { width: 100%; max-width: 728px; }
	.off { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.off :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
