/// <reference path="../pb_data/types.d.ts" />

// Korrektur A1: `sessions.user` darf beim Ändern nicht auf ein anderes Konto umgeschrieben werden. Die Update-Regel aus
// der Init-Migration prüfte nur den gespeicherten Besitzer; templates, exercises, activities und body_photos sperren das
// Umschreiben schon (`USER_FIXED`). Ohne Sperre landete eine Einheit samt Sätzen und Cardio bei einem fremden Konto.
// Alte Clients schicken beim Ändern höchstens die eigene ID und sind nicht betroffen.

const OLD = '@request.auth.id != "" && user = @request.auth.id';
const USER_FIXED = "(@request.body.user:isset = false || @request.body.user = @request.auth.id)";
const NEW = `${OLD} && ${USER_FIXED}`;

migrate((app) => {
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.updateRule = NEW;
  app.save(sessions);
}, (app) => {
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.updateRule = OLD;
  app.save(sessions);
});
