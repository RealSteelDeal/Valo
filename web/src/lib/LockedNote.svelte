<!--
	Gesperrte verschlüsselte Angaben (Freunde-Paket F-E4, Konzept freunde-e2e.md 7.8): Das Konto hat die
	Verschlüsselung eingerichtet, dieses Gerät hat den Schlüssel noch nicht. Statt eines leeren Formulars (gesperrt ≠
	leer, `userField.locked()`) steht dieser Hinweis mit dem Weg zum Entsperren. `text` nennt, was fehlt.
	`main`: der Hinweis ist der ganze Bildschirm, „Entsperren“ steht als Hauptaktion darunter (31. 12. 2026, K-004).
-->
<script>
	import Message from './Message.svelte';
	import { Button } from './components/ui/button/index.js';
	import Lock from '@lucide/svelte/icons/lock';

	let { text = 'Diese Angaben sind verschlüsselt und auf diesem Gerät noch gesperrt.', main = false, class: cls = '' } = $props();
</script>

<Message kind="neutral" box icon={Lock} title="Verschlüsselt" class="tl-locked {cls}">
	<span>{text}</span>
	{#if !main}<a class="tl-textbtn tl-textbtn--info unlock" href="/einstellungen/sicherheit">Entsperren</a>{/if}
</Message>
{#if main}<Button class="unlockmain" href="/einstellungen/sicherheit">Entsperren</Button>{/if}

<style>
	/* Bündig mit dem Text darüber: der Textknopf hat 4 px Innenabstand und würde im Raster sonst gestreckt */
	.unlock { justify-self: start; margin-left: -4px; }
</style>
