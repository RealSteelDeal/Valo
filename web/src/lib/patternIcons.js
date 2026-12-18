// Symbol je Bewegung für Platzhalter ohne Übungsbild (G): nur zur Orientierung, kein Ersatz für ein Bild.
import Footprints from '@lucide/svelte/icons/footprints';
import PersonStanding from '@lucide/svelte/icons/person-standing';
import MoveHorizontal from '@lucide/svelte/icons/move-horizontal';
import MoveUp from '@lucide/svelte/icons/move-up';
import MoveDown from '@lucide/svelte/icons/move-down';
import HandGrab from '@lucide/svelte/icons/hand-grab';
import Shield from '@lucide/svelte/icons/shield';
import BicepsFlexed from '@lucide/svelte/icons/biceps-flexed';
import Accessibility from '@lucide/svelte/icons/accessibility';
import HeartPulse from '@lucide/svelte/icons/heart-pulse';
import StretchHorizontal from '@lucide/svelte/icons/stretch-horizontal';
import Dumbbell from '@lucide/svelte/icons/dumbbell';
import { patternOf } from './exercises.js';

export const PATTERN_ICONS = {
	knie: Footprints, huefte: PersonStanding, druck_h: MoveHorizontal, druck_v: MoveUp, zug_h: HandGrab, zug_v: MoveDown,
	rumpf: Shield, arm: BicepsFlexed, bein_iso: Footprints, schulterpflege: Accessibility, cardio: HeartPulse, dehnen: StretchHorizontal
};
export const patternIcon = (ex) => PATTERN_ICONS[patternOf(ex)] || Dumbbell;
