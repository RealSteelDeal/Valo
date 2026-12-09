/// <reference path="../pb_data/types.d.ts" />

// Melden (Bug/Idee, entschieden 9. 12. 2026): Meldungen aus der App liegen nur am eigenen Server. Keine API-Regeln:
// geschrieben wird nur über POST /api/report (Go, backend/report), gelesen nur vom Betreiber (Dashboard bzw.
// GET /api/report/export als Superuser). `context` = Technik, letzte Fehler und Zustand der Seite, vom Client aus
// einer festen Liste gebaut (web/src/lib/report.js), nie Gesundheits- oder Körperdaten. `image` ist geschützt
// (viewRule null: nur Superuser), JPEG ohne Metadaten, vom Server geprüft. Mit dem Konto gelöscht.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "reports",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "select", name: "kind", required: true, maxSelect: 1, values: ["bug", "idea"] },
      { type: "text", name: "text", required: true, max: 2000 },
      { type: "file", name: "image", maxSelect: 1, maxSize: 1572864, protected: true },
      { type: "json", name: "context", maxSize: 20000 },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_reports_user ON reports (`user`, created)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("reports")); } catch (_) {}
});
