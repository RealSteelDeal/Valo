// Countdown nach Dauer und Art (Lukas 18. 12. 2026, G; Vorschau „Animationen zum Abspielen“): Stufen Orange, Gelb,
// Grün statt Verlauf, Puls (einmaliges Aufpulsen je Marke, keine Schleife) und Hinweise nur am Ausdauer-Timer ab 5 min.
// Mehr als 5 Pulse am Ausdauer-Timer (letzte Minute alle 10 s, letzte 10 s jede Sekunde) sind bewusst so gewählt.

export const CARDIO_BEATS = [60, 50, 40, 30, 20, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
/** Ab dieser Dauer bekommt der Ausdauer-Timer Hinweise und die Minuten-Stufen (G). */
export const HINT_MIN_SEC = 300;
/** Nach so viel Überzeit fragt die App, ob noch etwas dazukommt (G). */
export const ASK_MORE_SEC = 60;

/**
 * Stufen je Art: pause (Satzpause ≤ 3 min) Gelb ab der Hälfte, Grün letzte 10 s, Puls letzte 5 s; hold (Dehnen) Gelb ab
 * der Hälfte, Grün letzte 5 s, Puls letzte 3 s; timer ab 5 min Gelb ab noch 3 min, Grün letzte Minute; kürzere Timer
 * wie eine Pause.
 */
export function countPlan(kind, total) {
	if (kind === 'hold') return { gold: total / 2, green: 5, beats: [3, 2, 1] };
	if (kind === 'timer' && total >= HINT_MIN_SEC) return { gold: 180, green: 60, beats: CARDIO_BEATS };
	return { gold: total / 2, green: 10, beats: [5, 4, 3, 2, 1] };
}

/** Stufe 1 (Orange), 2 (Gelb), 3 (Grün); 0 = fertig. */
export const countStage = (plan, left) => (left <= 0 ? 0 : left > plan.gold ? 1 : left > plan.green ? 2 : 3);

/** Marken (Sekunden Rest), die zwischen zwei Takten unterschritten wurden. */
export const crossed = (marks, prev, left) => (prev == null || !(prev > left) ? [] : marks.filter((m) => prev > m && left <= m));

const PRIO = { done: 0, one: 1, three: 2, half: 3, quarter: 3, last: 3, mid: 4 };
/**
 * Hinweis-Marken eines Ausdauer-Timers: [{ at (Sekunden Rest), spot, k (Nummer des Zwischenstands) }], absteigend.
 * Viertel ab 60 min, Zwischenstand alle 15 min ab 20 min; in derselben Minute gilt Ziel vor noch 1 vor noch 3 vor
 * Halbzeit und Vierteln vor Zwischenstand (Wechselregel 7).
 */
export function hintMarks(total) {
	if (!(total >= HINT_MIN_SEC)) return [];
	const all = [{ at: 0, spot: 'done' }, { at: 60, spot: 'one' }, { at: 180, spot: 'three' }, { at: total / 2, spot: 'half' }];
	if (total >= 3600) all.push({ at: (total * 3) / 4, spot: 'quarter' }, { at: total / 4, spot: 'last' });
	if (total >= 1200) for (let q = 900; q < total; q += 900) all.push({ at: total - q, spot: 'mid' });
	const best = new Map();
	for (const m of all) {
		if (m.at >= total) continue;
		const b = Math.ceil(m.at / 60);
		const cur = best.get(b);
		if (!cur || PRIO[m.spot] < PRIO[cur.spot]) best.set(b, m);
	}
	let k = 0;
	return [...best.values()].sort((a, b) => b.at - a.at).map((m) => (m.spot === 'mid' ? { ...m, k: k++ } : m));
}

/** Uhr: ab 1 Stunde h:mm:ss, sonst m:ss. */
export function clock(sec) {
	sec = Math.max(0, Math.round(sec));
	const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0');
	return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${Math.floor(sec / 60)}:${s}`;
}

/** Strecke aus dem eingetragenen Tempo, auf 0,5 km abgerundet (geschätzt, „etwa“); null ohne Tempo bzw. unter 0,5 km. */
export function kmFromSpeed(kmh, sec) {
	const v = Number(String(kmh ?? '').replace(',', '.'));
	if (!(v > 0) || !(sec > 0)) return null;
	const km = Math.floor(((v * sec) / 3600) * 2) / 2;
	return km >= 0.5 ? km : null;
}
