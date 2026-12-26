<!--
	Rückfrage „Trotzdem abmelden?“ (F4, accountApi.signOut): listet, was auf dem Gerät noch nicht am Server liegt
	(`devicePending`). Geteilt von den Einstellungen und dem Pflichtbildschirm /einwilligung (F6: ohne Einwilligung A
	wartet alles auf dem Gerät). `children` = zusätzlicher Hinweis (z. B. Verschlüsselung), `hint` = was vor dem Abmelden
	hilft (Vorgabe: Hochladen abwarten; ohne Einwilligung A lädt die App nichts hoch, Review F6). `after` = Handlung
	unter diesem Satz (z. B. „Verschlüsselung einrichten“). Wartet etwas auf die Verschlüsselung, muss `hint` das sagen:
	„auf Netz warten, dann abmelden“ führte dort zu Datenverlust (Prüfung 23. 12. 2026, K-002).
	Rückfrage wie ConfirmSheet (L-Z22, M-05): kein ×, „Abbrechen“ als Rahmen neben der Aktion.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';
	import { focusSoon } from './focusSoon.js';

	const UPLOAD_HINT = 'Gespeichertes lädt die App von selbst hoch, sobald Netz da ist – dann erst abmelden.';
	let { ask = null, busy = false, onconfirm, onclose, children = undefined, after = undefined, hint = UPLOAD_HINT } = $props();
	const keep = holder();
	const view = $derived(keep(ask));
	// `hint` auch als Funktion des gezeigten Stands: bleibt beim Schließen stehen, statt auf die Vorgabe zu springen
	const hintText = $derived(typeof hint === 'function' ? (view ? hint(view) || UPLOAD_HINT : UPLOAD_HINT) : hint);
</script>

<BottomSheet open={!!ask} {onclose} close={false} title="Trotzdem abmelden?">
	{#if view}
		<p>Auf diesem Gerät ist noch etwas, das nicht am Server liegt:</p>
		<ul class="unsent">
			{#if view.waiting}<li>{view.waiting === 1 ? 'eine gespeicherte Einheit' : `${view.waiting} gespeicherte Einheiten`}</li>{/if}
			{#if view.activities}<li>{view.activities === 1 ? 'eine gespeicherte Aktivität' : `${view.activities} gespeicherte Aktivitäten`}</li>{/if}
			{#if view.photos}<li>{view.photos === 1 ? 'ein Fortschrittsfoto' : `${view.photos} Fortschrittsfotos`}</li>{/if}
			{#if view.photosUnknown}<li>vielleicht Fortschrittsfotos (ließ sich gerade nicht prüfen)</li>{/if}
			{#if view.running}<li>die laufende Einheit</li>{/if}
			{#if view.unsent}<li>Änderungen an Profil, Gewicht, Notizen oder Soll</li>{/if}
			{#if view.deletes}<li>{view.deletes === 1 ? 'ein gelöschter Eintrag, der am Server noch steht' : `${view.deletes} gelöschte Einträge, die am Server noch stehen`}</li>{/if}
			{#if view.localOnly}<li>Gründe deiner Pausen (nur auf diesem Gerät, bis du die Verschlüsselung einrichtest)</li>{/if}
		</ul>
		{@render children?.(view)}
		<p>Beim Abmelden wird das gelöscht und lässt sich nicht zurückholen.{#if view.deletes}{' '}Gelöschtes bleibt dann am Server und taucht nach dem Anmelden wieder auf.{/if}{#if view.waiting || view.activities || view.photos || view.running || view.unsent || view.deletes || (view.localOnly && hintText !== UPLOAD_HINT)}{' '}{hintText}{/if}</p>
		{@render after?.(view)}
		<button class="danger" onclick={onconfirm} disabled={busy}>Abmelden und Daten löschen</button>
		<button class="secondary" {@attach focusSoon} onclick={onclose}>Abbrechen</button>
	{/if}
</BottomSheet>

<style>
	.unsent { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
</style>
