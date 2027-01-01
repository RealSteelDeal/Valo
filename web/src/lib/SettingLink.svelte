<!--
	Zeile der Einstellungen (28. 12. 2026), seit 1. 1. 2027 auch der Übersicht „Übung bearbeiten“: Symbol, Titel, rechts der Stand in einem Wort, Pfeil. Führt auf eine Seite (`href`)
	oder löst etwas aus (`onclick`, dann als Knopf). `todo`: Der Stand ist eine Aufforderung („Einschalten“) und steht in der
	Aktionsfarbe. `flags` = [{ text, tone }] wie bei Disclosure: Handlungsbedarf unter dem Titel, nie gekürzt.
	Ohne `href` und `onclick` nur Anzeige (E-Mail), ohne Pfeil.
-->
<script>
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Info from '@lucide/svelte/icons/info';
	import CircleAlert from '@lucide/svelte/icons/circle-exclamation-point';

	let { title, value = '', icon: Icon = undefined, href = undefined, onclick = undefined, todo = false, error = false, danger = false, flags = [], chevron = true, ...rest } = $props();
	const tag = $derived(href ? 'a' : onclick ? 'button' : 'div');
	const link = $derived(!!(href || onclick));
</script>

<svelte:element this={tag} class="tl-acc-link srow{danger ? ' srow--danger' : ''}" {href} type={tag === 'button' ? 'button' : undefined} {onclick} {...rest}>
	{#if Icon}<span class="dc-icon" aria-hidden="true"><Icon /></span>{/if}
	<span class="sbody">
		<span class="sline">
			<span class="dc-title">{title}</span>
			{#if value}<span class="sr-only">:{' '}</span><span class="sval" class:todo class:err={error} data-value>{value}</span>{/if}
		</span>
		{#if flags.length}
			<span class="tl-flags">
				{#each flags as f (f.text)}<span class="sr-only">{', '}</span><span class="tl-flag tl-flag--{f.tone}">{#if f.tone === 'error'}<CircleAlert aria-hidden="true" />{:else}<Info aria-hidden="true" />{/if}{f.text}</span>{/each}
			</span>
		{/if}
	</span>
	{#if link && chevron}<ChevronRight class="dc-chev" aria-hidden="true" />{/if}
</svelte:element>

<style>
	.srow { width: 100%; min-height: 48px; padding: 6px 14px; border: 0; background: transparent; box-shadow: none; text-align: left; justify-content: flex-start; font: inherit; cursor: pointer; }
	div.srow { cursor: default; }
	:global(.tl-acc) > .srow { border-radius: 0; }
	:global(.tl-acc) > .srow:not(:first-child) { border-top: 1px solid var(--border); }
	.sbody { flex: 1; min-width: 0; display: grid; gap: 2px; }
	/* passt der Stand nicht neben den Titel, rückt er darunter, statt gekürzt zu werden */
	.sline { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; }
	.sval { margin-left: auto; min-width: 0; text-align: right; font-size: var(--fs-md); color: var(--muted-foreground); overflow-wrap: anywhere; }
	.sval.todo { color: var(--primary-ink); font-weight: 600; }
	.sval.err { color: var(--destructive-ink); font-weight: 600; }
	.srow--danger .dc-icon, .srow--danger .dc-title { color: var(--destructive-ink); }
</style>
