/// <reference path="../pb_data/types.d.ts" />

// Ende-zu-Ende-Verschlüsselung Stufe 1 (docs/konzepte/freunde-e2e.md 6.1, Schnitt F-E2), nur additiv:
// • crypt: Schlüsseldaten { v, kid, alg, kdf, wp, wr, created, changed } (web/src/lib/vault.js, validCrypt)
// • e2e_on: Verschlüsselung ist an (Server-Hook backend/vault, später Wochenrückblick)
// • enc_<feld>: { v, kid, iv, ct } je geheimem Kontofeld, eines je Feld, damit zwei Abgleiche sich nicht überschreiben.
//   body_more ist das sechste geheime Feld (koerper-p4.md 3.2.2); seine Fassung kommt hier mit, damit der Hook es
//   von Anfang an abdeckt.
// Größen: Klartextgrenze × etwa 1,34 (Base64 plus GCM) bzw. Konzept 6.1; gleich ENC_LIMITS/CRYPT_LIMIT in vault.js
// (Test vaultServer.test.js). Keine Datenmigration: Der Server hat keinen Schlüssel, verschlüsselt wird nur im Client.
// Die Klartextfelder bleiben im Schema (alte Clients); down entfernt nur die neuen Felder.
const FIELDS = [
  ["crypt", 4000],
  ["enc_coach", 30000],
  ["enc_profile", 4000],
  ["enc_body_log", 1500000],
  ["enc_body_more", 1500000],
  ["enc_ex_notes", 30000],
  ["enc_tips", 30000],
];

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  for (const [name, maxSize] of FIELDS) users.fields.add(new JSONField({ name, maxSize }));
  users.fields.add(new BoolField({ name: "e2e_on" }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  for (const [name] of FIELDS) users.fields.removeByName(name);
  users.fields.removeByName("e2e_on");
  app.save(users);
});
