<script>
	import OkText from '$lib/OkText.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/pb';
	import { loadCatalog, cachedCatalog, planTemplates, baseKey } from '$lib/data';
	import { toForm, validatePlan, moveItem, savePlan, resetPlan, GROUPS } from '$lib/planEdit';

	let catalog = $state(cachedCatalog());
	let pick = $state('');
	let form = $state(null);
	let original = $state('');
	let saving = $state(false);
	let msg = $state('');
	let tried = $state(false);
	let addTo = $state({});

	const plan = $derived(planTemplates(catalog.templates));
	const tpl = $derived(plan.find((t) => baseKey(t.key) === pick) || plan[0]);
	const exByKey = $derived(Object.fromEntries(catalog.exercises.map((e) => [e.key, e])));
	const err = $derived(form ? validatePlan(form, catalog.exercises) : {});
	const dirty = $derived(!!form && JSON.stringify(form) !== original);
	const show = (k) => (tried ? err[k] : '');
	const optionsFor = (kind) => catalog.exercises.filter((e) => (kind === 'sets' ? e.kind === 'kraft' : kind === 'check' ? e.kind === 'schulter' : e.kind === 'cardio'));
	const blockKind = (b) => (b.items.some((i) => i.kind === 'sets') ? 'sets' : b.items.every((i) => i.kind === 'check') && b.items.length ? 'check' : b.items[0]?.kind || 'sets');

	function edit(t) {
		pick = baseKey(t.key);
		form = toForm(t, catalog.exercises);
		original = JSON.stringify(form);
		tried = false;
		msg = '';
		history.replaceState(history.state, '', `/plan?v=${pick}`);
	}
	function choose(t) {
		if (dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
		edit(t);
	}

	function move(b, i, dir) { b.items = moveItem(b.items, i, dir); }
	function remove(b, i) { b.items = b.items.filter((_, j) => j !== i); }
	function add(bi) {
		const b = form.blocks[bi];
		const key = addTo[bi];
		if (!key) return;
		const kind = exByKey[key]?.kind === 'kraft' ? 'sets' : 'check';
		const last = b.items.filter((i) => i.kind === kind).at(-1);
		b.items = [...b.items, { kind, exercise: key, group: '', sets: last?.sets ?? (kind === 'sets' ? 'phase' : '1'), reps: last?.reps ?? (kind === 'sets' ? '12–15' : '15'), rest: kind === 'sets' ? '60' : '0', seconds: '' }];
		addTo[bi] = '';
	}

	async function save() {
		tried = true;
		msg = '';
		if (Object.keys(err).length) { msg = 'Bitte die markierten Felder prüfen.'; return; }
		saving = true;
		try {
			await savePlan(tpl, $state.snapshot(form));
			catalog = await loadCatalog();
			const fresh = planTemplates(catalog.templates).find((t) => baseKey(t.key) === pick);
			if (fresh) edit(fresh);
			msg = 'Gespeichert – gilt ab der nächsten Einheit.';
		} catch (e) {
			msg = e?.status === 0 ? 'Kein Netz – Speichern geht nur online.' : `Nicht gespeichert: ${e?.response?.message || e?.message || 'Fehler'}`;
		}
		saving = false;
	}
	async function reset() {
		if (!confirm('Eigene Anpassungen löschen und wieder den Standardplan verwenden?')) return;
		saving = true;
		try {
			await resetPlan(tpl);
			catalog = await loadCatalog();
			edit(planTemplates(catalog.templates).find((t) => baseKey(t.key) === pick));
			msg = 'Zurückgesetzt auf den Standardplan.';
		} catch {
			msg = 'Kein Netz – Zurücksetzen geht nur online.';
		}
		saving = false;
	}

	onMount(() => {
		if (!pb.authStore.isValid) { goto('/'); return; }
		pick = new URLSearchParams(location.search).get('v') || '';
		const start = () => { const t = plan.find((x) => baseKey(x.key) === pick) || plan[0]; if (t) edit(t); };
		start();
		loadCatalog().then((c) => { catalog = c; if (!dirty) start(); });
		const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
		addEventListener('beforeunload', warn);
		return () => removeEventListener('beforeunload', warn);
	});
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import X from '@lucide/svelte/icons/x';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
</script>

<main>
	<header>
		<a class="back" href="/einstellungen" aria-label="Zurück zu den Einstellungen"><ChevronLeft /></a>
		<div><h1>Plan anpassen</h1><p class="mute sub">Übungen, Sätze, Wiederholungen, Pausen</p></div>
	</header>

	{#if plan.length > 1}
		<div class="seg" role="tablist" aria-label="Vorlage">
			{#each plan as t (t.id)}
				<button role="tab" aria-selected={baseKey(t.key) === baseKey(tpl?.key || '')} onclick={() => choose(t)}>{t.name}</button>
			{/each}
		</div>
	{/if}

	{#if form && tpl}
		<p class="mute status">{tpl.user ? 'Eigener Plan (angepasst).' : 'Standardplan – beim Speichern entsteht deine eigene Version.'}</p>

		<label class="field">Name <input bind:value={form.name} aria-invalid={!!show('name')} />{#if show('name')}<small class="perr">{show('name')}</small>{/if}</label>

		{#if form.phases.length}
			<h2 class="sec">Phasen</h2>
			<section class="card phases">
				{#each form.phases as p, pi (p.key)}
					<div class="phase">
						<b>{p.label}</b>
						<label>Sätze <input inputmode="numeric" bind:value={p.sets} aria-label="Sätze {p.label}" aria-invalid={!!show(`phases.${pi}.sets`)} /></label>
						<label>Kraft min <input inputmode="numeric" bind:value={p.kraft_min} aria-label="Kraft-Minuten {p.label}" aria-invalid={!!show(`phases.${pi}.kraft_min`)} /></label>
						<label>Zone 2 min <input inputmode="numeric" bind:value={p.cardio_min} aria-label="Zone-2-Minuten {p.label}" aria-invalid={!!show(`phases.${pi}.cardio_min`)} /></label>
					</div>
				{/each}
				<p class="mute small">„Sätze laut Phase“ bei einer Übung nimmt die Satzzahl von hier. Zone 2 bestimmt auch das Wochen-Soll.</p>
			</section>
		{/if}

		{#each form.blocks as b, bi (b.id)}
			{@const kind = blockKind(b)}
			<h2 class="sec">{b.name || 'Block'}</h2>
			<section class="card blk">
				<div class="bhead">
					<label>Name <input bind:value={b.name} aria-label="Name Block {bi + 1}" aria-invalid={!!show(`blocks.${bi}.name`)} /></label>
					{#if b.minutes.startsWith?.('phase.')}
						<p class="mute small">Dauer laut Phase</p>
					{:else}
						<label>Minuten <input inputmode="numeric" bind:value={b.minutes} aria-label="Minuten {b.name}" aria-invalid={!!show(`blocks.${bi}.minutes`)} /></label>
					{/if}
				</div>
				{#each b.items as it, ii (it)}
					{@const p = `blocks.${bi}.items.${ii}`}
					{@const ex = exByKey[it.exercise]}
					<div class="item" data-kind={it.kind}>
						<div class="ihead">
							{#if it.kind === 'timer'}
								<b>{ex?.name || it.exercise}</b>
							{:else}
								<select bind:value={it.exercise} aria-label="Übung {ii + 1} in {b.name}" aria-invalid={!!show(`${p}.exercise`)}>
									{#if !ex}<option value={it.exercise}>– Übung wählen –</option>{/if}
									{#each optionsFor(it.kind) as o (o.key)}<option value={o.key}>{o.name}</option>{/each}
								</select>
							{/if}
							{#if it.kind !== 'timer'}
								<div class="ord">
									<button aria-label="{ex?.name || 'Übung'} nach oben" disabled={ii === 0} onclick={() => move(b, ii, -1)}><ArrowUp /></button>
									<button aria-label="{ex?.name || 'Übung'} nach unten" disabled={ii === b.items.length - 1} onclick={() => move(b, ii, 1)}><ArrowDown /></button>
									<button aria-label="{ex?.name || 'Übung'} entfernen" onclick={() => remove(b, ii)}><X /></button>
								</div>
							{/if}
						</div>
						{#if it.kind === 'timer'}
							{#if it.seconds.startsWith?.('phase.')}
								<p class="mute small">Dauer laut Phase ({form.phases.map((x) => `${x.label}: ${x.cardio_min} min`).join(', ')})</p>
							{:else}
								<label class="one">Minuten <input inputmode="numeric" bind:value={it.seconds} aria-label="Minuten {ex?.name || it.exercise}" aria-invalid={!!show(`${p}.seconds`)} />{#if show(`${p}.seconds`)}<small class="perr">{show(`${p}.seconds`)}</small>{/if}</label>
							{/if}
						{:else}
							<div class="fields" class:three={it.kind === 'check'}>
								<label>Sätze
									<select bind:value={it.sets} aria-label="Sätze {ex?.name || ''}" aria-invalid={!!show(`${p}.sets`)}>
										{#if form.phases.length}<option value="phase">laut Phase</option>{/if}
										{#each [1, 2, 3, 4, 5, 6] as n (n)}<option value={String(n)}>{n}</option>{/each}
									</select>
								</label>
								<label>Wdh <input bind:value={it.reps} aria-label="Wiederholungen {ex?.name || ''}" aria-invalid={!!show(`${p}.reps`)} placeholder="12–15" /></label>
								{#if it.kind === 'sets'}
									<label>Pause s <input inputmode="numeric" bind:value={it.rest} aria-label="Pause {ex?.name || ''}" aria-invalid={!!show(`${p}.rest`)} /></label>
									<label>Supersatz
										<select bind:value={it.group} aria-label="Supersatz {ex?.name || ''}">
											{#each GROUPS as g (g)}<option value={g}>{g || '–'}</option>{/each}
										</select>
									</label>
								{/if}
							</div>
							{#if show(`${p}.reps`) || show(`${p}.exercise`)}<small class="perr">{show(`${p}.exercise`) || `Wiederholungen: ${show(`${p}.reps`)}`}</small>{/if}
						{/if}
					</div>
				{/each}
				{#if kind !== 'timer'}
					<div class="add">
						<select bind:value={addTo[bi]} aria-label="Übung hinzufügen zu {b.name}">
							<option value="">+ Übung hinzufügen …</option>
							{#each optionsFor(kind) as o (o.key)}<option value={o.key}>{o.name}</option>{/each}
						</select>
						<button disabled={!addTo[bi]} onclick={() => add(bi)} aria-label="Übung zu {b.name} hinzufügen">Hinzufügen</button>
					</div>
				{/if}
			</section>
		{/each}
		{#if tried && err.blocks}<p class="perr">{err.blocks}</p>{/if}
		<p class="mute small">Pause = nach der Übung, bei Supersätzen nach der letzten der Gruppe. Gleicher Buchstabe = Supersatz (direkt hintereinander). Übungen mit Schulter-Einschränkungen bitte nur aus der Liste wählen.</p>

		{#if tpl.user}<button class="danger-out" disabled={saving} onclick={reset}>Auf Standardplan zurücksetzen</button>{/if}

		<div class="savebar">
			{#if msg}<p class="msg" role="status"><OkText text={msg} ok={msg.startsWith('Gespeichert') || msg.startsWith('Zurückgesetzt')} /></p>{/if}
			<button class="primary" disabled={saving || !dirty} onclick={save}>{saving ? 'Speichert …' : dirty ? 'Plan speichern' : 'Keine Änderungen'}</button>
		</div>
	{/if}
</main>

<style>
	header { display: flex; align-items: center; gap: 12px; }
	.sub { margin: 2px 0 0; }
	.seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; padding: 4px; background: var(--soft); border-radius: 12px; margin-top: 16px; }
	.seg button { border: 0; background: transparent; font-size: 14px; padding: 4px 6px; line-height: 1.2; }
	.seg button[aria-selected='true'] { background: var(--card); box-shadow: 0 1px 3px rgb(0 0 0 / .15); }
	.status { margin: 12px 0; }
	.sec { font: 600 13px Inter, sans-serif; text-transform: uppercase; letter-spacing: .07em; color: var(--mute); margin: 22px 0 8px; }
	label { display: grid; gap: 4px; font-size: 13px; color: var(--mute); }
	input, select { width: 100%; color: var(--ink); font-weight: 600; }
	.field { margin-top: 4px; }
	.phases { display: grid; gap: 12px; }
	.phase { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; align-items: end; }
	.phase b { grid-column: 1 / -1; color: var(--ink); }
	.blk { display: grid; gap: 12px; }
	.bhead { display: grid; grid-template-columns: minmax(0, 1fr) 96px; gap: 8px; align-items: end; }
	.item { border-top: 1px solid var(--line); padding-top: 12px; display: grid; gap: 8px; }
	.ihead { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; }
	@media (max-width: 440px) { .ihead { grid-template-columns: minmax(0, 1fr); } .ord { justify-content: flex-end; } }
	.ord { display: flex; gap: 4px; }
	.ord button { width: 44px; padding: 0; }
	.ord button :global(svg) { width: 18px; height: 18px; }
	.fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
	.fields.three { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.fields input, .fields select { text-align: center; padding: 0 4px; }
	.one { max-width: 140px; }
	.add { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; border-top: 1px dashed var(--line); padding-top: 12px; }
	.small { font-size: 13px; margin: 0; }
	.perr { color: var(--destructive); font-size: 12px; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.danger-out { width: 100%; margin-top: 20px; color: var(--destructive); background: transparent; }
	.savebar {
		position: sticky; bottom: 0; margin: 20px calc(-1 * max(4vw, 16px)) 0; padding: 10px max(4vw, 16px) calc(10px + env(safe-area-inset-bottom));
		background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-top: 1px solid var(--line); display: grid; gap: 8px;
	}
	.savebar button { min-height: 52px; font-size: 17px; }
	.savebar button:disabled { background: var(--soft); color: var(--mute); opacity: 1; }
	.msg { margin: 0; font-size: 14px; }
	@media (max-width: 380px) { .fields { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
