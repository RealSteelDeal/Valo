/// <reference path="../pb_data/types.d.ts" />

// Freunde-Paket F1 (docs/konzepte/freunde.md 3.6, 4, D7): Nachweis der Einwilligungen (A Pflicht, B freiwillig) als
// Protokoll, nur anhängen. Keine API-Regeln: geschrieben nur über /api/account/consent bzw. die Registrierung (Go),
// Änderungen verweigert ein Hook (backend/account). `at` = Serverzeit des Eintrags (nicht `created`, G).
// `text` = Kennung des Wortlauts (a1, b1, …), `policy` = Fassung der Datenschutzerklärung. Kein User-Agent, keine
// IP (Datenminimierung, G). Mit dem Konto gelöscht.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "consent_log",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "select", name: "kind", required: true, maxSelect: 1, values: ["a", "b"] },
      { type: "bool", name: "given" },
      { type: "text", name: "text", required: true, max: 16, pattern: "^[a-z][a-z0-9]{0,15}$" },
      { type: "number", name: "policy", required: true, min: 1, max: 1000, onlyInt: true },
      { type: "select", name: "source", required: true, maxSelect: 1, values: ["register", "onboarding", "settings", "policy"] },
      { type: "date", name: "at", required: true },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_consent_log_user ON consent_log (`user`, kind, `at`)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("consent_log")); } catch (_) {}
});
