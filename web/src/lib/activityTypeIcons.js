import Footprints from '@lucide/svelte/icons/footprints';
import Bike from '@lucide/svelte/icons/person-cycling';
import RunIcon from './RunIcon.svelte';
import WavesLadder from '@lucide/svelte/icons/waves-ladder';
import Mountain from '@lucide/svelte/icons/mountain';
import Ellipsis from '@lucide/svelte/icons/ellipsis';

// Icons der Arten von Aktivitäten außerhalb des Studios (Konzept koerper-p4.md 3.1.3). Laufen: Lucide 1.74.0 hat
// kein Lauf-Icon; `person-arms-spread` ist schon das Icon des Tabs „Körper“, deshalb die eigene Läuferfigur der
// Cardio-Aktivität „Laufen (draußen)“ aus activityIcons.js (G).
export const ACTIVITY_ICONS = {
	gehen: Footprints,
	rad: Bike,
	laufen: RunIcon,
	schwimmen: WavesLadder,
	wandern: Mountain,
	sonstiges: Ellipsis
};
