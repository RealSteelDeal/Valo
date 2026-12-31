<script>
	import Dots from '$lib/Dots.svelte';
	import { netOnly } from '$lib/words.js';
	// „Plan aktualisieren“ (Paket #29, U4): bestehende Routinen und Wochenplan mit den absolvierten Trainings
	// abgleichen (planupdate.js), einzelne Änderungen anhaken und gemeinsam übernehmen (nur online), ein Rückgängig
	// für alles. Ansehen geht auch offline (Auswertungs-Cache + Outbox). Ohne TabBar wie der Routineneditor.
	// Einstiege (U5): Karte auf /plan, Tipps plan_review und soll_missed (`?von=soll`: Sätze je Gruppe zuerst, S14),
	// Trainingsprofil.
	import InfoButton from '$lib/InfoButton.svelte';
	import { routineLabel } from '$lib/routineName.js';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { refreshAuthOrLeave } from '$lib/accountApi';
	import { pb } from '$lib/pb';
	import { cachedCatalog, loadCatalog, routines } from '$lib/data';
	import { readNotify } from '$lib/notify';
	import { cachedPhaseLog, phaseAt } from '$lib/phase';
	import { goalLog } from '$lib/goal';
	import { knownEntries, cachedStatsData, loadStatsData } from '$lib/stats';
	import { readOutbox, onOutbox } from '$lib/outbox';
	import { coach, legacyAccount, setEase, easeState } from '$lib/coach';
	import { orderSources } from '$lib/suggest';
	import { profileField } from '$lib/profile';
	import { bodyLog } from '$lib/body';
	import { bodyMore } from '$lib/bodyMore';
	import { tipsState, dismissChange, changeEntries, restoreChanges, hiddenOf } from '$lib/tips';
	import { planUpdate, WINDOW } from '$lib/planupdate';
	import { validUpdKey } from '$lib/planApply';
	import { applyPlanUpdate } from '$lib/planActions';
	import { NEW_PLAN_PATH } from '$lib/planentry';
	import { planCheck } from '$lib/plancheck';
	import { compareChecks } from '$lib/suggest';
	import { volumeRows } from '$lib/volume';
	import { selectable, selectedRows, groupForSave, previewOf, applyLabel, outcomeLine, doneText, waiting, dataLines } from '$lib/planupdateView';
	import { toaster } from '$lib/toast.svelte.js';
	import { actionError } from '$lib/safeSend';
	import ChangeList from '$lib/ChangeList.svelte';
	import WhySheet from '$lib/WhySheet.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import UndoToast from '$lib/UndoToast.svelte';
	import ActionBar from '$lib/ActionBar.svelte';
	import OkText from '$lib/OkText.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import LockedNote from '$lib/LockedNote.svelte';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Info from '@lucide/svelte/icons/info';
	import Trophy from '@lucide/svelte/icons/trophy';

	const now = new Date();
	let catalog = $state(cachedCatalog());
	let stats = $state.raw(cachedStatsData());
	let outboxV = $state(0);
	let notify = $state(readNotify());
	let gLog = $state(goalLog.get());
	// Spiegel der Kontofelder (userField.get ist nicht reaktiv)
	let coachV = $state(coach.get());
	// Gesperrtes Trainingsprofil (F-E4): ohne Einschränkungen gerechnet fehlten die Sicherheits-Signale – erst entsperren.
	let coachLocked = $state(coach.locked());
	let tipsV = $state(tipsState.get());
	let profileV = $state(profileField.get());
	let bodyV = $state(bodyLog.get());
	let startV = $state(bodyMore.get().goal ?? null); // Start zum Zielgewicht: ein erreichtes Ziel bleibt es bis 1 kg daneben
	let online = $state(true);
	let hold = $state(false); // Halteplan (1 Krafttag) nur auf ausdrücklichen Wunsch (A3)
	const HOLD_KEY = 'S4:w:halten';
	let picks = $state({}); // eigene Häkchen je Zeile; sonst gilt die Vorauswahl (A4)
	let why = $state(null);
	let busy = $state(false);
	let outcomes = $state(null); // Ergebnis des letzten Übernehmens: [{ id, ok, text, retry, recheck }]
	let lastGroups = {}; // Gruppen des letzten Übernehmens je Routine-id bzw. 'w', für „Erneut versuchen“
	let barIn = $state(52); // Höhe der Speicherleiste (ohne Ränder): Rückgängig-Hinweis und Seitenende darüber
	// Rückgängig des letzten Übernehmens, solange sein Hinweis steht: „Erneut versuchen“ nimmt es mit auf
	let lastUndo = null; // { toast (Hinweis-Objekt), undo, applied }
	let from = $state(''); // Herkunft (?von=soll: Tipp „Weniger Sätze als geplant“)
	const toast = toaster();

	const phaseKey = phaseAt(cachedPhaseLog(), now);
	const list = $derived(routines(catalog.templates));
	const plan = $derived(notify.plan || []);
	const entries = $derived.by(() => {
		void outboxV; // Outbox liegt in localStorage: neu lesen, wenn sie sich ändert
		return knownEntries(stats, catalog, { outbox: readOutbox() });
	});
	const result = $derived(
		planUpdate({ list, exercises: catalog.exercises, coach: coachV, goalLog: gLog, plan, entries, tips: tipsV, now, legacy: legacyAccount(), profile: profileV, body: bodyV, goalStart: startV, phaseKey, hold })
	);
	const withChanges = $derived(result.routines.filter((r) => r.changes.length));
	const quiet = $derived(result.routines.filter((r) => !r.changes.length && r.planned));
	const empty = $derived(!withChanges.length && !result.week.length);
	const chosen = $derived(selectedRows(result, picks));
	const wait = $derived(waiting(result));
	// Halteplan steht da: derselbe Knopf nimmt ihn wieder weg (samt Haken)
	const holdShown = $derived(hold && result.week.some((x) => x.key === HOLD_KEY));
	function toggleHold() {
		hold = !holdShown;
		if (!hold) picks = Object.fromEntries(Object.entries(picks).filter(([k]) => k !== HOLD_KEY));
	}
	// Einstieg über soll_missed: misst Sätze, nicht Krafttage → zuerst die Sätze je Gruppe (S14) als Ursache zeigen
	const fromSoll = $derived(from === 'soll');
	const s14 = $derived(result.week.filter((x) => x.signal === 'S14'));

	// Ebene 2: Plan-Check und Sätze je Gruppe vorher/nachher (nur angehakte Änderungen, nichts gespeichert)
	const checkOf = (l, p) => planCheck({ plan: p, list: l, exercises: catalog.exercises, coach: coachV, profile: profileV, phaseKey, hidden: hiddenOf(tipsV), now, legacy: legacyAccount() });
	const before = $derived(checkOf(list, plan));
	const preview = $derived(chosen.length ? previewOf({ list, plan, exercises: catalog.exercises }, chosen) : null);
	const after = $derived(preview ? checkOf(preview.list, preview.plan) : before);
	const cmp = $derived(compareChecks(before.items, after.items));
	const volRows = $derived(
		volumeRows({ soll: before.volume, ist: after.volume }).map((r) => ({ ...r, cur: r.soll, new: r.ist, muscles: r.muscles.map((m) => ({ ...m, cur: m.soll, new: m.ist })) }))
	);

	const pick = (row, on) => (picks = { ...picks, [row.key]: on });
	// „Warum?“: die Begründung der Zeile zuerst, dann die Daten
	const openWhy = (row) => (why = { ...row, data: { ...row.data, lines: [row.reason, ...(row.data?.lines || [])].filter(Boolean) } });
	const editorHref = (row) => `/plan/routine?id=${encodeURIComponent(row.routineId || '')}`;
	// Vorschläge (anhakbar) und reine Hinweise getrennt zählen (Prüfung 14. 12. 2026, S16)
	const routineCount = (rows) => {
		const n = rows.filter(selectable).length;
		const h = rows.length - n;
		return [n && `${n} ${n === 1 ? 'Vorschlag' : 'Vorschläge'}`, h && `${h} ${h === 1 ? 'Hinweis' : 'Hinweise'}`].filter(Boolean).join(' · ');
	};

	// „Nicht jetzt“ (8 Wochen) bzw. „Nicht mehr vorschlagen“: am Konto (users.tips.seen), auch offline, mit Rückgängig
	function dismiss(row, state) {
		const prev = changeEntries([row.key]);
		dismissChange([row.key], state, new Date(), { valid: (k) => validUpdKey(k, list) });
		toast.show(state === 'never' ? 'Wird nicht mehr vorgeschlagen' : 'Kommt in 8 Wochen wieder', () => restoreChanges(prev));
	}

	// BMI-Automatik (B5): Zeile nur, wenn sie einen Kandidaten geändert hat; „Nicht nötig“ (A18) sofort mit Rückgängig
	const openEase = () => result.ease && (why = { title: 'Reihenfolge der Übungen', sources: orderSources(result.ease.sources), data: { lines: result.ease.lines }, ease: true });
	function easeNotNeeded() {
		why = null;
		if (!result.ease) return; // schon erledigt (zweiter Tipp, solange das Sheet ausblendet)
		const prev = easeState(coach.get());
		setEase(Object.fromEntries(result.ease.open.map((k) => [k, false])));
		toast.show('Reihenfolge wieder wie immer', () => setEase(prev));
	}

	const later = (row) => {
		why = null;
		dismiss(row, 'ok');
	};
	const never = (row) => {
		why = null;
		dismiss(row, 'never');
	};

	async function reload() {
		try {
			catalog = await loadCatalog();
		} catch {
			// offline: Katalog-Stand bleibt
		}
		notify = readNotify();
		gLog = goalLog.get();
	}

	async function save(groups, week, prev = null, again = null) {
		if (busy) return;
		if (!navigator.onLine) {
			online = false;
			return;
		}
		busy = true;
		try {
			const res = await applyPlanUpdate({
				groups: $state.snapshot(groups),
				week: $state.snapshot(week),
				list,
				templates: catalog.templates,
				exercises: catalog.exercises,
				now: new Date()
			});
			const all = [...res.routines, ...(res.week ? [res.week] : [])];
			const failed = [];
			for (const o of all) {
				if (o.ok || o.reason !== 'error') continue;
				lastGroups[o.id] = o.id === 'w' ? { groups: [], week } : { groups: groups.filter((g) => g.id === o.id), week: [] };
				failed.push(...(o.id === 'w' ? week : lastGroups[o.id].groups.flatMap((g) => g.changes)).map((x) => x.key));
			}
			outcomes = all.map((o) => ({ id: o.id, ...outcomeLine(o) }));
			// Fehlgeschlagene Zeilen nicht wieder vorab anhaken: der Weg dafür ist „Erneut versuchen“ (sonst zwei Knöpfe)
			picks = Object.fromEntries(failed.map((k) => [k, false]));
			await reload();
			// Ein Rückgängig für alles: nach „Erneut versuchen“ auch das noch offene des ersten Durchgangs (zuletzt Gespeichertes zuerst)
			const undos = [res.undo, prev?.undo].filter(Boolean);
			const applied = (res.applied || 0) + (prev?.applied || 0);
			const text = doneText({ ...res, applied });
			if (undos.length) {
				const undo = async () => {
					let errors = 0;
					for (const u of undos) errors += (await u()) || 0;
					return errors;
				};
				toast.show(text, async () => {
					lastUndo = null;
					const errors = await undo();
					outcomes = null;
					await reload();
					toast.show(errors ? 'Nicht alles zurückgenommen – bitte im Plan prüfen.' : 'Zurückgenommen');
				});
				lastUndo = { toast: toast.current, undo, applied };
			} else {
				toast.show(text);
				lastUndo = null;
			}
		} catch (e) {
			// Neuversuch gescheitert: Die Zeile behält „Erneut versuchen“; ein noch offenes Rückgängig bleibt stehen
			if (again) lastGroups[again.id] = again.g;
			if (!prev) toast.show(actionError(e));
		} finally {
			busy = false;
		}
	}
	function applySelected() {
		const { routines: groups, week } = groupForSave(result, picks);
		lastGroups = {};
		save(groups, week);
	}
	function retry(id) {
		const g = lastGroups[id];
		if (!g) return;
		delete lastGroups[id];
		// Nur die Zeilen, die es noch gibt (dazwischen kann sich der Vorschlag erledigt haben)
		const keys = new Set(result.routines.flatMap((r) => r.changes).concat(result.week).map((x) => x.key));
		const prev = lastUndo && toast.current === lastUndo.toast ? lastUndo : null;
		save(
			g.groups.map((x) => ({ ...x, changes: x.changes.filter((c) => keys.has(c.key)) })).filter((x) => x.changes.length),
			g.week.filter((c) => keys.has(c.key)),
			prev,
			{ id, g }
		);
	}
	async function recheck() {
		outcomes = null;
		await reload();
	}

	function back() {
		if (history.length > 1) history.back();
		else goto('/plan');
	}

	onMount(() => {
		if (!pb.authStore.isValid) {
			goto('/');
			return;
		}
		online = navigator.onLine;
		from = new URLSearchParams(location.search).get('von') || '';
		if (online) {
			reload();
			loadStatsData().then((d) => (stats = d)).catch(() => {});
			refreshAuthOrLeave().then((r) => { if (r === 'ok') notify = readNotify(); });
		}
		const on = () => (online = true);
		const off = () => (online = false);
		addEventListener('online', on);
		addEventListener('offline', off);
		const unOutbox = onOutbox(() => outboxV++);
		const unGoal = goalLog.on((x) => (gLog = x));
		const unCoach = coach.on((v, st) => { coachV = v; coachLocked = !!st?.locked; });
		const unTips = tipsState.on((v) => (tipsV = v));
		const unProfile = profileField.on((v) => (profileV = v));
		const unBody = bodyLog.on((v) => (bodyV = v));
		const unMore = bodyMore.on((v) => (startV = v.goal ?? null));
		return () => {
			removeEventListener('online', on);
			removeEventListener('offline', off);
			unOutbox();
			unGoal();
			unCoach();
			unTips();
			unProfile();
			unBody();
			unMore();
			toast.clear();
		};
	});
</script>

<main class="upd" style:padding-bottom={empty ? null : `${barIn + 68}px`}>
	<PageHeader title="Plan aktualisieren" {back} sub={coachLocked ? undefined : 'Aus deinen letzten 6 Wochen'} />
	{#if coachLocked}
		<LockedNote main text="Dein Trainingsprofil ist verschlüsselt und auf diesem Gerät noch gesperrt. Ohne deine Einschränkungen schlägt die App nichts vor." />
	{:else}

	{#if result.head}
		<p class="head"><Trophy aria-hidden="true" /><span>{result.head.text}</span></p>
	{/if}
	{#if result.ease}
		<div class="ease" data-ease-line>
			<p class="head"><Info aria-hidden="true" /><span>{result.ease.line}</span><InfoButton label="Warum: Reihenfolge der Übungen" onclick={openEase} /></p>
			<div class="easeacts">
				<button type="button" class="easebtn" onclick={easeNotNeeded}>Nicht nötig</button>
			</div>
		</div>
	{/if}

	{#if fromSoll}
		<section class="card soll" aria-label="Weniger Sätze als geplant">
			<p class="sollh"><Info aria-hidden="true" /><b>Weniger Sätze als geplant</b></p>
			<p class="solltx">
				{#if s14.length}
					Gezählt werden Sätze je Muskelgruppe. Wo und warum, steht in der Karte „Woche“. Zusätzliche Sätze schlägt die App dafür nicht vor.
				{:else if result.trainedWeeks < WINDOW}
					Gezählt werden Sätze je Muskelgruppe. Ein festes Muster sieht die App noch nicht, dafür braucht es {WINDOW} Wochen mit Einheiten.
				{:else}
					Gezählt werden Sätze je Muskelgruppe. Ein Vorschlag je Muskelgruppe steht gerade nicht an; meist fehlt eher Zeit, oder Einheiten fallen aus.
				{/if}
			</p>
		</section>
	{/if}

	{#if outcomes?.length}
		<section class="card res" aria-label="Ergebnis">
			<ul role="status">
				{#each outcomes as o (o.id)}
					<li class:fail={!o.ok}>
						{#if o.ok}<span><OkText text={o.text} ok /></span>{:else}<span class="restx"><Info aria-hidden="true" />{o.text}</span>{/if}
						{#if o.retry && online}<button class="retry" onclick={() => retry(o.id)} disabled={busy}>Erneut versuchen</button>{/if}
					</li>
				{/each}
			</ul>
			{#if outcomes.some((o) => o.recheck)}<button class="retry" onclick={recheck}>Neu prüfen</button>{/if}
		</section>
	{/if}

	{#if empty}
		<section class="card emptyc">
			{#if wait.length}
				<p class="big">Noch zu wenig Einheiten seit der letzten Änderung.</p>
				<ul class="waitl">
					{#each wait as w (w.id)}<li>{w.name}: noch {w.missing} {w.missing === 1 ? 'Einheit' : 'Einheiten'}, dann sieht die App, ob Dauer und Übungen noch passen.</li>{/each}
				</ul>
			{:else}
				<p class="big">Nichts zu ändern – deine Routinen passen zu deinen Einheiten.</p>
			{/if}
			{#if result.holdOffer}
				<button class="tl-textbtn tb" onclick={toggleHold}>Nur halten? Halteplan mit 1× Kraft zeigen</button>
			{/if}
			{#if online}
				<a class="tl-textbtn tb" href={NEW_PLAN_PATH}>Ganz neuen Plan vorschlagen</a>
			{:else}
				<!-- Offline-Hinweis nur an der gesperrten Aktion (mit Leiste dort, sonst hier) -->
				<p class="offtxt" role="status">Ganz neuen Plan vorschlagen<small><CloudOff aria-hidden="true" />{netOnly('Plan vorschlagen')}</small></p>
			{/if}
		</section>
	{:else}
		{#snippet weekCard()}
			{#if result.week.length}
				<section class="card rc" aria-label="Woche">
					<h2 class="rch tl-card-title">Woche<small><span class="sr-only">{' · '}</span>{routineCount(result.week)}</small></h2>
					<ChangeList rows={result.week} {picks} onpick={pick} onwhy={openWhy} first={fromSoll ? 'S14' : ''} />
				</section>
			{/if}
		{/snippet}
		{#if fromSoll}{@render weekCard()}{/if}
		{#each withChanges as r (r.id)}
			<section class="card rc" aria-label={routineLabel(r.name)}>
				<h2 class="rch tl-card-title">{routineLabel(r.name)}<small><span class="sr-only">{' · '}</span>{routineCount(r.changes)}</small></h2>
				<ChangeList rows={r.changes} {picks} onpick={pick} onwhy={openWhy} {editorHref} />
				{#if r.planned && r.data.traced < r.data.needed}
					<p class="note">Ob Dauer und Übungen noch passen, sieht die App nach {r.data.needed - r.data.traced} {r.data.needed - r.data.traced === 1 ? 'weiteren Einheit' : 'weiteren Einheiten'}.</p>
				{/if}
			</section>
		{/each}
		{#if !fromSoll}{@render weekCard()}{/if}
		{#if result.holdOffer || holdShown}
			<button class="tl-textbtn tb hold" onclick={toggleHold}>{holdShown ? 'Halteplan mit 1× Kraft ausblenden' : 'Nur halten? Halteplan mit 1× Kraft zeigen'}</button>
		{/if}
		{#if quiet.length}
			<p class="note">Ohne Vorschläge: {quiet.map((r) => routineLabel(r.name)).join(', ')}</p>
		{/if}
		<p class="note">Vorab angehakt sind nur Änderungen für die Sicherheit. Erst „Änderungen übernehmen“ speichert.</p>
	{/if}

	<div class="lvl2">
		{#if !empty}
			<Disclosure summary="Plan-Check vorher/nachher">
				<p class="l2tx"><Dots parts={[`Jetzt ${cmp.before} ${cmp.before === 1 ? 'Hinweis' : 'Hinweise'}`, `mit Auswahl ${cmp.after} ${cmp.after === 1 ? 'Hinweis' : 'Hinweise'}`]} /></p>
				{#if cmp.lines.length}
					<ul class="l2list">{#each cmp.lines as l, i (i)}<li>{l.text}</li>{/each}</ul>
				{/if}
			</Disclosure>
			<Disclosure summary="Sätze je Muskelgruppe: Jetzt | Mit Auswahl">
				<VolumeTable rows={volRows} cols={['cur', 'new']} labels={{ name: 'Muskelgruppe', cur: 'Jetzt', new: 'Mit Auswahl' }} />
			</Disclosure>
		{/if}
		<Disclosure summary="Was die App ausgewertet hat">
			<ul class="l2list">{#each dataLines(result) as l, i (i)}<li>{l}</li>{/each}</ul>
			<p class="l2tx">Ausgewertet werden die letzten Wochen mit Einheiten, Trend statt Einzelwert. Schwellen wie „3 von 4“ sind von der App festgelegt.</p>
		</Disclosure>
	</div>
	{/if}
</main>

{#if !empty && !coachLocked}
	<ActionBar class="savebar" bind:height={barIn}>
		{#if !online}<p class="offlbar"><CloudOff aria-hidden="true" />Übernehmen geht nur mit Netz.</p>{/if}
		{#if online && !chosen.length && !busy}<p class="pickhint" data-testid="pick-hint">Hake an, was du übernehmen willst.</p>{/if}
		<button class="primary" disabled={!online || busy || !chosen.length} onclick={applySelected}>{busy ? 'Speichert …' : applyLabel(chosen.length)}</button>
	</ActionBar>
{/if}

<UndoToast toast={toast.current} bottom={empty ? 24 : barIn + 52} onundo={() => toast.undo()} />

<!-- „Nicht jetzt“ / „Nicht mehr vorschlagen“ im Fuß des Warum-Sheets statt je Zeile (kein gestapeltes Sheet) -->
<WhySheet
	item={why}
	onclose={() => (why = null)}
	onok={why?.ease ? null : later}
	onnever={why?.ease ? easeNotNeeded : never}
	okLabel="Nicht jetzt"
	long="Warum dieser Vorschlag?"
	neverLabel={why?.ease ? 'Nicht nötig' : 'Nicht mehr vorschlagen'}
/>

<style>
	.head { display: flex; align-items: flex-start; gap: 8px; margin: 14px 2px 0; font-size: var(--fs-base); line-height: 1.4; }
	.head > span { flex: 1; min-width: 0; }
	.head > :global(.tl-info) { margin-top: -11px; }
	.easeacts { display: flex; gap: 8px; margin: 0 0 0 26px; }
	.easebtn { min-height: 44px; padding: 0 4px; border: 0; background: transparent; color: var(--info-ink); font-size: var(--fs-base); font-weight: 600; }
	.head > :global(svg) { width: 18px; height: 18px; flex: none; margin-top: 2px; color: var(--info-ink); }
	.offlbar { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.offlbar :global(svg) { width: 16px; height: 16px; flex: none; }
	.rc, .res, .emptyc { margin-top: 14px; }
	/* Anzahl als eigene Zeile unter dem Titel: beim Umbruch stünde sonst „· 2 Vorschläge“ am Zeilenanfang. Der Trennpunkt
	   bleibt nur für Screenreader („Ganzkörper · Krafttag · 2 Vorschläge“). */
	.rch { display: flex; align-items: center; flex-wrap: wrap; column-gap: 6px; row-gap: 2px; margin: 0 0 4px; overflow-wrap: break-word; }
	.rch small { flex-basis: 100%; font: 400 var(--fs-md)/1.3 var(--font-sans); letter-spacing: normal; text-transform: none; color: var(--muted-foreground); }
	.note { margin: 10px 2px 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.rc .note { margin: 6px 0 0; }
	.res ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.res li { display: grid; gap: 4px; font-size: var(--fs-base); line-height: 1.4; }
	.restx { display: flex; align-items: flex-start; gap: 6px; }
	.restx :global(svg) { width: 16px; height: 16px; flex: none; margin-top: 3px; color: var(--info-ink); }
	.retry { justify-self: start; min-height: 44px; margin-top: 4px; font-size: var(--fs-base); }
	.emptyc { display: grid; gap: 10px; }
	.big { margin: 0; font-size: var(--fs-xl); font-weight: 600; line-height: 1.35; }
	.waitl { margin: 0; padding-left: 18px; font-size: var(--fs-base); line-height: 1.4; color: var(--muted-foreground); }
	.offtxt { margin: 0; display: grid; gap: 2px; font-size: var(--fs-base); font-weight: 600; color: var(--muted-foreground); }
	.offtxt small { display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); font-weight: 400; }
	.offtxt :global(svg) { width: 16px; height: 16px; flex: none; }
	.hold { margin: 10px 2px 0; }
	.soll { margin-top: 14px; display: grid; gap: 4px; }
	.sollh { margin: 0; display: flex; align-items: center; gap: 8px; font-size: var(--fs-lg); }
	.sollh :global(svg) { width: 18px; height: 18px; flex: none; color: var(--info-ink); }
	.solltx { margin: 0; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	/* Leichte Aktion als Textknopf in --primary-ink (N6, Korrektur B12); --info-ink nur in Hinweisen und Tipps */
	.tb { justify-self: start; padding: 0; text-align: left; }
	.lvl2 { margin-top: 20px; display: grid; gap: 4px; border-top: 1px solid var(--border); padding-top: 6px; }
	.l2tx { margin: 4px 0 8px; font-size: var(--fs-md); line-height: 1.4; color: var(--muted-foreground); }
	.l2list { margin: 4px 0 8px; padding-left: 18px; font-size: var(--fs-md); line-height: 1.4; display: grid; gap: 4px; }
	.pickhint { margin: 0; text-align: center; font-size: var(--fs-md); color: var(--muted-foreground); }
</style>
