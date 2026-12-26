/**
 * `{@attach focusSoon}`: Fokus nach dem Einblenden auf dieses Element, z. B. den Gegenknopf einer Rückfrage. Erst im
 * nächsten Frame, weil das Sheet beim Öffnen selbst den Fokus auf den Dialog setzt.
 */
export const focusSoon = (node) => {
	const id = requestAnimationFrame(() => node.focus({ preventScroll: true }));
	return () => cancelAnimationFrame(id);
};
