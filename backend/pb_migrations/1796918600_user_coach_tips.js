/// <reference path="../pb_data/types.d.ts" />

// coach: Trainingsprofil (Erfahrung, Alltag, Tage/Zeit, Ziele, Schwerpunkt, Geräte, Einschränkungen,
//   Freigabe, Vorlieben). Gesundheitsdaten (Art. 9 DSGVO): nur der Besitzer liest das Konto, nie in
//   Push-Texten, CSV oder Apple Health. tips: Zustand der Tipps (an/aus, Kategorien, gesehen/ausgeblendet).
// Keine Vorbelegung: Einschränkungen speichert nur der Nutzer selbst.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "coach", maxSize: 20000 }));
  users.fields.add(new JSONField({ name: "tips", maxSize: 20000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("coach");
  users.fields.removeByName("tips");
  app.save(users);
});
