<script>
	import { serverDate } from '$lib/dates.js';
	import { radioGroup } from '$lib/radioGroup.js';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import OkText from '$lib/OkText.svelte';
	import { moments, listIn, listOut, listFlip, reducedMotion, glowOnce } from '$lib/motion';
	import { weightFlash, readSeen, writeSeen, showAchievements } from '$lib/achieve';
	import { progress } from '$lib/progressField.js';
	import Disclosure from '$lib/Disclosure.svelte';
	import LineChart from '$lib/LineChart.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import SheetAsk from '$lib/SheetAsk.svelte';
	import { holder } from '$lib/gesture';
	import { fmtNum } from '$lib/chart';
	import { dayKey } from '$lib/phase';
	import { readProfile, saveProfile, validateProfile, profileValues, profileField } from '$lib/profile';
	import {
		MEASURES, MEASURE, measureValue, inputValue, bodyLog, saveEntry, series, latest, trend, movingAverage,
		weeklyRate, goalForecast, bmi, bmiClass, waistToHeight, whtrClass, profileFromLog, milestoneState, milestoneView, chartMilestones, weeksUntil
	} from '$lib/body';
	import {
		bodyMore, syncGoalStart, markSeen, ownDefs, ownValues, formMeasures, hiddenMeasures, usedDefs, activeCount, fieldLabel, unitSuffix, unitLabel, moreValue, rangeFor,
		moreSeries, moreLatest, checkDef, addDef, hideMeasure, showMeasure, saveMoreEntry, updateMore, deleteDay,
		MORE_UNITS, MORE_ACTIVE_MAX, MORE_LABEL_MAX
	} from '$lib/bodyMore';
	import { Badge } from '$lib/components/ui/badge';
	import Chip from '$lib/Chip.svelte';
	import { lastText } from '$lib/quick';
	import Dots from '$lib/Dots.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster, showHandoff } from '$lib/toast.svelte.js';
	import { hiddenIds, onDeleteWait } from '$lib/deleteHidden';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Eye from '@lucide/svelte/icons/eye';
	import Flag from '@lucide/svelte/icons/flag';
	import Check from '@lucide/svelte/icons/check';
	import Target from '@lucide/svelte/icons/target';
	import Gauge from '@lucide/svelte/icons/gauge';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Minus from '@lucide/svelte/icons/minus';
	import Trash from '@lucide/svelte/icons/trash';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Pencil from '@lucide/svelte/icons/pencil';
	import ChartLine from '@lucide/svelte/icons/chart-line';
	import List from '@lucide/svelte/icons/list';
	import PageHeader from '$lib/PageHeader.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import SectionTitle from '$lib/SectionTitle.svelte';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import KpiRow from '$lib/KpiRow.svelte';
	import InfoButton from '$lib/InfoButton.svelte';
	import ActivityRow from '$lib/ActivityRow.svelte';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Plus from '@lucide/svelte/icons/plus';
	import { readActivityQueue, onActivityQueue, flushActivitiesIfWaiting, readUploadedActivities } from '$lib/activityOutbox';
	import Utensils from '@lucide/svelte/icons/utensils';
	import CiteText from '$lib/CiteText.svelte';
	import { energyRef, PROTEIN_PORTION_G } from '$lib/nutrition';
	import { knownEntries, cachedStatsData, buildActivities } from '$lib/stats';
	import { cachedCatalog } from '$lib/data';
	import Images from '@lucide/svelte/icons/images';
	import Camera from '@lucide/svelte/icons/camera';
	import { photosAvailable, countServerPhotos, waitingText } from '$lib/photos';
	import { readPhotoQueue, onPhotoQueue } from '$lib/photoQueue';
	import { bodyGoalLine, activitySavedLine } from '$lib/momentLines.js';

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
	const nextMile = $derived(miles?.next && !miles.next.goal && !goal?.reached ? miles.next : null);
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
		if (!miles?.next || miles.current == null || !goalStart) return null;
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
		const vals = pts.concat(tr ?? []).map((p) => p.value).concat(g ?? []);
		const marks = shown === 'kg' ? chartMilestones(miles).map((x) => ({ value: x.kg, label: `Zwischenziel ${fmt(x.kg)}\u00a0kg${x.reached ? ' erreicht' : ''}`, reached: !!x.reached })) : [];
		return { pts, tr, goal: g, marks, yMin: vals.length ? Math.floor(Math.min(...vals) - 1) : 0, older: all.length > pts.length };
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
	const forecast = $derived(goal && !goal.reached && goal.date ? `≈ ${goal.date.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' })} bei ${signed(rate, 'kg')}/Woche` : '');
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
		({ log, more } = deleteDay(date));
		edit = null;
		afterSave(Object.keys(before).filter((k) => k !== 'date'));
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
	{#if compact}
		<section class="card entry todayrow" class:flash={entryFx} data-entered="">
			<PencilLine class="tico" aria-hidden="true" />
			<p class="ttext">Heute{' '}<b>{todayDay.std.kg != null ? `${fmt(todayDay.std.kg)}\u00a0kg` : entryText(todayDay)}</b></p>
			<button type="button" class="tl-textbtn" onclick={() => openForm(today())} aria-label="Ändern: heutiger Eintrag">Ändern</button>
			<button type="button" class="tl-textbtn addday" onclick={() => openForm(yesterday())} aria-label="Tag: anderen Tag eintragen"><Plus aria-hidden="true" />Tag</button>
		</section>
		{#if formMsg}<p class="mute small tmsg" role="status"><OkText text={formMsg.text} ok={formMsg.ok} saved ring={!entryFlashDay} /></p>{/if}
	{:else}
	<!-- Prüfung B5: Abschnittstitel über der Karte (Titeltreppe, Karten ohne Icon), nicht gleichlautend mit der Hauptaktion; „Maße“ würde versal zu „MASSE“ -->
	<SectionTitle icon={PencilLine} title="Messwerte" />
	<section class="card entry" aria-label="Messwerte eintragen">
		<form novalidate data-unsaved={formDirty ? '' : undefined} onfocusin={() => (formOpen = true)} onsubmit={(e) => { e.preventDefault(); save(); }}>
			<div class="ehead">
				<span class="wlab"><label class="wlabel" for="f-kg">Gewicht</label><small class="wlast"><Dots text={lastText(lastKg, 'kg')} /></small></span>
				<span class="datechip" class:future={fFuture}>
					<CalendarDays aria-hidden="true" /><span>{chipDay(fDate)}</span><ChevronDown aria-hidden="true" />
					<input type="date" class="dateinput" bind:value={fDate} max={today()} aria-label="Tag" onclick={openPicker} />
				</span>
			</div>
			{#if formBlock}<p class="fblock" id="fblock" class:bad={fFuture} data-testid="form-block">{formBlock}</p>{/if}
			<div class="wrow">
				<span class="kgfield">
					<input id="f-kg" inputmode="decimal" bind:value={form.kg} placeholder="Gewicht" aria-label="Gewicht in kg" aria-invalid={formErr?.key === 'kg' || undefined} aria-describedby={formErr?.key === 'kg' ? 'ferr' : formBlock ? 'fblock' : undefined} oninput={() => recheck(MEASURE.kg)} onblur={() => checkField(MEASURE.kg)} />
					<span class="kgunit" aria-hidden="true">kg</span>
				</span>
				<button class="primary" disabled={!!formBlock} aria-describedby={formBlock ? 'fblock' : undefined}>Eintragen</button>
			</div>
			{#if formErr?.key === 'kg'}<small id="ferr" class="perr" role="alert">{formErr.text}</small>{/if}
			<button type="button" class="tl-textbtn moretoggle" aria-expanded={moreOpen} aria-controls="more-fields" onclick={() => (moreOpen = !moreOpen)}>
				{#if moreOpen}<Minus aria-hidden="true" />{:else}<Plus aria-hidden="true" />{/if}Körperfett, Umfänge und mehr
			</button>
			<div class="more" id="more-fields" hidden={!moreOpen}>
				{#if fields.length && !moreLocked}<div class="mtools"><button type="button" class="tl-textbtn" onclick={() => (adjusting = !adjusting)}>{adjusting ? 'Fertig' : 'Felder anpassen'}</button></div>{/if}
				{#if fields.length}
					<div class="grid2">
						{#each fields as x (x.key)}
							{@const prev = x.own ? moreLatest(more, x.key) : latest(log, x.key)}
							<div class="fld">
								<div class="fhead">
									<span class="fname">
										<label for="f-{x.key}">{fieldLabel(x)}</label>
										{#if x.key === 'waist' && !x.own}<InfoButton small kind="info" title="So misst du die Taille" controls="waist-how" bind:open={infoOpen.waist} />{/if}
										{#if x.own}<Badge variant="secondary" class="h-6 w-fit">Eigener</Badge>{/if}
									</span>
									{#if adjusting && !moreLocked}<button type="button" class="rm" aria-label="{x.label} ausblenden" onclick={() => hideField(x)}><EyeOff aria-hidden="true" /></button>{/if}
								</div>
								<input id="f-{x.key}" inputmode="decimal" bind:value={form[x.key]} placeholder="optional" aria-invalid={formErr?.key === x.key || undefined} aria-describedby={formErr?.key === x.key ? 'ferr' : undefined} oninput={() => recheck(x)} onblur={() => checkField(x)} />
								{#if prev}<small class="flast">zuletzt {fmt(prev.value)}{unitSuffix(x.unit)}</small>{/if}
								{#if formErr?.key === x.key}<small id="ferr" class="perr" role="alert">{formErr.text}</small>{/if}
								{#if x.key === 'waist' && !x.own && infoOpen.waist}<p class="tl-bubble" id="waist-how"><b class="tl-bubble-title">So misst du die Taille</b>Mitte zwischen unterster Rippe und Beckenkamm, knapp über dem Bauchnabel. Normal ausatmen, dann messen. Alle Umfänge immer an derselben Stelle und zur gleichen Tageszeit.</p>{/if}
							</div>
						{/each}
					</div>
				{/if}
				{#if moreLocked}
					<p class="mute small">Eigene Messwerte sind verschlüsselt – erst auf diesem Gerät entsperren. Bis dahin lässt sich auch nichts ausblenden.</p>
				{:else}
					<button type="button" class="addm" onclick={openAdd} disabled={ownFull}><Plus aria-hidden="true" />Messwert hinzufügen</button>
					{#if ownFull}<p class="mute small">Höchstens {MORE_ACTIVE_MAX} eigene Messwerte – blende einen aus, um einen neuen anzulegen.</p>{/if}
				{/if}
				{#if hidden.length}
					<Disclosure class="hiddenm" summary="Ausgeblendete Messwerte ({hidden.length})" style="--dc-size: var(--fs-md)">
						<ul class="hlist">
							{#each hidden as x (x.key)}
								<li in:listIn out:listOut animate:listFlip>
									<span>{x.label}{#if x.own}{' '}<Badge variant="secondary" class="h-6 w-fit">Eigener</Badge>{/if}</span>
									<button type="button" class="show" onclick={() => showField(x)} disabled={x.own && ownFull} aria-label="Wieder zeigen: {x.label}"><Eye aria-hidden="true" />Wieder zeigen</button>
								</li>
							{/each}
						</ul>
						<p class="mute small">Ausblenden ändert nur dieses Formular. Werte bleiben im Verlauf, in den Einträgen und im CSV.</p>
					</Disclosure>
				{/if}
			</div>
			{#if existing}<p class="mute small">Für diesen Tag gibt es schon Werte ({entryText(existing)}). Neue Werte ersetzen sie, leere Felder bleiben.</p>{/if}
			{#if formMsg}<p class="mute small" role="status"><OkText text={formMsg.text} ok={formMsg.ok} saved /></p>{/if}
			{#if todayDay}<button type="button" class="tl-textbtn closeform" onclick={closeForm}>Abbrechen</button>{/if}
		</form>
	</section>
	{/if}

	<!-- L-V09 A: Aktivität und Fotos als beschriftete Knöpfe direkt unter der Eingabe -->
	<div class="kbtns" data-testid="body-actions">
		<a class="btn" href="/koerper/aktivitaet?neu&von=koerper"><Footprints aria-hidden="true" />Aktivität eintragen</a>
		{#if photosOn}<a class="btn" href="/koerper/fotos"><Camera aria-hidden="true" />Fotos</a>{/if}
	</div>

	{#if goalLine && !logLocked}
		<!-- L-V09: eine Ziel-Karte statt Banner, Ring-Karte und Ziel-Kachel -->
		<section class="card goalcard" data-testid="goal-card" aria-labelledby="goal-title" bind:this={ringEl}>
			{#if mileMsg}<p class="milemsg" role="status" bind:this={msgEl}><OkText text={mileMsg} ok /></p>{/if}
			<div class="ghead">
				<h2 class="gtitle" id="goal-title"><Target aria-hidden="true" />Ziel {fmt(pv.goal_kg)}&nbsp;kg</h2>
				<button type="button" class="tl-textbtn gedit" onclick={openGoal} aria-label="Ändern: Größe und Ziel"><Pencil aria-hidden="true" />Ändern</button>
			</div>
			<div class="mrtop" data-testid={ring && !goal?.reached ? 'mile-ring' : undefined}>
				{#if ring && !goal?.reached}
					<svg class="mr" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
						<circle class="mrtrk" cx="28" cy="28" r="23" />
						<circle class="mrarc" class:zero={!ring.frac} cx="28" cy="28" r="23" pathLength="1" style:stroke-dashoffset={1 - ring.frac} />
					</svg>
				{/if}
				<span class="mrtx">
					{#if goalLine.eyebrow}<span class="tl-eyebrow">{goalLine.eyebrow}</span>{/if}
					{#if goalLine.value}<b class="mrval" class:ok={goalLine.ok}>{goalLine.value}</b>{/if}
					{#if goalLine.sub.length}<Dots class="mrsub" parts={goalLine.sub} />{/if}
				</span>
			</div>
			{#if ring?.done.length}
				<p class="mrdone"><span>Geschafft:</span>{#each ring.done as kg (kg)}<span class="mrchip">{fmt(kg)}&nbsp;kg</span>{/each}</p>
			{/if}
		</section>
	{/if}

	{#if kpis.length}
		<section aria-label="Kennzahlen">
			<KpiRow items={kpis} />
		</section>
	{/if}

	{#if extraAny}
		{#snippet extraTeaser()}
			<span class="tl-dots"><span class="tl-dots-in">{#each teaserParts as t, i (i)}<span class="tl-dot">{#if i}<span class="tl-dot-sep">{' · '}</span>{/if}{t.text}{#if t.value}{' '}<b>{t.value}</b>{/if}</span>{/each}</span></span>
		{/snippet}
		<Disclosure variant="teaser" class="xvals" id="weitere-werte" icon={Gauge} title="Weitere Werte" teaser={extraTeaser}>
			<ul class="xlist">
				{#if bmiV != null}
					<li class="xrow">
						<span class="xhead"><span class="xk">BMI</span><InfoButton small label="Warum: BMI" controls="xi-bmi" bind:open={infoOpen.bmi} /></span>
						<span class="xv">{fmt(bmiV)}</span>
						<span class="xs">{bmiSub}</span>
						{#if infoOpen.bmi}<p class="tl-bubble xb" id="xi-bmi">Der BMI ordnet nur grob ein: Bei viel Muskelmasse, ab 65 Jahren und je nach Herkunft gelten andere Schwellen. Mehr unter „Wie wird gerechnet?“.</p>{/if}
					</li>
				{:else if !pv.height_cm}
					<li class="xrow"><span class="xk">BMI</span><button type="button" class="tl-textbtn xact" onclick={openGoal}>Größe eintragen</button></li>
				{/if}
				{#if whtr != null}
					<li class="xrow">
						<span class="xhead"><span class="xk">Taille/Größe</span><InfoButton small label="Warum: Taille/Größe" controls="xi-whtr" bind:open={infoOpen.whtr} /></span>
						<span class="xv">{fmt(whtr, 2)}</span>
						<span class="xs">{whtrSub}</span>
						{#if infoOpen.whtr}<p class="tl-bubble xb" id="xi-whtr">Taille/Größe ergänzt den BMI: Es zählt, wo das Gewicht sitzt, auch bei viel Muskelmasse. Messen und Einordnung unter „Wie wird gerechnet?“.</p>{/if}
					</li>
				{:else if waist && pv.height_cm == null}
					<li class="xrow"><span class="xk">Taille/Größe</span><button type="button" class="tl-textbtn xact" onclick={openGoal}>Größe eintragen</button></li>
				{:else if !waist && canField('waist')}
					<li class="xrow"><span class="xk">Taille/Größe</span><button type="button" class="tl-textbtn xact" onclick={() => focusField('waist')}>Taille messen</button></li>
				{/if}
				{#if fat}
					<li class="xrow"><span class="xk">Körperfett</span><span class="xv">{fmt(fat.value)}&nbsp;%</span><span class="xs">{fatSub}</span></li>
				{:else if canField('fat')}
					<li class="xrow"><span class="xk">Körperfett</span><button type="button" class="tl-textbtn xact" onclick={() => focusField('fat')}>Körperfett eintragen</button></li>
				{/if}
				{#if forecast}
					<li class="xrow"><span class="xk">Prognose</span><span class="xs xwide">{forecast}</span></li>
				{/if}
				{#if nextMile}
					<li class="xrow">
						<span class="xk">Zwischenziel</span>
						<span class="xs xwide nextmile"><span class="nw">nächstes: {fmt(nextMile.kg)}&nbsp;kg</span>{#if nextMile.date}{' '}<span class="nw">· {weeksUntil(nextMile.date)}</span>{/if}</span>
					</li>
				{/if}
			</ul>
		</Disclosure>
	{/if}

	{/if}
	</div><div class="tl-col">
	{#if !logLocked}
	<section>
		<SectionTitle icon={ChartLine} title="Entwicklung" />
		<div class="ctl">
			<!-- Wert-Auswahl erst ab zwei Werten (Einfach 3.4) -->
			{#if metrics.length > 1}
				<!-- Chips wählen genau einen Wert (Radio, Entscheidung „Körper“ 7. 12. 2026); eigene Messwerte hinter den Standardwerten -->
				<div class="mchips" role="radiogroup" use:radioGroup aria-label="Wert">
					{#each metrics as x (x.key)}<Chip checked={shown === x.key} onclick={() => (metric = x.key)}>{x.label}</Chip>{/each}
				</div>
			{/if}
			<!-- Zeitraum nur, wenn er etwas ändert: ein Verlauf oder ältere Einträge außerhalb (Ebene 1 (6), Korrektur B2, B32) -->
			{#if chart.pts.length > 1 || chart.older}<Segment options={RANGE_OPTS} value={range} label="Zeitraum" size="sm" onchange={(v) => (range = v)} />{/if}
		</div>
		{#if chart.pts.length > 1}
			<LineChart points={chart.pts} trend={chart.tr} trendLabel="Ø 7 Tage" goal={chart.goal} marks={chart.marks} yMin={chart.yMin} label="{m.label} im Verlauf" unit={m.unit} fmt={(v) => fmt(v)} />
			{#if shown === 'kg'}
				<p class="mute small">Linie = Ø 7 Tage, Punkte = Einträge.{#if rate != null}{' '}Tempo der letzten 4 Wochen: <b>{signed(rate, 'kg')}/Woche</b>.{/if}</p>
			{/if}
		{:else}
			<p class="mute empty">{chart.older ? 'In diesem Zeitraum gibt es weniger als zwei Einträge – längeren Zeitraum wählen.' : (m.key === 'kg' ? 'Ab zwei Einträgen erscheint hier der Gewichtsverlauf.' : `Ab zwei Einträgen erscheint hier der Verlauf für ${m.label}.`)}</p>
		{/if}
	</section>

	{#if miles && miles.list.length > 1}
		<!-- Zwischenziele als Akkordeon (V9, Ebene 2): Ring oben ist der Blickfang, die Liste steht bei Bedarf -->
		<section class="milesec tl-acc">
			<Disclosure variant="teaser" id="zwischenziele" level={2} icon={Flag} title="Zwischenziele" teaser={mileTeaser}>
			<ol class="steps top">
				{#each mileView as part (part.type === 'row' ? `${part.m.goal}-${part.m.kg}` : part.type)}
					{#if part.type === 'row'}
						{@render mileLine(part.m)}
					{:else if part.type === 'older'}
						<li class="step done">
							<span class="stepic"><Check aria-hidden="true" /></span>
							<span class="txt"><b>{fmt(part.items[0].kg)}–{fmt(part.items.at(-1).kg)}&nbsp;kg</b><span>{part.items.length} Zwischenziele erreicht</span></span>
						</li>
					{:else}
						<li class="stepmore">
							<Disclosure summary="Weitere Zwischenziele ({part.items.length})" style="--dc-size: var(--fs-base)">
								<ol class="steps">
									{#each part.items as m (m.kg)}{@render mileLine(m)}{/each}
								</ol>
							</Disclosure>
						</li>
					{/if}
				{/each}
			</ol>
			<p class="mute small">Die App setzt alle 2&nbsp;kg ein Zwischenziel bis zu deinem Ziel. Erreicht zählt, sobald Ø 7 Tage den Wert erreicht.</p>
			</Disclosure>
		</section>
	{/if}

	{#snippet mileLine(x)}
		{@const r = mileRow(x)}
		<li class="step {r.state}">
			<span class="stepic"><r.icon aria-hidden="true" /></span>
			<span class="txt"><b>{fmt(x.kg)}&nbsp;kg</b><span>{r.meta}</span></span>
		</li>
	{/snippet}

	{#if days.length}
		<!-- Einträge als Akkordeon (V14 a): „9 Einträge · letzter heute“ -->
		{#snippet entriesTeaser()}<b>{days.length}</b>{' '}{days.length === 1 ? 'Eintrag' : 'Einträge'}{' · '}letzter {lastLabel(days.at(-1).date)}{/snippet}
		<Disclosure variant="teaser" class="entries" id="eintraege" icon={List} title="Einträge" teaser={entriesTeaser}>
			<ul class="list">
				{#each [...days].reverse().slice(0, showAll ? undefined : 20) as e (e.date)}
					<li in:listIn out:listOut animate:listFlip>
						<button onclick={() => openEdit(e)} aria-label="{fmtDay(e.date, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })}: Eintrag bearbeiten">
							<span class="txt"><b>{fmtDay(e.date, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })}</b><span>{entryText(e)}</span></span>
							<ChevronRight class="chev" aria-hidden="true" />
						</button>
					</li>
				{/each}
			</ul>
			{#if days.length > 20 && !showAll}<button class="all" onclick={() => (showAll = true)}>Alle {days.length} Einträge anzeigen</button>{/if}
			<p class="csvlink mute"><a href="/einstellungen/daten#export">CSV-Export in den Einstellungen</a></p>
		</Disclosure>
	{/if}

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
		{#if activities.length}<a class="alllink" href="/verlauf?tab=einheiten">Alle im Verlauf</a>{/if}
	</section>
	</div><div class="tl-col">

	{#if photosOn}
		<a class="photorow" href="/koerper/fotos" data-testid="photos-link">
			<span class="photoic"><Images aria-hidden="true" /></span>
			<span class="txt"><b>Fortschrittsfotos</b><span>{photoLine}</span></span>
			<ChevronRight class="chev" aria-hidden="true" />
		</a>
	{/if}

	{#if !logLocked && !profLock && !energy.hidden}
		{#snippet energyTeaser()}<span class="tl-dots"><span class="tl-dots-in"><span class="tl-dot">{#if energy.need}Alltag <b>{kcal(energy.need.low)}–{'\u2060'}{kcal(energy.need.high)}{'\u00a0'}kcal</b>{:else}Braucht das Körperprofil{/if}</span>{#if energy.protein && !energy.protein.perKg}<span class="tl-dot"><span class="tl-dot-sep">{' · '}</span>Eiweiß <b>{energy.protein.low}–{'\u2060'}{energy.protein.high}{'\u00a0'}g</b></span>{/if}</span></span>{/snippet}
		<div class="tl-acc nutri">
			<Disclosure variant="teaser" id="energie" icon={Utensils} title="Energie und Eiweiß" teaser={energyTeaser}>
				<dl class="erows" data-testid="energy">
					{#if energy.need}
						<div><dt>Alltag ohne Einheiten</dt><dd>{kcal(energy.need.low)}–{kcal(energy.need.high)}{'\u00a0'}kcal am Tag</dd></div>
						{#if energy.active}<div data-testid="energy-active"><dt>Einheiten und Aktivitäten</dt><dd>im Schnitt +{kcal(energy.active.low)}–{kcal(energy.active.high)}{'\u00a0'}kcal am Tag <span class="mute">(letzte 7 Tage)</span></dd></div>{/if}
					{/if}
					{#if energy.protein?.perKg}
						<div data-testid="energy-protein"><dt>Eiweiß</dt><dd>1,4–2,0{'\u00a0'}g je kg Körpergewicht</dd></div>
					{:else if energy.protein}
						<div data-testid="energy-protein"><dt>Eiweiß</dt><dd>{energy.protein.low}–{energy.protein.high}{'\u00a0'}g am Tag</dd></div>
					{/if}
				</dl>
				{#if energy.missingProfile}
					<p class="mute small">Für die Rechnung braucht die App Geschlecht, Jahrgang und Gewicht. <a class="tl-textbtn" href="/einstellungen/koerper">Ergänzen</a></p>
				{/if}
				{#if !energy.protein}
					<p class="mute small">Trag dein Gewicht ein, dann steht hier die Eiweißmenge. <a class="tl-textbtn" href="#f-kg">Gewicht eintragen</a></p>
				{:else if energy.protein.perKg}
					<p class="mute small" data-testid="energy-bmi">Bei einem BMI ab 30 rechnet die App hier nicht in Gramm, weil die Quelle dazu nichts sagt. Die passende Menge klärst du am besten mit einer Ernährungsfachkraft.</p>
				{:else}
					<!-- L-T24: die Grenze von 1,6 g steht unter „Wie wird gerechnet?“ (Dublette entfernt) -->
					<p class="mute small">Am besten über den Tag verteilt, etwa {PROTEIN_PORTION_G[0]}–{PROTEIN_PORTION_G[1]}{'\u00a0'}g je Portion.</p>
				{/if}
				<p class="mute small">Gilt laut Quelle für die meisten gesunden, trainierenden Menschen. Bei einer Erkrankung oder einer verordneten Ernährung mit dem Behandlungsteam klären.</p>
			</Disclosure>
		</div>
	{/if}

	<Disclosure class="info" summary="Wie wird gerechnet?" style="--dc-size: var(--fs-base)">
		<ul class="method">
			<li><b>Ø 7 Tage:</b> je Eintrag der Durchschnitt aller Einträge der 7 Tage bis zu diesem Tag. Glättet Schwankungen von Tag zu Tag.</li>
			<li><b>Tempo und Prognose:</b> Ausgleichsgerade durch die Einträge der letzten 4 Wochen (ab 14 Tagen Abstand und 4 Einträgen). Die Prognose teilt den Rest bis zum Ziel durch dieses Tempo – nur, wenn es in die richtige Richtung geht. Eine Schätzung, keine Zusage.</li>
			<li><b>Zwischenziele</b> liegen alle 2&nbsp;kg zwischen deinem Gewicht beim Festlegen des Ziels (Ø 7 Tage) und dem Ziel, mit mindestens 1&nbsp;kg Abstand zu beiden. Erreicht ist eines, sobald Ø 7 Tage es erreicht – einzelne Tage zählen nicht, weil Wasser und Mahlzeiten das Gewicht schwanken lassen. Einmal erreicht, bleibt es erreicht. Die Schritte legt die App fest; sie sind keine Empfehlung zum Tempo.</li>
			<li><b>BMI</b> = Gewicht ÷ Größe² (WHO-Faktenblatt „Obesity and overweight“). Einordnung nach der Leitlinie NICE NG246, Empfehlung 1.9.10: 18,5–24,9 gesundes Gewicht, 25–29,9 Übergewicht, 30–34,9 / 35–39,9 / ab 40 Adipositas Grad 1 / 2 / 3. Für Menschen südasiatischer, chinesischer, anderer asiatischer, nahöstlicher, schwarzafrikanischer oder afrokaribischer Herkunft gelten niedrigere Schwellen: Übergewicht 23–27,4, Adipositas ab 27,5 (1.9.11). Mit viel Muskelmasse (1.9.12) und ab 65 Jahren (1.9.13) ist der BMI nur mit Vorsicht zu deuten.</li>
			<li><b>Taille/Größe</b> nach NICE NG246, Empfehlung 1.9.14: 0,4–0,49 kein erhöhtes Gesundheitsrisiko, 0,5–0,59 erhöhtes, ab 0,6 weiter erhöhtes Risiko. Gilt bei einem BMI unter 35, für alle Geschlechter und Herkünfte, auch bei viel Muskelmasse.{#if bmiV != null && bmiV >= 35}{' '}Bei deinem BMI gilt diese Einordnung laut Leitlinie nicht.{/if}</li>
			<li><b>Taille messen</b> (NICE NG246, Box 1): unterste Rippe und Oberkante des Beckens ertasten, Maßband in der Mitte dazwischen anlegen (knapp über dem Bauchnabel), normal ausatmen, dann messen.</li>
			<li><b>Körperfett</b> trägst du aus deiner Waage oder Messung ein; die App rechnet damit noch nicht.</li>
			<li><b>Eigene Messwerte</b> zeigt die App nur an, sie rechnet nichts daraus. Der Bereich beim Anlegen schützt vor Tippfehlern. Ausgeblendete Werte (auch Standardwerte wie die Taille) bleiben gespeichert und zählen weiter, z.&nbsp;B. die Taille für Taille/Größe.</li>
			<li>Das neueste Gewicht gilt auch für Grundumsatz und Kalorien; Gewicht und Körperfett stehen danach auch im Körperprofil.</li>
			<li><b>Energie, Alltag ohne Einheiten:</b> Grundumsatz nach Schofield × 1,40–1,53 (FAO/WHO/UNU 2004), gleiche Zahl wie im Körperprofil.</li>
			<li><b>Energie, Einheiten und Aktivitäten:</b> aktive kcal aller Einheiten und sonstigen Aktivitäten der letzten 7 Tage (heute eingeschlossen) nach dem Compendium 2024, geteilt durch 7, auf 10 gerundet. Das Wochenmittel ist von der App festgelegt.</li>
		</ul>
		<CiteText text="Eiweiß: 1,4–2,0 g je kg Körpergewicht und Tag [58], auf 5 g gerundet; über etwa 1,6 g je kg kein weiterer Zuwachs an fettfreier Masse [57]. Ab einem BMI von 30 rechnet die App nicht in Gramm, weil die Quelle dazu nichts sagt (von der App festgelegt)." />
	</Disclosure>
	</div></div>
</main>

<BottomSheet open={!!edit} onclose={() => (edit = null)} close={!edit?.confirm} title={!ev ? '' : ev.confirm ? `Eintrag vom ${shortDay(ev.date)} löschen?` : fmtDay(ev.date, { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}>
	{#if ev}
		{#if ev.confirm}
			{#if moreLocked}<p class="mute small">Eigene Messwerte dieses Tags bleiben, bis das Gerät entsperrt ist.</p>{/if}
			<SheetAsk text="Die Werte dieses Tages werden gelöscht. Das lässt sich nicht rückgängig machen." label="Eintrag löschen" onconfirm={removeEdit} oncancel={() => (edit.confirm = false)} />
		{:else}
			<form class="grid2" onsubmit={(e) => { e.preventDefault(); saveEdit(); }}>
				{#each [...MEASURES, ...ev.own] as x (x.key)}
					{@const bad = ev.err?.key === x.key}
					<div class="fld">
						<label for="e-{x.key}" class="elabel">{fieldLabel(x)}</label>
						<input id="e-{x.key}" inputmode="decimal" bind:value={ev.values[x.key]} placeholder="–" aria-invalid={bad || undefined} aria-describedby={bad ? 'eerr' : undefined} />
						{#if bad}<small id="eerr" class="perr" role="alert">{ev.err.text}</small>{/if}
					</div>
				{/each}
				<button class="primary wide">Speichern</button>
			</form>
			<p class="mute small">Ein leeres Feld entfernt diesen Wert.</p>
			<button class="delday danger-out" onclick={removeEdit}><Trash aria-hidden="true" />Eintrag löschen</button>
		{/if}
	{/if}
</BottomSheet>

<BottomSheet open={!!add} onclose={() => (add = null)} title="Neuer Messwert">
	{#if av}
		<form class="addform" novalidate onsubmit={(e) => { e.preventDefault(); saveAdd(); }}>
			<label>Name <input bind:value={av.label} maxlength={MORE_LABEL_MAX} autocomplete="off" aria-invalid={!!addErr.label} />{#if addErr.label}<small class="perr" role="alert">{addErr.label}</small>{/if}</label>
			{#if ac.revive}
				<p class="mute small">„{ac.revive.label}“ ist ausgeblendet. „Wieder zeigen“ holt ihn mit seinen Werten zurück.</p>
			{:else}
				<div class="unitf">
					<span id="unit-l" class="ulabel">Einheit</span>
					<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="unit-l">
						{#each MORE_UNITS as u (u)}<Chip checked={av.unit === u} onclick={() => pickUnit(u)}>{unitLabel(u)}</Chip>{/each}
					</div>
				</div>
				<Disclosure summary={rangeSummary(av)} bind:open={rangeOpen} class="rangedc" style="--dc-size: var(--fs-md)">
					<!-- Gruppe heißt wie die Kurzfassung im Akkordeon; der Name steht dort schon sichtbar (keine Dublette) -->
					<div class="unitf" role="group" aria-label="Erlaubter Bereich">
						<div class="grid2">
							<label>{fieldLabel({ label: 'Von', unit: av.unit })} <input inputmode="decimal" bind:value={av.min} aria-invalid={!!addErr.min} />{#if addErr.min}<small class="perr" role="alert">{addErr.min}</small>{/if}</label>
							<label>{fieldLabel({ label: 'Bis', unit: av.unit })} <input inputmode="decimal" bind:value={av.max} aria-invalid={!!addErr.max} />{#if addErr.max}<small class="perr" role="alert">{addErr.max}</small>{/if}</label>
						</div>
					</div>
				</Disclosure>
				<p class="mute small">Der Bereich schützt vor Tippfehlern. Eigene Messwerte zeigt die App nur an, sie rechnet nichts daraus.</p>
			{/if}
			<button class="primary wide">{ac.revive ? 'Wieder zeigen' : 'Hinzufügen'}</button>
		</form>
	{/if}
</BottomSheet>

<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<BottomSheet open={!!goalEdit} onclose={() => (goalEdit = null)} title="Größe und Ziel">
	{#if gv}
		<form class="grid2" onsubmit={(e) => { e.preventDefault(); saveGoal(); }}>
			<label>Größe (cm) <input inputmode="numeric" bind:value={gv.height_cm} aria-invalid={!!goalErr.height_cm} placeholder="z.&nbsp;B. 175" />{#if goalErr.height_cm}<small class="perr">{goalErr.height_cm}</small>{/if}</label>
			<label>Zielgewicht (kg) <input inputmode="decimal" bind:value={gv.goal_kg} aria-invalid={!!goalErr.goal_kg} placeholder="optional" />{#if goalErr.goal_kg}<small class="perr">{goalErr.goal_kg}</small>{/if}</label>
			<button class="primary wide" disabled={!!(goalErr.height_cm || goalErr.goal_kg)}>Speichern</button>
		</form>
		<p class="mute small">Die Größe braucht der BMI und Taille/Größe.</p>
		{#if prof.goal_kg != null && prof.goal_kg !== ''}<button type="button" class="tl-textbtn danger goalrm" onclick={removeGoal}>Ziel entfernen</button>{/if}
	{/if}
</BottomSheet>

<style>
	section { margin-top: var(--section-gap); }

	.entry form { display: grid; gap: 12px; }
	.goalrm { color: var(--destructive-ink, var(--destructive)); min-height: 44px; }
	.fblock { margin: 0; font-size: var(--fs-md); color: var(--foreground); }
	.fblock.bad { color: var(--destructive-ink, var(--destructive)); }
	.datechip.future { color: var(--destructive-ink, var(--destructive)); border-color: currentColor; }
	.flast { font-size: var(--fs-xs); color: var(--muted-foreground); }
	label { display: grid; gap: 4px; font-size: var(--fs-sm); color: var(--muted-foreground); min-width: 0; }
	label input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	.grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.grid2 .wide { grid-column: 1 / -1; }
	.more .grid2 { margin-bottom: 8px; }
	.more[hidden] { display: none; }
	.small { font-size: var(--fs-sm); margin: 0; }
	/* Eintragen (N12, V8 b): Kopfzeile „Gewicht“ mit Datums-Chip, darunter Feld und Hauptaktion gleich hoch (--control-h-lg) */
	.ehead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.wlabel { display: block; font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.datechip {
		position: relative; display: inline-flex; align-items: center; gap: 6px; min-height: var(--touch); padding: 0 10px;
		border: 1px solid var(--control-border); border-radius: var(--chip-radius); background: var(--card); color: var(--foreground); font: 600 var(--fs-base)/1.2 var(--font-sans); white-space: nowrap;
	}
	.datechip :global(svg) { width: 18px; height: 18px; flex: none; color: var(--icon); }
	.datechip:has(.dateinput:focus-visible) { outline: 3px solid var(--ring); outline-offset: 2px; }
	/* Das echte Datumsfeld liegt unsichtbar über dem Chip: Tippen öffnet die Datumsauswahl des Systems */
	/* inset -1px: deckt auch den Rand des Chips ab, damit die Trefferfläche volle 44 px hat */
	.dateinput { position: absolute; inset: -1px; width: calc(100% + 2px); height: calc(100% + 2px); min-height: 0; padding: 0; border: 0; opacity: 0; cursor: pointer; font-size: 16px; }
	.wrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; }
	@media (min-width: 640px) { .wrow { grid-template-columns: minmax(0, 240px) auto; justify-content: start; } } /* drei Ziffern brauchen keine ganze Spalte */
	.kgfield { position: relative; display: block; min-width: 0; }
	.kgfield input { width: 100%; height: var(--control-h-lg); padding-right: 40px; font-weight: 600; color: var(--foreground); }
	.kgunit { position: absolute; right: 12px; top: 50%; translate: 0 -50%; color: var(--muted-foreground); font-size: var(--fs-lg); pointer-events: none; }
	.wrow .primary { height: var(--control-h-lg); min-height: var(--control-h-lg); padding: 0 18px; }
	.moretoggle { justify-self: start; color: var(--foreground); }
	.moretoggle :global(svg) { width: 18px; height: 18px; }
	/* Weitere Werte (N13): Zeilen mit Wert und Einordnung, leere nur als Handlung */
	:global(details.xvals) { margin-top: 8px; }
	/* heute eingetragen (V14 a, N17): eine Zeile statt des Formulars */
	.todayrow { position: relative; display: flex; align-items: center; gap: 4px; min-height: var(--row-min); padding: 4px 4px 4px var(--card-pad); }
	/* F3 b: Fläche einmal 1 s --success-soft, nur Deckkraft einer Ebene unter dem Inhalt */
	.todayrow.flash::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--success-soft); pointer-events: none; opacity: 0; animation: entry-flash 1s var(--ease-out) backwards; }
	.todayrow > * { position: relative; }
	@keyframes entry-flash { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { .todayrow.flash::before { animation: none; } }
	.todayrow :global(.tico) { width: 20px; height: 20px; color: var(--icon); flex: none; margin-right: 8px; }
	.ttext { flex: 1; min-width: 0; margin: 0; font-size: var(--fs-base); }
	.todayrow .tl-textbtn { flex: none; padding: 0 8px; }
	.addday { display: inline-flex; align-items: center; gap: 2px; }
	.addday :global(svg) { width: 16px; height: 16px; }
	.tmsg { margin-top: 8px; }
	.closeform { justify-self: start; }
	:global(details.entries) { margin-top: var(--section-gap); }
	.nutri { margin-top: var(--section-gap); }
	.nutri p.small { margin: 0 0 8px; line-height: 1.45; }
	.erows { margin: 0 0 8px; display: grid; gap: 8px; }
	.erows div { display: grid; gap: 2px; }
	.erows dt { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.erows dd { margin: 0; font-size: var(--fs-lg); font-weight: 600; }
	.erows dd .mute { font-weight: 400; font-size: var(--fs-sm); }
	:global(details.entries) .list { margin: 0 -14px; border: 0; border-top: 1px solid var(--border); border-radius: 0; background: transparent; }
	.xlist { list-style: none; margin: 0; padding: 0; display: grid; }
	.xrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 8px; padding: 8px 0; border-top: 1px solid var(--border); min-height: 44px; }
	.xrow:first-child { border-top: 0; }
	.xhead { display: flex; align-items: center; gap: 6px; min-width: 0; }
	.xk { font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.xv { justify-self: end; font: 700 var(--fs-2xl)/1.2 var(--font-heading); font-variant-numeric: tabular-nums; }
	.xs { grid-column: 1 / -1; font-size: var(--fs-sm); line-height: 1.35; color: var(--muted-foreground); }
	.xwide { grid-column: auto; justify-self: end; text-align: right; }
	.xact { justify-self: end; }
	.xb { grid-column: 1 / -1; }
	.ctl { display: grid; gap: 10px; margin-bottom: 12px; }
	.mchips { display: flex; flex-wrap: wrap; gap: 6px; }
	.wlab { display: grid; gap: 2px; min-width: 0; }
	.wlast { font-size: var(--fs-sm); color: var(--muted-foreground); }
	/* Zwischenziel-Ring: Bogen in --primary auf --primary-soft, dazu Wert und Prognose */
	.goalcard { margin-top: 12px; display: grid; gap: 10px; }
	.goalcard .milemsg { margin: 0; }
	.ghead { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; margin: -6px 0; }
	.gtitle { display: flex; align-items: center; gap: 8px; margin: 0; font: 700 var(--fs-xl)/1.2 var(--font-heading); color: var(--foreground); }
	.gtitle :global(svg) { width: 20px; height: 20px; color: var(--primary-ink); }
	.gedit { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; }
	.mrval.ok { color: var(--success-ink); }
	.mrtop { display: flex; align-items: center; gap: 14px; }
	.mr { flex: none; overflow: visible; }
	.mr circle { fill: none; stroke-width: 6; }
	.mrtrk { stroke: var(--primary-soft); }
	.mrarc { stroke: var(--primary); stroke-dasharray: 1; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 28px 28px; }
	.mrarc.zero { visibility: hidden; }
	.mrtx { display: grid; gap: 2px; min-width: 0; }
	.mrval { font: var(--num-weight) var(--num-md) / 1.1 var(--num-font); color: var(--foreground); }
	.mrtx :global(.mrsub) { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.mrdone { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.mrchip { padding: 2px 8px; border-radius: var(--chip-radius); background: var(--success-soft); color: var(--success-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
	.field { font-size: var(--fs-md); }

	.empty { margin: 8px 0 0; }
	.list { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); overflow: hidden; }
	.list li + li { border-top: 1px solid var(--border); }
	.list button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px var(--card-pad); min-height: var(--row-min); border: 0; border-radius: 0; background: transparent; color: var(--foreground); text-align: left; font: inherit; font-size: var(--fs-base); }
	.list button:active { background: var(--muted); }
	.txt { flex: 1; display: grid; gap: 1px; min-width: 0; }
	.txt span { color: var(--muted-foreground); font-size: var(--fs-md); overflow-wrap: anywhere; }
	.list :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.all { width: 100%; margin-top: 10px; gap: 8px; }
	.acthead { display: flex; align-items: center; gap: 4px; }
	.kbtns { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; margin-top: 12px; }
	.kbtns .btn { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: var(--control-h); }
	.kbtns :global(svg) { width: 18px; height: 18px; }
	.csvlink { margin: 8px 0 0; font-size: var(--fs-md); }
	.csvlink a { display: inline-flex; align-items: center; min-height: 44px; color: var(--primary-ink); }
	.all :global(svg), button :global(svg) { width: 18px; height: 18px; }
	:global(.actnotice) { margin-top: 14px; font-weight: 600; }
	.acts { margin-bottom: 0; }
	.actoff { margin-top: 8px; }
	a.all { display: flex; align-items: center; justify-content: center; }
	.alllink { display: flex; align-items: center; justify-content: center; min-height: 44px; margin-top: 4px; color: var(--primary-ink); font-weight: 600; text-decoration: none; }
	.photorow { display: flex; align-items: center; gap: 12px; margin-top: var(--section-gap); padding: 10px var(--card-pad); min-height: var(--row-min-sub); background: var(--card); border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); color: var(--foreground); text-decoration: none; }
	.photorow:active { background: var(--muted); }
	.photorow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.photoic { display: grid; place-items: center; width: 40px; height: 40px; flex: none; border-radius: var(--radius-control); background: var(--muted); color: var(--icon); /* neutral, Akzent nur mit Bedeutung (V24) */ }
	.photoic :global(svg) { width: 20px; height: 20px; }
	.tl-col > :global(details.info) { margin-top: 20px; }
	.method { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.method b { color: var(--foreground); }
	.fld { display: grid; gap: 4px; min-width: 0; align-content: end; }
	/* Felder einer Zeile fluchten (N12): Name, Eingabe und Fehlertext je eine Zeile des Rasters (subgrid). Ein
	   zweizeiliger Name schiebt beide Eingaben gleich, ein Fehlertext wächst nur nach unten. */
	.grid2 { align-items: start; }
	.grid2 > .fld { grid-row: span 3; grid-template-rows: subgrid; row-gap: 0; }
	.grid2 > .fld > :first-child { align-self: end; margin-bottom: 4px; }
	.grid2 > .fld > .perr { margin-top: 4px; }
	.fhead { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px; min-height: 32px; font-size: var(--fs-sm); color: var(--muted-foreground); }
	/* Name bricht an Leerzeichen um (nur ein überlanges Wort mitten drin), das Badge rutscht bei Bedarf in die nächste Zeile. */
	.fname { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; min-width: 0; }
	.fname label { display: block; min-width: 0; overflow-wrap: break-word; }
	.fname :global([data-slot='badge']) { flex: none; }
	.rm { flex: none; display: grid; place-items: center; width: 44px; height: 44px; min-height: 44px; margin: -6px -10px -6px -6px; padding: 0; border: 0; background: transparent; color: var(--muted-foreground); }
	.rm :global(svg) { width: 18px; height: 18px; }
	.fld input { width: 100%; min-width: 0; font-weight: 600; color: var(--foreground); }
	.addm { width: 100%; gap: 8px; margin-top: 4px; }
	.mtools { display: flex; justify-content: flex-end; margin: -4px 0 4px; }
	:global(details.hiddenm) { margin-top: 8px; }
	.hlist { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; }
	.hlist li { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; font-size: var(--fs-base); }
	.hlist li > span { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
	.show { flex: none; gap: 6px; }
	.addform { display: grid; gap: 14px; }
	.unitf { display: grid; gap: 6px; }
	.ulabel { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.chips { display: flex; flex-wrap: wrap; gap: 8px; }
	.danger { background: var(--destructive); border: 0; color: var(--destructive-foreground); }
	.perr { color: var(--destructive-ink); font-size: var(--fs-xs); }
	/* Fehler sichtbar am Feld, nicht nur für Screenreader (wie RestrictionSheet, ItemSheet). */
	input[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	/* Bearbeiten-Sheet wie das Formular: Eingaben einer Zeile unten bündig, auch wenn ein langer Name umbricht. */
	.elabel { font-size: var(--fs-sm); color: var(--muted-foreground); overflow-wrap: break-word; }
	.milemsg { margin: 14px 0 0; font-weight: 600; }
	.steps { list-style: none; margin: 0; padding: 0; display: grid; }
	.step { position: relative; display: flex; align-items: center; gap: 12px; min-height: 56px; }
	.step + .step::before { content: ''; position: absolute; left: 17px; top: -12px; height: 24px; width: 2px; background: var(--border); }
	.stepic { position: relative; z-index: 1; display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; background: var(--muted); color: var(--muted-foreground); }
	.stepic :global(svg) { width: 18px; height: 18px; }
	.stepmore { padding-left: 48px; }
	.stepmore .steps { padding-bottom: 4px; }
	.nextmile .nw { white-space: nowrap; }
	.step.done .stepic { background: var(--success); color: var(--on-success); }
	.step.next .stepic { background: var(--primary-soft); color: var(--primary-ink); box-shadow: inset 0 0 0 2px var(--primary-ink); }
	/* Gefahr außerhalb der Rückfrage als Rahmen in --destructive-ink, Icon mit Abstand zum Text (Korrektur B10) */
	.delday { gap: 6px; }
	.delday :global(svg) { width: 18px; height: 18px; flex: none; }
</style>
