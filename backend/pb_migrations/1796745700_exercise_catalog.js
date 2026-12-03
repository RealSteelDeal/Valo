/// <reference path="../pb_data/types.d.ts" />

// Katalog der globalen Übungen: Muskelgruppen und Erfassungsart für die vorhandenen 26 Übungen,
// dazu Unterarmstütz und vier Dehnungen, damit Halte- und Dehnblöcke nicht leer starten.
// Allgemeines Trainingswissen, nicht fachlich geprüft. Schulterschonend gewählt: keine Überkopf-,
// Brust- oder Lat-Dehnung. Eigene Datei, damit die Tests sie ohne Datenbank ausführen können.

// key: [muscles, tracking] ("" = keine Erfassung von Sätzen, z. B. Cardio)
const CATALOG = {
  warm: [["ganzkoerper"], ""],
  z2: [["ganzkoerper"], ""],
  ar: [["rotatoren"], "weight_reps"],
  pa: [["ruecken_oben", "schultern"], "weight_reps"],
  fp: [["ruecken_oben", "rotatoren", "schultern"], "weight_reps"],
  bp: [["quadrizeps", "gesaess"], "weight_reps"],
  gs: [["quadrizeps", "gesaess"], "weight_reps"],
  bst: [["quadrizeps"], "weight_reps"],
  lz: [["ruecken_lat", "bizeps"], "weight_reps"],
  lzk: [["ruecken_lat", "bizeps"], "weight_reps"],
  kz: [["ruecken_lat", "bizeps"], "assisted"],
  br: [["brust", "trizeps", "schultern"], "weight_reps"],
  bpk: [["brust", "trizeps", "schultern"], "weight_reps"],
  lse: [["brust", "trizeps"], "bodyweight"],
  ru: [["ruecken_oben", "ruecken_lat", "bizeps"], "weight_reps"],
  rmb: [["ruecken_oben", "ruecken_lat", "bizeps"], "weight_reps"],
  kr: [["ruecken_oben", "ruecken_lat", "bizeps"], "weight_reps"],
  bi: [["bizeps"], "weight_reps"],
  bim: [["bizeps"], "weight_reps"],
  kc: [["bizeps"], "weight_reps"],
  tr: [["trizeps"], "weight_reps"],
  tpe: [["trizeps"], "weight_reps"],
  trm: [["trizeps"], "weight_reps"],
  hy: [["ruecken_unten", "gesaess", "beinbeuger"], "weight_reps"],
  rsm: [["ruecken_unten"], "weight_reps"],
  bd: [["bauch", "ruecken_unten"], "bodyweight"],
};

const NEW = [
  {
    key: "plk", name: "Unterarmstütz (Plank)", kind: "kraft", muscles: ["bauch"], tracking: "time",
    hint: "Körper in einer Linie, Ellbogen unter den Schultern",
    help: {
      geraet: "Matte. Eigengewicht, erfasst wird die Haltezeit in Sekunden.",
      ausfuehrung: [
        "Unterarme parallel auf die Matte, Ellbogen direkt unter den Schultern.",
        "Füße hüftbreit aufstellen, Körper von Kopf bis Ferse in eine gerade Linie bringen.",
        "Bauch und Gesäß anspannen und ruhig weiteratmen.",
        "Halten, solange die Linie sauber bleibt, dann ablegen.",
      ],
      schulter: "Ellbogen bleiben unter den Schultern, Schulterblätter nicht zwischen den Armen absacken lassen. Zieht es im Gelenk: auf den Knien abstützen oder die Unterarme auf eine Bank legen.",
      fehler: ["Hüfte hängt durch (Hohlkreuz)", "Gesäß zu hoch", "Luft anhalten"],
    },
  },
  {
    key: "dh_hb", name: "Hüftbeuger-Dehnung im Halbkniestand", kind: "dehnen", muscles: ["hueftbeuger"], tracking: "time",
    hint: "Becken aufrichten, Hüfte langsam nach vorne schieben",
    help: {
      geraet: "Matte oder Kissen unter dem Knie.",
      ausfuehrung: [
        "Ein Knie auf die Matte, der andere Fuß steht vorne, beide Knie etwa im rechten Winkel.",
        "Becken aufrichten, dazu das Gesäß des hinteren Beins anspannen; Oberkörper bleibt aufrecht.",
        "Hüfte langsam nach vorne schieben, bis vorne an der Leiste des hinteren Beins eine Dehnung spürbar ist.",
        "Ruhig atmen, halten, dann die Seite wechseln.",
      ],
      schulter: "Hände auf der Hüfte oder am vorderen Knie lassen, die Arme nicht nach oben strecken.",
      fehler: ["Ins Hohlkreuz ausweichen", "Federn statt ruhig halten", "Oberkörper kippt nach vorne"],
    },
  },
  {
    key: "dh_bb", name: "Beinbeuger-Dehnung im Sitzen", kind: "dehnen", muscles: ["beinbeuger"], tracking: "time",
    hint: "Rücken gerade, aus der Hüfte nach vorne neigen",
    help: {
      geraet: "Matte.",
      ausfuehrung: [
        "Auf die Matte setzen, ein Bein gestreckt, das andere angewinkelt mit der Fußsohle am Oberschenkel.",
        "Rücken gerade, die Zehen des gestreckten Beins zeigen nach oben.",
        "Mit geradem Rücken aus der Hüfte nach vorne neigen, bis hinten am Oberschenkel eine Dehnung spürbar ist.",
        "Halten, ruhig atmen, dann die Seite wechseln.",
      ],
      schulter: "Hände locker auf dem Bein ablegen und nicht am Fuß ziehen; kein Gewicht auf den Armen.",
      fehler: ["Runder Rücken statt Neigen aus der Hüfte", "Knie mit Gewalt durchdrücken", "Federn"],
    },
  },
  {
    key: "dh_wa", name: "Wadendehnung an der Wand", kind: "dehnen", muscles: ["waden"], tracking: "time",
    hint: "Hintere Ferse bleibt am Boden",
    help: {
      geraet: "Wand oder Stange zum Abstützen.",
      ausfuehrung: [
        "In Schrittstellung vor die Wand stellen, Hände auf Brusthöhe an die Wand.",
        "Hinteres Bein gestreckt, die Ferse bleibt am Boden, die Fußspitze zeigt nach vorne.",
        "Vorderes Knie beugen und das Becken nach vorne schieben, bis die Wade des hinteren Beins dehnt.",
        "Halten, dann die Seite wechseln.",
      ],
      schulter: "Die Hände stützen nur leicht ab; nicht mit den Armen gegen die Wand drücken.",
      fehler: ["Ferse hebt ab", "Fuß dreht nach außen", "Hohlkreuz"],
    },
  },
  {
    key: "dh_ge", name: "Gesäß-Dehnung in Rückenlage", kind: "dehnen", muscles: ["gesaess"], tracking: "time",
    hint: "Knöchel aufs Knie, Oberschenkel sanft heranziehen",
    help: {
      geraet: "Matte.",
      ausfuehrung: [
        "Auf den Rücken legen, beide Beine aufstellen.",
        "Einen Knöchel über das Knie des anderen Beins legen.",
        "Das untere Bein vom Boden lösen und den Oberschenkel sanft heranziehen, bis im Gesäß eine Dehnung spürbar ist.",
        "Kopf und Schultern bleiben entspannt am Boden; halten, dann die Seite wechseln.",
      ],
      schulter: "Hinter dem Oberschenkel fassen, Ellbogen locker. Reicht es nicht, ein Handtuch um den Oberschenkel legen, statt weit zu greifen.",
      fehler: ["Kopf hebt ab", "Becken kippt zur Seite", "Zu stark ziehen"],
    },
  },
];

migrate((app) => {
  for (const [key, [muscles, tracking]] of Object.entries(CATALOG)) {
    let r;
    try { r = app.findFirstRecordByData("exercises", "key", key); } catch (_) { continue; }
    r.set("muscles", muscles);
    r.set("tracking", tracking);
    app.save(r);
  }
  const ex = app.findCollectionByNameOrId("exercises");
  for (const e of NEW) {
    const r = new Record(ex);
    r.set("key", e.key); r.set("name", e.name); r.set("kind", e.kind); r.set("hint", e.hint);
    r.set("muscles", e.muscles); r.set("tracking", e.tracking);
    r.set("help", { ...e.help, alternativen: [] });
    r.set("alternatives", []);
    app.save(r);
  }
}, (app) => {
  for (const e of NEW) {
    let r;
    try { r = app.findFirstRecordByData("exercises", "key", e.key); } catch (_) { continue; }
    try {
      app.delete(r);
    } catch (_) {
      // Sätze hängen daran (Pflicht-Relation): nur ausblenden.
      r.set("archived", true);
      app.save(r);
    }
  }
  for (const key of Object.keys(CATALOG)) {
    try {
      const r = app.findFirstRecordByData("exercises", "key", key);
      r.set("muscles", null);
      r.set("tracking", "");
      app.save(r);
    } catch (_) {}
  }
});
