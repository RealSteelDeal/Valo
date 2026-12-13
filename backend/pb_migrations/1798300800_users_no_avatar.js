/// <reference path="../pb_data/types.d.ts" />

// Prüfung C1 (13. 12. 2026): Das Feld `avatar` aus der PocketBase-Vorlage nutzt Valo nirgends. Es nahm SVG an, war
// ungeschützt und ohne eigene Größengrenze. Weg damit; zurück kommt es leer wie in der Vorlage.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("avatar");
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new FileField({
    name: "avatar",
    maxSelect: 1,
    mimeTypes: ["image/jpeg", "image/png", "image/svg+xml", "image/gif", "image/webp"],
  }));
  app.save(users);
});
