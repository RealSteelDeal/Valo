<script>
	import { serverDate } from '$lib/dates.js';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import OkText from '$lib/OkText.svelte';
	import { moments, reducedMotion, glowOnce } from '$lib/motion';
	import { weightFlash, readSeen, writeSeen, showAchievements } from '$lib/achieve';
	import { progress } from '$lib/progressField.js';
	import { holder } from '$lib/gesture';
	import { fmtNum } from '$lib/chart';
	import { dayKey } from '$lib/phase';
	import { readProfile, saveProfile, validateProfile, profileValues, profileField } from '$lib/profile';
	import {
		MEASURES, MEASURE, measureValue, inputValue, bodyLog, saveEntry, series, latest, trend, movingAverage,
		weeklyRate, goalForecast, bmi, bmiClass, waistToHeight, whtrClass, goalStand, profileFromLog, milestoneState, milestoneView, chartMilestones, weeksUntil
	} from '$lib/body';
	import {
		bodyMore, syncGoalStart, markSeen, ownDefs, ownValues, formMeasures, hiddenMeasures, usedDefs, activeCount,
		unitSuffix, moreValue, rangeFor, moreSeries, checkDef, addDef, hideMeasure, showMeasure, saveMoreEntry,
		updateMore, deleteDay, MORE_ACTIVE_MAX
	} from '$lib/bodyMore';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster, showHandoff } from '$lib/toast.svelte.js';
	import { hiddenIds, onDeleteWait } from '$lib/deleteHidden';
	import Flag from '@lucide/svelte/icons/flag';
	import Check from '@lucide/svelte/icons/check';
	import Target from '@lucide/svelte/icons/target';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PageHeader from '$lib/PageHeader.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Message from '$lib/Message.svelte';
	import KpiRow from '$lib/KpiRow.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import ActivityRow from '$lib/ActivityRow.svelte';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Plus from '@lucide/svelte/icons/plus';
	import { readActivityQueue, onActivityQueue, flushActivitiesIfWaiting, readUploadedActivities } from '$lib/activityOutbox';
	import { energyRef } from '$lib/nutrition';
	import { knownEntries, cachedStatsData, buildActivities } from '$lib/stats';
	import { cachedCatalog } from '$lib/data';
	import Images from '@lucide/svelte/icons/images';
	import Camera from '@lucide/svelte/icons/camera';
	import { photosAvailable, countServerPhotos, waitingText } from '$lib/photos';
	import { readPhotoQueue, onPhotoQueue } from '$lib/photoQueue';
	import { bodyGoalLine, activitySavedLine } from '$lib/momentLines.js';
	import EntryCard from './EntryCard.svelte';
	import GoalCard from './GoalCard.svelte';
	import ExtraValues from './ExtraValues.svelte';
	import TrendSection from './TrendSection.svelte';
	import MilesSection from './MilesSection.svelte';
	import EntriesSection from './EntriesSection.svelte';
	import EnergySection from './EnergySection.svelte';
	import MethodInfo from './MethodInfo.svelte';
	import EditSheet from './EditSheet.svelte';
	import AddMeasureSheet from './AddMeasureSheet.svelte';
	import GoalSheet from './GoalSheet.svelte';
	import { setBody } from './context.js';

	const RANGES = [['30', '30 T', 30], ['90', '90 T', 90], ['365', '1 J', 365], ['all', 'Alle', null]];
	const RANGE_OPTS = RANGES.map(([key, label]) => ({ key, label }));
	const emptyForm = () => ({ kg: '' });
	const today = () => dayKey(new Date());

	let log = $state(bodyLog.get());
	let prof = $state(readProfile());
	let profLock = $state(!!profileField.locked?.());
	const pv = $derived(profileValues(prof));
	let more = $state(bodyMore.get());
	// Verschlüsselt und auf diesem Gerät noch nicht entsperrt (F-E3): eigene Messwerte sind unbekannt, nicht leer.
	let moreLocked = $state(bodyMore.locked());
	// Körperdaten verschlüsselt und auf diesem Gerät gesperrt (F-E4, 7.8): kein Eintragen, kein leerer Verlauf.
	let logLocked = $state(bodyLog.locked());
	// Erst nach dem Abgleich prüfen, ob der Start der Zwischenziele passt und was neu erreicht ist, damit ein anderes
	// Gerät den Hinweis nicht ein zweites Mal auslöst.
	let ready = $state(false);
	let mileMsg = $state('');

	let fDate = $state(today());
	let form = $state(emptyForm());
	// Eingetippt, aber noch nicht gespeichert: Ein Update lädt dann nicht neu (appUpdate.js).
	const formDirty = $derived(Object.values(form).some((v) => String(v ?? '').trim()));
	// L-V10/L-V20 (Mischregel C, G08): eine einzige fehlende Angabe sperrt „Eintragen“, der Grund steht darüber
	const fFuture = $derived(!!fDate && fDate > today());
	const formBlock = $derived(fFuture ? 'Datum liegt in der Zukunft' : !formDirty ? 'Gewicht eingeben' : '');
	let formMsg = $state(null);
	let formErr = $state(null); // { key, text }: Feld mit dem Fehler der letzten Prüfung, Text steht am Feld
	// „Körperfett, Umfänge und mehr“: Textknopf statt Disclosure (Verschlanken N12, V8 b), Feldfehler öffnen ihn
	let moreOpen = $state(false);
	// Ausblenden ist selten (UX-Prüfung V35, Ebene 1 Regel 10): Augen-Knöpfe erst im Modus „Felder anpassen“
	let adjusting = $state(false);
	$effect(() => { if (!moreOpen) adjusting = false; });
	let infoOpen = $state({}); // Blasen der Info-Knöpfe in „Weitere Werte“
	const toast = toaster();

	// Eintragen: sichtbare Standardwerte und aktive eigene Messwerte (P4-3), ausgeblendete zum Wiederzeigen.
	const fields = $derived(moreLocked ? formMeasures({ ...more, defs: [] }) : formMeasures(more));
	const hidden = $derived(moreLocked ? hiddenMeasures({ ...more, defs: [] }) : hiddenMeasures(more));
	const ownFull = $derived(activeCount(more) >= MORE_ACTIVE_MAX);
	// Messwerte, die dieser Stand kennt; fremde eines neueren Clients bleiben gespeichert, aber ohne Anzeige.
	const own = $derived(ownDefs(more));
	// Ein Tag in der Liste „Einträge“: Standardwerte aus body_log, eigene aus body_more.log.
	const days = $derived.by(() => {
		const byDay = new Map(log.map((e) => [e.date, { date: e.date, std: e, own: {} }]));
		for (const e of more.log) {
			const v = ownValues(more, e.v);
			if (Object.keys(v).length) byDay.set(e.date, { date: e.date, std: byDay.get(e.date)?.std ?? { date: e.date }, own: v });
		}
		return [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
	});
	const existing = $derived(days.find((e) => e.date === fDate));
	// Heute schon eingetragen (V14 a, N17): statt des Formulars eine Zeile „Heute 78,4 kg · Ändern · + Tag“; beide
	// öffnen das Formular an derselben Stelle, der Ersetzen-Hinweis steht erst dort.
	const todayDay = $derived(days.find((e) => e.date === today()));
	let formOpen = $state(false);
	// Kommt der heutige Eintrag erst mit dem Abgleich (anderes Gerät), bleibt ein schon benutztes Formular stehen:
	// Fokus öffnet es (`formOpen`), Eingetipptes hält es offen – sonst verschwänden Werte und `data-unsaved` mitten im Tippen.
	const compact = $derived(!!todayDay && !formOpen && !formDirty);
	function openForm(date) {
		fDate = date;
		formErr = null;
		formMsg = null;
		formOpen = true;
		tick().then(() => document.getElementById('f-kg')?.focus());
	}
	const yesterday = () => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - 1); return dayKey(d); };
	function closeForm() {
		form = emptyForm();
		formErr = null;
		fDate = today();
		formOpen = false;
	}

	let metric = $state('kg');
	let range = $state('90');
	let showAll = $state(false);

	const kgS = $derived(series(log, 'kg'));
	const lastKg = $derived(kgS.at(-1) ?? null);
	const avg = $derived(movingAverage(kgS));
	const rate = $derived(weeklyRate(kgS));
	const change = $derived(trend(log, 30));
	// Zwischenziele nur zum gespeicherten Start desselben Ziels; sonst setzt der $effect unten erst einen neuen Start.
	const goalStart = $derived(more.goal && pv.goal_kg != null && Math.round(more.goal.kg * 100) === Math.round(pv.goal_kg * 100) ? more.goal : null);
	const goal = $derived(goalForecast(lastKg?.value, pv.goal_kg, rate, new Date(), { start: goalStart?.start ?? null }));
	const miles = $derived(milestoneState(avg, goalStart, { rate }));
	// Kachel misst „erreicht“ am letzten Eintrag, die Zwischenziele am Ø 7 Tage: Ist das Ziel laut Kachel erreicht,
	// entfällt die Unterzeile, sonst stünde „erreicht“ neben einem offenen Zwischenziel.
	const held = $derived(goalStand(log, goalStart, pv.goal_kg) === 'held');
	const nextMile = $derived(miles?.next && !miles.next.goal && !goal?.reached && !held ? miles.next : null);
	const mileView = $derived(milestoneView(miles));
	const mileTeaser = $derived.by(() => {
		if (!miles) return '';
		const reached = miles.list.filter((x) => x.reached).length;
		const next = miles.next ? (miles.next.goal ? ` · als Nächstes dein Ziel ${fmt(miles.next.kg)}\u00a0kg` : ` · nächstes ${fmt(miles.next.kg)}\u00a0kg`) : '';
		return `${reached} von ${miles.list.length} erreicht${next}`;
	});
	// Zwischenziel-Ring oben (Refresh 8. 12. 2026, Mockup „Körper“): Anteil vom zuletzt erreichten Zwischenziel (bzw.
	// dem Start) bis zum nächsten, gemessen am Ø 7 Tage; darunter die geschafften. Nur mit offenem nächsten Ziel.
	const ring = $derived.by(() => {
		if (!miles?.next || miles.current == null || !goalStart || held) return null;
		const done = miles.list.filter((x) => x.reached);
		const from = done.at(-1)?.kg ?? goalStart.start;
		const span = Math.abs(from - miles.next.kg);
		const frac = span ? Math.max(0, Math.min(1, Math.abs(from - miles.current) / span)) : 0;
		return { frac, next: miles.next, current: miles.current, done: done.filter((x) => !x.goal).slice(-3).map((x) => x.kg) };
	});
	const bmiV = $derived(bmi(lastKg?.value, pv.height_cm));
	const waist = $derived(latest(log, 'waist'));
	const whtr = $derived(waistToHeight(waist?.value, pv.height_cm));
	const fat = $derived(latest(log, 'fat'));
	const fatChange = $derived(trend(log, 30, new Date(), 'fat'));

	// Wert-Auswahl: Standardwerte mit Eintrag (Gewicht immer), dann eigene mit mindestens einem Wert, auch ausgeblendete.
	const stdMetrics = $derived(MEASURES.filter((x) => x.key === 'kg' || log.some((e) => e[x.key] != null)));
	const ownMetrics = $derived(usedDefs(more));
	const metrics = $derived([...stdMetrics, ...ownMetrics]);
	// Verschwindet der letzte Wert des gewählten Maßes, zeigt der Verlauf wieder das Gewicht.
	const shown = $derived(metrics.some((x) => x.key === metric) ? metric : 'kg');
	const m = $derived(metrics.find((x) => x.key === shown) ?? MEASURE.kg);
	const chart = $derived.by(() => {
		const all = MEASURE[shown] ? series(log, shown) : moreSeries(more, shown);
		const days = RANGES.find((r) => r[0] === range)[2];
		const from = days ? dayKey(new Date(Date.now() - days * 864e5)) : '';
		const inRange = (p) => p.date >= from;
		const toPt = (p) => ({ date: new Date(p.date + 'T12:00'), value: p.value });
		const pts = all.filter(inRange).map(toPt);
		// 7-Tage-Mittel über den ganzen Verlauf rechnen, damit der Anfang des Ausschnitts nicht zu wenig Werte hat.
		const tr = shown === 'kg' ? movingAverage(all).filter(inRange).map(toPt) : null;
		const g = shown === 'kg' ? pv.goal_kg : null;
				const marks = shown === 'kg' ? chartMilestones(miles).map((x) => ({ value: x.kg, label: `Zwischenziel ${fmt(x.kg)}\u00a0kg${x.reached ? ' erreicht' : ''}`, reached: !!x.reached })) : [];
		// Die Skala folgt den Werten und dem nächsten Zwischenziel, nicht dem fernen Ziel (31. 12. 2026); Ziel nur, wenn es hineinfällt
		const next = shown === 'kg' ? chartMilestones(miles).find((x) => !x.reached)?.kg : null;
		const vals = pts.concat(tr ?? []).map((p) => p.value).concat(next ?? []);
		const lo = Math.min(...vals), hi = Math.max(...vals);
		const near = g != null && g >= lo - 1 && g <= hi + 1;
		return { pts, tr, goal: near ? g : null, marks, reach: next != null ? [next] : [], yMin: vals.length ? Math.floor(lo - 1) : 0, older: all.length > pts.length };
	});

	const fmt = (v, d = 1) => fmtNum(v, d);
	const signed = (v, unit = '') => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v))}${unit ? `\u00a0${unit}` : ''}`;
	const fmtDay = (key, opts = { day: 'numeric', month: 'numeric', year: 'numeric' }) => new Date(key + 'T12:00').toLocaleDateString('de-AT', opts);
	/** Zeile eines Tages: Standardwerte, dann eigene wie Umfänge („Wade 38 cm“), auch ausgeblendete. */
	const entryText = (day) => [
		...MEASURES.filter((x) => day.std[x.key] != null).map((x) => (x.key === 'kg' ? `${fmt(day.std.kg)}\u00a0kg` : `${x.label} ${fmt(day.std[x.key])}\u00a0${x.unit}`)),
		...own.filter((d) => day.own[d.key] != null).map((d) => `${d.label} ${fmt(day.own[d.key])}${unitSuffix(d.unit)}`)
	].join(' · ');
	// Rückfrage im Sheet (V22): Fokus auf „Abbrechen“, nie auf „Ja, löschen“
	const shortDay = (key) => fmtDay(key, { day: 'numeric', month: 'numeric' });
	const lastLabel = (key) => (key === today() ? 'heute' : key === yesterday() ? 'gestern' : `am ${shortDay(key)}`);
	/** Zeile der Liste „Zwischenziele“: Zustand, Icon und Text (Musterbuch `charts` → „Zwischenziele“). */
	function mileRow(x) {
		const isNext = miles.next?.kg === x.kg && miles.next?.goal === x.goal;
		const state = x.reached ? 'done' : isNext ? 'next' : 'open';
		const when = isNext ? weeksUntil(miles.next.date) : '';
		const meta = x.reached ? `erreicht am ${shortDay(x.reached)}` : isNext ? ['nächstes', when].filter(Boolean).join(' · ') : 'danach';
		return { state, icon: x.reached ? Check : x.goal ? Target : Flag, meta: x.goal ? (x.reached || isNext ? `Ziel · ${meta}` : 'Ziel') : meta };
	}
	// Erfolgsmoment (V45): was erreicht ist und wie weit es zum nächsten ist, statt einer bloßen Statuszeile
	function mileText(kgs) {
		const g = miles?.list.find((x) => x.goal);
		if (g && kgs.includes(g.kg)) return bodyGoalLine(`${fmt(g.kg)}\u00a0kg`, showAchievements(progress.get()));
		const list = kgs.map((v) => `${fmt(v)}\u00a0kg`);
		const done = list.length > 1 ? `Zwischenziele ${list.slice(0, -1).join(', ')} und ${list.at(-1)} erreicht` : `Zwischenziel ${list[0]} erreicht`;
		const next = miles?.next;
		const rest = next && miles.current != null ? Math.abs(miles.current - next.kg) : null;
		if (rest == null || rest < 0.1) return `${done}.`;
		return `${done}. Noch ${fmt(Math.round(rest * 10) / 10)}\u00a0kg bis ${next.goal ? 'zum Ziel ' : ''}${fmt(next.kg)}\u00a0kg.`;
	}
	let ringEl = $state(null);
	let msgEl = $state(null); // Ziel erreicht: kein Ring mehr, dann leuchtet die Zeile
	// Start der Zwischenziele angleichen (Ziel anderswo geändert) und neu Erreichtes einmal melden. Schreibt nur hier,
	// nie beim Rendern; nach dem Schreiben kommt der neue Stand über bodyMore.on() und die Bedingung ist erfüllt.
	$effect(() => {
		if (!ready) return;
		if (syncGoalStart({ goalKg: pv.goal_kg, log: $state.snapshot(log), profileKg: pv.weight_kg })) return;
		const fresh = miles?.fresh ?? [];
		if (!fresh.length) return;
		mileMsg = mileText(fresh);
		markSeen(fresh);
		// einmal leuchten, als Feier (Schalter „Erfolge zeigen“, Reihenfolge der Momente)
		moments.add({ kind: 'meilenstein', play: () => { const el = ringEl || msgEl; return reducedMotion() || !el ? 0 : (glowOnce(el, { tone: 'ok' }), 900); } });
	});

	const WHTR_TEXT = { gesund: 'gesunder Bereich', 'erhöht': 'erhöhtes Gesundheitsrisiko', hoch: 'weiter erhöhtes Risiko' };

	/** Datums-Chip (N12): „Heute, 5.12.“, „Gestern, 4.12.“, sonst „Do, 3.12.“; der Name des Felds bleibt „Tag“. */
	function chipDay(key) {
		if (!key) return 'Tag wählen';
		const d = new Date(key + 'T12:00');
		const dm = d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' });
		const yest = new Date(today() + 'T12:00');
		yest.setDate(yest.getDate() - 1);
		if (key === today()) return `Heute, ${dm}`;
		if (key === dayKey(yest)) return `Gestern, ${dm}`;
		// L-V20: „Mi., 1.1.2031“, das Jahr nur bei einem anderen Jahr
		const wd = d.toLocaleDateString('de-AT', { weekday: 'short' }).replace(/\.?$/, '.');
		return `${wd}, ${dm}${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() : ''}`;
	}
	function openPicker(e) {
		try { e.currentTarget.showPicker?.(); } catch { /* ohne showPicker öffnet der Browser selbst */ }
	}

	// Kennzahlenzeile (N13, L-V09): nur Ø 7 Tage und 30 Tage. Das letzte Gewicht steht schon in der Eingabe („zuletzt …“)
	// bzw. in der Zeile „Heute …“, das Ziel in der Ziel-Karte; ohne Ziel bleibt „Ziel festlegen“ als Handlung.
	const kpis = $derived([
		avg.length > 1 && { key: 'avg', label: 'Ø 7 Tage', value: fmt(avg.at(-1).value), unit: 'kg', lines: [`Stand ${lastLabel(avg.at(-1).date)}`] },
		change && { key: 'change', label: '30 Tage', value: signed(change.diff), unit: 'kg', lines: [`seit ${fmtDay(change.from.date, { day: 'numeric', month: 'numeric' })}`] },
		pv.goal_kg == null && { key: 'goal', label: 'Ziel', action: 'Ziel festlegen', onclick: openGoal }
	].filter(Boolean));
	// Ziel-Karte (L-V09): Ziel mit „Ändern“, Ring zum nächsten Zwischenziel und wie weit es noch ist, am Ø 7 Tage.
	const goalLine = $derived.by(() => {
		if (pv.goal_kg == null) return null;
		// erreicht am letzten Eintrag (wie bisher die Ziel-Kachel); die Zwischenziele messen weiter am Ø 7 Tage
		if (goal?.reached) return { eyebrow: '', value: 'Erreicht', sub: [goal.past ? `${fmt(goal.past)}\u00a0kg ${goal.rest > 0 ? 'unter' : 'über'} dem Ziel` : 'am letzten Eintrag'], ok: true };
		if (held) return { eyebrow: 'Ziel gehalten', value: `${fmt(Math.abs(goal.rest))}\u00a0kg ${goal.rest > 0 ? 'darunter' : 'darüber'}`, sub: ['bis 1\u00a0kg ist normal'], ok: true };
		if (ring) {
			const rest = Math.round(Math.abs(ring.current - ring.next.kg) * 10) / 10;
			const when = ring.next.date ? weeksUntil(ring.next.date) : '';
			return ring.next.goal
				? { eyebrow: 'Bis zum Ziel', value: `noch ${fmt(rest)}\u00a0kg`, sub: [when].filter(Boolean) }
				: { eyebrow: 'Nächstes Zwischenziel', value: `${fmt(ring.next.kg)}\u00a0kg`, sub: [`noch ${fmt(rest)}\u00a0kg`, when].filter(Boolean) };
		}
		if (!goal) return { eyebrow: '', value: '', sub: ['Erst Gewicht eintragen, dann zeigt die Karte den Weg zum Ziel.'] };
		return { eyebrow: 'Bis zum Ziel', value: `noch ${fmt(Math.abs(goal.rest))}\u00a0kg`, sub: [] };
	});

	// „Weitere Werte“ (N13): BMI, Taille/Größe, Körperfett mit Einordnung, Prognose und nächstes Zwischenziel;
	// was fehlt, steht nur als Handlung da („Größe eintragen“, „Taille messen“), nie als „–“.
	const canField = (key) => fields.some((x) => x.key === key);
	const bmiSub = $derived(bmiV != null ? bmiClass(bmiV) : '');
	const whtrSub = $derived(whtr == null ? '' : bmiV != null && bmiV >= 35 ? 'bei BMI ab 35 nicht eingeordnet' : (WHTR_TEXT[whtrClass(whtr)] ?? 'unter 0,4'));
	const fatSub = $derived(fatChange ? `${signed(fatChange.diff, '%')} seit ${fmtDay(fatChange.from.date, { day: 'numeric', month: 'numeric' })}` : fat ? fmtDay(fat.date) : '');
	const forecast = $derived(goal && !goal.reached && !held && goal.date ? `ca.\u00a0${goal.date.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' })} bei ${signed(rate, 'kg')}/Woche` : '');
	const extraMissing = $derived([!waist && canField('waist') && 'Taille', !fat && canField('fat') && 'Körperfett'].filter(Boolean));
	// Teaser: Werte fett, fehlende als Handlung („Taille und Körperfett eintragen“), sonst die Prognose
	const teaserParts = $derived.by(() => {
		const out = [];
		if (bmiV != null) out.push({ text: 'BMI', value: fmt(bmiV) });
		else if (!pv.height_cm) out.push({ text: 'Größe eintragen' });
		if (whtr != null) out.push({ text: 'Taille/Größe', value: fmt(whtr, 2) });
		if (fat) out.push({ text: 'Körperfett', value: `${fmt(fat.value)}\u00a0%` });
		if (extraMissing.length) out.push({ text: `${extraMissing.join(' und ')} eintragen` });
		if (!out.length && forecast) out.push({ text: 'Prognose zum Ziel' });
		if (!out.length && nextMile) out.push({ text: 'Nächstes Zwischenziel', value: `${fmt(nextMile.kg)}\u00a0kg` });
		return out;
	});
	// Leerer Zustand (Ebene 1, Regel 7): ohne Einträge kein „Weitere Werte“; die Kennzahlenzeile bietet nur „Ziel festlegen“
	const extraAny = $derived(log.length > 0 && (bmiV != null || !pv.height_cm || whtr != null || !!fat || !!forecast || !!nextMile || extraMissing.length > 0));

	/** Leeres Feld im Formular zeigen: „Körperfett, Umfänge und mehr“ öffnen und das Feld fokussieren. */
	async function focusField(key) {
		formOpen = true;
		moreOpen = true;
		await tick();
		const el = document.getElementById(`f-${key}`);
		el?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
		el?.focus({ preventScroll: true });
	}

	/**
	 * Eingaben prüfen: { std, own } (Standardwerte für body_log, eigene für body_more) oder { error: { key, text } } (Text
	 * steht am Feld). `list` = die Felder; leere: `keepEmpty` = als '' mitgeben (löschen).
	 */
	/** L-V19: Fehlertext mit Feldname und Bereich („Körpergewicht 30–250 kg“). */
	const rangeText = (x) => `${x.key === 'kg' && !x.own ? 'Körpergewicht' : x.label} ${fmt(x.min, 1)}–${fmt(x.max, 1)}${unitSuffix(x.unit)}`;
	/** Prüfen beim Verlassen des Felds (L-V19), nie während des Tippens; ein korrigiertes Feld verliert den Fehler. */
	function checkField(x) {
		const r = collect(form, false, [x]);
		if (r.error) formErr = r.error;
		else if (formErr?.key === x.key) formErr = null;
	}
	// Ein behobener Fehler verschwindet schon beim Tippen: verschwände er erst beim Verlassen, rückte der Knopf darunter
	// zwischen Drücken und Loslassen weg und der Tipp ginge ins Leere.
	function recheck(x) {
		if (formErr?.key === x.key && !collect(form, false, [x]).error) formErr = null;
	}
	function collect(values, keepEmpty, list) {
		const std = {}, own = {};
		for (const x of list) {
			const raw = String(values[x.key] ?? '').trim();
			const into = x.own ? own : std;
			if (!raw) { if (keepEmpty) into[x.key] = ''; continue; }
			if ((x.own ? moreValue(x, raw) : measureValue(x.key, raw)) == null) {
				return { error: { key: x.key, text: rangeText(x) } };
			}
			into[x.key] = raw;
		}
		return { std, own };
	}

	async function afterSave(keys, setMsg = () => {}) {
		if (!metrics.some((x) => x.key === metric)) metric = 'kg'; // letzter Wert des gewählten Maßes gelöscht
		profileFromLog(log, keys);
		await Promise.all([bodyLog.sync(), bodyMore.sync()]);
		profileFromLog(bodyLog.get(), keys); // nach dem Zusammenführen kann ein anderes Gerät Neueres haben
		if (bodyLog.pending() || bodyMore.pending()) setMsg('Auf dem Gerät gespeichert – wird hochgeladen, sobald Netz da ist.');
	}

	/** Nach einem erfolglosen Speicherversuch das markierte Feld zeigen (wie „Nachtragen“): die Meldung steht am Feld. */
	async function showFirstError(root) {
		await tick();
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		document.querySelector(`${root} [aria-invalid="true"]`)?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
	}

	function save() {
		if (!fDate || fDate > today()) { formErr = null; return; }
		const r = collect(form, false, [MEASURE.kg, ...fields]);
		formErr = r.error ?? null;
		if (r.error) {
			formMsg = { text: 'Bitte das markierte Feld prüfen.', ok: false };
			if (r.error.key !== 'kg') moreOpen = true;
			showFirstError('main');
			return;
		}
		if (!Object.keys(r.std).length && !Object.keys(r.own).length) { formMsg = { text: 'Bitte mindestens einen Wert eintragen.', ok: false }; return; }
		const day = fDate;
		if (Object.keys(r.std).length) log = saveEntry(day, r.std);
		if (Object.keys(r.own).length) more = saveMoreEntry(day, r.own);
		form = emptyForm();
		fDate = today();
		formOpen = false;
		formMsg = { text: 'Gespeichert', ok: true };
		afterSave(Object.keys(r.std), (t) => (formMsg = { text: t, ok: true }));
		flashEntry(day);
	}
	// F3 b: Nach dem Eintragen wird die Zeile „Heute …“ einmal 1 s --success-soft (nur Deckkraft), höchstens einmal je
	// Tag (gemeinsam mit der Gewichtszeile auf Start); dabei zeichnet sich nur das Häkchen ohne Ring (D8 b). Moment `gewicht`.
	// Nur für einen Eintrag von heute: Ein nachgetragener Tag ändert die Zeile „Heute …“ nicht und verbraucht den Moment nicht.
	let entryFx = $state(false);
	let entryFlashDay = $state(false);
	function flashEntry(day) {
		if (day !== today()) { entryFlashDay = false; return; }
		const r = weightFlash(readSeen(), day);
		writeSeen(r.next);
		entryFlashDay = r.flash;
		if (!r.flash) return;
		moments.add({ kind: 'gewicht', play: () => { if (reducedMotion()) return 0; entryFx = true; setTimeout(() => (entryFx = false), 1100); return 1000; } });
	}

	// Ausblenden (Standard über `hide`, eigene über `off`): nur die Anzeige im Formular, Werte bleiben; 5 s Rückgängig.
	// Gesperrt (verschlüsselt, nicht entsperrt) gibt es den Knopf nicht: Es würde nichts gespeichert.
	function hideField(x) {
		if (moreLocked) return;
		more = updateMore((cur) => hideMeasure(cur, x.key));
		delete form[x.key];
		if (formErr?.key === x.key) formErr = null;
		toast.show(`${x.label} ausgeblendet`, () => (more = updateMore((cur) => showMeasure(cur, x.key))));
	}
	function showField(x) {
		more = updateMore((cur) => showMeasure(cur, x.key));
	}

	// Sheet „Neuer Messwert“: Fehler erst nach dem ersten Versuch (Leitlinie „Einfach“). Eingaben und Prüfergebnis
	// werden gehalten, damit der Inhalt beim Ausblenden stehen bleibt (nach „Wieder zeigen“ ist der Messwert sonst
	// nicht mehr ausgeblendet und das Sheet spränge auf das Anlegeformular).
	const keepAdd = holder();
	const keepCheck = holder();
	let add = $state(null);
	const av = $derived(keepAdd(add));
	const ac = $derived(keepCheck(add ? checkDef(more, add) : null) ?? { errors: {}, revive: null });
	const addErr = $derived(av?.tried ? ac.errors : {});
	function openAdd() {
		add = { label: '', unit: 'cm', min: '10', max: '200', tried: false };
		rangeOpen = false;
	}
	// L-V16: Bereich aus der Einheit (G), zugeklappt und änderbar
	let rangeOpen = $state(false);
	function pickUnit(u) {
		add.unit = u;
		const [lo, hi] = rangeFor(u);
		add.min = String(lo);
		add.max = String(hi);
	}
	const rangeSummary = (v) => `Erlaubter Bereich: ${fmt(Number(String(v.min).replace(',', '.')))}–${fmt(Number(String(v.max).replace(',', '.')))}${unitSuffix(v.unit)}`;
	function saveAdd() {
		add.tried = true;
		const r = addDef(more, $state.snapshot(add));
		if (r.errors) { if (r.errors.min || r.errors.max) rangeOpen = true; return; }
		// Name vor dem Speichern lesen: danach ist der Messwert nicht mehr ausgeblendet und die Prüfung ohne `revive`.
		const name = r.revived ? ac.revive.label : add.label.trim();
		more = updateMore(() => r.more);
		formMsg = { text: r.revived ? `${name} wird wieder gezeigt.` : `Messwert „${name}“ hinzugefügt.`, ok: true };
		add = null;
		bodyMore.sync();
	}

	// Eintrag bearbeiten / löschen
	const keepEdit = holder();
	let edit = $state(null);
	const ev = $derived(keepEdit(edit));
	// Beide Teile eines Tages: alle Standardwerte, dazu eigene, die aktiv sind oder an dem Tag einen Wert haben.
	function openEdit(day) {
		const fieldsOwn = moreLocked ? [] : own.filter((d) => !d.off || day.own[d.key] != null).map((d) => ({ ...d, own: true }));
		const values = Object.fromEntries([
			...MEASURES.map((x) => [x.key, inputValue(day.std[x.key])]),
			...fieldsOwn.map((d) => [d.key, inputValue(day.own[d.key])])
		]);
		edit = { date: day.date, own: fieldsOwn, values, err: null, confirm: false };
	}
	function saveEdit() {
		const r = collect(edit.values, true, [...MEASURES, ...edit.own]);
		edit.err = r.error ?? null;
		if (r.error) { showFirstError('[role="dialog"]'); return; }
		const date = edit.date, before = log.find((e) => e.date === date) || {};
		if (log.some((e) => e.date === date) || Object.values(r.std).some((v) => v !== '')) log = saveEntry(date, r.std);
		if (edit.own.length) more = saveMoreEntry(date, r.own);
		const after = log.find((e) => e.date === date) || {};
		edit = null;
		afterSave(MEASURES.map((x) => x.key).filter((k) => before[k] !== after[k]));
	}
	// Ein Tag ohne jeden Wert entfällt in beiden Feldern (body_log und body_more.log).
	function removeEdit() {
		if (!edit.confirm) { edit.confirm = true; return; }
		const date = edit.date, before = log.find((e) => e.date === date) || {};
		const moreBefore = more.log.find((e) => e.date === date);
		({ log, more } = deleteDay(date));
		edit = null;
		const keys = Object.keys(before).filter((k) => k !== 'date');
		afterSave(keys);
		// wie bei Einheit, Aktivität und Foto (U-030)
		toast.show(`Eintrag vom ${Number(date.slice(8))}.${Number(date.slice(5, 7))}. gelöscht`, () => {
			if (keys.length) log = saveEntry(date, Object.fromEntries(keys.map((k) => [k, before[k]])));
			if (moreBefore) more = saveMoreEntry(date, moreBefore.v);
			afterSave(keys);
		});
	}

	// Größe und Ziel (am Körperprofil)
	const keepGoal = holder();
	let goalEdit = $state(null);
	const gv = $derived(keepGoal(goalEdit));
	const goalErr = $derived(goalEdit ? validateProfile({ ...readProfile(), ...goalEdit }) : {});
	function openGoal() {
		goalEdit = { height_cm: prof.height_cm, goal_kg: prof.goal_kg ? String(prof.goal_kg).replace('.', ',') : '' };
	}
	function saveGoal() {
		if (goalErr.height_cm || goalErr.goal_kg) return;
		const prevGoal = { goal_kg: prof.goal_kg, start: bodyMore.get().goal ?? null };
		prof = { ...readProfile(), height_cm: goalEdit.height_cm, goal_kg: goalEdit.goal_kg };
		saveProfile(prof);
		// Neues Ziel = neuer Start der Zwischenziele (aktuelles Ø 7 Tage); dasselbe Ziel behält seinen Start.
		const v = profileValues(prof);
		const hadGoal = prevGoal.goal_kg != null && prevGoal.goal_kg !== '';
		syncGoalStart({ goalKg: v.goal_kg, log: $state.snapshot(log), profileKg: v.weight_kg });
		goalEdit = null;
		// Leeres Feld = kein Ziel, mit dem gleichen Rückgängig wie „Ziel entfernen“ (L-V15)
		if (hadGoal && v.goal_kg == null) goalUndo(prevGoal);
	}
	// L-V15: eigener Knopf „Ziel entfernen“ mit Rückgängig; stellt Ziel und Start der Zwischenziele wieder her
	function removeGoal() {
		const before = { goal_kg: prof.goal_kg, start: bodyMore.get().goal ?? null };
		prof = { ...readProfile(), goal_kg: '' };
		saveProfile(prof);
		syncGoalStart({ goalKg: null, log: $state.snapshot(log), profileKg: profileValues(prof).weight_kg });
		goalEdit = null;
		goalUndo(before);
	}
	function goalUndo(before) {
		toast.show('Ziel entfernt.', () => {
			prof = { ...readProfile(), goal_kg: before.goal_kg };
			saveProfile(prof);
			if (before.start && !bodyMore.locked()) bodyMore.set({ ...bodyMore.get(), goal: before.start });
		});
	}

	// Sonstige Aktivitäten (außerhalb des Studios, Ebene 2): die letzten 3 aus Server und Warteschlange; wartende gehen vor.
	const ACT_NOTICE = { gespeichert: ['ok', 'Aktivität gespeichert.'], wartet: ['status', 'Aktivität gespeichert – wird später hochgeladen.'], geloescht: ['ok', 'Aktivität gelöscht.'] };
	let actNotice = $state(null);
	let actServer = $state(null); // null = lädt
	let actOffline = $state(false);
	let actQueue = $state(readActivityQueue());
	// Eben hochgeladen: bleibt sichtbar, auch wenn ein gleichzeitig laufender Abruf ihn noch nicht kannte.
	let actUploaded = $state([]);
	// Gerade gelöscht und noch zurückholbar (L-W05)
	let hiddenActs = $state(hiddenIds());
	const activities = $derived.by(() => {
		const waiting = new Set(actQueue.map((a) => a.client_id));
		const known = new Set((actServer || []).map((a) => a.id));
		const server = actServer ? [...actServer, ...actUploaded.filter((a) => !known.has(a.id))] : null;
		return [
			...actQueue.map((a) => ({ ...a, pending: true, href: `/koerper/aktivitaet?pending=${encodeURIComponent(a.client_id)}&von=koerper` })),
			...(server || []).filter((a) => !waiting.has(a.client_id) && !hiddenActs.has(a.id)).map((a) => ({ ...a, href: `/koerper/aktivitaet?id=${encodeURIComponent(a.id)}&von=koerper` }))
		]
			.sort((x, y) => serverDate(y.started) - serverDate(x.started))
			.slice(0, 3);
	});
	// „Energie und Eiweiß“ (P56-1): nur lokale Daten (Auswertungs-Cache, Outbox, Warteschlange), auch offline.
	const energy = $derived.by(() => {
		void actQueue; void log; void prof;
		const data = cachedStatsData();
		return energyRef({
			profile: pv,
			log,
			entries: knownEntries(data, cachedCatalog()),
			activities: buildActivities(data, actQueue, readUploadedActivities()),
			now: new Date()
		});
	});
	const kcal = (x) => fmtNum(x, 0);
	const ACT_FIELDS = 'id,started,duration_min,type,intensity,km,client_id';
	async function loadActivities() {
		try {
			actServer = (await pb.collection('activities').getList(1, 3, { sort: '-started', fields: ACT_FIELDS })).items;
			actOffline = false;
		} catch {
			actServer = actServer ?? [];
			actOffline = true;
		}
	}

	// Fortschrittsfotos (P4-6): nur eine Link-Zeile mit der Anzahl, keine Vorschaubilder im Tab (3.4.3). Seit P4-7 auch
	// für Konten mit Verschlüsselung; für alle erst, wenn man sie einrichten kann (`photosAvailable`, F-E4).
	// reaktiv: Der Abgleich der Anmeldung beim Start (Layout) kann `e2e_on` erst nach dem Öffnen bringen
	let photosOn = $state(photosAvailable(pb.authStore.record));
	let photoServer = $state(null); // Anzahl am Server, null = unbekannt (offline bzw. lädt)
	let photoWaiting = $state(0);
	// Ohne Serverstand keine Gesamtzahl: „1 Foto“ sähe aus, als wären die übrigen weg. Dann nur die wartenden.
	const photoLine = $derived(photoServer === null ? (photoWaiting ? `Fotos ansehen und vergleichen · ${waitingText(photoWaiting)}` : 'Fotos ansehen und vergleichen') : photoServer + photoWaiting === 0 ? 'Noch keine Fotos' : `${photoServer + photoWaiting} ${photoServer + photoWaiting === 1 ? 'Foto' : 'Fotos'}`);
	async function loadPhotoCount() {
		photoWaiting = (await readPhotoQueue()).length;
		try { photoServer = await countServerPhotos(); } catch { /* offline: nur wartende */ }
	}

	onMount(() => {
		showHandoff(toast);
		if (!pb.authStore.isValid) { goto('/'); return; }
		const offPhotos = onPhotoQueue(() => { if (photosOn) loadPhotoCount(); });
		const offPhotoAuth = pb.authStore.onChange(() => {
			if (photosOn || !photosAvailable(pb.authStore.record)) return;
			photosOn = true;
			loadPhotoCount();
		});
		if (photosOn) loadPhotoCount();
		const q = new URLSearchParams(location.search);
		const n = q.get('aktivitaet');
		if (ACT_NOTICE[n]) {
			actNotice = n === 'gespeichert' ? ['ok', activitySavedLine(Number(q.get('min')) || 0, q.has('doppelt'))] : ACT_NOTICE[n];
			history.replaceState(history.state, '', location.pathname);
		}
		const offBody = bodyLog.on((v, st) => { log = v; logLocked = !!st?.locked; });
		const offProf = profileField.on((_, st) => { prof = readProfile(); profLock = !!st?.locked; });
		const offMore = bodyMore.on((v, st) => { more = v; moreLocked = !!st?.locked; });
		// Eben hochgeladen: in die Liste übernehmen, bis der nächste Abruf ihn ohnehin bringt.
		const offAct = onActivityQueue((items, uploaded) => {
			actQueue = items;
			if (uploaded) actUploaded = [...actUploaded.filter((a) => a.id !== uploaded.id), uploaded];
		});
		// Mitteilung „Kurz auf die Waage?“ (L-W04) öffnet /koerper?wiegen: Formular für heute mit dem Gewichtsfeld im Fokus
		const weighNow = new URLSearchParams(location.search).has('wiegen');
		if (weighNow) history.replaceState(history.state, '', location.pathname);
		Promise.all([bodyLog.sync(), profileField.sync(), bodyMore.sync()]).finally(() => {
			ready = true;
			if (weighNow && !logLocked) openForm(today());
		});
		loadActivities();
		flushActivitiesIfWaiting(); // nach einem gescheiterten Upload nicht erst beim nächsten Kaltstart
		const offWait = onDeleteWait(() => (hiddenActs = hiddenIds()));
		return () => { offBody(); offProf(); offMore(); offAct(); offPhotos(); offPhotoAuth(); offWait(); };
	});

	// Teile der Seite (context.js): Veränderliches als Getter, Funktionen und Konstanten fest
	setBody({
		get log() { return log; },
		get prof() { return prof; },
		get profLock() { return profLock; },
		get pv() { return pv; },
		get more() { return more; },
		get moreLocked() { return moreLocked; },
		get logLocked() { return logLocked; },
		get mileMsg() { return mileMsg; },
		get fDate() { return fDate; }, set fDate(v) { fDate = v; },
		get form() { return form; },
		get formDirty() { return formDirty; },
		get fFuture() { return fFuture; },
		get formBlock() { return formBlock; },
		get formMsg() { return formMsg; },
		get formErr() { return formErr; },
		get moreOpen() { return moreOpen; }, set moreOpen(v) { moreOpen = v; },
		get adjusting() { return adjusting; }, set adjusting(v) { adjusting = v; },
		get infoOpen() { return infoOpen; },
		get fields() { return fields; },
		get hidden() { return hidden; },
		get ownFull() { return ownFull; },
		get days() { return days; },
		get existing() { return existing; },
		get todayDay() { return todayDay; },
		get formOpen() { return formOpen; }, set formOpen(v) { formOpen = v; },
		get compact() { return compact; },
		get metric() { return metric; }, set metric(v) { metric = v; },
		get range() { return range; }, set range(v) { range = v; },
		get showAll() { return showAll; }, set showAll(v) { showAll = v; },
		get lastKg() { return lastKg; },
		get rate() { return rate; },
		get goal() { return goal; },
		get miles() { return miles; },
		get nextMile() { return nextMile; },
		get mileView() { return mileView; },
		get mileTeaser() { return mileTeaser; },
		get ring() { return ring; },
		get bmiV() { return bmiV; },
		get waist() { return waist; },
		get whtr() { return whtr; },
		get fat() { return fat; },
		get metrics() { return metrics; },
		get shown() { return shown; },
		get m() { return m; },
		get chart() { return chart; },
		get ringEl() { return ringEl; }, set ringEl(v) { ringEl = v; },
		get msgEl() { return msgEl; }, set msgEl(v) { msgEl = v; },
		get goalLine() { return goalLine; },
		get bmiSub() { return bmiSub; },
		get whtrSub() { return whtrSub; },
		get fatSub() { return fatSub; },
		get forecast() { return forecast; },
		get teaserParts() { return teaserParts; },
		get extraAny() { return extraAny; },
		get entryFx() { return entryFx; },
		get entryFlashDay() { return entryFlashDay; },
		get add() { return add; }, set add(v) { add = v; },
		get av() { return av; },
		get ac() { return ac; },
		get addErr() { return addErr; },
		get rangeOpen() { return rangeOpen; }, set rangeOpen(v) { rangeOpen = v; },
		get edit() { return edit; }, set edit(v) { edit = v; },
		get ev() { return ev; },
		get goalEdit() { return goalEdit; }, set goalEdit(v) { goalEdit = v; },
		get gv() { return gv; },
		get goalErr() { return goalErr; },
		get energy() { return energy; },
		RANGE_OPTS, canField, checkField, chipDay, closeForm, entryText, fmt, fmtDay,
		focusField, hideField, kcal, lastLabel, mileRow, openAdd, openEdit, openForm,
		openGoal, openPicker, pickUnit, rangeSummary, recheck, removeEdit, removeGoal, save,
		saveAdd, saveEdit, saveGoal, shortDay, showField, signed, today, yesterday
	});
</script>

<main>
	<PageHeader title="Körper" />
	{#if actNotice}<Message class="actnotice" kind={actNotice[0]} box text={actNotice[1]} />{/if}
	{#if mileMsg && !(goalLine && !logLocked)}<p class="milemsg" role="status" bind:this={msgEl}><OkText text={mileMsg} ok /></p>{/if}

	<!-- Desktop: Zwischenziel und Eintragen links, Verlauf und Aktivitäten rechts, Fotos und Energie unter der linken Spalte (dritte .tl-col, Spalten etwa gleich hoch, 18. 12. 2026; vorher Mockup DeskK) -->
	<div class="tl-cols"><div class="tl-col">
	{#if logLocked}
		<LockedNote text="Deine Körperdaten sind verschlüsselt und auf diesem Gerät noch gesperrt." />
	{:else}
	<EntryCard />

	<!-- L-V09 A: Aktivität und Fotos als beschriftete Knöpfe direkt unter der Eingabe -->
	<div class="kbtns" data-testid="body-actions">
		<a class="btn" href="/koerper/aktivitaet?neu&von=koerper"><Footprints aria-hidden="true" />Aktivität eintragen</a>
		{#if photosOn}<a class="btn" href="/koerper/fotos"><Camera aria-hidden="true" />Fotos</a>{/if}
	</div>

	<GoalCard />

	{#if kpis.length}
		<section aria-label="Kennzahlen">
			<KpiRow items={kpis} />
		</section>
	{/if}

	<ExtraValues />

	{/if}
	</div><div class="tl-col">
	{#if !logLocked}
	<TrendSection />

	<MilesSection />

	<EntriesSection />

	{/if}

	<section aria-labelledby="act-title">
		<div class="acthead"><SectionTitle icon={Footprints} title="Sonstige Aktivitäten" id="act-title" />{#if activities.length}<InfoButton small kind="info" title="Sonstige Aktivitäten" controls="act-why" bind:open={infoOpen.act} />{/if}</div>
		<!-- L-T21/L-T79: leer steht die Erklärung sichtbar, danach hinter dem Info-Knopf -->
		{#if activities.length && infoOpen.act}<p class="tl-bubble" id="act-why"><b class="tl-bubble-title">Sonstige Aktivitäten</b>Bewegung außerhalb des Studios, z.&nbsp;B. Radfahren oder Wandern.</p>{/if}
		{#if activities.length}
			<ul class="list acts">
				{#each activities as a (a.href)}<li><ActivityRow {a} href={a.href} tag={false} /></li>{/each}
			</ul>
		{:else if actServer !== null}
			<p class="mute small">Bewegung außerhalb des Studios, z.&nbsp;B. Radfahren oder Wandern.</p>
		{/if}
		{#if actOffline}<p class="mute small actoff">Hochgeladene Aktivitäten erscheinen mit Netz.</p>{/if}
		{#if logLocked}<a class="btn all" href="/koerper/aktivitaet?neu&von=koerper"><Plus aria-hidden="true" />Aktivität eintragen</a>{/if}
		{#if activities.length}<a class="tl-textbtn alllink" href="/verlauf?tab=einheiten">Alle im Verlauf</a>{/if}
	</section>
	</div><div class="tl-col">

	{#if photosOn}
		<a class="photorow" href="/koerper/fotos" data-testid="photos-link">
			<span class="photoic"><Images aria-hidden="true" /></span>
			<span class="txt"><b>Fortschrittsfotos</b><span>{photoLine}</span></span>
			<ChevronRight class="chev" aria-hidden="true" />
		</a>
	{/if}

	<EnergySection />

	<MethodInfo />
	</div></div>
</main>

<EditSheet />

<AddMeasureSheet />

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<GoalSheet />

<style>
	section { margin-top: var(--section-gap); }
	.small { font-size: var(--fs-sm); margin: 0; }
	:global(details.entries) { margin-top: var(--section-gap); }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--border); }
	.txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.txt span { color: var(--muted-foreground); font-size: var(--fs-md); overflow-wrap: anywhere; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.all { width: 100%; margin-top: 10px; gap: 8px; }
	.acthead { display: flex; align-items: center; gap: 4px; }
	.kbtns { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; margin-top: 12px; }
	.kbtns .btn { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: var(--control-h); }
	.kbtns :global(svg) { width: 18px; height: 18px; }
	.all :global(svg) { width: 18px; height: 18px; }
	:global(.actnotice) { margin-top: 14px; font-weight: 600; }
	.acts { margin-bottom: 0; }
	.actoff { margin-top: 8px; }
	a.all { display: flex; align-items: center; justify-content: center; }
	.alllink { display: flex; align-items: center; justify-content: center; min-height: 44px; margin-top: 4px; color: var(--primary-ink); font-weight: 600; }
	.photorow { display: flex; align-items: center; gap: 12px; margin-top: var(--section-gap); padding: 10px var(--card-pad); min-height: var(--row-min-sub); background: var(--card); border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); color: var(--foreground); text-decoration: none; }
	.photorow:active { background: var(--muted); }
	.photorow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.photoic { display: grid; place-items: center; width: 40px; height: 40px; flex: none; border-radius: var(--radius-control); background: var(--muted); color: var(--icon); /* neutral, Akzent nur mit Bedeutung (V24) */ }
	.photoic :global(svg) { width: 20px; height: 20px; }
	.tl-col > :global(details.info) { margin-top: 20px; }
	.milemsg { margin: 14px 0 0; font-weight: 600; }
</style>
