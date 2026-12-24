<script>
	// Ein Block im Routineneditor: Kopfzeile (Typ, Name, Zusammenfassung, Menü) und darunter die Cardio-Zeile bzw. die
	// Übungszeilen mit Supersatz-Buchstabe und Leiste und „direkt weiter“ / „90 s Pause“. Griffe an Block und Übungen nur im
	// Sortier-Modus (Verschlanken N22, `sorting`); Verbinden zum Supersatz im Sheet der Übung (Einfach 3.9).
	// Alle Änderungen meldet die Karte nach oben; die Seite hält das Formular.
	import SortList from './SortList.svelte';
	import { activityLabel } from './cardio.js';
	import { roleName, ROLES, linked } from './routine.js';
	import { trackingOf } from './exercises.js';
	import { keepRange } from './format.js';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import ShieldExclamationPoint from '@lucide/svelte/icons/shield-exclamation-point';
	import ShieldQuestionMark from '@lucide/svelte/icons/shield-question-mark';

	// flags = { avoid: Set, ask: Set } aus dem Routinen-Check: Markierung an der Übungszeile (wie im Picker, N9)
	let { block, bi, grip, sorting = false, byKey = {}, errs = {}, flags = null, minutes = 0, onmenu, oncardio, onitem, onadd, onmoveitem } = $props();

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
		// die Kopfzeile ergeben. Cardio: die reine Dauer steht in der Gerätezeile darunter; kommt ein Wechsel dazu, sagt
		// die Kopfzeile das (sonst stand „ca. 12 min“ ohne Erklärung über „10 min“, UX-Prüfung S34).
		if (block.type === 'cardio') {
			const pure = Number(n(block.minutes)) || 0;
			if (!minutes || !pure) return `${n(block.minutes) || '?'}\u00a0min`;
			return minutes <= pure ? `${pure}\u00a0min` : `ca. ${minutes}\u00a0min inkl. Wechsel`;
		}
		const k = block.items.length;
		// Statt der Anzahl (die Liste darunter zeigt sie); kurz, damit der Blockname auch bei 360 px Platz hat. Ohne Übungen keine Zeit.
		// `minutes` kommt in 5er-Schritten (Editor); ein kurzer Block mit 0 heißt „unter 5 min“
		if (k) return minutes ? `ca. ${minutes}\u00a0min` : 'unter 5\u00a0min';
		return '0 Übungen';
	});

	const cardioLine = $derived.by(() => {
		if (block.type !== 'cardio') return '';
		// Rolle nur, wenn der Blockname sie nicht schon sagt (Block „Ausdauer“ nicht noch einmal „· Ausdauer“, S34)
		const role = block.role === 'main' ? 'Ausdauer' : ROLES.find((r) => r.key === block.role)?.label || '';
		const parts = [activityLabel(block.activity) || 'Gerät nach Wahl', `${n(block.minutes) || '?'}\u00a0min`, role.toLowerCase() === n(block.name).toLowerCase() ? '' : role].filter(Boolean);
		if (n(block.speed_kmh)) parts.push(`${dec(block.speed_kmh)}\u00a0km/h`);
		if (n(block.incline_pct)) parts.push(`${dec(block.incline_pct)}\u00a0%`);
		if (n(block.watts)) parts.push(`${dec(block.watts)}\u00a0W`);
		return parts.join(' · ');
	});

	function meta(it, ii) {
		const time = trackingOf(byKey[it.exercise]) === 'time';
		if (block.type === 'stretch') {
			const s = Number(it.sets) > 1 ? `${n(it.sets)} × ` : '';
			return `${s}${n(it.hold) || '?'}\u00a0s${it.side ? ' je Seite' : ''}`;
		}
		const reps = `${n(it.sets) || '?'}\u00a0×\u00a0${keepRange(range(it.repsFrom, it.repsTo) || '?')}${time ? '\u00a0s' : ''}`;
		if (block.type === 'check') return reps;
		const head = time ? `${reps} halten` : reps;
		if (linked(block.items, ii)) return `${head} · direkt weiter`;
		const rest = Number(n(it.rest)) || 0;
		return rest ? `${head} · ${rest}\u00a0s Pause` : `${head} · ohne Pause`;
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

<article class="bcard card" class:optional={block.optional} aria-label="Block {block.name || roleName(block.role)}">
	<div class="bhead">
		{#if grip}<button {...grip}><GripVertical aria-hidden="true" /></button>{/if}
		<span class="ticon" aria-hidden="true"><Icon /></span>
		<span class="bname">
			<b>{block.name || 'Ohne Namen'}</b>
			{#if block.optional}<small>weglassbar</small>{/if}
		</span>
		<span class="bsum">{summary}</span>
		<button class="bmore" aria-label="Block {block.name} bearbeiten{blockErr ? ', bitte prüfen' : ''}" data-invalid={blockErr || undefined} onclick={() => onmenu?.(bi)}><Ellipsis aria-hidden="true" /></button>
	</div>
	{#if block.hint}<p class="bhint" class:sorting={!!grip}>{block.hint}</p>{/if}

	{#if block.type === 'cardio'}
		<button class="crow" data-invalid={cardioErr || undefined} onclick={() => oncardio?.(bi)}>
			<span>{cardioLine}{#if cardioErr}<span class="sr">, bitte prüfen</span>{/if}</span>
			<ChevronRight class="chev" aria-hidden="true" />
		</button>
	{:else}
		{#if block.items.length}
			<SortList items={block.items} key={(it) => it.id} label={exName} onmove={(from, to) => onmoveitem?.(bi, from, to)} class="items" {sorting}>
				{#snippet row(it, ii, igrip)}
					<div class="irow {groupPos(ii)}" data-g={letterOf(it) || undefined}>
						{#if igrip}<button {...igrip}><GripVertical aria-hidden="true" /></button>{/if}
						<button class="ibtn" data-invalid={itemErr(ii) || undefined} onclick={() => onitem?.(bi, ii)}>
							{#if letterOf(it)}<span class="letter" data-g={letterOf(it)} aria-hidden="true">{letterOf(it)}</span>{/if}
							<span class="itx">
								<b>{exName(it)}</b>
								<small>{meta(it, ii)}{#if letterOf(it)}<span class="sr">, Supersatz {letterOf(it)}</span>{/if}{#if itemErr(ii)}<span class="sr">, bitte prüfen</span>{/if}</small>
								{#if flags?.avoid?.has(it.exercise)}<small class="tl-flag tl-flag--avoid iflag"><ShieldExclamationPoint aria-hidden="true" />Meiden</small>
								{:else if flags?.ask?.has(it.exercise)}<small class="tl-flag tl-flag--ask iflag"><ShieldQuestionMark aria-hidden="true" />Mit Behandlungsteam klären</small>{/if}
							</span>
						</button>
					</div>
				{/snippet}
			</SortList>
		{:else}
			<p class="empty">{emptyText[block.type]}</p>
		{/if}
		<button class="addit" onclick={() => onadd?.(bi)}><Plus aria-hidden="true" />{block.items.length ? 'Übungen hinzufügen' : 'Übung hinzufügen'}</button>
	{/if}
</article>

<style>
	.bcard { padding: 0; overflow: visible; }
	.bhead { display: flex; align-items: center; gap: 4px; min-height: 52px; padding: 4px 4px 4px 10px; }
	.bhead :global(.grip) { margin-left: -8px; }
	.ticon { flex: none; width: 32px; height: 32px; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--icon-soft); color: var(--icon); }
	.ticon :global(svg) { width: 18px; height: 18px; }
	.bname { flex: 1; min-width: 0; display: grid; line-height: 1.2; padding-left: 6px; }
	.bname b { font-size: var(--fs-lg); font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
	.bname small { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.bsum { flex: none; max-width: 8.5em; text-align: right; line-height: 1.3; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.bmore { flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: var(--muted-foreground); }
	.bmore :global(svg) { width: 22px; height: 22px; }
	.bmore[data-invalid] { color: var(--destructive-ink); }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	/* Bündig mit dem Blocknamen: Rand 10 + Icon 32 + Abstand 4 + 6; im Sortieren-Modus dazu der Griff (44 − 8 + 4) (Korrektur B2, B40) */
	.bhint { margin: -4px 14px 8px 52px; font-size: var(--fs-sm); color: var(--muted-foreground); line-height: 1.4; }
	.bhint.sorting { margin-left: calc(52px + 44px - 8px + 4px); }
	.crow { width: calc(100% - 16px); margin: 0 8px 8px; min-height: 52px; justify-content: space-between; gap: 8px; padding: 6px 10px 6px 14px; background: var(--muted); border: 0; font-weight: 500; text-align: left; }
	.crow span { min-width: 0; }
	.crow :global(.chev) { width: 20px; height: 20px; color: var(--muted-foreground); flex: none; }
	.crow[data-invalid], .ibtn[data-invalid] { box-shadow: inset 0 0 0 2px var(--destructive); }
	:global(.sortlist.items) { border-top: 1px solid var(--border); }
	:global(.sortlist.items > li + li) { border-top: 1px solid var(--border); }
	.irow { position: relative; display: flex; align-items: center; gap: 0; min-height: var(--row-min-sub); padding: 0 4px 0 8px; background: var(--card); border-radius: 0; }
	/* Balken in der Gruppenfarbe wie der Buchstabe (S34; vorher alle --primary), ab E neutral */
	.irow.gfirst::before, .irow.gmid::before, .irow.glast::before { content: ''; position: absolute; left: 0; width: 3px; background: var(--muted-foreground); }
	.irow.gfirst::before { top: 14px; bottom: -1px; border-radius: 2px 2px 0 0; }
	.irow.gmid::before { top: -1px; bottom: -1px; }
	.irow.glast::before { top: -1px; bottom: 14px; border-radius: 0 0 2px 2px; }
	.ibtn { flex: 1; min-width: 0; min-height: var(--row-min-sub); justify-content: flex-start; gap: 10px; padding: 6px 8px 6px 4px; border: 0; border-radius: var(--radius-control); background: transparent; text-align: left; font-weight: 400; }
	/* Supersatz-Buchstabe in der Gruppenfarbe wie in der Einheit (--group-a…d, Korrektur B11); ab E neutral */
	.letter { flex: none; width: 26px; height: 26px; display: grid; place-items: center; border-radius: var(--radius-control); background: var(--muted); color: var(--foreground); font: 700 var(--fs-md) var(--font-display); }
	.letter[data-g='A'] { background: var(--group-a); color: var(--on-group-a); }
	.letter[data-g='B'] { background: var(--group-b); color: var(--on-group-b); }
	.letter[data-g='C'] { background: var(--group-c); color: var(--on-group-c); }
	.letter[data-g='D'] { background: var(--group-d); color: var(--on-group-d); }
	/* Leiste des Supersatzes in derselben Gruppenfarbe (S34) */
	.irow[data-g='A']::before { background: var(--group-a); }
	.irow[data-g='B']::before { background: var(--group-b); }
	.irow[data-g='C']::before { background: var(--group-c); }
	.irow[data-g='D']::before { background: var(--group-d); }
	.itx { display: grid; min-width: 0; line-height: 1.25; }
	.itx b { font-size: var(--fs-lg); font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
	.itx small { font-size: var(--fs-sm); color: var(--muted-foreground); }
	/* Markierung an der Übung: Farbe der Rolle über -ink (die Komponentenregel oben wäre sonst spezifischer) */
	.itx small.iflag { font-weight: 600; }
	.itx small.iflag.tl-flag--avoid { color: var(--destructive-ink); }
	.itx small.iflag.tl-flag--ask { color: var(--info-ink); }
	.empty { margin: 0; padding: 6px 16px 2px; font-size: var(--fs-md); color: var(--muted-foreground); border-top: 1px solid var(--border); }
	.addit { width: calc(100% - 16px); margin: 8px; min-height: 52px; gap: 8px; border-style: dashed; background: transparent; color: var(--primary-ink); }
	.addit :global(svg) { width: 20px; height: 20px; }
	@media (hover: hover) and (pointer: fine) {
		.ibtn:hover, .crow:hover { background: var(--muted); }
		.crow:hover { filter: brightness(0.97); }
	}
</style>
