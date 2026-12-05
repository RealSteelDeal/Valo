<script>
	// Sheet „Cardio“ eines Cardio-Blocks: Rolle, Aktivität, Dauer, optionale Intensität, Zone 2.
	// Änderungen gehen als Teil-Objekt an onset; der Blockname folgt der Rolle, bis er von Hand geändert wurde.
	import BottomSheet from './BottomSheet.svelte';
	import Stepper from './Stepper.svelte';
	import { ACTIVITIES, activityFields, ROWING_HINT } from './cardio.js';
	import ActivityIcon from './ActivityIcon.svelte';
	import { ROLES, roleName } from './routine.js';
	import { holder } from './gesture.js';
	import Check from '@lucide/svelte/icons/check';
	import Chip from '$lib/Chip.svelte';

	let { open = false, block = null, bi = 0, errs = {}, onset, onclose } = $props();

	const keep = holder();
	const b = $derived(keep(open ? block : null));
	const err = (f) => errs[`blocks.${bi}.${f}`] || '';
	const FIELD = { speed_kmh: ['km/h', 'z. B. 5,5'], incline_pct: ['Steigung %', 'z. B. 8'], watts: ['Watt', 'z. B. 100'] };

	function set(patch) {
		const next = { ...b, ...patch };
		if (b.nameAuto && ('role' in patch || 'zone2' in patch)) patch.name = roleName(next.role, next.zone2);
		onset?.(patch);
	}
	const setRole = (role) => role !== b.role && set({ role, zone2: role === 'main' });
</script>

<BottomSheet {open} {onclose} title="Cardio">
	{#if b}
		<div class="cform">
			<div class="fld">
				<span class="lbl" id="role-l">Rolle</span>
				<div class="chips" role="group" aria-labelledby="role-l">
					{#each ROLES as r (r.key)}
						<Chip class="chip" pressed={b.role === r.key} onclick={() => setRole(r.key)}>{r.label}</Chip>
					{/each}
				</div>
			</div>

			<div class="fld">
				<span class="lbl" id="act-l">Aktivität</span>
				<div class="acts" role="radiogroup" aria-labelledby="act-l">
					{#each [{ key: '', label: 'Keine Vorgabe (zuletzt gewählt)' }, ...ACTIVITIES] as a (a.key)}
						<button type="button" role="radio" class="act" aria-checked={b.activity === a.key} onclick={() => set({ activity: a.key })}>
							<ActivityIcon key={a.key} />
							<span>{a.label}</span>
							{#if b.activity === a.key}<Check class="ok" aria-hidden="true" />{/if}
						</button>
					{/each}
				</div>
				{#if b.activity === 'rudern'}<p class="hint">{ROWING_HINT}</p>{/if}
			</div>

			<div class="fld">
				<span class="lbl">Dauer</span>
				<Stepper value={b.minutes} min={1} max={180} steps={[5, 1]} unit="min" label="Dauer" invalid={!!err('minutes')} onchange={(v) => set({ minutes: v })} />
				{#if err('minutes')}<small class="ferr">{err('minutes')}</small>{/if}
			</div>

			{#if activityFields(b.activity).length}
				<div class="fld">
					<span class="lbl">Intensität (optional)</span>
					<div class="ints">
						{#each activityFields(b.activity) as f (f)}
							<label>
								<span>{FIELD[f][0]}</span>
								<input inputmode="decimal" enterkeyhint="done" placeholder={FIELD[f][1]} value={b[f]} aria-invalid={!!err(f)} oninput={(e) => set({ [f]: e.currentTarget.value })} />
								{#if err(f)}<small class="ferr">{err(f)}</small>{/if}
							</label>
						{/each}
					</div>
				</div>
			{/if}

			<label class="switchrow">
				<span><b>Zählt als Zone 2</b><small>{b.zone2 ? 'Minuten zählen ins Zone-2-Soll' : 'Zählt nicht ins Zone-2-Soll'}</small></span>
				<input type="checkbox" role="switch" class="switch" checked={b.zone2} onchange={(e) => set({ zone2: e.currentTarget.checked })} />
			</label>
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
	.act { justify-content: space-between; gap: 10px; min-height: 48px; padding: 4px 10px; border: 0; background: transparent; text-align: left; font-weight: 500; font-size: 16px; }
	.act[aria-checked='true'] { background: var(--soft); }
	.act :global(.ok) { width: 22px; height: 22px; color: var(--icon); flex: none; }
	.act :global(.act-ico) { width: 22px; height: 22px; flex: none; color: var(--mute); }
	.act[aria-checked='true'] :global(.act-ico) { color: var(--ink); }
	.act span { flex: 1; min-width: 0; }
	.hint { margin: 0; font-size: 13px; color: var(--mute); }
	.ints { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
	.ints label { display: grid; gap: 4px; font-size: 14px; color: var(--mute); }
	.ints input { width: 100%; }
	.ferr { color: var(--destructive-ink); font-size: 13px; }
	[aria-invalid='true'] { border-color: var(--destructive); border-width: 2px; }
	.switchrow { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: var(--row-min); cursor: pointer; }
	.switchrow b { display: block; font-size: 16px; }
	.switchrow small { display: block; font-size: 13px; color: var(--mute); }
</style>
