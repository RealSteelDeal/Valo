/// <reference path="../pb_data/types.d.ts" />

// plates: Scheibenrechner am Konto. { avail: [25, 20, …] (kg, verfügbare Scheiben),
//   ex: { "<übungs-key>": { base: 20 (Leergewicht/Stange kg), sides: 2 } } }.
// 20 kB reichen für über 200 Übungen (je Eintrag rund 60 Byte); der Client begrenzt auf 200.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "plates", maxSize: 20000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("plates");
  app.save(users);
});
