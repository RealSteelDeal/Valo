/// <reference path="../pb_data/types.d.ts" />

// 1) Cardio: genauere Aktivitäten (Laufen ist intensiver als Gehen oder Rad) und
//    optionale Intensität (km/h, Steigung, Watt) – Grundlage für die Kalorienrechnung.
// 2) Alternative Kraftübungen: Die bisher nur als Text genannten Alternativen werden
//    echte Übungen mit eigenem Verlauf; exercises.alternatives verweist darauf.
//    Auswahl nach den Schulter-Regeln (kein Überkopf, keine Dips, keine tiefe Dehnung).
//    Allgemeines Trainingswissen, nicht fachlich geprüft.

const CARDIO_OLD = ["crosstrainer", "rad", "laufband", "gemischt"];
const CARDIO_NEW = ["crosstrainer", "rad", "laufband", "gemischt", "laufband_gehen", "laufband_laufen", "rudern", "stepper"];

const ALT = {
  bp: ["gs", "bst"],
  lz: ["lzk", "kz"],
  br: ["bpk", "lse"],
  ru: ["rmb", "kr"],
  bi: ["bim", "kc"],
  tr: ["tpe", "trm"],
  hy: ["rsm", "bd"],
};

// Bisherige Texte in help.alternativen (für down).
const OLD_TEXT = {
  bp: ["Beinstrecker plus Beinbeuger an der Maschine", "Goblet-Squat mit leichter Kurzhantel vor der Brust"],
  lz: ["Latzug am Kabelturm mit V-Griff", "Unterstütztes Klimmzug-Gerät (Assisted Pull-up) mit neutralem Griff"],
  br: ["Brustpresse am Kabelturm", "Liegestütz erhöht an einer Bank, enge Hände"],
  ru: ["Rudermaschine mit Brustpolster", "Einarmiges Kurzhantelrudern auf der Bank"],
  bi: ["Bizeps-Maschine", "Kurzhantel-Curls im Stehen"],
  tr: ["Trizeps-Maschine (Dip-Maschine nicht verwenden)", "Einarmiger Pushdown mit Einhandgriff"],
  hy: ["Rückenstrecker-Maschine (sitzend)", "Bird-Dog am Boden (Vierfüßlerstand, Arm und Bein diagonal strecken)"],
};

const EXERCISES = [
  ["gs", "Goblet-Squat mit Kurzhantel", "Kurzhantel senkrecht vor der Brust halten", {
    geraet: "Eine Kurzhantel, freier Platz.",
    ausfuehrung: ["Hantel senkrecht an einem Ende vor der Brust halten, Ellbogen zeigen nach unten.", "Hüftbreit stehen, Fußspitzen leicht nach außen.", "In die Hocke gehen, bis die Oberschenkel etwa waagrecht sind, Rücken gerade.", "Über die ganze Fußsohle wieder hochdrücken."],
    schulter: "Hantel nah am Körper halten, Ellbogen unten – keine Belastung über Kopf.",
    fehler: ["Knie fallen nach innen", "Fersen heben ab", "Runder Rücken unten"],
  }],
  ["bst", "Beinstrecker an der Maschine", "Rücken an der Lehne, langsam ablassen", {
    geraet: "Beinstrecker-Maschine (sitzend, Polster an den Schienbeinen).",
    ausfuehrung: ["Drehachse der Maschine auf Höhe des Kniegelenks einstellen, Polster knapp über den Knöcheln.", "Beine strecken, oben kurz halten.", "Langsam und kontrolliert ablassen."],
    schulter: "Griffe nur locker halten.",
    fehler: ["Mit Schwung strecken", "Gesäß hebt vom Sitz ab"],
  }],
  ["lzk", "Latzug am Kabelturm, V-Griff", "Vor dem Kopf zur oberen Brust ziehen", {
    geraet: "Kabelturm mit Rolle oben und V-Griff (Handflächen zueinander), kniend oder sitzend.",
    ausfuehrung: ["Vor dem Kabel knien oder auf eine Bank setzen, Oberkörper leicht zurückgelehnt.", "Zuerst die Schultern nach unten ziehen, dann den Griff zur oberen Brust.", "Langsam zurück, Arme oben fast gestreckt."],
    schulter: "Immer vor dem Kopf ziehen, oben nicht ganz aushängen.",
    fehler: ["Mit dem Oberkörper Schwung holen", "Schultern ziehen hoch"],
  }],
  ["kz", "Unterstützte Klimmzüge, neutraler Griff", "Mehr Unterstützung = leichter", {
    geraet: "Klimmzug-Maschine mit Gegengewicht (Assisted Pull-up), Griffe parallel.",
    ausfuehrung: ["Gegengewicht wählen – hier ist mehr Gewicht leichter. Eingetragen wird das Gegengewicht.", "Griffe neutral fassen, Knie aufs Polster.", "Schultern nach unten ziehen, dann hochziehen, bis das Kinn auf Griffhöhe ist.", "Kontrolliert ablassen, oben nicht ganz aushängen."],
    schulter: "Lieber mehr Unterstützung wählen. Nicht in die volle Dehnung hängen, keine ruckartigen Bewegungen.",
    fehler: ["Unten ganz aushängen", "Mit den Beinen Schwung holen"],
    assisted: true,
  }],
  ["bpk", "Brustpresse am Kabelturm, stehend", "Griffe nicht hinter die Körperlinie", {
    geraet: "Kabelturm mit zwei Rollen auf Brusthöhe, Einhandgriffe.",
    ausfuehrung: ["Mittig mit Schrittstellung stehen, Griffe auf Brusthöhe neben dem Körper.", "Griffe nach vorne zusammendrücken, Ellbogen ca. 45° vom Körper.", "Langsam zurück, bis die Hände auf Höhe der Körperlinie sind."],
    schulter: "Keine tiefe Dehnung: Die Hände bleiben vor der Körperlinie.",
    fehler: ["Ellbogen weit seitlich auf Schulterhöhe", "Hohlkreuz"],
  }],
  ["lse", "Liegestütz erhöht, enge Hände", "Hände auf einer Bank, Körper gerade", {
    geraet: "Hantelbank oder stabile Erhöhung. Eigengewicht – als Gewicht 0 eintragen.",
    ausfuehrung: ["Hände schulterbreit auf die Bankkante, Körper in einer Linie.", "Brust zur Bank absenken, Ellbogen nah am Körper.", "Wieder hochdrücken. Je höher die Bank, desto leichter."],
    schulter: "Nur so tief, wie es ohne Ziehen geht; nicht bis zur Dehnung absenken.",
    fehler: ["Hüfte hängt durch", "Ellbogen weit seitlich"],
  }],
  ["rmb", "Rudermaschine mit Brustpolster", "Brust am Polster, Schulterblätter zuerst", {
    geraet: "Ruder-Maschine sitzend mit Brustpolster, neutrale Griffe.",
    ausfuehrung: ["Sitz so einstellen, dass die Griffe auf Brusthöhe sind, Brust am Polster.", "Zuerst die Schulterblätter zurückziehen, dann die Griffe zum Körper.", "Langsam zurück, ohne dass die Schultern nach vorne fallen."],
    schulter: "Ellbogen nur bis knapp hinter die Körperlinie ziehen.",
    fehler: ["Brust löst sich vom Polster", "Schultern ziehen hoch"],
  }],
  ["kr", "Einarmiges Kurzhantelrudern", "Auf der Bank abstützen, Rücken gerade", {
    geraet: "Kurzhantel und Flachbank.",
    ausfuehrung: ["Ein Knie und eine Hand auf die Bank, Rücken waagrecht.", "Hantel Richtung Hüfte ziehen, Ellbogen nah am Körper.", "Langsam ablassen, je Seite die gleiche Zahl."],
    schulter: "Unten nicht ganz aushängen lassen, Ellbogen nur bis knapp über die Körperlinie.",
    fehler: ["Oberkörper dreht auf", "Ruckartiges Ziehen"],
  }],
  ["bim", "Bizeps-Maschine", "Oberarme flach auf dem Polster", {
    geraet: "Bizeps-Curl-Maschine (Scott-Polster).",
    ausfuehrung: ["Sitz so einstellen, dass die Oberarme ganz auf dem Polster liegen.", "Griffe hochbeugen, oben kurz halten.", "Langsam ablassen, unten nicht ganz durchstrecken."],
    schulter: "Schultern bleiben unten und hinten.",
    fehler: ["Ellbogen heben vom Polster ab", "Mit Schwung"],
  }],
  ["kc", "Kurzhantel-Curls", "Ellbogen am Körper, abwechselnd oder gleichzeitig", {
    geraet: "Zwei Kurzhanteln.",
    ausfuehrung: ["Aufrecht stehen, Hanteln seitlich, Handflächen nach vorne.", "Unterarme hochbeugen, Oberarme bleiben ruhig.", "Langsam ablassen."],
    schulter: "Ellbogen bleiben am Körper, kein Schwung aus der Schulter.",
    fehler: ["Ellbogen wandern nach vorne", "Mit dem Rücken Schwung holen"],
  }],
  ["tpe", "Trizeps-Pushdown einarmig", "Einhandgriff, Oberarm ruhig", {
    geraet: "Kabelzug mit Einhandgriff, Rolle oben.",
    ausfuehrung: ["Seitlich zum Kabel stehen, Ellbogen am Körper.", "Unterarm nach unten strecken.", "Langsam zurück bis etwa 90°, je Seite die gleiche Zahl."],
    schulter: "Oberarm bleibt am Körper, keine Bewegung über Kopf.",
    fehler: ["Ellbogen wandert nach vorne", "Oberkörper dreht mit"],
  }],
  ["trm", "Trizeps-Maschine, sitzend", "Ellbogen auf dem Polster, nur strecken", {
    geraet: "Trizeps-Strecker-Maschine sitzend mit Armpolster. Nicht die Dip-Maschine.",
    ausfuehrung: ["Sitz so einstellen, dass die Ellbogen auf dem Polster und auf Höhe der Drehachse liegen.", "Arme nach unten strecken.", "Langsam zurück bis etwa 90°."],
    schulter: "Keine Dip-Bewegung. Schultern bleiben unten.",
    fehler: ["Schultern ziehen nach vorne", "Zu schwer – Bewegung ruckt"],
  }],
  ["rsm", "Rückenstrecker-Maschine", "Langsam, nicht ins Hohlkreuz", {
    geraet: "Rückenstrecker-Maschine sitzend (Polster am oberen Rücken).",
    ausfuehrung: ["Hüfte fixieren, Polster auf Höhe der Schulterblätter.", "Oberkörper langsam nach hinten strecken bis zur geraden Linie.", "Kontrolliert zurück."],
    schulter: "Arme vor der Brust verschränken.",
    fehler: ["Ins Hohlkreuz überstrecken", "Schwung holen"],
  }],
  ["bd", "Bird-Dog am Boden", "Vierfüßlerstand, Arm und Bein diagonal", {
    geraet: "Matte. Eigengewicht – als Gewicht 0 eintragen, Wiederholungen je Seite.",
    ausfuehrung: ["Vierfüßlerstand, Hände unter den Schultern, Knie unter der Hüfte.", "Einen Arm und das gegenüberliegende Bein strecken, Rücken bleibt gerade.", "2 Sekunden halten, zurück, Seite wechseln."],
    schulter: "Arm nur bis auf Schulterhöhe heben, nicht darüber.",
    fehler: ["Becken kippt zur Seite", "Hohlkreuz"],
  }],
];

migrate((app) => {
  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.getByName("device").values = CARDIO_NEW;
  cardio.fields.add(new NumberField({ name: "speed_kmh", min: 0, max: 30 }));
  cardio.fields.add(new NumberField({ name: "incline_pct", min: 0, max: 30 }));
  cardio.fields.add(new NumberField({ name: "watts", min: 0, max: 1000, onlyInt: true }));
  app.save(cardio);

  const ex = app.findCollectionByNameOrId("exercises");
  ex.fields.add(new JSONField({ name: "alternatives", maxSize: 2000 }));
  app.save(ex);

  for (const [key, name, hint, help] of EXERCISES) {
    const r = new Record(ex);
    r.set("key", key); r.set("name", name); r.set("kind", "kraft"); r.set("hint", hint);
    r.set("help", { ...help, alternativen: [] });
    app.save(r);
  }
  for (const [key, alts] of Object.entries(ALT)) {
    let r;
    try { r = app.findFirstRecordByData("exercises", "key", key); } catch (_) { continue; }
    r.set("alternatives", alts);
    const help = JSON.parse(r.getString("help") || "{}");
    help.alternativen = [];
    r.set("help", help);
    app.save(r);
  }
}, (app) => {
  for (const [key] of EXERCISES) {
    try { app.delete(app.findFirstRecordByData("exercises", "key", key)); } catch (_) {}
  }
  for (const [key, text] of Object.entries(OLD_TEXT)) {
    try {
      const r = app.findFirstRecordByData("exercises", "key", key);
      const help = JSON.parse(r.getString("help") || "{}");
      help.alternativen = text;
      r.set("help", help);
      app.save(r);
    } catch (_) {}
  }
  const ex = app.findCollectionByNameOrId("exercises");
  ex.fields.removeByName("alternatives");
  app.save(ex);

  const cardio = app.findCollectionByNameOrId("cardio_logs");
  cardio.fields.getByName("device").values = CARDIO_OLD;
  for (const f of ["speed_kmh", "incline_pct", "watts"]) cardio.fields.removeByName(f);
  app.save(cardio);
});
