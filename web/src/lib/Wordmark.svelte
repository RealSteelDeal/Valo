<script>
	// Wortmarke „Valo“ (Barlow Condensed 700 versal in Pfaden, erzeugt von design/logo/wortmarke.py): keine
	// Schriftdatei nötig. Mit `mark` als Lockup mit Bildmarke A „Hantel-Puls“ (design.md 2.1, wie wortmarke-a.svg);
	// die Scheiben folgen dem Akzent des Themes wie im Musterbuch, der Puls der Schriftfarbe.
	let { class: cls = '', mark = false } = $props();
	const WIDTH = 1850;
	const D = 'M166 -11 23 -687 22 -691Q22 -700 33 -700H162Q174 -700 175 -689L244 -249Q245 -245 247.0 -245.0Q249 -245 250 -249L317 -689Q318 -700 330 -700H455Q468 -700 465 -687L321 -11Q319 0 308 0H179Q168 0 166 -11ZM758 -11 742 -107Q742 -112 736 -112H609Q603 -112 603 -107L587 -11Q586 0 574 0H457Q444 0 447 -13L594 -689Q596 -700 607 -700H742Q753 -700 755 -689L901 -13L902 -9Q902 0 891 0H771Q759 0 758 -11ZM627 -221H717Q722 -221 721 -226L674 -499Q673 -502 671.0 -502.0Q669 -502 668 -499L623 -226Q623 -221 627 -221ZM979 -12V-688Q979 -693 982.5 -696.5Q986 -700 991 -700H1108Q1113 -700 1116.5 -696.5Q1120 -693 1120 -688V-126Q1120 -121 1125 -121H1335Q1340 -121 1343.5 -117.5Q1347 -114 1347 -109V-12Q1347 -7 1343.5 -3.5Q1340 0 1335 0H991Q986 0 982.5 -3.5Q979 -7 979 -12ZM1411 -190V-510Q1411 -600 1466.0 -654.0Q1521 -708 1613 -708Q1705 -708 1760.5 -654.0Q1816 -600 1816 -510V-190Q1816 -100 1760.5 -46.0Q1705 8 1613 8Q1521 8 1466.0 -46.0Q1411 -100 1411 -190ZM1675 -184V-516Q1675 -548 1658.0 -567.5Q1641 -587 1613 -587Q1585 -587 1568.5 -567.5Q1552 -548 1552 -516V-184Q1552 -152 1568.5 -132.5Q1585 -113 1613 -113Q1641 -113 1658.0 -132.5Q1675 -152 1675 -184Z';
</script>

{#if mark}
	<svg class="wordmark lockup {cls}" viewBox="0 0 {Math.ceil(324 + (WIDTH * 96) / 700)} 160" role="img" aria-label="Valo">
		<g transform="translate(-60.8 -124.8) scale(0.4)">
			<g class="disc"><rect x="168" y="412" width="56" height="200" rx="22" /><rect x="232" y="352" width="88" height="320" rx="28" /><rect x="704" y="352" width="88" height="320" rx="28" /><rect x="800" y="412" width="56" height="200" rx="22" /></g>
			<path d="M320 512H404L452 400L528 640L580 512H704" fill="none" stroke="currentColor" stroke-width="56" stroke-linecap="round" stroke-linejoin="round" />
		</g>
		<path transform="translate(324 128) scale({96 / 700})" d={D} fill="currentColor" />
	</svg>
{:else}
	<svg class="wordmark {cls}" viewBox="0 -700 {WIDTH} 700" role="img" aria-label="Valo"><path d={D} fill="currentColor" /></svg>
{/if}

<style>
	.wordmark { display: block; height: 1em; width: auto; max-width: 100%; color: var(--heading); }
	.disc { fill: var(--primary); }
</style>
