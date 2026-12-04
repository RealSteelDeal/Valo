<script>
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleAlert from '@lucide/svelte/icons/circle-exclamation-point';
	import Info from '@lucide/svelte/icons/info';
	import TriangleAlert from '@lucide/svelte/icons/triangle-exclamation-point';

	// Inline-Meldung (Konzept 11.4): status (neutral, role=status), error (role=alert), ok (circle-check), info/neutral
	// (Hinweis, Lucide info), warning (Warnbox: Schulter-Hinweis im Übungsformular, weggelassene Vorbereitung in „Wenig Zeit?“). `box` = Hinweisfläche statt Zeile.
	let { kind = 'status', text = undefined, title = undefined, box = false, icon = undefined, role = undefined, class: cls = '', children = undefined } = $props();
	const ICONS = { ok: CircleCheck, error: CircleAlert, info: Info, neutral: Info, warning: TriangleAlert };
	const Icon = $derived(icon === null ? null : (icon ?? ICONS[kind] ?? null));
	const ariaRole = $derived(role ?? (kind === 'error' ? 'alert' : kind === 'status' || kind === 'ok' ? 'status' : undefined));
</script>

<div class="tl-msg tl-msg--{kind} {cls}" class:tl-msg--box={box} role={ariaRole}>
	{#if Icon}<Icon aria-hidden="true" />{/if}
	<span class="tl-msg-body">
		{#if title}<b class="tl-msg-title">{title}</b>{/if}
		{#if text}<span>{text}</span>{/if}
		{@render children?.()}
	</span>
</div>
