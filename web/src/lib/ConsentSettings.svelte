<!--
	Einstellungen → Konto → Datenschutz (Freunde F6, Konzept freunde.md 3.6, 6.1): Stand der Einwilligungen aus dem
	Protokoll am Server (Spiegel `tl-consent`), Schalter „Gesundheitsangaben“ (Einwilligung B) mit Widerruf und 5 s
	Rückgängig (healthConsent.js), Weg zur Einwilligung A bzw. zur neuen Fassung (/einwilligung) und zur
	Datenschutzerklärung. Erteilen und Widerrufen brauchen Netz (Nachweis mit Serverzeit). Ist das Trainingsprofil auf
	diesem Gerät gesperrt (F-E4), lässt sich B nicht widerrufen: erst entsperren (G).
-->
<script>
	import Skeleton from './Skeleton.svelte';
	import { onMount } from 'svelte';
	import { pb } from './pb.js';
	import { readConsent, loadConsent, onConsent, hasA, hasB, bAllowed, POLICY_VERSION, CONSENT_TEXTS } from './consent.js';
	import { grantHealth, revokeHealth, undoRevoke, HealthLockedError } from './healthConsent.js';
	import { isLegacyAccount } from './legacy.js';
	import { REVOKE_B } from './privacy.js';
	import { actionError } from './safeSend.js';
	import SettingRow from './SettingRow.svelte';
	import LockedNote from './LockedNote.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { toast, online = true, active = false } = $props();

	let st = $state(readConsent());
	let busy = $state(false);
	let msg = $state('');
	let locked = $state(false);
	const legacy = isLegacyAccount(pb.authStore.record);
	const aOn = $derived(hasA(st));
	const aOld = $derived(aOn && st.a.policy < POLICY_VERSION);
	const bOn = $derived(st ? hasB(st) : false);
	const fmt = (iso) => new Date(iso).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' });

	onMount(() => {
		const off = onConsent((x) => { st = x; });
		return off;
	});
	// Beim Aufklappen frisch vom Server (ein anderes Gerät kann B widerrufen haben)
	$effect(() => {
		if (active && online) loadConsent().catch(() => {});
	});

	async function toggle(e) {
		const el = e.currentTarget;
		const want = el.checked;
		msg = '';
		locked = false;
		busy = true;
		try {
			if (want) {
				await grantHealth('settings');
				toast.show('Gesundheitsangaben: Einwilligung erteilt');
			} else {
				const prev = await revokeHealth();
				toast.show('Einwilligung widerrufen, Einschränkungen gelöscht', async () => {
					try { await undoRevoke(prev); } catch (err) { msg = actionError(err); }
				});
			}
		} catch (err) {
			if (err instanceof HealthLockedError) locked = true;
			else msg = actionError(err);
		} finally {
			busy = false;
			el.checked = hasB(st); // der Schalter zeigt den Stand vom Server, auch wenn es nicht geklappt hat
		}
	}
</script>

<div class="consent-set" data-consent-settings>
	{#if !st}
		{#if online}<Skeleton kind="lines" rows={2} label="Stand wird geladen …" testid="consent-skeleton" />{:else}<p class="mute">Stand ohne Netz nicht abrufbar.</p>{/if}
	{:else}
		<p class="row" data-consent-a={aOn ? (aOld ? 'old' : 'ok') : 'none'}>
			<span class="mute">Trainings-, Körper- und Pulsdaten</span>
			{#if aOn}<b>Eingewilligt am {fmt(st.a.at)}{aOld ? ` (Fassung ${st.a.policy})` : ''}</b>{:else}<b>Noch nicht eingewilligt</b>{/if}
		</p>
		{#if !aOn || aOld}
			<a class="tl-textbtn go" href="/einwilligung?erneut">{aOn ? 'Neue Fassung lesen und zustimmen' : 'Einwilligen'}<ChevronRight aria-hidden="true" /></a>
		{/if}
		<SettingRow
			title="Gesundheitsangaben"
			help={bOn ? 'Einschränkungen und ärztliche Klärung im Trainingsprofil' : legacy && !st.b ? 'Noch nicht eingewilligt – deine Einschränkungen gelten wie bisher' : 'Aus – Einschränkungen und ärztliche Klärung sind gesperrt'}
			checked={bOn}
			disabled={!online || busy || (!aOn && !legacy)}
			label="Gesundheitsangaben (Einwilligung)"
			onchange={toggle}
			data-consent-b={bOn ? 'on' : 'off'}
		/>
		{#if !online}<p class="mute">Ändern braucht Netz.</p>{/if}
		{#if locked}<LockedNote text="Widerrufen löscht die Einschränkungen in deinem Trainingsprofil. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />{/if}
		{#if msg}<p class="err" role="alert">{msg}</p>{/if}
		<p class="mute small">{bOn ? REVOKE_B : CONSENT_TEXTS.b1.text}</p>
		{#if legacy && !st.b && bAllowed(st, legacy)}<p class="mute small">Ohne Einwilligung bleibt für dein Konto alles wie bisher.</p>{/if}
	{/if}
	<a class="tl-textbtn go" href="/datenschutz">Datenschutzerklärung<ChevronRight aria-hidden="true" /></a>
</div>

<style>
	.consent-set { display: grid; gap: 8px; }
	.row { display: grid; gap: 2px; margin: 0; }
	.mute { color: var(--mute); margin: 0; font-size: 14px; }
	.small { font-size: 13px; }
	.err { color: var(--destructive-ink); margin: 0; font-size: 14px; }
	.go { justify-self: start; margin-left: -4px; display: inline-flex; align-items: center; gap: 4px; }
	.go :global(svg) { width: 16px; height: 16px; }
</style>
