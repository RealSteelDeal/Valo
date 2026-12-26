<!--
	Leerzustand mit „Einheit starten“ (L-V24, L-V27; Muster M-11/M-14): ein Satz und ein Outline-Knopf, nie Primär
	(im Verlauf ist sonst nichts zu tun). Läuft eine Einheit, steht statt des Satzes LIVE_EMPTY
	ohne Knopf: „Fortsetzen“ steht schon in der Leiste „Einheit läuft“ (AppBanner), zweimal wäre es doppelt.
-->
<script>
	import EmptyState from './EmptyState.svelte';
	import { live } from './live.svelte.js';
	import { LIVE_EMPTY } from './words.js';
	import { START_SHEET_HREF } from './backTarget.js';
	let { icon = null, photo = null, title = '', text, size = 'small', card = false, class: cls = '', ...rest } = $props();
</script>

{#if live.s}
	<EmptyState {icon} {photo} {size} {card} class={cls} text={LIVE_EMPTY} data-live="" {...rest} />
{:else}
	<EmptyState {icon} {photo} {title} {size} {card} class={cls} {text} {...rest}>
		<a class="btn" href={START_SHEET_HREF}>Einheit starten</a>
	</EmptyState>
{/if}
