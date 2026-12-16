/// <reference path="../pb_data/types.d.ts" />

// avg_hr – Ø Puls einer sonstigen Aktivität (L-E40, „Ausdauer mit der Uhr“), von Hand eingetragen, 0 = keine Angabe.
// Additiv: alte Clients kennen das Feld nicht und lassen es beim Bearbeiten stehen. Gesundheitsdatum wie der Puls der
// Einheiten (Klartext wie die übrige Aktivität, Datenschutz-Fassung 17); nie in Mitteilungen, Push oder Apple Health.

migrate((app) => {
  const c = app.findCollectionByNameOrId("activities");
  c.fields.add(new NumberField({ name: "avg_hr", onlyInt: true, min: 0, max: 230 }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("activities");
  c.fields.removeByName("avg_hr");
  app.save(c);
});
