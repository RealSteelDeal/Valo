<!--
	Abweichungen einer Einheit von ihrer Routine als offene Karte (Lukas 20. 12. 2026, Skizze A): Titel, je Änderung eine Zeile
	mit Symbol (Tausch, Pause, dazu), darunter „In die Routine übernehmen …“ und optional „Als neue Routine speichern“.
	Abschluss der Einheit und Verlauf ▸ Einheit bearbeiten nutzen dieselbe Karte. Ohne Netz gesperrt mit Hinweis (M-06).
-->
<script>
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import Timer from '@lucide/svelte/icons/timer';
	import Plus from '@lucide/svelte/icons/plus';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import { net } from './net.svelte.js';

	let { title, edits = [], ontake, oncopy = null, note = '', offline = '', testid = undefined } = $props();
</script>

<div class="takecard" data-testid={testid}>
	<p class="tk-title"><ArrowLeftRight aria-hidden="true" />{title}</p>
	<ul class="tk-list">
		{#each edits as e, i (i)}
			<li>{#if e.type === 'swap'}<ArrowLeftRight aria-hidden="true" />{:else if e.type === 'rest'}<Timer aria-hidden="true" />{:else}<Plus aria-hidden="true" />{/if}{e.text}</li>
		{/each}
	</ul>
	<button class="secondary" disabled={!net.online} aria-haspopup="dialog" onclick={ontake}>In die Routine übernehmen …</button>
	{#if oncopy}<button class="tl-textbtn tk-copy" disabled={!net.online} aria-haspopup="dialog" onclick={oncopy}>Als neue Routine speichern</button>{/if}
	{#if !net.online}<p class="tl-netonly mute" role="status"><CloudOff aria-hidden="true" />{offline}</p>{:else if note}<p class="mute tk-note">{note}</p>{/if}
</div>

<style>
	.takecard { display: grid; gap: 8px; margin: 16px 0 12px; padding: 12px 14px 14px; border: 1.5px solid var(--primary); border-radius: var(--radius-control); background: var(--card); }
	.tk-title { display: flex; align-items: center; gap: 8px; margin: 0; font-size: var(--fs-lg); font-weight: 600; }
	.tk-title :global(svg) { width: 18px; height: 18px; flex: none; }
	.tk-list { margin: 0; padding: 0; list-style: none; }
	.tk-list li { display: flex; align-items: baseline; gap: 8px; padding: 6px 0; border-top: 1px solid var(--border); font-size: var(--fs-md); }
	.tk-list li:first-child { border-top: 0; }
	.tk-list li :global(svg) { width: 14px; height: 14px; flex: none; color: var(--primary-ink); transform: translateY(2px); }
	.tk-copy { justify-self: center; }
	.tk-note { margin: 0; font-size: var(--fs-sm); }
	.tl-netonly { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--muted-foreground); }
	.tl-netonly :global(svg) { width: 16px; height: 16px; flex: none; }
</style>
