import { approxMin } from './format.js';
import { routineLabel } from './routineName.js';
// Plan und Routine teilen (L-S22, Paket C3): „Als Bild“ (Karte wie beim Teilen einer Einheit, zuerst) und „Als Text“
// (zum Einfügen in Nachrichten). Inhalt nur über die Whitelist hier: Wochentage mit Uhrzeit und Routinenname, Soll,
// je Routine Blöcke mit Übungsnamen und Vorgabe (Sätze × Wdh, Minuten). Nie Gesundheitsangaben: kein Trainingsprofil
// (`coach`), keine Einschränkungen (Meiden/Klären), keine Körperdaten, keine Hinweise (freie Texte könnten sie enthalten).

import { WEEK_ORDER, dayShort, dayEntries, routineFor, isOptional } from './schedule.js';
import { activityLabel } from './cardio.js';
import { dayKey } from './phase.js';
import { CARD_W, CARD_H, wrap } from './shareCard.js';

const NBSP = ' ';
const minOf = (b) => Math.round((b.items || []).reduce((a, it) => a + (Number(it.seconds) || 0), 0) / 60) || Math.round(Number(b.minutes) || 0);

/** Vorgabe einer aufgelösten Zeile (resolveRoutine): „3 × 10–12“, „3 × 30–45 s“, „2 × 30 s halten“, „25 min“. */
function itemText(it, b) {
	if (b.type === 'cardio') return '';
	if (b.type === 'stretch') return `${it.name} ${Number(it.sets) || 1} × ${Number(it.hold) || 0}${NBSP}s${it.side ? ' je Seite' : ''}`;
	const reps = String(it.reps || '').trim();
	return `${it.name} ${Number(it.sets) || 1} × ${reps || '?'}${it.tracking === 'time' ? `${NBSP}s` : ''}`;
}
function blockLine(b) {
	if (b.type === 'cardio') {
		const act = activityLabel(b.cardio?.activity) || 'Gerät nach Wahl';
		return { name: b.name || 'Ausdauer', text: `${act} ${minOf(b)}${NBSP}min` };
	}
	const lines = (b.items || []).map((it) => itemText(it, b)).filter(Boolean);
	return { name: b.name || 'Block', text: lines.join(', '), lines };
}

/**
 * Inhalt einer Routine zum Teilen; `r` = resolveRoutine(...) bzw. gleiche Form. Liest nur Name, Art, Blöcke mit
 * Namen, Art, Cardio-Gerät und Zeilen mit Übungsname und Vorgabe.
 */
export function routineShare(r, minutes = 0) {
	return {
		kind: 'routine',
		title: routineLabel(r?.name) || 'Routine',
		eyebrow: `${r?.kind === 'ausdauer' ? 'Ausdauer' : 'Kraft'}${minutes > 0 ? ` · ca. ${approxMin(minutes)}${NBSP}min` : ''}`,
		blocks: (r?.blocks || []).map(blockLine).filter((x) => x.text)
	};
}

/**
 * Inhalt des Wochenplans: je Tag mit Eintrag Uhrzeit, Routine (über `resolve(routine)` → resolveRoutine-Form) und
 * Minuten; Ruhetage zusammengefasst (N25); Soll { kraft, zone2 }.
 */
export function weekShare({ plan = [], list = [], goal = null, resolve = () => null, minutes = () => 0 } = {}) {
	const days = [];
	const rest = [];
	for (const d of WEEK_ORDER) {
		const e = dayEntries(plan, d)[0];
		if (!e) { rest.push(dayShort(d)); continue; }
		const r = routineFor(e, list);
		const res = r ? resolve(r) : null;
		days.push({
			day: dayShort(d),
			time: /^\d{1,2}:\d{2}$/.test(String(e.time || '')) ? String(e.time).padStart(5, '0') : '',
			name: routineLabel(r?.name) || (e.kind === 'ausdauer' ? 'Ausdauer' : 'Kraft'),
			bonus: isOptional(e),
			minutes: r ? Number(minutes(r)) || 0 : 0,
			blocks: res ? routineShare(res).blocks : []
		});
	}
	const soll = goal && (goal.kraft || goal.zone2) ? `Soll: ${goal.kraft || 0}× Kraft · Ausdauer ${goal.zone2 || 0}${NBSP}min` : '';
	return { kind: 'woche', title: 'Mein Wochenplan', eyebrow: soll, days, rest: rest.length ? `Ruhetage: ${rest.join(' · ')}` : '' };
}

/** Text zum Einfügen: „Mo 16:00 Ganzkörper: Beinpresse 3 × 10–12, …“ bzw. die Routine Block für Block. */
export function shareText(c) {
	if (!c) return '';
	if (c.kind === 'routine') return [c.title, c.eyebrow, ...c.blocks.map((b) => `${b.name}: ${b.text}`)].filter(Boolean).join('\n');
	const lines = c.days.map((d) => {
		const head = `${d.day}${d.time ? ` ${d.time}` : ''} ${d.name}${d.bonus ? ' (Bonus)' : ''}`;
		const body = d.blocks.map((b) => b.text).filter(Boolean).join(', ');
		return body ? `${head}: ${body}` : head;
	});
	return [c.title, c.eyebrow, ...lines, c.rest].filter(Boolean).join('\n');
}

/** Bildbeschreibung der Vorschau. */
export const shareAlt = (c) => (c ? shareText(c).replace(/\n/g, '. ') : '');

export const planFileName = (c, now = new Date()) => `valo-${c?.kind === 'routine' ? 'routine' : 'wochenplan'}-${dayKey(now)}.png`;

const PAD = 96;

/** Lage der Texte für drawCard (shareCard.js), rein; measure(text, font) → Breite. */
export function planLayout(c, measure, fonts) {
	const inner = CARD_W - PAD * 2;
	const ops = [];
	let y = PAD + 150;
	const bottom = CARD_H - PAD;
	const text = (t, font, size, color, opts = {}) => {
		const f = `${opts.weight || 700} ${size}px ${font}`;
		const x = PAD + (opts.indent || 0);
		const lines = wrap(t, inner - (opts.indent || 0), opts.max || 1, (s) => measure(s, f));
		for (const l of lines) {
			if (y + size * 1.15 > bottom) return false;
			y += size * 1.15;
			ops.push({ t: 'text', text: l, font: f, color, x, y });
		}
		y += opts.after ?? size * 0.4;
		return true;
	};
	if (c.eyebrow) text(c.eyebrow, fonts.heading, 40, 'primary', { after: 16 });
	text(c.title, fonts.heading, 76, 'fg', { max: 2, after: 40 });
	if (c.kind === 'routine') {
		// je Übung eine Zeile, so groß, wie es auf die Karte passt (S-021); reicht es nicht, endet sie mit „+ n weitere“
		const rows = c.blocks.flatMap((b) => [{ head: true, t: b.name }, ...(b.lines?.length ? b.lines : [b.text]).map((t) => ({ t }))]);
		const need = (s) => rows.reduce((a, r) => a + s * (r.head ? 2.05 : 1.45), 0);
		const size = [44, 40, 36, 32, 28].find((s) => y + need(s) <= bottom) || 28;
		for (const [i, r] of rows.entries()) {
			const rest = rows.slice(i).filter((x) => !x.head).length;
			if (rest > 1 && y + size * 3.6 > bottom && y + rows.slice(i).reduce((a, x) => a + size * (x.head ? 2.05 : 1.45), 0) > bottom) {
				text(`+ ${rest} weitere`, fonts.sans, size, 'muted', { weight: 500 });
				break;
			}
			if (r.head) y += size * 0.5;
			if (!text(r.t, fonts.sans, r.head ? size + 4 : size, r.head ? 'fg' : 'muted', { weight: r.head ? 700 : 500, after: size * 0.3 })) break;
		}
	} else {
		for (const d of c.days) {
			const head = `${d.day}${d.time ? ` ${d.time}` : ''}  ${d.name}`;
			if (!text(head, fonts.sans, 44, 'fg', { after: 4 })) break;
			const sub = [d.minutes ? `ca. ${approxMin(d.minutes)}${NBSP}min` : '', d.bonus ? 'Bonus' : ''].filter(Boolean).join(' · ');
			if (sub && !text(sub, fonts.sans, 34, 'muted', { weight: 500, after: 24 })) break;
		}
		if (c.rest) text(c.rest, fonts.sans, 34, 'muted', { weight: 500 });
	}
	return ops;
}
