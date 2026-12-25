import { getContext, setContext } from 'svelte';

// Zustand und Abläufe der Startseite für ihre Teile (routes/+page.svelte setzt, die Teile in lib/start lesen):
// Veränderliches als Getter, Funktionen und Konstanten fest.
const KEY = Symbol('start');
export const setStart = (api) => setContext(KEY, api);
export const useStart = () => getContext(KEY);
