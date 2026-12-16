/// <reference path="../pb_data/types.d.ts" />

// L-T03 (mit L-T04, L-T07, L-T48): Blockhinweis der Supersätze kürzer – „Beide Übungen direkt hintereinander, dann
// Pause.“ Ersetzt wird nur, was noch wörtlich so dasteht (Vorlagen und unveränderte Kopien in Routinen); Format
// (format: 2), IDs und alle übrigen Felder bleiben, alte Clients lesen nur einen anderen Text. Die Einheit zeigt den
// Hinweis sichtbar nur im ersten Supersatz, danach hinter dem Info-Knopf. down setzt genau diesen Text zurück.

const PAIRS = [
  ["Supersätze: beide Übungen direkt nacheinander, dann die Pause, dann die nächste Runde.", "Beide Übungen direkt hintereinander, dann Pause."],
];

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

migrate((app) => {
  swapHints(app, PAIRS);
}, (app) => {
  swapHints(app, PAIRS.map(([a, b]) => [b, a]));
});
