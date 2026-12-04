<script>
	import CircleCheck from '@lucide/svelte/icons/circle-check';

	// Radio-Karte (Konzept 11.3): Titel, Hinweis, Auswahlmarke; gewählt = 2 px Akzentrand + circle-check.
	// Gehört in eine radiogroup; gesperrt: nur Titel und Marke blass, der Grund steht als eigene Zeile daneben.
	let { checked = false, title, hint = undefined, disabled = false, lead = undefined, children = undefined, class: cls = '', onclick = undefined, ...rest } = $props();
</script>

<button type="button" role="radio" aria-checked={checked} class="tl-choice {cls}" {disabled} {onclick} {...rest}>
	{#if lead}{@render lead()}{/if}
	<span class="tl-choice-body">
		<b>{title}</b>
		{#if hint}<small>{hint}</small>{/if}
		{@render children?.()}
	</span>
	<span class="tl-choice-mark" aria-hidden="true">{#if checked}<CircleCheck />{/if}</span>
</button>
