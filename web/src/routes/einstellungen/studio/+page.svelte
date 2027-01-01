<script>
	// Einstellungen → „Im Studio“: Ton, Vorwarnung, Ansage (Gerätedaten), Studio-Erkennung und Live-Aktivität.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { pb } from '$lib/pb';
	import PageHeader from '$lib/PageHeader.svelte';
	import SettingRow from '$lib/SettingRow.svelte';
	import StudioExtras from '$lib/StudioExtras.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster } from '$lib/toast.svelte.js';
	import { soundEnabled, warnEnabled, setSound, setWarn, unlockAudio, beep, speechEnabled, setSpeech, speechSupported, say } from '$lib/sound';

	const toast = toaster();
	let soundOn = $state(soundEnabled());
	let warnOn = $state(warnEnabled());
	function toggleSound(on) {
		soundOn = on;
		setSound(on);
		if (on) { unlockAudio(); beep('end'); } // Hörprobe; der Tipp gibt iOS-Audio frei
	}
	const toggleWarn = (on) => { warnOn = on; setWarn(on); };
	// W1: Sprachansage (Gerätedaten); nur, wo der Browser sprechen kann. Die Hörprobe gibt die Ausgabe in iOS frei.
	const canSpeak = speechSupported();
	let speechOn = $state(speechEnabled());
	function toggleSpeech(on) {
		speechOn = on;
		setSpeech(on);
		if (on) say('Weiter mit Bankdrücken.');
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		return () => toast.clear();
	});
</script>

<main>
	<PageHeader title="Im Studio" back="/einstellungen" />

	<h2 class="tl-group-label">Ton</h2>
	<div class="card tl-set tl-set--list">
		<SettingRow title="Ton bei Pausen- und Timer-Ende" help="Nur, solange die Einheit oder der Intervall-Timer offen ist. Der Stummschalter am iPhone schaltet ihn aus." checked={soundOn} onchange={(e) => toggleSound(e.currentTarget.checked)} />
		<SettingRow title="Vorwarnung 3 Sekunden vorher" help="Ein kurzer, tieferer Ton kurz vor dem Ende." checked={warnOn} disabled={!soundOn} onchange={(e) => toggleWarn(e.currentTarget.checked)} />
		{#if canSpeak}<SettingRow title="Ansage am Pausenende" help="Sagt die nächste Übung an, im Intervall-Timer Runde und Pause, etwa über Kopfhörer." checked={speechOn} onchange={(e) => toggleSpeech(e.currentTarget.checked)} />{/if}
	</div>

	<StudioExtras ontoast={(text, undo) => toast.show(text, undo)} />
</main>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />
