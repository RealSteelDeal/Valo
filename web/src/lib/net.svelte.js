// Netzstand für Sperren nach Muster M-06 („… geht nur mit Netz.“): ein gemeinsamer Zustand statt eigener
// online/offline-Listener je Seite. net.online ist reaktiv; die Listener hängen sich beim ersten Lesen im Browser an.
let started = false;
// Startwert beim Laden des Moduls: start() läuft beim ersten Lesen, oft im Rendern, und darf dort nichts schreiben
// (Svelte: state_unsafe_mutation)
const state = $state({ online: typeof navigator === 'undefined' || navigator.onLine !== false });

function start() {
	if (started || typeof window === 'undefined') return;
	started = true;
	addEventListener('online', () => (state.online = true));
	addEventListener('offline', () => (state.online = false));
}

export const net = {
	get online() {
		start();
		return state.online;
	}
};
