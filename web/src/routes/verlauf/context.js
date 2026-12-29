import { getContext, setContext } from 'svelte';

// Zustand und Abläufe des Verlaufs für ihre Teile (+page.svelte setzt, die Teile daneben lesen): Veränderliches als
// Getter, Funktionen und Konstanten fest.
const KEY = Symbol('verlauf');
export const setHistory = (api) => setContext(KEY, api);
export const useHistory = () => getContext(KEY);
