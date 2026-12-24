<!--
	Einschränkung anlegen oder ändern (Trainingsprofil): Bereich, Seite, Art und je Belastung „– | Hinweis | Meiden“.
	Neu beginnt ohne Bereich und ohne Art (Konzept Einfach 3.7): Seite, Art und Belastungen erscheinen erst nach der Wahl
	des Bereichs, dann sind die zum Bereich vorgeschlagenen Belastungen vorgewählt (G); die übrigen unter „Weitere
	Belastungen“. „Übernehmen“ steht fest unten im Sheet und bleibt bis zur Wahl des Bereichs gesperrt; es nennt die Zahl der
	Belastungen, die übernommen werden, und ein Satz unter dem Bereich die Vorbelegung (L-Z09). Kopf (M-05):
	nur das × (seit 19. 12. 2026 ohne zweiten Ausgang „Abbrechen“, wie alle Sheets mit Eingaben), ungespeicherte Änderungen
	fragen beim Schließen nach.
	value: vorhandene Einschränkung oder null (neu); onsave(restriction) übernimmt, das Speichern macht die Seite.
-->
<script>
	import { radioGroup } from './radioGroup.js';
	import BottomSheet from './BottomSheet.svelte';
	import Disclosure from './Disclosure.svelte';
	import CiteText from './CiteText.svelte';
	import InfoButton from './InfoButton.svelte';
	import { holder } from './gesture.js';
	import { AREAS, SIDES, RESTRICTION_KINDS, STRESS_TAGS, NOTE_MAX } from './coach.js';
	import Segment from '$lib/Segment.svelte';
	import Chip from '$lib/Chip.svelte';

	let { open = false, value = null, onsave, onclose } = $props();

	const LEVEL_OPTS = [{ key: '', label: '–' }, { key: 'ask', label: 'Hinweis' }, { key: 'avoid', label: 'Meiden' }];
	let area = $state('');
	let side = $state('');
	let kind = $state('');
	let note = $state('');
	let level = $state({}); // { tag: '' | 'ask' | 'avoid' } – Objekt, damit Svelte jede Änderung sieht
	let wasOpen = false;
	let start = $state('');
	let whyOpen = $state(false);
	const uid = $props.id();

	const preset = (a) => {
		const def = AREAS.find((x) => x.key === a) || { avoid: [], ask: [] };
		return Object.fromEntries(STRESS_TAGS.map((t) => [t.key, def.avoid.includes(t.key) ? 'avoid' : def.ask.includes(t.key) ? 'ask' : '']));
	};

	// Beim Öffnen aus `value` bzw. mit den Vorschlägen des Bereichs anfangen
	$effect(() => {
		if (open && !wasOpen) {
			area = value?.area || '';
			side = value?.side ?? '';
			kind = value?.kind || '';
			note = value?.note || '';
			level = value ? Object.fromEntries(STRESS_TAGS.map((t) => [t.key, value.avoid.includes(t.key) ? 'avoid' : value.ask.includes(t.key) ? 'ask' : ''])) : preset(area);
			start = snap();
		}
		wasOpen = open;
	});

	const snap = () => JSON.stringify({ side, kind, note: note.trim(), level: STRESS_TAGS.map((t) => level[t.key] || '') });

	function setArea(a) {
		area = a;
		if (!value) {
			level = preset(a); // neu: Vorschläge des Bereichs; beim Ändern bleiben die Werte
			start = snap(); // die Wahl des Bereichs allein ist keine Eingabe (Vorbelegung)
		}
	}

	const keep = holder();
	const view = $derived(keep(open ? { edit: !!value } : null));
	const def = $derived(AREAS.find((x) => x.key === area) || { avoid: [], ask: [] });
	const suggested = $derived(STRESS_TAGS.filter((t) => def.avoid.includes(t.key) || def.ask.includes(t.key)));
	const others = $derived(STRESS_TAGS.filter((t) => !suggested.includes(t)));

	const counts = $derived({
		avoid: STRESS_TAGS.filter((t) => level[t.key] === 'avoid').length,
		ask: STRESS_TAGS.filter((t) => level[t.key] === 'ask').length
	});
	const total = $derived(counts.avoid + counts.ask);
	const areaLabel = $derived(def.label || '');
	const countLine = $derived([counts.avoid && `${counts.avoid}× Meiden`, counts.ask && `${counts.ask}× Nur Hinweis`].filter(Boolean).join(', '));
	const presetLine = $derived(
		!area ? '' : !total ? `Für ${areaLabel} ist nichts gewählt. Antippen ändert.` : `${value ? 'Gewählt' : 'Vorbelegt'} für ${areaLabel}: ${countLine}. Antippen ändert.`
	);
	const dirty = $derived(open && (value ? (area !== (value.area || '') || snap() !== start) : !!area && snap() !== start));

	function save() {
		if (!area) return;
		const tags = (l) => STRESS_TAGS.map((t) => t.key).filter((k) => level[k] === l);
		onsave?.({ area, side, kind, avoid: tags('avoid'), ask: tags('ask'), note: note.trim().slice(0, NOTE_MAX) });
	}
</script>

{#snippet tagRow(t)}
	<div class="trow">
		<span class="tl" id="rs-{t.key}">{t.short}<small>{t.label}</small></span>
		<Segment options={LEVEL_OPTS} value={level[t.key] || ''} labelledby="rs-{t.key}" size="sm" optionLabel={(o) => (o.label === '–' ? `keine Angabe: ${t.label}` : `${o.label}: ${t.label}`)} onchange={(k) => (level[t.key] = k)} />
	</div>
{/snippet}

<BottomSheet {open} onclose={() => onclose?.()} title="Einschränkung" {dirty} discard={{ title: 'Einschränkung verwerfen?', label: 'Einschränkung verwerfen' }}>
	{#if view}
		<div class="rs">
			<div class="fld">
				<span id="rs-area">Bereich</span>
				<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="rs-area">
					{#each AREAS as a (a.key)}
						<Chip checked={area === a.key} onclick={() => setArea(a.key)}>{a.label}</Chip>
					{/each}
				</div>
				{#if area}<p class="mute small" data-preset aria-live="polite">{presetLine}</p>{/if}
			</div>
			{#if area}
			<div class="fld">
				<span id="rs-side">Seite</span>
				<Segment options={SIDES} value={side} labelledby="rs-side" size="sm" cols={2} onchange={(k) => (side = k)} />
			</div>
			<div class="fld">
				<span id="rs-kind">Art</span>
				<Segment options={RESTRICTION_KINDS} value={kind} labelledby="rs-kind" size="sm" deselect onchange={(k) => (kind = k)} />
			</div>
			<div class="fld">
				<span class="fhead">Belastungen <InfoButton kind="why" title="Belastungen" controls="{uid}-why" bind:open={whyOpen} /></span>
				{#if whyOpen}
					<div class="tl-bubble rwhy" id="{uid}-why"><b>Wozu braucht die App das?</b> <CiteText text="Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin." /></div>
				{/if}
				<p class="mute small">Meiden: kommt in Vorschlägen nicht vor und wird markiert. Hinweis: „mit dem Behandlungsteam klären“.</p>
				{#each suggested as t (t.key)}{@render tagRow(t)}{/each}
				{#if others.length}
					<Disclosure summary="Weitere Belastungen">
						{#each others as t (t.key)}{@render tagRow(t)}{/each}
					</Disclosure>
				{/if}
			</div>
			<Disclosure summary="Notiz (optional)" open={!!value?.note}>
				<label class="fld note">Notiz
					<textarea rows="2" maxlength={NOTE_MAX} bind:value={note} placeholder="z.&nbsp;B. was das Behandlungsteam gesagt hat"></textarea>
				</label>
			</Disclosure>
			{:else}
				<p class="mute small">Erst den Bereich wählen.</p>
			{/if}
			<div class="pbar">
				<div class="acts">
					<button type="button" class="primary" disabled={!area} onclick={save} data-take>{area && total ? `${total} übernehmen` : 'Übernehmen'}</button>
				</div>
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.rs { display: grid; gap: 16px; }
	.fld { display: grid; gap: 6px; font-size: var(--fs-base); font-weight: 600; }
	.fhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.rwhy { margin: 0; font-weight: 400; }
	.fld textarea { font-weight: 400; }
	.small { margin: 0; font-size: var(--fs-sm); font-weight: 400; }
	.chips { display: flex; flex-wrap: wrap; gap: 6px; }
	.chips :global(.tl-chip) { font-size: var(--fs-md); padding: 0 12px; }
	.trow { display: grid; gap: 4px; padding: 6px 0; border-bottom: 1px solid var(--border); font-weight: 400; }
	.tl { display: grid; font-size: var(--fs-base); font-weight: 600; }
	.tl small { font-size: var(--fs-sm); font-weight: 400; color: var(--muted-foreground); }
	.note { font-weight: 400; }
	/* Fußzeile fest unten im Sheet (Konzept Einfach 3.7), wie .pbar im Picker */
	.pbar {
		position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); z-index: 1;
		margin: 0 -20px calc(-20px - env(safe-area-inset-bottom)); padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
		background: var(--card); border-top: 1px solid var(--border);
	}
	.acts { display: grid; gap: 8px; }
	.acts button { min-height: var(--control-h-lg); }
	@media (min-width: 480px) {
		.trow { grid-template-columns: minmax(0, 1fr) 220px; align-items: center; }
	}
</style>
