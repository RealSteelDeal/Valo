import { getContext, setContext } from 'svelte';

// Die Seite der Einheit hält Zustand und Abläufe; ihre Teile (Kopfzeile, Abschluss, Pausenleiste, Sheets)
// lesen sie über diesen Kontext, statt je Teil Dutzende Props durchzureichen.
const KEY = Symbol('einheit');

export const setSession = (api) => setContext(KEY, api);
export const useSession = () => getContext(KEY);
