<script>
	import Disclosure from '$lib/Disclosure.svelte';
	import CiteText from '$lib/CiteText.svelte';
	import { useBody } from './context.js';

	// „Wie wird gerechnet?“: Formeln, Grenzen und Quellen der Körper-Seite.
	const bd = useBody();
	const bmiV = $derived(bd.bmiV);
</script>

<Disclosure class="info" summary="Wie wird gerechnet?" style="--dc-size: var(--fs-base)">
	<ul class="method">
		<li><b>Ø 7 Tage:</b> je Eintrag der Durchschnitt aller Einträge der 7 Tage bis zu diesem Tag. Glättet Schwankungen von Tag zu Tag.</li>
		<li><b>Tempo und Prognose:</b> Ausgleichsgerade durch die Einträge der letzten 4 Wochen (ab 14 Tagen Abstand und 4 Einträgen). Die Prognose teilt den Rest bis zum Ziel durch dieses Tempo – nur, wenn es in die richtige Richtung geht. Eine Schätzung, keine Zusage.</li>
		<li><b>Zwischenziele</b> liegen alle 2&nbsp;kg zwischen deinem Gewicht beim Festlegen des Ziels (Ø 7 Tage) und dem Ziel, mit mindestens 1&nbsp;kg Abstand zu beiden. Erreicht ist eines, sobald Ø 7 Tage es erreicht – einzelne Tage zählen nicht, weil Wasser und Mahlzeiten das Gewicht schwanken lassen. Einmal erreicht, bleibt es erreicht. Die Schritte legt die App fest; sie sind keine Empfehlung zum Tempo.</li>
		<li><b>BMI</b> = Gewicht ÷ Größe² (WHO-Faktenblatt „Obesity and overweight“). Einordnung nach der Leitlinie NICE NG246, Empfehlung 1.9.10: 18,5–24,9 gesundes Gewicht, 25–29,9 Übergewicht, 30–34,9 / 35–39,9 / ab 40 Adipositas Grad 1 / 2 / 3. Für Menschen südasiatischer, chinesischer, anderer asiatischer, nahöstlicher, schwarzafrikanischer oder afrokaribischer Herkunft gelten niedrigere Schwellen: Übergewicht 23–27,4, Adipositas ab 27,5 (1.9.11). Mit viel Muskelmasse (1.9.12) und ab 65 Jahren (1.9.13) ist der BMI nur mit Vorsicht zu deuten.</li>
		<li><b>Taille/Größe</b> nach NICE NG246, Empfehlung 1.9.14: 0,4–0,49 kein erhöhtes Gesundheitsrisiko, 0,5–0,59 erhöhtes, ab 0,6 weiter erhöhtes Risiko. Gilt bei einem BMI unter 35, für alle Geschlechter und Herkünfte, auch bei viel Muskelmasse.{#if bmiV != null && bmiV >= 35}{' '}Bei deinem BMI gilt diese Einordnung laut Leitlinie nicht.{/if}</li>
		<li><b>Taille messen</b> (NICE NG246, Box 1): unterste Rippe und Oberkante des Beckens ertasten, Maßband in der Mitte dazwischen anlegen (knapp über dem Bauchnabel), normal ausatmen, dann messen.</li>
		<li><b>Körperfett</b> trägst du aus deiner Waage oder Messung ein; die App rechnet damit noch nicht.</li>
		<li><b>Eigene Messwerte</b> zeigt die App nur an, sie rechnet nichts daraus. Der Bereich beim Anlegen schützt vor Tippfehlern. Ausgeblendete Werte (auch Standardwerte wie die Taille) bleiben gespeichert und zählen weiter, z.&nbsp;B. die Taille für Taille/Größe.</li>
		<li>Das neueste Gewicht gilt auch für Grundumsatz und Kalorien; Gewicht und Körperfett stehen danach auch im Körperprofil.</li>
		<li><b>Energie, Alltag ohne Einheiten:</b> Grundumsatz nach Schofield × 1,40–1,53 (FAO/WHO/UNU 2004), gleiche Zahl wie im Körperprofil.</li>
		<li><b>Energie, Einheiten und Aktivitäten:</b> aktive kcal aller Einheiten und sonstigen Aktivitäten der letzten 7 Tage (heute eingeschlossen) nach dem Compendium 2024, geteilt durch 7, auf 10 gerundet. Das Wochenmittel ist von der App festgelegt.</li>
	</ul>
	<CiteText text="Eiweiß: 1,4–2,0 g je kg Körpergewicht und Tag [58], auf 5 g gerundet; über etwa 1,6 g je kg kein weiterer Zuwachs an fettfreier Masse [57]. Ab einem BMI von 30 rechnet die App nicht in Gramm, weil die Quelle dazu nichts sagt (von der App festgelegt)." />
</Disclosure>

<style>
	.method { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.method b { color: var(--foreground); }
</style>
