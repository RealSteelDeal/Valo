// Datums-Helfer (rein, ohne Importe): Tagesschlüssel in Ortszeit. Vorher viermal gleich geschrieben (phase.js,
// monthCalendar.js, volume.js, edit.js; Code-Review 23. 12. 2026, LOG2-13, TEST-12).

export const pad2 = (n) => String(n).padStart(2, '0');

/** Tag als „JJJJ-MM-TT“ in der Zeit des Geräts (nie UTC: kurz nach Mitternacht wäre das der Vortag). */
export const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
