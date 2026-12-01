/// <reference path="../pb_data/types.d.ts" />

// ex_notes: Notiz je Übung am Konto, z. B. Geräteeinstellung { "<übungs-key>": "Sitz Stufe 4" }.
// body_log: Körpergewicht-Verlauf [{ date: "YYYY-MM-DD", kg }], ein Eintrag je Tag.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "ex_notes", maxSize: 20000 }));
  users.fields.add(new JSONField({ name: "body_log", maxSize: 50000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("ex_notes");
  users.fields.removeByName("body_log");
  app.save(users);
});
