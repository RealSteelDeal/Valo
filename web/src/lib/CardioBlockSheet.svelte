<script>
	import { radioGroup } from './radioGroup.js';
	// Sheet „Cardio“ eines Cardio-Blocks: Rolle, Aktivität, Dauer, optionale Intensität.
	// Das Merkmal `zone2` bleibt für alte Clients am Block (folgt der Rolle), ohne Schalter: seit 7. 12. 2026 zählt jede
	// Cardio-Minute zur Ausdauer.
	// Änderungen gehen als Teil-Objekt an onset; der Blockname folgt der Rolle, bis er von Hand geändert wurde.
	import BottomSheet from './BottomSheet.svelte';
	import Stepper from './Stepper.svelte';
	import { ACTIVITIES, presetFields, ROWING_HINT } from './cardio.js';
	import ActivityIcon from './ActivityIcon.svelte';
	import { ROLES, roleName } from './routine.js';
	import { holder } from './gesture.js';
	import Check from '@lucide/svelte/icons/check';
	import Chip from '$lib/Chip.svelte';

	let { open = false, block = null, bi = 0, errs = {}, onset, onclose } = $props();

	const keep = holder();
	const b = $derived(keep(open ? block : null));
	const err = (f) => errs[`blocks.${bi}.${f}`] || '';
	const FIELD = { speed_kmh: ['km/h', 'z.\u00a0B. 5,5'], incline_pct: ['Steigung %', 'z.\u00a0B. 8'], watts: ['Watt', 'z.\u00a0B. 100'] };

	function set(patch) {
		const next = { ...b, ...patch };
		if (b.nameAuto && ('role' in patch || 'zone2' in patch)) patch.name = roleName(next.role);
		onset?.(patch);
	}
	const setRole = (role) => role !== b.role && set({ role, zone2: role === 'main' });
</script>

<BottomSheet {open} {onclose} title="Ausdauer-Teil">
	{#if b}
		<div class="cform">
			<div class="fld">
				<span class="lbl" id="role-l">Wofür</span>
				<div class="chips" role="radiogroup" use:radioGroup aria-labelledby="role-l">
					{#each ROLES as r (r.key)}
						<Chip class="chip" checked={b.role === r.key} glow={false} onclick={() => setRole(r.key)}>{r.label}</Chip>
					{/each}
				</div>
			</div>

			<div class="fld">
				<span class="lbl" id="act-l">Gerät</span>
				<div class="acts" role="radiogroup" use:radioGroup aria-labelledby="act-l">
					{#each [{ key: '', label: 'Gerät nach Wahl' }, ...ACTIVITIES] as a (a.key)}
						<button type="button" role="radio" class="act" aria-checked={b.activity === a.key} onclick={() => set({ activity: a.key })}>
							<ActivityIcon key={a.key} />
							<span>{a.label}</span>
							{#if b.activity === a.key}<Check class="ok" aria-hidden="true" />{/if}
						</button>
					{/each}
				</div>
				{#if b.activity === 'rudern'}<p class="hint">{ROWING_HINT}</p>{:else if !b.activity}<p class="hint">In der Einheit ist das Gerät vom letzten Mal vorgewählt.</p>{/if}
			</div>

			<div class="fld">
				<span class="lbl">Dauer</span>
				<Stepper value={b.minutes} min={1} max={180} steps={[5, 1]} unit="min" label="Dauer" invalid={!!err('minutes')} onchange={(v) => set({ minutes: v })} />
				{#if err('minutes')}<small class="ferr">{err('minutes')}</small>{/if}
			</div>

			{#if presetFields(b.activity).length}
				<div class="fld">
					<span class="lbl">Gerätewerte (optional)</span>
					<div class="ints">
						{#each presetFields(b.activity) as f (f)}
							<label>
								<span>{FIELD[f][0]}</span>
								<input inputmode="decimal" enterkeyhint="done" placeholder={FIELD[f][1]} value={b[f]} aria-invalid={!!err(f)} oninput={(e) => set({ [f]: e.currentTarget.value })} />
								{#if err(f)}<small class="ferr">{err(f)}</small>{/if}
							</label>
						{/each}
					</div>
				</div>
			{/if}

		</div>
	{/if}
</BottomSheet>

<style>
	.cform { display: grid; gap: 18px; }
	.fld { display: grid; gap: 8px; }
	.lbl { font-weight: 600; }
	.chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
	.chips :global(.chip) { padding: 0 8px; }
	.acts { display: grid; gap: 2px; }
	.act { justify-content: space-between; gap: 10px; min-height: 48px; padding: 4px 10px; border: 0; background: transparent; text-align: left; font-weight: 500; font-size: var(--fs-lg); }
	.act[aria-checked='true'] { background: var(--muted); }
	.act :global(.ok) { width: 22px; height: 22px; color: var(--icon); flex: none; }
	.act :global(.act-ico) { width: 22px; height: 22px; flex: none; color: var(--muted-foreground); }
	.act[aria-checked='true'] :global(.act-ico) { color: var(--foreground); }
	.act span { flex: 1; min-width: 0; }
	.hint { margin: 0; font-size: var(--fs-sm); color: var(--muted-foreground); }
	.ints { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
	.ints label { display: grid; gap: 4px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.ints input { width: 100%; }
	.ferr { color: var(--destructive-ink); font-size: var(--fs-sm); }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
</style>
