<!--
	Punktkette „A · B · C“, die sauber umbricht (Prüfung 23. 12. 2026, Muster „Umbruch“, S-033): Jedes Glied bleibt
	zusammen und rutscht als Ganzes in die nächste Zeile; der Trennpunkt hängt nie am Zeilenende und steht nie am
	Zeilenanfang (der Punkt gehört zum folgenden Glied und liegt am Zeilenanfang im abgeschnittenen Rand; er bleibt
	als Text im Dokument, damit Vorlesen, Kopieren und Namen von Sheets „A · B“ behalten). Ist ein Glied
	allein länger als die Zeile, bricht es in sich um. `text` wird an „ · “ geteilt, `parts` nimmt die Glieder direkt.
	Blockelement: steht in einer eigenen Zeile (Titel, Unterzeile, Teaser), nicht mitten im Satz. Die Regeln stehen in
	`app.css` (`.tl-dots` …), damit Ketten mit Auszeichnung oder Knopf in einem Glied dieselben Klassen von Hand setzen
	(Körper: Teaser „Energie und Eiweiß“, Bearbeiten: „… weggelassen · Ansehen“).
-->
<script>
	let { text = '', parts = undefined, class: cls = '', ...rest } = $props();
	const list = $derived((parts ?? String(text ?? '').split(' · ')).map((p) => String(p ?? '').trim()).filter(Boolean));
</script>

<span class="tl-dots {cls}" {...rest}><span class="tl-dots-in">{#each list as p, i (`${i}:${p}`)}<span class="tl-dot">{#if i}<span class="tl-dot-sep">{' · '}</span>{/if}{p}</span>{/each}</span></span>
