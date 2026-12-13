/// <reference path="../pb_data/types.d.ts" />

// Passkeys (W2, 13. 12. 2026): Anmelden mit Face ID bzw. Touch ID über WebAuthn. Angelegt und geprüft wird nur über
// die Go-Routen (backend/passkey); die App liest und löscht ihre eigenen. `data` = öffentlicher Schlüssel samt Zähler
// (go-webauthn `Credential`), versteckt; `cred_id` = Kennung des Passkeys (base64url), eindeutig. Mit dem Konto gelöscht.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "passkeys",
    listRule: "user = @request.auth.id",
    viewRule: "user = @request.auth.id",
    createRule: null,
    updateRule: null,
    deleteRule: "user = @request.auth.id",
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "text", name: "cred_id", required: true, max: 400, hidden: true },
      { type: "text", name: "name", max: 60 },
      { type: "json", name: "data", maxSize: 20000, hidden: true },
      { type: "date", name: "last_used" },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_passkeys_cred ON passkeys (cred_id)",
      "CREATE INDEX idx_passkeys_user ON passkeys (`user`)",
    ],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("passkeys")); } catch (_) {}
});
