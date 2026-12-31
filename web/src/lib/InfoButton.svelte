<!--
	Info-Knopf „i“ statt eines sichtbaren „Warum?“ (Verschlanken N10, G). Sichtbar ein Punkt (22 px, small: 20 px)
	in --info-soft mit Rand --control-border und eigenem „i“ (Strich 3) in --info-ink, offen gefüllt --info/--on-info;
	Trefferfläche 44 × 44 (Klasse tl-info in app.css). Zugänglicher Name (Muster L-T00/M-03): title = Kurztitel, kind
	'why' (Begründung, „Warum: <Titel>“, Vorgabe) bzw. 'info' (Erklärung oder Datenschutz-Detail, „Info: <Titel>“);
	label setzt den Namen weiter direkt (ältere Aufrufer).
	Zwei Wege, eine Regel:
	- Blase (kurze Erklärung ohne Daten und Quelle, im Trainingsprofil mit Quellnamen): controls = id der Blase
	  (div.tl-bubble direkt unter der Zeile, nur gerendert, solange open), bind:open; der Knopf schaltet selbst um,
	  Escape schließt und gibt den Fokus zurück (steht die Blase in einem Sheet, bleibt es offen; liegt sie hinter
	  einem Sheet, schließt Escape das Sheet). Tippen außerhalb von Knopf und Blase schließt sie (iOS-Popover), Scrollen
	  nicht; öffnet sich eine andere Blase, schließt die erste. Erste Zeile der Blase: <b class="tl-bubble-title"> mit
	  dem Kurztitel als Frage, darunter 1–2 Sätze (bis etwa 25 Wörter, ohne Daten und Quelle).
	- In einem Sheet nur Blasen; eine Begründung mit Daten oder Quelle ersetzt den Inhalt des Sheets (WhyContent,
	  BottomSheet onback „Zurück“), nie ein zweites Sheet darüber.
	- WhySheet (Begründung mit Daten oder Quelle): onclick öffnet es, open zeigt den gefüllten Zustand, solange es offen ist.
-->
<script module>
	// Höchstens eine Blase offen: die zuletzt geöffnete schließt die vorige.
	let closeOpen = null;
</script>

<script>
	// open ohne Vorgabe: bind:open an einen noch leeren Zustand (z. B. whyOpen[key]) ist erlaubt, undefined = zu
	let { label: given = '', title = '', kind = 'why', open = $bindable(), controls, onclick, small = false, class: cls = '', ...rest } = $props();
	const label = $derived(given || (title ? `${kind === 'info' ? 'Info' : 'Warum'}: ${title}` : kind === 'info' ? 'Info' : 'Warum?'));

	let btn = $state();
	const close = () => (open = false);

	$effect(() => {
		if (!controls || !open) return;
		if (closeOpen && closeOpen !== close) closeOpen();
		closeOpen = close;
		// Tippen außerhalb schließt; über click (Bubble-Phase), damit der Tipp auf eine Aktion daneben erst wirkt und die
		// Blase danach zugeht (pointerdown verschöbe den Inhalt unter dem Finger). Der Knopf selbst schaltet um.
		const outside = (e) => {
			const t = e.target;
			if (e.detail === 0) return; // Tastatur (Enter/Leertaste) ist kein Tipp daneben; dort schließt Escape
			if (!(t instanceof Node) || btn?.contains(t) || document.getElementById(controls)?.contains(t)) return;
			open = false;
		};
		document.addEventListener('click', outside);
		// Blase am unteren Rand läge hinter Leiste bzw. Sheet-Fuß (Prüfung 23. 12. 2026, V-008/K-030): in den Blick rollen
		requestAnimationFrame(() => document.getElementById(controls)?.scrollIntoView({ block: 'nearest' }));
		return () => {
			document.removeEventListener('click', outside);
			if (closeOpen === close) closeOpen = null;
		};
	});

	function toggle(e) {
		if (onclick) onclick(e);
		else open = !open;
	}

	// Escape gehört der Blase, solange der Fokus bei Knopf oder Blase liegt bzw. kein Dialog darüber offen ist.
	// Liegt die Blase hinter einem modalen Sheet, schließt Escape das Sheet (bits-ui), nicht die verdeckte Blase.
	function mine() {
		const active = document.activeElement;
		if (btn?.contains(active) || document.getElementById(controls)?.contains(active)) return true;
		return [...document.querySelectorAll('[role="dialog"]')].every((d) => d.contains(btn));
	}

	function onkeydown(e) {
		if (e.key === 'Escape' && open && controls && mine()) {
			e.preventDefault();
			e.stopPropagation();
			open = false;
			btn?.focus();
		}
	}
</script>

<svelte:window onkeydowncapture={open && controls ? onkeydown : undefined} />

<button
	{...rest}
	bind:this={btn}
	type="button"
	class="tl-info {cls}"
	class:tl-info--sm={small}
	aria-label={label}
	aria-expanded={controls ? !!open : undefined}
	aria-controls={controls && open ? controls : undefined}
	aria-haspopup={controls ? undefined : 'dialog'}
	data-open={open || undefined}
	onclick={toggle}
>
	<span class="tl-info-dot" aria-hidden="true">
		<svg viewBox="0 0 22 22" focusable="false">
			<circle cx="11" cy="6.6" r="1.75" fill="currentColor" />
			<path d="M11 10.2V16" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none" />
		</svg>
	</span>
</button>
