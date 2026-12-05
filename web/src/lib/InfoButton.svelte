<!--
	Info-Knopf „i“ statt eines sichtbaren „Warum?“ (Verschlanken N10, G). Sichtbar ein Punkt (22 px, small: 20 px)
	in --info-soft mit Rand --control-border und eigenem „i“ (Strich 3) in --info-ink, offen gefüllt --info/--on-info;
	Trefferfläche 44 × 44 (Klasse tl-info in app.css). label = zugänglicher Name („Warum?“ bzw. „Warum: <Titel>“).
	Zwei Wege, eine Regel:
	- Blase (kurze Erklärung ohne Daten und Quelle, im Trainingsprofil mit Quellnamen): controls = id der Blase
	  (div.tl-bubble direkt unter der Zeile, nur gerendert, solange open), bind:open; der Knopf schaltet selbst um,
	  Escape schließt und gibt den Fokus zurück (steht die Blase in einem Sheet, bleibt es offen; liegt sie hinter
	  einem Sheet, schließt Escape das Sheet).
	- WhySheet (Begründung mit Daten oder Quelle): onclick öffnet es, open zeigt den gefüllten Zustand, solange es offen ist.
-->
<script>
	// open ohne Vorgabe: bind:open an einen noch leeren Zustand (z. B. whyOpen[key]) ist erlaubt, undefined = zu
	let { label = 'Warum?', open = $bindable(), controls, onclick, small = false, class: cls = '', ...rest } = $props();

	let btn = $state();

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
