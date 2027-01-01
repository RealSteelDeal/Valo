<script module>
	// L-Z12: nach „Passwort vergessen?“ bestätigt ein Hinweis auf Start das neue Passwort (auch nach dem Neustart)
	export const RESET_OK = 'Neues Passwort gespeichert. Andere Geräte sind abgemeldet.';
</script>

<script>
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loginError } from '$lib/safeSend';
	import { signIn, signInWithPasskey, EMAIL_RELOGIN, emailChangeUnsure } from '$lib/accountApi';
	import { expiredTitle } from '$lib/account';
	import { passkeySupported, passkeyError } from '$lib/passkey';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import { markIfNewDevice } from '$lib/deviceSetup';
	import { loadConsent, readConsent, consentGate } from '$lib/consent';
	import { loginGate } from '$lib/loginGate.svelte.js';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import Message from '$lib/Message.svelte';
	import { deviceEnabled } from '$lib/push';
	import { LOGIN_PHOTO } from '$lib/stockPhotos.login.js';
	import { onboarding } from '$lib/onboarding';
	import { APP_NAME } from '$lib/brand.js';
	import { OTHER_DATA_ASK } from '$lib/words.js';
	import NetOnly from '$lib/NetOnly.svelte';
	import OkText from '$lib/OkText.svelte';
	import Wordmark from '$lib/Wordmark.svelte';

	// Anmeldung auf Start: Formular, Passkey, „Passwort vergessen?“ und die Rückfrage bei wartenden Daten eines anderen
	// Kontos. Die Seite zeigt sie, solange niemand angemeldet ist bzw. die Anmeldung noch läuft (`loginGate`), und bekommt
	// über `ondone` Bescheid, wenn sie laden soll. `gone` (Hinweis nach „Konto löschen“) setzt die Seite aus der Adresse.
	let { gone = $bindable(''), outbox, online, toast, ondevice, ondone } = $props();
	let email = $state('');
	let password = $state('');
	let error = $state('');
	// Das Anmeldefoto steht sofort (LCP, kein Springen) und lädt über app.html vorab.
	const loginPhoto = LOGIN_PHOTO;

	// Anmelden über eine Hilfsinstanz (accountApi.js, D24): Warten auf dem Gerät noch Daten eines anderen Kontos, fragt die
	// Seite erst nach, bevor die Anmeldung gilt; „Abbrechen“ verwirft sie, nur „Wartende Daten verwerfen“ übernimmt sie.
	let switchAsk = $state(null);
	let signing = $state(false);
	// Stand der Einwilligung gleich nach dem Anmelden (höchstens 4 s, G): fehlt A bzw. gibt es eine neue Fassung, geht es
	// direkt zu /einwilligung, ohne dass Start erst aufblitzt (Review F6). Ohne Netz bzw. ohne Antwort: letzter Spiegel.
	async function consentTarget() {
		const record = pb.authStore.record;
		let st = null;
		if (navigator.onLine) st = await Promise.race([loadConsent().catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]);
		st ||= readConsent();
		const asked = Math.max(onboarding.get()?.privacy || 0, record?.onboarding?.privacy || 0);
		return consentGate({ record, st, asked }) ? `/einwilligung?ziel=${encodeURIComponent('/')}` : '';
	}
	async function finishLogin(commit, { reset = false } = {}) {
		password = '';
		signing = true;
		loginGate.pending = true;
		let to;
		let fresh = false;
		// Wirft hier etwas (Speicher voll, Navigation abgebrochen), bliebe die Anmeldung sonst bis zum Neuladen gesperrt
		try {
			// Anderes Konto als zuletzt auf diesem Gerät: dessen lokale Daten sind weg, also frisch starten.
			fresh = await commit();
			markIfNewDevice({ pushOn: deviceEnabled() }); // L-Z16: Gerät ohne Gerätedaten → „Auf diesem Gerät einrichten“
			ondevice();
			if (fresh) { location.replace(reset ? '/?passwort=neu' : '/'); return; }
			if (reset) toast.show(RESET_OK, null, { ms: 4000, kind: 'check' });
			to = await consentTarget();
			if (to) await goto(to, { replace: true });
		} finally {
			// beim Neuladen (fresh) bleibt die Sperre, bis die Seite weg ist
			if (!fresh) { loginGate.pending = false; signing = false; }
		}
		if (to) return;
		await ondone();
	}
	async function login(e) {
		e.preventDefault();
		error = '';
		gone = '';
		signing = true;
		let res;
		try {
			res = await signIn(email, password);
		} catch (e) {
			error = loginError(e, navigator.onLine);
			signing = false;
			return;
		}
		signing = false;
		if (res.decision === 'ask') { switchAsk = res; return; }
		await finishLogin(res.commit);
	}
	// W2: Anmelden mit Passkey (Face ID); nicht in der iPhone-App. Abbrechen bleibt still.
	const canPasskey = passkeySupported();
	async function passkeyLogin() {
		error = '';
		gone = '';
		signing = true;
		let res;
		try {
			res = await signInWithPasskey();
		} catch (e) {
			error = passkeyError(e);
			signing = false;
			return;
		}
		signing = false;
		if (res.decision === 'ask') { switchAsk = res; return; }
		await finishLogin(res.commit);
	}
	// „Passwort vergessen?“ (F7): Das neue Passwort gilt schon am Server; danach wie nach „Anmelden“.
	let forgotOpen = $state(false);
	// Erst beim ersten Öffnen laden (Erstaufruf, Bundle-Budget); ohne Netz kommt es aus dem Service Worker
	let ForgotSheet = $state(null);
	function openForgot() {
		resetNote = '';
		error = '';
		if (ForgotSheet) { forgotOpen = true; return; }
		import('$lib/ForgotSheet.svelte').then((m) => { ForgotSheet = m.default; forgotOpen = true; }, () => { error = 'Das hat nicht geladen. Mit Netz noch einmal versuchen.'; });
	}
	let resetNote = $state(emailChangeUnsure() || new URLSearchParams(location.search).get('konto') === 'email' ? EMAIL_RELOGIN : '');
	async function afterReset(res) {
		forgotOpen = false;
		password = '';
		if (res.decision === 'ask') { switchAsk = { ...res, reset: true }; return; }
		await finishLogin(res.commit, { reset: true });
	}
	function resetSaved({ email: mail, text }) {
		forgotOpen = false;
		password = '';
		if (mail) email = mail;
		resetNote = text;
	}
	function cancelSwitch() {
		if (switchAsk?.reset) resetNote = 'Neues Passwort gespeichert – damit kannst du dich anmelden.';
		switchAsk = null;
	}
	async function discardAndLogin() {
		const res = switchAsk;
		switchAsk = null;
		await finishLogin(res.commit, { reset: !!res.reset });
	}
</script>

	<!-- Bühne gleich im Markup statt später aus depth.js: die nachgereichte Kopie wurde sonst zum LCP-Element (Lighthouse) -->
	{#if loginPhoto && !gone && !outbox.length}<div class="tl-stage" aria-hidden="true"><img src={loginPhoto.src} alt="" decoding="async" /></div>{/if}
	<!-- Formularseite: ohne Scroll-Bewegung (depth.js), Links unter dem Formular in voller Farbe -->
	<div class="login-wrap" data-depth-still>
		<h1 class="brand"><Wordmark mark /></h1>
		{#if loginPhoto && !gone && !outbox.length}<img class="login-photo" src={loginPhoto.src} width={loginPhoto.w} height={loginPhoto.h} alt="" decoding="async" fetchpriority="high" />{/if}
		{#if gone}<Message kind="ok" box title="Konto gelöscht" text={gone} class="gone" />{/if}
		<!-- L-G03: abgelaufene Anmeldung mit wartenden Einheiten – ein Satz, was zu tun ist; das Formular darunter meldet neu an -->
		{#if !gone && outbox.length && !switchAsk}<Message kind="info" box title={expiredTitle(outbox.length)} text="Neu anmelden, dann lädt die App sie hoch." class="expired" />{/if}
		<form class="card login" onsubmit={login} data-unsaved={email || password ? '' : undefined}>
			<label>E-Mail <input type="email" bind:value={email} autocomplete="username" required /></label>
			<label>Passwort <input type="password" bind:value={password} autocomplete="current-password" required /></label>
			<NetOnly verb="Anmelden" />
			<button class="primary" disabled={signing} aria-busy={signing}>Anmelden</button>
			{#if canPasskey}<button type="button" class="secondary passkey" disabled={signing} onclick={passkeyLogin}><KeyRound aria-hidden="true" />Mit Passkey anmelden</button>{/if}
			{#if error}<p role="alert" class="err">{error}</p>{/if}
			{#if resetNote}<p role="status" class="mute"><OkText text={resetNote} ok={resetNote !== EMAIL_RELOGIN} /></p>{/if}
			<button type="button" class="tl-textbtn forgot" onclick={openForgot}>Passwort vergessen?</button>
		</form>
		<!-- Registrierung nur mit Einladungscode (Freunde F8, Konzept 3.3) -->
		<div class="invite-note">
			<p class="mute">Noch kein Konto? Den Code bekommst du von jemandem, der {APP_NAME} nutzt.</p>
			<a class="tl-textbtn" href="/registrieren" data-register>Mit Einladungscode registrieren</a>
		</div>
		<nav class="legal" aria-label="Rechtliches"><a href="/datenschutz">Datenschutz</a><a href="/ueber">Hilfe und Info</a></nav>
	</div>
<ConfirmSheet open={!!switchAsk} title={OTHER_DATA_ASK.title} text={OTHER_DATA_ASK.text} confirmLabel={OTHER_DATA_ASK.label} onconfirm={discardAndLogin} onclose={cancelSwitch} />
{#if ForgotSheet}<ForgotSheet open={forgotOpen} {email} {online} onclose={() => (forgotOpen = false)} ondone={afterReset} onsaved={resetSaved} />{/if}

<style>
	.login-wrap { min-height: 70dvh; display: grid; align-content: center; gap: 8px; max-width: 420px; margin: 0 auto; }
	.login { display: grid; gap: 14px; margin-top: 12px; }
	.login input { width: 100%; }
	.login button { min-height: var(--btn-height); }
	.login .forgot { justify-self: center; min-height: 44px; }
	.login .passkey { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
	.login .passkey :global(svg) { width: 18px; height: 18px; }
	.invite-note { display: grid; justify-items: center; gap: 2px; text-align: center; }
	.invite-note p { margin: 0; font-size: var(--fs-md); }
	.legal { display: flex; justify-content: center; gap: 16px; }
	.legal a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 4px; color: var(--muted-foreground); font-size: var(--fs-base); }
	.err { color: var(--destructive-ink); margin: 0; font-size: var(--fs-md); }
	label { display: grid; gap: 4px; font-size: var(--fs-base); }
	.brand { font-size: 56px; margin: 0; color: var(--heading); }
	/* Stockfoto über dem Formular (18. 12. 2026, Konzept fotos.md): Stimmung, kein Inhalt */
	.login-photo { display: block; width: 100%; height: auto; aspect-ratio: 780 / 420; object-fit: cover; border-radius: var(--card-hero-radius); background: var(--muted); }
</style>
