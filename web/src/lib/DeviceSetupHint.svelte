<!--
	Hinweiszeile auf Start nach der Anmeldung auf einem neuen Gerät (L-Z16): eine Zeile, keine Karte. „Einrichten“ führt
	zu den Mitteilungen (die Markierungen in den Einstellungen bleiben), „Später“ beendet Hinweis und Markierungen.
	Vorrang auf Start (M-07): Schlüssel 'new_device' in START_HINTS; die Seite blendet die Zeile nur ein, wenn kein
	vorrangiger Hinweis steht.
-->
<script>
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { showStartHint, hideStartHint, dismissDeviceSetup, NEW_DEVICE_TEXT } from './deviceSetup.js';
	import { deviceEnabled } from './push.js';
	import { WORD_LATER } from './words.js';
	import Smartphone from '@lucide/svelte/icons/smartphone';

	let show = $state(false);
	onMount(() => {
		show = showStartHint({ pushOn: deviceEnabled() });
	});
	function setup() {
		hideStartHint();
		goto('/einstellungen#mitteilungen');
	}
	function later() {
		dismissDeviceSetup();
		show = false;
	}
</script>

{#if show}
	<div class="devhint" role="status" data-device-setup>
		<Smartphone aria-hidden="true" />
		<span class="txt">{NEW_DEVICE_TEXT}</span>
		<span class="acts">
			<button type="button" class="tl-textbtn" onclick={setup}>Einrichten</button>
			<button type="button" class="tl-textbtn" onclick={later}>{WORD_LATER}</button>
		</span>
	</div>
{/if}

<style>
	.devhint { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 4px 0; font-size: var(--fs-md); color: var(--foreground); }
	.devhint > :global(svg) { width: 18px; height: 18px; flex: none; color: var(--icon); }
	.txt { flex: 1 1 180px; min-width: 0; }
	.acts { display: flex; gap: 4px; margin-left: auto; }
</style>
