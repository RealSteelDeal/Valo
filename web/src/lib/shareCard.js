// Teilkarte einer Einheit bzw. eines Bestwerts (Paket 5+6, P56-2, Konzept docs/konzepte/extras-p56.md 3.4): rein bis
// auf `drawCard` (Canvas) und `renderCard` (Schriften, Farben aus den Tokens). Inhalt nur über eine Whitelist: Datum,
// Art, optional Routinenname, Dauer, Zahl der Arbeitssätze, Ausdauer-Minuten und ein Bestwert. Nie Puls, kcal,
// Schulterwert, Anstrengung, RIR, Körper- oder Profildaten, Notizen, Kürzung, Uhrzeit oder Kontodaten (E15, E16).
// Nichts wird gespeichert oder gesendet; das Bild verlässt das Gerät nur über das System-Teilen der Person.

import { serverDate } from './dates.js';
import { dayKey } from './phase.js';
import { numDe } from './num.js';
import { routineLabel } from './routineName.js';

export const CARD_W = 1080;
export const CARD_H = 1350;
const NB = ' ';
const WEEKDAYS = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];

const num = numDe;
const kgText = (v) => `${num(v)}${NB}kg`;

/** „Fr., 4.12.2026“ (Ortszeit, ohne Uhrzeit, G). */
export function cardDate(iso) {
	const d = serverDate(iso);
	if (Number.isNaN(d.getTime())) return '';
	return `${WEEKDAYS[d.getDay()]}${NB}${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

/** Bestwerte, die auf eine Karte dürfen: nur echte Steigerungen, nie „Zum ersten Mal“. */
export const shareableRecords = (records = []) => (records || []).filter((r) => r && ['kg', 'reps', 'time'].includes(r.type));

/** Wert eines Bestwerts nach Erfassungsart: „80 kg × 8“, „8 Wdh mit 20 kg Gegengewicht“, „16 Wdh“, „50 s mit 5 kg“. */
export function recordValueText(r) {
	const t = r.tracking || 'weight_reps';
	if (r.type === 'time' || t === 'time') return `${r.seconds}${NB}s${r.kg ? ` mit ${kgText(r.kg)}` : ''}`;
	if (t === 'assisted') return r.kg ? `${r.reps}${NB}Wdh mit ${kgText(r.kg)} Gegengewicht` : `${r.reps}${NB}Wdh`;
	if (t === 'bodyweight' || !r.kg) return `${r.reps}${NB}Wdh`;
	return `${kgText(r.kg)}${NB}×${NB}${r.reps}`;
}

/** Vergleich: „vorher 77,5 kg“, „vorher 8 Wdh“, „vorher 25 kg Gegengewicht“, „vorher 45 s“. */
export function recordPrevText(r) {
	const t = r.tracking || 'weight_reps';
	if (r.type === 'time') return `vorher ${r.prevSeconds}${NB}s`;
	if (r.type === 'kg') return t === 'assisted' ? `vorher ${kgText(r.prevKg)} Gegengewicht` : `vorher ${kgText(r.prevKg)}`;
	if (r.type === 'reps') return `vorher ${r.prevReps}${NB}Wdh`;
	return '';
}

export const SHARE_DEFAULTS = { name: true, stats: true, ausdauer: true, record: true };

/**
 * Inhalt der Karte (Whitelist): `kind` 'einheit' | 'bestwert'. data: { started, kind, name, duration_min, sets, zone2,
 * records } – alles andere im Objekt wird nicht gelesen. `record` = Index in `shareableRecords(records)`.
 * → { kind, date, art, title, stats: [{ value, unit }], record: { name, value, prev } | null, eyebrow }
 */
export function shareContent(kind, data = {}, opts = {}) {
	const o = { ...SHARE_DEFAULTS, ...opts };
	const recs = shareableRecords(data.records);
	const r = recs[Math.min(Math.max(0, Number(o.recordIndex) || 0), Math.max(0, recs.length - 1))] || null;
	const date = cardDate(data.started);
	const art = data.kind === 'ausdauer' ? 'Ausdauer' : 'Kraft';
	const rec = r ? { name: String(r.name || ''), value: recordValueText(r), prev: recordPrevText(r) } : null;
	if (kind === 'bestwert' && rec) return { kind, date, art, eyebrow: 'Neuer Bestwert', title: rec.name, stats: [], record: rec };
	const stats = [];
	if (o.stats) {
		const min = Math.round(Number(data.duration_min) || 0);
		if (min > 0) stats.push({ value: String(min), unit: 'min' });
		const sets = Math.round(Number(data.sets) || 0);
		if (sets > 0) stats.push({ value: String(sets), unit: sets === 1 ? 'Satz' : 'Sätze' });
	}
	const z = Math.round(Number(data.zone2) || 0);
	if (o.ausdauer && z > 0) stats.push({ value: String(z), unit: 'min Ausdauer' });
	return {
		kind: 'einheit', date, art, eyebrow: art,
		title: o.name ? routineLabel(String(data.name || '').trim()) : '',
		stats,
		record: o.record && rec ? rec : null
	};
}

/** Alt-Text in Lesereihenfolge. */
export function altText(c) {
	const parts = [c.date, c.eyebrow, c.title];
	if (c.kind === 'bestwert') parts.push(c.record?.value, c.record?.prev);
	else {
		parts.push(...c.stats.map((s) => `${s.value} ${s.unit}`));
		if (c.record) parts.push(`Neuer Bestwert: ${c.record.name} ${c.record.value}`);
	}
	return parts.filter(Boolean).join(' · ').replace(/ /g, ' ');
}

/** valo-einheit-2026-12-04.png bzw. valo-bestwert-… (Kalendertag in Ortszeit, ohne Namen). */
export function fileName(kind, started) {
	const d = serverDate(started);
	return `valo-${kind === 'bestwert' ? 'bestwert' : 'einheit'}-${dayKey(Number.isNaN(d.getTime()) ? new Date() : d)}.png`;
}

/**
 * Zeilen umbrechen: höchstens `max` Zeilen, sonst die letzte mit „…“; ein Wort ohne Leerzeichen wird zeichenweise
 * geteilt. measure(text) → Breite in px.
 */
export function wrap(text, width, max, measure) {
	const words = String(text || '').split(/\s+/).filter(Boolean);
	const lines = [];
	let cur = '';
	const push = (w) => {
		if (!cur) { cur = w; return; }
		if (measure(`${cur} ${w}`) <= width) cur = `${cur} ${w}`;
		else { lines.push(cur); cur = w; }
	};
	for (let w of words) {
		while (measure(w) > width) {
			let i = w.length - 1;
			while (i > 1 && measure(w.slice(0, i)) > width) i--;
			if (cur) { lines.push(cur); cur = ''; }
			lines.push(w.slice(0, i));
			w = w.slice(i);
		}
		push(w);
	}
	if (cur) lines.push(cur);
	if (lines.length <= max) return lines;
	const out = lines.slice(0, max);
	let last = out[max - 1];
	while (last && measure(`${last}…`) > width) last = last.slice(0, -1).trimEnd();
	out[max - 1] = `${last}…`;
	return out;
}

const PAD = 96;

/** Lage aller Texte (rein, mit `measure(text, font)`); fonts { heading, sans }. */
export function layout(c, measure, fonts) {
	const inner = CARD_W - PAD * 2;
	const ops = [];
	let y = PAD + 150; // unter der Bildmarke
	const text = (t, font, size, color, opts = {}) => {
		const f = `${opts.weight || 700} ${size}px ${font}`;
		const lines = wrap(t, inner, opts.max || 1, (s) => measure(s, f));
		for (const l of lines) {
			y += size * 1.15;
			ops.push({ t: 'text', text: l, font: f, color, x: PAD, y });
		}
		y += opts.after ?? size * 0.5;
	};
	text(c.date, fonts.sans, 40, 'muted', { weight: 600 });
	text(c.eyebrow, fonts.heading, 44, 'primary', { after: 24 });
	if (c.title) text(c.title, fonts.heading, 88, 'fg', { max: 2, after: 56 });
	if (c.kind === 'bestwert' && c.record) {
		ops.push({ t: 'trophy', x: PAD, y: y + 10, size: 80 });
		y += 110;
		text(c.record.value, fonts.heading, 112, 'fg', { max: 2, after: 32 });
		if (c.record.prev) text(c.record.prev, fonts.sans, 48, 'muted', { weight: 500 });
	} else {
		for (const s of c.stats) {
			y += 132;
			ops.push({ t: 'stat', value: s.value, unit: s.unit, font: `800 132px ${fonts.heading}`, unitFont: `600 48px ${fonts.sans}`, x: PAD, y });
			y += 28;
		}
		if (c.record) {
			y += 56;
			ops.push({ t: 'trophy', x: PAD, y: y - 46, size: 56 });
			const save = y;
			const f = `600 44px ${fonts.sans}`;
			const lines = wrap(`Neuer Bestwert: ${c.record.name} ${c.record.value}`, inner - 80, 2, (s) => measure(s, f));
			lines.forEach((l, i) => ops.push({ t: 'text', text: l, font: f, color: 'fg', x: PAD + 80, y: save + i * 54 }));
		}
	}
	return ops;
}

// Bildmarke A „Hantel-Puls“ einfarbig (design/logo/a-einfarbig.svg, Raster 1024), auf `size` px
function drawMark(ctx, x, y, size, color) {
	const k = size / 1024;
	ctx.save();
	ctx.translate(x - 168 * k, y - 352 * k);
	ctx.scale(k, k);
	ctx.fillStyle = color;
	for (const [rx, ry, w, h, r] of [[168, 412, 56, 200, 22], [232, 352, 88, 320, 28], [704, 352, 88, 320, 28], [800, 412, 56, 200, 22]]) {
		ctx.beginPath();
		if (ctx.roundRect) ctx.roundRect(rx, ry, w, h, r);
		else ctx.rect(rx, ry, w, h);
		ctx.fill();
	}
	ctx.strokeStyle = color;
	ctx.lineWidth = 56;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	ctx.beginPath();
	ctx.moveTo(320, 512); ctx.lineTo(404, 512); ctx.lineTo(452, 400); ctx.lineTo(528, 640); ctx.lineTo(580, 512); ctx.lineTo(704, 512);
	ctx.stroke();
	ctx.restore();
}

// Lucide „trophy“ (ISC) im 24er-Raster
const TROPHY = ['M6 9H4.5a2.5 2.5 0 0 1 0-5H6', 'M18 9h1.5a2.5 2.5 0 0 0 0-5H18', 'M4 22h16', 'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22', 'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22', 'M18 2H6v7a6 6 0 0 0 12 0V2Z'];

/** Karte zeichnen; colors { bg, card, fg, muted, primary, record, line }. */
export function drawCard(ctx, ops, colors) {
	ctx.fillStyle = colors.bg;
	ctx.fillRect(0, 0, CARD_W, CARD_H);
	ctx.fillStyle = colors.card;
	ctx.strokeStyle = colors.line;
	ctx.lineWidth = 2;
	ctx.beginPath();
	if (ctx.roundRect) ctx.roundRect(40, 40, CARD_W - 80, CARD_H - 80, 32);
	else ctx.rect(40, 40, CARD_W - 80, CARD_H - 80);
	ctx.fill();
	ctx.stroke();
	drawMark(ctx, PAD, PAD, 160, colors.primary);
	ctx.textBaseline = 'alphabetic';
	for (const op of ops) {
		if (op.t === 'text') {
			ctx.font = op.font;
			ctx.fillStyle = colors[op.color] || colors.fg;
			ctx.fillText(op.text, op.x, op.y);
		} else if (op.t === 'stat') {
			ctx.font = op.font;
			ctx.fillStyle = colors.fg;
			ctx.fillText(op.value, op.x, op.y);
			const w = ctx.measureText(op.value).width;
			ctx.font = op.unitFont;
			ctx.fillStyle = colors.muted;
			ctx.fillText(op.unit, op.x + w + 20, op.y);
		} else if (op.t === 'trophy' && typeof Path2D !== 'undefined') {
			ctx.save();
			ctx.translate(op.x, op.y);
			ctx.scale(op.size / 24, op.size / 24);
			ctx.strokeStyle = colors.record;
			ctx.lineWidth = 2;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			for (const d of TROPHY) ctx.stroke(new Path2D(d));
			ctx.restore();
		}
	}
}
