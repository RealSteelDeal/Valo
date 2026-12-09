/// <reference path="../pb_data/types.d.ts" />
// Widerstandsstufe am Cardio-Gerät (zuerst Crosstrainer): cardio_logs.level 1–30, 0 = keine Angabe.
// Nur additiv: ältere Clients kennen das Feld nicht und lassen es beim Bearbeiten stehen.
migrate((app) => {
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.add(new NumberField({ name: "level", min: 0, max: 30, onlyInt: true }));
  app.save(cardio);
}, (app) => {
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.removeByName("level");
  app.save(cardio);
});
