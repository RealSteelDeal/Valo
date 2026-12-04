/// <reference path="../pb_data/types.d.ts" />

// Keine Selbstregistrierung: Konten legt der Admin im Dashboard (/_/) an. createRule null = nur Superuser;
// der PocketBase-Standard "" erlaubt jedem anonym ein Konto anzulegen. Anmelden, Lesen und Ändern des
// eigenen Kontos bleiben unverändert.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.createRule = null;
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.createRule = "";
  app.save(users);
});
