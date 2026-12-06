// PNG lesen und schreiben ohne Abhängigkeit (nur node:zlib), für die Icons von R6 und ihren Test.
// Lesen: 8 Bit, Farbtyp 2 (RGB) oder 6 (RGBA), ohne Interlace – mehr erzeugen weder Chromium noch `encodePng`.
import { deflateSync, inflateSync } from 'node:zlib';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC = new Int32Array(256).map((_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	return c;
});
function crc32(buf) {
	let c = -1;
	for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
	return (c ^ -1) >>> 0;
}

function chunk(type, data) {
	const out = Buffer.alloc(12 + data.length);
	out.writeUInt32BE(data.length, 0);
	out.write(type, 4, 'latin1');
	data.copy(out, 8);
	out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
	return out;
}

const paeth = (a, b, c) => {
	const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
	return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/** → { width, height, channels (3|4), data (Buffer, Zeile für Zeile ohne Filterbyte) } */
export function decodePng(buf) {
	if (!buf.subarray(0, 8).equals(SIG)) throw new Error('keine PNG-Datei');
	let pos = 8, width = 0, height = 0, type = 0, depth = 0, interlace = 0;
	const idat = [];
	while (pos < buf.length) {
		const len = buf.readUInt32BE(pos), name = buf.toString('latin1', pos + 4, pos + 8), body = buf.subarray(pos + 8, pos + 8 + len);
		if (name === 'IHDR') ({ width, height, type, depth, interlace } = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], type: body[9], interlace: body[12] });
		else if (name === 'IDAT') idat.push(body);
		else if (name === 'IEND') break;
		pos += 12 + len;
	}
	if (depth !== 8 || interlace || (type !== 2 && type !== 6)) throw new Error(`PNG-Format nicht unterstützt (Typ ${type}, ${depth} Bit)`);
	const ch = type === 6 ? 4 : 3, stride = width * ch, raw = inflateSync(Buffer.concat(idat)), data = Buffer.alloc(stride * height);
	for (let y = 0; y < height; y++) {
		const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride;
		for (let x = 0; x < stride; x++) {
			const a = x >= ch ? data[row + x - ch] : 0, b = y ? data[row - stride + x] : 0, c = x >= ch && y ? data[row - stride + x - ch] : 0;
			const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c);
			data[row + x] = (src[x] + pred) & 0xff;
		}
	}
	return { width, height, channels: ch, data };
}

/** RGB bzw. RGBA (channels 3|4) als PNG, je Zeile der Filter mit der kleinsten Summe, deflate Stufe 9. */
export function encodePng({ width, height, channels, data }) {
	const stride = width * channels, out = Buffer.alloc((stride + 1) * height), cand = Buffer.alloc(stride);
	for (let y = 0; y < height; y++) {
		const row = y * stride;
		let best = Infinity, bestF = 0, bestRow = null;
		for (let f = 0; f < 5; f++) {
			let sum = 0;
			for (let x = 0; x < stride; x++) {
				const a = x >= channels ? data[row + x - channels] : 0, b = y ? data[row - stride + x] : 0, c = x >= channels && y ? data[row - stride + x - channels] : 0;
				const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c);
				const v = (data[row + x] - pred) & 0xff;
				cand[x] = v;
				sum += v < 128 ? v : 256 - v;
			}
			if (sum < best) { best = sum; bestF = f; bestRow = Buffer.from(cand); }
		}
		out[y * (stride + 1)] = bestF;
		bestRow.copy(out, y * (stride + 1) + 1);
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8;
	ihdr[9] = channels === 4 ? 6 : 2;
	return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(out, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Bild ohne Alphakanal, wenn es ganz deckend ist (App-Icon ohne Transparenz, wie iOS es verlangt). */
export function dropOpaqueAlpha(img) {
	if (img.channels !== 4) return img;
	for (let i = 3; i < img.data.length; i += 4) if (img.data[i] !== 255) return img;
	const data = Buffer.alloc((img.data.length / 4) * 3);
	for (let i = 0, j = 0; i < img.data.length; i += 4, j += 3) img.data.copy(data, j, i, i + 3);
	return { ...img, channels: 3, data };
}

/** Pixel (r, g, b, a) an x/y. */
export function pixel(img, x, y) {
	const i = (y * img.width + x) * img.channels, d = img.data;
	return [d[i], d[i + 1], d[i + 2], img.channels === 4 ? d[i + 3] : 255];
}

/** ICO-Datei mit eingebetteten PNGs (Windows Vista und alle Browser lesen das). */
export function encodeIco(pngs) {
	const head = Buffer.alloc(6 + 16 * pngs.length);
	head.writeUInt16LE(0, 0);
	head.writeUInt16LE(1, 2);
	head.writeUInt16LE(pngs.length, 4);
	let offset = head.length;
	pngs.forEach(({ size, png }, i) => {
		const e = 6 + 16 * i;
		head[e] = size >= 256 ? 0 : size;
		head[e + 1] = size >= 256 ? 0 : size;
		head.writeUInt16LE(1, e + 4);
		head.writeUInt16LE(32, e + 6);
		head.writeUInt32LE(png.length, e + 8);
		head.writeUInt32LE(offset, e + 12);
		offset += png.length;
	});
	return Buffer.concat([head, ...pngs.map((p) => p.png)]);
}
