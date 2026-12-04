/// <reference path="../pb_data/types.d.ts" />

// Cardio draußen: Aktivitäten `gehen` und `laufen` (Zone 2 zuhause ohne Cardiogerät). Nur additiv;
// alte Clients zeigen für die neuen Werte kein Label und schreiben sie unverändert zurück.
const CARDIO_OLD = ["crosstrainer", "rad", "laufband", "gemischt", "laufband_gehen", "laufband_laufen", "rudern", "stepper"];
const CARDIO_NEW = [...CARDIO_OLD, "gehen", "laufen"];

migrate((app) => {
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.getByName("device").values = CARDIO_NEW;
  app.save(cardio);
}, (app) => {
  // Erst umschreiben, damit beim Entfernen der Werte kein Eintrag ungültig wird.
  const map = { gehen: "laufband_gehen", laufen: "laufband_laufen" };
  const rows = app.findRecordsByFilter("cardio_logs", "device = 'gehen' || device = 'laufen'", "", 0, 0);
  for (const r of rows) {
    r.set("device", map[r.getString("device")]);
    app.save(r);
  }
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.getByName("device").values = CARDIO_OLD;
  app.save(cardio);
});
