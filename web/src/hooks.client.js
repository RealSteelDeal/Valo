// Fehler beim Seitenwechsel (Redesign R7, +error.svelte): SvelteKit meldet unerwartete Fehler sonst nur als
// „Internal Error“. Die eigentliche Meldung (gekürzt, ohne Kontodaten: nur der Fehlertext) unterscheidet auf der
// Fehlerseite „ohne Netz nicht geladen“ (Seiten-Chunk) von einem echten Fehler und steht unter „Technische Details“.
export function handleError({ error, message }) {
	return { message: String(error?.message || message || 'Fehler').slice(0, 300) };
}
