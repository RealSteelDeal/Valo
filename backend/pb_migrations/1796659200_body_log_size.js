/// <reference path="../pb_data/types.d.ts" />

// body_log trägt jetzt je Tag auch Körperfett und Umfänge (Taille, Brust, Oberarm, Hüfte,
// Oberschenkel). 50 kB reichten für tägliches Wiegen nur gut zwei Jahre; 1 MB reicht Jahrzehnte.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("body_log").maxSize = 1000000;
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("body_log").maxSize = 50000;
  app.save(users);
});
