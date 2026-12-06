// Übungskarte der Einheit (Verschlanken V15 b, Regel N18, G): kompakt, damit beide Übungen eines Supersatzes samt
// Satzraster im ersten Bildschirm stehen. Rein, ohne Abhängigkeiten.

/**
 * Genau eine Hinweiszeile je Karte, Vorrang (G): Reserve-Frage direkt nach einem Satz → Steigerung bzw. Rückstufung →
 * Tipp → „zuletzt …“. „Meiden“ und „Mit Behandlungsteam klären“ stehen nie hier, sondern als Markierung am Namen,
 * damit die Reserve-Frage sie nie verdrängt. → 'rir' | 'load' | 'tip' | 'last'
 */
export function cardLine({ ask = false, hint = null, tip = null } = {}) {
	if (ask) return 'rir';
	if (hint) return 'load';
	if (tip) return 'tip';
	return 'last';
}

/**
 * Nächster Satz in Supersatz-Reihenfolge (trägt „antippen“ und den betonten Rahmen): unter den offenen Übungen eines
 * Schritts die mit den wenigsten erfassten Arbeitssätzen, bei Gleichstand die erste im Plan – nach „Beinpresse ·
 * Satz 1“ ist das „Latzug · Satz 1“, danach „Beinpresse · Satz 2“. items: [{ id, sets }] in Plan-Reihenfolge (nur
 * Übungen mit Satzraster), count(item) = Zahl der erfassten Arbeitssätze. → { id, index } oder null.
 */
export function nextSet(items, count) {
	let best = null;
	for (const it of items) {
		const n = count(it);
		if (n >= it.sets) continue;
		if (!best || n < best.index) best = { id: it.id, index: n };
	}
	return best;
}

/**
 * Text der Zeile „zuletzt …“: mit Verlauf „zuletzt 20 kg × 12 · …“, ohne Verlauf nennt sie, was das Sheet dahinter
 * sonst noch hat (Konzept Einfach 3.2: Scheibenrechner bzw. „Kleinster Gewichtsschritt“ wären sonst unauffindbar).
 */
export function lastLabel({ last = '', tracking = 'weight_reps', plates = false } = {}) {
	if (last) return `zuletzt ${last}`;
	if (tracking === 'weight_reps' && plates) return 'Notiz und Scheiben';
	if (tracking === 'weight_reps' || tracking === 'assisted') return 'Notiz und Gewichtsschritt';
	return 'Notiz zur Übung';
}

/**
 * Was „+“ am Satzraster anbietet (Aufwärm- und Drop-Satz), je mit Grund, wenn es gerade nicht geht. Nur bei Gewicht × Wdh
 * und Gegengewicht (sonst kein „+“). warm = Vorschläge aus warmupSets, work = erfasste Arbeitssätze, warmed = schon
 * angelegte Aufwärmsätze. → null oder { warm: { ok, why }, drop: { ok, why } } (warm fehlt bei Gegengewicht).
 */
export function plusOptions({ tracking, warm = [], work = 0, warmed = 0 }) {
	if (tracking !== 'weight_reps' && tracking !== 'assisted') return null;
	const drop = work > 0 ? { ok: true, why: '' } : { ok: false, why: 'nach dem ersten Satz' };
	if (tracking === 'assisted') return { drop };
	const why = work > 0 ? 'nur vor dem ersten Satz' : warmed > 0 ? 'schon angelegt' : warm.length ? '' : 'ab 20 kg im Gewichtsfeld';
	return { warm: { ok: !why, why }, drop };
}
