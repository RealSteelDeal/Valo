// Plan-Check: neutrale Hinweise zu Wochenplan und Routinen (keine Ampel, keine Sperre). Jeder Hinweis
// nennt seine Grundlage: Quellennummern aus dem Trainer-Bericht, 'G' (Gestaltungsentscheidung der App,
// ohne Beleg), 'regel' (bisherige Regel der App), 'eigen' (Angabe im Trainingsprofil), 'none' (ohne Beleg).
import { fromLegacy } from './data.js';
import { routineFor, isOptional, WEEK_ORDER } from './schedule.js';
import { planVolume, MAJOR_GROUPS, GROUPS, FOCUS_UNITS, COUNTED, primaryOf, fmtSets } from './volume.js';
import { patternOf, stressOf, MULTI_JOINT } from './exercises.js';
import { muscleLabel } from './muscles.js';
import { avoidTags, askTags, restrictionsOf, restrictionsDecided, stressLabel, areaLabel, ageOf, STRESS_TAGS } from './coach.js';
import { runs } from './routine.js';

export const ORDER = ['regel', 'plan', 'info'];
export const WHO_MIN = 150; // WHO 2020: 150–300 min moderate Ausdauer pro Woche
const FOCUS_MIN = 10; // ACSM 2026: etwa 10 Sätze je Muskelgruppe und Woche
const MAX_USEFUL = 20; // ACSM 2026: über etwa 20 kaum zusätzlich

/** Prüfungen in fester Reihenfolge (Tabelle der Spezifikation): Kategorie, Icon, Grundlage, ausblendbar. */
export const CHECKS = [
	{ id: 'avoid_tag', cat: 'regel', icon: 'shield-exclamation-point', sources: ['eigen'] },
	{ id: 'no_kraft', cat: 'plan', icon: 'info', sources: [6, 3] },
	{ id: 'one_day', cat: 'plan', icon: 'info', sources: [3, 6, 35] },
	{ id: 'major_twice', cat: 'plan', icon: 'info', sources: [3, 6, 'G'] },
	{ id: 'leg_pull_push', cat: 'plan', icon: 'info', sources: [11] },
	{ id: 'focus_min10', cat: 'plan', icon: 'lightbulb', sources: [1, 9, 'G'] },
	{ id: 'over20', cat: 'plan', icon: 'info', sources: [1] },
	{ id: 'min2_sets', cat: 'plan', icon: 'info', sources: [1] },
	{ id: 'order', cat: 'plan', icon: 'info', sources: [2] },
	{ id: 'superset_same', cat: 'plan', icon: 'info', sources: [27] },
	{ id: 'sitting_core', cat: 'plan', icon: 'lightbulb', sources: [36, 19, 37, 18] },
	{ id: 'endurance', cat: 'plan', icon: 'heart-pulse', sources: [6, 3] },
	{ id: 'age65', cat: 'plan', icon: 'lightbulb', sources: [6, 52] },
	{ id: 'ask_tag', cat: 'info', icon: 'shield-question-mark', sources: [51], hideable: true },
	{ id: 'cardio_first', cat: 'info', icon: 'info', sources: [33, 34], hideable: true },
	{ id: 'push_pull', cat: 'info', icon: 'scale', sources: ['none'], hideable: true },
	{ id: 'unknown_pattern', cat: 'info', icon: 'info', sources: ['G'], hideable: true }
];
const CHECK = Object.fromEntries(CHECKS.map((c, i) => [c.id, { ...c, rank: i }]));
/** Prüfungen, die für eine einzelne Routine Sinn haben (Editor). */
export const ROUTINE_CHECKS = ['avoid_tag', 'ask_tag', 'min2_sets', 'order', 'cardio_first', 'superset_same', 'unknown_pattern'];

// Vorläufige Quellenliste: nur die hier verwendeten, geprüften Quellen aus dem Trainer-Bericht.
export const PRELIM_SOURCES = {
	1: { short: 'ACSM 2026', type: 'Leitlinie', url: 'https://europepmc.org/article/PMC/PMC12965823' },
	2: { short: 'ACSM 2009', type: 'Leitlinie', url: 'https://europepmc.org/article/MED/19204579' },
	3: { short: 'ACSM 2011', type: 'Leitlinie', url: 'https://europepmc.org/article/MED/21694556' },
	6: { short: 'WHO 2020', type: 'Leitlinie', url: 'https://europepmc.org/article/PMC/PMC7719906' },
	9: { short: 'Schoenfeld 2017', type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/27433992' },
	11: { short: 'Iversen 2021', type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC8449772' },
	18: { short: 'Smith 2014', type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC4295260' },
	19: { short: 'Steffens 2016', type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/26752509' },
	27: { short: 'Zhang 2025', type: 'Meta-Analyse', url: 'https://doi.org/10.1007/s40279-025-02176-8' },
	33: { short: 'Murlasits 2018', type: 'Meta-Analyse', url: 'https://doi.org/10.1080/02640414.2017.1364405' },
	34: { short: 'Gao 2023', type: 'Meta-Analyse', url: 'https://doi.org/10.3389/fphys.2023.1072679' },
	35: { short: 'Spiering 2021', type: 'narratives Review', url: 'https://doi.org/10.1519/jsc.0000000000003964' },
	36: { short: 'Shiri 2018', type: 'Meta-Analyse', url: 'https://europepmc.org/abstract/MED/29053873' },
	37: { short: 'Saragiotto 2016', type: 'Cochrane-Review', url: 'https://europepmc.org/abstract/MED/26742533' },
	45: { short: 'Kolber 2013', type: 'Querschnittsstudie', url: 'https://europepmc.org/abstract/MED/22836608' },
	46: { short: 'Gross 1993', type: 'Fallserie', url: 'https://europepmc.org/abstract/MED/8368423' },
	48: { short: 'Noteboom 2024', type: 'Modellstudie', url: 'https://europepmc.org/article/PMC/PMC11224528' },
	51: { short: 'Villarreal-Espinosa 2024', type: 'Review', url: 'https://europepmc.org/article/PMC/PMC11446737' },
	52: { short: 'Sherrington 2019', type: 'Cochrane-Review', url: 'https://europepmc.org/abstract/MED/30703272' },
	53: { short: 'Beck 2017', type: 'Leitlinie', url: 'https://europepmc.org/abstract/MED/27840033' }
};
export const sourceOf = (n) => PRELIM_SOURCES[n] || null;

const DAY_NAMES = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const dayName = (d) => DAY_NAMES[d] ?? '';
const byKeyOf = (exercises = []) => Object.fromEntries(exercises.map((e) => [e.key, e]));
const groupLabel = (k) => GROUPS.find((g) => g.key === k)?.label || k;
const tagSources = (tag) => {
	const s = STRESS_TAGS.find((t) => t.key === tag)?.source;
	return Array.isArray(s) ? s : s ? [s] : [];
};
const uniq = (list) => [...new Set(list)];
const nameOf = (byKey, key) => byKey[key]?.name || key;
const plural = (n, one, many) => `${fmtSets(n)} ${n === 1 ? one : many}`;
const joinAnd = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} und ${list.at(-1)}`);

function item(id, { key = id, title, text, data = {}, action, link, extraSources = [] }) {
	const c = CHECK[id];
	return { id, key, cat: c.cat, icon: c.icon, title, text, sources: uniq([...c.sources, ...extraSources]), data, hideable: !!c.hideable, ...(action ? { action } : {}), ...(link ? { link } : {}) };
}

const sortItems = (items) => items.sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat) || CHECK[a.id].rank - CHECK[b.id].rank);

// ---------- Je Routine ----------

const allItems = (r) => (r?.blocks || []).flatMap((b) => (b?.items || []).map((it) => ({ block: b, it })));

/** Belastungs-Tags aus dem Profil: Meiden je Übung, „klären“ gesammelt (nur bei entschiedenen Einschränkungen). */
function tagFindings(routines, byKey, coach) {
	const avoid = avoidTags(coach);
	const ask = restrictionsDecided(coach) ? askTags(coach) : new Set();
	const list = restrictionsOf(coach);
	const avoided = new Map(); // key → { tag, area, routines }
	const asked = new Map(); // key → { tags }
	for (const r of routines) {
		for (const { it } of allItems(r)) {
			const ex = byKey[it.exercise];
			if (!ex) continue;
			const tags = stressOf(ex);
			const a = tags.find((t) => avoid.has(t));
			if (a) {
				const area = list.find((x) => x.avoid.includes(a))?.area || 'schulter';
				const cur = avoided.get(ex.key) || { tag: a, area, routines: [] };
				if (!cur.routines.includes(r.name)) cur.routines.push(r.name);
				avoided.set(ex.key, cur);
				continue;
			}
			const q = tags.filter((t) => ask.has(t));
			if (q.length) asked.set(ex.key, { tags: uniq([...(asked.get(ex.key)?.tags || []), ...q]) });
		}
	}
	return { avoided, asked };
}

function avoidItems(avoided, byKey) {
	return [...avoided].map(([key, f]) =>
		item('avoid_tag', {
			key: `avoid_tag:${key}`,
			title: `Meiden laut deinem Profil: ${nameOf(byKey, key)}`,
			text: `‚${stressLabel(f.tag)}‘ steht unter ‚Meiden‘ (${areaLabel(f.area) || 'Schulter'}). Tauschen über ‚Gerät besetzt?‘ oder im Editor.`,
			data: { lines: [`${nameOf(byKey, key)} in: ${f.routines.join(', ')}`, `Belastung: ${stressLabel(f.tag)}`, `Bereich: ${areaLabel(f.area) || 'Schulter'}`], tag: f.tag, area: f.area, routines: f.routines },
			extraSources: tagSources(f.tag)
		})
	);
}

function askItem(asked, byKey, hidden) {
	const keys = [...asked.keys()].filter((k) => !hidden.has(`ask_tag:${k}`));
	if (!keys.length) return [];
	const names = keys.map((k) => nameOf(byKey, k));
	const lines = keys.map((k) => `${nameOf(byKey, k)}: ${asked.get(k).tags.map(stressLabel).join('; ')}`);
	return [
		item('ask_tag', {
			key: `ask_tag:${keys.join(',')}`,
			title: `Mit dem Behandlungsteam klären: ${names.length >= 3 ? `${names.length} Übungen` : names.join(' und ')}`,
			text: `${lines.join('\n')}\nOb das für dich passt, entscheidet dein Behandlungsteam.`,
			data: { lines, exercises: keys, hideKeys: keys.map((k) => `ask_tag:${k}`) },
			extraSources: uniq(keys.flatMap((k) => asked.get(k).tags.flatMap(tagSources)))
		})
	];
}

const setsBlocks = (r) => (r?.blocks || []).filter((b) => b?.type === 'sets');

function min2Items(r, byKey) {
	const low = setsBlocks(r).flatMap((b) => b.items || []).filter((it) => (Number(it.sets) || 0) < 2);
	if (!low.length) return [];
	const lines = low.map((it) => `${nameOf(byKey, it.exercise)}: ${plural(Number(it.sets) || 0, 'Satz', 'Sätze')}`);
	return [
		item('min2_sets', {
			key: `min2_sets:${r.id}`,
			title: low.length === 1 ? lines[0] : `${low.length} Übungen mit weniger als 2 Sätzen`,
			text: 'ACSM nennt mindestens 2 Sätze pro Übung.',
			data: { lines: [`Routine: ${r.name}`, ...lines] }
		})
	];
}

function orderItems(r, byKey) {
	for (const b of setsBlocks(r)) {
		const items = b.items || [];
		const firstMulti = items.findIndex((it) => MULTI_JOINT.includes(patternOf(byKey[it.exercise])));
		if (firstMulti < 0) continue;
		const iso = items.slice(0, firstMulti).filter((it) => ['arm', 'bein_iso'].includes(patternOf(byKey[it.exercise])));
		if (!iso.length) continue;
		return [
			item('order', {
				key: `order:${r.id}`,
				title: `Reihenfolge in ${r.name}`,
				text: 'Mehrgelenkige vor eingelenkigen Übungen, große vor kleinen Gruppen.',
				data: { lines: [`${iso.map((it) => nameOf(byKey, it.exercise)).join(', ')} vor ${nameOf(byKey, items[firstMulti].exercise)}`] }
			})
		];
	}
	return [];
}

function cardioFirstItems(r) {
	const blocks = r?.blocks || [];
	const firstSets = blocks.findIndex((b) => b?.type === 'sets');
	if (firstSets < 0) return [];
	const z2 = blocks.slice(0, firstSets).find((b) => b?.type === 'cardio' && b.cardio?.zone2 && (b.cardio?.role || 'main') === 'main');
	if (!z2) return [];
	return [
		item('cardio_first', {
			key: `cardio_first:${r.id}`,
			title: 'Zone 2 vor der Kraft',
			text: 'Kraft vor Ausdauer bringt etwas mehr Beinkraft, die Ausdauer hängt nicht von der Reihenfolge ab. Kleiner Effekt.',
			data: { lines: [`${r.name}: ${z2.name || 'Zone 2'} vor ${blocks[firstSets].name || 'den Übungen'}`] }
		})
	];
}

function supersetItems(r, byKey) {
	const out = [];
	for (const b of setsBlocks(r)) {
		const items = b.items || [];
		for (const run of runs(items)) {
			if (run.length < 2) continue;
			const prim = run.map((i) => primaryOf(byKey[items[i].exercise])).filter(Boolean);
			const dup = prim.find((m, i) => prim.indexOf(m) !== i);
			if (!dup) continue;
			const g = items[run[0]].group || '';
			out.push(
				item('superset_same', {
					key: `superset_same:${r.id}:${b.id}:${g}`,
					title: `Supersatz ${g}: zweimal ${muscleLabel(dup)}`,
					text: 'Gegenspieler-Paare halten das Volumen am besten, Paare für denselben Muskel senken es.',
					data: { lines: [`${r.name}: ${run.map((i) => nameOf(byKey, items[i].exercise)).join(' + ')}`] }
				})
			);
		}
	}
	return out;
}

function unknownPatternItems(routines, byKey) {
	const seen = new Set();
	const out = [];
	for (const r of routines)
		for (const b of setsBlocks(r))
			for (const it of b.items || []) {
				const ex = byKey[it.exercise];
				if (!ex || !ex.user || seen.has(ex.key) || (ex.kind && ex.kind !== 'kraft') || patternOf(ex)) continue;
				seen.add(ex.key);
				out.push(
					item('unknown_pattern', {
						key: `unknown_pattern:${ex.key}`,
						title: `Muster fehlt: ${ex.name}`,
						text: 'Ohne Muster zählt der Plan-Check die Übung nur über ihre Muskelgruppen. Ergänzen unter Eigene Übungen.',
						link: { href: '/plan/uebungen', label: 'Eigene Übungen' },
						data: { lines: [`${ex.name} in: ${r.name}`] }
					})
				);
			}
	return out;
}

/** Prüfungen je Routine (für Plan und Editor), noch ohne Sortierung und Ausblenden. */
function routineFindings(routines, byKey, coach, hidden) {
	const { avoided, asked } = tagFindings(routines, byKey, coach);
	return [
		...avoidItems(avoided, byKey),
		...askItem(asked, byKey, hidden),
		...routines.flatMap((r) => [...min2Items(r, byKey), ...orderItems(r, byKey), ...cardioFirstItems(r), ...supersetItems(r, byKey)]),
		...unknownPatternItems(routines, byKey)
	];
}

const visible = (items, hidden) => items.filter((it) => !it.hideable || it.id === 'ask_tag' || !hidden.has(it.key));

// ---------- Woche ----------

const cardioMinutes = (r) => {
	let zone2 = 0;
	let other = 0;
	for (const b of r?.blocks || []) {
		if (b?.type !== 'cardio') continue;
		const m = (b.items || []).reduce((a, it) => a + (Number(it.seconds) || 0) / 60, 0);
		if (b.cardio?.zone2) zone2 += m;
		else other += m;
	}
	return { zone2, other };
};

/**
 * Cardio-Minuten des Plans: zone2/other an Soll-Tagen, bonus = alles Cardio an Bonus-Tagen, total = Summe.
 * bonusDays: Wochentage (Montag zuerst) mit einer Ausdauer-Routine als Bonus.
 */
export function planCardio(plan, list, { phaseKey, exercises = [] }) {
	let zone2 = 0;
	let other = 0;
	let bonus = 0;
	const bonusDays = new Set();
	for (const e of plan || []) {
		const routine = routineFor(e, list);
		if (!routine) continue;
		const m = cardioMinutes(fromLegacy(routine, phaseKey, exercises));
		if (isOptional(e)) {
			bonus += m.zone2 + m.other;
			if (routine.kind === 'ausdauer') bonusDays.add(e.day);
		} else {
			zone2 += m.zone2;
			other += m.other;
		}
	}
	const r = (v) => Math.round(v);
	return { zone2: r(zone2), other: r(other), bonus: r(bonus), soll: r(zone2 + other), total: r(zone2 + other + bonus), bonusDays: WEEK_ORDER.filter((d) => bonusDays.has(d)) };
}

const CORE_PRIMARY = ['bauch', 'ruecken_unten'];
const coreSets = (v) => v.items.filter((it) => it.pattern === 'rumpf' || CORE_PRIMARY.includes(it.primary)).reduce((a, it) => a + it.sets, 0);

/** Gruppen-Sätze je Plantag (für „Was die App sieht“); Rumpf nur aus Rumpf-Übungen wie bei den Tagen. */
function perDay(volume, key) {
	const byDay = new Map();
	for (const d of volume.days) byDay.set(d.day, (byDay.get(d.day) || 0) + (key === 'rumpf' ? coreSets(d.volume) : d.volume.groups[key] || 0));
	return WEEK_ORDER.filter((d) => byDay.has(d)).map((d) => `${dayName(d)} ${fmtSets(byDay.get(d))}`).join(', ');
}

function weekFindings(ctx, volume, cardio, byKey) {
	const { list = [], coach = {}, profile = {}, now = new Date(), exercises = [], phaseKey } = ctx;
	const out = [];
	const kd = volume.kraftDays;
	const items = volume.days.flatMap((d) => d.volume.items);
	const patterns = new Set(items.filter((it) => it.sets > 0).map((it) => it.pattern));

	const hasExerciseRoutine = list.some((r) => !r.archived && (fromLegacy(r, phaseKey, exercises).blocks || []).some((b) => b?.type === 'sets'));
	if (kd === 0 && hasExerciseRoutine)
		out.push(item('no_kraft', { title: 'Kein Krafttag geplant', text: 'Leitlinien empfehlen Krafttraining an mindestens 2 Tagen pro Woche.', data: { lines: ['Krafttage im Wochenplan (ohne Bonus): 0'] } }));
	if (kd === 1)
		out.push(
			item('one_day', {
				title: 'Nur 1 Krafttag',
				text: 'Leitlinien nennen mindestens 2 Tage. Mit 1 Einheit pro Woche lassen sich Kraft und Muskel zumindest halten.',
				data: { lines: ['Krafttage im Wochenplan (ohne Bonus): 1'], note: 'Bei Älteren reicht das zum Halten eventuell nicht, dort eher 2 Einheiten.' }
			})
		);
	if (kd >= 2) {
		const short = MAJOR_GROUPS.filter((g) => (volume.groups[g]?.days || 0) < 2);
		if (short.length) {
			const labels = short.map(groupLabel);
			out.push(
				item('major_twice', {
					title: short.length === 1 ? `${labels[0]} an ${volume.groups[short[0]]?.days || 0} von 2 Tagen` : `${labels.join(', ')} an weniger als 2 Tagen`,
					text: 'Leitlinien: alle großen Muskelgruppen an mindestens 2 Tagen pro Woche. ‚Große Gruppen‘ ist hier Brust, Rücken, Beine & Gesäß, Rumpf, Schultern. Für Rumpf zählt ein Tag nur mit einer Rumpf-Übung.',
					data: { lines: short.map((g) => `${groupLabel(g)}: ${perDay(volume, g)} Sätze`), groups: short }
				})
			);
		}
	}
	if (kd >= 1) {
		const miss = [
			['Bein', ['knie', 'huefte']],
			['Zug', ['zug_h', 'zug_v']],
			['Druck', ['druck_h', 'druck_v']]
		].filter(([, ps]) => !ps.some((p) => patterns.has(p))).map(([l]) => l);
		if (miss.length) {
			const title = miss.length === 1 ? `${miss[0]}übung fehlt` : `${joinAnd(miss.map((m, i) => (i < miss.length - 1 ? `${m}-` : `${m}übung`)))} fehlen`;
			out.push(item('leg_pull_push', { title, text: 'Zeitsparendes Minimum: je eine Bein-, Zug- und Druckübung.', data: { lines: [`Fehlt im Wochenplan: ${miss.join(', ')}`] } }));
		}
	}
	if (kd >= 1)
		for (const g of coach?.focus || []) {
			const f = volume.focus[g];
			if (!f || f.sets >= FOCUS_MIN) continue;
			const several = (FOCUS_UNITS[g] || []).length > 1;
			const unit = several ? `${muscleLabel(f.unit[0])} ` : '';
			out.push(
				item('focus_min10', {
					key: `focus_min10:${g}`,
					title: `Schwerpunkt ${groupLabel(g)}: ${unit}${fmtSets(f.sets)} Sätze pro Woche`,
					text: 'Für Muskelaufbau helfen etwa 10 Sätze pro Muskelgruppe und Woche. Darunter wächst trotzdem etwas.',
					data: { lines: (FOCUS_UNITS[g] || []).map((u) => `${u.map(muscleLabel).join(' + ')}: ${fmtSets(unitSets(volume, u, byKey))} Sätze pro Woche`) }
				})
			);
		}
	for (const m of COUNTED) {
		const n = volume.muscles[m]?.sets || 0;
		if (n > MAX_USEFUL)
			out.push(item('over20', { key: `over20:${m}`, title: `${muscleLabel(m)}: ${fmtSets(n)} Sätze pro Woche`, text: 'Über etwa 20 Sätze je Muskelgruppe bringt es laut ACSM kaum zusätzlich.', data: { lines: [`${muscleLabel(m)}: ${fmtSets(n)} gewichtete Sätze im Wochenplan`] } }));
	}
	if (coach?.work === 'sitzend' && !patterns.has('huefte') && !patterns.has('rumpf'))
		out.push(
			item('sitting_core', {
				title: 'Hüfte und Rumpf fehlen',
				text: 'Allgemeines Kraft- und Ausdauertraining beugt Rückenschmerzen vor. Dass Viel-Sitzende vor allem den Bauch trainieren müssen, ist nicht belegt. Ein kurzer Rumpf- und Hüftteil gehört trotzdem zu allen großen Muskelgruppen.',
				data: { lines: ['Arbeit laut Trainingsprofil: sitzend', 'Keine Übung mit Muster Hüfte oder Rumpf im Wochenplan'] }
			})
		);
	out.push(...enduranceItems(cardio));
	const press = items.filter((it) => ['druck_h', 'druck_v'].includes(it.pattern)).reduce((a, it) => a + it.sets, 0);
	const pull = items.filter((it) => ['zug_h', 'zug_v'].includes(it.pattern)).reduce((a, it) => a + it.sets, 0);
	if (press > 0 || pull > 0)
		out.push(
			item('push_pull', {
				title: `Drücken ${fmtSets(press)} : Ziehen ${fmtSets(pull)} Sätze`,
				text: 'Nur zur Info – ein Sollverhältnis gibt es in den Quellen nicht.',
				data: { lines: [`Drücken (waagrecht und senkrecht): ${fmtSets(press)} Sätze`, `Ziehen (waagrecht und senkrecht): ${fmtSets(pull)} Sätze`] }
			})
		);
	const age = ageOf(profile, now);
	if (age != null && age >= 65)
		out.push(
			item('age65', {
				title: 'Ab 65: Gleichgewicht dazunehmen',
				text: 'Die WHO empfiehlt ab 65 an mindestens 3 Tagen gemischtes Training mit Gleichgewicht und Kraft; Stürzen beugen vor allem Gleichgewichts- und Funktionsübungen vor.',
				data: { lines: [`Alter laut Körperprofil: ${age}`] }
			})
		);
	return out;
}

// Ungewichtete Summe der Gutschriften einer Schwerpunkt-Einheit über alle Plantage (für „Was die App sieht“)
function unitSets(volume, unit, byKey) {
	let n = 0;
	for (const d of volume.days)
		for (const it of d.volume.items) {
			const ex = byKey[it.key];
			if (!ex) continue;
			const p = primaryOf(ex);
			if (unit.includes(p)) n += it.sets;
			else if ((ex.muscles || []).some((m) => unit.includes(m))) n += it.sets / 2;
		}
	return n;
}

function enduranceItems(cardio) {
	const data = { lines: [`Zone 2 an Soll-Tagen: ${cardio.zone2} min`, `Übriges Cardio an Soll-Tagen: ${cardio.other} min`, `Cardio an Bonus-Tagen: ${cardio.bonus} min`], ...cardio };
	if (cardio.bonusDays.length && cardio.soll < WHO_MIN) {
		const names = cardio.bonusDays.map(dayName);
		return [
			item('endurance', {
				key: 'endurance:bonus',
				title: `${names.join(', ')} ${names.length === 1 ? 'zählt' : 'zählen'} als Bonus`,
				text: `Im Plan stehen ${cardio.total} min Ausdauer, davon ${cardio.soll} min an Soll-Tagen. WHO: 150–300 min moderate Ausdauer pro Woche, wer viel sitzt, eher mehr. Fest eingeplant hilft der Ausdauertag, sie zu erreichen.`,
				data,
				action: { kind: 'count_endurance', days: cardio.bonusDays, label: 'Zum Soll zählen' }
			})
		];
	}
	if (cardio.total < WHO_MIN) {
		const it = item('endurance', {
			key: 'endurance:total',
			title: `Ausdauer im Plan: ${cardio.total} min pro Woche`,
			text: 'WHO: 150–300 min moderate Ausdauer pro Woche, wer viel sitzt, eher mehr. Alltagsbewegung zählt mit.',
			data
		});
		return [{ ...it, cat: 'info' }];
	}
	return [];
}

const routinesOfPlan = (plan, list, phaseKey, exercises) => {
	const seen = new Map();
	for (const e of plan || []) {
		const r = routineFor(e, list);
		if (r && !seen.has(r.id)) seen.set(r.id, fromLegacy(r, phaseKey, exercises));
	}
	return [...seen.values()];
};

/**
 * Prüft Wochenplan und Routinen. ctx: { plan, list, exercises, coach, profile, phaseKey, hidden: Set, now }
 * (phaseKey = phaseAt(cachedPhaseLog(), now); coach/hidden aus den $state-Spiegeln der Seite).
 * → { items, volume: planVolume(...), cardio: planCardio(...) }
 * Item: { id, key, cat, icon, title, text, sources, data: { lines, … }, hideable, action?, link? }
 */
export function planCheck(ctx) {
	const { plan = [], list = [], exercises = [], coach = {}, phaseKey, hidden = new Set() } = ctx;
	const byKey = byKeyOf(exercises);
	const volume = planVolume(plan, list, exercises, { phaseKey });
	const cardio = planCardio(plan, list, { phaseKey, exercises });
	const routines = routinesOfPlan(plan, list, phaseKey, exercises);
	const items = [...routineFindings(routines, byKey, coach, hidden), ...weekFindings(ctx, volume, cardio, byKey)];
	return { items: sortItems(visible(items, hidden)), volume, cardio };
}

/** Nur die Prüfungen, die für eine einzelne Routine Sinn haben (Editor). Routine im Format 1 oder 2 bzw. fromForm. */
export function routineCheck(routineOrForm, ctx = {}) {
	const { exercises = [], coach = {}, phaseKey, hidden = new Set() } = ctx;
	const byKey = byKeyOf(exercises);
	const r = fromLegacy(routineOrForm, phaseKey, exercises);
	const items = routineFindings([{ ...r, id: r.id || 'neu', name: r.name || 'Routine' }], byKey, coach, hidden).filter((it) => ROUTINE_CHECKS.includes(it.id));
	return sortItems(visible(items, hidden));
}

/** Schlüssel, die „Ausblenden“ für ein Item speichert. */
export const hideKeysOf = (it) => (it.id === 'ask_tag' ? it.data.hideKeys : [it.key]);
