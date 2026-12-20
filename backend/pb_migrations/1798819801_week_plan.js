/// <reference path="../pb_data/types.d.ts" />

// Wochenplanung neu (Lukas 20. 12. 2026, docs/konzepte/wochenplan-pause.md):
// - progress: Pausen auf den Tag genau (`breaks` mit eingefrorenen Abzügen je Woche, höchstens 40 ≈ 20 kB) neben den
//   Wochen-Pausen und ihren Spiegeln (`pauses`, ≈ 6 kB) und den Erfolgen; 40 000 Byte statt 10 000.
// - plan_remind: Erinnerung „Woche planen“ als { on, mode, day, time, done }. Eigenes Feld statt eines Schlüssels in
//   `notify`: ältere Clients verwerfen dort unbekannte Schlüssel beim Speichern (saveNotify), wie weigh_remind.
//   Fehlt es, gilt die Vorgabe (mit dem Wochenrückblick).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("progress").maxSize = 40000;
  users.fields.add(new JSONField({ name: "plan_remind", maxSize: 2000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("progress").maxSize = 10000;
  users.fields.removeByName("plan_remind");
  app.save(users);
});
