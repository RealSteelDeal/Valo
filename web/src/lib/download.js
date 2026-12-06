/** CSV als Datei anbieten (mit BOM, damit Excel die Umlaute erkennt). */
export function downloadCsv(text, filename) {
	const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 2000);
}
