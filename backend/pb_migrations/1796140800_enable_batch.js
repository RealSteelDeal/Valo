/// <reference path="../pb_data/types.d.ts" />

// Batch-API einschalten: Beim Bearbeiten einer Einheit werden Einheit, Sätze und
// Cardio-Einträge in einer Transaktion gespeichert – ganz oder gar nicht.
// Die Collection-Regeln gelten auch für Batch-Anfragen.

migrate((app) => {
  const s = app.settings();
  s.batch.enabled = true;
  s.batch.maxRequests = 100;
  s.batch.timeout = 10;
  app.save(s);
}, (app) => {
  const s = app.settings();
  s.batch.enabled = false;
  app.save(s);
});
