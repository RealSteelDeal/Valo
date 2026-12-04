<!--
	Einschränkung anlegen oder ändern (Trainingsprofil): Bereich, Seite, Art und je Belastung „– | Hinweis | Meiden“.
	Die zum Bereich vorgeschlagenen Belastungen stehen oben und sind vorgewählt; die übrigen unter „Weitere Belastungen“.
	value: vorhandene Einschränkung oder null (neu); onsave(restriction) übernimmt, das Speichern macht die Seite.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import Disclosure from './Disclosure.svelte';
	import CiteText from './CiteText.svelte';
	import { holder } from './gesture.js';
	import { AREAS, SIDES, RESTRICTION_KINDS, STRESS_TAGS, NOTE_MAX } from './coach.js';

	let { open = false, value = null, onsave, onclose } = $props();

	const LEVELS = [['', '–'], ['ask', 'Hinweis'], ['avoid', 'Meiden']];
	let area = $state('schulter');
	let side = $state('');
	let kind = $state('op');
	let note = $state('');
	let level = $state({}); // { tag: '' | 'ask' | 'avoid' } – Objekt, damit Svelte jede Änderung sieht
	let wasOpen = false;

	const preset = (a) => {
		const def = AREAS.find((x) => x.key === a) || AREAS[0];
		return Object.fromEntries(STRESS_TAGS.map((t) => [t.key, def.avoid.includes(t.key) ? 'avoid' : def.ask.includes(t.key) ? 'ask' : '']));
	};

	// Beim Öffnen aus `value` bzw. mit den Vorschlägen des Bereichs anfangen
	$effect(() => {
		if (open && !wasOpen) {
			area = value?.area || 'schulter';
			side = value?.side ?? '';
			kind = value?.kind || 'op';
			note = value?.note || '';
			level = value ? Object.fromEntries(STRESS_TAGS.map((t) => [t.key, value.avoid.includes(t.key) ? 'avoid' : value.ask.includes(t.key) ? 'ask' : ''])) : preset(area);
		}
		wasOpen = open;
	});

	function setArea(a) {
		area = a;
		if (!value) level = preset(a); // neu: Vorschläge des Bereichs; beim Ändern bleiben die Werte
	}

	const keep = holder();
	const view = $derived(keep(open ? { edit: !!value } : null));
	const def = $derived(AREAS.find((x) => x.key === area) || AREAS[0]);
	const suggested = $derived(STRESS_TAGS.filter((t) => def.avoid.includes(t.key) || def.ask.includes(t.key)));
	const others = $derived(STRESS_TAGS.filter((t) => !suggested.includes(t)));

	function save() {
		const tags = (l) => STRESS_TAGS.map((t) => t.key).filter((k) => level[k] === l);
		onsave?.({ area, side, kind, avoid: tags('avoid'), ask: tags('ask'), note: note.trim().slice(0, NOTE_MAX) });
	}
</script>

{#snippet tagRow(t)}
	<div class="trow">
		<span class="tl" id="rs-{t.key}">{t.label}</span>
		<div class="seg three" role="radiogroup" aria-labelledby="rs-{t.key}">
			{#each LEVELS as [k, l] (k)}
				<button type="button" role="radio" aria-checked={(level[t.key] || '') === k} aria-label="{t.label}: {l === '–' ? 'keine Angabe' : l}" onclick={() => (level[t.key] = k)}>{l}</button>
			{/each}
		</div>
	</div>
{/snippet}

<BottomSheet {open} onclose={() => onclose?.()} title="Einschränkung">
	{#if view}
		<div class="rs">
			<div class="fld">
				<span id="rs-area">Bereich</span>
				<div class="chips" role="radiogroup" aria-labelledby="rs-area">
					{#each AREAS as a (a.key)}
						<button type="button" role="radio" class="chip" aria-checked={area === a.key} onclick={() => setArea(a.key)}><span>{a.label}</span></button>
					{/each}
				</div>
			</div>
			<div class="fld">
				<span id="rs-side">Seite</span>
				<div class="seg four" role="radiogroup" aria-labelledby="rs-side">
					{#each SIDES as s (s.key)}
						<button type="button" role="radio" aria-checked={side === s.key} onclick={() => (side = s.key)}>{s.label}</button>
					{/each}
				</div>
			</div>
			<div class="fld">
				<span id="rs-kind">Art</span>
				<div class="seg three" role="radiogroup" aria-labelledby="rs-kind">
					{#each RESTRICTION_KINDS as k (k.key)}
						<button type="button" role="radio" aria-checked={kind === k.key} onclick={() => (kind = k.key)}>{k.label}</button>
					{/each}
				</div>
			</div>
			<div class="fld">
				<span>Belastungen</span>
				<p class="mute small">Meiden: kommt in Vorschlägen nicht vor und wird markiert. Hinweis: „mit dem Behandlungsteam klären“.</p>
				{#each suggested as t (t.key)}{@render tagRow(t)}{/each}
				{#if others.length}
					<Disclosure summary="Weitere Belastungen">
						{#each others as t (t.key)}{@render tagRow(t)}{/each}
					</Disclosure>
				{/if}
			</div>
			<label class="fld">Notiz (optional)
				<textarea rows="2" maxlength={NOTE_MAX} bind:value={note} placeholder="z. B. was das Behandlungsteam gesagt hat"></textarea>
			</label>
			<Disclosure class="info" variant="info" summary="Warum fragen wir das?">
				<CiteText text="Was erlaubt ist, entscheidet dein Behandlungsteam [51]. Die App meidet, was du einträgst, und weist auf den Rest nur hin." />
			</Disclosure>
			<div class="acts">
				<button type="button" onclick={() => onclose?.()}>Abbrechen</button>
				<button type="button" class="primary" onclick={save}>Übernehmen</button>
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.rs { display: grid; gap: 16px; }
	.fld { display: grid; gap: 6px; font-size: 15px; font-weight: 600; }
	.fld textarea { font-weight: 400; }
	.small { margin: 0; font-size: 13px; font-weight: 400; }
	.chips { display: flex; flex-wrap: wrap; gap: 0 6px; }
	.chip { min-height: 44px; padding: 0; border: 0; background: transparent; }
	.chip span { display: inline-flex; align-items: center; height: 36px; padding: 0 12px; border-radius: 18px; border: 1px solid var(--control-border); background: var(--card); font-size: 14px; font-weight: 500; }
	.chip[aria-checked='true'] { background: transparent; color: inherit; }
	.chip[aria-checked='true'] span { background: var(--ink); color: var(--bg); border-color: var(--ink); }
	.seg { display: grid; gap: 4px; padding: 3px; background: var(--soft); border-radius: 12px; }
	.seg.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.seg.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	.seg button { border: 0; background: transparent; min-height: 44px; padding: 0 4px; font-size: 14px; }
	.seg button[aria-checked='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px var(--shadow-color); }
	.trow { display: grid; gap: 4px; padding: 6px 0; border-bottom: 1px solid var(--line); font-weight: 400; }
	.tl { font-size: 14px; }
	.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.acts button { min-height: 52px; font-size: 17px; }
	@media (min-width: 480px) {
		.trow { grid-template-columns: minmax(0, 1fr) 220px; align-items: center; }
	}
</style>
