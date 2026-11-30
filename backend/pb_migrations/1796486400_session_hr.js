/// <reference path="../pb_data/types.d.ts" />

// Puls vom Brustgurt (iPhone-App): hr_avg/hr_max über die ganze Einheit (0 = nicht gemessen),
// hr_series = { step: 5, bpm: [...] } – Mittelwert je 5 s ab Start, null = keine Messung.

migrate((app) => {
  const c = app.findCollectionByNameOrId("sessions");
  c.fields.add(new NumberField({ name: "hr_avg", min: 0, max: 250, onlyInt: true }));
  c.fields.add(new NumberField({ name: "hr_max", min: 0, max: 250, onlyInt: true }));
  c.fields.add(new JSONField({ name: "hr_series", maxSize: 200000 }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("sessions");
  c.fields.removeByName("hr_avg");
  c.fields.removeByName("hr_max");
  c.fields.removeByName("hr_series");
  app.save(c);
});
