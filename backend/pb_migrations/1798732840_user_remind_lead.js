/// <reference path="../pb_data/types.d.ts" />

// remind_lead: Vorlauf der Erinnerung an die Einheit in Minuten (0 = zur Uhrzeit im Wochenplan, 30, 60; L-N04).
// Eigenes Feld statt eines Schlüssels in `notify`: ältere Clients verwerfen dort unbekannte Schlüssel beim Speichern
// (saveNotify) und würden den Wert löschen. Fehlt er, gilt 0 wie bisher.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new NumberField({ name: "remind_lead", onlyInt: true, min: 0, max: 120 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("remind_lead");
  app.save(users);
});
