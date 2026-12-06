/// <reference path="../pb_data/types.d.ts" />

// progress: Erfolge am Konto (docs/konzepte/erfolge.md, Schnitt EF-1 = Paket 3 P3-4; auswertung-p3.md 3.5).
// Zuerst nur die Pausen der Wochenserie (`pauses`: Montag bis Sonntag, Zeitpunkt der Änderung, kein Grund);
// gefeierte Meilensteine (EF-2), der Schalter „Erfolge zeigen“ (EF-3) und der Jahresrückblick (EF-4) folgen im selben
// Feld. Eigenes Feld, weil ältere Clients unbekannte Schlüssel in tips, goal_log und notify beim Speichern verwerfen
// würden. Kein Gesundheitsdatum: bleibt Klartext (kein enc_progress), nie in Mitteilungen, CSV oder Health.
// 10 000 Byte wie load_steps: höchstens 80 Pausen ≈ 7 kB plus 25 Meilensteine ≈ 0,8 kB, Rest für spätere Schlüssel.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new JSONField({ name: "progress", maxSize: 10000 }));
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("progress");
  app.save(users);
});
