<!--
	„Konto löschen“ (Freunde-Paket F4, Konzept freunde.md 3.9): zweimal fragen in einem Sheet (keine gestapelten Sheets).
	1. „Konto löschen?“ mit Zahlen, was wegfällt, „Erst exportieren“ und „Weiter zum Löschen“; der Fokus liegt nie auf „Löschen“.
	2. „Wirklich löschen?“ mit Passwort und „Konto endgültig löschen“ (einziger gefüllter Gefahr-Knopf). Danach ist dieses
	   Gerät leer und die Seite startet neu mit „Konto gelöscht“ (`/?konto=geloescht`). Nur mit Netz.
-->
<script>
	import BottomSheet from './BottomSheet.svelte';
	import Message from './Message.svelte';
	import { tick } from 'svelte';
	import { holder } from './gesture.js';
	import { deleteAccount, deleteCounts, deleteLines, devicePending, hasPending, accountError } from './accountApi.js';
	import { loadCatalog } from './data.js';
	import { bodyLog } from './body.js';
	import { coach, hasCoach } from './coach.js';
	import { healthEnabled } from './health.js';
	import { loadAbout, aboutState, backupRetention } from './privacy.js';

	let { open = false, online = true, onclose, onexport } = $props();

	let step = $state('ask');
	let lines = $state(null);
	let pending = $state(false);
	let pw = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let fail = $state(null);
	// Satz zu den Sicherungen (Konzept freunde.md 6.3, 3.9 Punkt 6; Korrektur A25): längere Frist aus /api/about
	const BACKUPS_UNKNOWN = 'Wie lange Sicherungen gelöschte Daten noch enthalten, steht in der Datenschutzerklärung.';
	let backups = $state(backupRetention(null, 'loading').text);
	let cancelBtn = $state(null);
	const keep = holder();
	const view = $derived(keep(open ? { step, lines, pending, backups } : null));
	const errPw = $derived(tried && !pw ? 'Bitte dein Passwort eingeben.' : fail?.field === 'old' ? fail.text : '');

	async function load() {
		lines = null;
		backups = backupRetention(null, 'loading').text;
		loadAbout().then((about) => {
			const r = backupRetention(about, aboutState(true, about));
			backups = about && r.days === null ? BACKUPS_UNKNOWN : r.text;
		});
		const [catalog, p] = await Promise.all([loadCatalog().catch(() => null), devicePending().catch(() => null)]);
		pending = hasPending(p);
		const counts = await deleteCounts({ catalog, body: bodyLog.locked?.() ? null : bodyLog.get().length, coach: coach.locked?.() ? null : hasCoach(coach.get()) });
		lines = deleteLines(counts);
	}
	$effect(() => {
		if (open) { step = 'ask'; pw = ''; tried = false; fail = null; busy = false; load(); }
	});

	// Zweite Frage im selben Sheet: Fokus auf „Abbrechen“ wie bei „Foto löschen“ – nie auf „Löschen“, und kein
	// Autofokus im Passwortfeld (die Tastatur verdeckte am iPhone die Rückfrage).
	async function next() {
		step = 'confirm';
		await tick();
		cancelBtn?.focus();
	}

	async function remove(e) {
		e.preventDefault();
		tried = true;
		fail = null;
		if (!pw || busy) return;
		busy = true;
		try {
			await deleteAccount(pw);
			location.replace('/?konto=geloescht');
		} catch (err) {
			fail = accountError(err);
			busy = false;
		}
	}
</script>

<!-- Rückfrage (L-Z22, M-05): kein ×, „Abbrechen“ unten; im zweiten Schritt „Zurück“ zur ersten Frage -->
<BottomSheet {open} {onclose} close={false} onback={view?.step === 'confirm' && !busy ? () => (step = 'ask') : undefined} title={view?.step === 'confirm' ? 'Wirklich löschen?' : 'Konto löschen?'}>
	{#if view?.step === 'confirm'}
		<form class="del" onsubmit={remove} novalidate data-delete-confirm>
			<p>Das Konto und alles darin wird am Server und auf diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.</p>
			<label>Passwort zur Bestätigung
				<input type="password" autocomplete="current-password" bind:value={pw} oninput={() => fail?.field && (fail = null)} aria-invalid={!!errPw} />
				{#if errPw}<small class="perr">{errPw}</small>{/if}
			</label>
			{#if fail && !fail.field}<Message kind="error" text={fail.text} />{/if}
			{#if !online}<p class="mute" role="status">Konto löschen geht nur mit Netz.</p>{/if}
			<button class="danger" disabled={busy || !online} aria-busy={busy}>{busy ? 'Löscht …' : 'Konto endgültig löschen'}</button>
			<button type="button" class="secondary" disabled={busy} onclick={onclose} bind:this={cancelBtn}>Abbrechen</button>
		</form>
	{:else if view}
		<div class="del" data-delete-ask>
			<p>Gelöscht werden:</p>
			{#if view.lines}
				<ul class="lines">{#each view.lines as l (l)}<li>{l}</li>{/each}</ul>
			{:else}
				<p class="mute" aria-live="polite">Wird gezählt …</p>
			{/if}
			{#if view.pending}<p>Auch was auf diesem Gerät noch nicht hochgeladen ist, geht verloren.</p>{/if}
			{#if healthEnabled()}<p class="mute">Apple Health behält bereits eingetragene Workouts.</p>{/if}
			<p class="mute" data-backups>{view.backups}</p>
			<p class="mute">Auf anderen Geräten werden die Daten beim nächsten Öffnen mit Netz entfernt.</p>
			<button type="button" class="secondary" onclick={onexport}>Erst exportieren</button>
			<button type="button" class="danger-out" disabled={!online} onclick={next}>Weiter zum Löschen</button>
			{#if !online}<p class="mute" role="status">Konto löschen geht nur mit Netz.</p>{/if}
			<button type="button" class="secondary" onclick={onclose}>Abbrechen</button>
		</div>
	{/if}
</BottomSheet>

<style>
	.del { display: grid; gap: 10px; }
	.del p { margin: 0; font-size: var(--fs-base); }
	.del p.mute { font-size: var(--fs-md); }
	.lines { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
	.del label { display: grid; gap: 6px; font-weight: 600; font-size: var(--fs-base); }
	.del label small { font-weight: 400; font-size: var(--fs-sm); }
	.perr { color: var(--destructive-ink); }
	.del input[aria-invalid='true'] { border: 2px solid var(--destructive); }
</style>
