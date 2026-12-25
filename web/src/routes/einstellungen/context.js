import { getContext, setContext } from 'svelte';

// Die Seite „Einstellungen“ hält Zustand und Abläufe; die Inhalte der großen Akkordeons (Körperprofil, Puls,
// Scheiben, Mitteilungen) lesen sie über diesen Kontext: Veränderliches als Getter, Funktionen und Konstanten fest.
const KEY = Symbol('einstellungen');
export const setSettings = (api) => setContext(KEY, api);
export const useSettings = () => getContext(KEY);
