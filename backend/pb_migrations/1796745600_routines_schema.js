/// <reference path="../pb_data/types.d.ts" />

// Routinen statt Phasen: Vorlagen im Format 2 (frei zusammengestellte Blöcke), eigene Übungen
// mit Muskelgruppen und Erfassungsart, Halteübungen in Sekunden, Cardio-Rolle, Titel je Einheit
// und das Wochen-Soll als Verlauf am Konto (goal_log).
//
// Regeln: Alte Clients kennen Format 2 nicht. Ihr Plan-Editor schickt kein `format` und darf eine
// Routine weder überschreiben noch löschen. `user` lässt sich nicht auf ein anderes Konto umschreiben,
// und Sätze dürfen nur auf globale oder eigene Übungen zeigen.

const AUTHED = '@request.auth.id != ""';
const OWN = `${AUTHED} && user = @request.auth.id`;
const USER_FIXED = "(@request.body.user:isset = false || @request.body.user = @request.auth.id)";
const VIA_SESSION = `${AUTHED} && session.user = @request.auth.id`;

// Stand vor dieser Migration (Init-Migration und 1796140900_child_update_rule.js).
const OLD = {
  templatesUpdate: OWN,
  templatesDelete: OWN,
  exercisesUpdate: OWN,
  setLogsCreate: `${VIA_SESSION} && @request.body.session.user = @request.auth.id`,
  setLogsUpdate: `${VIA_SESSION} && (@request.body.session:isset = false || @request.body.session.user = @request.auth.id)`,
};

const NEW = {
  templatesUpdate: `${OWN} && (format != 2 || @request.body.format = 2) && ${USER_FIXED}`,
  templatesDelete: `${OWN} && format != 2`,
  exercisesUpdate: `${OWN} && ${USER_FIXED}`,
  setLogsCreate: `${OLD.setLogsCreate} && (@request.body.exercise.user = "" || @request.body.exercise.user = @request.auth.id)`,
  setLogsUpdate: `${OLD.setLogsUpdate} && (@request.body.exercise:isset = false || @request.body.exercise.user = "" || @request.body.exercise.user = @request.auth.id)`,
};

const KINDS_OLD = ["kraft", "cardio", "schulter"];
const KINDS_NEW = ["kraft", "cardio", "schulter", "dehnen"];
const TRACKING = ["weight_reps", "assisted", "bodyweight", "time"];

migrate((app) => {
  const templates = app.findCollectionByNameOrId("templates");
  templates.fields.add(new NumberField({ name: "format", onlyInt: true, min: 0, max: 9 }));
  templates.fields.add(new BoolField({ name: "archived" }));
  templates.fields.add(new JSONField({ name: "legacy", maxSize: 200000 }));
  templates.updateRule = NEW.templatesUpdate;
  templates.deleteRule = NEW.templatesDelete;
  app.save(templates);

  const exercises = app.findCollectionByNameOrId("exercises");
  exercises.fields.getByName("kind").values = KINDS_NEW;
  exercises.fields.add(new JSONField({ name: "muscles", maxSize: 500 }));
  exercises.fields.add(new SelectField({ name: "tracking", maxSelect: 1, values: TRACKING }));
  exercises.fields.add(new BoolField({ name: "archived" }));
  exercises.updateRule = NEW.exercisesUpdate;
  app.save(exercises);

  const setLogs = app.findCollectionByNameOrId("set_logs");
  setLogs.fields.add(new NumberField({ name: "seconds", onlyInt: true, min: 0, max: 3600 }));
  setLogs.createRule = NEW.setLogsCreate;
  setLogs.updateRule = NEW.setLogsUpdate;
  app.save(setLogs);

  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.add(new SelectField({ name: "role", maxSelect: 1, values: ["warm", "main", "cool"] }));
  app.save(cardio);

  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.add(new TextField({ name: "title", max: 120 }));
  app.save(sessions);

  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "goal_log", maxSize: 20000 }));
  app.save(users);
}, (app) => {
  for (const r of app.findAllRecords("exercises")) {
    if (r.getString("kind") === "dehnen") {
      r.set("kind", "schulter");
      app.save(r);
    }
  }

  const templates = app.findCollectionByNameOrId("templates");
  for (const f of ["format", "archived", "legacy"]) templates.fields.removeByName(f);
  templates.updateRule = OLD.templatesUpdate;
  templates.deleteRule = OLD.templatesDelete;
  app.save(templates);

  const exercises = app.findCollectionByNameOrId("exercises");
  for (const f of ["muscles", "tracking", "archived"]) exercises.fields.removeByName(f);
  exercises.fields.getByName("kind").values = KINDS_OLD;
  exercises.updateRule = OLD.exercisesUpdate;
  app.save(exercises);

  const setLogs = app.findCollectionByNameOrId("set_logs");
  setLogs.fields.removeByName("seconds");
  setLogs.createRule = OLD.setLogsCreate;
  setLogs.updateRule = OLD.setLogsUpdate;
  app.save(setLogs);

  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.removeByName("role");
  app.save(cardio);

  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.removeByName("title");
  app.save(sessions);

  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("goal_log");
  app.save(users);
});
