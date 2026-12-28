// Rohwerte der Themes (Ebene 1, nur hier). Der Generator scripts/tokens.mjs leitet daraus die semantischen
// Tokens (Ebene 2) in src/tokens.css ab. Werte mit (G) sind Setzungen, nicht belegt.
// Stand Redesign R4: Studio (Standard für alle Konten; Farben seit R1, Schrift und Formen seit R2), Puls und Klar wählbar
// (Einstellungen → Darstellung, Gerätedaten tl-appearance.theme); eigene Farben kommen mit R5.

// Neutrale Flächen je Modus (OKLCH). foreground, muted-foreground und control-border regelt der Generator
// auf ≥ 7, ≥ 4,5 bzw. ≥ 3 : 1 nach, falls nötig.
export const THEMES = {
	studio: {
		name: 'Studio',
		hint: 'Kraftvoll, breite Versal-Überschriften, eckig',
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
	},
	// Puls (Konzept 3.3, G): modern und weich, bläuliche Neutraltöne (H 280), dunkel Nachtblau; Akzent Violett mit weißer
	// Schrift, Hinweise Türkis. Werte wie design.md 4.5.
	puls: {
		name: 'Puls',
		hint: 'Modern, rund, große Zahlen',
		light: { bg: [0.975, 0.006, 280], fg: [0.2, 0.03, 280], card: [1, 0, 0], muted: [0.95, 0.01, 280], raised: [1, 0, 0], mf: [0.48, 0.03, 280], border: [0.91, 0.012, 280], control: [0.62, 0.03, 280], softL: 0.95, on: [0.2, 0.03, 280] },
		dark: { bg: [0.165, 0.025, 280], fg: [0.965, 0.008, 280], card: [0.215, 0.03, 280], muted: [0.27, 0.032, 280], raised: [0.245, 0.032, 280], mf: [0.77, 0.025, 280], border: [0.31, 0.03, 280], control: [0.546, 0.03, 280], softL: 0.3 },
		defaults: { accent: 'violett', info: 'tuerkis', icon: 'accent', chart: 'violett' },
		charts: ['violett', 'koralle', 'tuerkis', 'limette', 'azur'],
		ring: [0.62, 0.17, 250],
		palette: [
			{ id: 'violett', name: 'Violett', c: [0.55, 0.23, 290] },
			{ id: 'magenta', name: 'Magenta', c: [0.64, 0.24, 345] },
			{ id: 'koralle', name: 'Koralle', c: [0.72, 0.16, 42] },
			{ id: 'limette', name: 'Limette', c: [0.88, 0.19, 116] },
			{ id: 'tuerkis', name: 'Türkis', c: [0.78, 0.13, 190] },
			{ id: 'azur', name: 'Azur', c: [0.65, 0.17, 245] },
			{ id: 'gold', name: 'Gold', c: [0.82, 0.15, 85] }
		]
	},
	// Klar (Konzept 3.4, G): schlicht, neutralgrau (H 250, kaum Chroma); Akzent „Tinte“ (hell fast schwarz, dunkel fast
	// weiß), damit Knöpfe und Schalter neutral bleiben; nur Hinweise, Links und Diagramm-Hauptreihe in Blau.
	klar: {
		name: 'Klar',
		hint: 'Schlicht, ruhig, feine Linien',
		light: { bg: [0.98, 0.002, 250], fg: [0.21, 0.006, 250], card: [1, 0, 0], muted: [0.955, 0.003, 250], raised: [1, 0, 0], mf: [0.47, 0.01, 250], border: [0.9, 0.004, 250], control: [0.62, 0.008, 250], softL: 0.95, on: [0.21, 0.006, 250] },
		dark: { bg: [0.175, 0.003, 250], fg: [0.955, 0.003, 250], card: [0.215, 0.004, 250], muted: [0.265, 0.005, 250], raised: [0.24, 0.005, 250], mf: [0.75, 0.008, 250], border: [0.3, 0.005, 250], control: [0.542, 0.008, 250], softL: 0.29 },
		defaults: { accent: 'tinte', info: 'blau', icon: 'accent', chart: 'blau' },
		charts: ['blau', 'kupfer', 'petrol', 'pflaume', 'ocker'],
		ring: [0.58, 0.18, 258],
		palette: [
			{ id: 'tinte', name: 'Tinte', light: [0.25, 0.02, 260], dark: [0.93, 0.01, 260] },
			{ id: 'blau', name: 'Blau', c: [0.56, 0.16, 255] },
			{ id: 'petrol', name: 'Petrol', c: [0.58, 0.1, 210] },
			{ id: 'kupfer', name: 'Kupfer', c: [0.6, 0.1, 60] },
			{ id: 'pflaume', name: 'Pflaume', c: [0.52, 0.15, 330] },
			{ id: 'ocker', name: 'Ocker', c: [0.75, 0.14, 80] }
		]
	}
};

/** Reihenfolge der Themes in den Einstellungen; das erste ist der Standard (Konzept 18.2). */
export const THEME_ORDER = ['studio', 'puls', 'klar'];

// Feste Semantikfarben (nicht wählbar), je Modus über dieselbe Ableitung gesichert.
export const SEMANTIC = {
	success: { name: 'Erfolg / erledigt', c: [0.62, 0.16, 150] },
	destructive: { name: 'Fehler / Löschen', c: [0.6, 0.21, 27] },
	warning: { name: 'Warnung', c: [0.8, 0.16, 75] },
	record: { name: 'Bestwert (Gold)', c: [0.84, 0.16, 90] },
	zone: { name: 'Puls unter Zone 2', c: [0.66, 0.14, 240] }
};

// Countdown-Stufen (Lukas 18. 12. 2026, G): Orange, Gelb, Grün in festen Stufen statt Verlauf, damit man sie
// unterscheiden kann. Hell eigene, dunklere Stufen (Gelb verschwände sonst auf hellem Grund). `bright` gilt für den
// Pausenbalken auf eigener dunkler Spur, in beiden Modi gleich (wie die Ringe in Studio dunkel).
export const COUNTDOWN = {
	dark: [[0.72, 0.168, 60], [0.88, 0.17, 98], [0.7, 0.17, 150]],
	light: [[0.6, 0.19, 42], [0.76, 0.16, 85], [0.56, 0.15, 150]]
};

// Schatten und Licht je Modus (G). Seit „Tiefe und Bewegung“ (Lukas 18. 12. 2026, Tiefe 3) tragen alle Themes Tiefe:
// Karten mit Lichtkante oben und weichem Schatten (--card-shadow), dunkel ein Hauch Licht auf der Kartenfläche
// (--card-sheen, ≤ 5 % Weiß, Kontraste unverändert), Licht von oben auf der Seite (--page-light), die Heute-Karte
// am höchsten (--hero-shadow) und das unscharfe Foto hinter dem Kopf (--stage-opacity). Klar bleibt die leiseste Stufe.
// Relief (Stufe 1 von „Tiefe und Bewegung 2“, Lukas 28. 12. 2026): Karten stehen in zwei Ebenen. Lichtkante oben
// (--edge-hi), sichtbare Seite (--edge) und zwei Schatten (--edge-lo): nah für den Kontakt, fern für die Höhe. Die
// Heute-Karte steht am höchsten, ihre Seite ist der Akzent. Klar bleibt die leiseste Stufe.
const CARD_RELIEF = 'inset 0 1px 0 var(--edge-hi), 0 2px 0 var(--edge), 0 5px 10px -3px var(--edge-lo), 0 26px 38px -18px var(--edge-lo)';
const CARD_RELIEF_CALM = 'inset 0 1px 0 var(--edge-hi), 0 1px 0 var(--edge), 0 4px 10px -4px var(--edge-lo), 0 18px 28px -16px var(--edge-lo)';
const HERO_SIDE = '0 3px 0 var(--hero-side)';
const HERO_RELIEF_LIGHT = `${HERO_SIDE}, 0 14px 22px -8px var(--shadow-strong), 0 40px 56px -26px var(--shadow-strong)`;
const HERO_RELIEF_DARK = `${HERO_SIDE}, 0 10px 18px -6px var(--edge-lo), 0 44px 60px -26px oklch(0 0 0 / 0.95), 0 30px 60px -30px var(--hero-glow)`;
const HERO_RELIEF_CALM = `${HERO_SIDE.replace('3px', '2px')}, 0 16px 34px -18px var(--shadow-strong)`;
export const SHADOW = {
	studio: {
		light: {
			'--shadow-color': 'oklch(0.2 0.002 106.5 / 0.16)', '--shadow-strong': 'oklch(0.2 0.002 106.5 / 0.28)', '--sheet-shadow': 'inset 0 1.5px 0 var(--edge-hi), 0 -12px 40px var(--shadow-color)',
			'--card-shadow': CARD_RELIEF, 
			'--card-sheen': 'none', '--page-light': 'none', '--hero-shadow': HERO_RELIEF_LIGHT, '--stage-opacity': '0.3',
			'--edge-hi': 'oklch(1 0 0)', '--edge-lo': 'oklch(0.2 0.01 90 / 0.2)', '--edge-mix': '20%', '--dial-light': '0%', '--dial-dark': '7%', '--dial-rim': '2%', '--key-sheen': '0.34'
		},
		dark: {
			'--shadow-color': 'oklch(0 0 0 / 0.6)', '--shadow-strong': 'oklch(0 0 0 / 0.7)', '--sheet-shadow': 'inset 0 1.5px 0 var(--edge-hi), 0 -12px 40px var(--shadow-color)',
			'--card-shadow': CARD_RELIEF, 
			'--card-sheen': 'linear-gradient(180deg, oklch(1 0 0 / 0.045), oklch(1 0 0 / 0) 70%)', '--page-light': 'radial-gradient(130% 440px at 50% -80px, oklch(0.34 0.012 80 / 0.85), oklch(0.34 0.012 80 / 0) 70%)',
			'--hero-shadow': HERO_RELIEF_DARK, '--stage-opacity': '0.6',
			'--edge-hi': 'oklch(1 0 0 / 0.16)', '--edge-lo': 'oklch(0 0 0 / 0.55)', '--edge-mix': '45%', '--dial-light': '12%', '--dial-dark': '30%', '--dial-rim': '25%', '--key-sheen': '0.2'
		}
	},
	puls: {
		light: {
			'--shadow-color': 'oklch(0.2 0.03 280 / 0.12)', '--shadow-strong': 'oklch(0.2 0.03 280 / 0.26)', '--sheet-shadow': 'inset 0 1.5px 0 var(--edge-hi), 0 -16px 48px var(--shadow-strong)',
			'--card-shadow': CARD_RELIEF, 
			'--card-sheen': 'none', '--page-light': 'radial-gradient(130% 440px at 50% -80px, oklch(0.93 0.04 280 / 0.9), oklch(0.93 0.04 280 / 0) 70%)', '--hero-shadow': HERO_RELIEF_LIGHT, '--stage-opacity': '0.3',
			'--edge-hi': 'oklch(1 0 0)', '--edge-lo': 'oklch(0.2 0.03 280 / 0.18)', '--edge-mix': '18%', '--dial-light': '0%', '--dial-dark': '7%', '--dial-rim': '2%', '--key-sheen': '0.16'
		},
		dark: {
			'--shadow-color': 'oklch(0 0 0 / 0.55)', '--shadow-strong': 'oklch(0 0 0 / 0.7)', '--sheet-shadow': 'inset 0 1.5px 0 var(--edge-hi), 0 -16px 48px var(--shadow-strong)',
			'--card-shadow': CARD_RELIEF, 
			'--card-sheen': 'linear-gradient(180deg, oklch(1 0 0 / 0.04), oklch(1 0 0 / 0) 70%)', '--page-light': 'radial-gradient(130% 440px at 50% -80px, oklch(0.32 0.06 285 / 0.8), oklch(0.32 0.06 285 / 0) 70%)',
			'--hero-shadow': HERO_RELIEF_DARK, '--stage-opacity': '0.55',
			'--edge-hi': 'oklch(1 0 0 / 0.14)', '--edge-lo': 'oklch(0 0 0 / 0.55)', '--edge-mix': '45%', '--dial-light': '12%', '--dial-dark': '30%', '--dial-rim': '25%', '--key-sheen': '0.14'
		}
	},
	klar: {
		light: {
			'--shadow-color': 'oklch(0.21 0.006 250 / 0.12)', '--shadow-strong': 'oklch(0.21 0.006 250 / 0.24)', '--sheet-shadow': 'inset 0 1.5px 0 var(--edge-hi), 0 -8px 28px var(--shadow-color)',
			'--card-shadow': CARD_RELIEF_CALM, 
			'--card-sheen': 'none', '--page-light': 'none', '--hero-shadow': HERO_RELIEF_CALM, '--stage-opacity': '0.25',
			'--edge-hi': 'oklch(1 0 0)', '--edge-lo': 'oklch(0.21 0.006 250 / 0.14)', '--edge-mix': '13%', '--dial-light': '0%', '--dial-dark': '7%', '--dial-rim': '2%', '--key-sheen': '0.12'
		},
		dark: {
			'--shadow-color': 'oklch(0 0 0 / 0.55)', '--shadow-strong': 'oklch(0 0 0 / 0.65)', '--sheet-shadow': 'inset 0 1.5px 0 var(--edge-hi), 0 -8px 28px var(--shadow-color)',
			'--card-shadow': CARD_RELIEF_CALM, 
			'--card-sheen': 'linear-gradient(180deg, oklch(1 0 0 / 0.03), oklch(1 0 0 / 0) 70%)', '--page-light': 'radial-gradient(130% 440px at 50% -80px, oklch(0.3 0.006 250 / 0.7), oklch(0.3 0.006 250 / 0) 70%)',
			'--hero-shadow': HERO_RELIEF_CALM, '--stage-opacity': '0.45',
			'--edge-hi': 'oklch(1 0 0 / 0.1)', '--edge-lo': 'oklch(0 0 0 / 0.45)', '--edge-mix': '38%', '--dial-light': '12%', '--dial-dark': '30%', '--dial-rim': '25%', '--key-sheen': '0.1'
		}
	}
};

// Form-, Schrift- und Bewegungs-Tokens je Theme (Ebene 3, Redesign R2; Konzept Kapitel 4.5 „Form-, Schrift- und
// Bewegungs-Tokens“). Studio nach R0: breite Versal-Überschriften (Archivo 800), eckige Formen, Hervorhebungskarte
// mit Akzentband und Schnittkante, Tab-Leiste mit Balken (G).
const STUDIO = {
	'--font-heading': "'Archivo', 'Inter', system-ui, sans-serif",
	'--font-display': "'Archivo', 'Inter', system-ui, sans-serif",
	'--heading-weight': '800',
	'--heading-case': 'uppercase',
	'--heading-tracking': '-0.01em',
	'--heading-leading': '1.05',
	// Titeltreppe (Verschlanken N3/N4, G): Seitentitel fest 24 px (Tab-Seiten 112,5 %, Unterseiten 100 %),
	// Abschnitts- und Kartentitel 18 px; Seitentitel ≥ 1,25 × Abschnittstitel auch bei 360 px (24 ≥ 22,5)
	'--heading-stretch': '112.5%',
	'--title-stretch': '112.5%',
	'--page-title-size': '24px',
	'--page-title-sub-size': '24px',
	'--page-title-sub-stretch': '100%',
	'--section-title-size': '18px',
	'--sheet-title-size': '23px',
	'--card-title-size': '18px',
	'--card-title-font': 'var(--font-heading)',
	'--card-title-weight': '800',
	'--card-title-case': 'uppercase',
	'--card-title-tracking': '0',
	'--card-title-stretch': '112.5%',
	// Abschnittstitel ohne Kachel, Linie und Balken: Icon 20 px frei in --icon (N4)
	'--section-title-tile': '20px',
	'--section-title-tile-radius': '0px',
	'--section-title-tile-bg': 'transparent',
	'--section-title-tile-fg': 'var(--icon)',
	'--section-title-gap': '8px',
	'--section-title-pad': '0px',
	'--section-title-line': '0 solid transparent',
	'--section-title-bar-w': '0px',
	'--section-title-bar-h': '0px',
	// Grundstufe (Verschlanken N1, G): Abschnitte 24 px, Titel → Inhalt 8 px, Zeilen ≥ 48 px (mit Untertitel 52),
	// Kennzahl 22 px, Kalendertag 34 px; Trefferflächen bleiben ≥ 44 px, die Einheit bleibt groß (N2)
	'--section-gap': '24px',
	'--section-head-gap': '8px',
	'--row-min': '48px',
	'--row-min-sub': '52px',
	'--num-md': '22px',
	'--day-size': '34px',
	'--radius': '0px',
	'--radius-control': '2px',
	'--radius-pill': '0px',
	'--btn-height': '48px',
	'--btn-font': '700 15px/1.15 var(--font-sans)',
	'--btn-case': 'uppercase',
	'--btn-tracking': '0.04em',
	'--btn-radius': '0px',
	// Nebenaktion (Verschlanken N6, G): Rahmen 1 px --control-border, Schrift --foreground in Satzschrift, 44 px;
	// Großschrift (--btn-case) und 48 px nur an der Hauptaktion
	'--btn-secondary-border': '1px',
	'--btn-secondary-fg': 'var(--foreground)',
	'--btn-secondary-line': 'var(--control-border)',
	'--btn-secondary-font': '600 15px/1.2 var(--font-sans)',
	'--btn-secondary-height': '44px',
	// Bausteine (Verschlanken S3, G): Feldhöhe N12 (Zeilen mit Hauptaktion 48), Akkordeon mit Teaser N8,
	// Info-Punkt N10 (in Kacheln 20), Tipp-Kante und -Kachel N11, Kennzahlenzeile N13
	'--control-h': '44px',
	'--control-h-lg': '48px',
	'--acc-row-min': '60px',
	'--acc-icon': '20px',
	'--acc-title-font': '600 16px/1.25 var(--font-sans)',
	'--acc-teaser-size': '13px',
	'--info-dot': '22px',
	'--info-dot-sm': '20px',
	// Fläche des Info-Punkts; getönte Flächen (Kachel, Tipp) setzen sie auf var(--card)
	'--info-dot-surface': 'var(--info-soft)',
	'--tip-edge': '4px',
	'--tip-icon': '32px',
	'--kpi-label-font': '600 12px/1.2 var(--font-sans)',
	'--kpi-value-size': '20px',
	'--kpi-sub-size': '13px',
	'--card-border-width': '1px',
	'--card-radius': '4px',
	'--card-pad': '12px',
	'--card-hero-radius': '20px',
	'--hero-band-h': '4px',
	'--hero-band-rise': '5.2%',
	'--hero-band-clip': 'polygon(0 0, 100% 0, 100% 4px, 0 100%)',
	'--chip-radius': '0px',
	'--sheet-radius': '16px',
	'--tabbar-bg': 'var(--glass)',
	'--tabbar-blur': '20px',
	'--tabbar-border': '1px solid var(--border)',
	'--tab-fg': 'var(--muted-foreground)',
	'--tab-active-fg': 'var(--foreground)',
	'--tab-active-icon': 'var(--primary-ink)',
	'--tab-pill-bg': 'transparent',
	'--tab-pill-ring': 'none',
	'--tab-pill-radius': '0px',
	'--tab-bar-h': '3px',
	'--tab-label-font': '700 11px/1.1 var(--font-sans)',
	'--tab-label-tracking': '-0.01em',
	'--press-scale': '1',
	'--press-shift': '2px',
	// Tasten (a1, 28. 12. 2026): sichtbare Kante, um die eine Taste beim Drücken nachgibt (Hauptaktion, Nebenaktion)
	'--key-h': '4px',
	'--key-h-sm': '3px',
	'--kind-bg': 'var(--icon-bg)',
	'--kind-fg': 'var(--on-icon)',
	'--kind-ausdauer-bg': 'var(--info)',
	'--kind-ausdauer-fg': 'var(--on-info)',
	// Aktivität außerhalb (KindIcon `outside`): neutrale Kachel, in Klar ohne Kachel wie die übrigen Arten (Korrektur B2, B30)
	'--kind-outside-bg': 'var(--muted)',
	'--kind-outside-fg': 'var(--icon)',
	'--tab-dot': '0px',
	// Zahlen (R4, Konzept 6.2, G): Timer (XL), Pause (L), Kennzahl-Kachel (M, --num-md oben); Studio wie bisher gebaut
	'--num-font': 'var(--font-display)',
	'--num-weight': '700',
	'--num-tracking': '0',
	'--num-xl': '52px',
	'--num-lg': '32px',
	// Kennzahlenzeile (N13): Zelle wie eine Karte mit Rand; Hinweis-Kasten getönt
	'--kpi-bg': 'var(--card)',
	'--kpi-border': 'var(--card-border-width)',
	'--callout-info-bg': 'var(--info-soft)'
};

// Puls und Klar (R4, Konzept 3.3/3.4 und 4.5, G): alle Komponenten-Tokens je Theme festgelegt. Die Titeltreppe
// (Verschlanken N3–N5: Seitentitel 24 px, Abschnitt und Karte 18 px, Abschnitt ohne Kachel, Linie und Balken), die
// Grundstufe (N1), die Feldhöhen (N12) und Trefferflächen gelten in jedem Theme; abweichend sind Schrift, Formen,
// Tiefe und Zahlen. Die Hauptaktion bleibt 48 px (N6), nur Puls und Klar setzen sie nicht versal (--btn-case).
const PULS = {
	'--font-heading': "'Inter', system-ui, sans-serif",
	'--font-display': "'Inter', system-ui, sans-serif",
	'--heading-weight': '750',
	'--heading-case': 'none',
	'--heading-tracking': '-0.025em',
	'--heading-leading': '1.08',
	'--heading-stretch': '100%',
	'--title-stretch': '100%',
	'--page-title-size': '24px',
	'--page-title-sub-size': '24px',
	'--page-title-sub-stretch': '100%',
	'--section-title-size': '18px',
	'--sheet-title-size': '24px',
	'--card-title-size': '18px',
	'--card-title-font': 'var(--font-sans)',
	'--card-title-weight': '700',
	'--card-title-case': 'none',
	'--card-title-tracking': '-0.015em',
	'--card-title-stretch': '100%',
	'--section-title-tile': '22px',
	'--section-title-tile-radius': '0px',
	'--section-title-tile-bg': 'transparent',
	'--section-title-tile-fg': 'var(--icon)',
	'--section-title-gap': '10px',
	'--section-title-pad': '0px',
	'--section-title-line': '0 solid transparent',
	'--section-title-bar-w': '0px',
	'--section-title-bar-h': '0px',
	'--section-gap': '24px',
	'--section-head-gap': '8px',
	'--row-min': '48px',
	'--row-min-sub': '52px',
	'--num-md': '26px',
	'--day-size': '34px',
	'--radius': '1.25rem',
	'--radius-control': '14px',
	'--radius-pill': '999px',
	'--btn-height': '48px',
	'--btn-font': '650 16px/1.15 var(--font-sans)',
	'--btn-case': 'none',
	'--btn-tracking': '-0.01em',
	'--btn-radius': '999px',
	'--btn-secondary-border': '1px',
	'--btn-secondary-fg': 'var(--foreground)',
	'--btn-secondary-line': 'var(--control-border)',
	'--btn-secondary-font': '600 16px/1.2 var(--font-sans)',
	'--btn-secondary-height': '44px',
	'--control-h': '44px',
	'--control-h-lg': '48px',
	'--acc-row-min': '60px',
	'--acc-icon': '20px',
	'--acc-title-font': '650 16px/1.25 var(--font-sans)',
	'--acc-teaser-size': '13px',
	'--info-dot': '22px',
	'--info-dot-sm': '20px',
	'--info-dot-surface': 'var(--info-soft)',
	'--tip-edge': '4px',
	'--tip-icon': '32px',
	'--kpi-label-font': '600 12px/1.2 var(--font-sans)',
	'--kpi-value-size': '22px',
	'--kpi-sub-size': '13px',
	'--card-border-width': '0px',
	'--card-radius': '20px',
	'--card-pad': '16px',
	'--card-hero-radius': 'var(--card-radius)',
	'--hero-band-h': '0px',
	'--hero-band-rise': '0%',
	'--hero-band-clip': 'none',
	'--chip-radius': '999px',
	'--sheet-radius': '28px',
	'--tabbar-bg': 'var(--glass)',
	'--tabbar-blur': '18px',
	'--tabbar-border': '0 solid transparent',
	'--tab-fg': 'var(--muted-foreground)',
	'--tab-active-fg': 'var(--primary-ink)',
	// Pille getönt mit Ring (19. 12. 2026, WCAG 1.4.11 und N7 „Gewählt ist nie eine Aktionsfläche“): die Tönung
	// --primary-soft allein hob sich mit 1,15 bzw. 1,28 : 1 kaum von der Leiste ab; der 2-px-Ring in --primary steht
	// ≥ 3 : 1 gegen Karte und Hintergrund, das Icon in --primary-ink ≥ 4,5 : 1 auf der Tönung
	'--tab-active-icon': 'var(--primary-ink)',
	'--tab-pill-bg': 'var(--primary-soft)',
	'--tab-pill-ring': 'inset 0 0 0 2px var(--primary)',
	'--tab-pill-radius': '999px',
	'--tab-bar-h': '0px',
	'--tab-label-font': '650 11px/1.1 var(--font-sans)',
	'--tab-label-tracking': '-0.01em',
	'--press-scale': '0.97',
	'--press-shift': '0px',
	'--key-h': '4px',
	'--key-h-sm': '3px',
	'--kind-bg': 'var(--icon-soft)',
	'--kind-fg': 'var(--icon)',
	'--kind-ausdauer-bg': 'var(--info-soft)',
	'--kind-ausdauer-fg': 'var(--info-ink)',
	'--kind-outside-bg': 'var(--muted)',
	'--kind-outside-fg': 'var(--icon)',
	'--tab-dot': '0px',
	'--num-font': 'var(--font-display)',
	'--num-weight': '800',
	'--num-tracking': '-0.03em',
	'--num-xl': '56px',
	'--num-lg': '36px',
	// Kennzahl-Zelle als ruhige Fläche ohne Rand: getönt hieße „gewählt“ (N7), deshalb --muted statt --primary-soft
	'--kpi-bg': 'var(--muted)',
	'--kpi-border': '0px',
	'--callout-info-bg': 'var(--info-soft)'
};

const KLAR = {
	'--font-heading': "'Inter', system-ui, sans-serif",
	'--font-display': "'Inter', system-ui, sans-serif",
	'--heading-weight': '650',
	'--heading-case': 'none',
	'--heading-tracking': '-0.015em',
	'--heading-leading': '1.15',
	'--heading-stretch': '100%',
	'--title-stretch': '100%',
	'--page-title-size': '24px',
	'--page-title-sub-size': '24px',
	'--page-title-sub-stretch': '100%',
	'--section-title-size': '18px',
	'--sheet-title-size': '22px',
	'--card-title-size': '17px',
	'--card-title-font': 'var(--font-sans)',
	'--card-title-weight': '650',
	'--card-title-case': 'none',
	'--card-title-tracking': '-0.01em',
	'--card-title-stretch': '100%',
	// Icon frei in Schriftfarbe (Klar zeigt die Icon-Farbe nur in Listen und Kacheln, Konzept 7)
	'--section-title-tile': '20px',
	'--section-title-tile-radius': '0px',
	'--section-title-tile-bg': 'transparent',
	'--section-title-tile-fg': 'var(--foreground)',
	'--section-title-gap': '8px',
	'--section-title-pad': '0px',
	'--section-title-line': '0 solid transparent',
	'--section-title-bar-w': '0px',
	'--section-title-bar-h': '0px',
	'--section-gap': '24px',
	'--section-head-gap': '8px',
	'--row-min': '48px',
	'--row-min-sub': '52px',
	'--num-md': '22px',
	'--day-size': '34px',
	'--radius': '0.75rem',
	'--radius-control': '10px',
	'--radius-pill': '8px',
	'--btn-height': '48px',
	'--btn-font': '600 16px/1.15 var(--font-sans)',
	'--btn-case': 'none',
	'--btn-tracking': '0',
	'--btn-radius': '10px',
	'--btn-secondary-border': '1px',
	'--btn-secondary-fg': 'var(--foreground)',
	'--btn-secondary-line': 'var(--control-border)',
	'--btn-secondary-font': '600 16px/1.2 var(--font-sans)',
	'--btn-secondary-height': '44px',
	'--control-h': '44px',
	'--control-h-lg': '48px',
	'--acc-row-min': '60px',
	'--acc-icon': '20px',
	'--acc-title-font': '600 16px/1.25 var(--font-sans)',
	'--acc-teaser-size': '13px',
	'--info-dot': '22px',
	'--info-dot-sm': '20px',
	// Klar ohne getönte Flächen: Info-Punkt und Hinweis-Kasten auf --muted (Konzept 3.4)
	'--info-dot-surface': 'var(--muted)',
	'--tip-edge': '3px',
	'--tip-icon': '32px',
	'--kpi-label-font': '600 12px/1.2 var(--font-sans)',
	'--kpi-value-size': '20px',
	'--kpi-sub-size': '13px',
	'--card-border-width': '1px',
	'--card-radius': '12px',
	'--card-pad': '14px',
	'--card-hero-radius': 'var(--card-radius)',
	'--hero-band-h': '0px',
	'--hero-band-rise': '0%',
	'--hero-band-clip': 'none',
	'--chip-radius': '8px',
	'--sheet-radius': '16px',
	'--tabbar-bg': 'var(--glass)',
	'--tabbar-blur': '20px',
	'--tabbar-border': '1px solid var(--border)',
	'--tab-fg': 'var(--muted-foreground)',
	'--tab-active-fg': 'var(--foreground)',
	'--tab-active-icon': 'var(--foreground)',
	'--tab-pill-bg': 'transparent',
	'--tab-pill-ring': 'none',
	'--tab-pill-radius': '10px',
	'--tab-bar-h': '0px',
	'--tab-label-font': '600 11px/1.1 var(--font-sans)',
	'--tab-label-tracking': '-0.01em',
	'--press-scale': '0.97',
	'--press-shift': '0px',
	'--key-h': '3px',
	'--key-h-sm': '2px',
	'--kind-bg': 'transparent',
	'--kind-fg': 'var(--foreground)',
	'--kind-ausdauer-bg': 'transparent',
	'--kind-ausdauer-fg': 'var(--info-ink)',
	'--kind-outside-bg': 'transparent',
	'--kind-outside-fg': 'var(--icon)',
	// Aktiver Tab: dunkler und ein Punkt unter der Beschriftung
	'--tab-dot': '5px',
	'--num-font': 'var(--font-display)',
	'--num-weight': '600',
	'--num-tracking': '-0.02em',
	'--num-xl': '50px',
	'--num-lg': '32px',
	'--kpi-bg': 'var(--card)',
	'--kpi-border': 'var(--card-border-width)',
	'--callout-info-bg': 'var(--muted)'
};

export const FORM = { studio: STUDIO, puls: PULS, klar: KLAR };

// Gemeinsam für alle Themes (Konzept 4.5 „Gemeinsam“).
export const COMMON = {
	// Hantelscheiben auf der Stange (PlateBar3d, 28. 12. 2026): übliche Wettkampffarben, in jedem Theme gleich
	'--plate-25': 'oklch(0.56 0.18 28)',
	'--plate-20': 'oklch(0.52 0.16 262)',
	'--plate-15': 'oklch(0.75 0.15 82)',
	'--plate-10': 'oklch(0.62 0.14 147)',
	'--plate-5': 'oklch(0.87 0.01 85)',
	'--plate-sm': 'oklch(0.5 0 0)',
	'--plate-steel': 'oklch(0.83 0 0)',
	'--plate-steel-dark': 'oklch(0.48 0 0)',
	'--plate-text': 'oklch(1 0 0)',
	'--plate-text-dark': 'oklch(0.22 0 0)',
	// Schriftskala (Prüfung B3, 13. 12. 2026): Komponenten setzen font-size nur über diese Stufen; kleinste 12 px
	// (im Studio auf Armlänge lesbar). Größere Anzeigen (Kennzahl, Timer, Titel) haben eigene Tokens.
	'--fs-xs': '12px',
	'--fs-sm': '13px',
	'--fs-md': '14px',
	'--fs-base': '15px',
	'--fs-lg': '16px',
	'--fs-xl': '17px',
	'--fs-2xl': '18px',
	'--fs-3xl': '20px',
	'--font-sans': "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
	'--ease-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
	'--ease-sheet': 'cubic-bezier(0.32, 0.72, 0, 1)',
	'--dur-press': '160ms',
	'--dur-base': '200ms',
	// Bewegung (Konzept docs/konzepte/animationen.md, Schnitt M1): Seitenwechsel gleitet wie iOS (A1 c), Tab-Leiste
	// gleitet (D7 b), Theme-Wechsel als Kreis (F1 c), Leuchten einmal (Prinzip 7). Kurven über cubic-bezier (ab iOS 15).
	'--dur-slow': '300ms',
	'--dur-page': '300ms',
	'--dur-tab': '280ms',
	'--dur-draw': '260ms',
	'--dur-glow': '900ms',
	'--ease-in-out': 'cubic-bezier(0.77, 0, 0.175, 1)',
	'--glow-spread': '3px',
	'--glow-blur': '16px',
	// Titelleiste der Tab-Seiten beim Scrollen (F2 b): Höhe ohne Safe Area; klebende Kopfzeilen (Auswertung) und
	// Sprungziele (scroll-padding) setzen sich darunter.
	'--mini-bar-h': '40px',
	'--touch': '44px',
	'--label-size': '14px',
	'--label-weight': '600',
	'--eyebrow-size': '12px',
	'--eyebrow-tracking': '0.08em',
	'--focus-width': '3px',
	'--focus-offset': '2px',
	// shadcn-Radien als Vielfache von --radius (Konzept 8), damit die Komponenten mit dem Theme eckig bzw. rund werden
	'--radius-sm': 'calc(var(--radius) * 0.6)',
	'--radius-md': 'calc(var(--radius) * 0.8)',
	'--radius-lg': 'var(--radius)',
	'--radius-xl': 'calc(var(--radius) * 1.2)',
	'--radius-2xl': 'calc(var(--radius) * 1.5)'
};
