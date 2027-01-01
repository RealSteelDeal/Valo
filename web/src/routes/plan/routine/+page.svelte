<script>
	import { draftText } from '$lib/editDraft.js';
	// Routineneditor: Blöcke als Karten, Cardio und Übungen in Sheets, Umsortieren am Griff. Jede
	// Änderung landet nach 300 ms als lokaler Entwurf; gespeichert wird nur online über „Speichern“.
	import { routineLabel } from '$lib/routineName.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { APP_NAME } from '$lib/brand.js';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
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
	import { routineDays } from '$lib/schedule.js';
	import { readNotify } from '$lib/notify.js';
	import { adoptStandardPlan } from '$lib/onboard';
	import { routineVolume } from '$lib/volume';
	import { routineCheck } from '$lib/plancheck';
	import { coach } from '$lib/coach';
	import { tipsState, hiddenOf } from '$lib/tips';
	import WhySheet from '$lib/WhySheet.svelte';
	import { toaster, passToast } from '$lib/toast.svelte.js';
	import { holder } from '$lib/gesture';
	import SortList from '$lib/SortList.svelte';
	import BlockCard from '$lib/BlockCard.svelte';
	import CardioBlockSheet from '$lib/CardioBlockSheet.svelte';
	import ItemSheet from '$lib/ItemSheet.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import ExerciseSheet from '$lib/ExerciseSheet.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
	import { live, startSession } from '$lib/live.svelte.js';
	import { scheduleUploadCheck } from '$lib/push';
	import { unlockAudio } from '$lib/sound';
	import EditorHead from './EditorHead.svelte';
	import EditorTools from './EditorTools.svelte';
	import SaveBar from './SaveBar.svelte';
	import VolumeSheet from './VolumeSheet.svelte';
	import MenuSheet from './MenuSheet.svelte';
	import BlockSheet from './BlockSheet.svelte';
	import { setEditor } from './context.js';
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
	let clash = $state(''); // anderswo 'changed' oder 'gone' (gelöscht): vor dem Speichern fragen
	let ok = $state('');
	const toast = toaster();
	let barIn = $state(52); // Höhe der Leiste (ohne Ränder): der Rückgängig-Hinweis steht darüber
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
		clash = '';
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
		if (!alive) return; // inzwischen woanders: nicht zurückholen (SEITEN-13)
		const fresh = catalog.templates.find((t) => t.id === id);
		// Standardvorlage geöffnet, inzwischen gibt es die eigene Routine dazu: diese bearbeiten.
		const mine = fresh && !fresh.user ? own.find((t) => baseKey(t.key) === fresh.key) : null;
		if (mine && !dirty) {
			goto(`/plan/routine?id=${encodeURIComponent(mine.id)}`, { replace: true });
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

	let alive = true;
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
			open(fresh);
		} catch (e) {
			msg = networkError(e) ? 'Keine Verbindung – nicht geladen. Mit Netz noch einmal versuchen.' : `Nicht geladen: ${failReason(e)}`;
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
	async function toHistory(href) {
		flushDraft();
		if (routineId) await goto(`/plan/routine?id=${encodeURIComponent(routineId)}&weiter`, { shallow: true, replace: true });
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
		clash = '';
		form = JSON.parse(saved);
		clearDraft(routineId);
		msg = '';
	}
	/** Anderswo gelöscht und dabei bleiben: Entwurf weg, zurück zum Plan. */
	function leaveGone() {
		discard();
		goto('/plan');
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
			if (!alive) return;
			// ersetzen: „Zurück“ zeigte sonst die Adresse des Originals mit der Kopie im Formular (SEITEN-14)
			goto(`/plan/routine?id=${encodeURIComponent(rec.id)}`, { replace: true });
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
						goto(`/plan/routine?id=${encodeURIComponent(orig.id)}`, { replace: true });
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
	const goalText = (g) => `Soll jetzt ${g.kraft}× Kraft · Ausdauer ${g.zone2}\u00a0min (ab dieser Woche)`;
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
			// `force` übergeht nur den Vergleich: Auch nach „Meinen Stand speichern“ kann die Routine gelöscht sein
			const restore = force && clash === 'gone';
			if (!restore && routine?.id && routine.user && base) {
				const now = await pb.collection('templates').getOne(routine.id, { fields: 'updated,name,kind,blocks,archived' });
				// Gelöscht: Der Stand ginge in eine Routine, die niemand mehr sieht
				if (now.archived) {
					clash = 'gone';
					return;
				}
				if (!force && (now.updated || '') !== base) {
					// nur umsortiert oder aus dem Cache geöffnet: Inhalt gleich → kein Streit, Stand nachführen
					const content = (r) => JSON.stringify([r.name, r.kind, r.blocks]);
					if (content(now) !== content(routine)) {
						clash = 'changed';
						return;
					}
					base = now.updated || '';
				}
			}
			const rec = await saveRoutine(routine, data, own, catalog.exercises, { restore });
			clash = '';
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
			if (rec.id !== oldId && alive) goto(`/plan/routine?id=${encodeURIComponent(rec.id)}`, { replace: true });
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
			alive = false;
			unCoach();
			unTips();
			removeEventListener('online', on);
			removeEventListener('offline', off);
			removeEventListener('pagehide', flushDraft);
			flushDraft();
			toast.clear();
		};
	});

	// Teile der Seite (context.js): Veränderliches als Getter, Funktionen und Konstanten fest
	setEditor({
		get routine() { return routine; },
		get form() { return form; },
		get online() { return online; },
		get saving() { return saving; },
		get msg() { return msg; },
		get clash() { return clash; },
		get ok() { return ok; },
		get barIn() { return barIn; }, set barIn(v) { barIn = v; },
		get coachLocked() { return coachLocked; },
		get volOpen() { return volOpen; }, set volOpen(v) { volOpen = v; },
		get errs() { return errs; },
		get dirty() { return dirty; },
		get metaText() { return metaText; },
		get vol() { return vol; },
		get sorting() { return sorting; }, set sorting(v) { sorting = v; },
		get canSort() { return canSort; },
		get flagSets() { return flagSets; },
		get volChecks() { return volChecks; },
		get blockSel() { return blockSel; }, set blockSel(v) { blockSel = v; },
		get blockView() { return blockView; },
		get menu() { return menu; }, set menu(v) { menu = v; },
		get delAsk() { return delAsk; }, set delAsk(v) { delAsk = v; },
		get delText() { return delText; },
		KIND_OPTS, askRemove, copy, discard, duplicateBlock, leaveGone, loadOther, moveBlockBy, openShare,
		openWhy, remove, removeBlock, save, setBlock, start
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
	<EditorHead />
	{#if errs.name}<p class="ferr top">Name: {errs.name}</p>{/if}
	<EditorTools />
	{#if sorting}<p class="sorthint mute" role="status">Ziehen am Griff ändert die Reihenfolge.</p>{/if}

	{#if missing}
		<p class="mute">Routine nicht gefunden. <a href="/plan">Zum Plan</a></p>
	{:else if !form}
		<Skeleton kind="card" rows={3} label="Routine wird geladen …" testid="routine-skeleton" class="fskel" />
	{:else}
		{#if offer}
			<div class="banner card" role="status">
				<p>{offer.conflict ? `Inzwischen auf einem anderen Gerät geändert. Dein Entwurf von ${draftTime} würde das überschreiben.` : draftText(offer.draft.at)}</p>
				<div class="bbtns">
					<button class="primary" onclick={useDraft}>Weiter bearbeiten</button>
					<button onclick={dropDraft}>Entwurf verwerfen</button>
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

<SaveBar />

<UndoToast toast={toast.current} bottom={dirty || ok || msg ? barIn + 52 : 24} onundo={() => toast.undo()} />

<VolumeSheet />

<WhySheet item={why} onclose={() => (why = null)} />

<PlanShareSheet open={!!share} content={share} onclose={() => (share = null)} />

<MenuSheet />

<BlockSheet />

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
		exclude={picker ? (form.blocks[picker.bi]?.items || []).map((it) => it.exercise) : []}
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
	.sorthint { margin: 6px 2px 0; font-size: var(--fs-md); }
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
	.tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.tile { min-height: 88px; display: grid; justify-content: stretch; justify-items: start; align-content: center; gap: 2px; padding: 10px 12px; text-align: left; font-weight: 400; }
	.tile :global(svg) { width: 20px; height: 20px; color: var(--icon); }
	.tile b { font-size: var(--fs-lg); font-weight: 600; }
	.tile small { font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.3; }
	.ferr { color: var(--destructive-ink); font-size: var(--fs-sm); margin: 6px 2px 0; }
	.ferr.top { margin-top: 6px; }
</style>
