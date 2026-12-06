/** Runde Achsenwerte (1/2/5 × 10^n), etwa `count` Schritte von lo bis hi. */
export function niceTicks(lo, hi, count = 4) {
	if (!(hi > lo)) hi = lo + 1;
	const raw = (hi - lo) / count;
	const mag = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw);
	const start = Math.floor(lo / step) * step;
	const ticks = [];
	for (let v = start; v < hi + step * 0.999; v += step) ticks.push(Math.round(v * 1000) / 1000);
	return ticks;
}

/** Rechteck mit 4px-Rundung oben, gerade an der Grundlinie. */
export function topRounded(x, y, w, h, r = 4) {
	r = Math.min(r, h, w / 2);
	return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export const fmtNum = (n, digits = 1) => Number(n).toLocaleString('de-AT', { maximumFractionDigits: digits });
export const fmtShort = (d) => d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' });

/**
 * Rechte Kante für die Beschriftung einer Stufenlinie über Balken (rein, Korrektur B2, B36): von rechts nach links nur in
 * Bändern mit demselben Wert wie das letzte (`same`), die erste Lage, an der die Beschriftung (Breite `lw`, über der Linie
 * bei `ly`) keinen Balken schneidet. Band: { left, right, x0, x1, top } (Balken von x0 bis x1, Oberkante `top`).
 * Ohne freie Lage null (dann bleibt sie am Ende, lesbar über ihren Rand in der Kartenfarbe).
 */
export function labelSlot(bands, { lw, ly, end }) {
	for (let i = bands.length - 1; i >= 0 && bands[i].same; i--) {
		const xr = i === bands.length - 1 ? end : bands[i].right;
		const xl = xr - lw;
		if (xl < bands[0].left) break;
		if (!bands.some((b) => b.x1 > xl && b.x0 < xr && b.top < ly - 2)) return xr;
	}
	return null;
}
