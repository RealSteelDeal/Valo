<!--
	Einstellungen → „Freunde“ (Freunde-Paket F7, Konzept freunde.md 3.1, 3.5, 6.1, D3, D11): Einladungen
	(Kontingent aus `inviters` bzw. Vorgabe), Liste mit Stand, Widerrufen offener Codes und – für eingeladene Konten –
	ein Code zum Zurücksetzen des Passworts (30 min). Codes erscheinen nur einmal (CodeSheet). Einladen ist gesperrt,
	solange die Registrierung zu ist (F8) bzw. die Betreiberangaben fehlen; der Grund steht unter dem Knopf. Alles braucht
	Netz; ohne Netz bleibt der zuletzt geladene Stand der Seite stehen.
-->
<script>
	import Skeleton from './Skeleton.svelte';
	import CodeSheet from './CodeSheet.svelte';
	import Message from './Message.svelte';
	import { loadInvites, createInvite, revokeCode, createResetCode, inviteRows, lockReasons, canInvite, freeOfText, inviteError } from './invite.js';
	import { netOnly } from './words.js';
	import UserPlus from '@lucide/svelte/icons/user-plus';

	let { online = true } = $props();
	let list = $state(null);

	let loadErr = $state('');
	let busy = $state(false);
	let msg = $state('');
	let show = $state(null);
	let confirm = $state(null);
	let confirmErr = $state('');

	const rows = $derived(inviteRows(list));
	const locks = $derived(lockReasons(list, online));
	const allowed = $derived(canInvite(list, online));

	async function refresh() {
		try {
			list = await loadInvites();
			loadErr = '';
		} catch (e) {
			loadErr = inviteError(e);
		}
	}
	// Beim Öffnen frisch vom Server (ein Freund kann die Einladung inzwischen angenommen haben)
	$effect(() => {
		if (online) refresh();
	});

	async function invite() {
		msg = '';
		busy = true;
		try {
			const r = await createInvite();
			show = { kind: 'invite', code: r.code, expires: r.expires };
			await refresh();
		} catch (e) {
			msg = inviteError(e);
		}
		busy = false;
	}

	async function resetFor(row) {
		msg = '';
		busy = true;
		try {
			const r = await createResetCode(row.user);
			show = { kind: 'reset', code: r.code, expires: r.expires, name: row.title };
			await refresh();
		} catch (e) {
			msg = inviteError(e);
		}
		busy = false;
	}

	function askRevoke(id, kind) {
		confirmErr = '';
		confirm = kind === 'reset'
			? { id, kind, title: 'Code widerrufen?', text: 'Der Code zum Zurücksetzen gilt danach nicht mehr. Das Passwort bleibt, wie es ist.', label: 'Code widerrufen' }
			: { id, kind, title: 'Einladung widerrufen?', text: 'Der Code gilt danach nicht mehr; die Einladung ist wieder frei.', label: 'Einladung widerrufen' };
	}
	async function doRevoke() {
		busy = true;
		try {
			await revokeCode(confirm.id);
			confirm = null;
			await refresh();
		} catch (e) {
			confirmErr = inviteError(e);
		}
		busy = false;
	}
</script>

<div class="inv">
	<p class="mute">Freunde bekommen ein eigenes Konto. Ihr seht gegenseitig nichts – die Daten bleiben getrennt.</p>
	{#if loadErr && !list}
		<Message kind="error" text={loadErr} />
	{:else if !list}
		{#if online}<Skeleton kind="lines" rows={2} label="Einladungen werden geladen …" testid="invite-skeleton" />{:else}<p class="mute" role="status">{netOnly('Einladen')}</p>{/if}
	{:else}
		{#if list.quota > 0}
			<p class="free"><b>{freeOfText(list.free, list.quota)}</b></p>
			<button class="secondary" disabled={!allowed || busy} onclick={invite}><UserPlus aria-hidden="true" />Freund einladen</button>
			{#each locks as l (l)}<p class="mute lock">{l}</p>{/each}
		{/if}
		{#if msg}<Message kind="error" text={msg} />{/if}
		{#if rows.length}
			<h2 class="tl-group-label">Deine Einladungen</h2>
			<ul class="rows">
				{#each rows as r (r.id)}
					<li data-state={r.state}>
						<span class="t">{r.title}</span>
						<span class="mute s">{r.sub}</span>
						{#if r.revoke}<button class="tl-textbtn" disabled={!online || busy} onclick={() => askRevoke(r.id, 'invite')}>Widerrufen</button>{/if}
						{#if r.reset}
							<span class="mute s">{r.reset.text}</span>
							<button class="tl-textbtn" disabled={!online || busy} onclick={() => askRevoke(r.reset.id, 'reset')}>Code widerrufen</button>
						{:else if r.canReset}
							<button class="tl-textbtn" disabled={!online || busy} onclick={() => resetFor(r)}>Code zum Zurücksetzen</button>
						{/if}
					</li>
				{/each}
			</ul>
			{#if rows.some((r) => r.canReset)}<p class="mute">Kommt jemand weder ins Konto noch an die E-Mail, erzeuge bei der Person einen Code. Er gilt 30 Minuten und nur einmal; eingegeben wird er beim Anmelden unter „Passwort vergessen?“, „Ich habe schon einen Code“.</p>{/if}
		{:else if list.quota > 0}
			<p class="mute">Noch keine Einladungen.</p>
		{/if}
	{/if}
</div>

<CodeSheet {show} {confirm} {busy} error={confirmErr} onclose={() => { show = null; confirm = null; }} onconfirm={doRevoke} />

<style>
	.inv { display: grid; gap: 10px; }
	.inv p { margin: 0; font-size: var(--fs-md); }
	.inv .free b { font-size: var(--fs-lg); }
	.inv > button { justify-self: start; gap: 6px; }
	.inv > button :global(svg) { width: 18px; height: 18px; flex: none; }
	.lock { font-size: var(--fs-sm); }
	.rows { list-style: none; margin: 0; padding: 0; display: grid; }
	.rows li { display: grid; gap: 2px; padding: 8px 0; min-height: var(--row-min-sub); border-top: 1px solid var(--border); }
	.rows li:first-child { border-top: 0; }
	.rows .t { font-weight: 600; font-size: var(--fs-base); overflow-wrap: anywhere; }
	.rows .s { font-size: var(--fs-sm); overflow-wrap: anywhere; }
	.rows button { justify-self: start; }
	.rows li[data-state='expired'] .t { color: var(--muted-foreground); }
</style>
