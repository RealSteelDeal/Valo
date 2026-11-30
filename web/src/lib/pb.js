import PocketBase from 'pocketbase';
import { apiBase } from './platform.js';

// Browser: gleiche Origin wie das Frontend (im Dev-Modus leitet Vite /api weiter). App: der Server.
export const pb = new PocketBase(apiBase());
pb.autoCancellation(false);
