import { getContext, setContext } from 'svelte';

// Die Seite „Einheit bearbeiten“ hält Formular, Zustand und Abläufe; ihre Teile (Leseansicht, Sätze, Ausdauer, Puls,
// Energie) lesen sie über diesen Kontext: Veränderliches als Getter, Funktionen und Konstanten fest.
const KEY = Symbol('bearbeiten');
export const setEdit = (api) => setContext(KEY, api);
export const useEdit = () => getContext(KEY);
