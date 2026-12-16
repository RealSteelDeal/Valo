/// <reference path="../pb_data/types.d.ts" />

// weigh_remind: Erinnerung ans Wiegen (L-W04) als { on, days, time }: an/aus, Wochentage (0 = Sonntag) und Uhrzeit.
// Eigenes Feld statt eines Schlüssels in `notify`: ältere Clients verwerfen dort unbekannte Schlüssel beim Speichern
// (saveNotify) und würden die Einstellung löschen (wie remind_lead, L-N04). Fehlt es, ist die Erinnerung aus.
// Das Feld hält nur die Einstellung, nie einen Körperwert und keinen Merker „heute gewogen“ (Einzelfrage G39, B).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "weigh_remind", maxSize: 2000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("weigh_remind");
  app.save(users);
});
