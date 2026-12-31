<script>
	// Einwilligungen nach Stand (Freunde F6, Konzept freunde.md 3.6, D8–D10; Auswahl über `consentGate` in consent.js,
	// das Layout führt hierher):
	// - 'required': Konto ab dem Stichtag ohne A (im Dashboard angelegt). Pflicht, ohne „Nicht jetzt“, dazu „Abmelden“;
	//   bis dahin lädt die App nichts hoch (Outbox und Kontofelder halten an, der Server weist ab).
	// - 'offer': Bestandskonto ohne A, einmal (D10): A und B freiwillig, „Nicht jetzt“ ändert nichts.
	// - 'policy': A zu einer älteren Fassung: Liste der Änderungen, Häkchen A (und B, falls erteilt), einmal je Fassung,
	//   kein Server-Block (D9).
	// „Nicht jetzt“ merkt die Fassung am Konto (users.onboarding.privacy). Einwilligungen nur über die Route, nur online.
	// ?erneut (aus Einstellungen → Daten und Datenschutz) zeigt den Bildschirm auch nach „Nicht jetzt“.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { CONSENT_TEXTS, CURRENT_TEXT, POLICY_VERSION, readConsent, loadConsent, setConsent, consentGate, changesSince, hasA, hasB, requiresA } from '$lib/consent';
	import { onboarding, markPrivacyAsked } from '$lib/onboarding';
	import { POLICY_CHANGES, POLICY_DATE, ONBOARDING_FACTS, CONSENT_A_REQUIRED, REVOKE_A, REVOKE_B, corePoints, fmtDate } from '$lib/privacy';
	import { isLegacyAccount } from '$lib/legacy';
	import { signOut } from '$lib/accountApi';
	import { actionError } from '$lib/safeSend';
	import { safeTarget } from '$lib/target';
	import { revokeHealth, grantHealth, HealthLockedError } from '$lib/healthConsent';
	import SettingRow from '$lib/SettingRow.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import LogoutSheet from '$lib/LogoutSheet.svelte';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import LogOut from '@lucide/svelte/icons/log-out';

	const TITLE = { required: 'Deine Daten', offer: 'Deine Daten', policy: 'Datenschutz geändert' };
	let mode = $state(null); // 'required' | 'offer' | 'policy' | null (lädt)
	let st = $state(readConsent());
	let online = $state(true);
	let busy = $state(false);
	let msg = $state('');
	let checkA = $state(false);
	let checkB = $state(false);
	let unknown = $state(false); // Stand ohne Netz nicht abrufbar
	let back = $state(false);
	let logoutAsk = $state(null);
	let loggingOut = $state(false);
	const record = pb.authStore.record;
	const legacy = isLegacyAccount(record);
	const points = corePoints(legacy, !!record?.e2e_on);
	const changes = $derived(mode === 'policy' && st?.a ? changesSince(st.a.policy, POLICY_CHANGES) : []);
	const bWasGiven = $derived(hasB(st));
	// L-Z07: Gesundheitsangaben dort ändern, wo gefragt wird – Schalter mit Rückfrage beim Widerruf, Wiedereinschalten
	// mit dem Einwilligungstext b1 (wie bei neuen Konten). Beides nur über /api/account/consent, nur mit Netz.
	let bShown = $state(false); // Kasten bleibt nach dem Widerruf stehen
	let revokeAsk = $state(false);
	let regrant = $state(false);
	let bBusy = $state(false);
	let bMsg = $state('');
	let bLocked = $state(false);
	$effect(() => { if (bWasGiven) bShown = true; });
	function bToggle(e) {
		const el = e.currentTarget;
		bMsg = '';
		if (!el.checked) { el.checked = true; revokeAsk = true; return; }
		el.checked = false;
		regrant = true;
	}
	async function bRevoke() {
		bBusy = true;
		bLocked = false;
		try {
			await revokeHealth();
			st = readConsent();
			revokeAsk = false;
		} catch (err) {
			revokeAsk = false;
			if (err instanceof HealthLockedError) bLocked = true;
			else bMsg = actionError(err);
		} finally {
			bBusy = false;
		}
	}
	async function bGrant() {
		bBusy = true;
		try {
			await grantHealth('policy');
			st = readConsent();
			regrant = false;
		} catch (err) {
			bMsg = actionError(err);
		} finally {
			bBusy = false;
		}
	}
	const fmtDay = (iso) => new Date(iso).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' });

	// Ziel nach dem Bildschirm: nur eigene Pfade (kein offener Weiterleiter)
	function target() {
		return safeTarget(new URLSearchParams(location.search).get('ziel'));
	}
	const leave = () => goto(target(), { replace: true }).catch(() => goto('/', { replace: true })); // Ziel ohne Seite: Start

	function decide(x, again) {
		const asked = Math.max(onboarding.get()?.privacy || 0, record?.onboarding?.privacy || 0);
		const g = consentGate({ record, st: x, asked: again ? 0 : asked });
		if (g) return g;
		if (!again) return null;
		// ?erneut ohne Anlass (schon aktuell): nur die Einwilligungen, die fehlen
		return !hasA(x) ? (requiresA(record) ? 'required' : 'offer') : x.a.policy < POLICY_VERSION ? 'policy' : null;
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/', { replace: true }); return; }
		online = navigator.onLine;
		back = new URLSearchParams(location.search).has('erneut');
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		(async () => {
			let x = st;
			if (online) x = await loadConsent().catch(() => st);
			st = x;
			if (!x) { unknown = true; mode = requiresA(record) ? 'required' : null; if (!mode) leave(); return; }
			mode = decide(x, back);
			if (!mode) leave();
		})();
		return () => { removeEventListener('online', on); removeEventListener('offline', off); };
	});

	async function agree() {
		msg = '';
		if (!navigator.onLine) { msg = 'Einwilligen geht nur mit Netz.'; return; }
		busy = true;
		try {
			const source = mode === 'policy' ? 'policy' : 'onboarding';
			if (mode === 'required' || checkA) st = await setConsent('a', true, source);
			if (checkB) st = await setConsent('b', true, source);
			if (mode !== 'required') markPrivacyAsked();
			leave();
		} catch (e) {
			msg = actionError(e, 'Keine Verbindung – mit Netz noch einmal versuchen.');
		} finally {
			busy = false;
		}
	}
	function notNow() {
		markPrivacyAsked();
		leave();
	}
	async function logout(force = false) {
		loggingOut = true;
		const ask = await signOut({ force });
		if (ask) { logoutAsk = ask; loggingOut = false; return; }
		location.replace('/');
	}

	const byNew = $derived([...changes].sort((a, b) => b.policy - a.policy));
	const newest = $derived(byNew[0]);
	const older = $derived(byNew.slice(1));
	const canAgree = $derived(mode === 'required' || (mode === 'offer' ? checkA || checkB : checkA));
	const primaryLabel = $derived(busy ? 'Speichert …' : 'Einwilligen');
</script>

{#snippet change(c)}
	<div class="cs-change">
		<span class="tl-group-label">Fassung {c.policy}</span>
		<ul class="cs-facts">{#each c.items as t (t)}<li>{t}</li>{/each}</ul>
	</div>
{/snippet}

<svelte:head><title>{mode ? TITLE[mode] : 'Einwilligung'} · Valo</title></svelte:head>

<main class="cs" data-consent-mode={mode || undefined} aria-busy={!mode}>
	{#if mode}
		<PageHeader docTitle={false} title={TITLE[mode]} back={back ? '/einstellungen/daten' : undefined} bar={false} />
		{#if mode === 'required'}
			<section class="cs-body">
				<p class="cs-lead">{CONSENT_A_REQUIRED}</p>
				<div class="cs-box" data-consent="a">
					<b>Einwilligung</b>
					<p class="cs-text">{CONSENT_TEXTS[CURRENT_TEXT.a].text}</p>
					<p class="cs-small">{REVOKE_A}</p>
					<a class="cs-link" href="/datenschutz">Datenschutzerklärung lesen</a>
				</div>
				<!-- unter der Einwilligung: der Satz, dem man zustimmt, stand sonst hinter der Fußleiste (K-034) -->
				<Disclosure variant="info" summary="Was, wo und wofür?">
					<ul class="cs-facts">
						{#each ONBOARDING_FACTS as f (f.label)}<li><b>{f.label}:</b>{' '}{f.text}</li>{/each}
					</ul>
				</Disclosure>
				{#if unknown}<p class="cs-small">Der Stand deiner Einwilligung ließ sich ohne Netz nicht abrufen.</p>{/if}
			</section>
		{:else}
			<section class="cs-body">
				{#if mode === 'offer'}
					<p class="cs-lead">Die App fragt jetzt nach deiner Einwilligung. Für dich ändert sich nichts, auch wenn du nicht einwilligst.</p>
					<ul class="cs-facts">{#each points as p (p)}<li>{p}</li>{/each}</ul>
				{:else}
					<p class="cs-lead">Die Datenschutzerklärung hat sich geändert (Fassung {POLICY_VERSION} vom {fmtDate(POLICY_DATE)}). Was neu ist, steht darunter.</p>
				{/if}
				<!-- Das eine Häkchen steht im Modus „policy“ über der Änderungsliste, im ersten Blick (Korrektur B2, B45) -->
				<div class="cs-box">
					<label class="cs-check" data-consent="a">
						<input type="checkbox" bind:checked={checkA} />
						<span>{CONSENT_TEXTS[CURRENT_TEXT.a].text}</span>
					</label>
					<p class="cs-small">{REVOKE_A}</p>
				</div>
				{#if mode === 'offer'}
					<div class="cs-box">
						<label class="cs-check" data-consent="b">
							<input type="checkbox" bind:checked={checkB} />
							<span>{CONSENT_TEXTS.b1.text}</span>
						</label>
						<p class="cs-small">{REVOKE_B}</p>
					</div>
				{:else if bShown}
					<!-- Bestehende Einwilligung B als Stand mit Schalter (L-Z07), kein leeres Häkchen (Review F6) -->
					<div class="cs-box" data-consent="b">
						<SettingRow
							title="Gesundheitsangaben"
							help={bWasGiven ? `Eingewilligt am ${fmtDay(st.b.at)} – bleibt bestehen.` : 'Widerrufen'}
							checked={bWasGiven}
							disabled={!online || bBusy}
							label="Gesundheitsangaben (Einwilligung)"
							onchange={bToggle}
							data-consent-b={bWasGiven ? 'on' : 'off'}
						/>
						{#if !online}<p class="cs-small">Ändern geht nur mit Netz.</p>{/if}
						{#if regrant}
							<p class="cs-text">{CONSENT_TEXTS.b1.text}</p>
							<p class="cs-small">{REVOKE_B}</p>
							<button type="button" class="secondary" disabled={bBusy || !online} onclick={bGrant}>Einwilligen</button>
						{/if}
						{#if bLocked}<LockedNote text="Widerrufen löscht die Einschränkungen in deinem Trainingsprofil. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />{/if}
						{#if bMsg}<p class="cs-small" role="alert">{bMsg}</p>{/if}
					</div>
					<p class="cs-small">Später änderst du das in den Einstellungen unter „Daten und Datenschutz“.</p>
				{/if}
				{#if mode === 'policy' && changes.length}
					<!-- Beide Entscheidungen zuerst, dann was neu ist: die jüngste Fassung offen, ältere zugeklappt (K-033) -->
					<div class="cs-changes">
						<b>Was ist neu?</b>
						{@render change(newest)}
						{#if older.length}
							<Disclosure variant="info" summary={older.length === 1 ? 'Eine ältere Fassung' : `${older.length} ältere Fassungen`}>
								<div class="cs-changes">{#each older as c (c.policy)}{@render change(c)}{/each}</div>
							</Disclosure>
						{/if}
					</div>
				{/if}
				<a class="cs-link" href="/datenschutz">Datenschutzerklärung lesen</a>
			</section>
		{/if}

		<ActionBar class="cs-bar">
			{#if msg}<p class="cs-msg" role="alert">{#if !online}<CloudOff aria-hidden="true" />{/if}{msg}</p>
			{:else if !online}<p class="cs-msg cs-off" role="status"><CloudOff aria-hidden="true" />Einwilligen geht nur mit Netz.</p>
			{:else if !canAgree}<p class="cs-msg cs-off" role="status">{mode === 'offer' ? 'Erst ein Häkchen setzen oder „Nicht jetzt“.' : 'Erst das Häkchen setzen oder „Nicht jetzt“.'}</p>{/if}
			<button type="button" class="primary" disabled={busy || !online || !canAgree} aria-busy={busy} onclick={agree}>{primaryLabel}</button>
			{#if mode === 'required'}
				<button type="button" class="tl-textbtn cs-out" disabled={loggingOut} onclick={() => logout()}><LogOut aria-hidden="true" />Abmelden</button>
			{:else}
				<button type="button" class="tl-textbtn cs-later" onclick={notNow}>Nicht jetzt</button>
			{/if}
		</ActionBar>
	{/if}
</main>

<ConfirmSheet open={revokeAsk} title="Einwilligung für Gesundheitsangaben widerrufen?" text="Deine Einschränkungen und ärztlichen Klärungen werden dann gelöscht." confirmLabel="Einwilligung widerrufen" busy={bBusy} onconfirm={bRevoke} onclose={() => (revokeAsk = false)} />

<LogoutSheet ask={logoutAsk} busy={loggingOut} onconfirm={() => logout(true)} onclose={() => (logoutAsk = null)} hint="Ohne deine Einwilligung lädt die App nichts hoch: erst einwilligen, dann lädt sie es von selbst hoch." />

<style>
	.cs { padding-bottom: calc(150px + env(safe-area-inset-bottom)); }
	.cs-body { display: grid; gap: var(--section-gap); margin-top: var(--section-head-gap); }
	.cs-lead { margin: 0; font-size: var(--fs-xl); line-height: 1.45; }
	.cs-facts { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: var(--fs-base); line-height: 1.45; }
	.cs-changes { display: grid; gap: 12px; }
	.cs-change { display: grid; gap: 6px; }
	.cs-box { display: grid; gap: 8px; padding: var(--card-pad); border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.cs-text { margin: 0; font-size: var(--fs-base); line-height: 1.5; }
	.cs-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.cs-link { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); font-weight: 600; font-size: var(--fs-base); }
	/* ganze Zeile tippbar, mindestens 44 px hoch (Konzept 3.6) */
	.cs-check { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 12px; align-items: start; min-height: 44px; padding: 10px 0; font-size: var(--fs-base); line-height: 1.5; cursor: pointer; }
	.cs-check input { width: 22px; height: 22px; margin: 2px 0 0; accent-color: var(--primary); }
	.cs-later { justify-self: center; }
	.cs-out { justify-self: center; color: var(--destructive-ink); }
	.cs-msg { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); line-height: 1.4; color: var(--destructive-ink); }
	.cs-msg.cs-off { color: var(--muted-foreground); }
	.cs-msg :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
