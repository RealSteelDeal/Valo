// Umsortieren per Ziehen oder Tastatur: reine Rechnungen, die Oberfläche setzt transform direkt.

/** Neue Liste mit dem Element von `from` an Position `to`. */
export function move(list, from, to) {
	if (from === to || from < 0 || from >= list.length) return list;
	const out = [...list];
	const [x] = out.splice(from, 1);
	out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
	return out;
}

/**
 * Zielposition der gezogenen Zeile: Anzahl der übrigen Zeilen, deren Mitte über `y` (Mitte der
 * gezogenen Zeile) liegt. `rects` sind die Ausgangslagen aller Zeilen ({ top, height }), `from` die
 * gezogene.
 */
export function targetIndex(y, rects, from) {
	let n = 0;
	rects.forEach((r, i) => {
		if (i !== from && r.top + r.height / 2 < y) n++;
	});
	return n;
}

/** Versatz einer anderen Zeile `i`, während `from` über `to` schwebt: sie weicht um `size` aus. */
export function shiftOf(i, from, to, size) {
	if (i === from) return 0;
	if (from < to && i > from && i <= to) return -size;
	if (to < from && i >= to && i < from) return size;
	return 0;
}

/** Autoscroll am Rand: px je Frame (negativ = nach oben), wächst zum Rand hin bis `max`. */
export function autoScroll(y, top, bottom, { edge = 56, max = 12 } = {}) {
	if (y < top + edge) return -Math.round(max * Math.min(1, (top + edge - y) / edge));
	if (y > bottom - edge) return Math.round(max * Math.min(1, (y - (bottom - edge)) / edge));
	return 0;
}

/** Tastatur: Pfeiltasten verschieben um eine Position, an den Enden bleibt es stehen. */
export function keyTarget(index, key, length) {
	if (key === 'ArrowUp') return Math.max(0, index - 1);
	if (key === 'ArrowDown') return Math.min(length - 1, index + 1);
	if (key === 'Home') return 0;
	if (key === 'End') return length - 1;
	return index;
}
