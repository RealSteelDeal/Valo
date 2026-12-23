/// <reference path="../pb_data/types.d.ts" />

// break_notes: freiwilliger Grund je Pause (Krank, Urlaub, Viel los, Anderes; Lukas 22. 12. 2026, Konzept
// docs/konzepte/wochenplan-pause.md 3.5). „Krank“ ist eine Gesundheitsangabe: Der Wert steht am Server nur verschlüsselt
// in enc_break_notes (backend/vault weist Klartext in break_notes immer ab, auch bei Bestandskonten ohne Verschlüsselung).
// Das Klartextfeld gibt es nur, damit es wie die übrigen geheimen Felder aufgebaut ist (vault.js SECRET_FIELDS).
// Eigenes Feld statt progress.breaks, weil progress Klartext ist und ältere Clients es ganz ersetzen.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "break_notes", maxSize: 4000 }));
  users.fields.add(new JSONField({ name: "enc_break_notes", maxSize: 8000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("break_notes");
  users.fields.removeByName("enc_break_notes");
  app.save(users);
});
