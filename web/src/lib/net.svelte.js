// Netzstand für Sperren nach Muster M-06 („… geht nur mit Netz.“): ein gemeinsamer Zustand statt eigener
// online/offline-Listener je Seite. net.online ist reaktiv; die Listener hängen sich beim ersten Lesen im Browser an.
let started = false;
const state = $state({ online: true });

function start() {
	if (started || typeof window === 'undefined') return;
	started = true;
	state.online = navigator.onLine !== false;
	addEventListener('online', () => (state.online = true));
	addEventListener('offline', () => (state.online = false));
}

export const net = {
	get online() {
		start();
		return state.online;
	}
};
