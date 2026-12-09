/// <reference path="../pb_data/types.d.ts" />

// Cardio-Werte (9. 12. 2026): Stufe, Umdrehungen/min (Rad), Schritte/min und Schritte gesamt (Crosstrainer).
// Die Distanz (`distance_km`) gibt es seit der ersten Migration. Nur additiv, 0 = keine Angabe; alte Clients
// kennen die Felder nicht, schicken sie nie mit und lassen sie beim Bearbeiten unverändert.
const FIELDS = [
  { name: "level", min: 0, max: 40, onlyInt: true },
  { name: "rpm", min: 0, max: 250, onlyInt: true },
  { name: "spm", min: 0, max: 300, onlyInt: true },
  { name: "steps", min: 0, max: 100000, onlyInt: true },
];

migrate((app) => {
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  for (const f of FIELDS) cardio.fields.add(new NumberField(f));
  app.save(cardio);
}, (app) => {
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  for (const f of FIELDS) cardio.fields.removeByName(f.name);
  app.save(cardio);
});
