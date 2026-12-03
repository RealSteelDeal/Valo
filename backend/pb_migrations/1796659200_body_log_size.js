/// <reference path="../pb_data/types.d.ts" />

// body_log trägt jetzt je Tag auch Körperfett und Umfänge (Taille, Brust, Oberarm, Hüfte,
// Oberschenkel). 50 kB reichten für tägliches Wiegen gut 4 Jahre, mit allen Werten täglich nur gut
// 1 Jahr (~106 Byte je Eintrag); 1 MB reicht damit über 20 Jahre.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("body_log").maxSize = 1000000;
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("body_log").maxSize = 50000;
  app.save(users);
});
