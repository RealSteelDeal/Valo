/// <reference path="../pb_data/types.d.ts" />

// Übliche Kennzahlen statt Volumen als Erfolgszahl:
// rpe – Anstrengung der ganzen Einheit (Session-RPE nach Foster 2001, Skala 1–10;
//       0 = nicht angegeben). Trainingslast = rpe × duration_min.
// sets_planned – geplante Sätze laut Vorlage und Phase beim Speichern (für „Sätze x/y“).

migrate((app) => {
  const c = app.findCollectionByNameOrId("sessions");
  c.fields.add(new NumberField({ name: "rpe", min: 0, max: 10, onlyInt: true }));
  c.fields.add(new NumberField({ name: "sets_planned", min: 0, max: 200, onlyInt: true }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("sessions");
  c.fields.removeByName("rpe");
  c.fields.removeByName("sets_planned");
  app.save(c);
});
