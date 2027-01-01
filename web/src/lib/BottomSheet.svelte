<script>
	import { untrack, tick } from 'svelte';
	import * as Sheet from '$lib/components/ui/sheet';
	import { sheetDrag } from '$lib/gesture';
	import { WORD_KEEP_EDITING } from '$lib/words.js';
	import Dots from '$lib/Dots.svelte';
	import { space } from '$lib/motion';
	import X from '@lucide/svelte/icons/x';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';

	// Bottom-Sheet für die Einhand-Bedienung: Titel benennt den Dialog. Schließen durch Ziehen nach
	// unten (wenn der Inhalt oben steht), Tippen auf den Hintergrund, Escape, den ×-Knopf oder onclose. Ein Tipp auf den
	// Rückgängig-Hinweis (UndoToast) liegt außerhalb, schließt das Sheet aber nicht.
	// Kopf nach Muster M-05 (Leitentscheidung G37 A, 15. 12. 2026): rechts oben der Ausgang (× „Schließen“, 44 px;
	// close={false} nur für Rückfragen, ConfirmSheet), links oben onback: „Zurück“ im zweiten Schritt eines Sheets bzw. bei
	// einer Begründung im selben Sheet (Eingaben bleiben). Kein „Abbrechen“ neben dem × (Landkarte 19. 12. 2026: ein
	// Ausgang je Sheet). Nach „Zurück“ bleibt der Fokus im Sheet: setzt onback ihn nicht selbst (auf den auslösenden
	// Knopf), steht er auf dem Sheet.
	// dirty: ungespeicherte Eingaben – jedes Schließen (×, Escape, Hintergrund, Ziehen) fragt zuerst
	// „Änderungen verwerfen?“ als Zustand im selben Sheet (Gefahr-Knopf „Änderungen verwerfen“, Textknopf „Weiter
	// bearbeiten“), nie ein zweites Sheet darüber; mit backAsks fragt auch „Zurück“, wenn es die Eingaben verlässt
	// (Formular „Neue Übung“ im Picker). Texte über discard = { title, text, label }. Auswahl-Chips, die nur eine
	// Hauptaktion freischalten, sind keine Eingabe (dirty bleibt false).
	// busy: eine Aktion läuft, das Sheet lässt sich bis zu ihrem Ende nicht schließen (BAUST-03).
	// bind:scrollTop (optional): Scrollstand merken und beim erneuten Öffnen wiederherstellen. Ohne Bindung startet jedes
	// Öffnen oben.
	let {
		open = false, onclose, title, head, class: cls = '', children, scrollTop = $bindable(),
		close = true, onback, backAsks = false, dirty = false, busy = false, discard = {}
	} = $props();
	let ref = $state(null);
	let asking = $state(false);
	let askBack = false; // die Rückfrage kam von „Zurück“ (backAsks): Verwerfen geht dann einen Schritt zurück
	const ask = $derived({ title: 'Änderungen verwerfen?', text: 'Deine Eingaben sind noch nicht gespeichert.', label: 'Änderungen verwerfen', ...discard });

	$effect(() => {
		if (!open) asking = false;
	});

	/** Schließen mit Rückfrage bei ungespeicherten Eingaben; true = darf sofort schließen. */
	function mayClose() {
		if (busy) return false;
		if (!dirty) return true;
		askBack = false;
		asking = true;
		return false;
	}
	function requestClose() {
		if (mayClose()) onclose?.();
	}
	function confirmDiscard() {
		asking = false;
		if (askBack) back(true);
		else onclose?.();
	}
	async function back(confirmed = false) {
		if (backAsks && dirty && !confirmed) {
			askBack = true;
			asking = true;
			return;
		}
		await onback?.();
		await tick();
		if (!ref?.contains(document.activeElement)) ref?.focus({ preventScroll: true });
	}

	$effect(() => {
		const el = ref;
		if (el) return sheetDrag(el, () => onclose?.(), () => untrack(mayClose));
	});

	$effect(() => {
		const el = ref;
		if (!el || untrack(() => scrollTop) === undefined) return;
		el.scrollTop = untrack(() => scrollTop);
		const save = () => (scrollTop = el.scrollTop);
		el.addEventListener('scroll', save, { passive: true });
		return () => el.removeEventListener('scroll', save);
	});
	// b1 (28. 12. 2026): am Handy tritt die Seite hinter dem Sheet zurück und kommt beim Schließen wieder vor
	$effect(() => { if (open) return space.recede?.(); });
	const lead = $derived(!asking && !!onback);
</script>

<Sheet.Root {open} onOpenChange={(v) => { if (!v) onclose?.(); }}>
	<Sheet.Content
		bind:ref
		side="bottom"
		showCloseButton={false}
		onOpenAutoFocus={(e) => { e.preventDefault(); ref?.focus({ preventScroll: true }); }}
		onEscapeKeydown={(e) => { if (asking) { e.preventDefault(); asking = false; } else if (!mayClose()) e.preventDefault(); }}
		onInteractOutside={(e) => {
			if (e.target instanceof Element && e.target.closest('[data-undo-toast]')) e.preventDefault();
			else if (!mayClose()) e.preventDefault();
		}}
		tabindex={-1}
		class="bsheet {cls} max-h-[88dvh] gap-0 overflow-y-auto overscroll-contain border-0 bg-card px-5 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-2xl outline-none"
	>
		<div class="bs-grip mx-auto mb-2 h-1.5 w-10 shrink-0 rounded-full bg-(--control-border)" aria-hidden="true"></div>
		{#if lead}
			<div class="bs-lead">
				<button type="button" class="tl-textbtn bs-back" onclick={() => back()}><ChevronLeft aria-hidden="true" />Zurück</button>
			</div>
		{/if}
		<div class="flex shrink-0 items-start gap-3">
			<!-- Titel mit „ · “ (Routinenname) brechen am Punkt, nie davor oder danach (Prüfung 23. 12. 2026, S-033) -->
			<Sheet.Title class="bs-title flex-1 text-balance">{#if !asking && String(title).includes(' · ')}<Dots text={title} />{:else}{asking ? ask.title : title}{/if}</Sheet.Title>
			{#if !asking}{@render head?.()}{/if}
			{#if close && !asking}
				<button type="button" class="bs-close" aria-label="Schließen" onclick={requestClose} data-sheet-close><X aria-hidden="true" /></button>
			{/if}
		</div>
		{#if asking}
			<div class="bs-ask mt-2.5 grid gap-2.5" data-sheet-discard>
				{#if ask.text}<p class="bs-ask-text">{ask.text}</p>{/if}
				<button type="button" class="danger" onclick={confirmDiscard}>{ask.label}</button>
				<button type="button" class="secondary bs-keep" onclick={() => (asking = false)}>{WORD_KEEP_EDITING}</button>
			</div>
		{/if}
		<div class="mt-2.5 grid gap-2.5" style:display={asking ? 'none' : undefined}>{@render children?.()}</div>
	</Sheet.Content>
</Sheet.Root>

<style>
	/* Kopf nach Muster M-05: × rechts oben (44 px, wie ein Rundknopf), Zurück/Abbrechen links über dem Titel */
	.bs-close {
		flex: none; width: 44px; height: 44px; margin: -6px -4px 0 0; padding: 0; display: grid; place-items: center;
		border: 0; border-radius: 50%; background: var(--muted); color: var(--foreground);
	}
	.bs-close :global(svg) { width: 20px; height: 20px; }
	.bs-lead { display: flex; margin: -6px 0 2px -4px; }
	.bs-lead .tl-textbtn { min-height: 44px; padding: 0 4px; display: inline-flex; align-items: center; gap: 2px; }
	.bs-back :global(svg) { width: 20px; height: 20px; margin-left: -4px; }
	.bs-ask-text { margin: 0; font-size: var(--fs-lg); line-height: 1.45; }
	.bs-keep { justify-self: center; }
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
	/* b1: am Handy kippt das Sheet beim Öffnen aus der Tiefe herein, statt nur zu gleiten; ruhend ohne transform */
	@media (max-width: 639px) {
		:global(.bsheet[data-slot='sheet-content']) { transform-origin: 50% 0; overflow-x: hidden; }
		:global(.bsheet[data-slot='sheet-content'][data-starting-style]) { transform: perspective(900px) translateY(100%) rotateX(-9deg); }
	}
	/* F4 c: Hintergrund unscharf (4 px, fest, nie animiert) und abgedunkelt; ein- und ausgeblendet wird nur die Deckkraft.
	   Am Handy statt der Unschärfe die zurücktretende Seite (Revision 28. 12. 2026), außer bei reduzierter Bewegung */
	:global([data-slot='sheet-overlay']) { -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); transition: opacity 500ms var(--ease-sheet); }
	:global([data-slot='sheet-overlay'][data-starting-style]),
	:global([data-slot='sheet-overlay'][data-ending-style]) { opacity: 0; }
	@media (max-width: 639px) and (prefers-reduced-motion: no-preference) {
		:global([data-slot='sheet-overlay']) { -webkit-backdrop-filter: none; backdrop-filter: none; background-color: oklch(0 0 0 / 0.42); }
	}
	@media (min-width: 640px) {
		/* Ab 640 px schwebt das Sheet mittig über dem unteren Rand. Mit Attribut-Selektor, weil die shadcn-Klassen
		   data-[side=bottom]:inset-x-0/bottom-0 spezifischer sind als sm:-Klassen. Zentriert über `translate`,
		   damit `transform` frei bleibt für Ein-/Ausblenden und Ziehen (sheetDrag). */
		:global(.bsheet[data-slot='sheet-content'][data-side='bottom']) {
			inset: auto auto 16px var(--sheet-mid, 50%); width: min(480px, calc(100vw - 32px - var(--nav-w, 0px))); translate: -50% 0; border-radius: var(--sheet-radius);
		}
		:global(.bsheet[data-slot='sheet-content']), :global([data-slot='sheet-overlay']) { transition-duration: 200ms; }
		:global(.bsheet[data-slot='sheet-content'][data-starting-style]),
		:global(.bsheet[data-slot='sheet-content'][data-ending-style]) { transform: translateY(24px); opacity: 0; }
		:global(.bsheet[data-slot='sheet-content']) { transition-property: transform, opacity; }
	}
	/* Mit Maus gibt es nichts zu ziehen: ohne Griff */
	@media (min-width: 640px) and (hover: hover) and (pointer: fine) { .bs-grip { display: none; } }
	@media (prefers-reduced-motion: reduce) {
		:global(.bsheet[data-slot='sheet-content']) { transition: opacity 150ms ease; }
		:global(.bsheet[data-slot='sheet-content'][data-starting-style]),
		:global(.bsheet[data-slot='sheet-content'][data-ending-style]) { transform: none; opacity: 0; }
		:global([data-slot='sheet-overlay']) { transition-duration: 150ms; }
	}
</style>
