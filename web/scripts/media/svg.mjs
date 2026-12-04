// Reine SVG-Umformungen für die Übungsbilder (scripts/media.mjs): Farben auf currentColor, Zahlen runden,
// Größenangaben entfernen, Nachweis als <metadata>. Ohne Abhängigkeiten, damit der Unit-Test sie prüfen kann.

/** Anzahl der Zahlen je Befehl; bei A/a sind die Werte 4 und 5 Flags (0/1, auch ohne Trennzeichen geschrieben). */
const ARITY = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
const NUM = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;

/** Pfaddaten in Befehle zerlegen: [{ cmd, args: [Zahl …] }]. Wirft bei unbekannten Zeichen. */
export function parsePath(d) {
	const out = [];
	let i = 0, cur = null;
	const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
	while (true) {
		skip();
		if (i >= d.length) break;
		const ch = d[i];
		if (/[a-zA-Z]/.test(ch)) {
			if (!(ch.toLowerCase() in ARITY)) throw new Error(`Pfadbefehl ${ch}`);
			cur = { cmd: ch, args: [] };
			out.push(cur);
			i++;
			continue;
		}
		if (!cur) throw new Error('Pfad beginnt ohne Befehl');
		const lower = cur.cmd.toLowerCase();
		const pos = cur.args.length % (ARITY[lower] || 1);
		if (lower === 'a' && (pos === 3 || pos === 4)) {
			if (ch !== '0' && ch !== '1') throw new Error('Bogen-Flag erwartet');
			cur.args.push(Number(ch));
			i++;
			continue;
		}
		const m = NUM.exec(d.slice(i, i + 40));
		if (!m) throw new Error(`Zahl erwartet bei „${d.slice(i, i + 10)}“`);
		cur.args.push(Number(m[0]));
		i += m[0].length;
	}
	return out;
}

/** Zahl mit höchstens `digits` Nachkommastellen, ohne führende Null („0.5“ → „.5“, „-0.5“ → „-.5“). */
export function fmtNum(n, digits) {
	const f = 10 ** digits;
	let s = String(Math.round(n * f) / f);
	if (s === '-0') s = '0';
	return s.replace(/^(-?)0\./, '$1.');
}

/** Befehle wieder als kurze Pfaddaten: Trennzeichen nur, wo die Zahlen sonst verschmelzen würden. */
export function serializePath(cmds, digits = 2) {
	let out = '';
	for (const { cmd, args } of cmds) {
		out += cmd;
		let prev = null; // zuletzt geschriebene Zahl (Text)
		args.forEach((n, k) => {
			const flag = cmd.toLowerCase() === 'a' && (k % 7 === 3 || k % 7 === 4);
			const s = flag ? String(n) : fmtNum(n, digits);
			if (prev !== null && !s.startsWith('-') && !(s.startsWith('.') && prev.includes('.'))) out += ' ';
			out += s;
			prev = s;
		});
	}
	return out;
}

/** Alle Punkte eines Pfads absolut (für Tests: Abweichung nach dem Runden). */
export function absolutePoints(d) {
	const pts = [];
	let x = 0, y = 0, sx = 0, sy = 0;
	for (const { cmd, args } of parsePath(d)) {
		const lower = cmd.toLowerCase(), rel = cmd === lower, n = ARITY[lower];
		if (!n) { x = sx; y = sy; continue; }
		for (let g = 0; g + n <= args.length; g += n) {
			const a = args.slice(g, g + n);
			if (lower === 'h') x = rel ? x + a[0] : a[0];
			else if (lower === 'v') y = rel ? y + a[0] : a[0];
			else {
				const bx = x, by = y;
				for (const k of XS[lower]) {
					const px = rel ? bx + a[k] : a[k], py = rel ? by + a[k + 1] : a[k + 1];
					pts.push([px, py]);
					x = px; y = py;
				}
			}
			if (lower === 'h' || lower === 'v') pts.push([x, y]);
			if (lower === 'm' && g === 0) { sx = x; sy = y; }
		}
	}
	return pts;
}

/** Index der x-Werte je Befehl (y folgt direkt); h nur x, v nur y, a nur der Endpunkt. */
const XS = { m: [0], l: [0], c: [0, 2, 4], s: [0, 2], q: [0, 2], t: [0], a: [5] };

/**
 * Pfaddaten runden, ohne dass sich Fehler aufsummieren: Relative Werte werden gegen die schon gerundete
 * Position gerechnet (Fehlerausgleich), jeder Punkt liegt damit höchstens eine halbe Stelle neben dem Original.
 */
export function roundPath(d, digits = 1) {
	const f = 10 ** digits;
	const r = (n) => Math.round(n * f) / f;
	let tx = 0, ty = 0, rx = 0, ry = 0; // aktuelle Position: Original bzw. gerundet
	let sx = 0, sy = 0, srx = 0, sry = 0; // Anfang des Teilpfads
	const cmds = parsePath(d).map(({ cmd, args }) => {
		const lower = cmd.toLowerCase();
		const rel = cmd === lower;
		const n = ARITY[lower];
		const out = args.slice();
		if (!n) {
			tx = sx; ty = sy; rx = srx; ry = sry;
			return { cmd, args: out };
		}
		for (let g = 0; g + n <= args.length; g += n) {
			const a = args.slice(g, g + n);
			const o = a.map((v, k) => (lower === 'a' && k < 5 ? (k < 3 ? r(v) : v) : v));
			let ex, ey, erx, ery; // Endpunkt dieses Segments
			if (lower === 'h' || lower === 'v') {
				const horiz = lower === 'h';
				const t = rel ? (horiz ? tx : ty) + a[0] : a[0];
				const rounded = r(t);
				o[0] = rel ? r(rounded - (horiz ? rx : ry)) : rounded;
				[ex, ey, erx, ery] = horiz ? [t, ty, rounded, ry] : [tx, t, rx, rounded];
			} else {
				for (const k of XS[lower]) {
					const ax = rel ? tx + a[k] : a[k], ay = rel ? ty + a[k + 1] : a[k + 1];
					const qx = r(ax), qy = r(ay);
					o[k] = rel ? r(qx - rx) : qx;
					o[k + 1] = rel ? r(qy - ry) : qy;
					[ex, ey, erx, ery] = [ax, ay, qx, qy];
				}
			}
			out.splice(g, n, ...o);
			[tx, ty, rx, ry] = [ex, ey, erx, ery];
			if (lower === 'm' && g === 0) [sx, sy, srx, sry] = [tx, ty, rx, ry];
		}
		return { cmd, args: out };
	});
	return serializePath(cmds, digits);
}

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Wurzel-Element ohne width/height (Größe kommt aus dem CSS), viewBox bleibt Pflicht. */
function stripSize(svg) {
	return svg.replace(/<svg\b[^>]*>/, (tag) => {
		if (!/viewBox=/.test(tag)) throw new Error('SVG ohne viewBox');
		return tag.replace(/\s(width|height)="[^"]*"/g, '');
	});
}

const roundAll = (svg, digits) => svg.replace(/\sd="([^"]*)"/g, (_, d) => ` d="${roundPath(d, digits)}"`);
const withMeta = (svg, meta) => svg.replace(/(<svg\b[^>]*>)/, `$1<metadata>${escapeXml(meta)}</metadata>`);

/**
 * Workout Guide: weiße Linien auf transparentem Grund (`fill="#fff"`) → currentColor.
 * Everkinetic: dunkle Linien (`#333`) auf weißer Fläche → Fläche weg, Linien currentColor.
 * Open Exercise Art: schon currentColor, bleibt unverändert (Prüfsumme im Generator).
 */
export function transformSvg(text, src, { meta = '', digits = 1 } = {}) {
	let svg = text.replace(/^\s*<\?xml[^>]*>\s*/, '').trim();
	if (/<script|\son\w+=|href="(?!#)/i.test(svg)) throw new Error('SVG mit Skript oder externem Verweis');
	if (src === 'wg') {
		const fills = svg.match(/fill="[^"]*"/g) || [];
		if (!fills.length || fills.some((f) => f.toLowerCase() !== 'fill="#fff"')) throw new Error(`Workout Guide: unerwartete Füllung ${fills.join(' ')}`);
		svg = svg.replace(/fill="#fff"/gi, 'fill="currentColor"');
	} else if (src === 'ek') {
		const white = svg.match(/<g fill="#FFF">[\s\S]*?<\/g>/gi) || [];
		if (white.length !== 1) throw new Error('Everkinetic: genau eine weiße Fläche erwartet');
		svg = svg.replace(white[0], '');
		if (!/<g fill="#333">/i.test(svg) || /fill="#(?!333)/i.test(svg)) throw new Error('Everkinetic: unerwartete Farbe');
		svg = svg.replace(/fill="#333"/gi, 'fill="currentColor"');
	} else {
		throw new Error(`Quelle ${src} wird nicht umgeformt`);
	}
	svg = roundAll(stripSize(svg), digits);
	return withMeta(svg, meta) + '\n';
}

/** Umgebendes Rechteck aller Pfadpunkte (inkl. Kontrollpunkte, daher eher etwas zu groß): [x0, y0, x1, y1]. */
export function svgBox(svg) {
	let box = null;
	for (const [, d] of svg.matchAll(/\sd="([^"]*)"/g)) {
		for (const [x, y] of absolutePoints(d)) {
			box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
		}
	}
	return box;
}

/**
 * Leeren Rand beschneiden: viewBox auf das Rechteck `box` plus `pad` (Anteil der längeren Seite), nie über die
 * ursprüngliche Fläche hinaus. Eine Bildfolge bekommt dasselbe Rechteck, damit die Figur beim Durchschalten stehen bleibt.
 */
export function cropSvg(svg, box, pad = 0.04) {
	const vb = /viewBox="([^"]*)"/.exec(svg)[1].trim().split(/[\s,]+/).map(Number);
	const p = Math.max(box[2] - box[0], box[3] - box[1]) * pad;
	const x0 = Math.max(vb[0], box[0] - p), y0 = Math.max(vb[1], box[1] - p);
	const x1 = Math.min(vb[0] + vb[2], box[2] + p), y1 = Math.min(vb[1] + vb[3], box[3] + p);
	const r = (n) => Math.round(n * 10) / 10;
	return svg.replace(/viewBox="[^"]*"/, `viewBox="${r(x0)} ${r(y0)} ${r(x1 - x0)} ${r(y1 - y0)}"`);
}
