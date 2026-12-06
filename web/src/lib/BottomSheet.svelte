<script>
	import { untrack } from 'svelte';
	import * as Sheet from '$lib/components/ui/sheet';
	import { sheetDrag } from '$lib/gesture';

	// Bottom-Sheet für die Einhand-Bedienung: Titel benennt den Dialog. Schließen durch Ziehen nach
	// unten (wenn der Inhalt oben steht), Tippen auf den Hintergrund, Escape oder onclose. Ein Tipp auf den
	// Rückgängig-Hinweis (UndoToast) liegt außerhalb, schließt das Sheet aber nicht.
	// bind:scrollTop (optional): Scrollstand merken und beim erneuten Öffnen wiederherstellen, z. B. wenn das Sheet
	// für ein „Warum?“-Sheet kurz schließt (keine gestapelten Sheets). Ohne Bindung startet jedes Öffnen oben.
	let { open = false, onclose, title, head, class: cls = '', children, scrollTop = $bindable() } = $props();
	let ref = $state(null);

	$effect(() => {
		const el = ref;
		if (el) return sheetDrag(el, () => onclose?.());
	});

	$effect(() => {
		const el = ref;
		if (!el || untrack(() => scrollTop) === undefined) return;
		el.scrollTop = untrack(() => scrollTop);
		const save = () => (scrollTop = el.scrollTop);
		el.addEventListener('scroll', save, { passive: true });
		return () => el.removeEventListener('scroll', save);
	});
</script>

<Sheet.Root {open} onOpenChange={(v) => { if (!v) onclose?.(); }}>
	<Sheet.Content
		bind:ref
		side="bottom"
		showCloseButton={false}
		onOpenAutoFocus={(e) => { e.preventDefault(); ref?.focus({ preventScroll: true }); }}
		onInteractOutside={(e) => { if (e.target instanceof Element && e.target.closest('[data-undo-toast]')) e.preventDefault(); }}
		tabindex={-1}
		class="bsheet {cls} max-h-[88dvh] gap-0 overflow-y-auto overscroll-contain border-0 bg-card px-5 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-2xl outline-none"
	>
		<div class="bs-grip mx-auto mb-2 h-1.5 w-10 shrink-0 rounded-full bg-(--control-border)" aria-hidden="true"></div>
		<div class="flex shrink-0 items-start gap-3">
			<Sheet.Title class="bs-title flex-1 text-balance">{title}</Sheet.Title>
			{@render head?.()}
		</div>
		<div class="mt-2.5 grid gap-2.5">{@render children?.()}</div>
	</Sheet.Content>
</Sheet.Root>

<style>
	/* bits-ui setzt data-starting-style/data-ending-style und wartet beim Schließen auf die Transition. */
	:global(.bsheet[data-slot='sheet-content']) { transition: transform 500ms var(--ease-sheet); }
	/* `border-0` verliert gegen data-[side=bottom]:border-t der shadcn-Komponente (spezifischer): sonst eine
	   Linie in Schriftfarbe über der Rundung. */
	:global(.bsheet[data-slot='sheet-content'][data-side='bottom']) { border-width: 0; border-radius: var(--sheet-radius) var(--sheet-radius) 0 0; }
	/* Titel wie ein Abschnittstitel, 2 px größer (Studio-Schrift über Tokens). */
	:global(.bs-title) {
		font-family: var(--font-heading); font-weight: var(--heading-weight); font-size: var(--sheet-title-size);
		font-stretch: var(--title-stretch); line-height: 1.05; text-transform: var(--heading-case); letter-spacing: var(--heading-tracking);
		color: var(--heading); overflow-wrap: break-word;
	}
	:global(.bsheet[data-slot='sheet-content'][data-starting-style]),
	:global(.bsheet[data-slot='sheet-content'][data-ending-style]) { transform: translateY(100%); }
	/* F4 c: Hintergrund unscharf (4 px, fest, nie animiert) und abgedunkelt; ein- und ausgeblendet wird nur die Deckkraft */
	:global([data-slot='sheet-overlay']) { -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); transition: opacity 500ms var(--ease-sheet); }
	:global([data-slot='sheet-overlay'][data-starting-style]),
	:global([data-slot='sheet-overlay'][data-ending-style]) { opacity: 0; }
	@media (min-width: 640px) {
		/* Ab 640 px schwebt das Sheet mittig über dem unteren Rand. Mit Attribut-Selektor, weil die shadcn-Klassen
		   data-[side=bottom]:inset-x-0/bottom-0 spezifischer sind als sm:-Klassen. Zentriert über `translate`,
		   damit `transform` frei bleibt für Ein-/Ausblenden und Ziehen (sheetDrag). */
		:global(.bsheet[data-slot='sheet-content'][data-side='bottom']) {
			inset: auto auto 16px 50%; width: min(480px, calc(100vw - 32px)); translate: -50% 0; border-radius: var(--sheet-radius);
		}
		:global(.bsheet[data-slot='sheet-content']), :global([data-slot='sheet-overlay']) { transition-duration: 200ms; }
		:global(.bsheet[data-slot='sheet-content'][data-starting-style]),
		:global(.bsheet[data-slot='sheet-content'][data-ending-style]) { transform: translateY(24px); opacity: 0; }
		:global(.bsheet[data-slot='sheet-content']) { transition-property: transform, opacity; }
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.bsheet[data-slot='sheet-content']) { transition: opacity 150ms ease; }
		:global(.bsheet[data-slot='sheet-content'][data-starting-style]),
		:global(.bsheet[data-slot='sheet-content'][data-ending-style]) { transform: none; opacity: 0; }
		:global([data-slot='sheet-overlay']) { transition-duration: 150ms; }
	}
</style>
