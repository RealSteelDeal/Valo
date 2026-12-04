/// <reference path="../pb_data/types.d.ts" />

// Plan aktualisieren (Datenbasis): Was in der Einheit vom Plan abwich, damit spätere Vorschläge
// Tausch, Weglassen und Zeitbudget mit dem Routinenstand vergleichen können.
// sessions.plan_trace = { v: 1, rv?: Fingerabdruck der Routinen-Blöcke beim Start, budget?: { minutes, from, to, skip?: [Block-ID] },
//   skip?: [Block-ID], swaps?: [{ item, from, to }] }
// skip = selbst weggelassen, budget.skip = vom Zeitbudget weggelassen (getrennt, damit knappe Zeit nicht als
// Entscheidung gilt).
// Nur additiv und nur App-intern (nie CSV, Health, Mitteilungen). Leer = unbekannt (alte Clients,
// alte Outbox-Einträge, nachgetragene Einheiten). Der Client kürzt seine Listen, damit maxSize nie
// einen Upload blockiert (plantrace.js, PLAN_TRACE_MAX_BYTES).

migrate((app) => {
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.add(new JSONField({ name: "plan_trace", maxSize: 10000 }));
  app.save(sessions);
}, (app) => {
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.removeByName("plan_trace");
  app.save(sessions);
});
