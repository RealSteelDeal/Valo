<script>
	import { fanOut } from '$lib/fx';
	import { SHARE_FAILED } from '$lib/fileOut';
	import Skeleton from '$lib/Skeleton.svelte';
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { noConnection, failReason } from '$lib/safeSend';
	import { dayKey } from '$lib/phase';
	import {
		POSES, poseLabel, PhotoError, PHOTO_ERRORS, PHOTO_EMPTY, PHOTO_OFFLINE, PHOTO_LATER, PHOTO_VAULT, VAULT_PATH, VAULT_READY,
		photosAvailable, photoMode, photoView, photoTexts, compareText, togglePick, PHOTO_TIP, backupDoneText, accountKid, onPhotoAccess, onConversion, conversionProgress, conversionRejected,
		preparePhoto, jpegBlob, validPhotoDate, mergePhotos, photoSummary, shortDate, orderPair,
		photoFileNames, groupsOf, loadServerPhotos, photoImage, updateServerPhoto, enqueuePhoto, holdPhoto, releasePhoto, deletePendingPhotoUndoable,
		changePendingPhoto, retryPendingPhoto, flushPhotos, flushPhotosIfWaiting, uploadingPhotos, shareFiles, photoLimitReached, waitingText
	} from '$lib/photos';
	import { readPhotoQueue, onPhotoQueue } from '$lib/photoQueue';
	import { refreshVaultStatus, photoRescuePending } from '$lib/vaultSetup';
	import { scheduleDelete } from '$lib/deleteWait';
	import { removedIds, onDeleteWait } from '$lib/deleteHidden';
	import UndoToast from '$lib/UndoToast.svelte';
	import { toaster } from '$lib/toast.svelte.js';
	import PageHeader from '$lib/PageHeader.svelte';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import SheetAsk from '$lib/SheetAsk.svelte';
	import { UNDO_NOTE } from '$lib/words.js';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Camera from '@lucide/svelte/icons/camera';
	import Images from '@lucide/svelte/icons/images';
	import EmptyState from '$lib/EmptyState.svelte';
	import Lock from '@lucide/svelte/icons/lock';
	import Share from '@lucide/svelte/icons/share';
	import Trash from '@lucide/svelte/icons/trash';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Check from '@lucide/svelte/icons/check';
	import Download from '@lucide/svelte/icons/download';
	import TriangleAlert from '@lucide/svelte/icons/triangle-exclamation-point';

	// Fortschrittsfotos (P4-6, Konzept koerper-p4.md 3.4.1/3.4.3): Raster je Ansicht, Vergleich mit Schieber, Detail-Sheet,
	// „Alle Fotos sichern“. Server-Dateien kommen nur als Blob mit Datei-Token (photos.js) und leben als Object-URL, bis
	// die Seite verlassen wird; auf dem Gerät bleibt davon nichts. P4-7 (3.5): Konten mit Verschlüsselung entschlüsseln
	// beim Ansehen; gesperrt zeigt das Schloss, ohne Schlüssel „Nicht mehr lesbar“; ohne eingerichtete
	// Verschlüsselung warten neue Fotos auf dem Gerät („Später“).
	let account = $state(pb.authStore.record);
	// reaktiv: Der Abgleich der Anmeldung beim Start (Layout) kann `e2e_on` erst nach dem Öffnen bringen
	const available = $derived(photosAvailable(account));
	let kid = $state(null); // Kennung des entsperrten Schlüssels auf diesem Gerät
	let converting = $state(conversionProgress());
	let notConverted = $state(conversionRejected());
	const keyOf = () => (kid ? { kid } : null);
	const upMode = $derived(photoMode(account, keyOf()));
	const texts = $derived(photoTexts(account));
	/** 'plain' | 'open' | 'locked' | 'checking' | 'unreadable' – wartende liegen ohne Umschlag auf dem Gerät (IndexedDB). */
	// „Nicht mehr lesbar … nur noch löschen“ erst mit frischem Stand der Verschlüsselung (Code-Review 23. 12. 2026,
	// KRYPT-02): Mit dem alten Schlüssel im Speicher sähe ein lesbares Foto sonst verloren aus; bis dahin „wird geprüft“, auf einem gesperrten Gerät weiter „gesperrt“
	// (dort hilft Entsperren, auch wenn noch ein alter Schlüssel zum Umpacken liegt).
	let vaultFresh = $state(false);
	const viewOf = (p) => {
		if (p.pending) return 'plain';
		const v = photoView(p.rec?.enc, account, keyOf());
		return v === 'unreadable' && !vaultFresh ? (upMode === 'locked' ? 'locked' : 'checking') : v;
	};
	const viewable = (p) => ['plain', 'open'].includes(viewOf(p));
	const today = () => dayKey(new Date());
	const POSE_OPTS = POSES.map((p) => ({ key: p.key, label: p.label }));
	const VIEW_OPTS = [{ key: 'raster', label: 'Raster' }, { key: 'vergleich', label: 'Vergleich' }];
	/** Vorschaubilder gleichzeitig laden (G). */
	const PARALLEL = 4;
	/** Große Bilder im Speicher der Seite (Detail, Vergleich), ältere werden freigegeben (G: iOS beendet sonst die WebView). */
	const FULL_CACHE = 8;
	/** OK-Hinweise („Foto gespeichert.“) blenden sich nach dieser Zeit aus (G). */
	const NOTICE_MS = 4000;

	let server = $state(null); // null = lädt bzw. offline ohne Stand
	let offline = $state(false);
	let queue = $state([]);
	let uploading = $state(false);
	let pose = $state('vorne');
	let view = $state('raster');
	let notice = $state(null); // { kind, text, wait } – wait: Offline-Hinweis, gilt nur, solange ein Foto wartet
	let picking = $state(false);
	let pickErr = $state('');
	let fileInput = $state();

	// Gerade gelöscht und noch zurückholbar (Löschen mit Rückgängig wie L-W05) bzw. nach den 5 s am Server gelöscht
	// (der Serverstand der Seite wird dann nicht neu geladen): in keiner Ansicht
	let hidden = $state(removedIds());
	const toast = toaster();
	const all = $derived(mergePhotos(server || [], queue).filter((p) => !hidden.has(p.id)));
	const shown = $derived(all.filter((p) => p.pose === pose));
	// Vergleichen und Sichern nur mit Fotos, die sich auf diesem Gerät öffnen lassen
	const shownCmp = $derived(shown.filter(viewable));
	const readable = $derived(all.filter(viewable));
	const anyLocked = $derived(all.some((p) => viewOf(p) === 'locked'));
	const anyChecking = $derived(all.some((p) => viewOf(p) === 'checking'));
	const ready = $derived(server !== null || offline);
	// Ohne Serverstand keine Gesamtzahl (sonst stünde „1 Foto“ da, als wären die übrigen weg), nur die wartenden.
	const sub = $derived((server !== null ? photoSummary(all, today()) : waitingText(queue.length)) || undefined);
	const tid = (p) => p.client_id || p.id;
	const longDate = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' });
	const tileState = (p) => ({ locked: ', gesperrt', checking: ', wird geprüft', unreadable: ', nicht mehr lesbar' })[viewOf(p)] || '';
	const tileLabel = (p) => `Foto vom ${longDate(p.date)}, ${poseLabel(p.pose)}${p.pending ? (p.error ? ', nicht hochgeladen' : ', noch nicht hochgeladen') : tileState(p)}`;
	const queueItem = (p) => queue.find((q) => q.client_id === p.client_id);

	// ——— Bilder als Object-URL (beim Verlassen freigegeben) ———
	let thumbs = $state({}); // tid → URL
	let fulls = $state({}); // tid → { url, blob }; höchstens FULL_CACHE (LRU)
	let fullOrder = []; // tid, zuletzt benutzt am Ende
	let failed = $state({}); // tid → true (Vorschaubild ließ sich nicht laden)
	const urls = new Set();
	const toUrl = (blob) => {
		const u = URL.createObjectURL(blob);
		urls.add(u);
		return u;
	};
	const freeUrl = (u) => {
		URL.revokeObjectURL(u);
		urls.delete(u);
	};
	let wanted = [];
	let active = 0;
	function pump() {
		while (active < PARALLEL && wanted.length) {
			const p = wanted.shift();
			const k = tid(p);
			if (thumbs[k] || !viewable(p)) continue;
			active++;
			const qi = p.pending ? queueItem(p) : null;
			(qi ? Promise.resolve(jpegBlob(qi.thumb)) : photoImage(p.rec, 'thumb'))
				.then((b) => { thumbs[k] = toUrl(b); delete failed[k]; }, () => { failed[k] = true; })
				.finally(() => { active--; pump(); });
		}
	}
	const wantThumb = (p) => {
		if (thumbs[tid(p)]) return;
		wanted = [...wanted.filter((w) => tid(w) !== tid(p)), p]; // der jüngste Datensatz zählt
		pump();
	};
	/** Vorschaubild erst laden, wenn die Kachel in Sichtweite kommt (bis zu 500 Fotos, G). */
	function lazy(node, p) {
		if (typeof IntersectionObserver === 'undefined') { wantThumb(p); return {}; }
		let cur = p;
		const io = new IntersectionObserver((es) => {
			if (es.some((e) => e.isIntersecting)) { io.disconnect(); wantThumb(cur); }
		}, { rootMargin: '200px' });
		io.observe(node);
		return { update(next) { cur = next; }, destroy: () => io.disconnect() };
	}
	/** Großes Bild als Blob, ohne es zu merken (Sichern: nur die laufende Zehnergruppe bleibt im Speicher). */
	async function fullBlob(p) {
		const f = fulls[tid(p)];
		if (f) return f.blob;
		const qi = p.pending ? queueItem(p) : null;
		return qi ? jpegBlob(qi.file) : photoImage(p.rec, 'file');
	}
	/** Großes Bild für Detail bzw. Vergleich; die ältesten über FULL_CACHE werden freigegeben, außer sie sind zu sehen. */
	async function loadFull(p) {
		const k = tid(p);
		if (!fulls[k]) {
			const blob = await fullBlob(p);
			if (!fulls[k]) fulls[k] = { url: toUrl(blob), blob };
		}
		fullOrder = [...fullOrder.filter((x) => x !== k), k];
		const keep = new Set([k, sel && tid(sel), ...(cmp || []).map(tid)]);
		while (fullOrder.length > FULL_CACHE) {
			const old = fullOrder.find((x) => !keep.has(x));
			if (!old) break;
			fullOrder = fullOrder.filter((x) => x !== old);
			freeUrl(fulls[old].url);
			delete fulls[old];
		}
		return fulls[k];
	}

	// ——— Laden ———
	async function loadQueue() {
		queue = await readPhotoQueue();
		uploading = !!uploadingPhotos();
	}
	async function loadServer() {
		try {
			server = await loadServerPhotos();
			offline = false;
		} catch {
			offline = true;
		}
	}
	let noticeTimer;
	function say(kind, text, wait = false) {
		clearTimeout(noticeTimer);
		notice = { kind, text, wait };
		if (kind === 'ok') noticeTimer = setTimeout(() => (notice = null), NOTICE_MS);
	}

	// ——— Aufnehmen ———
	let draft = $state(null); // { date, pose, file, thumb, width, height, url }; bleibt beim Ausblenden stehen
	let draftOpen = $state(false);
	let saving = $state(false);
	let draftTried = $state(false);
	const draftDateOk = $derived(!!draft && validPhotoDate(draft.date, today()));

	function pick() {
		pickErr = '';
		notice = null;
		clearTimeout(noticeTimer);
		fileInput?.click();
	}
	async function onFile(e) {
		const file = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (!file) return;
		picking = true;
		try {
			const r = await preparePhoto(file);
			draftTried = false;
			if (draft?.url) freeUrl(draft.url);
			draft = { ...r, date: keepDate || today(), pose, url: toUrl(jpegBlob(r.file)) };
			keepDate = '';
			overlay = false;
			draftOpen = true;
		} catch (err) {
			pickErr = err instanceof PhotoError ? err.message : PHOTO_ERRORS.size;
		} finally {
			picking = false;
		}
	}
	// L-W03: letztes lesbares Foto derselben Ansicht zum Ausrichten; ohne lesbares fehlt der Teil ohne Hinweis
	let overlay = $state(false);
	let ovlOpacity = $state(50);
	let keepDate = '';
	const prevShot = $derived(draft ? all.filter((p) => p.pose === draft.pose && viewable(p) && p.date <= draft.date).at(-1) || null : null);
	async function toggleOverlay() {
		overlay = !overlay;
		if (overlay && prevShot) { try { await loadFull(prevShot); } catch { overlay = false; } }
	}
	function pickAgain() {
		keepDate = draft?.date || '';
		draftOpen = false;
		pick();
	}
	async function saveDraft() {
		draftTried = true;
		if (!draftDateOk || saving) return;
		if (photoLimitReached(server, queue)) { pickErr = PHOTO_ERRORS.limit; draftOpen = false; return; }
		saving = true;
		try {
			const { date, pose: p, file, thumb, width, height } = $state.snapshot(draft);
			await enqueuePhoto({ date, pose: p, file, thumb, width, height });
			pose = p;
			view = 'raster';
			draftOpen = false;
			await loadQueue();
			if (upMode === 'setup' || upMode === 'locked') {
				say('ok', PHOTO_VAULT.savedLocal);
			} else if (navigator.onLine) {
				say('ok', 'Foto gespeichert.');
				flushPhotos();
			} else {
				say('status', 'Das Foto wartet auf diesem Gerät und wird später hochgeladen.', true);
			}
		} catch {
			pickErr = 'Foto ließ sich auf diesem Gerät nicht ablegen. Speicherplatz prüfen und noch einmal versuchen.';
			draftOpen = false;
		} finally {
			saving = false;
		}
	}

	// ——— Detail ———
	let sel = $state(null); // Foto im Sheet; bleibt beim Ausblenden stehen
	let detailOpen = $state(false);
	// aktueller Stand (ein wartendes Foto kann während des Ansehens hochgeladen werden)
	const cur = $derived(sel ? (all.find((x) => tid(x) === tid(sel)) ?? sel) : null);
	let mode = $state('view'); // view | edit | delete
	let edit = $state({ date: '', pose: '' });
	let editTried = $state(false);
	let busy = $state(false);
	let detailErr = $state('');
	let fullState = $state(''); // '' | 'loading' | 'error'
	let editBox = $state();
	let actsBox = $state();
	// Zurück aus „Datum und Ansicht“ bzw. „Foto löschen?“: Fokus auf den Knopf, der den Schritt geöffnet hat
	async function toView(act) {
		mode = 'view';
		await tick();
		actsBox?.querySelector(`[data-act="${act}"]`)?.focus();
	}
	const editDateOk = $derived(validPhotoDate(edit.date, today()));

	function openDetail(p) {
		sel = p;
		detailOpen = true;
		mode = 'view';
		detailErr = '';
		return showFull(p);
	}
	async function showFull(p) {
		const v = viewOf(p);
		if (['locked', 'checking', 'unreadable'].includes(v)) { fullState = v; return; }
		fullState = fulls[tid(p)] ? '' : 'loading';
		try {
			await loadFull(p);
			fullState = '';
		} catch (e) {
			fullState = ['locked', 'unreadable'].includes(e?.code) ? e.code : 'error';
		}
	}
	// Prüfung bei offenem Sheet fertig: der Text folgt der Kachel
	$effect(() => {
		if (detailOpen && cur && fullState === 'checking' && viewOf(cur) !== 'checking') untrack(() => showFull(cur));
	});
	const closeDetail = () => { detailOpen = false; };
	async function startEdit() {
		edit = { date: cur.date, pose: cur.pose };
		editTried = false;
		detailErr = '';
		mode = 'edit';
		// Fokus nicht auf das Datumsfeld (iOS öffnet sonst gleich das Datumsrad), sondern auf die gewählte Ansicht.
		await tick();
		editBox?.querySelector('[role="radio"][aria-checked="true"]')?.focus();
	}
	const failText = (e, what) => (e?.message === 'busy' ? 'Wird gerade hochgeladen – gleich noch einmal versuchen.' : e?.message === 'missing' ? 'Dieses Foto ist inzwischen hochgeladen – bitte neu öffnen.' : noConnection(e) || !navigator.onLine ? `Keine Verbindung – nichts ${what}. Mit Netz noch einmal versuchen.` : `Nichts ${what}: ${failReason(e)}`);
	async function saveEdit() {
		editTried = true;
		if (!editDateOk || busy) return;
		busy = true;
		detailErr = '';
		try {
			if (cur.pending) {
				await changePendingPhoto(cur.client_id, { date: edit.date, pose: edit.pose });
				await loadQueue();
			} else {
				const r = await updateServerPhoto(cur.id, { date: edit.date, pose: edit.pose });
				server = (server || []).map((x) => (x.id === cur.id ? { ...x, date: r.date ?? edit.date, pose: r.pose ?? edit.pose } : x));
			}
			pose = edit.pose;
			mode = 'view';
		} catch (e) {
			detailErr = failText(e, 'gespeichert');
		} finally {
			busy = false;
		}
	}
	async function askDelete() {
		detailErr = '';
		mode = 'delete';
	}
	// Löschen mit Rückgängig (C4, wie L-W05): Rückfrage bleibt, das Foto verschwindet sofort; am Server gelöscht
	// (Datei samt Gegenstück) erst nach 5 s bzw. beim nächsten Start, wartende Fotos kommen beim Rückgängig zurück.
	async function remove() {
		if (busy) return;
		busy = true;
		detailErr = '';
		try {
			let undo;
			if (cur.pending) {
				undo = await deletePendingPhotoUndoable(cur.client_id);
				await loadQueue();
			} else {
				const id = cur.id;
				holdPhoto(id);
				const back = scheduleDelete('photo', id);
				undo = () => { if (!back()) return false; releasePhoto(id); return true; };
			}
			detailOpen = false;
			toast.show('Foto gelöscht.', undo ? async () => { await undo(); await loadQueue(); } : null);
		} catch (e) {
			detailErr = failText(e, 'gelöscht');
		} finally {
			busy = false;
		}
	}
	async function retry() {
		if (busy) return;
		busy = true;
		detailErr = '';
		try {
			await retryPendingPhoto(cur.client_id);
			await loadQueue();
		} catch (e) {
			detailErr = failText(e, 'hochgeladen');
		} finally {
			busy = false;
		}
	}
	async function saveOne() {
		detailErr = '';
		const f = fulls[tid(cur)];
		if (!f) return;
		const [name] = photoFileNames([cur]);
		if ((await shareFiles([new File([f.blob], name, { type: 'image/jpeg' })])) === 'failed') detailErr = SHARE_FAILED;
	}

	// ——— Vergleich ———
	let pairs = $state({}); // pose → [key, key]
	let pos = $state(50);
	let cmpErr = $state('');
	// L-V23: feste Plätze „Vorher“/„Nachher“, nichts vorgewählt (fachliches.md: vergleicht nicht automatisch)
	const pair = $derived((pairs[pose] || []).filter((k) => shownCmp.some((p) => p.key === k)));
	const cmp = $derived(pair.length === 2 ? orderPair(pair, shownCmp) : null);
	const slotOf = (key) => (cmp ? (cmp[0].key === key ? 'Vorher' : cmp[1].key === key ? 'Nachher' : '') : pair.includes(key) ? 'gewählt' : '');
	function choose(p) {
		pairs[pose] = togglePick(pair, p.key);
	}
	// Schieber: Ziehen über die ganze Bildfläche (Pointer); der Range-Regler bleibt für Tastatur und Screenreader.
	// iOS lässt einen nativen Regler nur am Daumen ziehen, Tippen auf die Spur bewegt ihn nicht. Senkrecht scrollt
	// die Seite weiter (`touch-action: pan-y`); ein Tipp setzt die Linie, waagrechtes Ziehen führt sie mit.
	let stageEl = $state();
	let drag = null; // { id, x, y, on }
	function posAt(e) {
		const r = stageEl.getBoundingClientRect();
		if (r.width > 0) pos = Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
	}
	function pdown(e) {
		if (e.button > 0) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
	}
	function pmove(e) {
		if (!drag || e.pointerId !== drag.id) return;
		if (!drag.on) {
			const dx = Math.abs(e.clientX - drag.x);
			if (dx < 6 || dx < Math.abs(e.clientY - drag.y)) return;
			drag.on = true;
			stageEl.setPointerCapture?.(e.pointerId);
		}
		posAt(e);
	}
	function pup(e) {
		if (!drag || e.pointerId !== drag.id) return;
		posAt(e);
		drag = null;
	}
	$effect(() => {
		if (view !== 'vergleich' || !cmp) return;
		cmpErr = '';
		const list = cmp;
		untrack(() => Promise.all(list.map((p) => loadFull(p))).catch(() => (cmpErr = PHOTO_ERRORS.load)));
	});

	// ——— Alle Fotos sichern ———
	// Teilen braucht einen Tipp (Nutzergeste): je Gruppe erst laden, dann „Fotos 1–10 sichern“ antippen.
	let backup = $state(null); // { groups: [[item]], names, i, files, state: 'loading'|'ready'|'done'|'error' }
	async function prepareGroup() {
		backup.state = 'loading';
		backup.files = null;
		const offset = backup.groups.slice(0, backup.i).flat().length;
		if (!backup.groups[backup.i]?.length) { backup = null; return; }
		try {
			const files = [];
			for (const [n, p] of backup.groups[backup.i].entries()) {
				const blob = await fullBlob(p);
				if (!backup) return; // abgebrochen
				files.push(new File([blob], backup.names[offset + n], { type: 'image/jpeg' }));
			}
			backup.files = files;
			backup.state = 'ready';
		} catch {
			if (backup) backup.state = 'error';
		}
	}
	const cancelBackup = () => (backup = null);
	function startBackup() {
		const list = readable.slice().reverse(); // älteste zuerst, wie ein Fotoalbum; nicht mehr lesbare fehlen
		if (!list.length) return;
		backup = { groups: groupsOf(list), names: photoFileNames(list), i: 0, files: null, state: 'loading', skipped: all.length - list.length };
		prepareGroup();
	}
	async function shareGroup() {
		const r = await shareFiles(backup.files);
		if (r === 'aborted' || !backup) return;
		// Nicht gesichert (iPhone-App ohne Teilen-Weg): bei dieser Gruppe bleiben, nie „fertig“ melden
		backup.failed = r === 'failed';
		if (backup.failed) return;
		backup.files = null; // Dateien der Gruppe freigeben, bevor die nächste lädt
		if (backup.i + 1 < backup.groups.length) {
			backup.i++;
			prepareGroup();
		} else {
			backup.state = 'done';
		}
	}
	const range = (b) => {
		const from = b.groups.slice(0, b.i).flat().length + 1;
		return `${from}–${from + b.groups[b.i].length - 1}`;
	};

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		let stop = null;
		const start = () => {
			account = pb.authStore.record;
			if (!stop && photosAvailable(account)) stop = init();
		};
		const offStart = pb.authStore.onChange(start);
		start();
		return () => {
			offStart();
			stop?.();
		};
	});

	function init() {
		const off = onPhotoQueue(async (uploaded) => {
			if (uploaded && server) server = [uploaded, ...server.filter((x) => x.id !== uploaded.id && x.client_id !== uploaded.client_id)];
			await loadQueue();
			// Offline-Hinweis gilt nur, solange etwas wartet (sonst veralteter Status über dem Raster)
			if (notice?.wait && !queue.some((q) => !q.error)) notice = null;
		});
		const online = () => { loadServer(); flushPhotosIfWaiting(); if (!vaultFresh) freshen(); };
		// Schlüssel bzw. Stand der Verschlüsselung geändert (entsperrt, anderes Gerät): Kacheln neu laden
		// Nur der jüngste Aufruf zählt: Liest ein früherer den Schlüssel langsamer, trüge er sonst einen schon vergessenen nach
		let reads = 0;
		const access = async () => {
			account = pb.authStore.record;
			const n = ++reads;
			const now = await accountKid();
			if (n !== reads) return;
			kid = now;
			// Die Warteschlange bleibt: Kacheln melden sich nur einmal. Die App gleicht das Konto beim Start ab und landet
			// dabei auch ohne neuen Schlüssel hier; `pump` überspringt, was sich nicht öffnen lässt.
			const again = all.filter((p) => failed[tid(p)]);
			for (const p of again) { delete failed[tid(p)]; wantThumb(p); }
		};
		const offAccess = onPhotoAccess(access);
		const offAuth = pb.authStore.onChange(() => { if (pb.authStore.record?.id === account?.id) access(); });
		const offWait = onDeleteWait(() => (hidden = removedIds()));
		const offConv = onConversion((p) => {
			converting = p;
			notConverted = conversionRejected();
			if (!p) loadServer(); // umgeladen: neue Datensätze und gelöschte Originale holen
		});
		access();
		// Liegt noch ein alter Schlüssel zum Umpacken (KRYPT-09), ist ein Foto mit alter Kennung rettbar: weiter „wird geprüft“
		const freshen = async () => {
			const ok = await refreshVaultStatus().catch(() => false);
			if (!ok || (await photoRescuePending(account?.id))) return;
			vaultFresh = true;
			loadServer();
		};
		freshen();
		const gone = () => (offline = true);
		// iOS-PWA bekommt „online“ oft nicht: beim Zurückkehren in den Vordergrund den Serverstand neu holen.
		const visible = () => {
			if (document.visibilityState !== 'visible') return;
			if (offline || server === null) loadServer();
			if (!vaultFresh) freshen();
		};
		addEventListener('online', online);
		addEventListener('offline', gone);
		document.addEventListener('visibilitychange', visible);
		loadQueue().then(() => flushPhotosIfWaiting());
		loadServer();
		return () => {
			off();
			offAccess();
			offAuth();
			offConv();
			offWait();
			removeEventListener('online', online);
			removeEventListener('offline', gone);
			document.removeEventListener('visibilitychange', visible);
			clearTimeout(noticeTimer);
			for (const u of urls) URL.revokeObjectURL(u);
			urls.clear();
		};
	}
</script>

<main data-unsaved={picking ? '' : undefined}>
	<PageHeader title="Fotos" back="/koerper" backLabel="Zurück" {sub} />

	{#if !available}
		<Message kind="neutral" box text={PHOTO_LATER} class="later" />
	{:else}
		<input bind:this={fileInput} class="file" type="file" accept="image/*" onchange={onFile} tabindex="-1" aria-hidden="true" />
		{#if notice}<Message class="notice" kind={notice.kind} box text={notice.text} />{/if}
		{#if pickErr}<Message class="notice" kind="error" box text={pickErr} />{/if}
		{#if picking}<p class="mute status" role="status">Foto wird verkleinert …</p>{/if}
		{#if offline && server === null}<p class="mute status" data-testid="photos-offline">{PHOTO_OFFLINE}</p>{/if}
		{#if upMode === 'setup' || upMode === 'locked'}
			<div class="vault" data-testid="photos-vault">
				<Lock class="lock" aria-hidden="true" />
				<!-- Link als eigene Zeile wie in LockedNote: im Fließtext vergrößerte seine 44-px-Fläche den Zeilenabstand (Korrektur B2, B34) -->
				<div class="vtx">
					<p>{upMode === 'setup' ? texts.wait : PHOTO_VAULT.locked}</p>
					{#if VAULT_READY}<a class="tl-textbtn tl-textbtn--info vaultlink" href={VAULT_PATH}>{upMode === 'setup' ? PHOTO_VAULT.setupAction : PHOTO_VAULT.unlockAction}</a>{/if}
				</div>
			</div>
		{/if}
		{#if converting}<p class="mute status" role="status" data-testid="photos-converting">{PHOTO_VAULT.converting(converting.done, converting.total)}</p>{/if}
		{#if !converting && notConverted}<p class="mute status" role="status" data-testid="photos-unconverted">{PHOTO_VAULT.notConverted(notConverted)}</p>{/if}

		{#if !ready}
			<Skeleton kind="card" rows={2} label="Fotos werden geladen …" testid="photos-skeleton" />
		{:else if !all.length}
			<!-- Ohne Serverstand ist „Noch keine Fotos“ nicht sicher: dann nur die Aktion -->
			<EmptyState icon={Images} title={server !== null ? 'Noch keine Fotos' : ''} text={server !== null ? PHOTO_TIP : ''} class="empty" level={2}>
				<button class="primary first" disabled={picking} onclick={pick}><Camera aria-hidden="true" />Foto hinzufügen</button>
			</EmptyState>
		{:else}
			<div class="ctl">
				<Segment options={POSE_OPTS} bind:value={pose} label="Ansicht" class="poses" />
				<Segment options={VIEW_OPTS} bind:value={view} label="Darstellung" size="sm" class="views" />
			</div>

			{#if view === 'raster'}
				<ul class="grid" aria-label="Fotos {poseLabel(pose)}" use:fanOut>
					<li>
						<button class="tile add primary" disabled={picking} onclick={pick} aria-label="Foto hinzufügen"><ImagePlus aria-hidden="true" /><span>Foto</span></button>
					</li>
					<!-- Schlüssel mit dem Zustand: nach dem Entsperren entsteht die Kachel neu und lädt ihr Vorschaubild -->
					{#each shown as p (`${p.key}:${viewOf(p)}`)}
						<li>
							<button class="tile" class:pend={p.pending} use:lazy={p} onclick={() => openDetail(p)} aria-label={tileLabel(p)}>
								{#if viewOf(p) === 'locked'}<span class="sealed"><Lock aria-hidden="true" />{PHOTO_VAULT.lockedTile}</span>
								{:else if viewOf(p) === 'checking'}<span class="sealed"><Lock aria-hidden="true" />{PHOTO_VAULT.checkingTile}</span>
								{:else if viewOf(p) === 'unreadable'}<span class="sealed"><TriangleAlert aria-hidden="true" />{PHOTO_VAULT.unreadableTile}</span>
								{:else if thumbs[tid(p)]}<img src={thumbs[tid(p)]} alt="" />{:else if failed[tid(p)]}<TriangleAlert class="tfail" aria-hidden="true" />{/if}
								{#if p.pending}
									<span class="state" class:err={p.error}>
										{#if p.error}<TriangleAlert aria-hidden="true" />Fehler<span class="sr-only">: nicht hochgeladen</span>{:else}<CloudUpload aria-hidden="true" />{uploading && !offline ? 'lädt hoch' : 'wartet'}{/if}
									</span>
								{/if}
								<span class="date">{shortDate(p.date, today())}</span>
							</button>
						</li>
					{/each}
				</ul>
				{#if !shown.length}<p class="mute status">Noch keine Fotos „{poseLabel(pose)}“.</p>{:else if all.length === 1}<p class="mute status">{PHOTO_EMPTY}</p>{/if}
			{:else if shownCmp.length < 2}
				<p class="mute status" data-testid="compare-none">{compareText(shown.map(viewOf))}</p>
			{:else}
				<section class="cmp" aria-label="Vergleich">
					<div class="slots" data-testid="compare-slots">
						{#each ['Vorher', 'Nachher'] as label, i (label)}
							{@const sp = cmp ? cmp[i] : null}
							<div class="slot" class:filled={!!sp}>
								<span class="slab">{label}</span>
								{#if sp}<span class="sdate">{shortDate(sp.date, today())}</span>{:else}<span class="mute">Foto wählen</span>{/if}
							</div>
						{/each}
					</div>
					{#if cmp}
					<!-- Ziehen ist nur eine Abkürzung: bedienbar ist der Vergleich über den Schieberegler darin -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div class="stage" style:--pos="{pos}%" bind:this={stageEl} onpointerdown={pdown} onpointermove={pmove} onpointerup={pup} onpointercancel={() => (drag = null)}>
						{#each cmp as p, i (p.key)}
							{#if fulls[tid(p)]}<img class="layer" class:top={i === 1} src={fulls[tid(p)].url} alt="Foto vom {longDate(p.date)}" draggable="false" />{/if}
						{/each}
						<span class="lbl l">Vorher · {shortDate(cmp[0].date, today())}</span>
						<span class="lbl r">Nachher · {shortDate(cmp[1].date, today())}</span>
						<span class="line" aria-hidden="true"><span class="grip"></span></span>
						<input class="slider" type="range" min="0" max="100" step="1" bind:value={pos} aria-label="Vergleich verschieben" aria-valuetext="{pos}&nbsp;% neueres Foto verdeckt" />
					</div>
					{/if}
					{#if cmpErr}<Message kind="error" text={cmpErr} />{/if}
					{#if pair.length < 2}<p class="mute hint">Zwei Fotos wählen – die App stellt das ältere links als „Vorher“.</p>{/if}
					<ul class="grid pickgrid" aria-label="Auswahl für den Vergleich">
						{#each shownCmp as p (p.key)}
							<li>
								<button class="tile" use:lazy={p} aria-pressed={pair.includes(p.key)} onclick={() => choose(p)} aria-label="{shortDate(p.date, today())}: Foto vom {longDate(p.date)}{slotOf(p.key) ? `, ${slotOf(p.key)}` : ''}">
									{#if thumbs[tid(p)]}<img src={thumbs[tid(p)]} alt="" />{/if}
									{#if pair.includes(p.key)}<span class="mark"><Check aria-hidden="true" /></span>{#if cmp}<span class="slotlab">{slotOf(p.key)}</span>{/if}{/if}
									<span class="date">{shortDate(p.date, today())}</span>
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<section class="backup">
				{#if !backup || backup.state === 'done'}
					<button class="all" disabled={offline || anyLocked || anyChecking || !readable.length} onclick={startBackup}><Download aria-hidden="true" />Alle Fotos sichern</button>
					{#if offline}<p class="mute small">Sichern geht nur mit Netz.</p>{:else if anyLocked}<p class="mute small">{PHOTO_VAULT.backupLocked}</p>{:else if anyChecking}<p class="mute small">{PHOTO_VAULT.compareChecking}</p>{:else if !readable.length}<p class="mute small">{PHOTO_VAULT.backupNone}</p>{:else if backup?.state === 'done'}<p class="small ok" role="status">{backupDoneText(backup.groups.flat().length, backup.skipped)}</p>{:else}<p class="mute small">Als JPEG-Dateien, je 10 auf einmal.</p>{/if}
				{:else if backup.state === 'loading'}
					<p class="mute small" role="status">Fotos {range(backup)} werden geladen …</p>
					<button class="linkbtn cancel" onclick={cancelBackup}>Abbrechen</button>
				{:else if backup.state === 'ready'}
					<button class="all" onclick={shareGroup}><Share aria-hidden="true" />Fotos {range(backup)} sichern</button>
					<p class="mute small" role="status">Bereit – antippen, um die Fotos zu teilen oder zu speichern.{backup.groups.length > 1 ? ` Teil ${backup.i + 1} von ${backup.groups.length}.` : ''}</p>
					{#if backup.failed}<Message kind="error" text={SHARE_FAILED} />{/if}
					<button class="linkbtn cancel" onclick={cancelBackup}>Abbrechen</button>
				{:else}
					<Message kind="error" text={PHOTO_ERRORS.load} />
					<button class="all" onclick={prepareGroup}>Erneut versuchen</button>
					<button class="linkbtn cancel" onclick={cancelBackup}>Abbrechen</button>
				{/if}
			</section>
		{/if}

		<div class="private">
			<Lock class="lock" aria-hidden="true" />
			<p><b>{texts.private.title}{texts.private.text ? '' : '.'}</b>{#if texts.private.text}{' – '}{texts.private.text}{/if}</p>
		</div>
		<Disclosure class="info" summary="Wie werden Fotos gespeichert?" style="--dc-size: 15px">
			<p class="method">{texts.storage}</p>
		</Disclosure>
	{/if}
</main>
<UndoToast toast={toast.current} onundo={() => toast.undo()} />

<BottomSheet open={draftOpen} onclose={() => (draftOpen = false)} title="Foto speichern" class="photosheet">
	{#if draft}
		<div class="sheetimg draftimg"><img src={draft.url} alt="Vorschau des neuen Fotos" />{#if overlay && prevShot && fulls[tid(prevShot)]}<img class="ovl" src={fulls[tid(prevShot)].url} alt="" style:opacity={ovlOpacity / 100} />{/if}</div>
		{#if overlay && prevShot}<label class="fld">Deckkraft des alten Fotos <input type="range" min="0" max="100" step="5" bind:value={ovlOpacity} aria-valuetext="{ovlOpacity}&nbsp;%" /></label>{/if}
		<label class="fld">Datum
			<input type="date" max={today()} bind:value={draft.date} aria-invalid={draftTried && !draftDateOk ? 'true' : undefined} />
			{#if draftTried && !draftDateOk}<small class="err">Datum bis heute wählen.</small>{/if}
		</label>
		<div class="fld">
			<span id="draft-pose">Ansicht</span>
			<Segment options={POSE_OPTS} bind:value={draft.pose} labelledby="draft-pose" />
		</div>
		{#if prevShot}
			<!-- L-W03: letztes Foto derselben Ansicht, nur auf dem Gerät entschlüsselt -->
			<div class="prev" data-testid="draft-prev">
				<span class="mute small">Zuletzt · {shortDate(prevShot.date, today())}</span>
				<button type="button" class="tl-textbtn" aria-pressed={overlay} onclick={toggleOverlay}>Übereinanderlegen</button>
				<button type="button" class="tl-textbtn" onclick={pickAgain}>Anderes Foto wählen</button>
			</div>
		{/if}
		<p class="mute small tip">{PHOTO_TIP}</p>
		<div class="tl-sheet-foot pbar"><button class="primary" disabled={saving} onclick={saveDraft}>{saving ? 'Speichert …' : 'Speichern'}</button></div>
	{/if}
</BottomSheet>

<!-- „Datum und Ansicht“ ist ein Schritt im selben Sheet: zurück über „Zurück“ im Kopf (M-05), kein Fuß-„Abbrechen“ -->
<BottomSheet open={detailOpen} onclose={closeDetail} close={mode !== 'delete'} onback={mode === 'edit' ? () => toView('edit') : undefined} title={mode === 'delete' ? 'Foto löschen?' : mode === 'edit' ? 'Datum und Ansicht' : 'Foto'} class="photosheet">
	{@const p = cur}
	{#if p}
		{#if mode === 'delete'}
			<SheetAsk text="Das Foto vom {shortDate(p.date, today())} wird {p.pending ? 'auf diesem Gerät' : 'am Konto und auf diesem Gerät'} gelöscht. {UNDO_NOTE}" label="Foto löschen" {busy} onconfirm={remove} oncancel={() => toView('delete')}>
				{#if detailErr}<Message kind="error" text={detailErr} />{/if}
			</SheetAsk>
		{:else if mode === 'edit'}
			<div class="editform" bind:this={editBox}>
			<label class="fld">Datum
				<input type="date" max={today()} bind:value={edit.date} aria-invalid={editTried && !editDateOk ? 'true' : undefined} />
				{#if editTried && !editDateOk}<small class="err">Datum bis heute wählen.</small>{/if}
			</label>
			<div class="fld">
				<span id="edit-pose">Ansicht</span>
				<Segment options={POSE_OPTS} bind:value={edit.pose} labelledby="edit-pose" />
			</div>
			{#if !p.pending && offline}<p class="mute small">Ändern geht nur mit Netz.</p>{/if}
			{#if detailErr}<Message kind="error" text={detailErr} />{/if}
			<button class="primary big" disabled={busy || (!p.pending && offline)} onclick={saveEdit}>{busy ? 'Speichert …' : 'Speichern'}</button>
			</div>
		{:else}
			<div class="sheetimg">
				{#if fulls[tid(p)]}<img src={fulls[tid(p)].url} alt="Foto vom {longDate(p.date)}, {poseLabel(p.pose)}" />
				{:else if fullState === 'locked'}<div class="sealedmsg"><Lock aria-hidden="true" /><p>{PHOTO_VAULT.lockedDetail}</p>{#if VAULT_READY}<a class="tl-textbtn tl-textbtn--info" href={VAULT_PATH}>{PHOTO_VAULT.unlockAction}</a>{/if}</div>
				{:else if fullState === 'checking'}<div class="sealedmsg"><Lock aria-hidden="true" /><p>{PHOTO_VAULT.checkingDetail}</p></div>
				{:else if fullState === 'unreadable'}<div class="sealedmsg"><TriangleAlert aria-hidden="true" /><p>{PHOTO_VAULT.unreadableDetail}</p></div>
				{:else if fullState === 'error'}<p class="mute">{PHOTO_ERRORS.load}</p>{/if}
			</div>
			<p class="meta"><b>{longDate(p.date)}</b>{' · '}{poseLabel(p.pose)}{#if p.pending}{' · '}{p.error ? 'nicht hochgeladen' : 'noch nicht hochgeladen'}{/if}</p>
			{#if p.error}
				<Message kind="error" text={p.error} />
				<button class="big retry" disabled={busy || offline} onclick={retry}><CloudUpload aria-hidden="true" />Erneut hochladen</button>
			{/if}
			{#if detailErr}<Message kind="error" text={detailErr} />{/if}
			<div class="acts" bind:this={actsBox}>
				<!-- nicht mehr lesbar: nur noch Löschen (Datum/Ansicht eines nie wieder sichtbaren Fotos zu ändern hat keinen Zweck) -->
				<button data-act="edit" disabled={fullState === 'unreadable'} onclick={startEdit}><PencilLine aria-hidden="true" />Ändern</button>
				<button disabled={!fulls[tid(p)]} onclick={saveOne}><Share aria-hidden="true" />Sichern</button>
				<button class="danger-out" data-act="delete" disabled={!p.pending && offline} onclick={askDelete}><Trash aria-hidden="true" />Löschen</button>
			</div>
			{#if !p.pending && offline}<p class="mute small">Löschen geht nur mit Netz.</p>{/if}
		{/if}
	{/if}
</BottomSheet>

<style>
	.file { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
	:global(.later), :global(.notice) { margin-top: 16px; }
	.vault { display: flex; gap: 10px; align-items: flex-start; margin-top: 16px; padding: var(--card-pad); border-radius: var(--card-radius); background: var(--info-soft); color: var(--foreground); }
	.vault p { margin: 0; font-size: var(--fs-base); line-height: 1.45; }
	.vault :global(.lock) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	.vtx { display: grid; justify-items: start; }
	.vaultlink { margin-left: -4px; }
	.sealed { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 4px; padding: 0 4px 22px; color: var(--foreground); font-size: var(--fs-sm); font-weight: 600; text-align: center; }
	.sealed :global(svg) { width: 22px; height: 22px; color: var(--icon); }
	:global(.photosheet) .sealedmsg { display: grid; justify-items: center; gap: 6px; padding: 20px 16px; text-align: center; }
	:global(.photosheet) .sealedmsg :global(svg) { width: 24px; height: 24px; color: var(--icon); }
	:global(.photosheet) .sealedmsg p { margin: 0; font-size: var(--fs-base); line-height: 1.45; }
	.status { margin: 12px 0 0; font-size: var(--fs-md); }
	:global(.tl-empty.empty) { margin-top: var(--section-gap); padding-inline: 0; }
	:global(.tl-empty.empty .tl-empty-acts) { justify-items: stretch; width: 100%; }
	.first, .all { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: var(--btn-height); font-size: var(--fs-xl); }
	.first :global(svg), .all :global(svg), .acts :global(svg) { width: 18px; height: 18px; flex: none; }
	.ctl { display: grid; gap: 8px; margin-top: 16px; }
	.grid { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
	@media (min-width: 640px) { .grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); } }
	.tile { position: relative; display: block; width: 100%; aspect-ratio: 3 / 4; min-height: 44px; padding: 0; border: 0; border-radius: var(--radius-control); background: var(--muted); color: var(--muted-foreground); overflow: hidden; }
	.tile img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
	.tile.pend img { filter: brightness(0.6); }
	.tile.add { display: grid; place-content: center; justify-items: center; gap: 6px; background: var(--primary); color: var(--primary-foreground); font-weight: 600; font-size: var(--fs-base); }
	.tile.add :global(svg) { width: 28px; height: 28px; }
	.tile :global(.tfail) { position: absolute; inset: 0; margin: auto; width: 22px; height: 22px; color: var(--muted-foreground); }
	.date { position: absolute; left: 4px; bottom: 4px; padding: 1px 6px; border-radius: var(--radius-control); background: var(--card); color: var(--foreground); font-size: var(--fs-sm); font-weight: 600; }
	.state { position: absolute; left: 4px; right: 4px; top: 4px; display: flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: var(--radius-control); background: var(--card); color: var(--foreground); font-size: var(--fs-xs); font-weight: 600; width: fit-content; max-width: calc(100% - 8px); }
	.state.err { color: var(--destructive-ink); }
	.state :global(svg) { width: 14px; height: 14px; flex: none; }
	.cmp { margin-top: 14px; display: grid; gap: 10px; }
	.slots { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.slot { display: grid; gap: 2px; padding: 8px 10px; border: 1px dashed var(--border); border-radius: var(--radius-control); font-size: var(--fs-md); }
	.slot.filled { border-style: solid; }
	.slab { font-weight: 600; }
	.sdate { color: var(--muted-foreground); }
	.slotlab { position: absolute; left: 4px; top: 4px; padding: 1px 6px; border-radius: 999px; background: var(--card); color: var(--foreground); font-size: var(--fs-xs); font-weight: 600; }
	.draftimg { position: relative; }
	.draftimg .ovl { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
	.prev { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 8px; }
	.tip { margin: 8px 0 0; }
	/* höchstens 44 % der Höhe, damit die erste Auswahlreihe am iPhone 12 (390 × 844) über der TabBar steht (G); bleibt 3 : 4.
	   -webkit-touch-callout/user-drag: kein Kontextmenü bzw. Ziehen des Bilds statt des Schiebers. */
	.stage { position: relative; width: min(100%, calc(44svh * 3 / 4)); -webkit-touch-callout: none; justify-self: center; aspect-ratio: 3 / 4; background: var(--muted); border-radius: var(--card-radius); overflow: hidden; touch-action: pan-y; user-select: none; -webkit-user-select: none; cursor: ew-resize; }
	.layer { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; -webkit-user-drag: none; pointer-events: none; }
	.layer.top { clip-path: inset(0 0 0 var(--pos)); }
	/* zweifarbig: helle Linie mit Kontur in Schriftfarbe, auf hellen wie dunklen Bildstellen sichtbar */
	.line { position: absolute; top: 0; bottom: 0; left: var(--pos); width: 2px; margin-left: -1px; background: var(--card); box-shadow: 0 0 0 1px var(--foreground); pointer-events: none; }
	.grip { position: absolute; top: 50%; left: 50%; width: 28px; height: 44px; transform: translate(-50%, -50%); border-radius: var(--radius-control); background: var(--card); border: 2px solid var(--control-border); }
	.slider { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none; }
	.stage:has(.slider:focus-visible) .grip { outline: 3px solid var(--ring); outline-offset: 2px; }
	.lbl { position: absolute; top: 8px; padding: 2px 8px; border-radius: var(--radius-control); background: var(--card); color: var(--foreground); font-size: var(--fs-sm); font-weight: 600; pointer-events: none; }
	.lbl.l { left: 8px; }
	.lbl.r { right: 8px; }
	.hint { margin: 0; font-size: var(--fs-md); }
	.pickgrid { margin-top: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); }
	/* Gewählt getönt (N7, Korrektur B9): Rand 1 px + 1 px inset in --primary über dem Bild (Overlay), Marke in der Tönung;
	   --ring bleibt dem Fokus */
	.pickgrid .tile[aria-pressed='true']::after { content: ''; position: absolute; inset: 0; border: 1px solid var(--primary); border-radius: inherit; box-shadow: inset 0 0 0 1px var(--primary); pointer-events: none; }
	.mark { position: absolute; top: 4px; right: 4px; z-index: 1; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--primary-soft); color: var(--primary-ink); border: 1px solid var(--primary); }
	.mark :global(svg) { width: 16px; height: 16px; }
	.backup { margin-top: var(--section-gap); display: grid; gap: 6px; }
	.cancel { justify-self: start; min-height: 44px; padding: 0 4px; font-size: var(--fs-base); }
	.small { font-size: var(--fs-sm); margin: 0; }
	.ok { color: var(--success-ink); }
	.private { display: flex; gap: 10px; align-items: flex-start; margin-top: var(--section-gap); padding: var(--card-pad); border-radius: var(--card-radius); background: var(--info-soft); color: var(--foreground); }
	.private p { margin: 0; font-size: var(--fs-md); line-height: 1.45; }
	.private :global(.lock) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	main > :global(details.info) { margin-top: 12px; }
	.method { margin: 0; font-size: var(--fs-md); line-height: 1.5; color: var(--muted-foreground); }
	:global(.photosheet) .sheetimg { display: grid; place-items: center; min-height: 120px; max-height: 52vh; border-radius: var(--card-radius); background: var(--muted); overflow: hidden; }
	:global(.photosheet) .sheetimg img { display: block; max-width: 100%; max-height: 52vh; object-fit: contain; }
	/* Vorschau beim Speichern kleiner, damit Datum, Ansicht und „Speichern“ ohne Scrollen zu sehen sind */
	:global(.photosheet) .draftimg, :global(.photosheet) .draftimg img { max-height: min(36svh, 300px); }
	/* „Speichern“ fest unten im Sheet (wie .pbar im Übungs-Picker) */
	:global(.photosheet) .pbar { margin-top: 10px; }
	:global(.photosheet) .pbar button { width: 100%; min-height: var(--btn-height); font-size: var(--fs-xl); }
	:global(.photosheet) .editform { display: grid; }
	:global(.photosheet) .retry { display: flex; align-items: center; justify-content: center; gap: 8px; }
	:global(.photosheet) .retry :global(svg) { width: 18px; height: 18px; }
	:global(.photosheet) .fld { display: grid; gap: 6px; margin-top: 14px; font-size: var(--fs-base); }
	:global(.photosheet) .fld input { width: 100%; min-width: 0; }
	:global(.photosheet) .big { width: 100%; min-height: var(--btn-height); font-size: var(--fs-xl); margin-top: 12px; }
	:global(.photosheet) p { margin: 10px 0 0; }
	:global(.photosheet) .meta { font-size: var(--fs-base); }
	:global(.photosheet) .acts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
	:global(.photosheet) .acts button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: var(--row-min-sub); padding: 6px 4px; font-size: var(--fs-md); }
	/* gleiche Schreibung wie die Nachbarn in der Reihe; das Rot von .danger-out bleibt die Unterscheidung */
	/* nur Größe und Schreibweise angleichen, Schriftstärke 600 wie die Nachbarn (`font: inherit` setzte sie auf 400; Korrektur B2, B33) */
	:global(.photosheet) .acts button.danger-out { font-weight: 600; font-size: var(--fs-md); text-transform: none; letter-spacing: normal; }
	.err { color: var(--destructive-ink); font-size: var(--fs-sm); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
