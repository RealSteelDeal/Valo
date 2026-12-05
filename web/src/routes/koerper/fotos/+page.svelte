<script>
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { noConnection } from '$lib/safeSend';
	import { dayKey } from '$lib/phase';
	import {
		POSES, poseLabel, PhotoError, PHOTO_ERRORS, PHOTO_PRIVATE, PHOTO_STORAGE, PHOTO_EMPTY, PHOTO_OFFLINE, PHOTO_LATER, PHOTO_LIMIT,
		photosAvailable, preparePhoto, jpegBlob, validPhotoDate, mergePhotos, photoSummary, shortDate, defaultPair, pickPair, orderPair,
		photoFileNames, groupsOf, loadServerPhotos, fetchPhotoBlob, updateServerPhoto, deleteServerPhoto, enqueuePhoto,
		changePendingPhoto, flushPhotos, flushPhotosIfWaiting, uploadingPhotos, shareFiles
	} from '$lib/photos';
	import { readPhotoQueue, onPhotoQueue } from '$lib/photoQueue';
	import PageHeader from '$lib/PageHeader.svelte';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Camera from '@lucide/svelte/icons/camera';
	import Lock from '@lucide/svelte/icons/lock';
	import Share from '@lucide/svelte/icons/share';
	import Trash from '@lucide/svelte/icons/trash';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import CloudUpload from '@lucide/svelte/icons/cloud-upload';
	import Check from '@lucide/svelte/icons/check';
	import Download from '@lucide/svelte/icons/download';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	// Fortschrittsfotos (P4-6, Konzept koerper-p4.md 3.4.1/3.4.3): Raster je Ansicht, Vergleich mit Schieber, Detail-Sheet,
	// „Alle Fotos sichern“. Server-Dateien kommen nur als Blob mit Datei-Token (photos.js) und leben als Object-URL, bis
	// die Seite verlassen wird; auf dem Gerät bleibt davon nichts. Bis P4-7 nur Bestandskonten ohne Verschlüsselung.
	const available = photosAvailable(pb.authStore.record);
	const today = () => dayKey(new Date());
	const POSE_OPTS = POSES.map((p) => ({ key: p.key, label: p.label }));
	const VIEW_OPTS = [{ key: 'raster', label: 'Raster' }, { key: 'vergleich', label: 'Vergleich' }];
	/** Vorschaubilder gleichzeitig laden (G). */
	const PARALLEL = 4;

	let server = $state(null); // null = lädt bzw. offline ohne Stand
	let offline = $state(false);
	let queue = $state([]);
	let uploading = $state(false);
	let pose = $state('vorne');
	let view = $state('raster');
	let notice = $state(null); // [kind, text]
	let picking = $state(false);
	let pickErr = $state('');
	let fileInput = $state();

	const all = $derived(mergePhotos(server || [], queue));
	const shown = $derived(all.filter((p) => p.pose === pose));
	const ready = $derived(server !== null || offline);
	const sub = $derived(photoSummary(all, today()) || undefined);
	const tid = (p) => p.client_id || p.id;
	const longDate = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' });
	const tileLabel = (p) => `Foto vom ${longDate(p.date)}, ${poseLabel(p.pose)}${p.pending ? (p.error ? ', nicht hochgeladen' : ', noch nicht hochgeladen') : ''}`;
	const queueItem = (p) => queue.find((q) => q.client_id === p.client_id);

	// ——— Bilder als Object-URL (beim Verlassen freigegeben) ———
	let thumbs = $state({}); // tid → URL
	let fulls = $state({}); // tid → { url, blob }
	let failed = $state({}); // tid → true (Vorschaubild ließ sich nicht laden)
	const urls = new Set();
	const toUrl = (blob) => {
		const u = URL.createObjectURL(blob);
		urls.add(u);
		return u;
	};
	let wanted = [];
	let active = 0;
	function pump() {
		while (active < PARALLEL && wanted.length) {
			const p = wanted.shift();
			const k = tid(p);
			if (thumbs[k]) continue;
			active++;
			const qi = p.pending ? queueItem(p) : null;
			(qi ? Promise.resolve(jpegBlob(qi.thumb)) : fetchPhotoBlob(p.rec, 'thumb'))
				.then((b) => { thumbs[k] = toUrl(b); delete failed[k]; }, () => { failed[k] = true; })
				.finally(() => { active--; pump(); });
		}
	}
	const wantThumb = (p) => {
		if (thumbs[tid(p)] || wanted.some((w) => tid(w) === tid(p))) return;
		wanted.push(p);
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
	async function loadFull(p) {
		const k = tid(p);
		if (fulls[k]) return fulls[k];
		const qi = p.pending ? queueItem(p) : null;
		const blob = qi ? jpegBlob(qi.file) : await fetchPhotoBlob(p.rec, 'file');
		fulls[k] = { url: toUrl(blob), blob };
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

	// ——— Aufnehmen ———
	let draft = $state(null); // { date, pose, file, thumb, width, height, url }; bleibt beim Ausblenden stehen
	let draftOpen = $state(false);
	let saving = $state(false);
	let draftTried = $state(false);
	const draftDateOk = $derived(!!draft && validPhotoDate(draft.date, today()));

	function pick() {
		pickErr = '';
		notice = null;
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
			draft = { ...r, date: today(), pose, url: toUrl(jpegBlob(r.file)) };
			draftOpen = true;
		} catch (err) {
			pickErr = err instanceof PhotoError ? err.message : PHOTO_ERRORS.size;
		} finally {
			picking = false;
		}
	}
	async function saveDraft() {
		draftTried = true;
		if (!draftDateOk || saving) return;
		if (all.length >= PHOTO_LIMIT) { pickErr = PHOTO_ERRORS.limit; draftOpen = false; return; }
		saving = true;
		try {
			const { date, pose: p, file, thumb, width, height } = $state.snapshot(draft);
			await enqueuePhoto({ date, pose: p, file, thumb, width, height });
			pose = p;
			view = 'raster';
			draftOpen = false;
			await loadQueue();
			if (navigator.onLine) {
				notice = ['ok', 'Foto gespeichert.'];
				flushPhotos();
			} else {
				notice = ['status', 'Offline – das Foto wartet auf diesem Gerät und wird später hochgeladen.'];
			}
		} catch {
			pickErr = 'Foto ließ sich auf diesem Gerät nicht ablegen.';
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
	let cancelBtn = $state();
	const editDateOk = $derived(validPhotoDate(edit.date, today()));

	async function openDetail(p) {
		sel = p;
		detailOpen = true;
		mode = 'view';
		detailErr = '';
		fullState = fulls[tid(p)] ? '' : 'loading';
		try {
			await loadFull(p);
			fullState = '';
		} catch {
			fullState = 'error';
		}
	}
	const closeDetail = () => { detailOpen = false; };
	function startEdit() {
		edit = { date: cur.date, pose: cur.pose };
		editTried = false;
		detailErr = '';
		mode = 'edit';
	}
	const failText = (e, what) => (e?.message === 'busy' ? 'Wird gerade hochgeladen – gleich noch einmal versuchen.' : e?.message === 'missing' ? 'Dieses Foto ist inzwischen hochgeladen – bitte neu öffnen.' : noConnection(e) || !navigator.onLine ? `Keine Verbindung – nichts ${what}. Mit Netz nochmal versuchen.` : `Das ging nicht – nichts ${what}.`);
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
		await tick();
		cancelBtn?.focus();
	}
	async function remove() {
		if (busy) return;
		busy = true;
		detailErr = '';
		try {
			if (cur.pending) {
				await changePendingPhoto(cur.client_id, null);
				await loadQueue();
			} else {
				await deleteServerPhoto(cur.id);
				const id = cur.id;
				server = (server || []).filter((x) => x.id !== id);
			}
			detailOpen = false;
			notice = ['ok', 'Foto gelöscht.'];
		} catch (e) {
			detailErr = failText(e, 'gelöscht');
		} finally {
			busy = false;
		}
	}
	async function saveOne() {
		detailErr = '';
		const f = fulls[tid(cur)];
		if (!f) return;
		const [name] = photoFileNames([cur]);
		await shareFiles([new File([f.blob], name, { type: 'image/jpeg' })]);
	}

	// ——— Vergleich ———
	let pairs = $state({}); // pose → [key, key]
	let pos = $state(50);
	let cmpErr = $state('');
	const pair = $derived(shown.length >= 2 ? (pairs[pose]?.every((k) => shown.some((p) => p.key === k)) ? pairs[pose] : defaultPair(shown)) : null);
	const cmp = $derived(pair ? orderPair(pair, shown) : null);
	function choose(p) {
		pairs[pose] = pickPair(pair, p.key);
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
		try {
			const files = [];
			for (const [n, p] of backup.groups[backup.i].entries()) {
				const { blob } = await loadFull(p);
				files.push(new File([blob], backup.names[offset + n], { type: 'image/jpeg' }));
			}
			backup.files = files;
			backup.state = 'ready';
		} catch {
			backup.state = 'error';
		}
	}
	function startBackup() {
		const list = [...all].reverse(); // älteste zuerst, wie ein Fotoalbum
		backup = { groups: groupsOf(list), names: photoFileNames(list), i: 0, files: null, state: 'loading' };
		prepareGroup();
	}
	async function shareGroup() {
		const r = await shareFiles(backup.files);
		if (r === 'aborted') return;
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
		if (!available) return;
		const off = onPhotoQueue((uploaded) => {
			if (uploaded && server) server = [uploaded, ...server.filter((x) => x.id !== uploaded.id && x.client_id !== uploaded.client_id)];
			loadQueue();
		});
		const online = () => { loadServer(); flushPhotosIfWaiting(); };
		const gone = () => (offline = true);
		addEventListener('online', online);
		addEventListener('offline', gone);
		loadQueue().then(() => flushPhotosIfWaiting());
		loadServer();
		return () => {
			off();
			removeEventListener('online', online);
			removeEventListener('offline', gone);
			for (const u of urls) URL.revokeObjectURL(u);
			urls.clear();
		};
	});
</script>

<main data-unsaved={picking ? '' : undefined}>
	<PageHeader title="Fotos" back="/koerper" backLabel="Zurück" {sub} />

	{#if !available}
		<Message kind="neutral" box text={PHOTO_LATER} class="later" />
	{:else}
		<input bind:this={fileInput} class="file" type="file" accept="image/*" onchange={onFile} tabindex="-1" aria-hidden="true" />
		{#if notice}<Message class="notice" kind={notice[0]} box text={notice[1]} />{/if}
		{#if pickErr}<Message class="notice" kind="error" box text={pickErr} />{/if}
		{#if picking}<p class="mute status" role="status">Foto wird verkleinert …</p>{/if}
		{#if offline && server === null}<p class="mute status" data-testid="photos-offline">{PHOTO_OFFLINE}</p>{/if}

		{#if !ready}
			<p class="mute status">Wird geladen …</p>
		{:else if !all.length}
			<section class="empty">
				<p><b>Noch keine Fotos.</b>{' '}{PHOTO_EMPTY}</p>
				<button class="primary first" disabled={picking} onclick={pick}><Camera aria-hidden="true" />Erstes Foto</button>
			</section>
		{:else}
			<div class="ctl">
				<Segment options={POSE_OPTS} bind:value={pose} label="Ansicht" class="poses" />
				<Segment options={VIEW_OPTS} bind:value={view} label="Darstellung" size="sm" class="views" />
			</div>

			{#if view === 'raster'}
				<ul class="grid" aria-label="Fotos {poseLabel(pose)}">
					<li>
						<button class="tile add primary" disabled={picking} onclick={pick} aria-label="Foto hinzufügen"><ImagePlus aria-hidden="true" /><span>Foto</span></button>
					</li>
					{#each shown as p (p.key)}
						<li>
							<button class="tile" class:pend={p.pending} use:lazy={p} onclick={() => openDetail(p)} aria-label={tileLabel(p)}>
								{#if thumbs[tid(p)]}<img src={thumbs[tid(p)]} alt="" />{:else if failed[tid(p)]}<TriangleAlert class="tfail" aria-hidden="true" />{/if}
								{#if p.pending}
									<span class="state" class:err={p.error}>
										{#if p.error}<TriangleAlert aria-hidden="true" />nicht hochgeladen{:else}<CloudUpload aria-hidden="true" />{uploading && !offline ? 'lädt hoch' : 'wartet'}{/if}
									</span>
								{/if}
								<span class="date">{shortDate(p.date, today())}</span>
							</button>
						</li>
					{/each}
				</ul>
				{#if !shown.length}<p class="mute status">Noch keine Fotos „{poseLabel(pose)}“.</p>{/if}
			{:else if !cmp}
				<p class="mute status">Vergleichen geht ab zwei Fotos derselben Ansicht.</p>
			{:else}
				<section class="cmp" aria-label="Vergleich">
					<div class="stage" style:--pos="{pos}%">
						{#each cmp as p, i (p.key)}
							{#if fulls[tid(p)]}<img class="layer" class:top={i === 1} src={fulls[tid(p)].url} alt="Foto vom {longDate(p.date)}" />{/if}
						{/each}
						<span class="lbl l">{shortDate(cmp[0].date, today())}</span>
						<span class="lbl r">{shortDate(cmp[1].date, today())}</span>
						<span class="line" aria-hidden="true"><span class="grip"></span></span>
						<input class="slider" type="range" min="0" max="100" step="1" bind:value={pos} aria-label="Vergleich verschieben" aria-valuetext="{pos} % neueres Foto verdeckt" />
					</div>
					{#if cmpErr}<Message kind="error" text={cmpErr} />{/if}
					<p class="mute hint">Zwei Fotos wählen – links das ältere, rechts das neuere.</p>
					<ul class="grid pickgrid" aria-label="Auswahl für den Vergleich">
						{#each shown as p (p.key)}
							<li>
								<button class="tile" use:lazy={p} aria-pressed={pair.includes(p.key)} onclick={() => choose(p)} aria-label="Foto vom {longDate(p.date)}">
									{#if thumbs[tid(p)]}<img src={thumbs[tid(p)]} alt="" />{/if}
									{#if pair.includes(p.key)}<span class="mark"><Check aria-hidden="true" /></span>{/if}
									<span class="date">{shortDate(p.date, today())}</span>
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<section class="backup">
				{#if !backup || backup.state === 'done'}
					<button class="all" disabled={offline} onclick={startBackup}><Download aria-hidden="true" />Alle Fotos sichern</button>
					{#if offline}<p class="mute small">Nur mit Netz.</p>{:else if backup?.state === 'done'}<p class="small ok" role="status">Alle {backup.groups.flat().length} Fotos weitergegeben.</p>{:else}<p class="mute small">Als JPEG-Dateien, je 10 auf einmal.</p>{/if}
				{:else if backup.state === 'loading'}
					<p class="mute small" role="status">Fotos {range(backup)} werden geladen …</p>
				{:else if backup.state === 'ready'}
					<button class="all" onclick={shareGroup}><Share aria-hidden="true" />Fotos {range(backup)} sichern</button>
					<p class="mute small">{backup.groups.length > 1 ? `Teil ${backup.i + 1} von ${backup.groups.length}.` : ''}</p>
				{:else}
					<Message kind="error" text={PHOTO_ERRORS.load} />
					<button class="all" onclick={prepareGroup}>Erneut versuchen</button>
				{/if}
			</section>
		{/if}

		<div class="private">
			<Lock class="lock" aria-hidden="true" />
			<p><b>{PHOTO_PRIVATE.title}</b>{' – '}{PHOTO_PRIVATE.text}</p>
		</div>
		<Disclosure class="info" summary="Wie werden Fotos gespeichert?" style="--dc-size: 15px">
			<p class="method">{PHOTO_STORAGE}</p>
		</Disclosure>
	{/if}
</main>

<BottomSheet open={draftOpen} onclose={() => (draftOpen = false)} title="Foto speichern" class="photosheet">
	{#if draft}
		<div class="sheetimg"><img src={draft.url} alt="Vorschau des neuen Fotos" /></div>
		<label class="fld">Datum
			<input type="date" max={today()} bind:value={draft.date} aria-invalid={draftTried && !draftDateOk ? 'true' : undefined} />
			{#if draftTried && !draftDateOk}<small class="err">Datum bis heute wählen.</small>{/if}
		</label>
		<div class="fld">
			<span id="draft-pose">Ansicht</span>
			<Segment options={POSE_OPTS} bind:value={draft.pose} labelledby="draft-pose" />
		</div>
		<button class="primary big" disabled={saving} onclick={saveDraft}>{saving ? 'Speichert …' : 'Speichern'}</button>
	{/if}
</BottomSheet>

<BottomSheet open={detailOpen} onclose={closeDetail} title={mode === 'delete' ? 'Foto löschen?' : mode === 'edit' ? 'Datum und Ansicht' : 'Foto'} class="photosheet">
	{@const p = cur}
	{#if p}
		{#if mode === 'delete'}
			<p>Das Foto vom {shortDate(p.date, today())} wird {p.pending ? 'auf diesem Gerät' : 'am Konto und auf diesem Gerät'} gelöscht. Das lässt sich nicht rückgängig machen.</p>
			{#if detailErr}<Message kind="error" text={detailErr} />{/if}
			<button class="danger big" disabled={busy} onclick={remove}>Ja, löschen</button>
			<button class="big" bind:this={cancelBtn} onclick={() => (mode = 'view')}>Abbrechen</button>
		{:else if mode === 'edit'}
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
			<button class="big" onclick={() => (mode = 'view')}>Abbrechen</button>
		{:else}
			<div class="sheetimg">
				{#if fulls[tid(p)]}<img src={fulls[tid(p)].url} alt="Foto vom {longDate(p.date)}, {poseLabel(p.pose)}" />
				{:else if fullState === 'error'}<p class="mute">{PHOTO_ERRORS.load}</p>{/if}
			</div>
			<p class="meta"><b>{longDate(p.date)}</b>{' · '}{poseLabel(p.pose)}{#if p.pending}{' · '}{p.error ? 'nicht hochgeladen' : 'noch nicht hochgeladen'}{/if}</p>
			{#if p.error}<Message kind="error" text={p.error} />{/if}
			{#if detailErr}<Message kind="error" text={detailErr} />{/if}
			<div class="acts">
				<button onclick={startEdit}><PencilLine aria-hidden="true" />Ändern</button>
				<button disabled={!fulls[tid(p)]} onclick={saveOne}><Share aria-hidden="true" />Sichern</button>
				<button class="danger-out" disabled={!p.pending && offline} onclick={askDelete}><Trash aria-hidden="true" />Löschen</button>
			</div>
			{#if !p.pending && offline}<p class="mute small">Löschen geht nur mit Netz.</p>{/if}
		{/if}
	{/if}
</BottomSheet>

<style>
	.file { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
	:global(.later), :global(.notice) { margin-top: 16px; }
	.status { margin: 12px 0 0; font-size: 14px; }
	.empty { margin-top: var(--section-gap); display: grid; gap: 14px; }
	.empty p { margin: 0; font-size: 16px; line-height: 1.5; }
	.first, .all { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 52px; font-size: 17px; }
	.first :global(svg), .all :global(svg), .acts :global(svg) { width: 18px; height: 18px; flex: none; }
	.ctl { display: grid; gap: 8px; margin-top: 16px; }
	.grid { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
	.tile { position: relative; display: block; width: 100%; aspect-ratio: 3 / 4; min-height: 44px; padding: 0; border: 0; border-radius: var(--radius-control); background: var(--muted); color: var(--muted-foreground); overflow: hidden; }
	.tile img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
	.tile.pend img { filter: brightness(0.6); }
	.tile.add { display: grid; place-content: center; justify-items: center; gap: 6px; background: var(--primary); color: var(--primary-foreground); font-weight: 600; font-size: 15px; }
	.tile.add :global(svg) { width: 28px; height: 28px; }
	.tile :global(.tfail) { position: absolute; inset: 0; margin: auto; width: 22px; height: 22px; color: var(--mute); }
	.date { position: absolute; left: 4px; bottom: 4px; padding: 1px 6px; border-radius: var(--radius-control); background: var(--card); color: var(--ink); font-size: 13px; font-weight: 600; }
	.state { position: absolute; left: 4px; right: 4px; top: 4px; display: flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: var(--radius-control); background: var(--card); color: var(--ink); font-size: 12px; font-weight: 600; width: fit-content; max-width: calc(100% - 8px); }
	.state.err { color: var(--destructive-ink); }
	.state :global(svg) { width: 14px; height: 14px; flex: none; }
	.cmp { margin-top: 14px; display: grid; gap: 10px; }
	.stage { position: relative; width: 100%; aspect-ratio: 3 / 4; background: var(--muted); border-radius: var(--card-radius); overflow: hidden; }
	.layer { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
	.layer.top { clip-path: inset(0 0 0 var(--pos)); }
	.line { position: absolute; top: 0; bottom: 0; left: var(--pos); width: 2px; margin-left: -1px; background: var(--card); pointer-events: none; }
	.grip { position: absolute; top: 50%; left: 50%; width: 28px; height: 44px; transform: translate(-50%, -50%); border-radius: var(--radius-control); background: var(--card); border: 2px solid var(--control-border); }
	.slider { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; }
	.stage:has(.slider:focus-visible) .grip { outline: 3px solid var(--ring); outline-offset: 2px; }
	.lbl { position: absolute; top: 8px; padding: 2px 8px; border-radius: var(--radius-control); background: var(--card); color: var(--ink); font-size: 13px; font-weight: 600; pointer-events: none; }
	.lbl.l { left: 8px; }
	.lbl.r { right: 8px; }
	.hint { margin: 0; font-size: 14px; }
	.pickgrid { margin-top: 0; }
	.pickgrid .tile[aria-pressed='true'] { box-shadow: inset 0 0 0 3px var(--ring); }
	.mark { position: absolute; top: 4px; right: 4px; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--primary); color: var(--primary-foreground); }
	.mark :global(svg) { width: 16px; height: 16px; }
	.backup { margin-top: var(--section-gap); display: grid; gap: 6px; }
	.small { font-size: 13px; margin: 0; }
	.ok { color: var(--success-ink); }
	.private { display: flex; gap: 10px; align-items: flex-start; margin-top: var(--section-gap); padding: var(--card-pad); border-radius: var(--card-radius); background: var(--info-soft); color: var(--ink); }
	.private p { margin: 0; font-size: 14px; line-height: 1.45; }
	.private :global(.lock) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	main > :global(details.info) { margin-top: 12px; }
	.method { margin: 0; font-size: 14px; line-height: 1.5; color: var(--mute); }
	:global(.photosheet) .sheetimg { display: grid; place-items: center; min-height: 120px; max-height: 52vh; border-radius: var(--card-radius); background: var(--muted); overflow: hidden; }
	:global(.photosheet) .sheetimg img { display: block; max-width: 100%; max-height: 52vh; object-fit: contain; }
	:global(.photosheet) .fld { display: grid; gap: 6px; margin-top: 14px; font-size: 15px; }
	:global(.photosheet) .fld input { width: 100%; min-width: 0; }
	:global(.photosheet) .big { width: 100%; min-height: 52px; font-size: 17px; margin-top: 12px; }
	:global(.photosheet) p { margin: 10px 0 0; }
	:global(.photosheet) .meta { font-size: 15px; }
	:global(.photosheet) .acts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
	:global(.photosheet) .acts button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: var(--row-min-sub); padding: 6px 4px; font-size: 14px; }
	.err { color: var(--destructive-ink); font-size: 13px; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
