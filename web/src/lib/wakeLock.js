// Bildschirm bleibt an, solange die Einheit offen ist (Screen Wake Lock; iOS ab 16.4, Home-Bildschirm-App ab 18.4).
// Der Browser gibt die Sperre beim Wechsel in den Hintergrund und bei der Bildschirmsperre selbst frei; zurück im
// Vordergrund wird sie neu angefordert (W1, 13. 12. 2026; vorher blieb der Bildschirm danach nicht mehr an).

/** Fordert die Sperre an und hält sie über Vordergrund-Wechsel; gibt eine Funktion zum Freigeben zurück. */
export function keepAwake(nav = globalThis.navigator, doc = globalThis.document) {
	if (!nav?.wakeLock?.request || !doc) return () => {};
	let lock = null;
	let stopped = false;
	let pending = false;
	const request = () => {
		// `pending`: Kommt der Vordergrund-Wechsel vor der ersten Antwort, gäbe es sonst zwei Sperren und nur eine Freigabe
		if (stopped || pending || doc.visibilityState !== 'visible' || (lock && !lock.released)) return;
		pending = true;
		nav.wakeLock.request('screen').then((w) => {
			pending = false;
			if (stopped || (lock && !lock.released)) { w.release?.()?.catch?.(() => {}); return; }
			lock = w;
		}, () => { pending = false; /* Energiesparmodus, keine Erlaubnis: ohne weiter */ });
	};
	const onVisible = () => { if (doc.visibilityState === 'visible') request(); };
	doc.addEventListener('visibilitychange', onVisible);
	request();
	return () => {
		stopped = true;
		doc.removeEventListener('visibilitychange', onVisible);
		lock?.release?.()?.catch?.(() => {});
		lock = null;
	};
}
