<script>
	import CircleCheck from '@lucide/svelte/icons/circle-check';

	// Radio-Karte (Konzept 11.3): Titel, Hinweis, Auswahlmarke; gewählt = 2 px Akzentrand + circle-check.
	// Gehört in eine radiogroup; gesperrt: nur Titel und Marke blass, der Grund steht als eigene Zeile daneben.
	// E4 b: Beim Antippen federt die Auswahlmarke einmal (90 → 108 → 100 %, 300 ms; reduziert sofort).
	let { checked = false, title, hint = undefined, disabled = false, lead = undefined, children = undefined, class: cls = '', onclick = undefined, ...rest } = $props();
	let spring = $state(false);
	let t;
	function click(e) {
		const was = checked;
		onclick?.(e);
		if (was) return;
		clearTimeout(t);
		spring = true;
		t = setTimeout(() => (spring = false), 350);
	}
</script>

<button type="button" role="radio" aria-checked={checked} class="tl-choice {cls}" {disabled} onclick={click} {...rest}>
	{#if lead}{@render lead()}{/if}
	<span class="tl-choice-body">
		<b>{title}</b>
		{#if hint}<small>{hint}</small>{/if}
		{@render children?.()}
	</span>
	<span class="tl-choice-mark" class:tl-spring={spring} aria-hidden="true">{#if checked}<CircleCheck />{/if}</span>
</button>
