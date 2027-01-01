<script module>
	// Einheiten, deren Konfetti schon lief (nur in der Sitzung): erneutes Öffnen der Zusammenfassung zeigt es nicht wieder
	const confettiShown = new Set();
</script>

<script>
	import { serverDate } from './dates.js';
	import { approxMin, cutMin, kcalRange } from './format.js';
	import { onMount, tick } from 'svelte';
	import { readOutbox, onOutbox } from './outbox.js';
	import { routineLabel } from './routineName.js';
	import Dots from './Dots.svelte';
	import { recordText, recordCompare } from './summary.js';
	import TipCard from './TipCard.svelte';
	import ActionBar from './ActionBar.svelte';
	import ReportButton from './ReportButton.svelte';
	import { pickTips, readTipContext } from './tips.js';
	import { canFetchHealth, importInfo, nearbyText, NO_HR_TEXT } from './hrImport.js';
	import HealthHrButton from './HealthHrButton.svelte';
	import { pb } from './pb.js';
	import { onboarding, offerNotify, withOnboarding } from './onboarding.js';
	import { pushSupport, deviceEnabled, enablePush, refreshPush } from './push.js';
	import { localEnabled, enableLocal } from './localNotify.js';
	import OkText from './OkText.svelte';
	import Celebrate from './Celebrate.svelte';
	import InfoButton from './InfoButton.svelte';
	import CiteText from './CiteText.svelte';
	import { progress } from './progressField.js';
	import { markCelebrated, celebrationText, MILESTONE_WHY } from './milestones.js';
	import { markMonthDone, validMonth } from './monthTask.js';
	import { moments, glowOnce, play, reducedMotion, EASE_OUT, POP_MS, staggerIn, drawIcon, countUp } from './motion.js';
	import { confetti, coinIn } from './fx.js';
	import { sessionLage, sessionVoice, num } from './voice.js';
	import { haptic } from './haptic.js';
	import { showAchievements, avoidedKeys, goldKeys } from './achieve.js';
	import { monthDoneLine, monthDoneSentence } from './momentLines.js';
	import { METRICS, metricTitle } from './cardioStats.js';
	import { cachedCatalog } from './data.js';
	import { dayLabel, WEEK_STRIP_LABEL } from './today.js';
	import ShareSheet from './ShareSheet.svelte';
	import Disclosure from './Disclosure.svelte';
	import PhotoBackdrop from './PhotoBackdrop.svelte';
	import MonthBars from './MonthBars.svelte';
	import { fileOutMode } from './fileOut.js';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Bell from '@lucide/svelte/icons/bell';

	let { sum } = $props();
	// Teilen (P56-2): nur, wenn das Gerät ein Bild weitergeben kann (App ohne Teilen-Blatt für Dateien: kein Einstieg)
	let shareOpen = $state(false);
	const shareOk = typeof File !== 'undefined' && !!fileOutMode(new File([''], 'x.png', { type: 'image/png' }));
	const wk = sum?.weekCard ?? null;
	const setDiff = sum?.prevSets != null ? sum.sets - sum.prevSets : null;
	const verdict = setDiff == null || setDiff < 0 ? '' : setDiff === 0 ? 'Gleich viele Sätze wie beim letzten Mal.' : `${setDiff} ${setDiff === 1 ? 'Satz' : 'Sätze'} mehr als beim letzten Mal.`;
	const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	const dayEls = [];
	let outbox = $state(readOutbox());
	const waiting = $derived(!!sum && outbox.some((o) => o.client_id === sum.client_id || o.from === sum.client_id));
	// Cardio-Bestwerte je Gerät stehen in derselben Karte (gleiche Dämpfung); Teilen und Meilensteine zählen sie nicht
	const records = [...(sum?.records?.filter((r) => r.type !== 'first') ?? []), ...(sum?.cardioRecords ?? []).map((r) => ({ ...r, name: `${r.name} · ${METRICS[r.metric] ? metricTitle(r.metric, r.device) : ''}` }))];
	const firsts = sum?.records?.filter((r) => r.type === 'first') ?? [];
	// Geschaffte Kraftziele stehen in derselben Karte vor den Bestwerten, je Übung eine Zeile (Lukas 1. 1. 2027)
	const goals = sum?.goals ?? [];
	const wins = [...goals.map((g) => ({ ...g, rec: records.find((r) => r.key === g.key) })), ...records.filter((r) => !goals.some((g) => g.key === r.key)).map((r) => ({ key: r.key, name: r.name, rec: r }))];
	const recordsTitle = records.length === 1 ? 'Neuer Bestwert' : `${records.length} neue Bestwerte`;
	const goalsTitle = goals.length === 1 ? 'Ziel geschafft' : `${goals.length} Ziele geschafft`;
	// Ist jeder Bestwert der einer Ziel-Übung, nennt der Titel nur das Ziel; der Bestwert steht in ihrer Zeile
	const winsTitle = !goals.length ? recordsTitle : wins.length === goals.length ? goalsTitle : `${goalsTitle}, ${records.length === 1 ? 'neuer Bestwert' : recordsTitle}`;
	// Als eine Zeile (S1): Namen kurz im Teaser, Werte aufgeklappt; eine einzelne Übung steht gleich offen
	const winsTeaser = wins.map((w) => w.name).join(' · ');
	let recsOpen = $state(wins.length === 1);
	let moreOpen = $state(false);
	const fmt = (v) => Math.round(v).toLocaleString('de-AT');
	const date = sum ? serverDate(sum.started).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }) : '';

	// Puls aus Apple Health (Web-App ohne Gurt): Die Kachel bleibt beim Stand des Speicherns, die Zeile darunter
	// zeigt nach dem Abholen, was angekommen ist – Anzahl und Abstand verraten, ob Polar Flow dicht genug schreibt.
	const healthOk = !!sum && !sum.hr && canFetchHealth();
	const hrSession = sum ? { started: sum.started, duration_min: sum.duration_min } : null;
	let hrNote = $state('');
	function hrResult(list) {
		if (!list) { hrNote = 'Abholen hat nicht geklappt – in ein paar Minuten noch einmal versuchen.'; return; }
		const mine = (state) => list.find((r) => r.target?.ref === sum.client_id && r.state === state);
		const done = mine('applied');
		hrNote = done ? `Puls aus Apple Health übernommen: Ø ${done.hr.avg} · max ${done.hr.max} – ${importInfo(done.info)}`
			: mine('busy') ? 'Wird gerade hochgeladen – gleich noch einmal versuchen.'
			: nearbyText(list, hrSession) || NO_HR_TEXT;
	}

	// Mitteilungen erst nach einer gespeicherten Einheit anbieten (Einfach E7, Konzept 4.5): nur neue Konten mit
	// Onboarding-Stand, einmal (danach unter Einstellungen → Mitteilungen); der System-Dialog kommt erst nach dem
	// Antippen, nie während der Einheit.
	let support = $state('none');
	let offer = $state(false);
	let offerMsg = $state('');
	let offerOk = $state(false);
	let offerBusy = $state(false);
	function closeOffer() {
		onboarding.set(withOnboarding(onboarding.get(), { offer: 'closed' }));
		offer = false;
	}
	async function turnOn() {
		offerBusy = true;
		offerMsg = '';
		try {
			if (support === 'native') await enableLocal();
			else {
				await enablePush();
				refreshPush();
			}
			offerOk = true;
			onboarding.set(withOnboarding(onboarding.get(), { offer: 'closed' }));
		} catch (e) {
			offerMsg = e?.message === 'denied' ? 'Im System blockiert – in den Einstellungen des Geräts erlauben.' : !navigator.onLine ? 'Keine Verbindung – später in den Einstellungen unter „Mitteilungen“ einschalten.' : 'Einschalten ging nicht. Bitte noch einmal versuchen.';
		}
		offerBusy = false;
	}

	// Neuer Meilenstein (Erfolge EF-2, P3 3.7): beim Speichern bestimmt (`milestones`), hier nur noch nicht gefeierte –
	// ein anderes Gerät kann ihn inzwischen gefeiert haben. Gedämpft (`calm`, Prinzip 12/J3) keine Zeile und nichts
	// gemerkt: Er erscheint später im Raster mit „Neu“. Sonst Medaille (C3 d) als Moment, einmal Haptik, sofort gemerkt.
	// Der Platz der Zeile steht ab dem ersten Bild (unsichtbar, bis der Stand des Kontos da ist), damit „Fertig“ nicht
	// springt, während der Finger schon unterwegs ist (Ebene 1 (2)); fällt die Feier weg, bleibt die Lücke leer.
	// Schalter „Erfolge zeigen“ aus (K1): keine Feier, keine Erfolgszeile, kein Gold; Meilensteine bleiben ungemerkt.
	const show = showAchievements(progress.get());
	const pending = (sum?.milestones || []).filter((m) => m?.id);
	// Monatsaufgabe (Erfolge EF-5): gefeiert wie ein Meilenstein, in derselben Zeile; gemerkt in `progress.month.done`
	const monthDone = sum?.monthTask?.m ? sum.monthTask : null;
	const reserve = !!sum && (pending.length > 0 || !!monthDone) && !sum.calm && show;
	const feierOf = (ms, mt) => {
		const base = celebrationText(ms);
		if (!mt) return base;
		// allein steht die Monatsaufgabe als Überschrift (höchstens 5 Wörter, wording.md) mit dem Satz darunter
		return base ? { ...base, more: [base.more, monthDoneLine(mt)].filter(Boolean).join(' · ') } : { title: 'Monatsaufgabe geschafft.', more: monthDoneSentence(mt) };
	};
	let feier = $state(reserve ? feierOf(pending, monthDone) : null);
	let feierState = $state(reserve ? 'wait' : 'none'); // wait | show | gone | none
	let slot = $state();
	let slotH = $state(0);
	let cel = $state();
	let whyOpen = $state(false);
	const SYNC_WAIT = 1500; // (G) so lange wartet die Feier höchstens auf den Stand des Kontos
	async function celebrate() {
		if (!reserve) return false;
		// Mit Netz erst den Stand am Konto holen: Hat ein anderes Gerät denselben Meilenstein schon gefeiert, nicht noch einmal
		if (navigator.onLine) await Promise.race([progress.sync(), new Promise((r) => setTimeout(r, SYNC_WAIT))]).catch(() => {});
		const done = progress.get().celebrated || {};
		const list = pending.filter((m) => !done[m.id]);
		const cur = validMonth(progress.get().month);
		const mt = monthDone && !(cur?.m === monthDone.m && cur.done) ? monthDone : null;
		slotH = slot?.getBoundingClientRect().height || 0; // Höhe festhalten, bevor sich der Inhalt ändert (genau, nicht gerundet: sonst springt „Fertig“ um 1 px)
		if (!list.length && !mt) {
			feierState = 'gone';
			return false;
		}
		feier = feierOf(list, mt);
		feierState = 'show';
		let next = list.length ? markCelebrated(progress.get(), list.map((m) => m.id)) : null;
		if (mt) next = markMonthDone(next || progress.get(), mt.m) || next;
		if (next) progress.set(next);
		if (!buzzed) haptic('success');
		buzzed = true;
		await tick();
		moments.add({ kind: 'meilenstein', play: () => cel?.run() ?? 0, end: () => cel?.end() });
		return true;
	}

	// „Woche geschafft“ (Erfolge EF-3, B3): eine Zeile, Haptik `success` einmal zusammen mit dem Meilenstein; gedämpft
	// (J3) dieselbe Zeile ohne Haptik und ohne Bewegung. Bestwerte (D2) in Gold mit einmaligem Leuchten, außer gedämpft
	// und bei Übungen mit einer Belastung unter „Meiden“ (Prinzip 3: der Wert bleibt, nur ohne Gold).
	let buzzed = false;
	const reached = show ? sum?.week || null : null;
	const reachedFeier = !!reached && !sum?.calm;
	let weekIco = $state();
	const avoided = avoidedKeys(wins.map((w) => w.key), cachedCatalog().exercises);
	// Gold je Zeile: eine Meiden-Übung steht schlicht in derselben Karte, ihr Bestwert wird nicht mitgefeiert
	const golden = goldKeys(wins, avoided, { show, calm: !!sum?.calm });
	const gold = golden.size > 0;
	const allGold = gold && golden.size === wins.length;
	// Cardio-Rückmeldung (9. 12. 2026): „wieder geschafft“ bzw. „besser als zuletzt“ je Gerät und ein Anstoß fürs
	// nächste Mal. Nur bei „Erfolge zeigen“; gedämpft (J3) ohne Anstoß zu mehr und ohne Lob-Farbe.
	const cardioFb = show ? (sum?.cardioFeedback ?? []).map((f) => ({ ...f, nudge: sum?.calm && f.state !== 'less' ? null : f.nudge })) : [];
	const moreTeaser = [sum?.next && 'Als Nächstes', cardioFb.length && 'Ausdauer', firsts.length && 'Zum ersten Mal', sum?.hr ? 'Puls' : sum?.hrMissed ? 'ohne Puls gespeichert' : sum?.kcal?.high && 'kcal', shareOk && 'Teilen', 'Alle Einheiten'].filter(Boolean).join(' · ');
	let recsEl = $state();
	function glowRecords() {
		// zugeklappt (mehrere Bestwerte) leuchtet die Zeile selbst, nicht die verborgenen Einträge
		const rows = allGold || !recsOpen ? [recsEl] : [...(recsEl?.querySelectorAll('li[data-gold]') || [])];
		rows.forEach((el) => glowOnce(el, { tone: 'record', ms: 900 }));
		return 900;
	}
	function pop(el) {
		if (!el || reducedMotion()) return 0;
		play(el, [{ transform: 'scale(0.6)' }, { transform: 'scale(1)' }], { duration: 240, easing: EASE_OUT });
		return 240;
	}

	/**
	 * C1 c (Animationen M2): die Kopfzeilen (Kreis, Titel, Unterzeilen, Upload, Kennzahlen) erscheinen 50 ms versetzt;
	 * mit Feier (Schalter an, nicht gedämpft, Prinzip 12) dazu der Kreis 0,9 → 1 mit sich zeichnendem Häkchen und die
	 * Kennzahlen zählen 700 ms hoch (countUp). Gedämpft bzw. Schalter aus: nur das versetzte Erscheinen. Reduziert: alles
	 * sofort im Endzustand. Karten (Feier, Bestwerte, Woche) und „Fertig“ stehen vom ersten Bild an still (G): „Fertig“
	 * springt nie, und ihre Momente laufen ohne Wartezeit wie bisher.
	 */
	const lively = show && !sum?.calm;
	let mainEl = $state();
	let checkEl = $state();

	// Trainer bei „Einheit fertig“ (Wording-Konzept, Regeln 2, 3, 14): Überschrift und Satz aus dem Vorrat nach Lage, nur
	// mit Feier (lively). Steht „Woche geschafft“, ein geschafftes Ziel oder ein Meilenstein mit Feier auf dem Bildschirm, spricht dieser, die
	// Kopfzeile bleibt sachlich; ein Bestwert geht allem vor (ohne Satz für ihn, etwa ohne Gewicht, ebenfalls sachlich). Gedämpft bzw. Schalter aus: „Einheit gespeichert“.
	const vf = sum?.voice;
	const topRec = records.find((r) => golden.has(r.key) && (r.type === 'kg' || r.type === 'reps') && r.kg > 0);
	const lage = vf ? sessionLage({ first: vf.first, gapDays: vf.gapDays, cut: !!sum.budget && (sum.sets > 0 || sum.zone2 > 0), record: topRec }) : null;
	const trainer = lively && vf && (lage === 'record' || (!gold && !reachedFeier && !reserve))
		? sessionVoice(lage, vf.sid, {
			s: sum.sets || null, a: Math.round(sum.zone2) || null, d: setDiff > 0 ? setDiff : null, same: setDiff === 0, all: vf.all, k: vf.k || null,
			t: vf.gapDays || null, m: sum.budget ? cutMin(sum.budget.minutes, sum.budget.wanted) : null, g: sum.budget ? approxMin(sum.budget.from) : null,
			x: topRec?.name ?? null, kg: topRec ? num(topRec.kg) : null, w: topRec?.type === 'reps' ? topRec.reps : null
		})
		: null;
	const COUNT_DELAY = 250; // (G) Kennzahlen zählen, sobald ihre Zeile da ist
	const count = (to, digits = 0, format) => (lively ? { to, ms: 700, delay: COUNT_DELAY, digits, format } : { to, from: to });
	function enter() {
		if (!mainEl || reducedMotion()) return;
		staggerIn(mainEl.querySelectorAll('.sumhead > .check, .sumhead > h1, .sumhead > .sub, .sumhead > .up, .sumhead > .tiles'));
		// der heutige Tag hakt sich ab: Kreis federt, Häkchen zeichnet sich (nur Rückmeldung, auch ohne Feier)
		const ti = wk?.days.findIndex((d) => d.today && d.kind) ?? -1;
		if (ti >= 0 && dayEls[ti]) {
			play(dayEls[ti], [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: POP_MS, delay: 300, easing: EASE_OUT, fill: 'backwards' });
			drawIcon(dayEls[ti].querySelector('svg'), { delay: 450 });
		}
		if (!lively || !checkEl) return;
		coinIn(checkEl);
		drawIcon(checkEl.querySelector('svg'), { delay: 700 });
	}

	let tip = $state(null); // einmal beim Öffnen gewählt
	onMount(() => {
		enter();
		// Konfetti einmal je Einheit (Lukas 18. 12. 2026, Vorschlag 2), auch wenn „Woche geschafft“ dazukommt; ohne Feier nie
		if (lively && sum?.client_id && !confettiShown.has(sum.client_id)) { confettiShown.add(sum.client_id); confetti(); }
		if (sum) {
			support = pushSupport();
			offer = offerNotify({ record: pb.authStore.record, state: onboarding.get(), support, enabled: support === 'native' ? localEnabled() : support === 'ok' && deviceEnabled() });
			// nur einmal (Konzept 4.5: nach der ersten Einheit): beim Zeigen gemerkt, danach wieder der Tipp
			if (offer) onboarding.set(withOnboarding(onboarding.get(), { offer: 'shown' }));
		}
		// höchstens eine Erfolgszeile bzw. ein Tipp (Einfach 3.2): mit Feier kein Tipp. Mit reserviertem Platz auch dann
		// keiner, wenn die Feier wegfällt: Er käme erst nach dem Abgleich und schöbe „Fertig“ nach unten.
		if (sum && gold) moments.add({ kind: 'bestwert', play: glowRecords });
		if (reachedFeier) {
			moments.add({ kind: 'wochenziel', play: () => pop(weekIco) });
			if (!reserve) { haptic('success'); buzzed = true; }
		}
		// Sicherheit vor Feier (J3): gedämpft darf der Tipp (etwa „Schulter: zuletzt …“) neben der schlichten Zeile stehen
		if (sum) celebrate().catch(() => false).then((shown) => {
			if (!buzzed && reachedFeier) { haptic('success'); buzzed = true; }
			if (!shown && !offer && !reserve && !reachedFeier) tip = pickTips(readTipContext(new Date()), 'summary')[0] || null;
		});
		return onOutbox((items) => (outbox = items));
	});
	import Check from '@lucide/svelte/icons/check';
	import Target from '@lucide/svelte/icons/target';
	import Trophy from '@lucide/svelte/icons/trophy';
	import CloudCheck from '@lucide/svelte/icons/cloud-check';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import Flame from '@lucide/svelte/icons/flame';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
</script>

{#if sum}
	<main class="done" bind:this={mainEl}>
		<!-- Foto hinter Häkchen und Titel (19. 12. 2026, F1): Stimmung, gleiches Foto wie Heute-Karte und Schritt 1 dieser Einheit, Ausdauer nach dem genutzten Gerät -->
		<PhotoBackdrop kind={sum.kind === 'ausdauer' ? 'ausdauer' : 'kraft'} turn={sum.photo?.turn ?? 0} device={sum.photo?.device ?? ''} height="340px" class="sumphoto" />
		<ReportButton float />
		<!-- „Ein Blick“ (19. 12. 2026, S1): Titel, drei Zahlen, Bestwerte als eine Zeile, Woche kurz; der Rest in „Alles zur Einheit“.
		     Desktop: Bestätigung links, Woche, Bestwerte und „Fertig“ rechts (Mockup DeskZ) -->
		<div class="tl-cols"><div class="tl-col sumhead">
		<div class="check" aria-hidden="true" bind:this={checkEl}><Check strokeWidth={3} /></div>
		<h1 data-trainer={trainer ? '' : undefined}>{trainer?.title || 'Einheit gespeichert'}</h1>
		<p class="sub"><Dots text={`${routineLabel(sum.name)} · ${date}`} /></p>
		<!-- Ein Wort zur Leistung (UX-Prüfung E22); steht der Bestwert schon darunter, entfällt die Zeile (Dublette, Ebene 1 (8)) -->
		{#if !records.length}
			{#if trainer?.line}<p class="verdict" data-testid="verdict" data-trainer>{trainer.line}</p>
			{:else if verdict}<p class="verdict" data-testid="verdict">{verdict}</p>{/if}
		{/if}
		<!-- Upload-Status nie verstecken, solange die Einheit wartet; „Hochgeladen“ steht in „Alles zur Einheit“ -->
		{#if waiting}<p class="up wait" role="status"><CloudUpload aria-hidden="true" />Wird hochgeladen, sobald Netz da ist</p>{/if}

		<section class="tiles" aria-label="Kennzahlen">
			<div><span class="k">Dauer</span><b>{#if sum.duration_min < 1}&lt;&nbsp;1{:else}<span use:countUp={count(sum.duration_min)}>{sum.duration_min}</span>{/if}<small>&nbsp;min</small></b></div>
			{#if sum.kind === 'kraft' || sum.sets}<div><span class="k">Sätze</span><b><span use:countUp={count(sum.sets)}>{sum.sets}</span><small>/{sum.setsPlanned}</small></b></div>{/if}
			{#if sum.zone2}<div><span class="k">Ausdauer</span><b><span use:countUp={count(Math.round(sum.zone2), 0, fmt)}>{fmt(sum.zone2)}</span><small>&nbsp;min</small></b></div>{/if}
		</section>
		</div><div class="tl-col">
		{#if wins.length}
			<div class="recwrap" class:gold={allGold} bind:this={recsEl} data-gold={gold ? '' : undefined}>
				<Disclosure class="card recs-acc" variant="teaser" title={winsTitle} icon={goals.length ? Target : Trophy} teaser={winsTeaser} bind:open={recsOpen}>
					<ul class="reclist">
						{#each wins as w (w.key)}
							{@const WinIcon = w.text ? Target : Trophy}
							<li data-gold={golden.has(w.key) ? '' : undefined}>
								<b>{#if gold && !allGold && golden.has(w.key)}<WinIcon class="rti" aria-hidden="true" />{/if}{w.name}</b>
								{#if w.text}<span data-goal-done>Ziel {w.text} geschafft</span>{/if}
								{#if w.rec}<span>{w.text ? 'Bestwert: ' : ''}{recordCompare(w.rec)}</span>{/if}
							</li>
						{/each}
					</ul>
				</Disclosure>
			</div>
		{/if}
		{#if wk}
			<!-- Woche kurz: Leiste, darunter eine Zeile (geschafft bzw. Stand); der heutige Tag hakt sich ab. Namen wie die WeekStrip -->
			<section class="card wk" data-testid="week-card" aria-label={WEEK_STRIP_LABEL}>
				<ol class="wkdays">
					{#each wk.days as d, i (i)}
						<!-- Zeichen wie früher der Kalender auf Start (G-W10): Datum, geplant gestrichelt in der Farbe der Art, Ruhetage neutral -->
						<li class:today={d.today} data-kind={d.kind} data-planned={d.planned || undefined} data-before={d.before ? '' : undefined} aria-label="{dayLabel(d, i)}{d.today ? ', heute' : ''}">
							<span class="wkd" aria-hidden="true">{DAYS[i]}</span>
							<span class="wkc" aria-hidden="true" bind:this={dayEls[i]}>{#if d.kind}<Check />{:else}{d.date ?? ''}{/if}{#if d.outside}<span class="tl-art-dot" data-outside={d.outside}></span>{/if}</span>
						</li>
					{/each}
				</ol>
				<p class="wkline" data-testid="week-line">
					{#if reached}<span class="reached" class:calm={!reachedFeier} data-testid="week-reached" data-kind={reached.kind}><span class="rico" bind:this={weekIco}><CalendarCheck aria-hidden="true" /></span><b class="rtext">{reachedFeier ? reached.text : reached.plain || reached.text}</b></span>
					{:else if showAchievements(progress.get()) && wk.streak}<span class="wkstreak"><Flame aria-hidden="true" />{wk.streak}&nbsp;{wk.streak === 1 ? 'Woche' : 'Wochen'} in Folge</span>{/if}
					<span class="wkvals">{[wk.kraftSoll ? `Kraft ${wk.kraft}/${wk.kraftSoll}` : '', wk.soll ? `Ausdauer ${wk.zone2}/${wk.soll}\u00a0min` : ''].filter(Boolean).join(' · ')}</span>
				</p>
			</section>
		{:else if reached}
			<p class="reached solo" class:calm={!reachedFeier} data-testid="week-reached" data-kind={reached.kind}><span class="rico" bind:this={weekIco}><CalendarCheck aria-hidden="true" /></span><span class="rtext">{reachedFeier ? reached.text : reached.plain || reached.text}</span></p>
		{/if}
		{#if reserve}
			<div class="feier-slot" bind:this={slot} style:min-height={feierState !== 'wait' && slotH ? `${slotH}px` : null} data-feier={feierState}>
				{#if feierState === 'wait'}
					<!-- nur Platzhalter in Größe der Zeile: unsichtbar, ohne Rolle, nicht bedienbar -->
					<section class="card feier pending" aria-hidden="true" inert>
						<div class="frow">
							<Celebrate />
							<div class="ftext">
								<h2>{feier.title}</h2>
								{#if feier.more}<p class="fmore">{feier.more}</p>{/if}
							</div>
							<InfoButton label="Warum: Meilensteine" />
						</div>
					</section>
				{:else if feierState === 'show'}
					<section class="card feier" aria-labelledby="feier-h" data-testid="milestone-feier">
						<div class="frow">
							<Celebrate bind:this={cel} />
							<div class="ftext">
								<h2 id="feier-h">{feier.title}</h2>
								{#if feier.more}<p class="fmore">{feier.more}</p>{/if}
							</div>
							<InfoButton label="Warum: Meilensteine" controls="feier-why" bind:open={whyOpen} />
						</div>
						{#if whyOpen}<div class="tl-bubble" id="feier-why"><CiteText text={MILESTONE_WHY} /></div>{/if}
					</section>
				{/if}
			</div>
		{/if}
		{#if offer}
			<section class="card offer" aria-labelledby="offer-h" data-offer={support}>
				<h2 id="offer-h"><Bell class="ti" aria-hidden="true" />{support === 'install' ? 'Erst zum Home-Bildschirm' : 'Mitteilungen einschalten?'}</h2>
				{#if offerOk}
					<OkText text="Mitteilungen sind an." ok />
					<p class="otx">Passen die Uhrzeiten deiner Erinnerungen?</p>
					<a class="tl-textbtn olink" href="/plan">Wochenplan ansehen</a>
				{:else if support === 'install'}
					<p class="otx">Pausenende und Erinnerungen auch bei gesperrtem Bildschirm: In Safari auf „Teilen“ tippen, „Zum Home-Bildschirm“ wählen und die Mitteilungen dann in der installierten App einschalten.</p>
					<button type="button" class="tl-textbtn" onclick={closeOffer}>Nicht jetzt</button>
				{:else}
					<p class="otx">Pausenende und Erinnerungen auch bei gesperrtem Bildschirm. Die Uhrzeiten kommen aus deinem Wochenplan.</p>
					{#if offerMsg}<p class="otx err" role="alert">{offerMsg}</p>{/if}
					<div class="orow">
						<button type="button" class="secondary" disabled={offerBusy} aria-busy={offerBusy} onclick={turnOn}>Einschalten</button>
						<button type="button" class="tl-textbtn" onclick={closeOffer}>Nicht jetzt</button>
						<a class="tl-textbtn" href="/plan">Wochenplan ansehen</a>
					</div>
				{/if}
			</section>
		{/if}
		<!-- Ebene 2: alles Weitere zur Einheit; zugeklappt nennt der Teaser, was drinsteht -->
		<Disclosure class="card more" variant="teaser" title="Alles zur Einheit" teaser={moreTeaser} bind:open={moreOpen}>
			<div class="morebody">
				{#if records.length}
					{#if trainer?.line}<p class="verdict" data-testid="verdict" data-trainer>{trainer.line}</p>
					{:else if verdict}<p class="verdict" data-testid="verdict">{verdict}</p>{/if}
				{/if}
				{#if sum.next}<p class="mute nextup">Als Nächstes: {sum.next}</p>{/if}
				{#if sum.budget}<p class="mute cut">Gekürzt auf ca. {cutMin(sum.budget.minutes, sum.budget.wanted)}&nbsp;min ({sum.budget.learned ? 'meist' : 'geplant'} ca. {approxMin(sum.budget.from)}&nbsp;min)</p>{/if}
				{#if !waiting}<p class="up" role="status"><CloudCheck aria-hidden="true" />Hochgeladen</p>{/if}
				{#if sum.kcal?.high || sum.hr}
					<p class="mute morekpi">{#if sum.kcal?.high}Aktiv {kcalRange(sum.kcal)}{/if}{#if sum.kcal?.high && sum.hr}{' · '}{/if}{#if sum.hr}<span data-testid="hr-line">Puls Ø&nbsp;{sum.hr.avg} · max&nbsp;{sum.hr.max}</span>{/if}</p>
				{/if}
				{#if sum.hrMissed && !sum.hr}<p class="mute" data-testid="hr-missed">Ohne Puls gespeichert: Die Messwerte vom Pulsgurt ließen sich nicht lesen.</p>{/if}
				{#if sum.brisk}<p class="mute brisk" data-testid="brisk-line">{fmt(sum.brisk)}&nbsp;min zügig · zählen doppelt zum Soll</p>{/if}
				{#if healthOk}
					<HealthHrButton session={hrSession} onresult={hrResult} />
					{#if hrNote}<p class="hrnote" role="status">{hrNote}</p>{/if}
				{/if}
				{#if wk?.month}
					<!-- Statistik, Moment 1 (18. 12. 2026): sachlich (T3), auch gedämpft -->
					<p class="wkmonth" data-testid="month-line">
						<MonthBars values={wk.month.bars} cur={wk.month.bars.length - 1} grow />
						<span class="wkmtext">
							<b>{wk.month.n}. Einheit im {wk.month.name}</b>
							{#if wk.month.compare}<small>{wk.month.compare}</small>{/if}
						</span>
					</p>
				{/if}
				{#if cardioFb.length}
					<section class="recs cfb" data-testid="cardio-feedback">
						<h2><HeartPulse class="ti" aria-hidden="true" />Ausdauer</h2>
						<ul>
							{#each cardioFb as f (f.key)}
								<li data-state={f.state} class:praise={f.state !== 'less' && !sum?.calm}>
									<b>{f.name}</b><span>{f.text}</span>
									{#if f.nudge}<span class="next"><ArrowRight aria-hidden="true" />Nächstes Mal: {f.nudge.text}</span>{/if}
								</li>
							{/each}
						</ul>
					</section>
				{/if}
				{#if firsts.length}
					<section class="recs first">
						<h2><Sparkles class="ti" aria-hidden="true" />Zum ersten Mal</h2>
						<ul>
							{#each firsts as r (r.key)}
								<li><b>{r.name}</b><span>{recordText(r)}</span></li>
							{/each}
						</ul>
					</section>
				{/if}
				<div class="morerow">
					{#if shareOk}<button type="button" class="secondary share" onclick={() => (shareOpen = true)} data-share-open><Share2 aria-hidden="true" />Teilen</button>{/if}
					<a class="secondary allsess" href="/verlauf?tab=einheiten">Alle Einheiten</a>
				</div>
			</div>
		</Disclosure>
		<TipCard {tip} compact />
		<!-- L-E17: „Fertig“ als feste Leiste unten (wie .finbar der Einheit), Karten scrollen darüber -->
		<div class="sumspace" aria-hidden="true"></div>
		</div></div>
		<ActionBar class="sumbar"><a class="btn primary go" href="/">Fertig</a></ActionBar>
	</main>
	{#if shareOk}<ShareSheet open={shareOpen} data={sum} onclose={() => (shareOpen = false)} />{/if}
{/if}

<style>
	.wk { margin-top: 16px; display: grid; gap: 12px; text-align: left; }
	.wkmonth { margin: 0; display: flex; align-items: center; gap: 12px; text-align: left; }
	.wkmtext { display: flex; flex-direction: column; min-width: 0; }
	.wkmtext b { font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.wkmtext small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.wkstreak { display: inline-flex; align-items: center; gap: 4px; font-size: var(--fs-sm); font-weight: 600; color: var(--record-ink); }
	.wkstreak :global(svg) { width: 16px; height: 16px; }
	.wkdays { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }
	.wkdays li { display: grid; justify-items: center; gap: 4px; }
	.wkd { font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); }
	.today .wkd { color: var(--foreground); font-weight: 800; }
	/* wie der Kalender auf Start: Ruhetag neutral mit Datum, geplant gestrichelt in der Farbe der Art, erledigt getönt
	   mit Häkchen (N7), durchgezogen auch an einem geplanten Tag */
	.wkc { position: relative; width: 32px; height: 32px; display: grid; place-items: center; border-radius: 50%; border: 2px solid transparent; background: var(--muted); font: 600 var(--fs-sm) var(--font-sans); color: var(--foreground); }
	[data-planned='kraft'] .wkc, [data-planned='ausdauer'] .wkc { border-style: dashed; background: transparent; }
	[data-planned='kraft'] .wkc { border-color: var(--primary); }
	[data-planned='ausdauer'] .wkc { border-color: var(--info); }
	[data-before] .wkc { background: transparent; color: var(--muted-foreground); }
	.today:not([data-planned]) .wkc { border-color: var(--foreground); }
	[data-kind='kraft'] .wkc { border: 2px solid var(--primary); background: var(--primary-soft); color: var(--primary-ink); }
	[data-kind='ausdauer'] .wkc { border: 2px solid var(--info); background: var(--info-soft); color: var(--info-ink); }
	.wkc :global(svg) { width: 16px; height: 16px; stroke-width: 3; }
	.wkline { margin: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 10px; font-size: var(--fs-md); }
	.wkvals { color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
	.done { position: relative; text-align: center; display: grid; gap: 12px; padding-top: 132px; }
	/* über dem Foto: .tl-cols/.tl-col sind am Handy display: contents, deshalb ihre Kinder */
	.done .tl-col > :global(*) { position: relative; z-index: 1; }
	.sumhead h1 { text-shadow: 0 1px 12px color-mix(in oklab, var(--background) 60%, transparent); }
	@media (min-width: 1024px) {
		.done { max-width: 1064px; }
		/* ohne Navigation volle Breite: zwei Spalten nebeneinander wie vorher (Flex), nicht das Raster der Tab-Seiten, sonst klebt die Bestätigung (sticky) nicht bzw. über dem Rest */
		.done > .tl-cols { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0 24px; margin-top: 0; }
		.done > .tl-cols > .tl-col { flex: 1 1 380px; margin-top: 0; }
		.done .tl-col { display: grid; gap: 12px; align-content: start; }
		.sumhead { position: sticky; top: 32px; }
	}
	.check { width: 72px; height: 72px; margin: 0 auto; border-radius: 50%; display: grid; place-items: center; font-size: 36px; font-weight: 700; color: var(--on-success); background: var(--success); box-shadow: 0 0 0 8px color-mix(in oklch, var(--success) 20%, transparent); }
	.check :global(svg) { width: 38px; height: 38px; }
	:global(.ti) { width: 22px; height: 22px; color: var(--icon); vertical-align: -3px; margin-right: 6px; }
	.sub { margin: -6px 0 0; font-size: var(--fs-base); color: var(--foreground); }
	.verdict { margin: 0; font-size: var(--fs-lg); font-weight: 700; color: var(--foreground); }
	.share, .allsess { display: inline-flex; align-items: center; justify-content: center; gap: 8px; flex: 1 1 140px; }
	.share :global(svg) { width: 18px; height: 18px; }
	.up { margin: 0; font-size: var(--fs-md); font-weight: 600; color: var(--success-ink); display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
	.up :global(svg) { width: 18px; height: 18px; }
	.up.wait { color: var(--info-ink); }
	.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 8px; margin-top: 8px; }
	.tiles div { background: var(--card); border: 1px solid var(--border); border-radius: var(--card-radius); padding: 12px 8px; display: grid; gap: 4px; }
	.brisk, .morekpi, .nextup, .cut { margin: 0; font-size: var(--fs-md); }
	.k { font-size: var(--fs-xs); font-weight: 600; color: var(--muted-foreground); text-transform: uppercase; letter-spacing: .05em; }
	.tiles b { font: var(--num-weight) var(--num-md)/1 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; }
	.tiles small { font: 500 var(--fs-sm) var(--font-sans); color: var(--muted-foreground); }
	.recs { text-align: left; display: grid; gap: 8px; }
	.recwrap { display: grid; text-align: left; }
	.reclist { list-style: none; margin: 0; padding: 0 0 4px; display: grid; gap: 8px; }
	.reclist li { display: grid; }
	.reclist li b { display: flex; align-items: center; gap: 6px; }
	.reclist li span { font-size: var(--fs-md); color: var(--muted-foreground); }
	.reclist :global(.rti) { width: 16px; height: 16px; flex: none; color: var(--record-ink); }
	.recs ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.recs li { display: grid; }
	.recs li span { font-size: var(--fs-md); color: var(--muted-foreground); }
	.first h2 { font-size: var(--fs-2xl); }
	.cfb h2 { font-size: var(--fs-2xl); }
	.cfb li.praise span:not(.next) { color: var(--foreground); }
	.cfb .next { display: flex; align-items: center; gap: 6px; margin-top: 2px; font-weight: 600; color: var(--info-ink); }
	.cfb .next :global(svg) { width: 16px; height: 16px; flex: none; }
	/* Gold für Bestwerte (D2, Designkonzept Prinzip 5): nur das Symbol, Text bleibt in Satzfarbe */
	.recwrap.gold :global(.dc-icon) { color: var(--record-ink); }
	/* gemischt (eine Meiden-Übung dabei): Gold nur an den Zeilen, die gefeiert werden; Titel-Symbol neutral */
	.recs:not(.first) li b { display: flex; align-items: center; gap: 6px; }
	.recs :global(.rti) { width: 16px; height: 16px; flex: none; color: var(--record-ink); }
	.reached { margin: 0; display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-size: var(--fs-base); font-weight: 600; color: var(--foreground); }
	.reached.solo { display: flex; font-size: var(--fs-lg); }
	.rico { display: inline-grid; place-items: center; color: var(--success-ink); }
	.rico :global(svg) { width: 22px; height: 22px; }
	.reached .rtext { text-align: left; min-width: 0; }
	.reached.calm { font-weight: 500; }
	.reached.calm .rico { color: var(--icon); }
	.first :global(.ti) { width: 18px; height: 18px; color: var(--muted-foreground); }
	/* breite Fenster: der Knopf bleibt knopfbreit und mittig statt über die ganze Leiste */
	.go { justify-self: center; width: min(100%, 420px); }
	.done :global(.more) { text-align: left; }
	.morebody { display: grid; gap: 12px; text-align: left; }
	.morebody .up { justify-content: flex-start; }
	.morerow { display: flex; flex-wrap: wrap; gap: 8px; }
	.hrnote { margin: 0; font-size: var(--fs-md); text-align: left; }
	.go.primary { margin-top: 0; }
	.sumspace { height: calc(76px + env(safe-area-inset-bottom)); }
	.feier-slot { display: grid; }
	.feier { text-align: left; display: grid; gap: 4px; }
	.feier.pending { visibility: hidden; }
	.frow { display: flex; align-items: center; gap: 12px; }
	.ftext { flex: 1; min-width: 0; display: grid; gap: 2px; }
	.feier h2 { margin: 0; font-size: var(--fs-2xl); line-height: 1.3; }
	.fmore { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.offer { text-align: left; display: grid; gap: 8px; }
	.offer h2 { font-size: var(--fs-2xl); }
	.otx { margin: 0; font-size: var(--fs-base); line-height: 1.45; }
	.otx.err { color: var(--destructive-ink); font-size: var(--fs-md); }
	.olink { justify-self: start; }
	.orow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
</style>
