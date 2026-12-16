/// <reference path="../pb_data/types.d.ts" />

// Zweites Gerät (L-E21, Paket C1 16. 12. 2026): `last_end` = { sid, device, saved, at } der zuletzt beendeten Einheit,
// damit ein anderes Gerät sagt „Auf deinem iPhone um 16:41 gespeichert.“ statt „gespeichert oder verworfen“.
// Gesetzt nur über POST /api/live/end (backend/live). Ältere Clients senden kein Gerät: dann bleibt das Feld leer.

migrate((app) => {
  const c = app.findCollectionByNameOrId("live_sessions");
  c.fields.add(new JSONField({ name: "last_end", maxSize: 500 }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("live_sessions");
  c.fields.removeByName("last_end");
  app.save(c);
});
