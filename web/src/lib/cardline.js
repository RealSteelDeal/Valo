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
 * sonst noch hat (Konzept Einfach 3.2: Scheibenrechner bzw. „Kleinster Gewichtsschritt“ wären sonst unauffindbar); mit
 * Wdh-Ziel beim ersten Mal eine Einstiegshilfe.
 */
export function lastLabel({ last = '', tracking = 'weight_reps', plates = false, reps = '' } = {}) {
	if (last) return `zuletzt ${last}`;
	// Erstes Mal: Einstiegshilfe statt Menü-Hinweis (UX-Prüfung E16); Notiz und Schritt bleiben im Menü ⋯ (G)
	if (reps && (tracking === 'weight_reps' || tracking === 'assisted')) return `Erstes Mal: ${tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'} für ${String(reps).replace('-', '–')}\u00a0Wdh wählen`;
	if (tracking === 'weight_reps' && plates) return 'Notiz und Scheiben';
	if (tracking === 'weight_reps' || tracking === 'assisted') return 'Notiz und Gewichtsschritt';
	return 'Notiz zur Übung';
}

/**
 * Ruhige Einheit (Skizze 18. 12. 2026): unter den Kacheln nur der passende Satz vom letzten Mal statt der ganzen Reihe.
 * sets = Arbeitssätze der letzten Einheit, index = nächster Arbeitssatz heute (0-basiert), format = Satz als Text.
 * → { lead: 'Letztes Mal Satz 2:', value: '30 kg × 10' } oder null (kein solcher Satz)
 */
export function lastSetLabel({ sets = [], index = 0, format = String } = {}) {
	const x = sets[index];
	return x ? { lead: `Letztes Mal Satz ${index + 1}:`, value: format(x) } : null;
}

/**
 * Was „+“ am Satzraster anbietet (Aufwärm- und Drop-Satz), je mit Grund, wenn es gerade nicht geht. Nur bei Gewicht × Wdh
 * und Gegengewicht (sonst kein „+“). warm = Vorschläge aus warmupSets, kg = Eingabe im Gewichtsfeld, work = erfasste
 * Arbeitssätze, warmed = schon angelegte Aufwärmsätze. Ohne Vorschlag trotz ≥ 20 kg (Scheiben-Übung, gerundet auf das
 * Leergewicht) heißt der Grund nicht „ab 20 kg“, sondern „kein leichteres Gewicht möglich“.
 * → null oder { warm: { ok, why }, drop: { ok, why }, none } (warm fehlt bei Gegengewicht; none = nichts geht gerade).
 */
export function plusOptions({ tracking, warm = [], kg = 0, work = 0, warmed = 0 }) {
	if (tracking !== 'weight_reps' && tracking !== 'assisted') return null;
	const drop = work > 0 ? { ok: true, why: '' } : { ok: false, why: 'nach dem ersten Satz' };
	if (tracking === 'assisted') return { drop, none: !drop.ok };
	const why = work > 0 ? 'nur vor dem ersten Satz' : warmed > 0 ? 'schon angelegt' : warm.length ? ''
		: Number(kg) >= 20 ? 'kein leichteres Gewicht möglich' : 'ab 20\u00a0kg im Gewichtsfeld';
	return { warm: { ok: !why, why }, drop, none: !!why && !drop.ok };
}

/** Grund-Text für ein gesperrtes „+“ (alles gesperrt): „Aufwärmsätze: ab 20 kg im Gewichtsfeld. Drop-Satz: nach dem ersten Satz.“ */
export function plusWhy(opts) {
	if (!opts) return '';
	return [opts.warm && `Aufwärmsätze: ${opts.warm.why}.`, `Drop-Satz: ${opts.drop.why}.`].filter(Boolean).join(' ');
}

/**
 * Blockhinweis zerlegen: Sätze „<Übung>: 30 s je Seite.“ (Planvorschlag und Plan aktualisieren schreiben die Dosis einseitiger
 * Übungen so in den Hinweis des Blocks) gehören an die Übung, nicht an den Schritt. names = Übungsnamen des Blocks.
 * → { rest: übriger Hinweis, sides: Set der Namen mit „je Seite“ }
 */
export function blockHintParts(hint = '', names = []) {
	const sides = new Set();
	const rest = [];
	// Ohne Lookbehind teilen: WebKit kennt ihn erst ab iOS 16.4, die App läuft ab iOS 15 (Korrektur A10)
	const parts = String(hint || '').split(/\.\s+/);
	for (const sentence of parts.map((p, i) => (i < parts.length - 1 ? `${p}.` : p))) {
		const name = names.find((n) => n && sentence.startsWith(`${n}: `) && /\bje Seite\.?$/.test(sentence));
		if (name) sides.add(name);
		else if (sentence.trim()) rest.push(sentence.trim());
	}
	return { rest: rest.join(' '), sides };
}
