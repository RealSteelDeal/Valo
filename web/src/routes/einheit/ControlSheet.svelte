<script>
	// Steuerung der laufenden Einheit: Zeit, Beenden, Verwerfen, Melden (aus +page.svelte gelöst, Prüfung B4)
	import BottomSheet from '$lib/BottomSheet.svelte';
	import ReportButton from '$lib/ReportButton.svelte';

	/** view: 'menu' | 'end' | 'discard' (bleibt beim Ausblenden stehen) */
	let { open = false, view = 'menu', time = '', ended = false, running = false, progress = '', openCount = 0, onview, onend, ondiscard, onresume, ontoggle, onclose } = $props();
	const title = $derived(view === 'end' ? 'Training beenden?' : view === 'discard' ? 'Einheit verwerfen?' : 'Training');
</script>

<BottomSheet {open} {onclose} {title} class="ctlsheet">
	{#if view === 'end'}
		<p>Die Zeit wird bei <b>{time}</b> angehalten. Danach kommen die Abschlussfragen.{#if openCount > 0}{' '}Noch {openCount} {openCount === 1 ? 'Übung' : 'Übungen'} offen.{/if}</p>
		<button class="primary" onclick={onend}>Ja, beenden</button>
		<button onclick={onclose}>Abbrechen</button>
	{:else if view === 'discard'}
		<p>Alle Eingaben dieser Einheit gehen verloren. Das lässt sich nicht rückgängig machen.</p>
		<button class="danger" onclick={ondiscard}>Ja, verwerfen</button>
		<button onclick={onclose}>Abbrechen</button>
	{:else}
		<p class="big"><span class="num">{time}</span><span class="mute">{ended ? 'beendet' : running ? 'läuft' : 'pausiert'} · {progress}</span></p>
		{#if ended}
			<button class="primary" onclick={onresume}>Zurück zum Training</button>
		{:else}
			<button onclick={ontoggle}>{running ? 'Zeit pausieren' : 'Zeit fortsetzen'}</button>
			<button class="primary" onclick={() => onview('end')}>Training beenden</button>
		{/if}
		<button class="danger-out" onclick={() => onview('discard')}>Einheit verwerfen</button>
		<!-- Melden hier statt in der engen Kopfzeile (Prüfung B6); erst das Sheet zu, nie zwei übereinander -->
		<ReportButton text before={onclose} />
		<button onclick={onclose}>Schließen</button>
	{/if}
</BottomSheet>

<style>
	:global(.ctlsheet) p { margin: 0 0 6px; }
	:global(.ctlsheet) button { min-height: 52px; font-size: var(--fs-xl); }
	.big { display: grid; }
	.big .num { font: var(--num-weight) calc(var(--num-xl) - 4px)/1 var(--num-font); letter-spacing: var(--num-tracking); font-variant-numeric: tabular-nums; }
</style>
