import { dayKey } from './phase.js';

/** Datei (Blob) über einen Download-Link anbieten. */
export function downloadBlob(blob, filename) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** CSV als Datei anbieten (mit BOM, damit Excel die Umlaute erkennt). */
export const csvBlob = (text) => new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
export function downloadCsv(text, filename) {
	downloadBlob(csvBlob(text), filename);
}

/** Dateiname einer CSV mit dem Kalendertag in Ortszeit (Korrektur A44: nicht das UTC-Datum aus `toISOString`). */
export const csvName = (prefix, now = new Date()) => `${prefix}-${dayKey(now)}.csv`;
