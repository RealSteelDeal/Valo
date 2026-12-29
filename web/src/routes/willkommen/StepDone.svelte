<script>
	import { routineLabel } from '$lib/routineName.js';
	import { WEEKDAYS } from '$lib/notify';
	import { dayShort } from '$lib/schedule';
	import OkText from '$lib/OkText.svelte';
	import { useOnb } from './context.js';

	// Schritt „Fertig“: angelegte Woche, Mitteilungen.
	const wz = useOnb();
	const done = $derived(wz.done);
	const weekDone = $derived(wz.weekDone);
	const remindLink = $derived(wz.remindLink);
	const planLine = $derived(wz.planLine);
	const todayRoutine = $derived(wz.todayRoutine);
	const nextTraining = $derived(wz.nextTraining);
</script>

<p class="ob-lead"><OkText ok saved text={[`${done?.kind === 'standard' ? 'Standardplan angelegt' : 'Routinen und Wochenplan angelegt'}${planLine ? ':' : '.'}`, planLine, todayRoutine ? `Heute ist ${routineLabel(todayRoutine.name)} dran.` : ''].filter(Boolean).join(' ')} /></p>
{#if done?.kind === 'standard'}<p class="ob-small">Alles lässt sich im Tab „Plan“ ändern.</p>{/if}
<ul class="ob-week" data-week-done>
	{#each weekDone.filter((w) => w.name) as w (w.day)}
		<li data-day={w.day}><b>{dayShort(w.day)}</b><span>{w.name}</span>{#if w.time}<small>{w.time}</small>{/if}</li>
	{/each}
	{#if weekDone.some((w) => !w.name)}
		{@const rest = weekDone.filter((w) => !w.name).map((w) => w.day)}
		<!-- Ruhetage in einer Zeile wie im Wochenplan (N25, Korrektur B14) -->
		<li class="rest restline" data-rest={rest.join(',')}><span aria-hidden="true">Ruhetage: {rest.map(dayShort).join(' · ')}</span><span class="sr-only">Ruhetage: {rest.map((d) => WEEKDAYS[d]).join(', ')}</span></li>
	{/if}
</ul>
{#if !todayRoutine && nextTraining}<p class="ob-small">Nächste Einheit: {nextTraining}</p>{/if}
{#if remindLink}
	<p class="ob-small">Zu diesen Uhrzeiten kann dich die App erinnern.</p>
	<a class="tl-textbtn" href="/einstellungen/mitteilungen">Mitteilungen einschalten</a>
{/if}

<style>
	.ob-lead { margin: 0; font-size: var(--fs-xl); line-height: 1.45; }
	.ob-small { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.ob-week { list-style: none; margin: 0; padding: 0 var(--card-pad); display: grid; border: var(--card-border-width, 1px) solid var(--border); border-radius: var(--card-radius); background: var(--card); }
	.ob-week li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 8px; align-items: baseline; padding: 8px 0; border-top: 1px solid var(--border); font-size: var(--fs-base); overflow-wrap: anywhere; }
	.ob-week li:first-child { border-top: 0; }
	.ob-week b { color: var(--muted-foreground); }
	.ob-week .rest span, .ob-week small { color: var(--muted-foreground); }
	.ob-week .restline { grid-template-columns: minmax(0, 1fr); }
</style>
