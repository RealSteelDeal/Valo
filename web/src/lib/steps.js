// Fokus-Ansicht der Einheit: Der Plan wird in Schritte zerlegt, die einzeln angezeigt werden.
// Ein Supersatz (gleiche Gruppe im Block) ist ein Schritt, eine Checkliste oder ein Dehnblock (Haken)
// ist ein Schritt, jeder Timer (Cardio-Block) und jede Einzelübung ist ein eigener Schritt.

export function buildSteps(blocks) {
	const steps = [];
	for (const b of blocks) {
		const base = { blockId: b.id, blockName: b.name, blockType: b.type || '', optional: !!b.optional, minutes: b.minutes, hint: b.hint || '' };
		let checks = null;
		for (const it of b.items) {
			const prev = steps.at(-1);
			if (it.type === 'check') {
				if (!checks) steps.push((checks = { ...base, id: `${b.id}:check`, kind: 'check', items: [] }));
				checks.items.push(it);
			} else if (it.type === 'sets' && it.group && prev?.blockId === b.id && prev.kind === 'sets' && prev.group === it.group) {
				prev.items.push(it);
			} else {
				steps.push({ ...base, id: `${b.id}:${it.id}`, kind: it.type, group: it.type === 'sets' ? it.group || '' : '', items: [it] });
			}
		}
	}
	// Ein Buchstabe mit nur einer Übung ist kein Supersatz (UX-Prüfung E12/S13)
	for (const st of steps) if (st.group && st.items.length < 2) st.group = '';
	return steps;
}

/** Erster Schritt mit offener Übung; alles erledigt: der letzte. */
export function firstOpenStep(steps, isDone) {
	const i = steps.findIndex((st) => st.items.some((it) => !isDone(it)));
	return i < 0 ? Math.max(0, steps.length - 1) : i;
}

/** Kurzname eines Schritts für Navigation und Übersicht. */
export const stepTitle = (st) =>
	st.kind === 'check' ? st.blockName : st.kind === 'timer' ? st.blockName : st.items.map((it) => it.name.split(',')[0]).join(' + ');

// Übergang nach einem fertigen Schritt („Pause · gleich: …“), Gestaltungsentscheidung (G). Dieselben Werte
// rechnet die Zeitschätzung (routine.js) ein, damit „ca. X min“ und die Einheit zusammenpassen.
export const TRANSITION_SEC = 60; // (G) nächste Übung im selben Block, wenn die Übung selbst keine Pause hat
export const BLOCK_CHANGE_SEC = 90; // (G) zum nächsten Block: Gerät wechseln, einstellen, trinken

/** Sekunden der Übergangs-Pause von `st` nach `next`: Pause der Übung, im selben Block sonst 60 s, zum nächsten Block mindestens 90 s. */
export function transitionSeconds(st, next) {
	const rest = Math.max(0, ...st.items.map((it) => Number(it.rest) || 0));
	return next.blockId === st.blockId ? rest || TRANSITION_SEC : Math.max(rest, BLOCK_CHANGE_SEC);
}

/** Aufwärmen (Timer mit Rolle warm): kommt nach dem Ausdauer-Teil nicht wieder (L-E20). */
const warmStep = (st) => st.kind === 'timer' && st.items.every((it) => (it.cardio?.role || (it.block === 'warm' ? 'warm' : 'main')) === 'warm');

/**
 * Nächster Schritt mit offener Übung nach `i` (sonst der erste offene davor); -1, wenn alles erledigt ist.
 * Zurückgestellte Schritte („Später“, Muster M-09) kommen am Ende wieder; ein offenes Aufwärmen davor nicht, es gilt
 * als „nicht gemacht“ (L-E20, Ausnahme nur für die Rolle Aufwärmen).
 */
export function nextOpenStep(steps, i, isDone) {
	const open = (st) => st.items.some((it) => !isDone(it));
	const after = steps.findIndex((st, j) => j > i && open(st));
	return after >= 0 ? after : steps.findIndex((st, j) => j !== i && j < i && open(st) && !warmStep(st));
}

/**
 * Übung nach einer Satzpause: im Supersatz die nächste offene der Gruppe, eine Einzelübung (ohne Gruppe) mit offenen
 * Sätzen bleibt selbst dran (Korrektur A16), sonst die nächste offene danach bzw. die erste offene.
 */
export function nextAfterRest(items, it, isDone) {
	if (!it.group && !isDone(it)) return it;
	const open = items.filter((x) => !isDone(x));
	return open.find((x) => x.block === it.block && x.group && x.group === it.group) || open.find((x) => items.indexOf(x) > items.indexOf(it)) || open[0] || null;
}

/**
 * Satzpause nach einem erfassten Satz (`logged` = Arbeitssätze des Items danach): nur am Item mit der Pause der Gruppe,
 * solange es selbst oder ein Partner im Supersatz noch Sätze offen hat. Sonst fehlte bei ungleicher Satzzahl die Pause
 * vor der letzten Runde des Partners (Korrektur A19; `runSeconds` rechnet sie mit).
 */
export function restDue(items, it, logged, isDone) {
	if (!it.rest) return false;
	if (logged < it.sets) return true;
	return !!it.group && items.some((x) => x !== it && x.block === it.block && x.group === it.group && !isDone(x));
}

/** „45 s“, „90 s“, „2 min“, „2:30 min“ */
export function pauseLabel(sec) {
	sec = Math.max(0, Math.round(Number(sec) || 0));
	if (sec < 120) return `${sec}\u00a0s`;
	return sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}\u00a0min` : `${sec / 60}\u00a0min`;
}

/** Bereichsname über dem Titel nur, wenn er nicht schon im Titel steht (Timer und Checklisten heißen wie ihr Block). */
export const crumbName = (st, title) => (st.blockName && !String(title).startsWith(st.blockName) ? st.blockName : '');

// Füllwörter tragen keinen Inhalt: „Nur die Beine bewegen“ und „Nur die Arme bewegen“ sagen Verschiedenes.
const FILLER = new Set(
	'und oder aber die der das den dem des ein eine einen einem einer eines mit nur bis zur zum zu auf aus bei von vom für '
		.concat('nach über unter vor ohne gegen durch nicht noch auch dann etwa sehr ganz immer wie als ist sind wird es sie du dich dir sich dein deine')
		.split(' ')
);
const hintWords = (t) =>
	new Set(String(t || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !FILLER.has(w)));
/**
 * Checkliste (Korrektur B2, B25): beginnt der Übungshinweis mit derselben Dosis wie die Planzeile („1 × 15 je Seite,
 * Kabel …“ unter „1 × 15“), steht die Dosis nur einmal: „je Seite“ wandert an die Planzeile (`side`), der Hinweis
 * beginnt mit dem Rest. Sonst bleibt der Hinweis unverändert. Rein.
 */
export function dosedHint(dose, hint) {
	const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
	const d = norm(dose), h = norm(hint);
	if (!d || !h) return { side: false, hint: hint || '' };
	const esc = d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const m = h.match(new RegExp(`^${esc}( je Seite)?(?=$|[\\s,;:])[\\s,;:]*`));
	if (!m) return { side: false, hint };
	const rest = h.slice(m[0].length);
	return { side: !!m[1], hint: rest ? rest[0].toUpperCase() + rest.slice(1) : '' };
}

/**
 * Übungshinweis fast gleich dem Blockhinweis (G: nur Inhaltswörter ab 3 Zeichen ohne Füllwörter zählen; mindestens 2 davon,
 * bei einem Hinweis aus einem Inhaltswort dieses, und 60 % seiner Inhaltswörter stehen schon im Blockhinweis),
 * z. B. „Aufwärmen, Puls langsam hochfahren“ unter „Puls langsam hochfahren, locker bleiben.“ Dann zeigt die Einheit nur den
 * Blockhinweis; der gehört zur Routine und erscheint immer.
 */
export function sameHint(blockHint, itemHint) {
	const a = hintWords(blockHint), b = hintWords(itemHint);
	if (!a.size || !b.size) return false;
	const hit = [...b].filter((w) => a.has(w)).length;
	return hit >= Math.min(2, b.size) && hit / b.size >= 0.6;
}
