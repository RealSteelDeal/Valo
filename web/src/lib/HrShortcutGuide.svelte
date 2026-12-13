<script>
	import { SHORTCUT_NAME } from './hrImport.js';
	// Anleitung für den Kurzbefehl, gleicher Inhalt wie docs/kurzbefehl-puls.md. Aktionsnamen deutsch (Handbuch
	// iOS 26) und englisch (iOS 27); was am iPhone noch nicht ausprobiert ist, steht ausdrücklich dabei.
	let { endpoint } = $props();
</script>

<div class="guide">
	<p class="warn"><b>Noch nicht am iPhone getestet.</b> Die Schritte folgen dem Kurzbefehle-Handbuch von Apple. Ob Polar Flow die Pulswerte dicht genug nach Health schreibt und welche Felder „Health-Messungen suchen“ anbietet, zeigt erst der erste Lauf. Namen können je nach iOS-Version abweichen.</p>
	<ol>
		<li>Kurzbefehle-App → „+“. Name genau <b>{SHORTCUT_NAME}</b> (sonst findet ihn der Knopf in der App nicht).</li>
		<li><b>Text</b> / <i>Text</i>: den Import-Schlüssel einfügen. Danach <b>Variable festlegen</b> / <i>Set Variable</i> → „Schlüssel“.
			<span class="untested">Namen der Aktionen noch nicht getestet.</span>
		</li>
		<li><b>Wenn</b> / <i>If</i>: Kurzbefehl-Eingabe „hat einen Wert“.
			<ul>
				<li>Dann: <b>Wörterbuch aus Eingabe abrufen</b> / <i>Get Dictionary from Input</i>, daraus mit <b>Wörterbuchwert abrufen</b> / <i>Get Dictionary Value</i> „from“ → Variable „Von“ und „to“ → Variable „Bis“.</li>
				<li>Sonst: <b>Datum</b> / <i>Date</i> (aktuelles Datum) → „Bis“; <b>Datum anpassen</b> / <i>Adjust Date</i>: 6 Stunden abziehen → „Von“.</li>
			</ul>
			<span class="untested">„Wörterbuch aus Eingabe abrufen“ ist im Handbuch belegt, „Wenn“ und „Datum anpassen“ noch nicht getestet. Kommt „Von“ als Text an, davor <b>Daten aus Eingabe abrufen</b> / <i>Get Dates from Input</i>.</span>
		</li>
		<li><b>Health-Messungen suchen</b> / <i>Find Health Samples</i>: Typ <b>Herzfrequenz</b>, Filter „Startdatum ist zwischen Von und Bis“, falls angeboten „Quelle ist Polar Flow“, sortiert nach Startdatum (älteste zuerst), Limit 20000.
			<span class="untested">Filter mit Variablen und Filter nach Quelle noch nicht getestet. Ohne Quellfilter darf beim Training keine Apple Watch Puls aufzeichnen, sonst mischen sich die Werte.</span>
		</li>
		<li><b>Selbsttest beim ersten Lauf:</b> <b>Anzahl</b> / <i>Count</i> der Messungen, dann <b>Ergebnis anzeigen</b> / <i>Show Result</i>. Den Schritt später löschen. Je Stunde Training:
			<ul>
				<li>etwa 3600: ideal (1 Wert je Sekunde – ob Polar Flow so dicht schreibt, ist offen),</li>
				<li>ab etwa 60 (ein Wert je Minute): trägt noch, die App füllt Lücken bis 60 s mit dem letzten Wert,</li>
				<li>nur einzelne Werte: erst Zeitraum und Quellfilter aus Schritt 3 und 4 prüfen. Bleibt es dabei, schreibt Polar Flow wohl nur Mittelwerte – dann trägt dieser Weg wahrscheinlich nicht.</li>
			</ul>
			<span class="untested">Noch nicht getestet.</span>
		</li>
		<li><b>Wenn</b> Anzahl = 0: <b>Mitteilung anzeigen</b> / <i>Show Notification</i> „Keine Pulswerte gefunden – später erneut versuchen.“ und <b>Kurzbefehl stoppen</b> / <i>Stop Shortcut</i>.
			<span class="untested">Noch nicht getestet.</span>
		</li>
		<li><b>Wiederholen mit jedem</b> / <i>Repeat with Each</i> über die Messungen:
			<ul>
				<li><b>Details von Health-Messung abrufen</b> / <i>Get Details of Health Sample</i>: „Startdatum“.</li>
				<li><b>Datum formatieren</b> / <i>Format Date</i>: ISO 8601, mit Uhrzeit.</li>
				<li>Noch einmal <b>Details …</b>: „Wert“.</li>
				<li><b>Text</b>: formatiertes Datum, dann <code>;</code>, dann Wert – eine Zeile wie <code>2026-12-04T16:00:03+01:00;92</code>.</li>
			</ul>
			<span class="untested">„Wiederholen mit jedem“ ist im Handbuch belegt; welche Details eine Messung liefert, ist noch nicht getestet. Die App liest auch andere Datumsformate (z. B. „4. Dez. 2026 um 16:00:03“) und Werte mit Einheit („92 count/min“). Ohne Sekunden im Datum geht nur ein Wert je Minute.</span>
		</li>
		<li><b>Text kombinieren</b> / <i>Combine Text</i> mit <b>Neue Zeile</b> auf die Wiederholungsergebnisse.
			<span class="untested">Noch nicht getestet.</span>
		</li>
		<li><b>Inhalte von URL abrufen</b> / <i>Get Contents of URL</i>: URL <code class="url">{endpoint}</code>, Methode <b>POST</b>, Haupttext anfordern <b>JSON</b> mit den Feldern <code>v</code> (Zahl 1), <code>key</code> (Schlüssel), <code>from</code> (Von), <code>to</code> (Bis), <code>source</code> (Text „Polar Flow“), <code>data</code> (kombinierter Text). Keine eigenen Header nötig.
			<span class="untested">POST mit JSON ist im Handbuch belegt.</span>
		</li>
		<li><b>Wörterbuchwert abrufen</b> „received“ und „step“, dann <b>Mitteilung anzeigen</b> „… Pulswerte gesendet, Abstand … s“. Die Antwort enthält nur Anzahlen, nie Pulswerte.
			<span class="untested">Noch nicht getestet.</span>
		</li>
	</ol>
	<p>Erster Lauf: Kurzbefehle fragt nach Zugriff auf Health und aufs Netz – „Immer erlauben“. Bricht er bei vielen Werten ab: Einstellungen → Kurzbefehle → Erweitert → „Teilen großer Datenmengen erlauben“. Erst mit 3–5 Minuten Daten testen, dann mit einer ganzen Einheit.</p>
	<p><b>Starten:</b> über „Puls aus Apple Health holen“ in der Zusammenfassung oder beim Bearbeiten der Einheit (nimmt deren Zeitraum mit), sonst in der Kurzbefehle-App oder im Widget (dann die letzten 6 Stunden). Ob der Knopf aus der installierten Web-App heraus funktioniert, ist noch nicht getestet. Kommt nichts an: Vielleicht hat Polar Flow noch nicht an Health übergeben (wann das passiert, ist noch nicht getestet) – später erneut starten und beim ersten Lauf den Selbsttest prüfen. Doppelte Läufe schaden nicht.</p>
	<p><b>Automation (optional, erst wenn der manuelle Weg läuft):</b> Auslöser „App → Polar Flow → Wird geschlossen“ (nur im Handbuch für iOS 26 belegt, noch nicht getestet). Sie läuft auch beim kurzen Wechseln aus Polar Flow und findet bei gesperrtem iPhone nichts – das schadet nicht, kostet aber Läufe. Automationen gelten nur auf einem Gerät.</p>
	<p><b>Schlüssel:</b> steht im Kurzbefehl im Klartext. Den Kurzbefehl nie mit eingetragenem Schlüssel teilen; wer ihn hat, kann Pulswerte in dein Konto schicken, aber nichts lesen. Im Zweifel hier widerrufen.</p>
</div>

<style>
	.guide { display: grid; gap: 10px; font-size: var(--fs-md); line-height: 1.45; }
	.guide p { margin: 0; }
	.guide ol { margin: 0; padding-left: 22px; display: grid; gap: 8px; }
	.guide ul { margin: 4px 0 0; padding-left: 18px; display: grid; gap: 3px; }
	.guide i { color: var(--mute); }
	.warn { background: var(--soft); border-radius: var(--radius-control); padding: 8px 10px; }
	.untested { display: block; margin-top: 3px; font-size: var(--fs-sm); color: var(--mute); }
	code { font-size: var(--fs-sm); overflow-wrap: anywhere; }
</style>
