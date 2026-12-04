// Rohwerte der Themes (Ebene 1, nur hier). Der Generator scripts/tokens.mjs leitet daraus die semantischen
// Tokens (Ebene 2) in src/tokens.css ab. Werte mit (G) sind Setzungen, nicht belegt.
// Stand Redesign R1: nur Studio (Standard für alle Konten); Puls und Klar kommen mit R4, eigene Farben mit R5.

// Neutrale Flächen je Modus (OKLCH). foreground, muted-foreground und control-border regelt der Generator
// auf ≥ 7, ≥ 4,5 bzw. ≥ 3 : 1 nach, falls nötig.
export const THEMES = {
	studio: {
		name: 'Studio',
		// Grautöne mit einem Hauch Wärme (H 106,5), Text #4a4a49, Linien #e0e0dd, Flächen #f5f5f5;
		// dunkel tiefer für OLED (G).
		light: { bg: [0.99, 0, 0], fg: [0.409, 0.002, 106.5], card: [1, 0, 0], muted: [0.97, 0, 0], raised: [1, 0, 0], mf: [0.515, 0, 0], border: [0.906, 0.004, 106.5], control: [0.6, 0.002, 106.5], softL: 0.95, on: [0.2, 0.002, 106.5] },
		dark: { bg: [0.191, 0.002, 106.5], fg: [0.975, 0, 0], card: [0.3, 0.0015, 106.5], muted: [0.355, 0.002, 106.5], raised: [0.33, 0.002, 106.5], mf: [0.84, 0.003, 106.5], border: [0.409, 0.002, 106.5], control: [0.6, 0.003, 106.5], softL: 0.355 },
		defaults: { accent: 'orange', info: 'graphit', icon: 'accent', chart: 'orange' },
		charts: ['orange', 'graphit', 'cyan', 'magenta', 'blau'],
		// Fokusring fest blau, getrennt von den Hinweisen, damit er nicht mit dem orangen Auswahlrand verwechselt wird (G)
		ring: [0.6, 0.19, 262],
		palette: [
			// Signalorange (G): hell H 50 (Fläche ≥ 3 : 1 auch auf gedämpften und getönten Flächen), dunkel H 60;
			// Abstand zu Warnung und Bestwert ΔE_OK ≥ 0,05.
			{ id: 'orange', name: 'Signalorange', light: [0.72, 0.18, 50], dark: [0.72, 0.168, 60] },
			// Graphit: Grau der Text- und Dunkelflächen, dunkel hell gespiegelt. Hinweise bleiben damit neutral.
			{ id: 'graphit', name: 'Graphit', light: [0.409, 0.002, 106.5], dark: [0.86, 0.003, 106.5] },
			{ id: 'blau', name: 'Blau', c: [0.55, 0.2, 265] },
			{ id: 'cyan', name: 'Cyan', c: [0.75, 0.14, 222] },
			{ id: 'magenta', name: 'Magenta', c: [0.65, 0.25, 350] },
			{ id: 'limette', name: 'Limette', c: [0.88, 0.19, 116] }
		]
	}
};

// Feste Semantikfarben (nicht wählbar), je Modus über dieselbe Ableitung gesichert.
export const SEMANTIC = {
	success: { name: 'Erfolg / erledigt', c: [0.62, 0.16, 150] },
	destructive: { name: 'Fehler / Löschen', c: [0.6, 0.21, 27] },
	warning: { name: 'Warnung', c: [0.8, 0.16, 75] },
	record: { name: 'Bestwert (Gold)', c: [0.84, 0.16, 90] },
	zone: { name: 'Puls unter Zone 2', c: [0.66, 0.14, 240] }
};

// Schatten je Modus (G). Form-Tokens (Radien, Schrift, Knöpfe) folgen mit R2.
export const SHADOW = {
	studio: {
		light: { '--shadow-color': 'oklch(0.2 0.002 106.5 / 0.16)', '--shadow-strong': 'oklch(0.2 0.002 106.5 / 0.28)', '--sheet-shadow': '0 -12px 40px var(--shadow-color)' },
		dark: { '--shadow-color': 'oklch(0 0 0 / 0.6)', '--shadow-strong': 'oklch(0 0 0 / 0.7)', '--sheet-shadow': '0 -12px 40px var(--shadow-color)' }
	}
};
