import { getContext, setContext } from 'svelte';

// Zustand und Abläufe der Körper-Seite für ihre Teile (+page.svelte setzt, die Teile daneben lesen): Veränderliches als
// Getter, Funktionen und Konstanten fest.
const KEY = Symbol('koerper');
export const setBody = (api) => setContext(KEY, api);
export const useBody = () => getContext(KEY);
