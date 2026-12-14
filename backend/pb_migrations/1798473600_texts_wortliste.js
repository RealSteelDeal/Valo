/// <reference path="../pb_data/types.d.ts" />

// UX-Prüfung 14. 12. 2026 (E11, E13, G-T24, S21): Texte aus den Vorlagen folgen der Wortliste („Ausdauer“ statt
// „Zone 2“, keine Pfeilketten). Ersetzt wird nur, was noch wörtlich so dasteht: Blockhinweise in Vorlagen und
// Routinen (auch den Kopien in Nutzer-Routinen, solange niemand sie geändert hat), Hinweis und Fehlerliste der
// globalen Übung `z2`. Formate, IDs und alle übrigen Felder bleiben; alte Clients lesen nur einen anderen Text.
// down setzt genau diese Texte zurück, wenn sie noch unverändert sind.

const BLOCK_HINTS = [
  ["Zone 2, gleichmäßiges Tempo.", "Locker, gleichmäßiges Tempo – du kannst noch in ganzen Sätzen sprechen."],
  ["Zone 2. Nach der Hälfte darfst du das Gerät wechseln.", "Locker und gleichmäßig. Nach der Hälfte darfst du das Gerät wechseln."],
  ["Supersätze: Übung 1 → direkt Übung 2 → Pause → wieder von vorn.", "Supersätze: beide Übungen direkt nacheinander, dann die Pause, dann die nächste Runde."],
];
const Z2_HINT = ["Zone 2: Du kannst noch in ganzen Sätzen reden", "Locker: Du kannst noch in ganzen Sätzen sprechen"];
const Z2_FEHLER = ["Zu schnell – dann ist es keine Zone 2 mehr", "Zu schnell – dann ist es keine lockere Ausdauer mehr"];

const parse = (s, d) => {
  try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; }
};

function swapHints(app, pairs) {
  const map = new Map(pairs);
  for (const r of app.findAllRecords("templates")) {
    const blocks = parse(r.getString("blocks"), null);
    if (!Array.isArray(blocks)) continue;
    let changed = false;
    for (const b of blocks) {
      if (b && typeof b === "object" && typeof b.hint === "string" && map.has(b.hint)) {
        b.hint = map.get(b.hint);
        changed = true;
      }
    }
    if (!changed) continue;
    r.set("blocks", blocks);
    app.saveNoValidate(r);
  }
}

function swapZ2(app, [hintFrom, hintTo], [errFrom, errTo]) {
  let r;
  try {
    r = app.findFirstRecordByFilter("exercises", "key = 'z2' && user = ''");
  } catch (_) {
    return;
  }
  let changed = false;
  if (r.getString("hint") === hintFrom) { r.set("hint", hintTo); changed = true; }
  const help = parse(r.getString("help"), null);
  if (help && Array.isArray(help.fehler) && help.fehler.includes(errFrom)) {
    help.fehler = help.fehler.map((f) => (f === errFrom ? errTo : f));
    r.set("help", help);
    changed = true;
  }
  if (changed) app.saveNoValidate(r);
}

migrate((app) => {
  swapHints(app, BLOCK_HINTS);
  swapZ2(app, Z2_HINT, Z2_FEHLER);
}, (app) => {
  swapHints(app, BLOCK_HINTS.map(([a, b]) => [b, a]));
  swapZ2(app, [Z2_HINT[1], Z2_HINT[0]], [Z2_FEHLER[1], Z2_FEHLER[0]]);
});
