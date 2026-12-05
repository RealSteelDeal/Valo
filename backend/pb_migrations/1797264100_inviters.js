/// <reference path="../pb_data/types.d.ts" />

// Freunde-Paket F1 (docs/konzepte/freunde.md 3.1, 4): Einladungsrecht je Konto, gepflegt vom Superuser im Dashboard.
// Keine API-Regeln, keine Datensätze: Fehlt der Eintrag, gelten Vorgaben im Code (backend/account: Bestandskonto
// 5 Einladungen und Reset-Codes, neues Konto 0; G). Ein Eintrag gewinnt.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "inviters",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "number", name: "quota", min: 0, max: 20, onlyInt: true },
      { type: "bool", name: "can_reset" },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_inviters_user ON inviters (`user`)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("inviters")); } catch (_) {}
});
