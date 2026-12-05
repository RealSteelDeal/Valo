import PocketBase from 'pocketbase';
import { apiBase } from './platform.js';
import { trackWrites } from './writes.js';
import { guardSend } from './safeSend.js';

// Browser: gleiche Origin wie das Frontend (im Dev-Modus leitet Vite /api weiter). App: der Server.
export const pb = new PocketBase(apiBase());
pb.autoCancellation(false);
/** Laufende Schreibzugriffe (appUpdate.js lädt währenddessen nicht neu). */
export const pendingWrites = trackWrites(pb);
// Abgerissene Antworten (Seite wird verlassen) sind Fehler statt leerer Daten; meldet nicht ab, leert keinen Cache.
guardSend(pb);
