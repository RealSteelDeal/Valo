/// <reference path="../pb_data/types.d.ts" />

// Freunde-Paket F1 (docs/konzepte/freunde.md 3.1, 3.5, 4): Einladungs- und Reset-Codes. Keine API-Regeln, nur die
// Go-Routen (backend/account) lesen und schreiben. Gespeichert ist nur der HMAC-SHA-256 des Codes mit Server-Geheimnis
// (code_hash), nie der Code selbst. kind = invite (Kontingent) bzw. reset (30 min, nur mit target).
// created_by löscht mit dem Konto; target und used_by sind optional und werden beim Löschen des Kontos geleert.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "invites",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { type: "select", name: "kind", required: true, maxSelect: 1, values: ["invite", "reset"] },
      { type: "text", name: "code_hash", required: true, min: 64, max: 64, pattern: "^[0-9a-f]{64}$" },
      { type: "relation", name: "created_by", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "relation", name: "target", collectionId: usersId, maxSelect: 1, cascadeDelete: false },
      { type: "date", name: "expires", required: true },
      { type: "date", name: "used_at" },
      { type: "relation", name: "used_by", collectionId: usersId, maxSelect: 1, cascadeDelete: false },
      { type: "bool", name: "revoked" },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_invites_hash ON invites (code_hash)",
      "CREATE INDEX idx_invites_owner ON invites (created_by, kind)",
    ],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("invites")); } catch (_) {}
});
