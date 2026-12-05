/// <reference path="../pb_data/types.d.ts" />

// Paket 4, P4-1: Aktivitäten außerhalb des Studios (Gehen, Radfahren, Laufen, Schwimmen, Wandern, Sonstiges).
// Eigene Collection statt `sessions`: Schulterwert-Mittel (Go, Tipp), Erinnerungen, alte Clients und alle Verbraucher
// von `buildEntries` bleiben unberührt (Konzept koerper-p4.md 3.1.2, Entscheidung 6.1). Nur der Besitzer liest,
// legt an, ändert und löscht; `user` ist nicht umschreibbar. client_id je Konto eindeutig, damit ein abgebrochener
// Upload der lokalen Warteschlange kein Duplikat anlegt (wie `sessions.client_id`).

const AUTHED = '@request.auth.id != ""';
const OWN = `${AUTHED} && user = @request.auth.id`;
const USER_FIXED = "(@request.body.user:isset = false || @request.body.user = @request.auth.id)";

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "activities",
    listRule: OWN,
    viewRule: OWN,
    createRule: `${AUTHED} && @request.body.user = @request.auth.id`,
    updateRule: `${OWN} && ${USER_FIXED}`,
    deleteRule: OWN,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "text", name: "client_id", max: 60 },
      { type: "date", name: "started", required: true },
      { type: "number", name: "duration_min", required: true, onlyInt: true, min: 1, max: 600 },
      { type: "select", name: "type", required: true, maxSelect: 1, values: ["gehen", "rad", "laufen", "schwimmen", "wandern", "sonstiges"] },
      { type: "select", name: "intensity", required: true, maxSelect: 1, values: ["leicht", "mittel", "anstrengend"] },
      { type: "number", name: "km", min: 0, max: 500 },
      { type: "text", name: "note", max: 500 },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_activities_client ON activities (`user`, client_id) WHERE client_id != ''",
      "CREATE INDEX idx_activities_user ON activities (`user`, started)",
    ],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("activities")); } catch (_) {}
});
