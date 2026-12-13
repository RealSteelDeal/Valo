// Tastatur für Auswahlgruppen (Prüfung B2, 13. 12. 2026; ARIA-Muster „Radio Group“): ein Tab-Stopp je Gruppe (der
// gewählte, sonst der erste), Pfeiltasten wechseln, Pos1/Ende springen. `follow` (Vorgabe): die Wahl folgt dem Fokus;
// `follow: false` für Gruppen, deren Wahl sofort etwas speichert (Wochenplan) – dort wählen Leertaste bzw. Eingabe.
// Segment und ThemePicker bringen das selbst mit.

const KEYS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Radios der Gruppe (ohne verschachtelte Gruppen und ohne gesperrte), in Reihenfolge. */
export function radiosOf(node) {
	return [...node.querySelectorAll('[role="radio"]')].filter((r) => !r.disabled && r.getAttribute('aria-disabled') !== 'true' && r.closest('[role="radiogroup"]') === node);
}

/** Ziel eines Tastendrucks: Index des nächsten Radios oder -1 (keine Taste der Gruppe). */
export function nextIndex(key, i, n) {
	if (!n) return -1;
	if (key === 'Home') return 0;
	if (key === 'End') return n - 1;
	const step = KEYS[key];
	return step ? (i + step + n) % n : -1;
}

/** Svelte-Action: `<div role="radiogroup" use:radioGroup>` bzw. `use:radioGroup={{ follow: false }}`. */
export function radioGroup(node, opts = {}) {
	let follow = opts?.follow !== false;
	const sync = () => {
		const list = radiosOf(node);
		const cur = list.find((r) => r.getAttribute('aria-checked') === 'true') || list[0];
		for (const r of list) if (r.tabIndex !== (r === cur ? 0 : -1)) r.tabIndex = r === cur ? 0 : -1;
	};
	const onKey = (e) => {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const list = radiosOf(node);
		const i = list.indexOf(e.target.closest?.('[role="radio"]'));
		if (i < 0) return;
		const j = nextIndex(e.key, i, list.length);
		if (j < 0) return;
		e.preventDefault();
		list[j].focus();
		if (follow && list[j].getAttribute('aria-checked') !== 'true') list[j].click();
		else if (!follow) for (const r of list) r.tabIndex = r === list[j] ? 0 : -1;
	};
	sync();
	const mo = new MutationObserver(sync);
	mo.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'disabled', 'aria-disabled'] });
	node.addEventListener('keydown', onKey);
	return {
		update(next) {
			follow = next?.follow !== false;
		},
		destroy() {
			mo.disconnect();
			node.removeEventListener('keydown', onKey);
		}
	};
}
