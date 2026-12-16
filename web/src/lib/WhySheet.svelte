<!--
	Begründung (Info-Knopf „Warum: …“) zu einem Hinweis oder Tipp: was die App sieht (data.lines, data.note) und die Grundlage (Quellen mit
	Evidenzart und Link, Setzungen der App ausdrücklich ohne Beleg; Prüfstand wie „nur Zusammenfassung geprüft“ aus sources.js). Bei Tipps (onok/onnever) „Verstanden“ und
	„Nicht mehr zeigen“, bei „Plan aktualisieren“ mit eigenen Beschriftungen („Nicht jetzt“ / „Nicht mehr vorschlagen“). Kein Autofokus. Ausgang
	nur das × im Kopf (Muster M-05 d), kein „Fertig“; „Verstanden“ ist eine Aktion (der Tipp ruht danach), kein Ausgang.
	Inhalt in WhyContent.svelte (dort auch für die Begründung im selben Sheet).
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';
	import WhyContent from './WhyContent.svelte';

	// lead: den Text des Hinweises oben noch einmal ganz zeigen (Tipp-Zeile der Übungskarte kürzt ihn auf zwei Zeilen)
	let { item = null, onclose, onok = null, onnever = null, okLabel = 'Verstanden', neverLabel = 'Nicht mehr zeigen', lead = false } = $props();
	const keepLead = holder();
	const showLead = $derived(keepLead(item ? lead : null));
	const keep = holder();
	const view = $derived(keep(item));
	// Aktionen und Beschriftungen gehören zum Inhalt: beim Ausblenden (item = null) bleibt der Fuß stehen, auch wenn
	// die Seite sie am Live-Wert festmacht (sonst wechselt der gerade angetippte Knopf sichtbar seine Beschriftung)
	const keepActs = holder();
	const acts = $derived(keepActs(item ? { onok, onnever, okLabel, neverLabel } : null));
</script>

<BottomSheet open={!!item} {onclose} title={view?.title || ''}>
	<WhyContent {view} lead={showLead} {acts} />
</BottomSheet>
