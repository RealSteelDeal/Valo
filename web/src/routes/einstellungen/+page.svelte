<script>
	// Einstellungen (28. 12. 2026, Lukas „A: Kurze Liste“; vorher eine Seite mit Akkordeons, Verschlanken N14): je Thema eine
	// Zeile mit dem Stand rechts, dahinter eine eigene Seite. Handlungsbedarf steht an seiner Zeile: als Aufforderung statt
	// des Stands (`todo`) oder als Markierung darunter (`flags`). Anker der alten Seite leiten weiter (settingsRoutes.js).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { pb } from '$lib/pb';
	import { settingsTarget } from '$lib/settingsRoutes.js';
	import PageHeader from '$lib/PageHeader.svelte';
	import SettingLink from '$lib/SettingLink.svelte';
	import LogoutSheet from '$lib/LogoutSheet.svelte';
	import { signOut, refreshAuthOrLeave } from '$lib/accountApi';
	import { readProfile, profileField, weightShown } from '$lib/profile';
	import { bodyLog } from '$lib/body';
	import { coach, coachShort } from '$lib/coach';
	import { cachedCatalog, loadCatalog } from '$lib/data';
	import { cachedStatsData, knownEntries } from '$lib/stats';
	import { reviewCandidates, readChecked } from '$lib/loadRefReview.js';
	import { soundEnabled } from '$lib/sound';
	import { hrSupported, savedDevice } from '$lib/hr';
	import { healthSupported, healthEnabled, latestWeight, weightDiffers } from '$lib/health';
	import { isNative } from '$lib/platform';
	import { pulseTitle, readKeyStatus, refreshKeyStatus, syncHrImports, openImports } from '$lib/hrImport';
	import { pushSupport, pushLost, permission, deviceEnabled } from '$lib/push';
	import { localEnabled, localPermission } from '$lib/localNotify';
	import { openAreas } from '$lib/deviceSetup';
	import { notifySave } from '$lib/notifySave.svelte.js';
	import { modePref } from '$lib/appearance';
	import { MODE_WORD, NOTIFY_WORD, notifyState, pulseState, switchWord } from '$lib/settingsRows.js';
	import { tipsState, tipsOn } from '$lib/tips';
	import { progress as progressField } from '$lib/progressField';
	import { showAchievements } from '$lib/achieve';
	import { vaultStatus, refreshVaultStatus, onVaultChange } from '$lib/vaultSetup';
	import { loadInvites, showInvites } from '$lib/invite';
	import { isLegacyAccount } from '$lib/legacy';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Disc from '@lucide/svelte/icons/disc';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import Watch from '@lucide/svelte/icons/watch';
	import Bell from '@lucide/svelte/icons/bell';
	import Palette from '@lucide/svelte/icons/palette';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import FileLock from '@lucide/svelte/icons/file-lock';
	import Users from '@lucide/svelte/icons/users';
	import Info from '@lucide/svelte/icons/info';
	import LogOut from '@lucide/svelte/icons/log-out';

	// Alter Anker (#pulsgurt, #daten …): weiter zur neuen Seite, die Liste blitzt dabei nicht auf
	const moved = $derived(settingsTarget(page.url.hash));
	$effect(() => { if (moved && pb.authStore.isValid) goto(moved, { replaceState: true }); });

	const LOCKED = 'Gesperrt';

	// Dein Training
	let coachV = $state(coach.get());
	let coachLocked = $state(coach.locked()); // gesperrt ≠ leer: nie „Noch offen“ für ein gesperrtes Profil
	let prof = $state(readProfile());
	let profLocked = $state(profileField.locked());
	let profWait = $state(profileField.pending());
	let bodyV = $state([]);
	const weight = $derived(weightShown(prof, bodyV).split(' · ')[0]);
	// L-E05: „Alte Einträge prüfen“, bis jede Übung mit geändertem Bezug einmal angesehen ist
	let catalog = $state(cachedCatalog());
	const review = $derived.by(() => { try { return catalog ? reviewCandidates(knownEntries(cachedStatsData(), catalog), catalog.exercises, undefined, readChecked()).length : 0; } catch { return 0; } });

	// App
	const hrOk = hrSupported();
	const healthOk = healthSupported();
	const native = isNative();
	let keyExists = $state(!!readKeyStatus().exists);
	let imports = $state(0);
	let healthWeight = $state(null);
	const pulse = pulseState({ belt: hrOk && !!savedDevice(), health: healthOk && healthEnabled() });
	const pulseFlags = $derived([
		imports ? { text: imports === 1 ? '1 offener Puls-Import' : `${imports} offene Puls-Importe`, tone: 'info' } : null,
		!profLocked && healthWeight && weightDiffers(healthWeight.kg, prof.weight_kg) ? { text: 'Gewicht aus Health übernehmen', tone: 'info' } : null
	].filter(Boolean));
	let support = $state('ok');
	let perm = $state('default');
	let enabled = $state(false);
	const notify = $derived(notifyState({ support, perm, enabled, lost: pushLost(), fresh: openAreas({ pushOn: enabled }).includes('mitteilungen') }));
	let modeV = $state(modePref());
	let tipsV = $state(tipsState.get());
	let tipsLocked = $state(tipsState.locked());
	let showOn = $state(showAchievements(progressField.get()));

	// Konto
	let vaultSt = $state(vaultStatus());
	const vaultFlags = $derived(vaultSt === 'needed' ? [{ text: 'Verschlüsselung einrichten', tone: 'info' }] : vaultSt === 'locked' ? [{ text: 'Verschlüsselte Angaben entsperren', tone: 'info' }] : []);
	let authRec = $state(pb.authStore.record);
	let inviteList = $state(null);
	const inviteShown = $derived(showInvites(inviteList, isLegacyAccount(authRec)));

	let logoutAsk = $state(null);
	let loggingOut = $state(false);
	async function logout(force = false) {
		loggingOut = true;
		// Gemeinsamer Weg (accountApi.js): hochladen, bei Übrigem nachfragen, sonst Gerät abmelden und Kontodaten löschen
		const ask = await signOut({ force });
		if (ask) { logoutAsk = ask; loggingOut = false; return; }
		location.replace('/'); // frischer Start: nichts aus dem Speicher des alten Kontos bleibt stehen
	}

	// liegt etwas nur hier, weil die Verschlüsselung fehlt oder das Gerät gesperrt ist?
	const vaultHolds = (view) => (!!view.unsent && vaultSt !== 'off' && vaultSt !== 'open') || !!view.localOnly;

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		if (moved) return;
		support = pushSupport();
		if (support === 'native') {
			enabled = localEnabled();
			localPermission().then((p) => (perm = p)).catch(() => {});
		} else {
			perm = permission();
			enabled = deviceEnabled();
		}
		refreshAuthOrLeave();
		loadCatalog().then((c) => (catalog = c)).catch(() => {});
		if (healthOk && healthEnabled()) latestWeight().then((w) => (healthWeight = w)).catch(() => {});
		if (navigator.onLine !== false) {
			loadInvites().then((l) => (inviteList = l)).catch(() => {});
			refreshKeyStatus().then((v) => (keyExists = !!v.exists)).catch(() => {});
			syncHrImports().then((l) => (imports = openImports(l).length)).catch(() => {});
		}
		refreshVaultStatus().then(() => (vaultSt = vaultStatus()));
		if (!bodyLog.locked?.()) bodyV = bodyLog.get();
		const onMode = () => (modeV = modePref());
		addEventListener('tl-mode', onMode);
		const off = [
			pb.authStore.onChange(() => (authRec = pb.authStore.record)),
			coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; }),
			profileField.on((v, st) => { profLocked = !!st?.locked; prof = readProfile(); profWait = profileField.pending(); }),
			bodyLog.on((v, st) => (bodyV = st?.locked ? [] : v)),
			tipsState.on((v, st) => { tipsV = v; tipsLocked = !!st?.locked; }),
			progressField.on((v) => (showOn = showAchievements(v))),
			onVaultChange(() => (vaultSt = vaultStatus())),
			() => removeEventListener('tl-mode', onMode)
		];
		for (const f of [coach, profileField, tipsState, progressField]) f.sync();
		return () => off.forEach((f) => f());
	});
</script>

<main>
	<PageHeader title="Einstellungen" />
	{#if !moved}
	<div class="tl-cols"><div class="tl-col">
	<h2 class="tl-group-label first">Dein Training</h2>
	<div class="tl-acc">
		<SettingLink icon={ClipboardList} title="Trainingsprofil" value={coachLocked ? LOCKED : coachShort(coachV)} href="/einstellungen/training" />
		<SettingLink icon={HeartPulse} title="Körper und Puls" value={profLocked ? LOCKED : weight || 'Noch offen'} flags={profWait && !profLocked && vaultSt !== 'needed' ? [{ text: 'Noch nicht hochgeladen', tone: 'info' }] : []} href="/einstellungen/koerper" />
		<SettingLink icon={Disc} title="Scheiben und Gewichte" flags={review ? [{ text: 'Alte Einträge prüfen', tone: 'info' }] : []} href="/einstellungen/scheiben" />
	</div>

	<h2 class="tl-group-label">App</h2>
	<div class="tl-acc">
		<SettingLink icon={Volume2} title="Im Studio" value={soundEnabled() ? 'Ton an' : 'Ton aus'} href="/einstellungen/studio" />
		<SettingLink icon={Watch} title={pulseTitle()} value={native ? pulse : keyExists ? 'An' : 'Aus'} flags={pulseFlags} href="/einstellungen/puls" />
		<SettingLink icon={Bell} title="Mitteilungen" value={NOTIFY_WORD[notify]} todo={notify === 'fresh' || notify === 'install'} error={notify === 'blocked' || notify === 'lost'} flags={notifySave.failed ? [{ text: 'Nicht gespeichert', tone: 'error' }] : []} href="/einstellungen/mitteilungen" />
		<SettingLink icon={Palette} title="Darstellung" value={MODE_WORD[modeV]} href="/einstellungen/darstellung" />
		<SettingLink icon={Lightbulb} title="Tipps und Erfolge" value={tipsLocked ? LOCKED : switchWord(tipsOn(tipsV), showOn)} href="/einstellungen/tipps" />
	</div>
	</div><div class="tl-col">

	<h2 class="tl-group-label">Konto</h2>
	<div class="tl-acc">
		<SettingLink icon={KeyRound} title="Konto und Sicherheit" flags={vaultFlags} href="/einstellungen/konto" />
		<SettingLink icon={FileLock} title="Daten und Datenschutz" href="/einstellungen/daten" />
		{#if inviteShown}<SettingLink icon={Users} title="Freunde" href="/einstellungen/freunde" />{/if}
		<SettingLink icon={Info} title="Hilfe und Info" href="/ueber" />
	</div>
	<div class="tl-acc logout">
		<SettingLink icon={LogOut} title="Abmelden" danger chevron={false} disabled={loggingOut} onclick={() => logout()} />
	</div>
	</div></div>
	{/if}
</main>

<!-- Prüfung 23. 12. 2026 (K-002): wartet etwas auf die Verschlüsselung, rät der Hinweis nicht mehr zum Warten aufs Netz -->
<LogoutSheet ask={logoutAsk} busy={loggingOut} onconfirm={() => logout(true)} onclose={() => (logoutAsk = null)} hint={(view) => (vaultHolds(view) ? (vaultSt === 'locked' ? 'Erst dieses Gerät entsperren, dann lädt die App alles von selbst hoch, sobald Netz da ist.' : 'Erst die Verschlüsselung einrichten, dann lädt die App alles von selbst hoch, sobald Netz da ist.') : '')}>
	{#snippet children(view)}
		{#if view.unsent && vaultSt !== 'off' && vaultSt !== 'open'}
			<!-- F-E4, Konzept 7.10: verschlüsselte Angaben gehen erst nach Einrichten bzw. Entsperren an den Server -->
			<p>{vaultSt === 'needed' ? 'Deine Angaben zu Körper und Gesundheit sind nur auf diesem Gerät gespeichert, bis du die Verschlüsselung einrichtest.' : 'Geänderte verschlüsselte Angaben lädt die App erst hoch, wenn dieses Gerät entsperrt ist.'}</p>
		{/if}
	{/snippet}
	{#snippet after(view)}
		{#if vaultHolds(view)}<a class="tl-textbtn" href="/einstellungen/sicherheit">{vaultSt === 'locked' ? 'Gerät entsperren' : 'Verschlüsselung einrichten'}</a>{/if}
	{/snippet}
</LogoutSheet>

<style>
	.first { margin-top: 14px; }
	.logout { margin-top: 16px; }
</style>
