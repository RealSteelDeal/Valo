import { getContext, setContext } from 'svelte';

// Zustand und Abläufe der Plan-Seite für ihre Teile (+page.svelte setzt, die Teile daneben lesen): Veränderliches als
// Getter, Funktionen und Konstanten fest.
const KEY = Symbol('plan');
export const setPlan = (api) => setContext(KEY, api);
export const usePlan = () => getContext(KEY);
