<script>
	import BottomSheet from '$lib/BottomSheet.svelte';
	import Copy from '@lucide/svelte/icons/copy';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Trash from '@lucide/svelte/icons/trash';
	import { useEditor } from './context.js';

	// Sheet eines Blocks: Name, Hinweis, weglassbar, Reihenfolge, Löschen.
	const ed = useEditor();
	const { duplicateBlock, moveBlockBy, removeBlock, setBlock } = ed;
	const form = $derived(ed.form);
	const errs = $derived(ed.errs);
	const blockSel = $derived(ed.blockSel);
	const blockView = $derived(ed.blockView);
</script>

<BottomSheet open={blockSel != null} onclose={() => (ed.blockSel = null)} title={blockView?.b.name || 'Block'}>
	{#if blockView}
		{@const b = blockView.b}
		{@const bi = blockView.bi}
		<div class="sheetform">
			<label class="fld">
				<span class="lbl">Name</span>
				<input value={b.name} maxlength="60" enterkeyhint="done" aria-invalid={!!errs[`blocks.${bi}.name`]} oninput={(e) => setBlock(bi, { name: e.currentTarget.value, nameAuto: false })} />
				{#if errs[`blocks.${bi}.name`]}<small class="ferr">{errs[`blocks.${bi}.name`]}</small>{/if}
			</label>
			<label class="fld">
				<span class="lbl">Hinweis</span>
				<textarea rows="2" maxlength="300" placeholder="z.&nbsp;B. Sitzhöhe 4" value={b.hint} aria-invalid={!!errs[`blocks.${bi}.hint`]} oninput={(e) => setBlock(bi, { hint: e.currentTarget.value })}></textarea>
			</label>
			<label class="switchrow">
				<span><b>In der Einheit weglassbar</b><small>{b.optional ? 'Lässt sich in der Einheit weglassen' : 'Gehört immer dazu'}</small></span>
				<input type="checkbox" role="switch" class="switch" checked={b.optional} onchange={(e) => setBlock(bi, { optional: e.currentTarget.checked })} />
			</label>
			<div class="acts">
				<button onclick={duplicateBlock}><Copy aria-hidden="true" />Duplizieren</button>
				<button onclick={() => moveBlockBy(-1)} disabled={bi === 0}><ArrowUp aria-hidden="true" />Nach oben</button>
				<button onclick={() => moveBlockBy(1)} disabled={bi === form.blocks.length - 1}><ArrowDown aria-hidden="true" />Nach unten</button>
				<button class="danger-text" onclick={removeBlock}><Trash aria-hidden="true" />Block löschen</button>
			</div>
		</div>
	{/if}
</BottomSheet>

<style>
	.ferr { color: var(--destructive-ink); font-size: var(--fs-sm); margin: 6px 2px 0; }
	.sheetform { display: grid; gap: 16px; }
	.fld { display: grid; gap: 6px; }
	.lbl { font-weight: 600; }
	.fld input { width: 100%; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: var(--fs-lg); }
	.switchrow small { display: block; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.acts { display: grid; gap: 6px; }
	.acts button { justify-content: flex-start; gap: 12px; min-height: 52px; font-size: var(--fs-lg); }
	.acts :global(svg) { width: 20px; height: 20px; }
	.danger-text { color: var(--destructive-ink); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
