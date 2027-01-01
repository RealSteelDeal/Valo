// Halte-Timer an Dehn-Items (L-E27): Runden aus `hold` (Sekunden), `side` (je Seite) und `sets`. Dehn-Items tragen nie
// `seconds` (alte Clients), die Haltezeit steht in `hold`. Rein, ohne Abhängigkeiten.

/** Anzahl der Runden: Sätze × (je Seite 2, sonst 1); 0 ohne Haltezeit. */
export const holdRounds = (it) => (Number(it?.hold) > 0 ? Math.max(1, Number(it.sets) || 1) * (it.side ? 2 : 1) : 0);

/** Beschriftung der Runde r (0-basiert): „Seite 1/2“ bzw. „Runde 2“; '' bei einer einzigen Runde. */
export function holdRoundLabel(it, r) {
	const total = holdRounds(it);
	if (total <= 1) return '';
	if (it.side) {
		const sets = Math.max(1, Number(it.sets) || 1);
		const side = `Seite ${(r % 2) + 1}`;
		return sets > 1 ? `${side} · Runde ${Math.floor(r / 2) + 1}` : side;
	}
	return `Runde ${r + 1}`;
}

/** Restsekunden einer laufenden Runde (aufgerundet, nie unter 0). */
export const holdLeft = (startedAt, seconds, now) => Math.max(0, Math.min(seconds, Math.ceil(seconds - (now - startedAt) / 1000)));
