/// <reference path="../pb_data/types.d.ts" />

// lift_goals: selbst gesetztes Kraftziel je Übung { "<übungs-key>": { kg, reps } | { reps } | { sec } }. Nur das Ziel;
// Stand und „Geschafft am“ rechnet der Client aus den Einheiten. 15 kB reichen für die 200 Übungen, auf die der Client
// begrenzt (je Eintrag höchstens rund 60 Byte).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "lift_goals", maxSize: 15000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("lift_goals");
  app.save(users);
});
