/// <reference path="../pb_data/types.d.ts" />

// onboarding: Stand des Onboardings am Konto (Einfach E7, docs/konzepte/einfach-onboarding.md 4.7).
// { v: 1, state: started|later|done|standard, step, at, offer? } – nur der Ablauf, keine Gesundheitsangaben;
// die Antworten liegen in profile, body_log und coach, die Einwilligungen in consent_log (Freunde-Paket).
// Eigenes Feld, weil der Grabstein von „Trainingsprofil löschen“ coach ganz ersetzt. 2 kB (G).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "onboarding", maxSize: 2000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("onboarding");
  app.save(users);
});
