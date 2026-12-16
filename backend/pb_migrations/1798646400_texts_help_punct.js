/// <reference path="../pb_data/types.d.ts" />

// Lösungskatalog „Bedienung“ 15. 12. 2026, L-T12: im Hilfetext der globalen Übung `warm` nur Satzzeichen
// (kein Gedankenstrich): „Crosstrainer, Fahrrad-Ergometer oder Laufband, was gerade frei ist.“ Ersetzt wird nur, was
// noch wörtlich so dasteht; Format und übrige Felder bleiben, alte Clients lesen nur einen anderen Text.
// down setzt genau diesen Text zurück, wenn er noch unverändert ist.

const GERAET = ["Crosstrainer, Fahrrad-Ergometer oder Laufband – was gerade frei ist.", "Crosstrainer, Fahrrad-Ergometer oder Laufband, was gerade frei ist."];

const parse = (s, d) => {
  try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; }
};

function swap(app, from, to) {
  let r;
  try {
    r = app.findFirstRecordByFilter("exercises", "key = 'warm' && user = ''");
  } catch (_) {
    return;
  }
  const help = parse(r.getString("help"), null);
  if (!help || help.geraet !== from) return;
  help.geraet = to;
  r.set("help", help);
  app.saveNoValidate(r);
}

migrate((app) => {
  swap(app, GERAET[0], GERAET[1]);
}, (app) => {
  swap(app, GERAET[1], GERAET[0]);
});
