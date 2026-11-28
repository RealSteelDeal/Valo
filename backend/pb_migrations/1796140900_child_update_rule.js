/// <reference path="../pb_data/types.d.ts" />

// Sätze und Cardio-Einträge dürfen beim Ändern nur in eine eigene Einheit wechseln.
// Bisher prüfte die Update-Regel nur die bisherige Einheit; ein Satz ließ sich so
// in die Einheit eines anderen Kontos verschieben.

const OLD = '@request.auth.id != "" && session.user = @request.auth.id';
const NEW = OLD + ' && (@request.body.session:isset = false || @request.body.session.user = @request.auth.id)';

migrate((app) => {
  for (const name of ["set_logs", "cardio_logs"]) {
    const c = app.findCollectionByNameOrId(name);
    c.updateRule = NEW;
    app.save(c);
  }
}, (app) => {
  for (const name of ["set_logs", "cardio_logs"]) {
    const c = app.findCollectionByNameOrId(name);
    c.updateRule = OLD;
    app.save(c);
  }
});
