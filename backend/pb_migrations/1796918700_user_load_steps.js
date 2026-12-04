/// <reference path="../pb_data/types.d.ts" />

// load_steps: kleinster Gewichtsschritt je Übung { "<übungs-key>": kg } für Geräte ohne Scheiben
// (Steckgewicht, Kurzhanteln). Für Scheiben-Übungen gilt der Scheibenrechner (users.plates).
// Eigenes Feld, weil ältere Clients users.plates beim Schreiben auf { base, sides } normalisieren.
// 10 kB reichen für die 200 Übungen, auf die der Client begrenzt (je Eintrag rund 20 Byte).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "load_steps", maxSize: 10000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("load_steps");
  app.save(users);
});
