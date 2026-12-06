<!--
	Gesperrte verschlüsselte Angaben (Freunde-Paket F-E4, Konzept freunde-e2e.md 7.8): Das Konto hat die
	Verschlüsselung eingerichtet, dieses Gerät hat den Schlüssel noch nicht. Statt eines leeren Formulars (gesperrt ≠
	leer, `userField.locked()`) steht dieser Hinweis mit dem Weg zum Entsperren. `text` nennt, was fehlt.
-->
<script>
	import Message from './Message.svelte';
	import Lock from '@lucide/svelte/icons/lock';

	let { text = 'Diese Angaben sind verschlüsselt und auf diesem Gerät noch gesperrt.', class: cls = '' } = $props();
</script>

<Message kind="neutral" box icon={Lock} title="Verschlüsselt" class="tl-locked {cls}">
	<span>{text}</span>
	<a class="tl-textbtn tl-textbtn--info unlock" href="/einstellungen/sicherheit">Entsperren</a>
</Message>

<style>
	/* Bündig mit dem Text darüber: der Textknopf hat 4 px Innenabstand und würde im Raster sonst gestreckt */
	.unlock { justify-self: start; margin-left: -4px; }
</style>
