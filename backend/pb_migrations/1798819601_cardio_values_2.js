/// <reference path="../pb_data/types.d.ts" />

// Cardio-Werte je Gerät (18. 12. 2026): Kalorien, Höhenmeter (Laufband, draußen) und Stockwerke (Stepper).
// Nur additiv, 0 = keine Angabe; alte Clients kennen die Felder nicht, schicken sie nie mit und lassen sie
// beim Bearbeiten unverändert.
const FIELDS = [
  { name: "kcal", min: 0, max: 5000, onlyInt: true },
  { name: "elev_m", min: 0, max: 10000, onlyInt: true },
  { name: "floors", min: 0, max: 2000, onlyInt: true },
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
