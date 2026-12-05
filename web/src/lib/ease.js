// „Was fällt schwer?“ und BMI-Automatik (B4/B5, docs/konzepte/bmi-uebungen.md 5; A13, A14, A15, A18, A24 aus
// docs/konzepte/entscheidungen.md). Rein. Es wird nur umsortiert, nie etwas ausgeschlossen: Übungen ohne Boden zuerst,
// Rad statt Laufband laufen als Vorbelegung. Wirkt nur im Planvorschlag und in der Kandidatenwahl von „Plan
// aktualisieren“, nicht im Picker, nicht im Plan-Check. BMI und Taille/Größe werden nur lokal gerechnet, nie gespeichert;
// nichts davon geht in Mitteilungen, CSV oder Apple Health. Alles hier ist (G), soweit keine Quelle dabeisteht.
import { bmi, waistToHeight } from './body.js';
import { currentWeight } from './coachGoals.js';
import { stressOf } from './exercises.js';

export const BMI_AUTO = 30; // (G) Klassengrenze (WHO, NICE NG246 1.9.10), keine Schwelle für die Übungsauswahl
export const WHTR_OK = 0.5; // (G) Gegenprobe Taille/Größe; NICE NG246 1.9.14 nutzt sie unter BMI 35, darüber (G) (A24)
export const EASE_KEYS = ['floor', 'impact'];

/**
 * „Am Boden“ (G, B4): Hinlegen und Aufstehen. Dazu zählt jede Übung mit Stütz auf den Händen (`hand_support`, A14).
 * Katalog 3: Übungen in Rücken-, Bauch- oder Seitlage auf der Matte bzw. unter Stange oder Tisch.
 */
export const FLOOR_KEYS = new Set([
	'gb', 'bd', 'db', 'plk', 'dh_ge', 'dh_hb', 'dh_bb', 'lse',
	'kh_boden', 'eg_crunch', 'eg_twist', 'eg_bridge1', 'eg_superman', 'eg_hollow', 'eg_radcrunch', 'eg_rudern', 'eg_tischrudern'
]);

/** Übung „am Boden“: Bodenliste oder Stütz auf den Händen; eigene Übungen nur über `hand_support` (G). */
export const isFloor = (ex) => !!ex && (FLOOR_KEYS.has(ex.key) || stressOf(ex).includes('hand_support'));

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => {
	const x = parseFloat(String(v ?? '').replace(',', '.'));
	return Number.isFinite(x) && x > 0 ? x : null;
};

/** Neuester Taillenwert im Körper-Tab oder null. */
function latestWaist(body) {
	const list = (Array.isArray(body) ? body : []).filter((e) => e && typeof e.date === 'string' && num(e.waist) != null);
	const last = list.reduce((a, e) => (!a || e.date > a.date ? e : a), null);
	return last ? num(last.waist) : null;
}

/**
 * Greift die BMI-Automatik (B5)? Gewicht wie bei den Zielen (neuester Eintrag im Körper-Tab, sonst Profil), Größe aus
 * dem Profil; fehlt eines, nie. Gegenprobe: eingetragene Taille mit Taille/Größe < 0,5 → nicht (bei jedem BMI, A24).
 */
export function bodyAuto(profile = {}, body = []) {
	const h = num(profile?.height_cm);
	const v = bmi(currentWeight(profile, body), h);
	if (v == null || v < BMI_AUTO) return false;
	const r = waistToHeight(latestWaist(body), h);
	return !(r != null && r < WHTR_OK);
}

/** Gespeicherte Einschränkung mit Stoßbelastung (Meiden oder Hinweis) → Rad vorbelegen (A13). */
const restrictionImpact = (coach) => Array.isArray(coach?.restrictions) && coach.restrictions.some((r) => [...(r?.avoid || []), ...(r?.ask || [])].includes('impact'));

/**
 * Wirkung je Kategorie: 'own' (selbst als schwer markiert), 'auto' (nicht festgelegt und BMI-Automatik),
 * 'restriction' (nur `impact`: Einschränkung mit Stoßbelastung, A13) oder '' (aus bzw. nicht festgelegt).
 * `false` gilt immer, auch ab BMI 30; ein Grabstein („Trainingsprofil löschen“) behält es (A15).
 * → { floor, impact, auto (eine Kategorie über die Automatik), open: [Kategorien ohne eigene Angabe] }
 */
export function easeOf({ coach = {}, profile = {}, body = [] } = {}) {
	const prefs = isObj(coach?.prefs) ? coach.prefs : {};
	const auto = bodyAuto(profile, body);
	const mode = (v) => (v === true ? 'own' : v === false ? '' : auto ? 'auto' : '');
	const floor = mode(prefs.floor);
	let impact = mode(prefs.impact);
	if (impact !== 'own' && restrictionImpact(coach)) impact = 'restriction';
	return { floor, impact, auto: floor === 'auto' || impact === 'auto', open: EASE_KEYS.filter((k) => typeof prefs[k] !== 'boolean') };
}

export const NO_EASE = Object.freeze({ floor: '', impact: '', auto: false, open: [] });

// ---------- Texte (neutral, ohne Körperwerte) ----------

// „≥ 30“ mit geschütztem Leerzeichen: bricht nie zwischen Zeichen und Zahl um
const CAUSE = { auto: ', weil BMI\u00a0≥\u00a030', own: ' (deine Angabe)', restriction: ' (wegen deiner Einschränkung)' };

/**
 * Zeile über der Vorschau: „Übungen ohne Boden zuerst, weil BMI ≥ 30 · Rad statt Laufband laufen“. Gleiche Gründe
 * stehen nur einmal am Ende. floor/cardio: Modus, der etwas geändert hat, sonst ''.
 */
export function easeLine({ floor = '', cardio = '' } = {}) {
	const parts = [floor && { text: 'Übungen ohne Boden zuerst', why: floor }, cardio && { text: 'Rad statt Laufband laufen', why: cardio }].filter(Boolean);
	return parts.map((p, i) => `${p.text}${parts[i + 1]?.why === p.why ? '' : CAUSE[p.why]}`).join(' · ');
}

/**
 * Begründung an einer Übung, die eine Bodenübung ersetzt. Bei der Automatik nur das Ergebnis: die Ursache steht in der
 * Kopfzeile, die Herkunft (Setzung) im „Warum?“ über die Quelle 'G'.
 */
export const floorReason = (mode) =>
	mode === 'auto' ? { text: 'Gewählt statt einer Übung am Boden', sources: [61, 'G'], ease: 'auto' } : { text: 'Ohne Boden zuerst – du hast „Am Boden“ als schwer markiert', sources: ['eigen'], ease: 'own' };

/** Begründung, wenn trotz „ohne Boden zuerst“ eine Übung am Boden bleibt (nie ausschließen). */
export const floorKept = (none) => ({ text: none ? 'Hier gab es keine passende Übung ohne Boden.' : 'Hier gab es keine weitere passende Übung ohne Boden.', sources: ['G'] });

/**
 * „Warum?“ der Zeile (maßgeblicher Text: bmi-uebungen.md 5.4, Taillen-Satz mit [63] nach der Prüfung in U2, A24).
 * → { lines, sources }
 */
export function easeWhy({ floor = '', cardio = '' } = {}) {
	const lines = [];
	const sources = [];
	if (floor === 'auto' || cardio === 'auto') {
		// Zuerst, was die App erkannt und geändert hat (Ebene 2: erst die Entscheidung), ohne Körperwerte
		const did = [floor === 'auto' && 'stehen Übungen ohne Boden vorn', cardio === 'auto' && 'ist Rad vorbelegt'].filter(Boolean).join(' und ');
		lines.push(
			`Aus Gewicht und Größe ergibt sich ein BMI ab 30. Deshalb ${did}.`,
			'Es fällt keine Übung weg, nur die Reihenfolge ändert sich.',
			'Die Bewegungs-Arbeitsgruppe der EASO rät, das Training an Bedürfnisse, Vorlieben, Leistungsfähigkeit und Körperfülle anzupassen (Expertenmeinung).',
			'Eine BMI-Grenze oder eine Übungsliste nennt keine Quelle. Die Grenze 30 und die Auswahl sind eine Gestaltungsentscheidung.',
			'Ist deine Taille eingetragen und kleiner als die Hälfte deiner Größe, sortiert die App nicht um. Die Leitlinie nutzt dieses Verhältnis bis zu einem BMI von 35, darüber ist es eine Gestaltungsentscheidung.',
			'Gesundheitsnutzen gibt es bei jedem Gewicht.'
		);
		sources.push(61, 63, 70);
	}
	if (floor === 'own') {
		lines.push('Du hast „Am Boden“ als schwer markiert. Es fällt keine Übung weg, nur die Reihenfolge ändert sich.');
		sources.push('eigen');
	}
	if (cardio === 'own') {
		lines.push('Du hast „Stoßbelastung“ als schwer markiert.');
		sources.push('eigen');
	}
	if (cardio === 'restriction') {
		lines.push('Eine deiner Einschränkungen nennt Stoßbelastung.');
		sources.push('eigen');
	}
	if (cardio) {
		lines.push('Rad ist nur vorbelegt, wenn du zuletzt Laufband laufen gewählt hast oder noch nichts. In der Einheit bleibt jedes Gerät wählbar. Belegt ist Rad als Ausweichgerät bei Schmerzen.');
		sources.push(66);
	}
	sources.push('G');
	return { lines, sources: [...new Set(sources)] };
}
