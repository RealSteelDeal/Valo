<script>
	// Ein Block im Routineneditor: Kopfzeile (Griff, Typ, Name, Zusammenfassung, Menü) und darunter
	// die Cardio-Zeile bzw. die Übungszeilen (eigene SortList, Verbinden-Knopf zwischen zwei Zeilen).
	// Alle Änderungen meldet die Karte nach oben; die Seite hält das Formular.
	import SortList from './SortList.svelte';
	import { activityLabel } from './cardio.js';
	import { roleName, ROLES, linked } from './routine.js';
	import { trackingOf } from './exercises.js';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Link2 from '@lucide/svelte/icons/link-2';
	import Unlink2 from '@lucide/svelte/icons/unlink-2';
	import Plus from '@lucide/svelte/icons/plus';

	let { block, bi, grip, byKey = {}, errs = {}, minutes = 0, onmenu, oncardio, onitem, onadd, onmoveitem, onlink } = $props();

	const ICONS = { cardio: HeartPulse, sets: Dumbbell, check: ListChecks, stretch: StretchHorizontal };
	const Icon = $derived(ICONS[block.type] || Dumbbell);
	const exName = (it) => byKey[it.exercise]?.name || it.exercise || 'Übung wählen';
	const p = $derived(`blocks.${bi}`);
	const blockErr = $derived(Object.keys(errs).some((k) => k === `${p}.name` || k === `${p}.hint` || k === `${p}.items`));
	const itemErr = (ii) => Object.keys(errs).some((k) => k.startsWith(`${p}.items.${ii}.`));
	const cardioErr = $derived(Object.keys(errs).some((k) => k.startsWith(`${p}.`) && !k.startsWith(`${p}.items.`) && k !== `${p}.name` && k !== `${p}.hint`));

	const n = (v) => String(v ?? '').trim();
	const range = (a, b) => (n(b) && n(b) !== n(a) ? `${n(a)}–${n(b)}` : n(a));
	const dec = (v) => n(v).replace('.', ',');

	const summary = $derived.by(() => {
		// Schätzung inkl. Pausen und Wechsel zum nächsten Block (routine.js `blockMinutesList`), damit die Blöcke zusammen
		// die Kopfzeile ergeben. Cardio: die reine Dauer steht in der Gerätezeile darunter; „ca.“ nur, wenn ein Wechsel dazukommt.
		if (block.type === 'cardio') {
			const pure = Number(n(block.minutes)) || 0;
			if (!minutes || !pure) return `${n(block.minutes) || '?'} min`;
			return minutes === pure ? `${pure} min` : `ca. ${minutes} min`;
		}
		const k = block.items.length;
		// Statt der Anzahl (die Liste darunter zeigt sie); kurz, damit der Blockname auch bei 360 px Platz hat. Ohne Übungen keine Zeit.
		return k && minutes ? `ca. ${minutes} min` : k === 1 ? '1 Übung' : `${k} Übungen`;
	});

	const cardioLine = $derived.by(() => {
		if (block.type !== 'cardio') return '';
		const role = block.role === 'main' ? (block.zone2 ? 'Zone 2' : 'Hauptteil') : ROLES.find((r) => r.key === block.role)?.label || '';
		const parts = [activityLabel(block.activity) || 'Gerät frei', `${n(block.minutes) || '?'} min`, role];
		if (n(block.speed_kmh)) parts.push(`${dec(block.speed_kmh)} km/h`);
		if (n(block.incline_pct)) parts.push(`${dec(block.incline_pct)} %`);
		if (n(block.watts)) parts.push(`${dec(block.watts)} W`);
		return parts.join(' · ');
	});

	function meta(it, ii) {
		const time = trackingOf(byKey[it.exercise]) === 'time';
		if (block.type === 'stretch') {
			const s = Number(it.sets) > 1 ? `${n(it.sets)} × ` : '';
			return `${s}${n(it.hold) || '?'} s${it.side ? ' je Seite' : ''}`;
		}
		const reps = `${n(it.sets) || '?'} × ${range(it.repsFrom, it.repsTo) || '?'}${time ? ' s' : ''}`;
		if (block.type === 'check') return reps;
		const head = time ? `${reps} halten` : reps;
		if (linked(block.items, ii)) return `${head} · direkt weiter`;
		const rest = Number(n(it.rest)) || 0;
		return rest ? `${head} · ${rest} s Pause` : `${head} · ohne Pause`;
	}
	const letterOf = (it) => (block.type === 'sets' && it.group ? it.group : '');
	const groupPos = (ii) => {
		const it = block.items[ii];
		if (!letterOf(it)) return '';
		const first = ii === 0 || block.items[ii - 1].group !== it.group;
		const last = !linked(block.items, ii);
		return first && last ? '' : first ? 'gfirst' : last ? 'glast' : 'gmid';
	};
	const emptyText = { sets: 'Noch keine Übung.', check: 'Noch keine Übung.', stretch: 'Noch keine Übung.' };
</script>

<article class="bcard card" class:optional={block.optional} aria-label="Block {block.name || roleName(block.role, block.zone2)}">
	<div class="bhead">
		<button {...grip}><GripVertical aria-hidden="true" /></button>
		<span class="ticon" aria-hidden="true"><Icon /></span>
		<span class="bname">
			<b>{block.name || 'Ohne Namen'}</b>
			{#if block.optional}<small>weglassbar</small>{/if}
		</span>
		<span class="bsum">{summary}</span>
		<button class="bmore" aria-label="Block {block.name} bearbeiten{blockErr ? ', bitte prüfen' : ''}" data-invalid={blockErr || undefined} onclick={() => onmenu?.(bi)}><Ellipsis aria-hidden="true" /></button>
	</div>
	{#if block.hint}<p class="bhint">{block.hint}</p>{/if}

	{#if block.type === 'cardio'}
		<button class="crow" data-invalid={cardioErr || undefined} onclick={() => oncardio?.(bi)}>
			<span>{cardioLine}{#if cardioErr}<span class="sr">, bitte prüfen</span>{/if}</span>
			<ChevronRight class="chev" aria-hidden="true" />
		</button>
	{:else}
		{#if block.items.length}
			<SortList items={block.items} key={(it) => it.id} label={exName} onmove={(from, to) => onmoveitem?.(bi, from, to)} class="items">
				{#snippet row(it, ii, igrip)}
					<div class="irow {groupPos(ii)}">
						<button {...igrip}><GripVertical aria-hidden="true" /></button>
						<button class="ibtn" data-invalid={itemErr(ii) || undefined} onclick={() => onitem?.(bi, ii)}>
							{#if letterOf(it)}<span class="letter" aria-hidden="true">{letterOf(it)}</span>{/if}
							<span class="itx">
								<b>{exName(it)}</b>
								<small>{meta(it, ii)}{#if letterOf(it)}<span class="sr">, Supersatz {letterOf(it)}</span>{/if}{#if itemErr(ii)}<span class="sr">, bitte prüfen</span>{/if}</small>
							</span>
						</button>
					</div>
					{#if block.type === 'sets' && ii < block.items.length - 1}
						{@const on = linked(block.items, ii)}
						<button
							class="linkbtn"
							class:on
							aria-label={on ? `Supersatz zwischen ${exName(it)} und ${exName(block.items[ii + 1])} lösen` : `${exName(it)} mit ${exName(block.items[ii + 1])} als Supersatz verbinden`}
							onclick={() => onlink?.(bi, ii, !on)}
						>
							{#if on}<Unlink2 aria-hidden="true" />{:else}<Link2 aria-hidden="true" />{/if}
						</button>
					{/if}
				{/snippet}
			</SortList>
		{:else}
			<p class="empty">{emptyText[block.type]}</p>
		{/if}
		<button class="addit" onclick={() => onadd?.(bi)}><Plus aria-hidden="true" />{block.items.length ? 'Übungen hinzufügen' : 'Übung'}</button>
	{/if}
</article>

<style>
	.bcard { padding: 0; overflow: visible; }
	.bhead { display: flex; align-items: center; gap: 4px; min-height: 52px; padding: 4px 4px 4px 2px; }
	.ticon { flex: none; width: 32px; height: 32px; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--icon-soft); color: var(--icon); }
	.ticon :global(svg) { width: 18px; height: 18px; }
	.bname { flex: 1; min-width: 0; display: grid; line-height: 1.2; padding-left: 6px; }
	.bname b { font-size: 16px; font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
	.bname small { font-size: 12px; color: var(--mute); }
	.bsum { flex: none; font-size: 13px; color: var(--mute); }
	.bmore { flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: var(--mute); }
	.bmore :global(svg) { width: 22px; height: 22px; }
	.bmore[data-invalid] { color: var(--destructive-ink); }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	.bhint { margin: -4px 14px 8px 52px; font-size: 13px; color: var(--mute); line-height: 1.4; }
	.crow { width: calc(100% - 16px); margin: 0 8px 8px; min-height: 52px; justify-content: space-between; gap: 8px; padding: 6px 10px 6px 14px; background: var(--soft); border: 0; font-weight: 500; text-align: left; }
	.crow span { min-width: 0; }
	.crow :global(.chev) { width: 20px; height: 20px; color: var(--mute); flex: none; }
	.crow[data-invalid], .ibtn[data-invalid] { box-shadow: inset 0 0 0 2px var(--destructive); }
	:global(.sortlist.items) { border-top: 1px solid var(--line); }
	:global(.sortlist.items > li + li) { border-top: 1px solid var(--line); }
	.irow { position: relative; display: flex; align-items: center; gap: 0; min-height: 64px; padding: 0 4px 0 2px; background: var(--card); border-radius: 0; }
	.irow.gfirst::before, .irow.gmid::before, .irow.glast::before { content: ''; position: absolute; left: 0; width: 3px; background: var(--primary); }
	.irow.gfirst::before { top: 14px; bottom: -1px; border-radius: 2px 2px 0 0; }
	.irow.gmid::before { top: -1px; bottom: -1px; }
	.irow.glast::before { top: -1px; bottom: 14px; border-radius: 0 0 2px 2px; }
	.ibtn { flex: 1; min-width: 0; min-height: 60px; justify-content: flex-start; gap: 10px; padding: 6px 52px 6px 4px; border: 0; border-radius: var(--radius-control); background: transparent; text-align: left; font-weight: 400; }
	.letter { flex: none; width: 26px; height: 26px; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--primary); color: var(--primary-foreground); font: 700 14px var(--disp); }
	.itx { display: grid; min-width: 0; line-height: 1.25; }
	.itx b { font-size: 16px; font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
	.itx small { font-size: 13px; color: var(--mute); }
	/* Verbinden: 44 × 44 Trefferfläche, optisch ein kleiner Knopf auf der Trennlinie */
	.linkbtn {
		position: absolute; right: 10px; bottom: -22px; z-index: 2; width: 44px; height: 44px; min-height: 44px; padding: 0;
		border: 0; background: transparent; color: var(--mute); display: grid; place-items: center;
	}
	.linkbtn::before { content: ''; position: absolute; inset: 9px 4px; border-radius: var(--radius-control); background: var(--card); border: 1px solid var(--line); }
	.linkbtn :global(svg) { position: relative; width: 16px; height: 16px; }
	.linkbtn.on { color: var(--primary-ink); }
	.linkbtn.on::before { border-color: var(--primary); }
	:global(.sortlist[data-dragging]) .linkbtn { visibility: hidden; }
	.empty { margin: 0; padding: 6px 16px 2px; font-size: 14px; color: var(--mute); border-top: 1px solid var(--line); }
	.addit { width: calc(100% - 16px); margin: 8px; min-height: 52px; gap: 8px; border-style: dashed; background: transparent; color: var(--primary-ink); }
	.addit :global(svg) { width: 20px; height: 20px; }
	@media (hover: hover) and (pointer: fine) {
		.ibtn:hover, .crow:hover { background: var(--soft); }
		.crow:hover { filter: brightness(0.97); }
	}
</style>
