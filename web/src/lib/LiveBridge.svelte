<!--
	Live-Aktivität der laufenden Einheit (iPhone-App, 25. 12. 2026): meldet den Zustand an das native Modul, sobald er
	sich ändert (liveActivity.js vergleicht und drosselt), und beendet die Aktivität, wenn die Einheit endet, gespeichert
	oder verworfen ist. Zeigt selbst nichts. Im Browser ohne Wirkung.
-->
<script>
	import { live } from './live.svelte.js';
	import { liveState, syncLiveActivity, liveActivitySupported, cssToHex } from './liveActivity.js';

	let { title = '', step = '', stepNo = 0, stepCount = 0, items = [], zone = null, now = Date.now() } = $props();

	const on = liveActivitySupported();

	/** Timer des Schritts: der laufende, sonst ein schon gestarteter und angehaltener. */
	function stepTimer(s) {
		let held = null;
		for (const it of items || []) {
			const t = s.timers?.[it.id];
			if (!t || s.checks?.[it.id]) continue;
			if (t.since) return { left: t.left, since: t.since, label: it.name, begun: true };
			if (!held && t.left > 0 && t.runs?.length) held = { left: t.left, since: null, label: it.name, begun: true };
		}
		return held;
	}

	const state = $derived.by(() => {
		const s = live.s;
		if (!on || !s) return null;
		return liveState({ title, step, stepNo, stepCount, clock: s.clock, rest: s.rest, timer: stepTimer(s), ended: s.ended, now });
	});

	$effect(() => {
		if (!on) return;
		// die Farbe rechnet erst, wenn wirklich gesendet wird (der Effekt läuft mit der Uhr)
		syncLiveActivity(state, { zone, accent: () => cssToHex(getComputedStyle(document.documentElement).getPropertyValue('--primary')) });
	});
</script>
