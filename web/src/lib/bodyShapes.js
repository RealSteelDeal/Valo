// Figur der Körperkarte „Zuletzt belastet“: eigene Zeichnung der App aus gerundeten Formen (keine fremde Vorlage),
// viewBox 0 0 100 212. Je Seite die Flächen der Muskelgruppen (`GROUPS` in volume.js) und neutrale Teile (Kopf, Hände, Füße).
const R = (x, y, w, h, r, rot = 0) => ({ x, y, w, h, r, rot });
const P = (d) => ({ d });
const mirror = (s) => ('d' in s ? { d: s.d, flip: true } : { ...s, x: 100 - s.x - s.w, rot: -s.rot });
const both = (...s) => s.flatMap((x) => [x, mirror(x)]);

const neutral = [P('M50 4a9.5 11 0 1 0 .01 0z'), P('M45.5 27h9v6h-9z'), ...both(R(8, 117, 7, 10, 3.5, 9), R(35.5, 200, 12, 7, 3.5))];
const arms = both(R(17.5, 52, 10, 30, 5, 7), R(12, 84, 8.5, 31, 4.25, 9));
const delts = both(R(20.5, 37, 12.5, 15, 6.2, 24));
const lower = both(R(36, 158, 10, 40, 5, 1));

export const BODY = {
	front: {
		neutral,
		schultern: delts,
		brust: both(P('M37.5 39.5h11v15q0 3 -4 3q-8.5 0 -9 -9v-7q0 -2 2 -2z')),
		arme: arms,
		rumpf: [P('M37 61q13 3 26 0l-1.2 36q-.3 5 -5 5h-13.6q-4.7 0 -5 -5z')],
		beine: [...both(R(35.5, 108, 13, 46, 6.5, 3)), ...lower]
	},
	back: {
		neutral,
		schultern: delts,
		ruecken: [P('M37 37h26q2.5 0 2.5 2.5l-2.6 39.5q-.4 4 -4.4 4h-17q-4 0 -4.4 -4l-2.6 -39.5q0 -2.5 2.5 -2.5z')],
		arme: arms,
		rumpf: [P('M38.5 86.5h23l-.6 11.5q-.3 4 -4.5 4h-12.8q-4.2 0 -4.5 -4z')],
		beine: [...both(P('M36.5 106h12.5v13q0 3 -3.5 3h-7q-3.5 0 -3.5 -3.5v-9q0 -3.5 1.5 -3.5z')), ...both(R(35.5, 125.5, 13, 29, 6.5, 3)), ...lower]
	}
};
export const BODY_SIDES = [['front', 'vorn'], ['back', 'hinten']];
