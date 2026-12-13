import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs) => twMerge(clsx(inputs));

// Typ-Helfer der shadcn-Komponenten (dort `type …`-Importe, für svelte-check)
/**
 * @template T
 * @typedef {T extends { child?: any } ? Omit<T, 'child'> : T} WithoutChild
 */
/**
 * @template T
 * @typedef {T extends { children?: any } ? Omit<T, 'children'> : T} WithoutChildren
 */
/**
 * @template T
 * @typedef {WithoutChildren<WithoutChild<T>>} WithoutChildrenOrChild
 */
/**
 * @template T
 * @template {HTMLElement} [U=HTMLElement]
 * @typedef {T & { ref?: U | null }} WithElementRef
 */
