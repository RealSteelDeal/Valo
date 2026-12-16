/// <reference path="../pb_data/types.d.ts" />

// unsure – auffälliger Satz (Muster M-12, L-E07/L-E41: Gewichtssprung ≥ 1,6× bzw. ≤ 0,6×, ungewöhnlich viele Wdh,
// 0 kg mit Gewichtsbezug), den die Person nicht mit „Stimmt“ bestätigt hat. Zählt mit, aber nicht als Bestwert.
// Additiv: ältere Clients schicken das Feld nicht (false) und zählen solche Sätze wie bisher.

migrate((app) => {
  const c = app.findCollectionByNameOrId("set_logs");
  c.fields.add(new BoolField({ name: "unsure" }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("set_logs");
  c.fields.removeByName("unsure");
  app.save(c);
});
