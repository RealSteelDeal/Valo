/// <reference path="../pb_data/types.d.ts" />

// Schulterwert leer statt vorab 0 (UX-Prüfung 14. 12. 2026, E2): sessions.shoulder_none = true heißt
// „nicht angegeben“; shoulder bleibt dann 0, damit alte Clients nichts Neues sehen. Nur additiv: alte
// Einheiten und Outbox-Einträge älterer Stände haben false, ihr Wert gilt wie bisher als angegeben.

migrate((app) => {
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.add(new BoolField({ name: "shoulder_none" }));
  app.save(sessions);
}, (app) => {
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.removeByName("shoulder_none");
  app.save(sessions);
});
