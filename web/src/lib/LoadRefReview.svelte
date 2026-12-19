<script>
	// Sheet „Alte Einträge prüfen“ (L-E05): je Tag mit der Übung die Gewichte von vor dem 17. 12. 2026 und die Wahl
	// „stimmt (je Hantel)“ | „war gesamt, halbieren“ bzw. „stimmt (mit Stange)“ | „ohne Stange, + 20 kg“. Gespeichert wird
	// über den Bearbeiten-Weg (edit.js): wartende Einheiten in der Outbox, Server-Einheiten per Batch (nur mit Netz).
	// Rückgängig (M-01, 5 s) gibt der Aufrufer über `onsaved({ text, undo })` aus. Jeder Tag lässt sich auch einzeln
	// öffnen („Einheit öffnen“), z. B. um die Übung zu tauschen (L-E24).
	import BottomSheet from './BottomSheet.svelte';
	import Segment from './Segment.svelte';
	import { reachedServer, failReason, noConnection } from './safeSend.js';
	import { changePending, readOutbox, updateUploaded } from './outbox.js';
	import { loadServerForm, pendingToForm, buildChanges, saveServer, applyToPending } from './edit.js';
	import { reviewRows, reviewChoices, applyFix, markChecked } from './loadRefReview.js';
	import { plateSetup } from './plates.js';
	import { netOnly, loadRefUnit } from './words.js';
	import { net } from './net.svelte.js';
	import { withFrom } from './backTarget.js';
	import { holder } from './gesture.js';

	/** exKey: Übung (Key), catalog: { exercises, templates }, entries: knownEntries; von: Herkunft für „Einheit öffnen“. */
	let { exKey = '', catalog = null, entries = [], von = 'verlauf', onsaved, onclose } = $props();

	const keep = holder();
	const key = $derived(keep(exKey || null));
	const ex = $derived(catalog?.exercises.find((e) => e.key === key) || null);
	const choices = $derived(ex ? reviewChoices(ex, plateSetup(key)) : null);
	const rows = $derived(key ? reviewRows(entries, key) : []);
	let pick = $state({});
	let busy = $state(false);
	let msg = $state('');
	let seen = '';
	$effect.pre(() => {
		if (exKey && exKey !== seen) { seen = exKey; pick = {}; msg = ''; }
		if (!exKey) seen = '';
	});
	const fixes = $derived(rows.filter((r) => pick[r.id] === 'fix'));
	const needsNet = $derived(fixes.some((r) => !r.pending));
	const dirty = $derived(fixes.length > 0 && !busy);
	const href = (r) => withFrom(r.pending ? `/einheiten/bearbeiten?pending=${encodeURIComponent(r.id)}` : `/einheiten/bearbeiten?id=${encodeURIComponent(r.id)}`, von);

	/** Eine Einheit umrechnen; → Rückweg (async) oder null. */
	async function fixOne(r, exIdByKey) {
		if (r.pending) {
			const before = readOutbox().find((o) => o.client_id === r.id);
			if (!before) return null;
			changePending(r.id, (entry) => {
				const form = pendingToForm(entry, catalog);
				applyFix(form, key, choices.fix);
				return applyToPending(entry, form);
			});
			return async () => changePending(r.id, () => before);
		}
		const { form: orig } = await loadServerForm(r.id, catalog);
		const form = structuredClone(orig);
		if (!applyFix(form, key, choices.fix)) return null;
		await saveServer(buildChanges(r.id, orig, form, exIdByKey)).catch((e) => { if (!reachedServer(e)) throw e; });
		updateUploaded(r.id, (u) => applyToPending(u, form));
		return async () => {
			const { form: now } = await loadServerForm(r.id, catalog);
			await saveServer(buildChanges(r.id, now, orig, exIdByKey));
			updateUploaded(r.id, (u) => applyToPending(u, orig));
		};
	}

	async function save() {
		msg = '';
		if (!fixes.length) {
			markChecked(key);
			onsaved?.(null);
			return;
		}
		if (needsNet && !net.online) { msg = netOnly('Korrigieren'); return; }
		busy = true;
		const exIdByKey = Object.fromEntries(catalog.exercises.map((e) => [e.key, e.id]));
		const undos = [];
		try {
			for (const r of fixes) {
				const u = await fixOne(r, exIdByKey);
				if (u) undos.push(u);
			}
		} catch (e) {
			busy = false;
			msg = noConnection(e) ? 'Keine Verbindung – nicht alles korrigiert. Mit Netz noch einmal versuchen.' : `Nicht alles korrigiert: ${failReason(e)}`;
			if (!undos.length) return;
		}
		busy = false;
		markChecked(key);
		const n = undos.length;
		onsaved?.({
			text: `${n === 1 ? '1 Tag' : `${n} Tage`} korrigiert`,
			undo: async () => { for (const u of undos) await u().catch(() => {}); }
		});
	}
	const unitWord = $derived(choices ? loadRefUnit(choices.ref) : 'kg');
</script>

<BottomSheet open={!!exKey} {onclose} {dirty} title="Alte Einträge prüfen" class="lrsheet">
	{#if ex && choices}
		<p class="lead"><b>{ex.name}</b>: Bis zum 16.12. stand am Feld nur „kg“, jetzt „{unitWord}“. Wie hast du die Gewichte bis dahin gemeint?</p>
		{#if rows.length}
			<ul class="rows">
				{#each rows as r (r.id)}
					<li data-row={r.id}>
						<div class="rhead"><b>{r.day}</b><span>{r.text}</span><a class="tl-textbtn open" href={href(r)} aria-label="Einheit öffnen: {r.day}">Einheit öffnen</a></div>
						{#if choices.options.length > 1}
							<Segment size="sm" options={choices.options} value={pick[r.id] || 'ok'} label="{r.day}: Gewicht" onchange={(v) => (pick[r.id] = v)} />
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mute">Keine Einträge vor dem 17.12.</p>
		{/if}
		{#if msg}<p class="err" role="alert">{msg}</p>{/if}
		{#if needsNet && !net.online}<p class="mute">{netOnly('Korrigieren')}</p>{/if}
		<button class="primary" disabled={busy} onclick={save}>{busy ? 'Speichert …' : fixes.length ? `${fixes.length === 1 ? '1 Tag' : `${fixes.length} Tage`} korrigieren` : 'Alles stimmt'}</button>
	{/if}
</BottomSheet>

<style>
	.lead { margin: 0; font-size: var(--fs-md); }
	.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
	.rows li { display: grid; gap: 6px; padding-bottom: 10px; border-bottom: 1px solid var(--border); }
	.rhead { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font-size: var(--fs-md); }
	.rhead span { color: var(--muted-foreground); flex: 1; min-width: 0; }
	.open { margin-left: auto; }
	.err { color: var(--destructive-ink); margin: 0; font-size: var(--fs-md); }
</style>
