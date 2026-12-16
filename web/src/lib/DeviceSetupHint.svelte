<!--
	Hinweiszeile auf Start nach der Anmeldung auf einem neuen Gerät (L-Z16): eine Zeile, keine Karte. „Einrichten“ führt
	zu den Mitteilungen (die Markierungen in den Einstellungen bleiben), „Später“ beendet Hinweis und Markierungen.
	Vorrang auf Start (M-07): Schlüssel 'new_device' in START_HINTS; die Seite fragt `showStartHint` und zeigt die Zeile im
	Hinweisplatz nur, wenn kein vorrangiger Hinweis steht (sonst hinter „Noch n Hinweise“). `onclose`: Zeile ausblenden.
-->
<script>
	import { goto } from '$app/navigation';
	import { hideStartHint, dismissDeviceSetup, NEW_DEVICE_TEXT } from './deviceSetup.js';
	import { WORD_LATER } from './words.js';
	import Smartphone from '@lucide/svelte/icons/smartphone';

	let { onclose } = $props();
	function setup() {
		hideStartHint();
		onclose?.();
		goto('/einstellungen#mitteilungen');
	}
	function later() {
		dismissDeviceSetup();
		onclose?.();
	}
</script>

<div class="devhint" role="status" data-device-setup data-hint="new_device">
	<Smartphone aria-hidden="true" />
	<span class="txt">{NEW_DEVICE_TEXT}</span>
	<span class="acts">
		<button type="button" class="tl-textbtn" onclick={setup}>Einrichten</button>
		<button type="button" class="tl-textbtn" onclick={later}>{WORD_LATER}</button>
	</span>
</div>

<style>
	.devhint { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 4px 0; font-size: var(--fs-md); color: var(--foreground); }
	.devhint > :global(svg) { width: 18px; height: 18px; flex: none; color: var(--icon); }
	.txt { flex: 1 1 180px; min-width: 0; }
	.acts { display: flex; gap: 4px; margin-left: auto; }
</style>
