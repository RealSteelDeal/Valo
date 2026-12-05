/// <reference path="../pb_data/types.d.ts" />

// Paket 4, P4-5: Fortschrittsfotos am Server (Konzept koerper-p4.md 3.4.2, Entscheidung 6.12). Speicherort ist der
// lokale PocketBase-Speicher im bestehenden Volume (pb_data/storage), ohne S3 und ohne iCloud. Die Dateifelder sind
// geschützt: PocketBase liefert sie nur mit kurzlebigem Datei-Token und wendet dabei die viewRule an, also nur an den
// Besitzer. Vorschaubild (`thumb`) erzeugt der Client, weil der Server verschlüsselte Dateien nicht verkleinern kann
// (6.22); deshalb keine PocketBase-`thumbs`. `enc` leer = unverschlüsselt, sonst der Umschlag je Foto (3.5, P4-7).
// Keine `mimeTypes`: PocketBase erkennt den Typ am Inhalt, und zufälliges Chiffrat sieht etwa jedes 2500. Mal wie
// eine bekannte Signatur aus (gzip, MP3, EXE …) – verschlüsselte Uploads scheiterten dann zufällig. Klartext prüft
// der Hook selbst auf JPEG; den Dateinamen ersetzt er durch einen neutralen.
// Weitere Prüfungen (JPEG, Metadaten, Verschlüsselungspflicht, Anzahl, Dateien nicht austauschbar) macht der
// Go-Hook backend/photos. Löschen des Kontos löscht Datensätze und Dateien mit (cascadeDelete).

const AUTHED = '@request.auth.id != ""';
const OWN = `${AUTHED} && user = @request.auth.id`;
const USER_FIXED = "(@request.body.user:isset = false || @request.body.user = @request.auth.id)";

migrate((app) => {
  const usersId = app.findCollectionByNameOrId("users").id;
  app.save(new Collection({
    type: "base",
    name: "body_photos",
    listRule: OWN,
    viewRule: OWN,
    createRule: `${AUTHED} && @request.body.user = @request.auth.id`,
    updateRule: `${OWN} && ${USER_FIXED}`,
    deleteRule: OWN,
    fields: [
      { type: "relation", name: "user", collectionId: usersId, maxSelect: 1, cascadeDelete: true, required: true },
      { type: "text", name: "client_id", max: 60 },
      { type: "text", name: "date", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      { type: "select", name: "pose", required: true, maxSelect: 1, values: ["vorne", "seite", "hinten"] },
      { type: "file", name: "file", required: true, maxSelect: 1, maxSize: 3146752, protected: true },
      { type: "file", name: "thumb", required: true, maxSelect: 1, maxSize: 262144, protected: true },
      { type: "json", name: "enc", maxSize: 2000 },
      { type: "number", name: "width", required: true, onlyInt: true, min: 1, max: 2048 },
      { type: "number", name: "height", required: true, onlyInt: true, min: 1, max: 2048 },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_body_photos_client ON body_photos (`user`, client_id) WHERE client_id != ''",
      "CREATE INDEX idx_body_photos_user ON body_photos (`user`, date)",
    ],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("body_photos")); } catch (_) {}
});
