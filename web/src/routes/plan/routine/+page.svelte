<script>
	// Routineneditor: Blöcke als Karten, Cardio und Übungen in Sheets, Umsortieren am Griff. Jede
	// Änderung landet nach 300 ms als lokaler Entwurf; gespeichert wird nur online über „Speichern“.
	import { routineLabel } from '$lib/routineName.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { APP_NAME } from '$lib/brand.js';
	import { onMount, tick } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { failReason, failedText, networkError } from '$lib/safeSend';
	import { cachedCatalog, loadCatalog, fetchCatalog, cacheTemplate, routines, baseKey, resolveRoutine } from '$lib/data';
	import {
		fromLegacy, toForm, fromForm, validateRoutine, routineStats, moveItem, moveBlock, dissolvedGroups, linkNext, unlink,
		normalizeGroups, NEW_BLOCKS, newBlock, newItem, newId, saveRoutine, createRoutine, readDraft, writeDraft, clearDraft, draftConflict,
		NEW_ROUTINE, emptyForm, blockMinutesList, trackingLookup, archiveRoutine
	} from '$lib/routine';
	import { trackingOf, recentKeys } from '$lib/exercises';
	import { cachedStatsData, knownEntries } from '$lib/stats';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { refreshGoal } from '$lib/goal';
	import { refreshPush } from '$lib/push';
	import { removeRoutine, removeQuestion } from '$lib/planActions';
	import { validView, fieldErrors, headText, alignGroupSets } from '$lib/routineView.js';
	import PlanShareSheet from '$lib/PlanShareSheet.svelte';
	import { routineShare } from '$lib/planShare.js';
	import Share from '@lucide/svelte/icons/share';
	import { routineDays } from '$lib/schedule.js';
	import { readNotify } from '$lib/notify.js';
	import { adoptStandardPlan } from '$lib/onboard';
	import { routineVolume, volumeRows, asWeek } from '$lib/volume';
	import { routineCheck } from '$lib/plancheck';
	import { coach } from '$lib/coach';
	import LockedNote from '$lib/LockedNote.svelte';
	import { tipsState, hiddenOf } from '$lib/tips';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import CheckItems from '$lib/CheckItems.svelte';
	import WhySheet from '$lib/WhySheet.svelte';
	import { toaster, passToast } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import SortList from '$lib/SortList.svelte';
	import BlockCard from '$lib/BlockCard.svelte';
	import CardioBlockSheet from '$lib/CardioBlockSheet.svelte';
	import ItemSheet from '$lib/ItemSheet.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ReportButton from '$lib/ReportButton.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import OkText from '$lib/OkText.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Plus from '@lucide/svelte/icons/plus';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
	import Copy from '@lucide/svelte/icons/copy';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Play from '@lucide/svelte/icons/play';
	import { live, startSession } from '$lib/live.svelte.js';
	import { scheduleUploadCheck } from '$lib/push';
	import { unlockAudio } from '$lib/sound';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Segment from '$lib/Segment.svelte';
	const KIND_OPTS = [{ key: 'kraft', label: 'Kraft' }, { key: 'ausdauer', label: 'Ausdauer' }];

	let catalog = $state(cachedCatalog());
	let routine = $state(null);
	let routineId = $state('');
	let form = $state(null);
	let saved = $state(''); // Formular wie am Server (JSON), Vergleich für „geändert“
	let base = ''; // updated der Routine beim Öffnen (Entwurf erkennt Änderungen anderer Geräte)
	let offer = $state(null); // { draft, conflict }
	let missing = $state(false);
	let online = $state(true);
	let saving = $state(false);
	let msg = $state('');
	let clash = $state(false); // anderswo geändert: vor dem Speichern fragen
	let ok = $state('');
	const toast = toaster();
	let coachV = $state(coach.get());
	// Gesperrtes Trainingsprofil (F-E4): ohne Einschränkungen gerechnet fehlten Meiden/Klären still – deshalb weg mit Hinweis
	let coachLocked = $state(coach.locked());
	let tipsV = $state(tipsState.get());
	let volOpen = $state(false);
	let why = $state(null);

	const uid = () => pb.authStore.record?.id || '';
	const own = $derived(routines(catalog.templates).filter((r) => r.user));
	const byKey = $derived(Object.fromEntries(catalog.exercises.map((e) => [e.key, e])));
	const errs = $derived(form ? validateRoutine(form, catalog.exercises) : {});
	const json = $derived(form ? JSON.stringify(form) : '');
	const dirty = $derived(!!form && json !== saved);
	// Unverändert: gespeicherte Minuten wie in der Liste und auf der Startseite; geändert: neu geschätzt
	// L-S18: Kopf und Liste zeigen nur gültige Werte – ein ungültiges Feld nimmt den letzten fehlerfreien Stand
	// (`good`, bewusst nicht reaktiv: wird nach jeder fehlerfreien Änderung nachgezogen)
	let good = null;
	$effect(() => {
		if (form && !fieldErrors(errs).length) good = $state.snapshot(form);
	});
	const shown = $derived(form ? validView(form, errs, good) : null);
	const stats = $derived(shown ? (dirty || !routine ? routineStats(fromForm(shown), catalog.exercises) : { ...routineStats(fromForm(shown), catalog.exercises), minutes: routineStats(fromLegacy(routine, phaseAt(cachedPhaseLog(), new Date()), catalog.exercises), catalog.exercises).minutes }) : null);
	// Geschätzte Minuten je Block (inkl. Pausen und Wechsel zum nächsten Block) für die Kopfzeile der Blockkarten;
	// zusammen ergeben sie die Gesamtschätzung der Kopfzeile
	const blockMin = $derived(shown ? blockMinutesList(fromForm(shown, catalog.exercises).blocks, { tracking: trackingLookup(catalog.exercises) }, { step: 5 }) : []);
	const metaText = $derived(form ? headText(form.kind, stats) : '');
	const exName = (key) => byKey[key]?.name || key;
	// Sätze je Gruppe und Hinweise zur Routine, live aus dem Formular
	const phaseKey = () => phaseAt(cachedPhaseLog(), new Date());
	const formRoutine = $derived(form ? { ...fromForm($state.snapshot(form)), id: routineId || 'neu' } : null);
	const hasSets = $derived(!!form?.blocks.some((b) => b.type === 'sets'));
	const vol = $derived(formRoutine && hasSets ? routineVolume(formRoutine, catalog.exercises, { phaseKey: phaseKey() }) : null);
	const SAFETY_CHECKS = ['avoid_tag', 'ask_tag'];
	// Sortieren als Modus (Verschlanken N22): Griffe an Blöcken und Übungen erst nach „Sortieren“
	let sorting = $state(false);
	const canSort = $derived(!!form && (form.blocks.length > 1 || form.blocks.some((b) => (b.items?.length || 0) > 1)));
	// Verschwindet „Sortieren/Fertig“ (nichts mehr zu sortieren), endet auch der Modus – sonst blieben Griffe ohne „Fertig“
	$effect(() => { if (!canSort && sorting) sorting = false; });
	// Meiden und Klären bleiben auf Ebene 1 lesbar (N9, „Nie verstecken“): als Markierung mit Anzahl wie im Plan-Check-Teaser
	// unter der Werkzeugzeile und an der betroffenen Übungszeile (BlockCard `flags`)
	const flagSets = $derived.by(() => {
		const avoid = new Set();
		const ask = new Set();
		for (const it of volChecks) {
			if (it.id === 'avoid_tag') avoid.add(it.key.slice('avoid_tag:'.length));
			if (it.id === 'ask_tag') for (const k of it.data?.exercises || []) ask.add(k);
		}
		return { avoid, ask };
	});
	const volChecks = $derived(formRoutine ? routineCheck(formRoutine, { exercises: catalog.exercises, coach: coachV, phaseKey: phaseKey(), hidden: hiddenOf(tipsV) }).filter((it) => !coachLocked || !SAFETY_CHECKS.includes(it.id)) : []);
	function openWhy(it) {
		volOpen = false;
		why = it;
	}
	const blockIndex = (id) => form.blocks.findIndex((b) => b.id === id);
	const snap = (v) => JSON.parse(JSON.stringify(v));

	// ---------- Laden ----------
	function open(r) {
		routine = r;
		routineId = r.id;
		base = r.updated || '';
		const f = toForm(fromLegacy(r, phaseAt(cachedPhaseLog(), new Date()), catalog.exercises));
		for (const b of f.blocks) if (b.type === 'sets') b.items = normalizeGroups(b.items); // Einzelübung mit altem Buchstaben
		saved = JSON.stringify(f);
		form = f;
		const d = readDraft(r.id);
		const back = new URLSearchParams(location.search).has('weiter'); // zurück aus „Dein Verlauf“ (L-N01)
		if (d && JSON.stringify(d.form) !== saved && back && !draftConflict(d, r)) form = d.form;
		else if (d && JSON.stringify(d.form) !== saved) offer = { draft: d, conflict: draftConflict(d, r) };
		else if (d) clearDraft(r.id);
	}
	// Startpunkt „Leer“: Die Routine entsteht erst beim ersten Speichern (PocketBase nimmt keine ohne Block).
	function openNew() {
		routine = null;
		routineId = NEW_ROUTINE;
		base = '';
		const f = readDraft(NEW_ROUTINE)?.form || emptyForm();
		saved = JSON.stringify(emptyForm('', f.kind));
		form = f;
	}
	async function init(id) {
		if (id === NEW_ROUTINE) {
			openNew();
			if (navigator.onLine) catalog = await loadCatalog().catch(() => catalog);
			return;
		}
		let r = catalog.templates.find((t) => t.id === id);
		if (r) open(r);
		if (!navigator.onLine) {
			missing = !r;
			return;
		}
		try {
			const res = await adoptStandardPlan();
			catalog = res.catalog || (await loadCatalog());
		} catch {
			missing = !r;
			return;
		}
		const fresh = catalog.templates.find((t) => t.id === id);
		// Standardvorlage geöffnet, inzwischen gibt es die eigene Routine dazu: diese bearbeiten.
		const mine = fresh && !fresh.user ? own.find((t) => baseKey(t.key) === fresh.key) : null;
		if (mine && !dirty) {
			goto(`/plan/routine?id=${encodeURIComponent(mine.id)}`, { replaceState: true });
			offer = null;
			return open(mine);
		}
		if (!fresh) {
			missing = !r;
			return;
		}
		if (!r || (fresh.updated !== base && !dirty && !offer)) open(fresh);
		else routine = fresh;
	}

	// ---------- Entwurf ----------
	// Geschrieben wird 300 ms nach der letzten Änderung; beim Verlassen (Zurück, Seite verlassen) sofort,
	// sonst fehlt die letzte Eingabe – Verlassen fragt nicht nach.
	let draftTimer;
	let pendingDraft = null;
	function flushDraft() {
		clearTimeout(draftTimer);
		const write = pendingDraft;
		pendingDraft = null;
		write?.();
	}
	// „Anderen Stand laden“ (SEITEN-05): den neueren Stand vom Server öffnen, der eigene Entwurf entfällt.
	async function loadOther() {
		msg = '';
		try {
			catalog = await fetchCatalog();
			const fresh = catalog.templates.find((t) => t.id === routineId);
			if (!fresh) throw new Error('Routine nicht gefunden');
			flushDraft();
			clearDraft(routineId);
			offer = null;
			clash = false;
			open(fresh);
		} catch (e) {
			msg = networkError(e) ? 'Kein Netz. Mit Netz noch einmal versuchen.' : `Nicht geladen: ${failReason(e)}`;
		}
	}
	$effect(() => {
		if (!form || offer) return;
		const now = json;
		const isDirty = now !== saved;
		const id = routineId;
		const b = base;
		clearTimeout(draftTimer);
		pendingDraft = () => (isDirty ? writeDraft(id, b, JSON.parse(now)) : clearDraft(id));
		draftTimer = setTimeout(flushDraft, 300);
	});
	function useDraft() {
		form = offer.draft.form;
		offer = null;
	}
	function dropDraft() {
		clearDraft(routineId);
		offer = null;
	}
	const draftTime = $derived(offer ? new Date(offer.draft.at).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }) : '');

	// ---------- Blöcke ----------
	let blockSel = $state(null); // Index des Blocks im Block-Sheet
	const keepBlock = holder();
	const blockView = $derived(keepBlock(blockSel != null && form?.blocks[blockSel] ? { b: form.blocks[blockSel], bi: blockSel } : null));
	let cardioSel = $state(null);
	let adding = $state(false);

	function setBlock(bi, patch) {
		Object.assign(form.blocks[bi], patch);
	}
	function moveBlockAt(from, to) {
		if (from === to) return;
		form.blocks = moveBlock(form.blocks, from, to);
	}
	function moveBlockBy(d) {
		const bi = blockSel;
		const to = bi + d;
		if (to < 0 || to >= form.blocks.length) return;
		moveBlockAt(bi, to);
		blockSel = to;
	}
	function duplicateBlock() {
		const bi = blockSel;
		const copy = snap(form.blocks[bi]);
		copy.id = newId('b', 5);
		copy.items = copy.items.map((it) => ({ ...it, id: newId('i', 6) }));
		form.blocks.splice(bi + 1, 0, copy);
		blockSel = null;
		// Rückgängig wie beim Entfernen (Landkarte 19. 12. 2026): nimmt genau die Kopie wieder heraus
		toast.show(`${copy.name || 'Block'} dupliziert`, () => {
			const i = form.blocks.findIndex((b) => b.id === copy.id);
			if (i >= 0) form.blocks.splice(i, 1);
		});
	}
	function removeBlock() {
		const bi = blockSel;
		const b = snap(form.blocks[bi]);
		blockSel = null;
		form.blocks.splice(bi, 1);
		toast.show(`${b.name || 'Block'} entfernt`, () => form.blocks.splice(Math.min(bi, form.blocks.length), 0, b));
	}
	async function addBlock(key) {
		adding = false;
		const b = newBlock(key);
		form.blocks.push(b);
		await tick();
		document.getElementById(`block-${b.id}`)?.scrollIntoView({ block: 'center' });
		if (b.type === 'cardio') return;
		const bi = form.blocks.length - 1;
		openPicker('add', bi);
	}

	// ---------- Übungen ----------
	let itemSel = $state(null); // { bi, ii }
	let picker = $state(null); // { mode, bi, ii }
	let help = $state(null);
	let recent = $state([]);
	const KIND_OF = { sets: 'kraft', check: 'schulter', stretch: 'dehnen' };

	function setItem(bi, ii, patch) {
		Object.assign(form.blocks[bi].items[ii], patch);
	}
	function setItems(bi, items, text) {
		const id = form.blocks[bi].id;
		const before = snap(form.blocks[bi].items);
		form.blocks[bi].items = items;
		const gone = dissolvedGroups(before, items);
		if (text || gone.length) {
			const t = text || `Supersatz ${gone.join(', ')} aufgelöst`;
			toast.show(t, () => {
				const i = blockIndex(id);
				if (i >= 0) form.blocks[i].items = before;
			});
		}
	}
	function moveItemAt(bi, from, to) {
		if (from === to) return;
		setItems(bi, moveItem(snap(form.blocks[bi].items), from, to));
	}
	function moveItemBy(d) {
		const { bi, ii } = itemSel;
		const to = ii + d;
		if (to < 0 || to >= form.blocks[bi].items.length) return;
		moveItemAt(bi, ii, to);
		itemSel = { bi, ii: to };
	}
	function link(bi, ii, on) {
		const items = snap(form.blocks[bi].items);
		form.blocks[bi].items = on ? linkNext(items, ii) : unlink(items, ii);
	}
	// L-S22: Routine teilen (Stand des Editors, nur gültige Werte); erst schließt das Menü (keine gestapelten Sheets)
	let share = $state(null);
	function openShare() {
		menu = false;
		const r = { ...fromForm($state.snapshot(shown)), id: routineId || 'neu', key: routine?.key || '' };
		share = routineShare(resolveRoutine(r, catalog.exercises), stats?.minutes || 0);
	}
	// L-S17: alle Übungen des Supersatzes auf dieselbe Satzzahl, mit Rückgängig
	function align(bi, ii, n) {
		setItems(bi, alignGroupSets(snap(form.blocks[bi].items), ii, n), `Supersatz auf ${n} Sätze angeglichen`);
	}
	// L-N01: Verlauf einer Übung (Cache plus Outbox, geht ohne Netz); vor dem Wechsel den Entwurf sichern und die
	// Adresse markieren, damit „Zurück“ ihn ohne Rückfrage wieder aufnimmt
	const pastEntries = () => knownEntries(cachedStatsData(), catalog);
	function toHistory(href) {
		flushDraft();
		if (routineId) replaceState(`/plan/routine?id=${encodeURIComponent(routineId)}&weiter`, {});
		goto(href);
	}
	function removeItem() {
		const { bi, ii } = itemSel;
		const name = exName(form.blocks[bi].items[ii].exercise);
		itemSel = null;
		const items = snap(form.blocks[bi].items);
		items.splice(ii, 1);
		setItems(bi, form.blocks[bi].type === 'sets' ? normalizeGroups(items) : items, `${name} entfernt`);
	}
	function openPicker(mode, bi, ii = 0) {
		try {
			recent = recentKeys(knownEntries(cachedStatsData(), catalog));
		} catch {
			recent = [];
		}
		picker = { mode, bi, ii, kind: KIND_OF[form.blocks[bi]?.type] || '' };
	}
	function picked(keys, opts = {}) {
		const { mode, bi, ii } = picker;
		picker = null;
		const b = form.blocks[bi];
		if (!b || !keys.length) return;
		if (mode === 'replace') {
			const it = b.items[ii];
			const was = trackingOf(byKey[it.exercise]) === 'time';
			const now = trackingOf(byKey[keys[0]]) === 'time';
			const patch = { exercise: keys[0] };
			if (was !== now && b.type !== 'stretch') {
				const d = newItem(b.type, keys[0], null, catalog.exercises);
				Object.assign(patch, { repsFrom: d.repsFrom, repsTo: d.repsTo });
			}
			setItem(bi, ii, patch);
			return;
		}
		const items = snap(b.items);
		let prev = items.at(-1) || null;
		for (const key of keys) {
			const it = newItem(b.type, key, prev, catalog.exercises);
			if (opts.superset && b.type === 'sets') it.group = '#';
			items.push(it);
			prev = it;
		}
		b.items = b.type === 'sets' ? normalizeGroups(items) : items;
	}
	async function reloadCatalog() {
		catalog = await loadCatalog();
	}

	// ---------- Routine ----------
	let menu = $state(false);
	function discard() {
		menu = false;
		form = JSON.parse(saved);
		clearDraft(routineId);
		msg = '';
	}
	async function copy() {
		menu = false;
		if (Object.keys(errs).length) return toast.show('Erst die markierten Felder prüfen, dann kopieren');
		if (!navigator.onLine) return toast.show('Kopieren geht nur mit Netz.');
		try {
			const data = fromForm(snap(form), catalog.exercises);
			const rec = await createRoutine({ name: `${data.name} (Kopie)`.slice(0, 60), kind: data.kind, blocks: data.blocks }, own);
			await reloadCatalog();
			offer = null;
			const fromId = routine?.id;
			goto(`/plan/routine?id=${encodeURIComponent(rec.id)}`);
			const opened = catalog.templates.find((t) => t.id === rec.id) || rec;
			open(opened);
			// Rückgängig wie „Kopie angelegt“ im Plan (Landkarte 19. 12. 2026): Kopie archivieren, zurück zum Original. Nur
			// solange die Kopie unverändert ist (Gegenprüfung): nichts eingetippt, kein Entwurf, nicht gespeichert – sonst
			// gingen Eingaben verloren; dann bleibt sie und der Hinweis sagt, wie sie sich löschen lässt.
			toast.show('Kopie angelegt', async () => {
				flushDraft();
				const now = routine?.id === rec.id ? routine : catalog.templates.find((t) => t.id === rec.id);
				const changed = (routineId === rec.id && dirty) || !!readDraft(rec.id) || (now?.updated || '') !== (opened.updated || '');
				if (changed) return toast.show('Kopie schon geändert, sie bleibt. Löschen geht über ⋯.', null, { kind: 'info' });
				try {
					await archiveRoutine(rec);
					clearDraft(rec.id);
					await reloadCatalog();
					const orig = catalog.templates.find((t) => t.id === fromId);
					if (orig) {
						goto(`/plan/routine?id=${encodeURIComponent(orig.id)}`, { replaceState: true });
						open(orig);
					} else goto('/plan');
				} catch (e) {
					toast.show(failedText('Kopie nicht entfernt', e));
				}
			});
		} catch (e) {
			toast.show(networkError(e) ? 'Kopieren geht nur mit Netz.' : `Nicht kopiert: ${failReason(e)}`);
		}
	}
	// „Starten“ im Menü (UX-Prüfung S34): startet den gespeicherten Stand, deshalb erst nach dem Speichern
	function start() {
		menu = false;
		unlockAudio(); // iOS gibt Web Audio erst nach einer Berührung frei
		startSession(catalog.templates.find((t) => t.id === routine.id) || routine, catalog, phaseAt(cachedPhaseLog(), new Date()));
		scheduleUploadCheck(live.s.startedAt);
		goto('/einheit');
	}
	// L-Z02 Teil 3: dieselbe Rückfrage wie im Plan, wenn die Routine im Wochenplan steht; sonst sofort mit Rückgängig
	let delAsk = $state(false);
	$effect(() => { if (!menu) delAsk = false; });
	const delText = $derived(menu && routine?.id ? removeQuestion(routineLabel(routine.name), routineDays(readNotify().plan, routine, routines(catalog.templates))) : '');
	const focusNow = (node) => { node.focus(); };
	const askRemove = () => (delText ? (delAsk = true) : remove());
	async function remove() {
		menu = false;
		if (!navigator.onLine) return toast.show('Löschen geht nur mit Netz.');
		try {
			const name = routine.name;
			const undo = await removeRoutine(routine, { templates: catalog.templates, exercises: catalog.exercises });
			clearDraft(routineId);
			passToast(`${name} gelöscht`, undo);
			goto('/plan');
		} catch (e) {
			toast.show(failedText('nicht gelöscht', e));
		}
	}

	// ---------- Speichern ----------
	const goalText = (g) => `Wochen-Soll jetzt ${g.kraft}× Kraft · Ausdauer ${g.zone2}\u00a0min (ab dieser Woche)`;
	async function save(force = false) {
		msg = '';
		ok = '';
		if (Object.keys(errs).length) {
			msg = form.blocks.length ? 'Bitte die markierten Felder prüfen.' : 'Füge mindestens einen Block hinzu.';
			await tick();
			const el = document.querySelector('main [aria-invalid="true"], main [data-invalid]');
			el?.scrollIntoView({ block: 'center' });
			el?.focus({ preventScroll: true });
			return;
		}
		saving = true;
		try {
			const data = snap(form);
			// Anderswo inzwischen geändert (anderes Gerät, zweiter Tab): erst fragen, sonst ginge jener Stand still verloren (SEITEN-05)
			if (!force && routine?.id && routine.user && base) {
				const now = await pb.collection('templates').getOne(routine.id, { fields: 'updated,name,kind,blocks' });
				if ((now.updated || '') !== base) {
					// nur umsortiert oder aus dem Cache geöffnet: Inhalt gleich → kein Streit, Stand nachführen
					const content = (r) => JSON.stringify([r.name, r.kind, r.blocks]);
					if (content(now) !== content(routine)) {
						clash = true;
						return;
					}
					base = now.updated || '';
				}
			}
			clash = false;
			const rec = await saveRoutine(routine, data, own, catalog.exercises);
			const oldId = routineId;
			try {
				catalog = await fetchCatalog();
			} catch {
				// Nachladen gescheitert: den gespeicherten Datensatz selbst in Katalog und Cache legen (SEITEN-03)
				cacheTemplate(rec);
				catalog = { ...catalog, templates: catalog.templates.some((t) => t.id === rec.id) ? catalog.templates.map((t) => (t.id === rec.id ? rec : t)) : [...catalog.templates, rec] };
			}
			const fresh = catalog.templates.find((t) => t.id === rec.id) || rec;
			clearDraft(oldId);
			if (rec.id !== oldId) goto(`/plan/routine?id=${encodeURIComponent(rec.id)}`, { replaceState: true });
			// Während des Speicherns weitergetippt: Formular behalten, nur den gespeicherten Stand nachführen (SEITEN-04)
			if (JSON.stringify(snap(form)) === JSON.stringify(data)) open(fresh);
			else {
				routine = fresh;
				routineId = fresh.id;
				base = fresh.updated || '';
				saved = JSON.stringify(data);
			}
			const g = refreshGoal({ templates: catalog.templates, exercises: catalog.exercises });
			refreshPush();
			ok = g.changed && g.goal ? `Gespeichert · gilt ab der nächsten Einheit. ${goalText(g.goal)}` : 'Gespeichert · gilt ab der nächsten Einheit';
		} catch (e) {
			msg = networkError(e) ? 'Keine Verbindung – der Entwurf bleibt auf diesem Gerät. Mit Netz noch einmal speichern.' : `Nicht gespeichert: ${failReason(e)}`;
		} finally {
			saving = false;
		}
	}
	$effect(() => {
		if (dirty) ok = '';
	});

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		online = navigator.onLine;
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		addEventListener('pagehide', flushDraft);
		init(new URLSearchParams(location.search).get('id') || '');
		const unCoach = coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; });
		const unTips = tipsState.on((v) => (tipsV = v));
		return () => {
			unCoach();
			unTips();
			removeEventListener('online', on);
			removeEventListener('offline', off);
			removeEventListener('pagehide', flushDraft);
			flushDraft();
			toast.clear();
		};
	});
</script>

<svelte:head><title>{form?.name || 'Routine'} · {APP_NAME}</title></svelte:head>

{#snippet tiles()}
	<div class="tiles">
		{#each NEW_BLOCKS as t (t.key)}
			{@const Icon = t.key === 'sets' ? Dumbbell : t.key === 'check' ? ListChecks : t.key === 'stretch' ? StretchHorizontal : HeartPulse}
			<button class="tile" onclick={() => addBlock(t.key)}>
				<Icon aria-hidden="true" />
				<b>{t.label}</b>
				<small>{t.hint}</small>
			</button>
		{/each}
	</div>
{/snippet}

<main class="editor" class:withbar={dirty || ok || msg}>
	<header class="ehead">
		<button class="back" aria-label="Zurück zum Plan" onclick={() => goto('/plan')}><ChevronLeft /></button>
		{#if form}
			<div class="etitle">
				<!-- Seitentitel für Screenreader; sichtbar ist der Name als Eingabe im Titel-Stil (Konzept 11, Editor-Kopf) -->
				<h1 class="sr-only">{form.name || 'Routine'}</h1>
				<!-- Feld so breit wie der Name (Spiegeltext in `data-v`), Stift daneben; passt er nicht mehr in die Zeile, bricht er
				     in die verborgene zweite Zeile um – der Name bleibt ganz lesbar (Review E9). Als label: ein Tipp auf den Stift setzt den Cursor -->
				<label class="enamew"><span class="enamesz" data-v={form.name || 'Routine'}><input class="ename" size="1" aria-label="Name der Routine" bind:value={form.name} maxlength="60" enterkeyhint="done" autocomplete="off" aria-invalid={!!errs.name} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></span><Pencil class="epen" aria-hidden="true" /></label>
				<small>{metaText}</small>
				<ReportButton class="tl-report--line ereport" />
			</div>
			<button class="emore" aria-label="Mehr zur Routine" onclick={() => (menu = true)}><Ellipsis aria-hidden="true" /></button>
		{:else}
			<ReportButton class="ereport ereport--alone" />
		{/if}
	</header>
	{#if errs.name}<p class="ferr top">Name: {errs.name}</p>{/if}
	{#if vol || canSort}
		<!-- Werkzeugzeile unter dem Kopf: „Sätze je Muskelgruppe ›“ (Einfach 3.9; Zahlen, Tabelle und Hinweise im Sheet, ein
		     Meiden-Hinweis bleibt als Schild sichtbar) und rechts „Sortieren“/„Fertig“ (N22) – im Kopf ließ er bei 360 px
		     vom Namen nur „Ganzkörpe“ übrig -->
		<div class="etools">
			{#if vol}
				<button class="volbtn" onclick={() => (volOpen = true)}>
					<span class="vtx">Sätze je Muskelgruppe</span>
					<ChevronRight class="vchev" aria-hidden="true" />
				</button>
			{/if}
			{#if canSort}<button class="tl-textbtn esort" onclick={() => (sorting = !sorting)}>{sorting ? 'Fertig' : 'Sortieren'}</button>{/if}
		</div>
	{/if}
	{#if flagSets.avoid.size || flagSets.ask.size}
		<button class="vflags tl-flags" data-routine-flags onclick={() => (volOpen = true)}>
			{#if flagSets.avoid.size}<span class="tl-flag tl-flag--avoid"><ShieldExclamationPoint aria-hidden="true" />{flagSets.avoid.size} × Meiden</span>{/if}
			{#if flagSets.ask.size}<span class="tl-flag tl-flag--ask"><ShieldQuestionMark aria-hidden="true" />{flagSets.ask.size} × mit Behandlungsteam klären</span>{/if}
		</button>
	{/if}
	{#if sorting}<p class="sorthint mute" role="status">Ziehen am Griff ändert die Reihenfolge.</p>{/if}

	{#if missing}
		<p class="mute">Routine nicht gefunden. <a href="/plan">Zum Plan</a></p>
	{:else if !form}
		<Skeleton kind="card" rows={3} label="Routine wird geladen …" testid="routine-skeleton" class="fskel" />
	{:else}
		{#if offer}
			<div class="banner card" role="status">
				<p>{offer.conflict ? 'Inzwischen auf einem anderen Gerät geändert – Entwurf trotzdem verwenden?' : `Nicht gespeicherte Änderungen von ${draftTime}`}</p>
				<div class="bbtns">
					<button class="primary" onclick={useDraft}>{offer.conflict ? 'Entwurf verwenden' : 'Weiter'}</button>
					<button onclick={dropDraft}>Verwerfen</button>
				</div>
			</div>
		{/if}

		{#if !form.blocks.length}
			<!-- L-S18: leere Routine führt zum ersten Block (Hauptaktion), die Bausteine stehen im Sheet -->
			<p class="emptyr">Diese Routine ist leer. Beginne zum Beispiel mit Aufwärmen.</p>
			<button class="primary addfirst" aria-haspopup="dialog" onclick={() => (adding = true)}><Plus aria-hidden="true" />Block hinzufügen</button>
		{:else}
			<SortList items={form.blocks} key={(b) => b.id} label={(b) => b.name || 'Block'} onmove={moveBlockAt} class="blocks" insetTop={110} insetBottom={100} {sorting}>
				{#snippet row(b, bi, grip)}
					<div id="block-{b.id}">
						<BlockCard
							block={shown?.blocks[bi] ?? b}
							{bi}
							{grip}
							{sorting}
							{byKey}
							{errs}
							flags={flagSets}
							minutes={blockMin[bi]}
							onmenu={(i) => (blockSel = i)}
							oncardio={(i) => (cardioSel = i)}
							onitem={(i, ii) => (itemSel = { bi: i, ii })}
							onadd={(i) => openPicker('add', i)}
							onmoveitem={moveItemAt}
						/>
					</div>
				{/snippet}
			</SortList>
			{#if errs.blocks}<p class="ferr">{errs.blocks}</p>{/if}
			<button class="addblock" onclick={() => (adding = true)}><Plus aria-hidden="true" />Block hinzufügen</button>
		{/if}
	{/if}
</main>

{#if dirty || ok || msg}
	<div class="savebar">
		<div class="sbin">
			{#if msg}<p class="msg" role="alert">{msg}</p>{/if}
			{#if ok}<p class="okmsg" role="status"><OkText text={ok} ok /></p>{/if}
			{#if dirty && !form.blocks.length}
				<!-- L-S18: nur der Name – „Speichern“ als Outline, die Hauptaktion bleibt „Block hinzufügen“ -->
				<p class="offl" id="empty-note">Noch leer</p>
				<button class="secondary" aria-describedby="empty-note" onclick={() => save()}>Speichern</button>
			{:else if dirty && clash}
				<p class="msg" role="alert">Diese Routine wurde inzwischen auf einem anderen Gerät geändert. Welcher Stand soll gelten?</p>
				<button class="primary" disabled={!online || saving} onclick={() => save(true)}>Meinen Stand speichern</button>
				<button class="secondary" disabled={!online || saving} onclick={loadOther}>Anderen Stand laden</button>
			{:else if dirty}
				{#if !online}<p class="offl"><CloudOff aria-hidden="true" />Speichern geht nur mit Netz. Der Entwurf bleibt auf diesem Gerät.</p>{/if}
				<button class="primary" disabled={!online || saving} onclick={() => save()}>{saving ? 'Speichert …' : 'Speichern'}</button>
			{/if}
		</div>
	</div>
{/if}

<UndoToast toast={toast.current} bottom={dirty ? 104 : 24} onundo={() => toast.undo()} />

<BottomSheet open={volOpen} onclose={() => (volOpen = false)} title={`Sätze je Muskelgruppe: ${routineLabel(form?.name || 'Routine').replace(/ · /g, '\u00a0· ')}`}>
	{#if vol || volChecks.length}
		<div class="volsheet">
			{#if vol}<VolumeTable rows={volumeRows({ soll: asWeek(vol) })} cols={['soll']} labels={{ name: 'Muskelgruppe', soll: 'Diese Routine' }} />{/if}
			{#if coachLocked}<LockedNote text="Hinweise zu deinen Einschränkungen (Meiden, mit dem Behandlungsteam klären) fehlen: Dein Trainingsprofil ist verschlüsselt und auf diesem Gerät noch gesperrt." />{/if}
			{#if volChecks.length}<CheckItems items={volChecks} onwhy={openWhy} />{/if}
			<p class="mute">Für die ganze Woche: Plan-Check im Tab „Plan“.</p>
		</div>
	{/if}
</BottomSheet>

<WhySheet item={why} onclose={() => (why = null)} />

<PlanShareSheet open={!!share} content={share} onclose={() => (share = null)} />

<BottomSheet open={menu} onclose={() => (menu = false)} close={!delAsk} title={routineLabel(form?.name) || 'Routine'}>
	{#if form && delAsk}
		<div class="delask" role="group" aria-labelledby="edelask-q">
			<p id="edelask-q">{delText}</p>
			<div class="acts">
				<button class="danger-text" onclick={remove}><Trash aria-hidden="true" />Routine löschen</button>
				<button use:focusNow onclick={() => (delAsk = false)}>Abbrechen</button>
			</div>
		</div>
	{:else if form}
		<div class="sheetform">
			<div class="fld">
				<span class="lbl" id="kind-l">Art</span>
				<Segment options={KIND_OPTS} value={form.kind} labelledby="kind-l" onchange={(k) => (form.kind = k)} />
			</div>
			<div class="acts">
				{#if routine?.id}<button onclick={start} disabled={dirty || !!live.s}><Play aria-hidden="true" />Starten</button>{/if}
				<button onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
				{#if form.blocks.length}<button onclick={openShare} aria-haspopup="dialog"><Share aria-hidden="true" />Teilen</button>{/if}
				<button onclick={discard} disabled={!dirty}><RotateCcw aria-hidden="true" />Änderungen verwerfen</button>
				{#if routine?.user}<button class="danger-text" onclick={askRemove}><Trash aria-hidden="true" />Löschen</button>{/if}
			</div>
			{#if routine?.id && dirty}<p class="mute">Starten geht nach dem Speichern.</p>{/if}
			{#if !online}<p class="mute">Kopieren und Löschen gehen nur mit Netz.</p>{/if}
		</div>
	{/if}
</BottomSheet>

<BottomSheet open={blockSel != null} onclose={() => (blockSel = null)} title={blockView?.b.name || 'Block'}>
	{#if blockView}
		{@const b = blockView.b}
		{@const bi = blockView.bi}
		<div class="sheetform">
			<label class="fld">
				<span class="lbl">Name</span>
				<input value={b.name} maxlength="60" enterkeyhint="done" aria-invalid={!!errs[`blocks.${bi}.name`]} oninput={(e) => setBlock(bi, { name: e.currentTarget.value, nameAuto: false })} />
				{#if errs[`blocks.${bi}.name`]}<small class="ferr">{errs[`blocks.${bi}.name`]}</small>{/if}
			</label>
			<label class="fld">
				<span class="lbl">Hinweis</span>
				<textarea rows="2" maxlength="300" placeholder="z.&nbsp;B. Sitzhöhe 4" value={b.hint} aria-invalid={!!errs[`blocks.${bi}.hint`]} oninput={(e) => setBlock(bi, { hint: e.currentTarget.value })}></textarea>
			</label>
			<label class="switchrow">
				<span><b>In der Einheit weglassbar</b><small>{b.optional ? 'Lässt sich in der Einheit weglassen' : 'Gehört immer dazu'}</small></span>
				<input type="checkbox" role="switch" class="switch" checked={b.optional} onchange={(e) => setBlock(bi, { optional: e.currentTarget.checked })} />
			</label>
			<div class="acts">
				<button onclick={duplicateBlock}><Copy aria-hidden="true" />Duplizieren</button>
				<button onclick={() => moveBlockBy(-1)} disabled={bi === 0}><ArrowUp aria-hidden="true" />Nach oben</button>
				<button onclick={() => moveBlockBy(1)} disabled={bi === form.blocks.length - 1}><ArrowDown aria-hidden="true" />Nach unten</button>
				<button class="danger-text" onclick={removeBlock}><Trash aria-hidden="true" />Block löschen</button>
			</div>
		</div>
	{/if}
</BottomSheet>

{#if form}
	<CardioBlockSheet open={cardioSel != null} block={form.blocks[cardioSel]} bi={cardioSel ?? 0} {errs} onset={(patch) => setBlock(cardioSel, patch)} onclose={() => (cardioSel = null)} />
	<ItemSheet
		open={!!itemSel}
		block={itemSel ? form.blocks[itemSel.bi] : null}
		bi={itemSel?.bi ?? 0}
		ii={itemSel?.ii ?? 0}
		{byKey}
		{errs}
		onset={(patch) => setItem(itemSel.bi, itemSel.ii, patch)}
		onlink={(on) => link(itemSel.bi, itemSel.ii, on)}
		onreplace={() => {
			const s = itemSel;
			itemSel = null;
			openPicker('replace', s.bi, s.ii);
		}}
		history={pastEntries}
		onnav={toHistory}
		onalign={(n) => align(itemSel.bi, itemSel.ii, n)}
		onhelp={(ex) => {
			itemSel = null;
			help = ex;
		}}
		onmove={moveItemBy}
		onremove={removeItem}
		onclose={() => (itemSel = null)}
	/>
	<ExercisePicker
		open={!!picker}
		mode={picker?.mode === 'replace' ? 'replace' : 'add'}
		exercises={catalog.exercises}
		uid={uid()}
		{recent}
		kind={picker?.kind || ''}
		exclude={picker?.mode === 'add' ? (form.blocks[picker.bi]?.items || []).map((it) => it.exercise) : []}
		superset={form.blocks[picker?.bi]?.type === 'sets'}
		oncreated={reloadCatalog}
		onpick={picked}
		onclose={() => (picker = null)}
	/>
{/if}

<BottomSheet open={adding} onclose={() => (adding = false)} title="Block hinzufügen">
	{@render tiles()}
</BottomSheet>

<ExerciseSheet ex={help} history={pastEntries} onclose={() => (help = null)} />

<style>
	.editor { padding-top: 0; }
	.editor.withbar { padding-bottom: 120px; }
	.ehead {
		position: sticky; top: 0; z-index: 6; display: flex; align-items: center; gap: 8px;
		margin: 0 calc(-1 * max(4vw, 16px)); padding: calc(8px + var(--veil-pad) + env(safe-area-inset-top)) max(4vw, 16px) 8px; margin-top: calc(-1 * env(safe-area-inset-top));
		background: color-mix(in oklch, var(--background) 86%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
		border-bottom: 1px solid var(--border);
	}
	.etitle { position: relative; flex: 1; min-width: 0; display: grid; }
	/* Melden: Sprechblase am rechten Ende der Unterzeile – im Fluss neben „Mehr“ schnitte sie bei 360 px den Namen ab */
	.etitle :global(.ereport) { right: -6px; bottom: -13px; }
	.etitle:has(:global(.ereport)) small { padding-right: 30px; }
	.ehead :global(.ereport--alone) { margin-left: auto; margin-right: -8px; }
	.ename {
		grid-area: 1 / 1; width: 100%; min-width: 0; min-height: 44px; padding: 0 6px; border: 1px solid transparent; background: transparent; color: var(--heading);
		font: var(--heading-weight) var(--fs-3xl)/1.1 var(--font-heading); font-stretch: var(--page-title-sub-stretch); letter-spacing: var(--heading-tracking);
	}
	/* Titel-Schrift, aber nicht versal: Die Eingabe zeigt den Namen, wie er gespeichert wird, und typische Namen
	   („Ganzkörper · Krafttag“) passen bei 360 px noch ganz ins Feld (versal wären sie abgeschnitten) (G);
	   der Stift weicht dann (siehe .enamew), `typografie.spec.js` prüft es. */
	.ename:focus { border-color: var(--border); background: var(--card); }
	.etitle small { font-size: var(--fs-sm); color: var(--muted-foreground); padding-left: 0; }
	.volbtn { width: fit-content; min-height: 44px; margin: 8px 0 0; padding: 8px 4px 8px 2px; gap: 6px; justify-content: flex-start; text-align: left; border: 0; background: transparent; color: var(--foreground); font-size: var(--fs-md); font-weight: 500; line-height: 1.4; }
	.vtx { min-width: 0; }
	.volbtn :global(.vchev) { width: 18px; height: 18px; flex: none; color: var(--muted-foreground); }
	.vflags { display: flex; width: fit-content; min-height: 44px; margin: 2px 0 0; padding: 4px 2px; justify-content: flex-start; border: 0; background: transparent; text-align: left; }
	.etools { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
	.etools .volbtn { margin: 0; }
	.esort { flex: none; margin-left: auto; }
	.sorthint { margin: 6px 2px 0; font-size: var(--fs-md); }
	/* Eine Zeile (44 px), Umbruch verborgen: Der Stift steht nur, wenn er neben den ganzen Namen passt (G) */
	.enamew { display: flex; flex-wrap: wrap; align-items: center; column-gap: 2px; height: 44px; overflow: hidden; margin-left: -6px; }
	.enamesz { display: inline-grid; grid-template-columns: minmax(0, max-content); flex: 0 1 auto; min-width: 0; max-width: 100%; }
	/* Spiegeltext in Schrift und Polster des Felds: bestimmt dessen Breite */
	.enamesz::after {
		content: attr(data-v); grid-area: 1 / 1; visibility: hidden; white-space: pre; height: 0; overflow: hidden; padding: 0 6px; border: 1px solid transparent;
		font: var(--heading-weight) var(--fs-3xl)/1.1 var(--font-heading); font-stretch: var(--page-title-sub-stretch); letter-spacing: var(--heading-tracking);
	}
	.enamew:focus-within .enamesz { flex: 1 1 100%; grid-template-columns: minmax(0, 1fr); }
	.enamew :global(.epen) { flex: none; width: 16px; height: 16px; color: var(--muted-foreground); pointer-events: none; }
	.enamew:focus-within :global(.epen) { display: none; }
	.volsheet { display: grid; gap: 12px; }
	.volsheet .mute { margin: 0; }
	.emore { flex: none; width: 44px; height: 44px; padding: 0; border-radius: 50%; background: var(--muted); border: 0; }
	.emore :global(svg) { width: 22px; height: 22px; }
	.banner { margin-top: 14px; display: grid; gap: 10px; border-color: var(--primary); }
	.banner p { margin: 0; font-weight: 500; }
	.bbtns { display: flex; gap: 8px; }
	.bbtns button { flex: 1; }
	:global(.sortlist.blocks) { gap: 12px; margin-top: 14px; }
	.addblock { width: 100%; min-height: 52px; margin-top: 12px; gap: 8px; border-style: dashed; background: transparent; font-size: var(--fs-lg); }
	.addblock :global(svg) { width: 20px; height: 20px; }
	.emptyr { margin: 18px 2px 12px; color: var(--muted-foreground); }
	.addfirst { width: 100%; gap: 8px; }
	.addfirst :global(svg) { width: 20px; height: 20px; }
	.delask p { margin: 0 0 12px; }
	.tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.tile { min-height: 88px; display: grid; justify-content: stretch; justify-items: start; align-content: center; gap: 2px; padding: 10px 12px; text-align: left; font-weight: 400; }
	.tile :global(svg) { width: 20px; height: 20px; color: var(--icon); }
	.tile b { font-size: var(--fs-lg); font-weight: 600; }
	.tile small { font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.3; }
	.ferr { color: var(--destructive-ink); font-size: var(--fs-sm); margin: 6px 2px 0; }
	.ferr.top { margin-top: 6px; }
	.savebar {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 20;
		padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in oklch, var(--background) 90%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-top: 1px solid var(--border);
	}
	.sbin { max-width: 728px; margin: 0 auto; display: grid; gap: 8px; }
	.savebar button { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.savebar button:disabled { background: var(--muted); color: var(--muted-foreground); opacity: 1; }
	.msg { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	.okmsg { margin: 0; font-size: var(--fs-md); }
	.offl { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.offl :global(svg) { width: 16px; height: 16px; }
	.sheetform { display: grid; gap: 16px; }
	.fld { display: grid; gap: 6px; }
	.lbl { font-weight: 600; }
	.fld input { width: 100%; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: var(--fs-lg); }
	.switchrow small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.acts { display: grid; gap: 6px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: var(--fs-lg); }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger-text { color: var(--destructive-ink); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
