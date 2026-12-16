<script>
	// Aufwärm- oder Drop-Satz zu einer Übung hinzufügen (aus +page.svelte gelöst, Prüfung B4)
	// L-E25: „Drop-Satz“ klappt im selben Sheet auf (keine gestapelten Sheets), Gewicht vorbelegt (dropLoad, G),
	// Hauptaktion „Drop-Satz erfassen“; Ändern eines erfassten Drop-Satzes bleibt im DropSheet.
	import BottomSheet from '$lib/BottomSheet.svelte';
	import DropForm from '$lib/DropForm.svelte';
	import Plus from '@lucide/svelte/icons/plus';

	/**
	 * view: { it, opts: plusOptions(…), warm: Text der Aufwärmsätze, after: Satznummer,
	 *   drop?: { kg, reps, label, step } (aufgeklappt, siehe DropForm) }; onsavedrop({ kg, reps, failure })
	 */
	let { open = false, view = null, onwarm, ondrop, onsavedrop, onclose } = $props();
</script>

<BottomSheet {open} {onclose} title={view?.drop ? `Drop-Satz nach Satz ${view.after}` : 'Aufwärm- oder Drop-Satz'}>
	{#if view?.drop}
		<p class="mute">{view.it.name}</p>
		<DropForm view={view.drop} saveText="Drop-Satz erfassen" onsave={onsavedrop} />
		<button class="tl-textbtn mclose" onclick={onclose}>Abbrechen</button>
	{:else if view}
		{@const o = view.opts}
		<p class="mute">{view.it.name}</p>
		<div class="morelist">
			{#if o.warm}
				<button class="secondary plusopt" disabled={!o.warm.ok} onclick={onwarm}><Plus aria-hidden="true" /><span><b>Aufwärmsätze</b><small>{o.warm.ok ? view.warm : o.warm.why}</small></span></button>
			{/if}
			<button class="secondary plusopt" disabled={!o.drop.ok} onclick={ondrop}><Plus aria-hidden="true" /><span><b>Drop-Satz</b><small>{o.drop.ok ? `nach Satz ${view.after}` : o.drop.why}</small></span></button>
		</div>
		<button class="tl-textbtn mclose" onclick={onclose}>Abbrechen</button>
	{/if}
</BottomSheet>

<style>
	.morelist { display: grid; gap: 8px; }
	.morelist button { justify-content: flex-start; gap: 10px; text-align: left; }
	.morelist button :global(svg) { width: 20px; height: 20px; flex: none; color: var(--icon); }
	/* Auswahlzeile mit Untertitel (N1): --row-min-sub statt 44 px (Korrektur B2, B26) */
	.plusopt { min-height: var(--row-min-sub); padding-block: 6px; }
	.plusopt span { display: grid; gap: 1px; min-width: 0; }
	.plusopt small { font-size: var(--fs-sm); color: var(--mute); font-weight: 400; }
	/* Gesperrt: nur Titel und Icon gedimmt, der Grund bleibt voll lesbar (wie .tl-choice:disabled) */
	.plusopt:disabled { opacity: 1; cursor: not-allowed; }
	.plusopt:disabled b, .plusopt:disabled > :global(svg) { opacity: .45; }
	.mclose { justify-self: center; }
</style>
