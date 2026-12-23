<script>
	import { radioGroup } from '$lib/radioGroup.js';
	import Skeleton from '$lib/Skeleton.svelte';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { leaveGuard } from '$lib/leaveGuard.svelte.js';
	import ConfirmSheet from '$lib/ConfirmSheet.svelte';
	import { pb } from '$lib/pb';
	import { noConnection, reachedServer, failReason } from '$lib/safeSend';
	import {
		ACTIVITY_TYPES, INTENSITIES, ACTIVITY_LIMIT, activityLabel, intensityOf, activityMet, whoLine, WHO_WHY, metCodes, validateActivity,
		activityFromForm, activityToForm, newActivityForm, defaultStart, parseNumber, toLocalInput, recentTypes, countsForWho
	} from '$lib/activity';
	import { activityEnergy } from '$lib/energy';
	import { enqueueActivity, flushActivities, changePendingActivity, readActivityQueue, updateUploadedActivity } from '$lib/activityOutbox';
	import { FULL_TEXT } from '$lib/outbox';
	import { patchCachedActivity, cachedStatsData } from '$lib/stats';
	import { scheduleDelete, deleteWaitingActivity } from '$lib/deleteWait';
	import { passToast } from '$lib/toast.svelte.js';
	import { WORD_KEEP_EDITING } from '$lib/words';
	import { refreshPush } from '$lib/push';
	import { readProfile, profileValues } from '$lib/profile';
	import { ACTIVITY_ICONS } from '$lib/activityTypeIcons';
	import { fmtNum } from '$lib/chart';
	import PageHeader from '$lib/PageHeader.svelte';
	import ChoiceCard from '$lib/ChoiceCard.svelte';
	import Segment from '$lib/Segment.svelte';
	import Message from '$lib/Message.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import InfoButton from '$lib/InfoButton.svelte';

	// Sonstige Aktivität (außerhalb des Studios) erfassen (?neu), am Server ändern (?id=, nur online) oder wartend in der
	// Warteschlange ändern (?pending=). Konzept koerper-p4.md 3.1.1; `von=einheiten` führt zurück zur Liste.
	const profile = profileValues(readProfile());
	const INT_OPTS = INTENSITIES.map((i) => ({ key: i.key, label: i.label }));

	let mode = $state(null); // 'new' | 'server' | 'pending'
	let ref = $state('');
	let back = $state('/koerper');
	let form = $state(null);
	let original = $state(null);
	let loadError = $state('');
	let loadRetry = $state(false); // Ladefehler mit „Erneut versuchen“ (Netz, Server), sonst „Zurück“ (V14)
	let tried = $state(false);
	let saving = $state(false);
	let msg = $state(''); // Server- und Netzfehler; Feldfehler meldet `invalidMsg`
	let rejected = $state(false); // wartender Eintrag, den der Server abgewiesen hat
	let confirm = $state(false);
	let whoOpen = $state(false);
	let leaving = false;
	// Neuer Eintrag: Solange der Start nicht von Hand gesetzt ist, folgt er der Dauer (jetzt minus Dauer).
	let startTouched = false;
	const followDuration = () => {
		if (mode === 'new' && !startTouched) form.started = defaultStart(parseNumber(form.duration_min));
	};

	const errors = $derived(form ? validateActivity(form, Date.now()) : {});
	const dirty = $derived(!!form && JSON.stringify(form) !== JSON.stringify(original));
	const show = (k) => tried && errors[k];
	let hrLeft = $state(false);
	const showHr = $derived((tried || hrLeft) && !!errors.avg_hr);
	// Aus den Fehlern abgeleitet: Sind alle behoben, verschwindet auch die Meldung in der Leiste (keine Fehlerfarbe ohne Fehler).
	// Nennt die Felder (V16), in der Reihenfolge der Seite
	const FIELD_NAMES = { started: 'Datum und Startzeit', duration_min: 'Dauer', type: 'Art', km: 'Strecke', avg_hr: 'Ø Puls', intensity: 'Anstrengung', note: 'Notiz' };
	const invalidMsg = $derived(tried && Object.keys(errors).length ? `Bitte prüfen: ${Object.keys(FIELD_NAMES).filter((k) => errors[k]).map((k) => FIELD_NAMES[k]).join(', ')}.` : '');
	const minutes = $derived(form ? parseNumber(form.duration_min) : null);
	const energy = $derived(form && Number.isInteger(minutes) && minutes > 0 ? activityEnergy({ type: form.type, intensity: form.intensity, duration_min: minutes }, profile) : null);
	const met = $derived(form ? activityMet(form.type, form.intensity) : null);
	const anchor = $derived(form ? intensityOf(form.intensity)?.anchor : '');
	const nowInput = () => toLocalInput(new Date());
	const fk = (v) => Math.round(v).toLocaleString('de-AT');
	const fm = (v) => fmtNum(v, 1);
	const title = $derived(mode === 'new' ? 'Aktivität eintragen' : 'Aktivität bearbeiten');
	// L-V14: die drei zuletzt genutzten Arten vorn, neu die letzte vorgewählt mit Zusatz „zuletzt“
	let recent = $state([]);
	const typeList = $derived([...recent.map((k) => ACTIVITY_TYPES.find((t) => t.key === k)).filter(Boolean), ...ACTIVITY_TYPES.filter((t) => !recent.includes(t.key))]);

	// Verlassen mit Änderungen: Rückfrage als Sheet (R7, statt window.confirm)
	const guard = leaveGuard(() => dirty && !leaving);

	async function load() {
		const q = new URLSearchParams(location.search);
		// Segment „Einheiten“ in „Verlauf“ (V20 b); von Start über die erledigte Zeile des Tages zurück zu Start
		back = ['einheiten', 'verlauf'].includes(q.get('von')) ? '/verlauf?tab=einheiten' : q.get('von') === 'start' ? '/' : '/koerper';
		recent = recentTypes([...readActivityQueue(), ...(cachedStatsData().activities || [])]);
		if (q.has('neu')) {
			mode = 'new';
			form = { ...newActivityForm(), type: recent[0] || '' };
		} else if (q.get('pending')) {
			mode = 'pending';
			ref = q.get('pending');
			const it = readActivityQueue().find((x) => x.client_id === ref);
			if (!it) { loadError = 'Diese Aktivität wartet nicht mehr – sie ist inzwischen hochgeladen oder gelöscht.'; return; }
			form = activityToForm(it);
			rejected = !!it.error;
		} else if (q.get('id')) {
			mode = 'server';
			ref = q.get('id');
			try {
				form = activityToForm(await pb.collection('activities').getOne(ref));
			} catch (e) {
				loadRetry = e?.status !== 404;
				loadError = e?.status === 404 ? 'Diese Aktivität wurde gelöscht.'
					: noConnection(e) || !navigator.onLine ? 'Kein Netz – hochgeladene Aktivitäten lassen sich nur mit Netz öffnen. Mit Netz noch einmal versuchen.'
					: `Die Aktivität lädt gerade nicht. ${failReason(e)}`;
				return;
			}
		} else {
			// ohne Angabe: gleich eine neue eintragen statt eines technischen Fehlers (V14)
			mode = 'new';
			form = { ...newActivityForm(), type: recent[0] || '' };
		}
		original = structuredClone($state.snapshot(form));
	}

	async function showFirstError() {
		await tick();
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		document.querySelector('main [aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
	}

	const failText = (e) => (noConnection(e) || !navigator.onLine ? 'Keine Verbindung – nichts gespeichert. Mit Netz noch einmal versuchen.' : `Nicht gespeichert: ${failReason(e)}`);
	// Gespeichert: zählende Minuten an die Zielseite, dort nennt der Hinweis sie (wording.md, Sonstige Aktivität)
	const done = (state, f = null) => {
		leaving = true;
		const min = f && countsForWho(f) ? Math.round(Number(f.duration_min) || 0) : 0;
		const extra = min > 0 ? `&min=${min}${f.intensity === 'anstrengend' ? '&doppelt' : ''}` : '';
		goto(`${back}${back.includes('?') ? '&' : '?'}aktivitaet=${state}${extra}`);
	};

	// Server-Aktivität geändert (fields) bzw. gelöscht (null): lokale Stände nachziehen (offline zählen sonst bis zum
	// nächsten Abruf die alten Werte) und Mitteilungen neu planen (lokaler Wochenrückblick der iPhone-App).
	function serverChanged(fields) {
		patchCachedActivity(ref, fields);
		updateUploadedActivity(ref, fields);
		refreshPush().catch(() => {});
	}

	async function save() {
		tried = true;
		msg = '';
		if (Object.keys(errors).length) { await showFirstError(); return; }
		const fields = activityFromForm($state.snapshot(form));
		saving = true;
		try {
			if (mode === 'server') {
				try {
					await pb.collection('activities').update(ref, fields);
				} catch (e) {
					if (!reachedServer(e)) throw e; // ausgeführt, nur die Antwort kam nicht ganz an
				}
				serverChanged(fields);
				done('gespeichert', fields);
				return;
			}
			let id = ref;
			if (mode === 'pending') changePendingActivity(ref, () => fields);
			else id = enqueueActivity(fields);
			// Sofort hochladen, wenn Netz da ist; offline bleibt der Eintrag in der Warteschlange.
			await Promise.race([flushActivities().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
			const left = readActivityQueue().find((x) => x.client_id === id);
			if (!left) { done('gespeichert', fields); return; }
			if (!left.error) { done('wartet'); return; }
			// Vom Server abgewiesen: auf der Seite bleiben, jetzt als wartender Eintrag (erneutes Speichern ändert ihn,
			// statt einen zweiten anzulegen).
			mode = 'pending';
			ref = id;
			rejected = true;
			original = structuredClone($state.snapshot(form));
			history.replaceState(history.state, '', `${location.pathname}?pending=${encodeURIComponent(id)}${back === '/verlauf?tab=einheiten' ? '&von=einheiten' : back === '/' ? '&von=start' : ''}`);
			// ein Text statt drei: der Kasten oben sagt es, die Zeile über dem Knopf bleibt leer (Prüfung 23. 12. 2026, V-001)
			msg = '';
			scrollTo({ top: 0 });
		} catch (e) {
			msg = e?.code === 'full' ? FULL_TEXT : e?.message === 'busy' ? 'Wird gerade hochgeladen – gleich noch einmal speichern.' : e?.message === 'missing' ? 'Diese Aktivität ist inzwischen hochgeladen – bitte in der Liste neu öffnen.' : failText(e);
		} finally {
			saving = false;
		}
	}

	// Löschen mit Rückgängig (L-W05, G03 A): erst nach 5 s am Server, bis dahin in keiner Liste
	function remove() {
		msg = '';
		try {
			const undo = mode === 'server' ? scheduleDelete('activity', ref) : deleteWaitingActivity(ref);
			confirm = false;
			passToast('Aktivität gelöscht.', undo);
			leaving = true;
			goto(back);
		} catch (e) {
			confirm = false;
			msg = e?.code === 'full' ? FULL_TEXT : e?.message === 'busy' ? 'Wird gerade hochgeladen – gleich noch einmal versuchen.' : e?.message === 'missing' ? 'Diese Aktivität ist inzwischen hochgeladen – bitte in der Liste neu öffnen.' : failText(e).replace('nichts gespeichert', 'nichts gelöscht');
		}
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		load();
	});
</script>

<main>
	<PageHeader {title} {back} backLabel="Zurück" sub={mode === 'pending' && form && !rejected ? 'noch nicht hochgeladen' : undefined} />

	{#if loadError}
		<Message kind="error" box text={loadError} class="loaderr" />
		{#if loadRetry}<button class="secondary loadact" onclick={() => { loadError = ''; load(); }}>Erneut versuchen</button>{:else}<a class="tl-textbtn loadact" href={back}>Zurück</a>{/if}
	{:else if !form}
		<Skeleton kind="form" rows={4} label="Aktivität wird geladen …" testid="form-skeleton" class="fskel" />
	{:else}
		{#if rejected}<Message kind="error" box class="loaderr" text="Der Server hat diese Aktivität nicht angenommen. Angaben prüfen und erneut hochladen, oder die Aktivität löschen." />{/if}
		<section class="card fields" data-unsaved={dirty ? '' : undefined}>
			<div class="field">
				<span id="atype-label">Art</span>
				<div class="types" role="radiogroup" use:radioGroup aria-labelledby="atype-label" aria-invalid={show('type') ? 'true' : undefined}>
					{#each typeList as t (t.key)}
						{@const Icon = ACTIVITY_ICONS[t.key]}
						<ChoiceCard class="atype" title={t.label} checked={form.type === t.key} onclick={() => (form.type = t.key)}>
							{#snippet lead()}<Icon class="aico" aria-hidden="true" />{/snippet}
							{#if mode === 'new' && t.key === recent[0]}<small class="alast">zuletzt</small>{/if}
						</ChoiceCard>
					{/each}
				</div>
				{#if show('type')}<small class="err">{errors.type}</small>{/if}
			</div>

			<label>Datum und Startzeit
				<input type="datetime-local" max={nowInput()} bind:value={form.started} oninput={() => (startTouched = true)} aria-invalid={show('started') ? 'true' : undefined} />
				{#if show('started')}<small class="err">{errors.started}</small>{/if}
			</label>
			<div class="two">
				<label>Dauer (Minuten)
					<input inputmode="numeric" bind:value={form.duration_min} oninput={followDuration} aria-invalid={show('duration_min') ? 'true' : undefined} />
				</label>
				<label>Strecke (km)
					<input inputmode="decimal" bind:value={form.km} placeholder="optional" aria-invalid={show('km') ? 'true' : undefined} />
				</label>
			</div>
			{#if show('duration_min')}<small class="err">{errors.duration_min}</small>{/if}
			{#if show('km')}<small class="err">{errors.km}</small>{/if}
			<!-- L-E40: Ø Puls von der Uhr, optional; geprüft wie in der Einheit (30–230 /min) beim Verlassen und beim Speichern -->
			<div class="two">
				<label>Ø Puls (/min)
					<input inputmode="numeric" bind:value={form.avg_hr} placeholder="optional" onblur={() => (hrLeft = true)} aria-invalid={showHr ? 'true' : undefined} />
				</label>
			</div>
			{#if showHr}<small class="err">{errors.avg_hr}</small>{/if}

			<div class="field">
				<span id="aint-label">Anstrengung</span>
				<Segment class="aint" options={INT_OPTS} bind:value={form.intensity} labelledby="aint-label" />
				{#if anchor}<small class="anchor">{anchor}</small>{/if}
			</div>

			{#if form.type}
				<div class="calc">
					<div class="whorow"><Message kind="neutral" text={whoLine(form)} /><InfoButton label="Warum: Ausdauer" controls="who-why" bind:open={whoOpen} /></div>
					{#if whoOpen}<div class="tl-bubble" id="who-why">{WHO_WHY}</div>{/if}
					{#if energy}
						<p class="kcal"><b>ca. {fk(energy.low)}–{fk(energy.high)}&nbsp;kcal</b> aktiv</p>
					{:else if met}
						<p class="kcal mute">Für kcal fehlt das Körperprofil (Geschlecht, Geburtsjahr, Gewicht).</p>
						<a class="tl-textbtn proflink" href="/einstellungen#koerperprofil">Körperprofil ausfüllen</a>
					{:else}
						<p class="kcal mute">Für „Sonstiges“ rechnet die App keine kcal.</p>
					{/if}
				</div>
			{/if}

			<label>Notiz
				<textarea rows="2" maxlength={ACTIVITY_LIMIT.note} bind:value={form.note} placeholder="optional" aria-invalid={show('note') ? 'true' : undefined}></textarea>
				{#if show('note')}<small class="err">{errors.note}</small>{/if}
			</label>
		</section>

		<Disclosure class="info" summary="Wie wird gerechnet?" style="--dc-size: var(--fs-base)">
			<ul class="method">
				<li><b>150&nbsp;min (WHO):</b> Bewegung zählt ab mittlerer Intensität – nach der WHO ab dem Dreifachen des Ruheumsatzes (3 MET) bzw. ab etwa 5 von 10 auf der Anstrengungsskala; auch kurze Abschnitte zählen. „Gehen leicht“ liegt darunter, bei „Sonstiges“ zählt deine Einschätzung ab „mittel“. Anstrengende Minuten zählen doppelt: 75&nbsp;min anstrengend entsprechen nach der WHO 150&nbsp;min in mittlerem Tempo.</li>
				<li><b>Aktive kcal</b> = MET-Wert × Gewicht × Dauer minus dein Grundumsatz in dieser Zeit (Schofield, FAO/WHO/UNU 2004), als Bereich. MET-Werte: 2024 Adult Compendium.{#if met}{' '}Hier: {activityLabel(form.type)} {intensityOf(form.intensity)?.label}, {metCodes(met.codes)}, {met.low === met.high ? fm(met.met) : `${fm(met.low)}–${fm(met.high)}`} MET.{/if} Die Strecke geht nicht ein.</li>
				<li>Die Zuordnung der Stufen zu den Einträgen des Compendium ist von der App festgelegt.</li>
				<li>Die Minuten ab mittlerer Anstrengung zählen zur Ausdauer und damit auch zum Soll (WHO-Richtwert 150&nbsp;min); „Sonstiges“ ab „mittel“.</li>
			</ul>
			<p class="mute src">Quellen: WHO 2020 (Bull et al., Br J Sports Med 2020); 2024 Adult Compendium of Physical Activities (pacompendium.com).</p>
		</Disclosure>

		{#if mode !== 'new'}
			<button class="danger-out" onclick={() => (confirm = true)}>Aktivität löschen</button>
		{/if}

		<div class="savebar">
			{#if msg || invalidMsg}<p class="msg" role="alert">{msg || invalidMsg}</p>{/if}
			<button class="primary" disabled={saving || (mode !== 'new' && !dirty && !rejected)} onclick={save}>{saving ? 'Speichert …' : mode === 'new' ? 'Aktivität speichern' : dirty ? 'Änderungen speichern' : rejected ? 'Erneut hochladen' : 'Keine Änderungen'}</button>
		</div>
	{/if}
</main>

<ConfirmSheet open={confirm} onclose={() => (confirm = false)} title="Aktivität löschen?" text="Die Aktivität wird gelöscht. Danach kannst du es noch kurz rückgängig machen." confirmLabel="Aktivität löschen" busy={saving} onconfirm={remove} class="delsheet" />
<ConfirmSheet open={guard.open} cancelLabel={WORD_KEEP_EDITING} confirmLabel={mode === 'new' ? 'Eingaben verwerfen' : 'Änderungen verwerfen'} title={mode === 'new' ? 'Eingaben verwerfen?' : 'Änderungen verwerfen?'} text={mode === 'new' ? 'Die Aktivität ist noch nicht gespeichert.' : 'Deine Änderungen an der Aktivität sind noch nicht gespeichert.'} onconfirm={guard.confirm} onclose={guard.close} />

<style>
	:global(.loaderr) { margin-top: 20px; }
	.loadact { margin-top: 10px; }
	.fields { display: grid; gap: 16px; margin-top: 18px; }
	label, .field { display: grid; gap: 6px; font-size: var(--fs-base); min-width: 0; }
	label input, label textarea { width: 100%; min-width: 0; }
	.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
	.err { color: var(--destructive-ink); font-size: var(--fs-sm); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.types[aria-invalid='true'] { border: 0; }
	.types[aria-invalid='true'] :global(.atype) { border-color: var(--destructive); }
	.types { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	/* Kachel: Icon über dem Namen, Auswahlmarke oben rechts; Namen ohne Trennung im Wort */
	.types :global(.atype) { flex-direction: column; justify-content: center; gap: 6px; min-height: 76px; padding: 10px 4px 8px; text-align: center; }
	.types :global(.atype[aria-checked='true']) { padding: 9px 3px 7px; }
	.types :global(.atype .tl-choice-body) { flex: none; }
	.types :global(.atype .tl-choice-body > b) { font-size: var(--fs-md); overflow-wrap: normal; }
	.types :global(.atype .tl-choice-mark) { position: absolute; top: 5px; right: 5px; width: 18px; height: 18px; }
	.types :global(.atype .tl-choice-mark svg) { width: 18px; height: 18px; }
	.types :global(.aico) { width: 24px; height: 24px; color: var(--icon); }
	.anchor { font-size: var(--fs-sm); color: var(--muted-foreground); }
	.alast { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.calc { display: grid; gap: 6px; }
	.whorow { display: flex; align-items: center; gap: 4px; }
	.whorow > :global(:first-child) { flex: 1; min-width: 0; }
	.kcal { margin: 0; font-size: var(--fs-base); }
	.kcal.mute { font-size: var(--fs-md); }
	/* eigene Zeile mit 44 px Trefferfläche wie `.alllink` im Körper-Tab, Farbe aus dem Akzent statt Browser-Blau */
	.proflink { width: fit-content; }
	.proflink:visited { color: var(--primary-ink); }
	/* Intensität: ungleiche Breiten, damit „anstrengend“ auch bei 360 px mit Abstand im Feld steht */
	.field :global(.tl-seg.aint) { grid-template-columns: repeat(3, auto); }
	main > :global(details.info) { margin-top: 20px; }
	.method { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.method b { color: var(--foreground); }
	.src { font-size: var(--fs-sm); margin: 8px 0 0; }
	.danger-out { width: 100%; margin-top: 28px; }
	.savebar {
		position: sticky; bottom: 0; margin: 20px calc(-1 * max(4vw, 16px)) 0; padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--background) 90%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-top: 1px solid var(--border);
		display: grid; gap: 8px;
	}
	.savebar button { min-height: var(--btn-height); font-size: var(--fs-xl); }
	.savebar button:disabled { background: var(--muted); color: var(--muted-foreground); opacity: 1; }
	.msg { margin: 0; font-size: var(--fs-md); color: var(--destructive-ink); }
	:global(.delsheet) p { margin: 0 0 6px; }
	:global(.delsheet) button { min-height: var(--btn-height); font-size: var(--fs-xl); }
</style>
