<!--
	Wiederherstellungscode anzeigen und bestätigen (freunde-e2e.md 5.3, 7.2, 7.7): 6 nummerierte Blöcke, „Kopieren“,
	„Als Datei sichern“, Häkchen „Ich habe den Code sicher notiert“ und ein Block zum Abtippen. Fehler erst nach dem
	Versuch (`tried`), geprüft über `codeErrors`. `replaces`: ein neuer Code ersetzt den bisherigen.
-->
<script>
	import { saveFile as giveOut, SHARE_FAILED } from './fileOut.js';
	import { codeBlock, codeErrors, CODE_BLOCKS, recoveryFileText, RECOVERY_FILE } from './vaultSetup.js';
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';

	let { code, block, noted = $bindable(false), typed = $bindable(''), tried = false, replaces = false } = $props();
	let copied = $state('');
	const blocks = $derived(code ? Array.from({ length: CODE_BLOCKS }, (_, i) => codeBlock(code, i)) : []);
	const errs = $derived(tried ? codeErrors({ code, block, noted, typed }) : { noted: '', block: '' });

	async function copy() {
		try {
			await navigator.clipboard.writeText(code);
			copied = 'Kopiert';
		} catch {
			copied = 'Kopieren ging nicht. Schreib den Code ab.';
		}
	}
	function saveFile() {
		// In der iPhone-App über das Teilen-Blatt (SW-05); ohne Weg ein Hinweis: abschreiben oder kopieren
		const blob = new Blob([recoveryFileText(code)], { type: 'text/plain;charset=utf-8' });
		giveOut(blob, RECOVERY_FILE)
			.then((r) => { if (r === 'none') copied = 'In der App lässt sich hier keine Datei sichern. Schreib den Code ab.'; })
			.catch(() => { copied = SHARE_FAILED; });
	}
</script>

<h2 class="steptitle">Schreib diesen Code auf</h2>
<p class="mute">
	Mit dem Wiederherstellungscode entsperrst du deine Angaben, wenn du die Passphrase vergisst. Er wird nur jetzt angezeigt.{#if replaces}{' '}Der bisherige Code gilt danach nicht mehr.{/if}
</p>
<ol class="codeblocks" aria-label="Wiederherstellungscode">
	{#each blocks as b, i (i)}<li><small>{i + 1}</small><span>{b}</span></li>{/each}
</ol>
<div class="codebtns">
	<button type="button" class="secondary" onclick={copy}><Copy aria-hidden="true" />Kopieren</button>
	<button type="button" class="secondary" onclick={saveFile}><Download aria-hidden="true" />Als Datei sichern</button>
</div>
{#if copied}<p class="mute" role="status">{copied}</p>{/if}
<label class="check">
	<input type="checkbox" bind:checked={noted} aria-invalid={!!errs.noted} aria-describedby={errs.noted ? 'rc-noted-err' : undefined} />
	<span>Ich habe den Code sicher notiert</span>
</label>
{#if errs.noted}<small class="perr" id="rc-noted-err">{errs.noted}</small>{/if}
<label class="fld">Zur Kontrolle: Block {block + 1} abtippen
	<input class="codein short" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6" bind:value={typed} aria-invalid={!!errs.block} />
	{#if errs.block}<small class="perr">{errs.block}</small>{/if}
</label>

<style>
	.steptitle { margin: 0; font-family: var(--font-heading); font-size: var(--section-title-size, var(--fs-2xl)); text-transform: uppercase; }
	p { margin: 0; font-size: var(--fs-base); line-height: 1.5; max-width: 65ch; }
	.mute { color: var(--muted-foreground); }
	.fld { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.fld small { font-weight: 400; font-size: var(--fs-sm); }
	.fld input[aria-invalid='true'] { border: 2px solid var(--destructive); }
	.perr { color: var(--destructive-ink); font-size: var(--fs-sm); }
	.codein { font-variant-numeric: tabular-nums; letter-spacing: 0.06em; text-transform: uppercase; }
	.codein.short { max-width: 10ch; }
	.codeblocks { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.codeblocks li { display: grid; gap: 2px; justify-items: center; padding: 8px 4px; border: 1px solid var(--control-border); border-radius: var(--card-radius); background: var(--card); }
	.codeblocks small { font-size: var(--fs-xs); color: var(--muted-foreground); }
	.codeblocks span { font-size: var(--fs-3xl); font-weight: 700; letter-spacing: 0.08em; font-variant-numeric: tabular-nums; }
	.codebtns { display: flex; flex-wrap: wrap; gap: 8px; }
	.codebtns button { display: inline-flex; gap: 6px; align-items: center; }
	.codebtns :global(svg) { width: 18px; height: 18px; }
	.check { display: flex; flex-direction: row; gap: 10px; align-items: center; min-height: 44px; font-size: var(--fs-base); }
	.check input { width: 22px; height: 22px; flex: none; accent-color: var(--primary); } /* wie die Einwilligungs-Häkchen (Korrektur B2, B49) */
</style>
