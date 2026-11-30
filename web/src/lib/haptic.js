import { isNative } from './platform.js';

// Kurzes Feedback beim Abhaken und am Pausenende. App: Taptic Engine, Browser: Vibration (iOS-Safari kann das nicht).
let mod = null;
export async function haptic(kind = 'light') {
	try {
		if (globalThis.__tlHaptic) return globalThis.__tlHaptic(kind); // Test-Hook wie bei den anderen nativen Modulen
		if (isNative()) {
			mod ||= await import('@capacitor/haptics');
			if (kind === 'success') await mod.Haptics.notification({ type: mod.NotificationType.Success });
			else await mod.Haptics.impact({ style: kind === 'medium' ? mod.ImpactStyle.Medium : mod.ImpactStyle.Light });
		} else {
			navigator.vibrate?.(kind === 'success' ? [80, 60, 80] : 15);
		}
	} catch { /* ohne Feedback weiter */ }
}
