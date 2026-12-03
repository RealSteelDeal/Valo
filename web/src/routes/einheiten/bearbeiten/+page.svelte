<script>
	import { onMount } from 'svelte';
	import { goto, beforeNavigate } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog } from '$lib/data';
	import { readOutbox, changePending, flush } from '$lib/outbox';
	import { serverToForm, pendingToForm, validate, buildChanges, saveServer, applyToPending, volumeOf, formExercise, emptySet, CARDIO_TYPES, cardioType, setCardioType } from '$lib/edit';
	import { recentKeys } from '$lib/exercises';
	import { cachedStatsData, buildEntries } from '$lib/stats';
	import ExercisePicker from '$lib/ExercisePicker.svelte';
	import { cancelPush, scheduleUploadCheck, uploadRef, refreshPush } from '$lib/push';
	import { ACTIVITIES, activityLabel, activityFields, DETAIL_LABELS } from '$lib/cardio';
	import { rpeLabel } from '$lib/metrics';
	import { sessionEnergy } from '$lib/energy';
	import { hrZones, seenMax, zoneMinutes } from '$lib/hr';
	import { readProfile, profileValues } from '$lib/profile';
	const profile = profileValues(readProfile());
	const zones = hrZones(profile, seenMax());
	let hrInfo = $state(null);
	const hrOf = (x) => (x?.hr_avg ? { avg: x.hr_avg, max: x.hr_max, zones: zoneMinutes(x.hr_series, zones) } : null);
	const energy = $derived(form && valid ? sessionEnergy({ kind: form.kind, duration_min: Number(form.duration_min), cardio: form.cardio.map((c) => ({ ...c, minutes: Number(String(c.minutes).replace(',', '.')) })) }, profile) : null);
	const fk = (v) => Math.round(v).toLocaleString('de-AT');

	const deviceOptions = (current) => [['', '–'], ...ACTIVITIES.map((a) => [a.key, a.label]), ...(current && !ACTIVITIES.some((a) => a.key === current) ? [[current, activityLabel(current)]] : [])];

	let catalog = $state(null);
	let mode = $state(null); // 'server' | 'pending'
	let ref = $state('');
	let form = $state(null);
	let original = $state(null);
	let loadError = $state('');
	let saving = $state(false);
	let msg = $state('');
	let tried = $state(false);
	let confirm = $state(false);
	let leaving = false;

	const errors = $derived(form ? validate(form) : {});
	const valid = $derived(!Object.keys(errors).length);
	const dirty = $derived(!!form && JSON.stringify(form) !== JSON.stringify(original));
	let picking = $state(false);
	let recent = $state([]);
	const show = (k) => (tried || form) && errors[k];


	beforeNavigate(({ cancel, type }) => {
		if (!dirty || leaving) return;
		if (type === 'leave' || !window.confirm('Änderungen verwerfen?')) cancel();
	});

	async function load() {
		const q = new URLSearchParams(location.search);
		catalog = await loadCatalog();
		if (q.get('pending')) {
			ref = q.get('pending');
			const entry = readOutbox().find((o) => o.client_id === ref);
			if (!entry) { loadError = 'Diese Einheit wurde inzwischen hochgeladen oder gelöscht.'; return; }
			mode = 'pending';
			form = pendingToForm(entry, catalog);
			hrInfo = hrOf(entry.session);
		} else {
			ref = q.get('id') || '';
			try {
				const filter = pb.filter('session = {:id}', { id: ref });
				const [session, sets, cardio] = await Promise.all([
					pb.collection('sessions').getOne(ref),
					pb.collection('set_logs').getFullList({ filter, sort: 'set_no' }),
					pb.collection('cardio_logs').getFullList({ filter })
				]);
				mode = 'server';
				hrInfo = hrOf(session);
				form = serverToForm({ session, sets: sets.filter((s) => s.session === ref), cardio: cardio.filter((c) => c.session === ref) }, catalog);
			} catch (e) {
				loadError = e?.status === 404 ? 'Diese Einheit gibt es nicht mehr.' : 'Laden fehlgeschlagen – bearbeiten geht nur mit Netz.';
				return;
			}
		}
		original = structuredClone($state.snapshot(form));
	}

	function addSet(ex) {
		const last = ex.sets.at(-1);
		ex.sets.push({ ...emptySet(ex.tracking, last), id: null });
	}
	function openPicker() {
		try { recent = recentKeys(buildEntries(cachedStatsData(), readOutbox(), catalog)); } catch { recent = []; }
		picking = true;
	}
	function addExercises(keys) {
		for (const key of keys) {
			const ex = catalog.exercises.find((x) => x.key === key);
			if (!ex || form.exercises.some((x) => x.key === key)) continue;
			form.exercises.push(formExercise(ex));
			const added = form.exercises.at(-1); // erst nach dem Einfügen lesen (Proxy)
			added.sets.push(emptySet(added.tracking));
		}
		picking = false;
	}
	function removeSet(i, j) {
		form.exercises[i].sets.splice(j, 1);
		if (!form.exercises[i].sets.length) form.exercises.splice(i, 1);
	}
	const addCardio = () => form.cardio.push({ id: null, role: 'main', phase: 'ausdauer', device: '', minutes: '', speed_kmh: '', incline_pct: '', watts: '', avg_hr: '' });

	function fail(e) {
		const m = e?.message || '';
		msg = m === 'busy' ? 'Wird gerade hochgeladen – in ein paar Sekunden nochmal versuchen.'
			: e?.status === 0 || e?.isAbort || !navigator.onLine ? 'Keine Verbindung – nichts gespeichert. Mit Netz nochmal versuchen.'
			: `Nicht gespeichert: ${e?.response?.message || m || 'unbekannter Fehler'}`;
	}

	async function save() {
		tried = true;
		msg = '';
		if (!valid) { msg = 'Bitte die markierten Felder prüfen.'; return; }
		saving = true;
		try {
			const f = $state.snapshot(form);
			if (mode === 'server') {
				const exIdByKey = Object.fromEntries(catalog.exercises.map((e) => [e.key, e.id]));
				await saveServer(buildChanges(ref, original, f, exIdByKey));
			} else {
				const before = readOutbox().find((o) => o.client_id === ref)?.session.started;
				changePending(ref, (entry) => applyToPending(entry, f));
				const after = readOutbox().find((o) => o.client_id === ref)?.session.started;
				if (before && after !== before) {
					cancelPush(uploadRef(before));
					scheduleUploadCheck(after);
				}
				flush();
			}
			leaving = true;
			refreshPush();
			goto('/einheiten/?gespeichert');
		} catch (e) {
			fail(e);
		}
		saving = false;
	}

	async function remove() {
		saving = true;
		msg = '';
		try {
			if (mode === 'server') await pb.collection('sessions').delete(ref);
			else {
				const started = readOutbox().find((o) => o.client_id === ref)?.session.started;
				changePending(ref, null);
				if (started) cancelPush(uploadRef(started));
			}
			confirm = false;
			leaving = true;
			refreshPush();
			goto('/einheiten/?geloescht');
		} catch (e) {
			confirm = false;
			fail(e);
		}
		saving = false;
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		load();
	});
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import BottomSheet from '$lib/BottomSheet.svelte';
</script>

<main>
	<header>
		<a class="back" href="/einheiten/" aria-label="Zurück zur Liste"><ChevronLeft /></a>
		<div>
			<h1>Einheit bearbeiten</h1>
			{#if form}<p class="mute sub">{form.tplName}{mode === 'pending' ? ' · noch nicht hochgeladen' : ''}</p>{/if}
		</div>
	</header>

	{#if loadError}
		<p class="card errbox" role="alert">{loadError}</p>
	{:else if !form}
		<p class="mute">Wird geladen …</p>
	{:else}
		<section class="card fields">
			<label>Datum und Uhrzeit
				<input type="datetime-local" bind:value={form.started} aria-invalid={!!show('started')} />
				{#if show('started')}<small class="err">{errors.started}</small>{/if}
			</label>
			<label>Dauer (Minuten)
				<input inputmode="numeric" bind:value={form.duration_min} aria-invalid={!!show('duration_min')} />
				{#if show('duration_min')}<small class="err">{errors.duration_min}</small>{/if}
			</label>
			<label class="shoulder">
				<span class="row2"><span>Schulter</span><b>{form.shoulder}<small>{' / 10'}</small></b></span>
				<input type="range" min="0" max="10" step="1" bind:value={form.shoulder} />
			</label>
			<div class="field">
				<span class="row2"><span>Anstrengung</span><b class="rv">{form.rpe ? `${form.rpe} · ${rpeLabel(form.rpe)}` : '–'}</b></span>
				<div class="rpegrid" role="radiogroup" aria-label="Anstrengung">
					{#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as v (v)}
						<button role="radio" aria-checked={form.rpe === v} aria-pressed={form.rpe === v} aria-label="{v} – {rpeLabel(v)}" onclick={() => (form.rpe = form.rpe === v ? 0 : v)}>{v}</button>
					{/each}
				</div>
			</div>
			<label>Notiz <textarea rows="2" maxlength="1000" bind:value={form.note}></textarea></label>
		</section>

		{#if form.exercises.length || form.kind === 'kraft'}
			<h2 class="sec">Sätze <span class="vol">{Number.isFinite(volumeOf(form)) ? `${volumeOf(form).toLocaleString('de-AT')} kg Volumen` : 'Volumen –'}</span></h2>
			{#each form.exercises as ex, i (ex.key)}
				<section class="card ex">
					<h3>{ex.name}</h3>
					{#each ex.sets as s, j (j)}
						<div class="set" class:timed={ex.tracking === 'time'}>
							<span class="no">Satz {j + 1}</span>
							{#if ex.tracking === 'time'}
								<input inputmode="numeric" bind:value={s.seconds} aria-label="Sekunden {ex.name} Satz {j + 1}" aria-invalid={!!show(`sec.${i}.${j}`)} />
								<span class="unit">s +</span>
								<input inputmode="decimal" bind:value={s.kg} aria-label="Zusatzgewicht {ex.name} Satz {j + 1}" aria-invalid={!!show(`kg.${i}.${j}`)} />
								<span class="unit">kg</span>
							{:else if ex.tracking === 'bodyweight'}
								<input class="wide" inputmode="numeric" bind:value={s.reps} aria-label="Wiederholungen {ex.name} Satz {j + 1}" aria-invalid={!!show(`reps.${i}.${j}`)} />
								<span class="unit">Wdh</span>
							{:else}
								<input inputmode="decimal" bind:value={s.kg} aria-label="{ex.tracking === 'assisted' ? 'Gegengewicht' : 'Gewicht'} {ex.name} Satz {j + 1}" aria-invalid={!!show(`kg.${i}.${j}`)} />
								<span class="unit">kg ×</span>
								<input inputmode="numeric" bind:value={s.reps} aria-label="Wiederholungen {ex.name} Satz {j + 1}" aria-invalid={!!show(`reps.${i}.${j}`)} />
							{/if}
							<button class="rm" aria-label="Satz {j + 1} {ex.name} löschen" onclick={() => removeSet(i, j)}><X /></button>
						</div>
					{/each}
					<button class="add" onclick={() => addSet(ex)}><Plus aria-hidden="true" />Satz</button>
				</section>
			{/each}
			<button class="add addex" onclick={openPicker}><Plus aria-hidden="true" />Übung hinzufügen</button>
		{/if}

		<h2 class="sec">Ausdauer</h2>
		<section class="card ex">
			{#each form.cardio as c, i (i)}
				{@const type = cardioType(c)}
				<div class="cardio">
					<div class="seg seg4" role="radiogroup" aria-label="Art Eintrag {i + 1}">
						{#each CARDIO_TYPES as t (t.key)}
							<button role="radio" aria-checked={type === t.key} aria-pressed={type === t.key} onclick={() => setCardioType(c, t.key)}>{t.label}</button>
						{/each}
					</div>
					<button class="rm" aria-label="Ausdauer-Eintrag {i + 1} löschen" onclick={() => form.cardio.splice(i, 1)}><X /></button>
					<select bind:value={c.device} aria-label="Aktivität Eintrag {i + 1}">
						{#each deviceOptions(c.device) as [v, l] (v)}<option value={v}>{l}</option>{/each}
					</select>
					<label class="min"><input inputmode="decimal" bind:value={c.minutes} aria-label="Minuten Eintrag {i + 1}" aria-invalid={!!show(`minutes.${i}`)} />min</label>
					<div class="details">
						{#each [...activityFields(c.device), 'avg_hr'] as f (f)}
							<label>{DETAIL_LABELS[f]}<input inputmode="decimal" bind:value={c[f]} aria-label="{DETAIL_LABELS[f]} Eintrag {i + 1}" placeholder="–" /></label>
						{/each}
					</div>
				</div>
			{:else}
				<p class="mute none">Kein Ausdauer-Eintrag.</p>
			{/each}
			<button class="add" onclick={addCardio}><Plus aria-hidden="true" />Ausdauer-Eintrag</button>
		</section>

		{#if hrInfo}
			<h2 class="sec">Puls</h2>
			<section class="card hrinfo">
				<p class="big"><b>Ø {hrInfo.avg} · max {hrInfo.max} /min</b>{#if zones}<small>Zone 2 ({zones.z2[0]}–{zones.z2[1]}): {hrInfo.zones.z2} min · darüber {hrInfo.zones.above} min · darunter {hrInfo.zones.below} min</small>{/if}</p>
				<p class="mute src">Vom Pulsgurt aufgezeichnet, nicht änderbar.</p>
			</section>
		{/if}

		<h2 class="sec">Energie</h2>
		<section class="card energy">
			{#if energy && !energy.parts.length}
				<p class="mute">Trag die Dauer ein, dann rechnet die App die Kalorien.</p>
			{:else if energy}
				<p class="big"><b>≈ {fk(energy.active)} kcal aktiv</b><small>Bereich {fk(energy.low)}–{fk(energy.high)} kcal · brutto inkl. Grundumsatz ≈ {fk(energy.gross)} kcal</small></p>
				<ul class="eparts">
					{#each energy.parts as p, i (i)}
						<li><span>{p.label} · {fk(p.minutes)} min · {String(p.met).replace('.', ',')} MET{p.low !== p.high ? ` (${String(p.low).replace('.', ',')}–${String(p.high).replace('.', ',')})` : ''}</span><b>{fk(p.active)} kcal</b></li>
					{/each}
				</ul>
				<p class="mute src">MET-Werte: 2024 Adult Compendium (Codes {[...new Set(energy.parts.flatMap((p) => p.codes))].join(', ')}). Grundumsatz: Schofield (FAO/WHO/UNU 2004).</p>
			{:else}
				<p class="mute">Für Kalorien fehlt noch dein Körperprofil (Geschlecht, Geburtsjahr, Gewicht).</p>
				<a class="btn" href="/einstellungen">Körperprofil ausfüllen</a>
			{/if}
		</section>

		<button class="danger-out" onclick={() => (confirm = true)}>Einheit löschen</button>

		<div class="savebar">
			{#if msg}<p class="msg" role="alert">{msg}</p>{/if}
			<button class="primary" disabled={saving || !dirty} onclick={save}>{saving ? 'Speichert …' : dirty ? 'Änderungen speichern' : 'Keine Änderungen'}</button>
		</div>
	{/if}
</main>

{#if catalog && form}
	<ExercisePicker
		open={picking}
		mode="add"
		exercises={catalog.exercises}
		uid={pb.authStore.record?.id || ''}
		{recent}
		kind="kraft"
		exclude={form.exercises.map((x) => x.key)}
		oncreated={async () => { catalog = await loadCatalog(); }}
		onpick={(keys) => addExercises(keys)}
		onclose={() => (picking = false)}
	/>
{/if}

<BottomSheet open={confirm} onclose={() => (confirm = false)} title="Einheit löschen?" class="delsheet">
		<p>Die Einheit mit allen Sätzen und Ausdauer-Einträgen wird gelöscht. Das lässt sich nicht rückgängig machen.</p>
		<button class="danger" disabled={saving} onclick={remove}>Ja, löschen</button>
		<button onclick={() => (confirm = false)}>Abbrechen</button>
</BottomSheet>

<style>
	header { display: flex; align-items: center; gap: 12px; }
	header h1 { font-size: 30px; }
	.sub { margin: 2px 0 0; }
	.errbox { margin-top: 20px; }
	.fields { display: grid; gap: 14px; margin-top: 18px; }
	label, .field { display: grid; gap: 6px; font-size: 15px; }
	label input, label textarea { width: 100%; }
	.err { color: var(--destructive); font-size: 13px; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px; background: var(--soft); border-radius: 12px; }
	.seg button { border: 0; background: transparent; min-height: 44px; font-size: 15px; }
	.seg button[aria-pressed='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.row2 { display: flex; justify-content: space-between; align-items: baseline; }
	.row2 b { font: 700 28px/1 var(--disp); }
	.row2 small { font: 500 14px var(--font-sans); color: var(--mute); }
	.rv { font: 600 15px var(--font-sans) !important; }
	.rpegrid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
	.rpegrid button { min-height: 44px; padding: 0; font: 700 18px var(--disp); }
	.rpegrid button[aria-pressed='true'] { background: var(--acc); border-color: var(--acc); color: #fff; }
	.shoulder input { accent-color: var(--acc); padding: 0; height: 44px; border: 0; background: transparent; }
	.sec { font: 600 13px var(--font-sans); text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 26px 0 8px; display: flex; justify-content: space-between; }
	.vol { text-transform: none; letter-spacing: 0; }
	.ex { margin-top: 10px; display: grid; gap: 8px; }
	.ex h3 { margin: 0 0 2px; font-size: 17px; }
	.set { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto minmax(0, 1fr) 44px; gap: 6px; align-items: center; }
	.set input { width: 100%; text-align: center; font-weight: 600; }
	.no { font-size: 14px; color: var(--mute); }
	.unit { font-size: 14px; color: var(--mute); }
	.rm { width: 44px; padding: 0; background: transparent; color: var(--mute); }
	.rm :global(svg) { width: 20px; height: 20px; }
	.add { background: transparent; border-style: dashed; gap: 6px; }
	.add :global(svg) { width: 18px; height: 18px; }
	.addex { margin-top: 12px; width: 100%; }
	.set input.wide { grid-column: 2 / 4; }
	.set.timed { grid-template-columns: 48px minmax(0, 1fr) auto minmax(0, 1fr) auto 44px; }
	.cardio { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; gap: 8px; align-items: center; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
	.cardio .seg { grid-column: 1 / 3; }
	.seg4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	.seg4 button { font-size: 13px; padding: 0 2px; white-space: normal; line-height: 1.15; }
	.cardio select { width: 100%; }
	.min { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--mute); grid-column: 2 / 4; }
	.min input { width: 100%; text-align: center; font-weight: 600; }
	.details { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
	.details label { display: grid; gap: 4px; font-size: 13px; color: var(--mute); }
	.details input { width: 100%; text-align: center; font-weight: 600; color: var(--ink); }
	.none { margin: 4px 0; }
	.energy, .hrinfo { margin-top: 10px; display: grid; gap: 8px; }
	.energy .big, .hrinfo .big { margin: 0; display: grid; }
	.energy .big b, .hrinfo .big b { font-size: 20px; }
	.energy .big small, .hrinfo .big small, .src { font-size: 13px; color: var(--mute); }
	.eparts { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 14px; }
	.eparts li { display: flex; justify-content: space-between; gap: 10px; }
	.src { margin: 0; }
	.danger-out { width: 100%; margin-top: 28px; color: var(--destructive); background: transparent; }
	.savebar {
		position: sticky; bottom: 0; margin: 20px calc(-1 * max(4vw, 16px)) 0; padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-top: 1px solid var(--line);
		display: grid; gap: 8px;
	}
	.savebar button { min-height: 52px; font-size: 17px; }
	.savebar button:disabled { background: var(--soft); color: var(--mute); opacity: 1; }
	.msg { margin: 0; font-size: 14px; color: var(--destructive); }
	:global(.delsheet) p { margin: 0 0 6px; }
	:global(.delsheet) button { min-height: 52px; font-size: 17px; }
	.danger { background: var(--destructive); border: 0; color: #fff; }
</style>
