/// <reference path="../pb_data/types.d.ts" />

// Sicherung außerhalb des VPS (13. 12. 2026, docs/sicherung.md, Go-Paket backend/offsite): Ziel und Passphrase der
// verschlüsselten Ablage. Ein Eintrag, nur Superuser (alle Regeln null), eingetragen im Dashboard. Die Werte
// stehen damit auch in den Sicherungen selbst: lokal wie der Rest von pb_data, außerhalb nur verschlüsselt.

migrate((app) => {
  app.save(new Collection({
    type: "base",
    name: "tl_offsite",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { type: "bool", name: "enabled" },
      { type: "url", name: "endpoint", required: true, onlyDomains: [] },
      { type: "text", name: "bucket", required: true, max: 63 },
      { type: "text", name: "region", max: 40 },
      { type: "text", name: "access_key", required: true, max: 200 },
      { type: "text", name: "secret", required: true, max: 200 },
      { type: "text", name: "passphrase", required: true, min: 24, max: 500 },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("tl_offsite")); } catch (_) {}
});
