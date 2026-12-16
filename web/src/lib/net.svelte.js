// Netzstand für Sperren nach Muster M-06 („… geht nur mit Netz.“): ein gemeinsamer Zustand statt eigener
// online/offline-Listener je Seite. net.online ist reaktiv. Startwert und Listener schon beim Laden des Moduls: ein
// Schreiben beim ersten Lesen fiele sonst in ein $derived bzw. ins Rendern (state_unsafe_mutation, B2).
const browser = typeof window !== 'undefined';
const state = $state({ online: browser ? navigator.onLine !== false : true });
if (browser) {
	addEventListener('online', () => (state.online = true));
	addEventListener('offline', () => (state.online = false));
}

export const net = {
	get online() {
		return state.online;
	}
};
