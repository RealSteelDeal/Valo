/// <reference path="../pb_data/types.d.ts" />

// Körperprofil für die Kalorienrechnung: { sex: "m"|"f", birth_year, weight_kg, body_fat_pct? }.
// Am eigenen users-Datensatz, damit alle Geräte gleich rechnen.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "profile", maxSize: 2000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("profile");
  app.save(users);
});
