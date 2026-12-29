<!--
	Live-Aktivität der laufenden Einheit (iPhone-App, 25. 12. 2026): meldet den Zustand an das native Modul, sobald er
	sich ändert (liveActivity.js vergleicht und drosselt), und beendet die Aktivität, wenn die Einheit endet, gespeichert
	oder verworfen ist. Zeigt selbst nichts. Im Browser ohne Wirkung. `shown` ist der angefangene Schritt, auch wenn man
	gerade in einem anderen blättert; `ask` sind die Rechenhilfen der Einheit.
-->
<script>
	import { live } from './live.svelte.js';
	import { liveSubject, liveState, syncLiveActivity, liveActivitySupported, cssToHex } from './liveActivity.js';

	let { title = '', steps = [], shown = null, done = false, ask, zone = null, now = Date.now() } = $props();

	const on = liveActivitySupported();
	const subject = $derived(on && live.s ? liveSubject({ s: live.s, steps, shown, ask, now }) : null);
	const state = $derived.by(() => {
		const s = live.s;
		if (!subject || !s) return null;
		return liveState({ title, ...subject, stepCount: steps.length, clock: s.clock, rest: s.rest, done, ended: s.ended, now });
	});

	$effect(() => {
		if (!on) return;
		// die Farbe rechnet erst, wenn wirklich gesendet wird (der Effekt läuft mit der Uhr)
		syncLiveActivity(state, { session: live.s?.sid || '', zone: subject?.cardio ? zone : null, accent: () => cssToHex(getComputedStyle(document.documentElement).getPropertyValue('--primary')) });
	});
</script>
