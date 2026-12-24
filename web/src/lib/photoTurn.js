// Wechsel der Stockfotos (Wunsch Lukas 19. 12. 2026): nach jeder gespeicherten Einheit das nächste Foto, Ausdauer passend
// zum Gerät. Klein und ohne Fotodaten, damit Start und Einheit es sofort lesen (die Fotodaten lädt stockPhotos.js nach).
export const PHOTO_TURN = 'tl-photo-turn';
const CARDIO_LAST = 'tl-cardio-last';

/** Zähler der gespeicherten Einheiten auf diesem Gerät (Gerätedaten); bestimmt, welches Foto dran ist. */
export function photoTurn() {
	try {
		const n = Number(localStorage.getItem(PHOTO_TURN));
		return Number.isInteger(n) && n >= 0 ? n : 0;
	} catch {
		return 0;
	}
}

/** Nach dem Speichern einer Einheit: das nächste Foto ist dran. */
export function nextPhotoTurn() {
	try { localStorage.setItem(PHOTO_TURN, String((photoTurn() + 1) % 1_000_000)); } catch { /* voll: Foto bleibt */ }
}

/** Zuletzt gewählte Geräte { cardio, warm } wie in der Einheit (`tl-cardio-last`); {} ohne Eintrag. */
export function cardioLast() {
	try {
		return JSON.parse(localStorage.getItem(CARDIO_LAST)) || {};
	} catch {
		return {};
	}
}

/** Gerät für die Fotowahl: beide Laufband-Arten zeigen dieselben Fotos. */
export const photoDevice = (device) => (String(device || '').startsWith('laufband') ? 'laufband' : String(device || ''));

/**
 * Geplantes Gerät einer Routine: der erste Ausdauer-Hauptteil (sonst der erste Cardio-Block); „zuletzt gewählt“ ('')
 * liest das zuletzt gewählte Gerät wie die Einheit (`tl-cardio-last`).
 */
export function plannedDevice(blocks) {
	const cardio = (blocks || []).filter((b) => b?.cardio);
	const b = cardio.find((x) => x.cardio.role === 'main') || cardio[0];
	if (!b) return '';
	if (b.cardio.activity) return photoDevice(b.cardio.activity);
	const last = cardioLast();
	return photoDevice(b.cardio.role === 'main' ? last.cardio : last.warm);
}
