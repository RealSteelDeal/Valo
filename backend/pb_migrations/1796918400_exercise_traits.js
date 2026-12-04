/// <reference path="../pb_data/types.d.ts" />

// Bewegungsmuster, Hauptmuskel und Belastungsstellungen der Übungen (Grundlage für Plan-Check,
// Tipps und Planvorschlag). pattern: Muster (die Einteilung selbst hat keine Primärquelle, belegt ist
// nur das Minimum Bein/Zug/Druck, Iversen 2021); primary: Hauptmuskel (muscles wird sortiert gespeichert);
// stress: Belastungsstellungen (Tags, s. coach.js STRESS_TAGS). Werte allgemeines Trainingswissen,
// nicht fachlich geprüft. Alte Clients schicken die Felder beim Ändern nicht mit und lassen sie stehen.
const PATTERNS = ["knie", "huefte", "druck_h", "druck_v", "zug_h", "zug_v", "rumpf", "arm", "schulterpflege", "bein_iso", "cardio", "dehnen"];
const MUSCLES = ["brust", "ruecken_lat", "ruecken_oben", "ruecken_unten", "schultern", "rotatoren", "bizeps", "trizeps", "bauch", "gesaess", "hueftbeuger", "quadrizeps", "beinbeuger", "waden", "ganzkoerper"];

// key: [pattern, primary, stress]
const TRAITS = {
  warm: ["cardio", "ganzkoerper", []],
  z2: ["cardio", "ganzkoerper", []], // Stoßbelastung hängt an der Aktivität, nicht an der Übung
  ar: ["schulterpflege", "rotatoren", []],
  pa: ["schulterpflege", "ruecken_oben", []],
  fp: ["schulterpflege", "ruecken_oben", ["abd_er"]], // Seil auf Stirnhöhe: Arm schulterhoch und außenrotiert
  bp: ["knie", "quadrizeps", []],
  gs: ["knie", "quadrizeps", ["deep_knee"]],
  bst: ["bein_iso", "quadrizeps", []],
  lz: ["zug_v", "ruecken_lat", ["overhead"]],
  lzk: ["zug_v", "ruecken_lat", ["overhead"]],
  kz: ["zug_v", "ruecken_lat", ["overhead"]],
  br: ["druck_h", "brust", []],
  bpk: ["druck_h", "brust", []],
  lse: ["druck_h", "brust", ["hand_support"]],
  ru: ["zug_h", "ruecken_oben", []],
  rmb: ["zug_h", "ruecken_oben", []],
  kr: ["zug_h", "ruecken_oben", ["hand_support"]],
  bi: ["arm", "bizeps", []],
  bim: ["arm", "bizeps", []],
  kc: ["arm", "bizeps", []],
  tr: ["arm", "trizeps", []],
  tpe: ["arm", "trizeps", []],
  trm: ["arm", "trizeps", []],
  hy: ["huefte", "gesaess", ["loaded_flexion"]],
  rsm: ["rumpf", "ruecken_unten", ["loaded_flexion"]],
  bd: ["rumpf", "bauch", ["hand_support"]],
  plk: ["rumpf", "bauch", ["hand_support"]],
  dh_hb: ["dehnen", "hueftbeuger", []],
  dh_bb: ["dehnen", "beinbeuger", []],
  dh_wa: ["dehnen", "waden", []],
  dh_ge: ["dehnen", "gesaess", []],
};

migrate((app) => {
  const ex = app.findCollectionByNameOrId("exercises");
  ex.fields.add(new SelectField({ name: "pattern", maxSelect: 1, values: PATTERNS }));
  ex.fields.add(new SelectField({ name: "primary", maxSelect: 1, values: MUSCLES }));
  ex.fields.add(new JSONField({ name: "stress", maxSize: 500 }));
  app.save(ex);
  for (const [key, [pattern, primary, stress]] of Object.entries(TRAITS)) {
    let r;
    try { r = app.findFirstRecordByData("exercises", "key", key); } catch (_) { continue; }
    r.set("pattern", pattern);
    r.set("primary", primary);
    r.set("stress", stress);
    app.save(r);
  }
}, (app) => {
  const ex = app.findCollectionByNameOrId("exercises");
  for (const f of ["pattern", "primary", "stress"]) ex.fields.removeByName(f);
  app.save(ex);
});
