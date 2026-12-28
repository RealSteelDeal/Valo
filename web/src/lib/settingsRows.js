// Stand je Zeile der Einstellungen in einem Wort (28. 12. 2026, „A: Kurze Liste“; rein). Die Seite dahinter erklärt den Rest.

export const MODE_WORD = { auto: 'Automatisch', light: 'Hell', dark: 'Dunkel' };

/** Zwei Schalter hinter einer Zeile (Tipps, Erfolge): „An“, „Aus“ oder „Teils an“. */
export const switchWord = (a, b) => (a && b ? 'An' : a || b ? 'Teils an' : 'Aus');

/** Pulsgurt und Health in der iPhone-App: was verbunden ist. */
export const pulseState = ({ belt, health }) => (belt && health ? 'An' : belt ? 'Gurt an' : health ? 'Health an' : 'Aus');

/**
 * Mitteilungen auf diesem Gerät. „Einschalten“ steht nur auf einem neuen Gerät (`fresh`, deviceSetup.js, L-Z16); wer sie
 * bewusst aus lässt, liest „Aus“ und wird nicht dauernd aufgefordert.
 */
export function notifyState({ support, perm, enabled, fresh }) {
	if (support === 'none') return 'none';
	if (support === 'install') return 'install';
	if (perm === 'denied') return 'blocked';
	return enabled ? 'on' : fresh ? 'fresh' : 'off';
}
export const NOTIFY_WORD = { none: 'Geht hier nicht', install: 'Installieren', blocked: 'Blockiert', on: 'An', fresh: 'Einschalten', off: 'Aus' };
