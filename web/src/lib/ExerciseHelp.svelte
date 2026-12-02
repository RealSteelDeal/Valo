<script>
	/** ex: Übung aus dem Katalog ({ name, hint, help }) oder null (geschlossen) */
	let { ex: current = null, onclose } = $props();
	import X from '@lucide/svelte/icons/x';
	import BottomSheet from './BottomSheet.svelte';
	import { holder } from './gesture.js';

	// Beim Ausblenden bleibt der Inhalt der zuletzt gezeigten Übung stehen.
	const keep = holder();
	const ex = $derived(keep(current));
</script>

<BottomSheet open={!!current} onclose={() => onclose?.()} title={ex?.name ?? ''}>
	{#snippet head()}
		<button class="close" aria-label="Hilfe schließen" onclick={() => onclose?.()}><X /></button>
	{/snippet}
	{#if ex}
		<div>
			{#if ex.help}
				<div class="body">
					<section>
						<h3>Gerät</h3>
						<p>{ex.help.geraet}</p>
					</section>
					<section>
						<h3>So geht's</h3>
						<ol>{#each ex.help.ausfuehrung as step, i (i)}<li>{step}</li>{/each}</ol>
					</section>
					{#if ex.help.schulter}
						<section class="shoulder">
							<h3>Schulter</h3>
							<p>{ex.help.schulter}</p>
						</section>
					{/if}
					{#if ex.help.fehler?.length}
						<section>
							<h3>Typische Fehler</h3>
							<ul>{#each ex.help.fehler as f, i (i)}<li>{f}</li>{/each}</ul>
						</section>
					{/if}
					{#if ex.altNames?.length}
						<section>
							<h3>Gerät besetzt? Alternativen</h3>
							<ul>{#each ex.altNames as a, i (i)}<li>{a}</li>{/each}</ul>
							<p class="note tight">Auf der Übungskarte über das Tauschen-Symbol wechseln.</p>
						</section>
					{:else if ex.help.alternativen?.length}
						<section>
							<h3>Gerät besetzt? Alternativen</h3>
							<ul>{#each ex.help.alternativen as a, i (i)}<li>{a}</li>{/each}</ul>
						</section>
					{/if}
					<p class="note">Allgemeine Hinweise, nicht fachlich geprüft. Im Zweifel mit Physio oder Trainer abstimmen.</p>
				</div>
			{:else}
				<div class="body">
					{#if ex.hint}<p>{ex.hint}</p>{/if}
					<p class="note">Zu dieser Übung gibt es noch keine ausführliche Hilfe. Online neu laden, dann wird sie nachgeladen.</p>
				</div>
			{/if}
		</div>
	{/if}
</BottomSheet>

<style>
	.close { width: 44px; flex: none; padding: 0; border-radius: 50%; background: var(--soft); border: 0; }
	.close :global(svg) { width: 20px; height: 20px; }
	section { margin-top: 16px; }
	.body > section:first-child { margin-top: 4px; }
	h3 { font: 600 13px Inter, sans-serif; text-transform: uppercase; letter-spacing: .06em; color: var(--mute); margin: 0 0 6px; }
	p { margin: 0; }
	ol, ul { margin: 0; padding-left: 22px; display: grid; gap: 6px; }
	.shoulder { background: var(--soft); border-left: 4px solid var(--acc); border-radius: 10px; padding: 10px 12px; }
	.shoulder h3 { color: var(--ink); }
	.note { margin-top: 18px; font-size: 13px; color: var(--mute); }
	.note.tight { margin-top: 6px; }
</style>
