import Footprints from '@lucide/svelte/icons/footprints';
import Bike from '@lucide/svelte/icons/bike';
import PersonStanding from '@lucide/svelte/icons/person-standing';
import WavesLadder from '@lucide/svelte/icons/waves-ladder';
import Mountain from '@lucide/svelte/icons/mountain';
import Ellipsis from '@lucide/svelte/icons/ellipsis';

// Icons der Arten von Aktivitäten außerhalb des Studios (Konzept koerper-p4.md 3.1.3). Laufen: Lucide 1.74.0 hat
// kein Lauf-Icon, deshalb `person-standing` (G).
export const ACTIVITY_ICONS = {
	gehen: Footprints,
	rad: Bike,
	laufen: PersonStanding,
	schwimmen: WavesLadder,
	wandern: Mountain,
	sonstiges: Ellipsis
};
