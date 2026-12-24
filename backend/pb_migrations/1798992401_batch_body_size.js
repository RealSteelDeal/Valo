/// <reference path="../pb_data/types.d.ts" />

// /api/batch nahm ohne Anmeldung bis 128 MB an (Vorgabe von PocketBase) und hielt den ganzen Körper im Speicher
// (Prüfung Server 23. 12. 2026, M5). Die größte Anfrage der App ist eine Einheit mit Pulsreihe (hr_series höchstens
// 200 kB) und bis zu 100 Sätzen; 5 MB lassen dafür reichlich Platz. Dateien (Fotos, Meldungen) gehen nie über Batch.

const LIMIT = 5 * 1024 * 1024;

migrate((app) => {
  const s = app.settings();
  s.batch.maxBodySize = LIMIT;
  app.save(s);
}, (app) => {
  const s = app.settings();
  if (s.batch.maxBodySize === LIMIT) {
    s.batch.maxBodySize = 0;
    app.save(s);
  }
});
