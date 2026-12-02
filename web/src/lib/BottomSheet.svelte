<script>
	import * as Sheet from '$lib/components/ui/sheet';

	// Bottom-Sheet für die Einhand-Bedienung: Titel benennt den Dialog, Schließen per Wischen
	// nach außen (Tippen auf den Hintergrund), Escape oder onclose.
	let { open = false, onclose, title, head, class: cls = '', children } = $props();
</script>

<Sheet.Root {open} onOpenChange={(v) => { if (!v) onclose?.(); }}>
	<Sheet.Content
		side="bottom"
		showCloseButton={false}
		class="bsheet {cls} max-h-[88dvh] gap-0 overflow-y-auto rounded-t-3xl border-0 bg-card px-5 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-2xl sm:inset-x-auto sm:bottom-4 sm:left-1/2 sm:w-[480px] sm:-translate-x-1/2 sm:rounded-3xl"
	>
		<div class="mx-auto mb-2 h-1.5 w-10 rounded-full bg-border" aria-hidden="true"></div>
		<div class="flex items-start gap-3">
			<Sheet.Title class="flex-1 font-heading text-[28px] leading-[1.05] font-bold text-balance">{title}</Sheet.Title>
			{@render head?.()}
		</div>
		<div class="mt-2.5 grid gap-2.5">{@render children?.()}</div>
	</Sheet.Content>
</Sheet.Root>
