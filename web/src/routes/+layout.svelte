<script>
	import { onMount } from 'svelte';
	import { resumeDeletes, runDueDeletes, onDeleteRefused, refusedText } from '$lib/deleteWait.js';
	import { APP_NAME } from '$lib/brand';
	import { goto, beforeNavigate, afterNavigate, onNavigate } from '$app/navigation';
	import { flush, onOutbox, uploading, onStorageFull, fullTextFor, FULL_HINT_MS } from '$lib/outbox';
	import { toaster } from '$lib/toast.svelte.js';
	import UndoToast from '$lib/UndoToast.svelte';
	import { flushActivities, flushActivitiesIfWaiting, onActivityQueue } from '$lib/activityOutbox'; // lädt bei „online“ selbst hoch
	import { flushPhotosIfWaiting } from '$lib/photos'; // Fortschrittsfotos (P4-6): Warteschlange in IndexedDB
	import { onLocalTap, refreshIfNewDay } from '$lib/localNotify';
	import { onRemoteTap } from '$lib/apnsPush';
	import { adoptPendingPhase } from '$lib/goal';
	import { syncUserFields } from '$lib/userField';
	import { claimDevice, leaveOldAccount, accountCleared } from '$lib/account';
	import { refreshAuth, onAuthLost, leaveIfGone, GONE_URL } from '$lib/accountApi';
	import { introTrack, introBooted, INTRO_STEP } from '$lib/intro';
	import { stopRecording, stopOrphanRecording } from '$lib/hr';
	import { applyNative, syncColorCache } from '$lib/appearance';
	// Kontofelder hier laden: syncUserFields() gleicht nur ab, was schon registriert ist.
	import '$lib/profile';
	import '$lib/body';
	import '$lib/bodyMore';
	import '$lib/exNotes';
	import '$lib/plates';
	import '$lib/loadsteps';
	import '$lib/liftGoals';
	import '$lib/remindLead';
	import '$lib/weighRemind';
	import '$lib/planRemind';
	import '$lib/coach';
	import '$lib/tips';
	import '$lib/progressField';
	import '$lib/breakNotes';
	import { onboarding } from '$lib/onboarding';
	import { loadConsent, readConsent, onConsent, consentGate, requiresA, uploadsHeld } from '$lib/consent';
	import { syncNotifyZone } from '$lib/notify';
	import { progress as progressField } from '$lib/progressField';
	import { showAchievements } from '$lib/achieve';
	import { refreshPush, releaseDevice, cancelPush } from '$lib/push';
	import { syncHrImports, refreshKeyStatus } from '$lib/hrImport';
	import { pb, pendingWrites, onAuthRejected, onOtherTabAccount } from '$lib/pb';
	import { page, updated } from '$app/state';
	import { sheetBack, sheetsLeave } from '$lib/leaveGuard.svelte.js';
	import { appUpdater, fullNavigation, noteNavTarget, swFresh, SW_READY } from '$lib/appUpdate';
	import { live } from '$lib/live.svelte.js';
	import { loginGate } from '$lib/loginGate.svelte.js';
	import { isNative } from '$lib/platform';
	import { installBadge, syncBadge } from '$lib/badge';
	import { persistStorage } from '$lib/persistStorage';
	import TabBar from '$lib/TabBar.svelte';
	import AppBanner from '$lib/AppBanner.svelte';
	import ReportSheet from '$lib/ReportSheet.svelte';
	import LiveSyncSheet from '$lib/LiveSyncSheet.svelte';
	import { wakeLive, syncLive, flushLiveNow, onLiveGone, POLL_MS } from '$lib/liveSync.svelte.js';
	import { reportUi } from '$lib/report.svelte.js';
	import { installErrorLog } from '$lib/report';
	import { showsTabs, showsSideNav, shallowGoto } from '$lib/nav';
	import { MediaQuery } from 'svelte/reactivity';
	import { canViewTransition, installSwitchGlow, moments, navTransition, reducedMotion, tabsStay, isFeier } from '$lib/motion';
	// Schalter „Erfolge zeigen“ (Erfolge K1): aus = jede Feier sofort im Endzustand; Rückmeldungen laufen weiter
	moments.setEnabled((kind) => !isFeier(kind) || showAchievements(progressField.get()));
	import '../app.css';
	import '../relief.css';

	let { children } = $props();
	let authed = $state(pb.authStore.isValid);
	// Melden (Bug/Idee): Knopf nur angemeldet; unbehandelte Fehler für die Meldung mitschreiben (nur im Speicher).
	$effect(() => { reportUi.authed = authed && !loginGate.pending; });
	installErrorLog();
	// Puls aus Apple Health: offene Importe zuordnen und den Schlüssel-Status für die Knöpfe auffrischen.
	const hrImports = () => { if (pb.authStore.isValid) syncHrImports().catch(() => {}); };
	const hrStart = () => { hrImports(); if (pb.authStore.isValid) refreshKeyStatus().catch(() => {}); };
	pb.authStore.onChange(() => {
		const was = authed;
		authed = pb.authStore.isValid;
		syncBadge(authed); // Abmelden löscht die Zahl am App-Symbol
		if (authed && !was) { hrStart(); flushActivitiesIfWaiting(); flushPhotosIfWaiting(); refreshConsent(); wakeLive(); } // gerade angemeldet (anderes Konto: activityOutbox wartet auf claimDevice)
	});
	// Einheit anderswo beendet bzw. durch eine andere ersetzt: Gerätegebundenes hier aufräumen wie beim Verwerfen
	onLiveGone((prev) => {
		if (prev.hr) Promise.resolve(stopRecording()).catch(() => {});
		cancelPush(`${prev.startedAt}|`, true);
		refreshPush();
		// auf /einheit meldet LiveBridge danach die neue Einheit; auf anderen Seiten bliebe die alte sonst stehen
		if (isNative()) import('$lib/liveActivity.js').then((m) => m.endLiveActivity()).catch(() => {});
	});
	const showTabs = $derived(authed && !loginGate.pending && showsTabs(page.url.pathname));
	// Breites Fenster: Navigation links auch auf Unterseiten ohne Tab-Leiste (nav.js). Am Handy bleibt sie dort weg, deshalb
	// nicht per CSS versteckt: Disclosure und depth.js messen an `nav.tabbar`.
	const wide = new MediaQuery('(min-width: 1024px)', false);
	const showNav = $derived(showTabs || (authed && !loginGate.pending && wide.current && showsSideNav(page.url.pathname)));

	// Einwilligungen (Freunde F6, Konzept 3.6, D8–D10): Stand vom Server laden (Start, „online“, Anmelden); fehlt A bei
	// einem Konto ab dem Stichtag, Bestandskonto noch nie gefragt bzw. neue Fassung → /einwilligung (auch vor dem
	// Onboarding: A vor jeder Eingabe; dessen Schritt „Deine Daten“ bleibt nur für einen ohne Netz unbekannten Stand).
	// Öffentliche Seiten bleiben frei, Seiten mit offenen Eingaben bis zur nächsten Navigation.
	const GATE_FREE = ['/einwilligung', '/registrieren', '/datenschutz', '/ueber', '/ueber/lizenzen', '/einstellungen/bildnachweise'];
	const GATE_LATER = ['/einheit', '/einheiten/bearbeiten', '/koerper/aktivitaet', '/intervall', '/plan/routine', '/plan/aktualisieren', '/plan/woche', '/einstellungen/training', '/einstellungen/sicherheit'];
	function checkGate(st = readConsent()) {
		// Beim Anmelden führt LoginView selbst hin: Eine zweite Navigation bräche die erste ab, und Start blitzte doch auf
		if (!pb.authStore.isValid || loginGate.pending) return;
		const path = location.pathname.replace(/\/$/, '') || '/';
		if (GATE_FREE.includes(path) || GATE_LATER.includes(path) || live.s) return;
		const record = pb.authStore.record;
		const asked = Math.max(onboarding.get()?.privacy || 0, record?.onboarding?.privacy || 0);
		if (!consentGate({ record, st, asked })) return;
		goto(`/einwilligung?ziel=${encodeURIComponent(path + location.search + location.hash)}`, { replace: true });
	}
	const refreshConsent = () => { if (pb.authStore.isValid && navigator.onLine) loadConsent().catch(() => {}); };
	// Erst mit A lädt ein Konto ab dem Stichtag hoch (uploadsHeld): sobald der Stand A belegt, Wartendes nachholen.
	onConsent((st) => {
		const record = pb.authStore.record;
		if (requiresA(record) && !uploadsHeld(record, st)) { flush(); flushActivities(); flushPhotosIfWaiting(); syncUserFields(); syncLive(); }
		checkGate(st);
	});

	// Neue Version der Web-App: neu laden, sobald es sicher ist (appUpdate.js), nie in der iPhone-App.
	const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]), textarea, select, [contenteditable="true"]';
	const updateState = () => ({
		native: isNative(),
		path: location.pathname,
		running: !!live.s,
		uploading: !!uploading(),
		saving: pendingWrites() > 0,
		sheet: !!document.querySelector('[data-slot="sheet-content"]'),
		typing: !!document.activeElement?.matches?.(TYPING),
		unsaved: !!document.querySelector('[data-unsaved]'),
		toast: !!document.querySelector('[data-undo-toast]')
	});
	// Neu laden erst, wenn der neue Service Worker übernommen hat (SW-02). Kam er nicht rechtzeitig (schwaches Netz,
	// Installation gescheitert), bleibt die Seite; die nächste Prüfung versucht es wieder.
	let swReady = false;
	const updater = appUpdater({ check: async () => { const found = await updated.check(); if (found) swReady = SW_READY.includes(await swFresh()); return found && swReady; }, isUpdated: () => updated.current && swReady, state: updateState, reload: () => location.reload() });
	beforeNavigate((nav) => {
		if (shallowGoto(nav) || sheetBack(nav)) return;
		const to = nav.to?.url;
		noteNavTarget(to?.origin === location.origin ? to.href : '');
		if (!fullNavigation({ pending: updated.current && swReady, type: nav.type, willUnload: nav.willUnload, sameOrigin: to?.origin === location.origin, state: updateState() })) return;
		nav.cancel();
		clearTimeout(retry); // ein vorgemerktes Neuladen der alten Seite bräche den Aufruf des Ziels ab, der Tipp ginge verloren
		location.href = to.href;
	});
	// Nach einer Navigation (z. B. weg von der Einheit): gleich bzw. nach dem Ausblenden eines Sheets (1 s, G).
	let retry;
	// Prüfen und neu laden; hält gerade nur ein laufender Schreibzugriff auf (Anmeldung auffrischen, Kontofelder), kurz
	// danach noch einmal versuchen, sonst bliebe der alte Stand bis zum nächsten Anlass (SW-02).
	const checkUpdate = () => updater.run().then((done) => {
		if (done || !updated.current || !swReady) return;
		clearTimeout(retry);
		retry = setTimeout(updater.maybeReload, 1500);
	}, () => {});
	// Tiefe und Bewegung (depth.js, 18. 12. 2026): Bühne, Eingang B und Scrollen 3 auf den Übersichtsseiten.
	// Nachgeladen, nicht im Erstaufruf (Budget, bundle-budget.json); die Startanimation läuft ohnehin davor.
	// space.js (28. 12. 2026): Seite hinter dem Sheet, Neigen, Rollen, Umblättern und die Folge nach dem Öffnen.
	let detachDepth = () => {}, depthLoad, depthNav = 0;
	afterNavigate((nav) => {
		if (shallowGoto(nav)) return;
		detachDepth();
		detachDepth = () => {};
		const no = ++depthNav, path = nav.to?.url.pathname ?? page.url.pathname;
		(depthLoad ??= Promise.all([import('$lib/depth'), import('$lib/space')])).then(([d, sp]) => {
			sp.installSpace();
			if (no !== depthNav) return;
			const off = [d.attachDepth(path), sp.opening(path)];
			detachDepth = () => off.forEach((f) => f());
		}, () => {});
		clearTimeout(retry);
		if (!updater.maybeReload() && updated.current) retry = setTimeout(updater.maybeReload, 1000);
		checkGate();
	});

	// Jede 401 einer angemeldeten Anfrage (auch aus Seiten, vor deren onMount): abmelden und fragen, ob es das Konto noch
	// gibt; anderswo gelöscht → Gerät leer und Hinweis (F4, 3.9 Punkt 5). Vor dem Mounten der Seiten eingetragen.
	onAuthRejected(async (token) => {
		if ((await onAuthLost(token)) === 'deleted') location.replace(GONE_URL);
	});

	// A1 c: Seitenwechsel gleitet (View Transition, motion.js); Tab ↔ Tab, popstate und ohne Unterstützung sofort.
	// Momente einer Seite laufen nicht auf der nächsten weiter (Endzustand).
	// Zurück, während der Wechsel davor noch auf seine Bewegung wartet: erst den abschließen, sonst setzt SvelteKit die
	// alte Seite nachträglich über die neue (Adresse stimmt, Seite nicht).
	let changing = null;
	onNavigate((nav) => {
		if (shallowGoto(nav)) return;
		const before = changing;
		if (!nav.willUnload) {
			const mine = nav.complete.catch(() => {}).then(() => { if (changing === mine) changing = null; });
			changing = mine;
		}
		sheetsLeave(nav);
		moments.clear();
		// Korrektur A40: ein Seitentitel aus <svelte:head> bliebe sonst auf der nächsten Seite stehen; Seiten mit eigenem
		// Titel setzen ihn beim Einhängen danach neu.
		document.title = APP_NAME;
		// Pflicht- bzw. Einmal-Bildschirm aus checkGate bzw. nach dem Anmelden: steht sofort da, statt hereinzugleiten
		if (nav.type === 'goto' && nav.to?.url.pathname.replace(/\/$/, '') === '/einwilligung') return before;
		const dir = reducedMotion() ? null : navTransition({ from: nav.from?.url.pathname, to: nav.to?.url.pathname, type: nav.type, willUnload: nav.willUnload, supported: canViewTransition() });
		if (!dir) return before;
		const root = document.documentElement;
		root.dataset.vt = dir;
		if (authed && tabsStay(nav.from.url.pathname, nav.to.url.pathname)) root.dataset.vtTabs = '';
		return new Promise((resolve) => {
			// Eine abgebrochene Navigation lässt nav.complete zurückweisen: abfangen, sonst „Uncaught (in promise)“.
			const vt = document.startViewTransition(async () => { await before; resolve(); await nav.complete.catch(() => {}); });
			const done = () => { if (root.dataset.vt === dir) { delete root.dataset.vt; delete root.dataset.vtTabs; } };
			vt.finished.then(done, done);
		});
	});

	// Anderer Tab hat das Konto gewechselt bzw. abgemeldet (A12): neu laden, bevor dieser Tab Daten des vorigen Kontos
	// (laufende Einheit, Warteschlangen) unter dem neuen speichert; nach dem Laden räumt `claimDevice` wie gewohnt auf.
	onOtherTabAccount(() => location.reload());
	// vor dem Start der Seite gelesen: die Startseite nimmt den Parameter gleich wieder aus der Adresse
	const cameGone = typeof location !== 'undefined' && location.pathname + location.search === GONE_URL;

	const fullToast = toaster();

	// L-G03: beim Zurückkommen höchstens einmal je Minute auffrischen (G)
	const AUTH_RECHECK_MS = 60_000;

	onMount(() => {
		// E3 c: Schalter leuchten beim Einschalten einmal (ein Listener für alle input.switch)
		const unSwitch = installSwitchGlow();
		// SYNC-06: voller Speicher bei laufender Einheit, Abgleich oder Kontofeld, je Schlüssel ein Hinweis
		const unFull = onStorageFull((key) => fullToast.show(fullTextFor(key), null, { kind: 'info', ms: FULL_HINT_MS }));
		// SYNC-09: Lehnt der Server ein vorgemerktes Löschen ab, kommt der Eintrag zurück; ohne Hinweis sähe das wie ein Fehler aus
		const unRefused = onDeleteRefused((kind) => fullToast.show(refusedText(kind), null, { kind: 'info', ms: FULL_HINT_MS }));
		// iPhone-App: gemerkten Modus ans native Plugin (falls UserDefaults und tl-appearance auseinanderliefen)
		if (isNative()) applyNative();
		// iPhone-App: Aufzeichnung des Pulsgurts ohne laufende Einheit beenden (SW-20)
		if (isNative()) stopOrphanRecording(() => !!live.s?.hr).catch(() => {});
		// iPhone-App: Live-Aktivität ohne laufende Einheit beenden (nur beim Start der App; sonst beendet sie die Einheit selbst)
		if (isNative() && !live.s) import('$lib/liveActivity.js').then((m) => m.endLiveActivity()).catch(() => {});
		// R5: Cache der eigenen Farben nach einem Update neu rechnen (lädt lib/color.js nur mit gewählten Farben)
		syncColorCache().catch(() => {});
		if (pb.authStore.isValid && claimDevice(pb.authStore.record?.id)) {
			Promise.all([leaveOldAccount({ stopHr: stopRecording, release: releaseDevice }), accountCleared()]).finally(() => location.reload());
			return;
		}
		(async () => {
			if (pb.authStore.isValid && navigator.onLine) {
				// 401: abgemeldet; gibt es das Konto nicht mehr (anderswo gelöscht), ist auch dieses Gerät danach leer (F4, 3.9)
				const r = await introTrack(INTRO_STEP.auth, refreshAuth());
				if (r === 'deleted') { location.replace(GONE_URL); return; }
				if (r === 'ok') syncNotifyZone({ held: uploadsHeld() });
			} else if (!pb.authStore.isValid && navigator.onLine) {
				// Abgemeldet, aber noch Kontodaten auf dem Gerät: ist das Konto inzwischen gelöscht, jetzt leeren
				// Hat jemand schon angefangen, sich anzumelden (data-unsaved), bleibt die Eingabe: geleert ist das Gerät trotzdem
				// Steht die Seite schon mit dem Hinweis da (`cameGone`: spät Zurückgeschriebenes der vorigen Seite, z. B. ein
				// Upload-Fehler in `tl-activity-outbox`), ist das Gerät jetzt leer; ein zweites Neuladen brächte nur Flackern
				if ((await leaveIfGone()) === 'deleted' && !cameGone && !document.querySelector('[data-unsaved]')) { location.replace(GONE_URL); return; }
			}
			refreshConsent();
			// Löschen mit Rückgängig (L-W05): liegengebliebene Löschen nachholen
			if (pb.authStore.isValid) resumeDeletes();
			if (pb.authStore.isValid) persistStorage();
			const uploaded = introTrack(INTRO_STEP.sync, flush());
			introBooted();
			flushActivities();
			flushPhotosIfWaiting();
			syncUserFields();
			wakeLive(); // laufende Einheit eines anderen Geräts übernehmen bzw. die eigene abgleichen
			adoptPendingPhase();
			refreshPush();
			// Nach dem Upload zuordnen: Wartende Einheiten sind dann schon am Server.
			Promise.resolve(uploaded).finally(hrStart);
		})();
		// Wie beim Start erst hochladen, dann zuordnen (sonst träfe der Abgleich wartende Einheiten mitten im Upload).
		const online = () => { runDueDeletes(); refreshConsent(); syncUserFields({ rerun: true }); wakeLive(); adoptPendingPhase(); flushPhotosIfWaiting(); Promise.resolve(flush()).finally(hrImports); checkUpdate(); };
		addEventListener('online', online);
		checkUpdate();
		// Widget „Valo heute“: der Baustein liegt ab dem Start bereit, beim Verlassen der App bleibt nur ein Augenblick
		const widgetSync = isNative() || globalThis.__tlWidget ? import('$lib/widgetSync.js') : null;
		const widget = () => widgetSync?.then((m) => m.syncWidget()).catch(() => {});
		// Zurück im Vordergrund (PWA bleibt oft tagelang im Speicher, ohne „online“-Ereignis): Wartendes hochladen.
		const visible = () => {
			if (document.visibilityState === 'visible') { checkUpdate(); flushActivitiesIfWaiting(); flushPhotosIfWaiting(); wakeLive(); if (isNative()) refreshIfNewDay(); backAgain(); }
			else { flushLiveNow(); widget(); }
		};
		// L-G03: Zurück nach Stunden oder Tagen: Anmeldung auffrischen wie beim Kaltstart, dann die Outbox hochladen.
		// Abgelaufen → Start mit Anmeldung und dem Hinweis auf wartende Einheiten (nicht mitten in einer Einheit).
		let lastAuth = 0;
		const backAgain = async () => {
			if (!navigator.onLine || !pb.authStore.token || Date.now() - lastAuth < AUTH_RECHECK_MS) return;
			lastAuth = Date.now();
			const r = await refreshAuth();
			if (r === 'deleted') { location.replace(GONE_URL); return; }
			// Auch Kontofelder und vorgemerkte Löschen: ohne „online“-Ereignis blieben sie bis zum nächsten Kaltstart liegen (SYNC-09)
			if (r === 'ok') { flush(); syncUserFields(); runDueDeletes(); syncNotifyZone({ held: uploadsHeld() }); }
			else if (r === 'expired' && !live.s && page.url.pathname !== '/') goto('/');
		};
		// Während einer laufenden Einheit im Vordergrund den Stand anderer Geräte holen (Gerätewechsel ohne Neustart).
		const poll = setInterval(() => { if (live.s && document.visibilityState === 'visible') syncLive(); }, POLL_MS);
		document.addEventListener('visibilitychange', visible);
		// Nachgeladene Programmteile außerhalb eines Seitenwechsels (Sheets, depth.js) scheitern meist an einem alten Stand:
		// nach der neuen Version sehen; neu geladen wird nur über den üblichen Weg, also nie mitten in einer Eingabe (SW-03)
		const preloadFailed = () => { checkUpdate(); };
		addEventListener('vite:preloadError', preloadFailed);
		// iPhone-App: Mitteilung antippen öffnet ihre Seite; Upload/Speichern plant Erinnerungen neu, ebenso jede Änderung
		// der Aktivitäten-Warteschlange (der lokale Wochenrückblick zählt ihre Minuten bei der Ausdauer).
		let t;
		const replan = () => { clearTimeout(t); t = setTimeout(refreshPush, 2000); };
		const unOutbox = onOutbox(replan);
		const unWidget = [onOutbox(widget), onActivityQueue(widget)];
		const unActs = onActivityQueue(replan);
		// Ziel einer Mitteilung, das es nicht (mehr) gibt: `goto` bricht dann ab, statt die Fehlerseite zu zeigen (SvelteKit 3)
		const openTap = (url) => goto(url).catch(() => goto('/'));
		const unTap = onLocalTap(openTap);
		const unRemoteTap = onRemoteTap(openTap);
		// W1: Zahl am App-Symbol = noch nicht hochgeladene Einträge (Home-Bildschirm-App mit erlaubten Mitteilungen)
		const unBadge = installBadge(() => pb.authStore.isValid);
		// iOS WebKit zeigt :active nur, wenn ein touchstart-Listener existiert.
		const noop = () => {};
		document.addEventListener('touchstart', noop, { passive: true });
		return () => { clearInterval(poll); unSwitch(); unFull(); unRefused(); unBadge(); unWidget.forEach((f) => f()); unOutbox(); unActs(); unTap.then((f) => f()); unRemoteTap.then((f) => f()); clearTimeout(t); removeEventListener('online', online); document.removeEventListener('visibilitychange', visible); removeEventListener('vite:preloadError', preloadFailed); document.removeEventListener('touchstart', noop); };
	});
</script>

{#if showNav && wide.current}<a class="tl-skip" href="#hauptnavigation">Zur Navigation</a>{/if}
{@render children()}

<!-- oben, damit er keinen Rückgängig-Hinweis einer Seite verdeckt -->
<UndoToast toast={fullToast.current} top={64} onundo={() => fullToast.undo()} />
{#if authed}<ReportSheet update={updated.current} /><LiveSyncSheet />{/if}
{#if showTabs}<AppBanner update={updated.current} blockState={updateState} quiet={!!page.error} path={page.url.pathname} />{/if}
{#if showNav}<TabBar />{/if}
