<script>
	// Inhalt der Anleitung zu einer Übung: Bild (ExerciseMedia), Ausführung, Schulter, Fehler, dann
	// Muskelgruppen, Gerät, Belastung, Alternativen, Art und Bildnachweis (Reihenfolge Lukas 31. 12. 2026). Genutzt im Reiter „Anleitung“ der Übungsseite (ExerciseSheet) und in der Anleitung im Picker.
	import { KIND_LABELS, patternOf, patternLabel, stressOf } from './exercises.js';
	import { muscleLabel } from './muscles.js';
	import { stressLabel } from './coach.js';
	import { gearText } from './gear.js';
	import ExerciseMedia from './ExerciseMedia.svelte';

	/** ex: { name, kind, hint, help, muscles, primary?, pattern?, stress?, tracking, user, altNames? } */
	/** onswap: nur in der laufenden Einheit – öffnet das Tauschen direkt (UX-Prüfung E44) */
	let { ex, onswap = null } = $props();
	// Hauptmuskel zuerst und markiert, sobald es mehrere gibt
	const muscles = $derived.by(() => {
		const list = (ex?.muscles || []).filter((m) => muscleLabel(m));
		const primary = ex?.primary && list.includes(ex.primary) ? ex.primary : '';
		if (!primary || list.length < 2) return list.map(muscleLabel);
		return [`${muscleLabel(primary)} (Haupt)`, ...list.filter((m) => m !== primary).map(muscleLabel)];
	});
	const pattern = $derived(ex?.kind === 'kraft' ? patternLabel(patternOf(ex)) : '');
	const stress = $derived(stressOf(ex).map(stressLabel).filter(Boolean));
	const gear = $derived(gearText(ex));
	const meta = $derived([KIND_LABELS[ex?.kind], pattern ? `Bewegung: ${pattern}` : ''].filter(Boolean).join(' · '));
	const steps = $derived(ex?.help?.ausfuehrung || []);
</script>

{#if ex}
	<div class="body">
		{#key ex.key}<ExerciseMedia {ex}>
		{#if !ex.help?.geraet && ex.hint}
			<section>
				<h3>Hinweis</h3>
				<p>{ex.hint}</p>
			</section>
		{/if}
		{#if steps.length}
			<section>
				<h3>So geht’s</h3>
				<ol>{#each steps as step, i (i)}<li>{step}</li>{/each}</ol>
			</section>
		{/if}
		{#if ex.help?.schulter}
			<section class="shoulder">
				<h3>Schulter</h3>
				<p>{ex.help.schulter}</p>
			</section>
		{/if}
		{#if ex.help?.fehler?.length}
			<section>
				<h3>Typische Fehler</h3>
				<ul>{#each ex.help.fehler as f, i (i)}<li>{f}</li>{/each}</ul>
			</section>
		{/if}
		{#if muscles.length}
			<section>
				<h3>Muskelgruppen</h3>
				<p>{muscles.join(', ')}</p>
			</section>
		{/if}
		{#if gear || ex.help?.geraet}
			<section>
				<h3>Gerät</h3>
				{#if gear}<p class="gear">{gear}</p>{/if}
				{#if ex.help?.geraet}<p>{ex.help.geraet}</p>{/if}
			</section>
		{/if}
		{#if stress.length}
			<section>
				<h3>Belastung</h3>
				<p>{stress.join(' · ')}</p>
			</section>
		{/if}
		{#if ex.altNames?.length}
			<section>
				<h3>Gerät besetzt? Alternativen</h3>
				<ul>{#each ex.altNames as a, i (i)}<li>{a}</li>{/each}</ul>
				{#if onswap}<button class="swap" onclick={onswap}>Übung tauschen</button>{/if}
			</section>
		{:else if ex.help?.alternativen?.length}
			<section>
				<h3>Gerät besetzt? Alternativen</h3>
				<ul>{#each ex.help.alternativen as a, i (i)}<li>{a}</li>{/each}</ul>
			</section>
		{/if}
		<!-- Kenndaten ganz unten: Wer im Studio nachschaut, will wissen, wie es geht (31. 12. 2026) -->
		{#if meta}<p class="meta">{meta}</p>{/if}
		{#if ex.user}
			<p class="note">Eigene Übung.</p>
		{:else if ex.help?.geraet}
			<p class="note">Allgemeines Trainingswissen, nicht fachlich geprüft. Im Zweifel mit dem Behandlungsteam klären.</p>
		{:else}
			<p class="note">Zu dieser Übung gibt es noch keine ausführliche Anleitung. Mit Netz neu laden, dann kommt sie nach.</p>
		{/if}
		</ExerciseMedia>{/key}
	</div>
{/if}

<style>
	.swap { margin-top: 8px; width: 100%; }
	section { margin-top: 16px; }
	.meta { margin: 18px 0 0; font-size: var(--fs-md); color: var(--muted-foreground); }
	.body > section:first-child { margin-top: 4px; }
	h3 { font: 600 var(--fs-sm) var(--font-sans); text-transform: uppercase; letter-spacing: .06em; color: var(--muted-foreground); margin: 0 0 6px; }
	p { margin: 0; }
	.gear { font-weight: 600; }
	.gear + p { margin-top: 4px; }
	ol, ul { margin: 0; padding-left: 22px; display: grid; gap: 6px; }
	.shoulder { background: var(--muted); border-left: 4px solid var(--primary); border-radius: var(--radius-control); padding: 10px 12px; }
	.shoulder h3 { color: var(--foreground); }
	.note { margin-top: 18px; font-size: var(--fs-sm); color: var(--muted-foreground); }
</style>
