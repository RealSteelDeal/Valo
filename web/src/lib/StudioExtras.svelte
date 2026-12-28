<!--
	Einstellungen → Im Studio (iOS-Phase, 25. 12. 2026): Studio-Erkennung (App und Browser, nur beim Öffnen der App,
	Konzept studio-ios-p17.md 3.1) und – nur in der iPhone-App – die beiden Schalter der Live-Aktivität. Vor dem
	Systemdialog zum Standort steht die eigene Erklärung mit „Weiter“ (nie unangekündigt). Der Studio-Ort bleibt auf
	dem Gerät (studio.js); die Schalter der Live-Aktivität sind Gerätedaten.
-->
<script>
	import { onMount } from 'svelte';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import SettingRow from './SettingRow.svelte';
	import Message from './Message.svelte';
	import OkText from './OkText.svelte';
	import { readStudio, setStudioOn, savePlace, forgetPlace, placeFrom, studioStatus, accuracyText, SAVE_ACCURACY_M } from './studio.js';
	import { placeSupported, placeNative, placeAuth, requestPlace, locateForSave, fullAccuracy, resetStudioCheck } from './place.js';
	import { liveActivitySupported, liveActivityStatus, endLiveActivity, liveActivityEnabled, liveActivityHr, setLiveActivity, setLiveActivityHr } from './liveActivity.js';
	import { openSettings } from './hr.js';
	import { NATIVE_APP_NAME } from './brand.js';

	let { ontoast = undefined, onchange = undefined } = $props();

	const canPlace = placeSupported();
	const native = placeNative();
	let studio = $state(readStudio());
	let auth = $state({ auth: 'unknown', precise: true });
	let explain = $state(false);
	let busy = $state(false);
	let err = $state('');
	let ok = $state('');

	const canLive = liveActivitySupported();
	let liveState = $state('on');
	let liveOn = $state(liveActivityEnabled());
	let liveHr = $state(liveActivityHr());

	const status = $derived(studioStatus({ on: studio.on, place: studio.place, auth: auth.auth, precise: auth.precise, native }));
	const coarse = $derived(native && auth.auth === 'granted' && !auth.precise);

	async function refresh() {
		if (canPlace) auth = await placeAuth();
		if (canLive) liveState = await liveActivityStatus();
	}
	onMount(() => {
		refresh();
		// zurück aus den iOS-Einstellungen: Freigaben neu lesen
		const onShow = () => { if (document.visibilityState === 'visible') refresh(); };
		document.addEventListener('visibilitychange', onShow);
		return () => document.removeEventListener('visibilitychange', onShow);
	});

	const changed = () => {
		studio = readStudio();
		resetStudioCheck();
		onchange?.();
	};

	async function toggle(on) {
		err = '';
		ok = '';
		if (!on) {
			explain = false;
			setStudioOn(false);
			return changed();
		}
		auth = await placeAuth();
		if (auth.auth === 'granted') {
			setStudioOn(true);
			return changed();
		}
		// erst erklären, dann fragt das System (bzw. der Browser beim ersten „Ort merken“)
		explain = true;
	}

	async function proceed() {
		explain = false;
		if (native) auth = await requestPlace();
		setStudioOn(true);
		changed();
	}

	async function remember() {
		busy = true;
		err = '';
		ok = '';
		if (native && !auth.precise) await fullAccuracy();
		const { fix, best } = await locateForSave({ max: SAVE_ACCURACY_M });
		auth = await placeAuth();
		const place = fix && placeFrom(fix);
		if (place) {
			savePlace(place);
			ok = `Studio gemerkt (${accuracyText(place.acc)})`;
			changed();
		} else if (best) {
			err = `Standort zu ungenau (${accuracyText(best.accuracy)}). Im Studio kurz warten und noch einmal versuchen.`;
		} else if (auth.auth === 'denied') {
			err = native ? `Der Standort ist für ${NATIVE_APP_NAME} nicht erlaubt.` : 'Standort in den Browser-Einstellungen für diese Seite erlauben.';
		} else {
			err = 'Kein Standort bekommen. Im Studio kurz warten und noch einmal versuchen.';
		}
		busy = false;
	}

	function forget() {
		const old = studio.place;
		forgetPlace();
		ok = '';
		err = '';
		changed();
		ontoast?.('Studio-Ort vergessen', () => { savePlace(old); changed(); });
	}

	function toggleLive(on) {
		setLiveActivity(on);
		liveOn = on;
		if (!on) endLiveActivity(); // eine laufende verschwindet sofort, nicht erst beim nächsten Blick in die Einheit
		onchange?.();
	}
	function toggleLiveHr(on) {
		setLiveActivityHr(on);
		liveHr = on;
		onchange?.();
	}
</script>

{#if canPlace}
	<h2 class="tl-group-label">Ankommen</h2>
	<div class="card sx" data-testid="studio-erkennung">
		<SettingRow title="Studio-Erkennung" help="Erkennt beim Öffnen der App, ob du im Studio bist, und bietet den Start an. Der Standort bleibt auf diesem Gerät." checked={studio.on || explain} onchange={(e) => toggle(e.currentTarget.checked)} />
		{#if explain}
			<div class="explain" role="group" aria-label="Im Studio erkennen">
				<MapPin aria-hidden="true" />
				<div class="body">
					<b>Im Studio erkennen</b>
					<p>Nur beim Öffnen der App. Der Standort bleibt auf diesem Gerät und wird nie gesendet.</p>
					<div class="acts">
						<button onclick={proceed}>Weiter</button>
						<button class="tl-textbtn" onclick={() => (explain = false)}>Später</button>
					</div>
				</div>
			</div>
		{/if}
		{#if studio.on}
			{#if status}<p class="mute" data-testid="studio-status">{status}</p>{/if}
			<div class="acts">
				{#if native && (auth.auth === 'denied' || coarse)}
					<button class="secondary" onclick={() => openSettings().catch(() => {})}>Einstellungen öffnen</button>
				{/if}
				{#if auth.auth !== 'denied'}
					<button class="secondary" disabled={busy} onclick={remember}><MapPin aria-hidden="true" />{studio.place ? 'Ort neu merken' : 'Ich bin im Studio: Ort merken'}</button>
				{/if}
				{#if studio.place}<button class="tl-textbtn" disabled={busy} onclick={forget}>Ort vergessen</button>{/if}
			</div>
			{#if busy}<p class="mute" role="status">Standort wird bestimmt …</p>{/if}
			{#if !native && auth.auth === 'denied'}<p class="mute">Standort in den Browser-Einstellungen für diese Seite erlauben.</p>{/if}
			{#if err}<Message kind="error" text={err} />{/if}
			{#if ok}<p class="mute" role="status"><OkText text={ok} ok saved /></p>{/if}
		{/if}
	</div>
{/if}

{#if canLive && liveState !== 'unsupported'}
	<h2 class="tl-group-label">Sperrbildschirm</h2>
	<div class="card sx" data-testid="live-aktivitaet">
		<SettingRow title="Live-Aktivität" help="Zeigt die laufende Einheit mit Pause und Timer auf dem Sperrbildschirm." checked={liveOn} onchange={(e) => toggleLive(e.currentTarget.checked)} />
		<SettingRow title="Puls in der Live-Aktivität" help="Mit Pulsgurt. Der Sperrbildschirm ist auch für andere sichtbar." checked={liveOn && liveHr} disabled={!liveOn} onchange={(e) => toggleLiveHr(e.currentTarget.checked)} />
		{#if liveOn && liveState === 'off'}
			<p class="mute" data-testid="live-off">Live-Aktivitäten sind für {NATIVE_APP_NAME} in iOS ausgeschaltet.</p>
			<div class="acts"><button class="secondary" onclick={() => openSettings().catch(() => {})}>Einstellungen öffnen</button></div>
		{/if}
	</div>
{/if}

<style>
	.sx { display: grid; gap: 8px; padding-block: 4px; }
	.sx > :last-child:not(:first-child, :global(.tl-setting)) { margin-bottom: 8px; }
	.sx p { margin: 0; font-size: var(--fs-md); }
	.acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
	.acts button { gap: 6px; }
	.acts button :global(svg) { width: 18px; height: 18px; flex: none; }
	.explain { display: flex; gap: 12px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); }
	.explain > :global(svg) { width: 22px; height: 22px; flex: none; color: var(--icon, var(--muted-foreground)); margin-top: 2px; }
	.explain .body { display: grid; gap: 6px; min-width: 0; }
	.explain b { font-size: var(--fs-base); }
</style>
