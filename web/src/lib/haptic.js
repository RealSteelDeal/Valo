import { isNative } from './platform.js';

// Kurzes Feedback beim Abhaken und am Pausenende. App: Taptic Engine, Browser: Vibration. iOS-Safari kennt keine
// Vibration, gibt aber beim Umschalten eines Schalters (`<input type=checkbox switch>`, ab iOS 18) selbst einen
// Tick (W1, 13. 12. 2026): ein unsichtbarer Schalter wird kurz angelegt und über sein Label umgeschaltet. Das
// wirkt nur innerhalb einer Berührung; am Pausenende ohne Tipp bleibt es still (dann meldet sich der Ton).
let mod = null;

/** Schalter-Tick (iOS 18+); andere Browser ignorieren das Attribut `switch` folgenlos. */
export function switchTick(doc = globalThis.document) {
	if (!doc?.body) return false;
	const label = doc.createElement('label');
	const input = doc.createElement('input');
	input.type = 'checkbox';
	input.setAttribute('switch', '');
	input.tabIndex = -1;
	label.setAttribute('aria-hidden', 'true');
	label.dataset.haptic = '';
	label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
	label.append(input);
	const focused = doc.activeElement;
	doc.body.append(label);
	try { label.click(); } finally {
		label.remove();
		// Fokus bleibt, wo er war (Sheets halten ihn, Screenreader sollen nicht springen)
		if (focused && focused !== doc.activeElement && focused.isConnected) focused.focus?.({ preventScroll: true });
	}
	return true;
}

export async function haptic(kind = 'light') {
	try {
		if (globalThis.__tlHaptic) return globalThis.__tlHaptic(kind); // Test-Hook wie bei den anderen nativen Modulen
		if (isNative()) {
			mod ||= await import('@capacitor/haptics');
			if (kind === 'success') await mod.Haptics.notification({ type: mod.NotificationType.Success });
			else await mod.Haptics.impact({ style: kind === 'medium' ? mod.ImpactStyle.Medium : mod.ImpactStyle.Light });
		} else if (typeof globalThis.navigator?.vibrate === 'function') {
			navigator.vibrate(kind === 'success' ? [80, 60, 80] : 15);
		} else {
			switchTick();
		}
	} catch { /* ohne Feedback weiter */ }
}
