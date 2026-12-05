/// <reference path="../pb_data/types.d.ts" />

// body_more: weitere Körperdaten am Konto (docs/konzepte/koerper-p4.md 3.2.2). Zuerst nur `goal` = Start und
// gesehene Zwischenziele zum Zielgewicht (P4-4); eigene Messwerte (defs, hide, log) folgen mit P4-3 im selben Feld.
// Eigenes Feld, weil ältere Clients unbekannte Schlüssel in profile und body_log beim Speichern löschen würden.
// 1 MB wie body_log (1796659200_body_log_size.js), weil P4-3 hier einen Verlauf je Tag ablegt.
// Die verschlüsselte Fassung (enc_body_more) kommt mit P4-3 zusammen mit dem Tresor (Freunde F-E2/F-E3).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "body_more", maxSize: 1000000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("body_more");
  app.save(users);
});
