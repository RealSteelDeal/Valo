import { getContext, setContext } from 'svelte';

// Zustand und Abläufe von „Plan einrichten“ für ihre Teile (+page.svelte setzt, die Teile daneben lesen): Veränderliches als
// Getter, Funktionen und Konstanten fest.
const KEY = Symbol('willkommen');
export const setOnb = (api) => setContext(KEY, api);
export const useOnb = () => getContext(KEY);
