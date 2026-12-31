<script>
	// Sheet zu einer Übungszeile im Routineneditor: Sätze, Wdh bzw. Sekunden, Pause, Supersatz und
	// Aktionen (tauschen, Anleitung, verschieben, entfernen). Werte gehen als Teil-Objekt an onset.
	import BottomSheet from './BottomSheet.svelte';
	import Stepper from './Stepper.svelte';
	import { linked } from './routine.js';
	import { trackingOf } from './exercises.js';
	import { holder } from './gesture.js';
	import { radioGroup } from './radioGroup.js';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Info from '@lucide/svelte/icons/info';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash from '@lucide/svelte/icons/trash';
	import Chip from '$lib/Chip.svelte';
	import ExerciseLastLine from './ExerciseLastLine.svelte';
	import { groupMismatch } from './routineView.js';

	let { open = false, block = null, bi = 0, ii = 0, byKey = {}, errs = {}, history = null, onnav = null, onset, onlink, onalign, onreplace, onhelp, onmove, onremove, onclose } = $props();

	const keep = holder();
	const v = $derived(keep(open && block?.items?.[ii] ? { block, ii, it: block.items[ii] } : null));
	const ex = $derived(v ? byKey[v.it.exercise] : null);
	const time = $derived(trackingOf(ex) === 'time');
	const err = (f) => (v ? errs[`blocks.${bi}.items.${v.ii}.${f}`] || '' : '');
	const isLinked = $derived(v ? linked(v.block.items, v.ii) : false);
	const nextName = $derived(v && v.block.items[v.ii + 1] ? byKey[v.block.items[v.ii + 1].exercise]?.name || 'nächste Übung' : '');
	const inGroup = $derived(!!v?.it.group);
	const lastOfGroup = $derived(inGroup && !isLinked);
	const RESTS = [0, 60, 90, 120];
	// L-S17: Supersatz mit ungleicher Satzzahl – „Latzug hat 2 Sätze“ und „Auf 3 angleichen“
	const mismatch = $derived(v && v.block.type === 'sets' ? groupMismatch(v.block.items, v.ii) : null);
	const setsWord = (n) => (Number(n) === 1 ? 'Satz' : 'Sätze');
</script>

<BottomSheet {open} {onclose} title={ex?.name || v?.it.exercise || 'Übung'}>
	{#if v}
		<div class="iform">
			{#if history && ex}<ExerciseLastLine {ex} {history} {onnav} />{/if}
			<div class="fld">
				<span class="lbl">Sätze</span>
				<Stepper value={v.it.sets} min={1} max={10} label="Sätze" invalid={!!err('sets')} onchange={(x) => onset?.({ sets: x })} />
				{#if err('sets')}<small class="ferr">{err('sets')}</small>{/if}
				{#if mismatch}
					<p class="align" data-testid="sets-align">
						<span>{mismatch.others.map((o) => `${byKey[o.exercise]?.name || 'Die andere Übung'} hat ${o.sets} ${setsWord(o.sets)}`).join(' · ')}</span>
						<button class="tl-textbtn" onclick={() => onalign?.(mismatch.target)}>Auf {mismatch.target} angleichen</button>
					</p>
				{/if}
			</div>

			{#if v.block.type === 'stretch'}
				<div class="fld">
					<span class="lbl">Halten (s)</span>
					<Stepper value={v.it.hold} min={5} max={600} steps={[5]} unit="s" label="Halten" invalid={!!err('hold')} onchange={(x) => onset?.({ hold: x })} />
					{#if err('hold')}<small class="ferr">{err('hold')}</small>{/if}
				</div>
				<label class="switchrow">
					<span><b>je Seite</b><small>Links und rechts getrennt halten</small></span>
					<input type="checkbox" role="switch" class="switch" checked={v.it.side} onchange={(e) => onset?.({ side: e.currentTarget.checked })} />
				</label>
			{:else}
				<div class="fld">
					<span class="lbl">{time ? 'Sekunden' : 'Wiederholungen'}</span>
					<div class="pair">
						<label><span>von</span><input inputmode="numeric" enterkeyhint="done" value={v.it.repsFrom} aria-invalid={!!err('repsFrom')} aria-describedby={err('repsFrom') ? 'reps-err' : undefined} oninput={(e) => onset?.({ repsFrom: e.currentTarget.value })} /></label>
						<label><span>bis (optional)</span><input inputmode="numeric" enterkeyhint="done" value={v.it.repsTo} aria-invalid={!!err('repsTo')} aria-describedby={err('repsTo') ? 'reps-err' : undefined} oninput={(e) => onset?.({ repsTo: e.currentTarget.value })} /></label>
					</div>
					{#if err('repsFrom') || err('repsTo')}<small class="ferr" id="reps-err">{err('repsFrom') || err('repsTo')}</small>{/if}
				</div>
			{/if}

			{#if v.block.type === 'sets'}
				<div class="fld">
					<span class="lbl">Pause</span>
					{#if isLinked}
						<p class="note">direkt weiter zu {nextName} – Pause nach dem Supersatz</p>
					{:else}
						<Stepper value={v.it.rest} min={0} max={600} steps={[15]} unit="s" label="Pause" invalid={!!err('rest')} onchange={(x) => onset?.({ rest: x })} />
						<div class="rchips" role="radiogroup" use:radioGroup aria-label="Pause schnell wählen">
							{#each RESTS as r (r)}
								<Chip class="chip" checked={Number(v.it.rest) === r} glow={false} onclick={() => onset?.({ rest: String(r) })}>{r}&nbsp;s</Chip>
							{/each}
						</div>
						{#if lastOfGroup}<small class="note">Pause nach dem ganzen Supersatz</small>{/if}
						{#if err('rest')}<small class="ferr">{err('rest')}</small>{/if}
					{/if}
				</div>
				{#if v.ii < v.block.items.length - 1}
					<label class="switchrow">
						<span><b>Mit nächster Übung verbinden (Supersatz)</b><small>{nextName}</small></span>
						<input type="checkbox" role="switch" class="switch" checked={isLinked} onchange={(e) => onlink?.(e.currentTarget.checked)} />
					</label>
				{/if}
			{/if}

			<div class="acts">
				<button onclick={() => onreplace?.()}><ArrowLeftRight aria-hidden="true" />Übung tauschen</button>
				{#if ex}<button onclick={() => onhelp?.(ex)}><Info aria-hidden="true" />Anleitung</button>{/if}
				<button onclick={() => onmove?.(-1)} disabled={v.ii === 0}><ArrowUp aria-hidden="true" />Nach oben</button>
				<button onclick={() => onmove?.(1)} disabled={v.ii === v.block.items.length - 1}><ArrowDown aria-hidden="true" />Nach unten</button>
				<button class="danger-text" onclick={() => onremove?.()}><Trash aria-hidden="true" />Entfernen</button>
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.iform { display: grid; gap: 18px; }
	.fld { display: grid; gap: 8px; }
	.lbl { font-weight: 600; }
	.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
	.pair label { display: grid; gap: 4px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.pair input { width: 100%; text-align: center; font-size: var(--fs-2xl); font-weight: 600; height: 48px; }
	.rchips { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
	.rchips :global(.chip) { padding: 0 6px; }
	.align { display: flex; align-items: center; flex-wrap: wrap; gap: 0 10px; margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.align button { min-height: 44px; }
	.note { margin: 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.ferr { color: var(--destructive-ink); font-size: var(--fs-sm); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: var(--fs-lg); }
	.switchrow small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.acts { display: grid; gap: 6px; border-top: 1px solid var(--border); padding-top: 12px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: var(--fs-lg); }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger-text { color: var(--destructive-ink); }
</style>
