import { getContext, setContext } from 'svelte';

// Zustand und Abläufe von „Routine bearbeiten“ für ihre Teile (+page.svelte setzt, die Teile daneben lesen): Veränderliches als
// Getter, Funktionen und Konstanten fest.
const KEY = Symbol('routine');
export const setEditor = (api) => setContext(KEY, api);
export const useEditor = () => getContext(KEY);
