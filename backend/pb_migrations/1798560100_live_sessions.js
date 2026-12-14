/// <reference path="../pb_data/types.d.ts" />

// Laufende Einheit geräteübergreifend (Entscheidung Lukas 14. 12. 2026, „Fließend mitnehmen“): je Konto ein
// Datensatz mit dem Stand der laufenden Einheit, damit ein anderes Gerät sie fortsetzen kann. Keine API-Regeln:
// gelesen und geschrieben wird nur über /api/live (Go, backend/live, mit Versionszähler `rev` gegen verlorene
// Änderungen). `state` = Inhalt von `tl-live` (null, wenn keine läuft), `sid` = Kennung der laufenden Einheit,
// `ended` = Kennungen zuletzt beendeter bzw. ersetzter Einheiten (höchstens 20), `stale` = davon die, die ein Gerät auf
// einem älteren Stand beendet hat (ein anderes Gerät fragt dann, statt still zu verwerfen), `device` = grobe Geräteart
// („iPad“), `wid` = Kennung des letzten Schreibvorgangs (erkennt eine verlorene Antwort). Mit dem Konto gelöscht.

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "live_sessions",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "text", name: "sid", max: 40 },
      { type: "json", name: "state", maxSize: 400000 },
      { type: "number", name: "rev", onlyInt: true, min: 0 },
      { type: "json", name: "ended", maxSize: 2000 },
      { type: "json", name: "stale", maxSize: 2000 },
      { type: "text", name: "device", max: 20 },
      { type: "text", name: "wid", max: 20 },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_live_sessions_user ON live_sessions (`user`)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("live_sessions")); } catch (_) {}
});
