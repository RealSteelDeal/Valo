// Kalenderdaten in der Zeitzone des Browsers. Viele Specs setzen `timezoneId: 'Europe/Vienna'`, der
// Testprozess läuft in der CI aber in UTC: `new Date().getDay()` im Test ist dann zwischen 23 und 24 Uhr
// UTC (Sommer ab 22 Uhr) schon ein anderer Tag als im Browser.
export const BROWSER_TZ = 'Europe/Vienna';

const noon = (ymd) => new Date(`${ymd}T12:00:00Z`);

/** YYYY-MM-DD des Zeitpunkts in der Zeitzone des Browsers. */
export const dateIn = (ms = Date.now(), tz = BROWSER_TZ) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: tz });

/** YYYY-MM-DD um n Tage verschoben. */
export const addDays = (ymd, n) => {
	const d = noon(ymd);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};

/** Wochentag (0 = So) des Zeitpunkts in der Zeitzone des Browsers. */
export const weekdayIn = (ms = Date.now(), tz = BROWSER_TZ) => noon(dateIn(ms, tz)).getUTCDay();

/** Montag (YYYY-MM-DD) der Woche des Zeitpunkts in der Zeitzone des Browsers. */
export const mondayIn = (ms = Date.now(), tz = BROWSER_TZ) => addDays(dateIn(ms, tz), -((weekdayIn(ms, tz) + 6) % 7));

/** Monat (YYYY-MM), zu dem die laufende Woche zählt: der ihres Donnerstags, wie `taskMonth` in `monthTask.js`. */
export const weekMonthIn = (ms = Date.now(), tz = BROWSER_TZ) => addDays(mondayIn(ms, tz), 3).slice(0, 7);

/** Im Kalender eines Zeitraums bis zum Tag `ymd` blättern, vor oder zurück (Wochen gehen über den Monatswechsel). */
export async function showDay(cal, ymd) {
	const day = cal.locator(`[data-day="${ymd}"]`);
	for (let i = 0; i < 3 && !(await day.count()); i++) {
		const first = await cal.locator('[data-day]').first().getAttribute('data-day');
		await cal.getByRole('button', { name: ymd < first ? 'Voriger Monat' : 'Nächster Monat' }).click();
	}
	return day;
}
