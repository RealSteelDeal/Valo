/// <reference path="../pb_data/types.d.ts" />

// Satztypen: type – leer = Arbeitssatz, "warmup" = Aufwärmsatz (zählt nirgends mit),
// "drop" = Drop-Satz (gehört zum vorherigen Arbeitssatz, kein eigener geplanter Satz).
// failure – bis Muskelversagen (auch bei Drop-Sätzen möglich, daher eigenes Feld).
// rpe (seit der Init-Migration) trägt ab jetzt die Reserve je Satz: rpe = 10 − RIR (4+ → 6, 0 = keine Angabe).
// Ältere Clients schicken die Felder nicht und legen damit Arbeitssätze an.

migrate((app) => {
  const c = app.findCollectionByNameOrId("set_logs");
  c.fields.add(new SelectField({ name: "type", maxSelect: 1, values: ["warmup", "drop"] }));
  c.fields.add(new BoolField({ name: "failure" }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("set_logs");
  c.fields.removeByName("type");
  c.fields.removeByName("failure");
  app.save(c);
});
