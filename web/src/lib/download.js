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
export function downloadCsv(text, filename) {
	downloadBlob(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), filename);
}
