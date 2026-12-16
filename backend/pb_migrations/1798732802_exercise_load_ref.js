/// <reference path="../pb_data/types.d.ts" />

// load_ref – Gewichtsbezug einer Übung (Muster M-08, L-E05): total (mit Stange) | per_dumbbell (je Hantel) |
// added (Zusatzgewicht) | assist (Gegengewicht) | plain (nur kg). Additiv und leer: der Client leitet den Bezug
// ab, solange das Feld fehlt (loadRefOf in web/src/lib/loadRef.js). Keine Daten werden umgeschrieben.

migrate((app) => {
  const c = app.findCollectionByNameOrId("exercises");
  c.fields.add(new SelectField({ name: "load_ref", maxSelect: 1, values: ["total", "per_dumbbell", "added", "assist", "plain"] }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("exercises");
  c.fields.removeByName("load_ref");
  app.save(c);
});
