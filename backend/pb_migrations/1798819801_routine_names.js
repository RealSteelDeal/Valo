/// <reference path="../pb_data/types.d.ts" />

// Einheitliche Routinennamen nach dem Muster „Bereich · Schwerpunkt“ (Lukas 20. 12. 2026): Wochentag und Art stehen
// schon in der Zeile unter dem Namen. Die Standardvorlagen heißen künftig „Ganzkörper · Kraft“ und „Ausdauer“ (neue
// Konten kopieren sie so), eigene Routinen mit genau einem der alten Vorgabenamen bekommen den neuen; „Ganzkörper A ·
// Knie“/„B · Hüfte“ (vor #124) heißen wie der heutige Vorschlag „Ganzkörper · Beine“/„· Rücken“. Umbenannt wird nur,
// was wörtlich so heißt, nicht archiviert ist und dessen Konto noch keine aktive Routine mit dem neuen Namen hat.
// Nur der Name ändert sich: IDs, Keys, Wochenplan (verweist per ID) und Format bleiben, alte Clients zeigen den neuen
// Namen. down nimmt die Standardvorlagen und ihre Kopien mit Key-Präfix gk/mi zurück (beide Mittwoch-Namen auf
// „Mittwoch · Ausdauer“); „Beine“/„Rücken“ und Kopien mit anderem Key bleiben, weil sie nicht von Routinen zu
// unterscheiden sind, die schon so hießen. Ein offener Entwurf im Editor meldet danach einen neueren Serverstand.

const GLOBAL = { gk: ["Ganzkörper · Krafttag", "Ganzkörper · Kraft"], mi: ["Mittwoch · Ausdauer", "Ausdauer"] };
const OWN = {
  "Ganzkörper · Krafttag": "Ganzkörper · Kraft",
  "Mittwoch · Ausdauertag": "Ausdauer",
  "Mittwoch · Ausdauer": "Ausdauer",
  "Ganzkörper A · Knie": "Ganzkörper · Beine",
  "Ganzkörper B · Hüfte": "Ganzkörper · Rücken",
};

const prefix = (r) => r.getString("key").split(".")[0];

migrate((app) => {
  const all = app.findAllRecords("templates");
  for (const r of all) {
    if (r.getString("user")) continue;
    const g = GLOBAL[r.getString("key")];
    if (g && r.getString("name") === g[0]) {
      r.set("name", g[1]);
      app.saveNoValidate(r);
    }
  }
  const taken = new Set();
  for (const r of all) {
    if (r.getString("user") && !r.getBool("archived")) taken.add(`${r.getString("user")}|${r.getString("name")}`);
  }
  for (const r of all) {
    const user = r.getString("user");
    const to = OWN[r.getString("name")];
    if (!user || !to || r.getBool("archived") || taken.has(`${user}|${to}`)) continue;
    taken.add(`${user}|${to}`);
    r.set("name", to);
    app.saveNoValidate(r);
  }
}, (app) => {
  for (const r of app.findAllRecords("templates")) {
    const g = GLOBAL[r.getString("user") ? prefix(r) : r.getString("key")];
    if (g && r.getString("name") === g[1]) {
      r.set("name", g[0]);
      app.saveNoValidate(r);
    }
  }
});
