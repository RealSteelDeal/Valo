// Symbol je Bewegung für Platzhalter ohne Übungsbild (G): nur zur Orientierung, kein Ersatz für ein Bild. Keine
// Pfeile (20. 12. 2026): ein Pfeil im Kasten wirkt wie ein Knopf („nach unten“), Drücken zeigt die Hantel.
import Footprints from '@lucide/svelte/icons/footprints';
import PersonStanding from '@lucide/svelte/icons/person-arms-spread';
import HandGrab from '@lucide/svelte/icons/hand-grab';
import Shield from '@lucide/svelte/icons/shield';
import BicepsFlexed from '@lucide/svelte/icons/biceps-flexed';
import Accessibility from '@lucide/svelte/icons/person-wheelchair-mobility';
import HeartPulse from '@lucide/svelte/icons/heart-pulse';
import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
import Dumbbell from '@lucide/svelte/icons/dumbbell';
import { patternOf } from './exercises.js';

export const PATTERN_ICONS = {
	knie: Footprints, huefte: PersonStanding, druck_h: Dumbbell, druck_v: Dumbbell, zug_h: HandGrab, zug_v: HandGrab,
	rumpf: Shield, arm: BicepsFlexed, bein_iso: Footprints, schulterpflege: Accessibility, cardio: HeartPulse, dehnen: StretchHorizontal
};
export const patternIcon = (ex) => PATTERN_ICONS[patternOf(ex)] || Dumbbell;
