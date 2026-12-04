/// <reference path="../pb_data/types.d.ts" />

// Puls aus Apple Health (Web-App): Ein iOS-Kurzbefehl schickt Herzfrequenz-Messungen an POST /api/hr/import
// (Go, backend/hrimport). Angemeldet wird mit einem eigenen Import-Schlüssel, am Server liegt nur sein Hash.
// • sessions.hr_source: woher hr_avg/hr_max/hr_series stammen; leer bei Altdaten (mit hr_avg > 0 = Gurt).
// • hr_keys: ein Schlüssel je Konto (G), keine API-Regeln (nur Go, wie push_keys).
// • hr_imports: Rohwerte bis zur Übernahme durch die App, höchstens 14 Tage (G). Lesen und Löschen nur der
//   Besitzer, Anlegen und Ändern nur Go. samples = { t: [Sekunden ab from], bpm: [Ganzzahl] }.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  const ts = [
    { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
  ];

  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.add(new SelectField({ name: "hr_source", maxSelect: 1, values: ["gurt", "health"] }));
  app.save(sessions);

  app.save(new Collection({
    type: "base",
    name: "hr_keys",
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "text", name: "key_id", required: true, min: 16, max: 16, pattern: "^[0-9a-f]{16}$" },
      { type: "text", name: "hash", required: true, min: 64, max: 64, pattern: "^[0-9a-f]{64}$" },
      { type: "date", name: "last_used" },
      ...ts,
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_hr_keys_id ON hr_keys (key_id)",
      "CREATE UNIQUE INDEX idx_hr_keys_user ON hr_keys (`user`)",
    ],
  }));

  const owner = "@request.auth.id != '' && user = @request.auth.id";
  app.save(new Collection({
    type: "base",
    name: "hr_imports",
    listRule: owner,
    viewRule: owner,
    createRule: null,
    updateRule: null,
    deleteRule: owner,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "date", name: "from", required: true },
      { type: "date", name: "to", required: true },
      { type: "number", name: "n", min: 0, max: 20000, onlyInt: true },
      { type: "text", name: "source", max: 100 },
      { type: "json", name: "samples", maxSize: 400000 },
      ...ts,
    ],
    indexes: ["CREATE INDEX idx_hr_imports_user ON hr_imports (`user`, `from`)"],
  }));
}, (app) => {
  for (const name of ["hr_imports", "hr_keys"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) {}
  }
  const sessions = app.findCollectionByNameOrId("sessions");
  sessions.fields.removeByName("hr_source");
  app.save(sessions);
});
