/// <reference path="../pb_data/types.d.ts" />

// Ausdauer-Minuten in 5er-Schritten (Lukas 20. 12. 2026): Die Routinenliste zeigt Ausdauer genau, weil sie geplant und
// nicht geschätzt ist; krumme Werte wie 28 min Zone 2 (+ 10 min Aufwärmen = 38) stammen aus Phase „Woche 1–2“ der
// Standardvorlage. Die Vorlage bekommt dort 30 statt 28 min Ausdauer und 20 statt 22 min Kraft (Kachel alter Clients);
// eigene Routinen im Format 2 runden jeden Cardio-Eintrag (`seconds`) auf das nächste Vielfache von 5 min (mindestens
// 5 min), das gespeicherte `minutes` des Blocks folgt. Archivierte Routinen bleiben. Das Soll rechnet der Client einmal
// nach (`adoptPlanGoal`). down nimmt nur die Vorlage zurück: welche eigenen Werte vorher krumm waren, ist danach nicht
// mehr zu erkennen.

const STEP = 300;
const PHASE = { key: "a", from: { kraft_min: 22, cardio_min: 28 }, to: { kraft_min: 20, cardio_min: 30 } };

const parse = (s, d) => {
  try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; }
};
const round = (sec) => Math.max(STEP, Math.round(sec / STEP) * STEP);

function setPhase(app, from, to) {
  for (const r of app.findAllRecords("templates")) {
    if (r.getString("user") || r.getString("key") !== "gk") continue;
    const phases = parse(r.getString("phases"), []);
    let changed = false;
    for (const p of Array.isArray(phases) ? phases : []) {
      if (p && p.key === PHASE.key && p.kraft_min === from.kraft_min && p.cardio_min === from.cardio_min) {
        Object.assign(p, to);
        changed = true;
      }
    }
    if (changed) {
      r.set("phases", phases);
      app.saveNoValidate(r);
    }
  }
}

migrate((app) => {
  setPhase(app, PHASE.from, PHASE.to);
  for (const r of app.findAllRecords("templates")) {
    if (!r.getString("user") || r.getBool("archived") || r.getInt("format") !== 2) continue;
    const blocks = parse(r.getString("blocks"), []);
    if (!Array.isArray(blocks)) continue;
    let changed = false;
    for (const b of blocks) {
      if (!b || b.type !== "cardio" || !Array.isArray(b.items)) continue;
      let sum = 0;
      for (const it of b.items) {
        const s = Number(it && it.seconds);
        if (!(s > 0)) continue;
        const next = round(s);
        if (next !== s) {
          it.seconds = next;
          changed = true;
        }
        sum += next;
      }
      if (sum > 0 && b.minutes !== undefined && Number(b.minutes) !== sum / 60) {
        b.minutes = sum / 60;
        changed = true;
      }
    }
    if (changed) {
      r.set("blocks", blocks);
      app.saveNoValidate(r);
    }
  }
}, (app) => {
  setPhase(app, PHASE.to, PHASE.from);
});
