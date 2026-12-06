<script>
	// Verschlüsselung (Freunde-Paket, Schnitt F-E4, Konzept freunde-e2e.md 5.2, 5.3, 7.2, 7.3, 7.8; Verschlanken V10 a:
	// eigene Unterseite aus Einstellungen → Konto). Einrichten (Passphrase zweimal, Code anzeigen, Häkchen und einen
	// Block abtippen, dann ein Update am Server) bzw. Entsperren auf einem weiteren Gerät mit Passphrase oder Code.
	// Alles nur online; ohne TabBar, in GUARDED_PATHS (ein Neuladen verlöre Eingaben und den angezeigten Code).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Message from '$lib/Message.svelte';
	import OkText from '$lib/OkText.svelte';
	import { downloadBlob } from '$lib/download';
	import { isLegacyAccount } from '$lib/legacy';
	import {
		canEncrypt, vaultStatus, refreshVaultStatus, onVaultChange, prepareSetup, commitSetup, unlockVault, setupErrorText,
		unlockPausedUntil, recoveryFileText, RECOVERY_FILE
	} from '$lib/vaultSetup';
	import { passphraseStrength, validPassphrase, codeBlock, pickBlock, checkBlock, CODE_BLOCKS, MIN_PASSPHRASE } from '$lib/vault';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Lock from '@lucide/svelte/icons/lock';
	import LockOpen from '@lucide/svelte/icons/lock-open';
	import ShieldAlert from '@lucide/svelte/icons/shield-exclamation-point';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';

	let status = $state(vaultStatus());
	let online = $state(typeof navigator === 'undefined' || navigator.onLine !== false);
	const able = canEncrypt();
	const legacy = $derived(isLegacyAccount(pb.authStore.record));
	// pb.authStore.record ist nicht reaktiv: nach Einschalten, Entsperren und jeder Meldung neu lesen
	const sinceOf = () => {
		const d = new Date(pb.authStore.record?.crypt?.created || '');
		return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
	};
	let since = $state(sinceOf());
	const refreshStatus = () => { status = vaultStatus(); since = sinceOf(); };

	// Einrichten: 'intro' → 'pass' → 'code' → 'done'
	let step = $state('intro');
	let pass1 = $state('');
	let pass2 = $state('');
	let show = $state(false);
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state('');
	let prep = null; // { crypt, key, code } – nur im Speicher der Seite, nie gespeichert
	let code = $state('');
	let block = $state(0);
	let noted = $state(false);
	let typed = $state('');
	let copied = $state('');
	let persistent = $state(true);
	const strength = $derived(passphraseStrength(pass1));
	const errPass1 = $derived(tried && !validPassphrase(pass1) ? `Mindestens ${MIN_PASSPHRASE} Zeichen.` : '');
	const errPass2 = $derived(tried && !errPass1 && pass1 !== pass2 ? 'Die beiden Eingaben sind nicht gleich.' : '');
	const errNoted = $derived(tried && step === 'code' && !noted ? 'Bitte bestätigen, dass du den Code notiert hast.' : '');
	const errBlock = $derived(tried && step === 'code' && !checkBlock(code, block, typed) ? (typed.trim() ? `Block ${block + 1} stimmt nicht – bitte vom notierten Code abtippen.` : `Bitte Block ${block + 1} vom notierten Code abtippen.`) : '');
	const blocks = $derived(code ? Array.from({ length: CODE_BLOCKS }, (_, i) => codeBlock(code, i)) : []);
	const unsaved = $derived(step === 'pass' ? !!(pass1 || pass2) : step === 'code');

	function reset() {
		step = 'intro'; pass1 = ''; pass2 = ''; show = false; tried = false; busy = false; fail = '';
		prep = null; code = ''; noted = false; typed = ''; copied = '';
	}
	async function toCode(e) {
		e.preventDefault();
		tried = true;
		fail = '';
		if (errPass1 || errPass2 || busy) return;
		busy = true;
		try {
			prep = await prepareSetup(pass1);
			code = prep.code;
			block = pickBlock();
			pass1 = ''; pass2 = '';
			tried = false;
			step = 'code';
		} catch (err) {
			fail = setupErrorText(err);
		}
		busy = false;
	}
	async function copy() {
		try {
			await navigator.clipboard.writeText(code);
			copied = 'Kopiert';
		} catch {
			copied = 'Kopieren ging nicht – bitte abschreiben oder als Datei sichern.';
		}
	}
	function saveFile() {
		downloadBlob(new Blob([recoveryFileText(code)], { type: 'text/plain;charset=utf-8' }), RECOVERY_FILE);
	}
	async function enable(e) {
		e.preventDefault();
		tried = true;
		fail = '';
		if (errNoted || errBlock || busy || !prep) return;
		busy = true;
		try {
			({ persistent } = await commitSetup(prep));
			prep = null; code = ''; typed = '';
			step = 'done';
			refreshStatus();
		} catch (err) {
			fail = setupErrorText(err);
			// Inzwischen auf einem anderen Gerät eingerichtet: Die Seite zeigt jetzt „Entsperren“ – mit der Erklärung dazu
			if (err?.code === 'already') { reset(); refreshStatus(); fail = setupErrorText(err); }
		}
		busy = false;
	}

	// Entsperren (7.3)
	let useCode = $state(false);
	let unlockPass = $state('');
	let unlockCode = $state('');
	let unlockTried = $state(false);
	let unlockErr = $state('');
	let showUnlock = $state(false);
	let unlocked = $state(false);
	const unlockEmpty = $derived(unlockTried && !(useCode ? unlockCode.trim() : unlockPass) ? (useCode ? 'Bitte den Code eingeben.' : 'Bitte die Passphrase eingeben.') : '');
	async function unlock(e) {
		e.preventDefault();
		unlockTried = true;
		unlockErr = '';
		if (unlockEmpty || busy) return;
		busy = true;
		try {
			({ persistent } = await unlockVault(useCode ? { code: unlockCode } : { passphrase: unlockPass }));
			unlockPass = ''; unlockCode = ''; unlockTried = false;
			unlocked = true;
			fail = '';
			refreshStatus();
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

	function back() {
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
		return () => { un(); removeEventListener('online', goOnline); removeEventListener('offline', goOffline); };
	});
</script>

<main class="vaultpage" data-unsaved={unsaved ? '' : undefined}>
	<PageHeader title="Verschlüsselung" {back} sub="Für deine Angaben zu Körper und Gesundheit." />

	{#if status === 'open' || step === 'done'}
		<section class="state card" data-state="open">
			<ShieldCheck class="state-ico" aria-hidden="true" />
			<div>
				<b>Eingerichtet · auf diesem Gerät entsperrt</b>
				{#if since}<small>Seit {since}</small>{/if}
			</div>
		</section>
		{#if step === 'done'}
			<p class="donemsg" role="status"><OkText text="Verschlüsselt. Auf weiteren Geräten fragt die App einmal nach der Passphrase." ok /></p>
			<p class="mute">Unter Einstellungen → Konto → Daten kannst du alles als Datei sichern. Das hilft, falls Passphrase und Code einmal verloren gehen.</p>
			<a class="tl-textbtn" href="/einstellungen#daten">Zu den Daten</a>
		{:else if unlocked}
			<p class="donemsg" role="status"><OkText text="Entsperrt. Deine Angaben werden jetzt geladen." ok /></p>
		{/if}
		{#if !persistent}<Message kind="neutral" box text="Dieser Browser merkt sich den Schlüssel nicht. Nach dem Neuladen fragt die App noch einmal nach der Passphrase." />{/if}
		<section>
			<SectionTitle icon={KeyRound} title="Was geschützt ist" />
			<p>Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten mit eigenen Messwerten, Notizen zu Übungen, Tipp-Einstellungen und Fortschrittsfotos liegen am Server nur verschlüsselt. Den Schlüssel hast nur du.</p>
			<p class="mute">Trainings, Puls, Schulterwert und Notiz je Einheit sowie Aktivitäten außerhalb des Studios liegen weiter unverschlüsselt am Server, weil der Server daraus den Wochenrückblick rechnet.</p>
			<p class="mute">Passphrase ändern, einen neuen Code erzeugen und Zurücksetzen kommen mit einer späteren Version. Ohne Passphrase und Code sind verschlüsselte Angaben verloren – auch für den Betreiber.</p>
		</section>
	{:else if status === 'locked'}
		<section class="state card" data-state="locked">
			<Lock class="state-ico" aria-hidden="true" />
			<div>
				<b>Gesperrt auf diesem Gerät</b>
				<small>Einmal entsperren, danach bleibt es entsperrt, bis du dich abmeldest.</small>
			</div>
		</section>
		{#if fail}<Message kind="info" box text={fail} />{/if}
		{#if !able}
			<Message kind="error" box text="Verschlüsselung ist in diesem Browser nicht verfügbar." />
		{:else}
			<form class="vform" onsubmit={unlock} novalidate>
				{#if useCode}
					<label>Wiederherstellungscode
						<input class="codein" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" bind:value={unlockCode} aria-invalid={!!(unlockEmpty || unlockErr)} />
						{#if unlockEmpty || unlockErr}<small class="perr" role="alert">{unlockEmpty || unlockErr}</small>{/if}
					</label>
				{:else}
					<div class="fld">
						<label for="unlock-pass">Passphrase</label>
						<div class="pwrow">
							<input id="unlock-pass" type={showUnlock ? 'text' : 'password'} autocomplete="current-password" autocapitalize="off" spellcheck="false" bind:value={unlockPass} aria-invalid={!!(unlockEmpty || unlockErr)} />
							<button type="button" class="eye" aria-label="Passphrase anzeigen" aria-pressed={showUnlock} onclick={() => (showUnlock = !showUnlock)}>
								{#if showUnlock}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
							</button>
						</div>
						{#if unlockEmpty || unlockErr}<small class="perr" role="alert">{unlockEmpty || unlockErr}</small>{/if}
					</div>
				{/if}
				{#if !online}<p class="mute" role="status">Entsperren geht nur mit Netz.</p>{/if}
				<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Entsperrt …' : 'Entsperren'}</button>
				<button type="button" class="tl-textbtn" onclick={switchUnlock}>{useCode ? 'Mit Passphrase' : 'Mit Wiederherstellungscode'}</button>
			</form>
		{/if}
	{:else}
		{#if step === 'intro'}
			<section class="state card" data-state={status}>
				{#if status === 'needed'}<ShieldAlert class="state-ico" aria-hidden="true" />{:else}<LockOpen class="state-ico" aria-hidden="true" />{/if}
				<div>
					<b>{status === 'needed' ? 'Noch nicht eingerichtet' : 'Aus'}</b>
					<small>{status === 'needed' ? 'Bis dahin bleiben deine Angaben zu Körper und Gesundheit nur auf diesem Gerät.' : 'Freiwillig für dein Konto.'}</small>
				</div>
			</section>
			<section>
				<SectionTitle icon={KeyRound} title="Was geschützt wird" />
				<p>Trainingsprofil mit Einschränkungen, Körperprofil, Körperdaten mit eigenen Messwerten, Notizen zu Übungen, Tipp-Einstellungen und Fortschrittsfotos werden auf diesem Gerät verschlüsselt, bevor sie gespeichert werden. Den Schlüssel kennst nur du – auch der Betreiber der App kann sie nicht lesen.</p>
				<p class="mute">Trainings, Puls, Schulterwert und Notiz je Einheit sowie Aktivitäten außerhalb des Studios liegen weiter unverschlüsselt am Server.</p>
				<p class="mute">Vergisst du Passphrase <b>und</b> Code, sind die verschlüsselten Angaben weg; deine Trainings bleiben. Ausschalten geht danach nur über Zurücksetzen (kommt mit einer späteren Version), dabei gehen die verschlüsselten Angaben verloren.</p>
				{#if legacy}<p class="mute">Ältere Fassungen der iPhone-App zeigen diese Angaben danach leer. Sicherungen des Servers enthalten den bisherigen Stand, bis sie überschrieben werden.</p>{/if}
			</section>
			{#if !able}
				<Message kind="error" box text="Verschlüsselung ist in diesem Browser nicht verfügbar." />
			{:else}
				<!-- Fest unten (Ebene 1, Regel 2): bei Bestandskonten mit dem Hinweis zur älteren iPhone-App sonst unter dem Falz -->
				<div class="startbar">
					{#if !online}<p class="mute" role="status">Einrichten geht nur mit Netz.</p>{/if}
					{#if fail}<Message kind="error" text={fail} />{/if}
					<button class="primary wide" disabled={!online} onclick={() => { fail = ''; step = 'pass'; }}>Einrichten</button>
				</div>
			{/if}
		{:else if step === 'pass'}
			<form class="vform" onsubmit={toCode} novalidate>
				<h2 class="steptitle">Passphrase festlegen</h2>
				<p class="mute">Am besten vier zufällige Wörter oder vom Passwort-Manager erzeugt. Nicht dein Login-Passwort.</p>
				<div class="fld">
					<label for="pp1">Passphrase</label>
					<div class="pwrow">
						<input id="pp1" type={show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={pass1} aria-invalid={!!errPass1} aria-describedby="pp-strength" />
						<button type="button" class="eye" aria-label="Passphrase anzeigen" aria-pressed={show} onclick={() => (show = !show)}>
							{#if show}<EyeOff aria-hidden="true" />{:else}<Eye aria-hidden="true" />{/if}
						</button>
					</div>
					<div class="meter" id="pp-strength" aria-live="polite">
						<span class="bars" aria-hidden="true">{#each [1, 2, 3, 4] as b (b)}<i class:on={strength.bars >= b} data-bars={strength.bars}></i>{/each}</span>
						<small>{strength.word ? `Stärke: ${strength.word}` : `Mindestens ${MIN_PASSPHRASE} Zeichen.`}</small>
					</div>
					{#if errPass1}<small class="perr">{errPass1}</small>{/if}
				</div>
				<label>Passphrase wiederholen
					<input type={show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false" bind:value={pass2} aria-invalid={!!errPass2} />
					{#if errPass2}<small class="perr">{errPass2}</small>{/if}
				</label>
				{#if fail}<Message kind="error" text={fail} />{/if}
				<button class="primary" disabled={busy} aria-busy={busy}>{busy ? 'Schlüssel wird erzeugt …' : 'Weiter'}</button>
				<button type="button" class="tl-textbtn" onclick={reset}>Abbrechen</button>
			</form>
		{:else if step === 'code'}
			<form class="vform" onsubmit={enable} novalidate>
				<h2 class="steptitle">Schreib diesen Code auf</h2>
				<p class="mute">Mit dem Wiederherstellungscode entsperrst du deine Angaben, wenn du die Passphrase vergisst. Er wird nur jetzt angezeigt.</p>
				<ol class="codeblocks" aria-label="Wiederherstellungscode">
					{#each blocks as b, i (i)}<li><small>{i + 1}</small><span>{b}</span></li>{/each}
				</ol>
				<div class="codebtns">
					<button type="button" class="secondary" onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
					<button type="button" class="secondary" onclick={saveFile}><Download aria-hidden="true" />Als Datei sichern</button>
				</div>
				{#if copied}<p class="mute" role="status">{copied}</p>{/if}
				<label class="check">
					<input type="checkbox" bind:checked={noted} aria-invalid={!!errNoted} />
					<span>Ich habe den Code sicher notiert</span>
				</label>
				{#if errNoted}<small class="perr">{errNoted}</small>{/if}
				<label>Zur Kontrolle: Block {block + 1} abtippen
					<input class="codein short" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6" bind:value={typed} aria-invalid={!!errBlock} />
					{#if errBlock}<small class="perr">{errBlock}</small>{/if}
				</label>
				{#if !online}<p class="mute" role="status">Einschalten geht nur mit Netz.</p>{/if}
				{#if fail}<Message kind="error" text={fail} />{/if}
				<button class="primary" disabled={busy || !online} aria-busy={busy}>{busy ? 'Verschlüsselt …' : 'Verschlüsselung einschalten'}</button>
				<button type="button" class="tl-textbtn" onclick={reset}>Abbrechen</button>
			</form>
		{/if}
	{/if}
</main>

<style>
	.vaultpage { display: grid; gap: var(--section-gap); padding-bottom: 32px; }
	.vaultpage section { display: grid; gap: 8px; }
	.vaultpage p { margin: 0; font-size: 15px; line-height: 1.5; max-width: 65ch; }
	.mute { color: var(--muted-foreground); }
	.state { display: flex; gap: 12px; align-items: flex-start; padding: var(--card-pad); }
	.state > div { display: grid; gap: 2px; }
	.state b { font-size: 16px; }
	.state small { font-size: 14px; color: var(--muted-foreground); }
	.vaultpage :global(.state-ico) { width: 24px; height: 24px; flex: none; color: var(--icon); }
	.state[data-state='open'] :global(.state-ico) { color: var(--success-ink); }
	.steptitle { margin: 0; font-family: var(--font-heading); font-size: var(--section-title-size, 18px); text-transform: uppercase; }
	.vform { display: grid; gap: 12px; }
	.vform label, .fld { display: grid; gap: 6px; font-weight: 600; font-size: 15px; }
	.vform label small, .fld small { font-weight: 400; font-size: 13px; }
	.pwrow { display: flex; gap: 8px; align-items: center; }
	.pwrow input { flex: 1; min-width: 0; }
	.eye { flex: none; display: grid; place-items: center; width: 44px; height: var(--control-h); padding: 0; border-radius: var(--radius-control); border: 1px solid var(--control-border); background: var(--card); color: var(--foreground); }
	.eye[aria-pressed='true'] { background: var(--primary-soft); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); color: var(--primary-ink); }
	.eye :global(svg) { width: 20px; height: 20px; }
	.meter { display: flex; gap: 10px; align-items: center; }
	.bars { display: flex; gap: 4px; }
	.bars i { display: block; width: 28px; height: 6px; border-radius: 3px; background: var(--muted); border: 1px solid var(--control-border); }
	.bars i.on { background: var(--primary); border-color: var(--primary); }
	.bars i.on[data-bars='1'] { background: var(--destructive); border-color: var(--destructive); }
	.meter small { color: var(--muted-foreground); }
	.perr { color: var(--destructive-ink); }
	.vform input[aria-invalid='true'] { border: 2px solid var(--destructive); }
	.codein { font-variant-numeric: tabular-nums; letter-spacing: 0.06em; text-transform: uppercase; }
	.codein.short { max-width: 10ch; }
	.codeblocks { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.codeblocks li { display: grid; gap: 2px; justify-items: center; padding: 8px 4px; border: 1px solid var(--control-border); border-radius: var(--card-radius); background: var(--card); }
	.codeblocks small { font-size: 12px; color: var(--muted-foreground); }
	.codeblocks span { font-size: 20px; font-weight: 700; letter-spacing: 0.08em; font-variant-numeric: tabular-nums; }
	.codebtns { display: flex; flex-wrap: wrap; gap: 8px; }
	.codebtns button { display: inline-flex; gap: 6px; align-items: center; }
	.codebtns :global(svg) { width: 18px; height: 18px; }
	.check { display: flex !important; flex-direction: row; gap: 10px; align-items: center; min-height: 44px; font-weight: 400 !important; }
	.check input { width: 22px; height: 22px; flex: none; }
	.wide { width: 100%; }
	.startbar {
		position: sticky; bottom: 0; z-index: 2; display: grid; gap: 8px;
		margin: 0 calc(-1 * max(4vw, 16px)) -32px; padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--background) 90%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-top: 1px solid var(--border);
	}
	.donemsg { font-weight: 600; }
</style>
