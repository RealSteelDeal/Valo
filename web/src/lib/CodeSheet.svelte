<!--
	Code einmal zeigen (Freunde-Paket F7, Konzept freunde.md 3.1, 3.5, Musterbuch „Einladung“): Einladungs- bzw.
	Reset-Code groß, „Gültig bis … · einmal verwendbar“, Kopieren und Teilen als Nebenaktionen. Die App merkt sich den
	Code nicht (am Server liegt nur ein HMAC): Nach dem Schließen ist er weg, ein neuer ersetzt ihn. Dieselbe Fläche
	fragt vor dem Widerrufen nach (`confirm`), damit es keine gestapelten Sheets gibt.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import { focusSoon } from '$lib/focusSoon.js';
	import OkText from './OkText.svelte';
	import Message from './Message.svelte';
	import { holder } from './gesture.js';
	import { formatCode, spellCode, validText, shareText, inviteLink, COPY_FAIL } from './invite.js';
	import Copy from '@lucide/svelte/icons/copy';
	import Share from '@lucide/svelte/icons/share';

	// show = { kind: 'invite'|'reset', code, expires, name? } bzw. confirm = { kind, title, text, label }
	let { show = null, confirm = null, busy = false, error = '', onclose, onconfirm } = $props();

	const keep = holder();
	const view = $derived(keep(show ? { mode: 'code', ...show } : confirm ? { mode: 'confirm', ...confirm } : null));
	const open = $derived(!!(show || confirm));
	let copied = $state(false);
	let copyFail = $state(false);
	let shareFail = $state(false);
	$effect(() => { if (!open) { copied = false; copyFail = false; shareFail = false; } });

	const title = $derived(view?.mode === 'confirm' ? view.title : view?.kind === 'reset' ? 'Code zum Zurücksetzen' : 'Einladung');
	const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	async function copy() {
		const text = view.kind === 'reset' ? formatCode(view.code) : inviteLink(view.code);
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
			copyFail = false;
		} catch {
			// ohne Zwischenablage bleibt der Code zum Abschreiben stehen; die Zeile sagt den nächsten Schritt (L-Z19)
			copied = false;
			copyFail = true;
		}
	}
	async function share() {
		shareFail = false;
		try { await navigator.share({ text: shareText(view.kind, view.code, view.expires) }); } catch (e) { if (e?.name !== 'AbortError') shareFail = true; }
	}
</script>

<!-- Kopf nach M-05: Code = nur Anzeige (×), Rückfrage vor dem Widerrufen wie ConfirmSheet (kein ×, „Abbrechen“ im Fuß) -->
<BottomSheet {open} {onclose} {title} close={view?.mode !== 'confirm'}>
	{#if view?.mode === 'code'}
		<div class="code-sheet">
			{#if view.kind === 'reset'}
				<p class="mute">Für {view.name}. Gib den Code nur persönlich weiter – damit setzt man das Passwort des Kontos neu.</p>
			{:else}
				<p class="mute">Mit diesem Code legt dein Freund ein eigenes Konto an. Ihr seht gegenseitig nichts – die Daten bleiben getrennt.</p>
			{/if}
			<p class="code" aria-label={spellCode(view.code)}>{formatCode(view.code)}</p>
			<p class="valid">{validText(view.kind, view.expires)}</p>
			<p class="mute">Nur jetzt sichtbar: Die App speichert den Code nicht. Geht er verloren, widerrufst du ihn und erzeugst einen neuen.</p>
			<div class="acts">
				<button class="secondary" onclick={copy}><Copy aria-hidden="true" />{view.kind === 'reset' ? 'Code kopieren' : 'Link kopieren'}</button>
				{#if canShare()}<button class="secondary" onclick={share}><Share aria-hidden="true" />Teilen</button>{/if}
			</div>
			{#if copied}<p class="mute" role="status"><OkText text="Kopiert" ok /></p>{/if}
			{#if shareFail}<p class="mute" role="status">Teilen ging nicht. Mit „{view.kind === 'reset' ? 'Code kopieren' : 'Link kopieren'}“ geht es auch.</p>{/if}
			{#if copyFail}<p class="mute" role="status" data-copy-fail>{COPY_FAIL[!canShare() ? 'plain' : view.kind === 'reset' ? 'reset' : 'invite']}</p>{/if}
		</div>
	{:else if view?.mode === 'confirm'}
		<div class="code-sheet">
			<p class="asktext">{view.text}</p>
			{#if error}<Message kind="error" text={error} />{/if}
			<button class="danger" disabled={busy} aria-busy={busy} onclick={onconfirm}>{view.label}</button>
			<button class="secondary" onclick={onclose} {@attach focusSoon}>Abbrechen</button>
		</div>
	{/if}
</BottomSheet>

<style>
	.asktext { font-size: var(--fs-lg); line-height: 1.45; }
	.code-sheet { display: grid; gap: 12px; }
	.code-sheet p { margin: 0; font-size: var(--fs-base); }
	.code-sheet .mute { font-size: var(--fs-md); }
	.code-sheet .code {
		font-family: var(--font-heading);
		font-size: 34px;
		letter-spacing: 0.08em;
		text-align: center;
		padding: 16px 8px;
		border: 1px solid var(--control-border);
		border-radius: var(--card-radius);
		background: var(--surface-raised);
		color: var(--foreground);
		overflow-wrap: anywhere;
		user-select: all;
		-webkit-user-select: all;
	}
	.code-sheet .valid { text-align: center; font-weight: 600; }
	.acts { display: flex; flex-wrap: wrap; gap: 8px; }
	.acts button { flex: 1 1 140px; gap: 6px; }
	.acts :global(svg) { width: 18px; height: 18px; flex: none; }
</style>
