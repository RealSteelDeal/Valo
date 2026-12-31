<script>
	import { fmtNum } from '$lib/chart';
	import { kcalGap } from '$lib/energy';
	import { readProfile, profileValues } from '$lib/profile';
	import LockedNote from '$lib/LockedNote.svelte';
	import { loadCompare } from '$lib/strengthTrend.js';
	import WeekChart from '$lib/WeekChart.svelte';
	import Disclosure from '$lib/Disclosure.svelte';
	import VolumeTable from '$lib/VolumeTable.svelte';
	import LoadTrend from '$lib/LoadTrend.svelte';
	import WeekTable from '$lib/WeekTable.svelte';
	import RecentLoad from '$lib/RecentLoad.svelte';
	import PersonStanding from '@lucide/svelte/icons/person-arms-spread';
	import Dumbbell from '@lucide/svelte/icons/dumbbell';
	import Table from '@lucide/svelte/icons/table';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Flame from '@lucide/svelte/icons/flame';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import { useHistory } from './context.js';

	// Akkordeons der Woche: Ausdauer, Sätze je Muskelgruppe, Zuletzt belastet, Trainingslast, aktive kcal, Wochen im Detail.
	const hs = useHistory();
	const { fmtDay } = hs;
	const weeks = $derived(hs.weeks);
	const now = $derived(hs.now);
	const firstWeek = $derived(hs.firstWeek);
	const shownWeeks = $derived(hs.shownWeeks);
	const profLocked = $derived(hs.profLocked);
	const weekEnergy = $derived(hs.weekEnergy);
	const loadAvg = $derived(hs.loadAvg);
	const z2Avg = $derived(hs.z2Avg);
	const loadWeeks = $derived(hs.loadWeeks);
	const trendWeeks = $derived(hs.trendWeeks);
	const volTeaserText = $derived(hs.volTeaserText);
	const since = $derived(hs.since);
	const volume = $derived(hs.volume);
	const recent = $derived(hs.recent);
	const recentTop = $derived(hs.recentTop);
</script>

<div class="tl-acc more">
	{#snippet z2Teaser()}{#if z2Avg.n}Ø {z2Avg.n} {z2Avg.n === 1 ? 'Woche' : 'Wochen'} <b>{fmtNum(z2Avg.avg, 0)}&nbsp;min</b>{:else}Diese Woche <b>{fmtNum(now.zone2, 0)}&nbsp;min</b>{/if}{#if now.soll}{' · '}Soll {now.soll}{/if}{/snippet}
	<Disclosure variant="teaser" class="z2" id="ausdauer" icon={ChartColumn} title="Ausdauer pro Woche" teaser={z2Teaser}>
		<WeekChart {weeks} />
	</Disclosure>
	{#snippet volTeaser()}{volTeaserText}{/snippet}
	<Disclosure variant="teaser" class="vol" id="saetze" icon={Dumbbell} title="Sätze je Muskelgruppe" teaser={volTeaser}>
		<p class="mute small volsub">Soll aus deinem Wochenplan, Ist aus erfassten Arbeitssätzen</p>
		<VolumeTable rows={volume.rows} cols={['soll', 'ist', 'avg']} labels={volume.labels} />
		{#each volume.focusNotes as n (n)}<p class="focusnote">{n}</p>{/each}
		<Disclosure class="info" variant="info" summary="Wie wird gezählt?">
			<p class="mute small">
				Gezählt werden erfasste Arbeitssätze. Der Hauptmuskel einer Übung bekommt einen ganzen Satz, jeder weitere beteiligte Muskel einen halben – das hat die App festgelegt, gemessen ist es nicht. Aufwärm- und Drop-Sätze zählen nicht.
				Muskelaufbau profitiert von etwa 10 oder mehr Sätzen je Muskelgruppe und Woche, über etwa 20 bringt es laut ACSM kaum mehr [ACSM 2026].
				Für die Gesundheit reicht weniger: zwei Tage pro Woche mit allen großen Muskelgruppen [WHO 2020].
			</p>
		</Disclosure>
	</Disclosure>

	{#if recentTop}
		{#snippet recentTeaser()}{recentTop.names}{' · '}<b>{recentTop.text}</b>{/snippet}
		<Disclosure variant="teaser" class="recent" id="zuletzt" icon={PersonStanding} title="Zuletzt belastet" teaser={recentTeaser}>
			<RecentLoad rows={recent} />
		</Disclosure>
	{/if}

	<!-- Ohne Last in dieser Woche (z. B. Montag) der Schnitt statt einer Aufforderung, die längst erfüllt ist (Prüfung 14. 12. 2026, V3) -->
	<!-- L-X04: Vergleich als Wort mit Pfeil (±15 %, G), der Schnitt steht aufgeklappt -->
	{#snippet loadTeaser()}{#if now.load}Diese Woche <b>{fmtNum(now.load, 0)}</b>{#if loadAvg.n}{' · '}{loadCompare(now.load, loadAvg.avg)}{/if}{:else if loadAvg.n}Ø {loadAvg.n} Wochen <b>{fmtNum(loadAvg.avg, 0)}</b>{' · '}diese Woche noch keine{:else}Anstrengung im Abschluss angeben{/if}{/snippet}
	<Disclosure variant="teaser" class="load" id="trainingslast" icon={Gauge} title="Trainingslast" teaser={loadTeaser}>
		<LoadTrend weeks={trendWeeks} from={loadWeeks[0]?.start} nowStart={now.start} label="Trainingslast der letzten {loadWeeks.length} Wochen" />
		{#if now.rated}<p class="mute small">Diese Woche Ø Anstrengung {fmtNum(now.rpeAvg)} × Minuten.</p>{/if}
		<Disclosure class="info" variant="info" summary="Was ist Trainingslast?">
			<p class="mute small">Anstrengung (1–10) × Dauer in Minuten, summiert pro Woche (Session-RPE nach Foster). Eine relative Zahl: nur mit deinen eigenen Wochen vergleichen. Die App bewertet hohe oder niedrige Wochen nicht. Einheiten ohne Angabe zählen nicht.</p>
		</Disclosure>
	</Disclosure>

	{#snippet kcalTeaser()}{#if weekEnergy?.active}ca.&nbsp;<b>{fmtNum(weekEnergy.active, 0)}</b>&nbsp;kcal diese Woche{:else if weekEnergy}Diese Woche noch keine Einheit{:else if profLocked}Auf diesem Gerät gesperrt{:else}Braucht das Körperprofil{/if}{/snippet}
	<Disclosure variant="teaser" class="kcal" id="kcal" icon={Flame} title="Aktive kcal" teaser={kcalTeaser}>
		{#if weekEnergy}
			{#if weekEnergy.high}<p class="kcalrange">Bereich {fmtNum(weekEnergy.low, 0)}–{fmtNum(weekEnergy.high, 0)}&nbsp;kcal</p>{/if}
			<p class="mute small">Geschätzte aktive kcal dieser Woche aus Einheiten und sonstigen Aktivitäten, als Bereich. Wie gerechnet wird, steht in jeder Einheit beim Bearbeiten.</p>
		{:else if profLocked}
			<LockedNote text="Für die Schätzung braucht die App dein Körperprofil. Es ist verschlüsselt und auf diesem Gerät noch gesperrt." />
		{:else}
			<p class="mute small">{kcalGap(profileValues(readProfile()))}</p>
			<a class="tl-textbtn" href="/einstellungen/koerper">Körperprofil ergänzen</a>
		{/if}
	</Disclosure>

	<!-- „Soll erreicht“ steht seit 18. 12. 2026 in „Deine Zahlen“: hier nur die Wochenzahl (keine Dublette) -->
	{#snippet weeksTeaser()}<b>{shownWeeks.length}</b>{' '}{shownWeeks.length === 1 ? 'Woche' : 'Wochen'}{/snippet}
	<Disclosure variant="teaser" class="wdet" id="wochen" icon={Table} title="Wochen im Detail" teaser={weeksTeaser}>
		<WeekTable weeks={shownWeeks} />
		<Disclosure class="info" variant="info" summary="Wie wird das Soll berechnet?">
			<p class="mute small">
				Soll aus deinem Wochenplan: {now.kraftSoll}× Kraft und {now.soll}&nbsp;min Ausdauer pro Woche (Tage mit „Bonus“ zählen nicht).
				{#if since && firstWeek && since >= firstWeek}Gilt ab {fmtDay(since)}, frühere Wochen behalten ihr Soll.{:else}Frühere Wochen behalten ihr Soll, wenn du den Plan änderst.{/if}
				Zur Ausdauer zählen alle Minuten der Ausdauer-Teile deiner Einheiten (auch Aufwärmen und Cool-down) und sonstige Aktivitäten ab mittlerer Anstrengung (WHO; „Sonstiges“ ab „mittel“). Zügige Minuten im Ausdauer-Teil zählen doppelt: am Gerät mit eingetragenem Tempo, Watt, Schritten pro Minute oder Steigung über der Grenze, bei Aktivitäten „anstrengend“ (WHO: 75&nbsp;min zügig entsprechen 150&nbsp;min in mittlerem Tempo). Sie zählen auch zum Soll; der WHO-Richtwert ist 150&nbsp;min pro Woche.
			</p>
		</Disclosure>
	</Disclosure>
</div>

<style>
	.kcalrange { margin: 0 0 8px; font-size: var(--fs-md); color: var(--muted-foreground); }
	.more { margin-top: var(--section-gap); }
	.volsub { margin: 0 0 8px; }
	.focusnote { margin: 8px 0 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted-foreground); }
	.small { font-size: var(--fs-sm); margin: 8px 0 0; }
	.more > :global(details.disclosure) { margin-top: 0; }
</style>
