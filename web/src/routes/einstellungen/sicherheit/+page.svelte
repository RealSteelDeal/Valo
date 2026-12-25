<script>
	import ReportButton from '$lib/ReportButton.svelte';
	// Verschlüsselung (Freunde-Paket, Schnitte F-E4 und F-E5, Konzept freunde-e2e.md 5.2, 5.3, 7.2, 7.3, 7.7, 7.8;
	// Verschlanken V10 a: eigene Unterseite aus Einstellungen → Konto). Einrichten (Passphrase zweimal, Code anzeigen,
	// Häkchen und einen Block abtippen, dann ein Update am Server), Entsperren auf einem weiteren Gerät mit Passphrase oder
	// Code (mit dem Code danach „Neue Passphrase festlegen“), Passphrase ändern, neuen Code erzeugen, Schlüssel neu
	// erzeugen und „Verschlüsselte Angaben zurücksetzen“ (Sheet mit zwei Fragen). Alles nur online; ohne TabBar, in
	// GUARDED_PATHS (ein Neuladen verlöre Eingaben und den angezeigten Code).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Message from '$lib/Message.svelte';
	import OkText from '$lib/OkText.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import SecretInput from '$lib/SecretInput.svelte';
	import PassphraseFields from '$lib/PassphraseFields.svelte';
	import RecoveryCode from '$lib/RecoveryCode.svelte';
	import VaultResetSheet from '$lib/VaultResetSheet.svelte';
	import { isLegacyAccount } from '$lib/legacy';
	import {
		canEncrypt, vaultStatus, refreshVaultStatus, onVaultChange, prepareSetup, commitSetup, unlockVault, setupErrorText,
		unlockPausedUntil, prepareCryptChange, commitCryptChange, prepareKeyChange, commitKeyChange, passphraseErrors, codeErrors,
		pickBlock, VAULT_PLAIN
	} from '$lib/vaultSetup';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Lock from '@lucide/svelte/icons/lock';
	import LockOpen from '@lucide/svelte/icons/lock-open';
	import LockKeyhole from '@lucide/svelte/icons/lock-keyhole';
	import ShieldAlert from '@lucide/svelte/icons/shield-exclamation-point';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	let status = $state(vaultStatus());
	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	const able = canEncrypt();
	const NO_CRYPTO = 'Verschlüsselung geht in diesem Browser nicht. Öffne die App in einem aktuellen Browser über eine sichere Verbindung (https).';
	const legacy = $derived(isLegacyAccount(pb.authStore.record));
	// pb.authStore.record ist nicht reaktiv: nach Einschalten, Entsperren und jeder Meldung neu lesen
	const sinceOf = () => {
		const d = new Date(pb.authStore.record?.crypt?.created || '');
		return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
	};
	let since = $state(sinceOf());
	const refreshStatus = () => { status = vaultStatus(); since = sinceOf(); };

	// Abläufe: 'setup' (Einrichten), 'pass' (Passphrase ändern), 'code' (neuer Code), 'rekey' (Schlüssel neu),
	// 'repass' (nach dem Entsperren mit dem Code). Je Ablauf 'form' → ggf. 'code' (Code anzeigen und bestätigen).
	let flow = $state(null);
	let step = $state('form');
	let pass1 = $state('');
	let pass2 = $state('');
	let cur = $state(''); // bisherige Passphrase (Passphrase ändern, neuer Code)
	let curCode = $state(''); // bzw. Wiederherstellungscode (Passphrase ändern ohne Passphrase)
	let viaCode = $state(false);
	let showCur = $state(false);
	let curErr = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state('');
	let prep = null; // nur im Speicher der Seite, nie gespeichert
	let recover = null; // Schlüssel nach dem Entsperren mit dem Code (7.7 a), nur für „Neue Passphrase festlegen“
	let code = $state('');
	let block = $state(0);
	let noted = $state(false);
	let typed = $state('');
	let persistent = $state(true);
	let done = $state(''); // Erfolgsmeldung des letzten Ablaufs
	let justSetup = $state(false);
	let unlocked = $state(false);
	let notice = $state(''); // Erklärung, wenn ein anderes Gerät schneller war
	let resetOpen = $state(false);

	const needsCurrent = $derived(flow === 'pass' || flow === 'code');
	const newPass = $derived(flow !== 'code');
	const curEmpty = $derived(tried && needsCurrent && !(viaCode ? curCode.trim() : cur) ? (viaCode ? 'Bitte den Code eingeben.' : 'Bitte die Passphrase eingeben.') : '');
	const curShown = $derived(curEmpty || curErr);
	const unsaved = $derived(!!flow && (step === 'code' || !!(pass1 || pass2 || cur || curCode)));
	// Ändern packt denselben Schlüssel nur neu ein (Konzept 7.7): Wer die alte Passphrase bzw. den alten Code und einen
	// alten Stand des Kontos hat, käme weiter an die Daten. Ehrlich sagen und den Weg nennen (Code-Review KRYPT-05).
	const LEAK_HINT = 'Kennt jemand anderes deine Passphrase oder deinen Code, reicht das nicht. Dann unten bei „Passphrase und Code vergessen?“ den Schlüssel neu erzeugen.';
	const TITLES = { setup: 'Passphrase festlegen', pass: 'Passphrase ändern', code: 'Neuen Code erzeugen', rekey: 'Schlüssel neu erzeugen', repass: 'Neue Passphrase festlegen' };
	const COMMIT = { setup: 'Verschlüsselung einschalten', pass: 'Passphrase und Code speichern', repass: 'Passphrase und Code speichern', code: 'Neuen Code speichern', rekey: 'Schlüssel neu erzeugen' };
	const DONE = {
		setup: 'Verschlüsselt. Auf weiteren Geräten fragt die App einmal nach der Passphrase.',
		pass: 'Passphrase geändert. Deine anderen Geräte bleiben entsperrt.',
		passCode: 'Passphrase und Code geändert. Der bisherige Code gilt nicht mehr.',
		code: 'Neuer Code gespeichert. Der bisherige gilt nicht mehr.',
		rekey: 'Schlüssel neu erzeugt. Deine anderen Geräte fragen einmal nach der neuen Passphrase.'
	};

	function clearFields() {
		pass1 = ''; pass2 = ''; cur = ''; curCode = ''; viaCode = false; showCur = false; curErr = ''; tried = false; busy = false;
		fail = ''; prep = null; code = ''; noted = false; typed = '';
	}
	function start(f) {
		clearFields();
		passPrep = null;
		flow = f; step = 'form'; done = ''; notice = ''; justSetup = false;
		if (f !== 'repass') { recover = null; unlocked = false; }
		scrollTo({ top: 0 });
	}
	function cancel() {
		clearFields();
		flow = null; step = 'form'; recover = null;
	}
	function finish(text) {
		clearFields();
		flow = null; step = 'form'; recover = null; unlocked = false;
		done = text;
		refreshStatus();
		scrollTo({ top: 0 });
	}
	function showCode(p) {
		prep = p;
		code = p.code;
		block = pickBlock();
		pass1 = ''; pass2 = ''; cur = ''; curCode = '';
		tried = false;
		step = 'code';
		scrollTo({ top: 0 });
	}
	// Ein anderes Gerät war schneller (eingerichtet, geändert, zurückgesetzt): Ablauf beenden, Stand zeigen, Grund oben.
	function overtaken(err) {
		cancel();
		refreshStatus();
		notice = setupErrorText(err);
	}
	const FIELD_ERRORS = new Set(['wrong_passphrase', 'wrong_code', 'bad_code', 'pause']);
	// Wie der Code aussieht (statt eines Platzhalters, der bei 360 px nicht ins Feld passt).
	const CODE_HINT = '24 Zeichen in 6 Blöcken; Bindestriche, Leerzeichen und Kleinbuchstaben gehen auch.';
	// „Passphrase ändern“ in einem Schritt: Kam die Antwort nicht an (`unsure`), prüft der nächste Tipp mit demselben
	// vorbereiteten Stand, ob er gespeichert ist – neu vorbereitet ginge es mit der bisherigen Passphrase nicht mehr.
	let passPrep = null; // { key, prep }

	async function submitForm(e) {
		e.preventDefault();
		tried = true;
		fail = '';
		curErr = '';
		const pe = passphraseErrors(pass1, pass2);
		if (busy || curEmpty || (newPass && (pe.first || pe.second))) return;
		busy = true;
		const current = viaCode ? { code: curCode } : { passphrase: cur };
		try {
			if (flow === 'setup') showCode(await prepareSetup(pass1));
			else if (flow === 'rekey') showCode(await prepareKeyChange(pass1));
			else if (flow === 'repass') showCode(await prepareCryptChange({ current: recover, passphrase: pass1, newCode: true }));
			else if (flow === 'code') showCode(await prepareCryptChange({ current, newCode: true }));
			else if (viaCode) showCode(await prepareCryptChange({ current, passphrase: pass1, newCode: true }));
			else {
				const key = `${cur}\n${pass1}`;
				if (passPrep?.key !== key) passPrep = { key, prep: await prepareCryptChange({ current, passphrase: pass1 }) };
				await commitCryptChange(passPrep.prep);
				passPrep = null;
				finish(DONE.pass);
			}
		} catch (err) {
			if (err?.code !== 'unsure') passPrep = null;
			if (FIELD_ERRORS.has(err?.code) || unlockPausedUntil()) curErr = setupErrorText(unlockPausedUntil() ? { code: 'pause' } : err);
			else if (['already', 'changed', 'not_on'].includes(err?.code)) overtaken(err);
			else fail = setupErrorText(err);
		}
		busy = false;
	}

	async function submitCode(e) {
		e.preventDefault();
		tried = true;
		fail = '';
		const ce = codeErrors({ code, block, noted, typed });
		if (ce.noted || ce.block || busy || !prep) return;
		busy = true;
		const f = flow;
		try {
			if (f === 'setup') {
				({ persistent } = await commitSetup(prep));
				finish(DONE.setup);
				justSetup = true;
			} else if (f === 'rekey') {
				({ persistent } = await commitKeyChange(prep));
				finish(DONE.rekey);
			} else {
				await commitCryptChange(prep);
				finish(f === 'code' ? DONE.code : DONE.passCode);
			}
		} catch (err) {
			if (['already', 'changed', 'not_on'].includes(err?.code)) overtaken(err);
			else fail = setupErrorText(err);
		}
		busy = false;
	}

	function switchCurrent() {
		viaCode = !viaCode;
		curErr = '';
		tried = false;
	}

	// Entsperren (7.3)
	let useCode = $state(false);
	let unlockPass = $state('');
	let unlockCode = $state('');
	let unlockTried = $state(false);
	let unlockErr = $state('');
	let showUnlock = $state(false);
	const unlockEmpty = $derived(unlockTried && !(useCode ? unlockCode.trim() : unlockPass) ? (useCode ? 'Bitte den Code eingeben.' : 'Bitte die Passphrase eingeben.') : '');
	async function unlock(e) {
		e.preventDefault();
		unlockTried = true;
		unlockErr = '';
		if (unlockEmpty || busy) return;
		busy = true;
		try {
			const res = await unlockVault(useCode ? { code: unlockCode } : { passphrase: unlockPass });
			persistent = res.persistent;
			unlockPass = ''; unlockCode = ''; unlockTried = false;
			notice = ''; done = '';
			unlocked = true;
			refreshStatus();
			if (res.recover) {
				// Mit dem Code entsperrt (7.7 a): gleich eine neue Passphrase und einen neuen Code anbieten
				start('repass');
				recover = res.recover;
			}
		} catch (err) {
			unlockErr = setupErrorText(unlockPausedUntil() ? { code: 'pause' } : err);
			if (err?.code === 'not_on') refreshStatus();
		}
		busy = false;
	}
	function switchUnlock() {
		useCode = !useCode;
		unlockErr = '';
		unlockTried = false;
	}

	function resetDone() {
		resetOpen = false;
		cancel();
		unlocked = false;
		refreshStatus();
		done = status === 'needed'
			? 'Zurückgesetzt. Richte die Verschlüsselung neu ein, damit deine Angaben wieder am Server gesichert werden.'
			: 'Zurückgesetzt. Die verschlüsselten Angaben sind gelöscht.';
		scrollTo({ top: 0 });
	}
	function rekeyFromReset() {
		resetOpen = false;
		start('rekey');
	}

	function back() {
		if (flow) { cancel(); return; }
		if (history.length > 1) history.back();
		else goto('/einstellungen#verschluesselung');
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		refreshVaultStatus().then(refreshStatus);
		const un = onVaultChange(refreshStatus);
		const goOnline = () => (online = true);
		const goOffline = () => (online = false);
		addEventListener('online', goOnline);
		addEventListener('offline', goOffline);
		return () => { un(); recover = null; prep = null; removeEventListener('online', goOnline); removeEventListener('offline', goOffline); };
	});
</script>

<main class="vaultpage" data-unsaved={unsaved ? '' : undefined}>
	<PageHeader title="Verschlüsselung" {back} sub="Für deine Angaben zu Körper und Gesundheit." />

	{#if flow === 'repass' || (!flow && status === 'open')}
		<section class="state card" data-state="open">
			<ShieldCheck class="state-ico" aria-hidden="true" />
			<div>
				<b>Eingerichtet · auf diesem Gerät entsperrt</b>
				{#if since}<small>Seit {since}</small>{/if}
			</div>
		</section>
	{/if}

	{#if flow && step === 'code'}
		<form class="vform" onsubmit={submitCode} novalidate>
			<RecoveryCode {code} {block} bind:noted bind:typed {tried} replaces={flow !== 'setup' && flow !== 'rekey'} />
			{#if !online}<p class="mute" role="status">Speichern geht nur mit Netz.</p>{/if}
			{#if fail}<Message kind="error" text={fail} />{#if /Fehler oder Idee melden/.test(fail)}<ReportButton text />{/if}{/if}
			<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? (flow === 'setup' ? 'Verschlüsselt …' : 'Speichert …') : COMMIT[flow]}</button>
			<button type="button" class="tl-textbtn" onclick={cancel}>Abbrechen</button>
		</form>
	{:else if flow}
		{#if flow === 'repass' && unlocked}<p class="donemsg" role="status"><OkText text="Entsperrt. Deine Angaben werden jetzt geladen." ok /></p>{/if}
		<form class="vform" onsubmit={submitForm} novalidate>
			<h2 class="steptitle">{TITLES[flow]}</h2>
			{#if flow === 'setup'}
				<p class="mute">Am besten vier zufällige Wörter oder vom Passwort-Manager erzeugt. Nicht das Passwort, mit dem du dich anmeldest.</p>
			{:else if flow === 'rekey'}
				<p>Du weißt Passphrase und Code nicht mehr? Dann erzeugt die App einen neuen Schlüssel. Sie verschlüsselt deine Angaben und Fortschrittsfotos damit neu und gibt dir eine neue Passphrase und einen neuen Code.</p>
				<p class="mute">Deine anderen Geräte fragen danach einmal nach der neuen Passphrase.</p>
			{:else if flow === 'repass'}
				<p>Du hast mit dem Wiederherstellungscode entsperrt. Leg eine neue Passphrase fest. Danach bekommst du auch einen neuen Code, weil du den bisherigen gerade benutzt hast.</p>
			{:else if flow === 'code'}
				<p class="mute">Der bisherige Code gilt danach nicht mehr. Deine Passphrase bleibt.</p>
				<p class="mute">{LEAK_HINT}</p>
			{:else}
				<p class="mute">Deine Angaben und deine anderen Geräte bleiben, wie sie sind.</p>
				<p class="mute">{LEAK_HINT}</p>
			{/if}
			{#if needsCurrent}
				<div class="fld">
					{#if viaCode}
						<label for="cur-code">Wiederherstellungscode</label>
						<input id="cur-code" class="codein" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="cur-code-hint" bind:value={curCode} oninput={() => (curErr = '')} aria-invalid={!!curShown} />
						<small class="mute" id="cur-code-hint">{CODE_HINT}</small>
					{:else}
						<label for="cur-pass">{flow === 'pass' ? 'Bisherige Passphrase' : 'Passphrase'}</label>
						<SecretInput id="cur-pass" bind:value={cur} bind:show={showCur} invalid={!!curShown} label="Bisherige Passphrase anzeigen" />
					{/if}
					{#if curShown}<small class="perr" role="alert">{curShown}</small>{/if}
				</div>
				{#if flow === 'pass'}
					<button type="button" class="tl-textbtn" onclick={switchCurrent}>{viaCode ? 'Mit bisheriger Passphrase' : 'Passphrase vergessen? Mit Wiederherstellungscode'}</button>
				{/if}
			{/if}
			{#if newPass}
				<PassphraseFields bind:pass1 bind:pass2 {tried} label={flow === 'setup' ? 'Passphrase' : 'Neue Passphrase'} />
			{/if}
			{#if flow === 'pass' && viaCode}<p class="mute">Danach bekommst du auch einen neuen Code.</p>{/if}
			{#if !online}<p class="mute" role="status">Speichern geht nur mit Netz.</p>{/if}
			{#if fail}<Message kind="error" text={fail} />{#if /Fehler oder Idee melden/.test(fail)}<ReportButton text />{/if}{/if}
			<button class="primary" disabled={busy || (flow !== 'setup' && !online)} aria-busy={busy}>
				{busy ? (flow === 'setup' || flow === 'rekey' ? 'Schlüssel wird erzeugt …' : 'Prüft …') : flow === 'pass' && !viaCode ? 'Passphrase ändern' : 'Weiter'}
			</button>
			<button type="button" class="tl-textbtn" onclick={cancel}>{flow === 'repass' ? 'Später' : 'Abbrechen'}</button>
		</form>
	{:else if status === 'open'}
		{#if notice}<Message kind="info" box text={notice} />{/if}
		{#if done}<p class="donemsg" role="status"><OkText text={done} ok /></p>{:else if unlocked}<p class="donemsg" role="status"><OkText text="Entsperrt. Deine Angaben werden jetzt geladen." ok /></p>{/if}
		{#if justSetup}
			<!-- L-Z04: ein Weg, einmal angeboten, als Textknopf in eigener Zeile (kein Link im Satz) -->
			<p class="mute">Unter Daten kannst du alles als Datei sichern. Das hilft, falls Passphrase und Code einmal verloren gehen.</p>
			<a class="tl-textbtn" href="/einstellungen#daten">Zu den Daten</a>
		{/if}
		{#if !persistent}<Message kind="neutral" box text="Dieser Browser merkt sich den Schlüssel nicht. Nach dem Neuladen fragt die App noch einmal nach der Passphrase." />{/if}
		<section>
			<SectionTitle icon={LockKeyhole} title="Was geschützt ist" />
			<p>Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten mit eigenen Messwerten, Notizen zu Übungen, Tipp-Einstellungen, Pausengründe und Fortschrittsfotos liegen am Server nur verschlüsselt. Den Schlüssel hast nur du.</p>
			<p class="mute">Einheiten, Puls, Schulterwert und Notiz je Einheit sowie sonstige Aktivitäten liegen weiter unverschlüsselt am Server, weil der Server daraus den Wochenrückblick rechnet.</p>
		</section>
		<section data-testid="vault-keys">
			<SectionTitle icon={KeyRound} title="Passphrase und Code" />
			<p class="mute">Ohne Passphrase und Code sind verschlüsselte Angaben verloren – auch für den Betreiber.</p>
			{#if !online}<p class="mute" role="status">Ändern geht nur mit Netz.</p>{/if}
			<div class="actions">
				<button type="button" class="secondary" disabled={!online} onclick={() => start('pass')}>Passphrase ändern</button>
				<button type="button" class="secondary" disabled={!online} onclick={() => start('code')}>Neuen Code erzeugen</button>
			</div>
			<Disclosure summary="Passphrase und Code vergessen?">
				<div class="forgot">
					<p>Solange dieses Gerät entsperrt ist, kannst du den Schlüssel neu erzeugen: mit neuer Passphrase und neuem Code. Deine Angaben und Fortschrittsfotos bleiben.</p>
					<button type="button" class="secondary" disabled={!online} onclick={() => start('rekey')}>Schlüssel neu erzeugen</button>
				</div>
			</Disclosure>
		</section>
		<section>
			<SectionTitle icon={TriangleAlert} title="Zurücksetzen" />
			<p class="mute">Löscht die verschlüsselten Angaben und Fortschrittsfotos am Server. Einheiten, Routinen und Wochenplan bleiben.</p>
			<button type="button" class="danger-out" disabled={!online} onclick={() => (resetOpen = true)}>Verschlüsselte Angaben zurücksetzen</button>
		</section>
	{:else if status === 'locked'}
		<section class="state card" data-state="locked">
			<Lock class="state-ico" aria-hidden="true" />
			<div>
				<b>Gesperrt auf diesem Gerät</b>
				<!-- Prüfung 23. 12. 2026 (K-003): ohne Web Crypto kein „Einmal entsperren“ ohne Feld, sondern Grund und nächster Schritt -->
				<small>{able ? 'Einmal entsperren, danach bleibt es entsperrt, bis du dich abmeldest – außer der Browser löscht seine gespeicherten Daten.' : 'Dieser Browser kann nicht entschlüsseln.'}</small>
			</div>
		</section>
		{#if notice}<Message kind="info" box text={notice} />{/if}
		{#if !able}
			<Message kind="error" box text={`${NO_CRYPTO} Dort kannst du entsperren. Deine Angaben bleiben verschlüsselt am Server.`} />
		{:else}
			<form class="vform" onsubmit={unlock} novalidate>
				{#if useCode}
					<label>Wiederherstellungscode
						<input class="codein" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="unlock-code-hint" bind:value={unlockCode} aria-invalid={!!(unlockEmpty || unlockErr)} />
						<small class="mute" id="unlock-code-hint">{CODE_HINT}</small>
						{#if unlockEmpty || unlockErr}<small class="perr" role="alert">{unlockEmpty || unlockErr}</small>{/if}
					</label>
				{:else}
					<div class="fld">
						<label for="unlock-pass">Passphrase</label>
						<SecretInput id="unlock-pass" bind:value={unlockPass} bind:show={showUnlock} invalid={!!(unlockEmpty || unlockErr)} />
						{#if unlockEmpty || unlockErr}<small class="perr" role="alert">{unlockEmpty || unlockErr}</small>{/if}
					</div>
				{/if}
				{#if !online}<p class="mute" role="status">Entsperren geht nur mit Netz.</p>{/if}
				<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Entsperrt …' : 'Entsperren'}</button>
				<button type="button" class="tl-textbtn" onclick={switchUnlock}>{useCode ? 'Mit Passphrase' : 'Mit Wiederherstellungscode'}</button>
			</form>
			<!-- nur wo Entsperren ginge: in einem Browser ohne Verschlüsselung wäre Zurücksetzen der einzige sichtbare Ausweg -->
			<Disclosure summary="Passphrase und Code vergessen?">
				<div class="forgot">
					<p>Ist ein anderes Gerät noch entsperrt, erzeuge dort den Schlüssel neu (unter „Verschlüsselung“) – deine Angaben bleiben.</p>
					<p class="mute">Sonst bleibt nur Zurücksetzen. Die verschlüsselten Angaben und Fortschrittsfotos gehen dabei verloren – auch für den Betreiber. Einheiten, Routinen und Wochenplan bleiben.</p>
					<button type="button" class="danger-out" disabled={!online} onclick={() => (resetOpen = true)}>Verschlüsselte Angaben zurücksetzen</button>
				</div>
			</Disclosure>
		{/if}
	{:else}
		<section class="state card" data-state={status}>
			{#if status === 'needed'}<ShieldAlert class="state-ico" aria-hidden="true" />{:else}<LockOpen class="state-ico" aria-hidden="true" />{/if}
			<div>
				<b>{status === 'needed' ? 'Noch nicht eingerichtet' : 'Aus'}</b>
				<small>{status === 'needed' ? 'Bis dahin bleiben deine Angaben zu Körper und Gesundheit nur auf diesem Gerät.' : 'Freiwillig für dein Konto.'}</small>
			</div>
		</section>
		{#if notice}<Message kind="info" box text={notice} />{/if}
		{#if done}<p class="donemsg" role="status"><OkText text={done} ok /></p>{/if}
		<section>
			<SectionTitle icon={KeyRound} title="Was geschützt wird" />
			<!-- L-T63 (M-03, M-10): sichtbar bleiben die vollständige Grenze des Unverschlüsselten und jede Einbahn-Folge;
			     nur die Liste des Verschlüsselten und der Satz zu Sicherungen liegen in Disclosures (Ebene 2). -->
			<p data-vault-key>Den Schlüssel kennst nur du, auch der Betreiber nicht.</p>
			<Disclosure summary="Was wird verschlüsselt?" variant="info">
				<p>Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten mit eigenen Messwerten, Notizen zu Übungen, Tipp-Einstellungen, Pausengründe und Fortschrittsfotos werden auf diesem Gerät verschlüsselt, bevor sie gespeichert werden.</p>
			</Disclosure>
			<p class="mute" data-vault-plain>{VAULT_PLAIN}</p>
			<p class="mute">Vergisst du Passphrase <b>und</b> Code, sind die verschlüsselten Angaben weg; deine Einheiten bleiben. Ausschalten nur über Zurücksetzen, dann sind die Angaben weg.</p>
			{#if legacy}
				<p class="mute">Ältere Fassungen der iPhone-App zeigen diese Angaben danach leer.</p>
				<Disclosure summary="Was ist mit Sicherungen?" variant="info">
					<p>Sicherungen des Servers enthalten den bisherigen Stand, bis sie überschrieben werden.</p>
				</Disclosure>
			{/if}
		</section>
		{#if !able}
			<Message kind="error" box text={`${NO_CRYPTO} Dort kannst du sie einrichten.`} />
		{:else}
			<!-- Fest unten (Ebene 1, Regel 2): bei Bestandskonten mit dem Hinweis zur älteren iPhone-App sonst unter dem Falz -->
			<div class="startbar">
				{#if !online}<p class="mute" role="status">Einrichten geht nur mit Netz.</p>{/if}
				<button class="primary wide" disabled={!online} onclick={() => start('setup')}>Verschlüsselung einrichten</button>
			</div>
		{/if}
	{/if}
</main>

<VaultResetSheet open={resetOpen} {online} unlocked={status === 'open'} onclose={() => (resetOpen = false)} onrekey={rekeyFromReset} ondone={resetDone} />

<style>
	.vaultpage { display: grid; gap: var(--section-gap); padding-bottom: 32px; }
	.vaultpage section { display: grid; gap: 8px; }
	.vaultpage p { margin: 0; font-size: var(--fs-base); line-height: 1.5; max-width: 65ch; }
	.mute { color: var(--muted-foreground); }
	.state { display: flex; gap: 12px; align-items: flex-start; padding: var(--card-pad); }
	.state > div { display: grid; gap: 2px; }
	.state b { font-size: var(--fs-lg); }
	.state small { font-size: var(--fs-md); color: var(--muted-foreground); }
	.vaultpage :global(.state-ico) { width: 24px; height: 24px; flex: none; color: var(--icon); }
	.state[data-state='open'] :global(.state-ico) { color: var(--success-ink); }
	.steptitle { margin: 0; font-family: var(--font-heading); font-size: var(--section-title-size, var(--fs-2xl)); text-transform: uppercase; }
	.vform { display: grid; gap: 12px; }
	.vform > label, .fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.vform > label small, .fld small { font-weight: 400; font-size: var(--fs-sm); }
	.perr { color: var(--destructive-ink); }
	.vform input[aria-invalid='true'] { border: 2px solid var(--destructive); }
	.codein { font-variant-numeric: tabular-nums; letter-spacing: 0.06em; text-transform: uppercase; }
	.actions { display: flex; flex-wrap: wrap; gap: 8px; }
	.forgot { display: grid; gap: 10px; padding-top: 4px; }
	.vaultpage section > .danger-out, .forgot > button { justify-self: start; }
	.vaultpage .tl-textbtn { justify-self: start; }
	.wide { width: 100%; }
	.startbar {
		position: sticky; bottom: 0; z-index: 2; display: grid; gap: 8px;
		margin: 0 calc(-1 * max(4vw, 16px)) -32px; padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--background) 90%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); border-top: 1px solid var(--border);
	}
	.donemsg { font-weight: 600; }
</style>
