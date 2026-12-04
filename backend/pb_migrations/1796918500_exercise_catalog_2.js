/// <reference path="../pb_data/types.d.ts" />

// Katalog-Lücken aus der Plan-Analyse: Beinbeuger, Waden, Hüftstreckung, einbeinig, Rumpf gegen Drehung,
// Rumpf vorne, oberer Rücken. Allgemeines Trainingswissen, nicht fachlich geprüft. Schulterschonend:
// kein Überkopf, keine Dips, keine tiefe Dehnung. Setzt pattern, primary und stress selbst, weil
// 1796918400_exercise_traits.js vorher läuft und diese Übungen nicht kennt. Bestehende `alternatives`
// anderer Übungen bleiben unverändert (die Reihenfolge von „Gerät besetzt?“ ändert sich nicht still).

const NEW = [
  {
    key: "bbm", name: "Beinbeuger-Maschine, sitzend", kind: "kraft", muscles: ["beinbeuger"], primary: "beinbeuger",
    pattern: "bein_iso", stress: [], tracking: "weight_reps", alternatives: ["hy", "gb"],
    hint: "Drehachse auf Kniehöhe, langsam zurück",
    help: {
      geraet: "Beinbeuger-Maschine im Sitzen (Leg Curl), Polster über den Knöcheln und auf den Oberschenkeln. Gibt es nur die liegende Variante, geht auch diese.",
      ausfuehrung: [
        "Drehachse der Maschine auf Höhe des Kniegelenks einstellen, Fußpolster knapp über den Fersen.",
        "Oberschenkelpolster so einstellen, dass das Becken ruhig liegt.",
        "Unterschenkel nach unten-hinten beugen, kurz halten.",
        "Langsam zurück, Knie nicht ganz durchstrecken.",
      ],
      schulter: "Griffe nur locker halten, Schultern bleiben unten.",
      fehler: ["Becken hebt ab", "Mit Schwung beugen", "Zu schnell zurück"],
    },
  },
  {
    key: "wh", name: "Wadenheben an der Beinpresse", kind: "kraft", muscles: ["waden"], primary: "waden",
    pattern: "bein_iso", stress: [], tracking: "weight_reps", alternatives: [],
    hint: "Nur die Fußballen auf der Plattform",
    help: {
      geraet: "Beinpresse; Fußballen auf die untere Kante der Plattform. Alternativ eine Wadenmaschine im Sitzen.",
      ausfuehrung: [
        "Fußballen hüftbreit auf die untere Plattformkante, Fersen frei.",
        "Knie gestreckt, aber nicht durchgedrückt.",
        "Plattform mit den Fußballen wegdrücken, oben kurz halten.",
        "Langsam zurück, bis die Fersen leicht unter die Kante sinken.",
      ],
      schulter: "Kein Gewicht auf den Schultern, anders als an der stehenden Wadenmaschine.",
      fehler: ["Knie beugen und mitdrücken", "Federn statt ruhig", "Füße rutschen"],
    },
  },
  {
    key: "gb", name: "Hüftheben am Boden (Glute Bridge)", kind: "kraft", muscles: ["gesaess", "beinbeuger"], primary: "gesaess",
    pattern: "huefte", stress: [], tracking: "weight_reps", alternatives: ["hy", "bbm"],
    hint: "Ohne Zusatzgewicht 0 kg eintragen",
    help: {
      geraet: "Matte. Zusatzgewicht als Scheibe oder Kurzhantel auf der Hüfte; ohne Gewicht 0 kg eintragen.",
      ausfuehrung: [
        "Auf den Rücken legen, Füße hüftbreit aufstellen, Fersen nah am Gesäß.",
        "Gesäß anspannen und die Hüfte heben, bis Knie, Hüfte und Schultern eine Linie bilden.",
        "Oben 1 Sekunde halten.",
        "Langsam ablegen.",
      ],
      schulter: "Arme seitlich am Boden; ein Gewicht mit den Händen nur festhalten, nicht drücken.",
      fehler: ["Hohlkreuz oben", "Knie fallen nach innen", "Bewegung aus dem unteren Rücken statt aus dem Gesäß"],
    },
  },
  {
    key: "ssk", name: "Split Squat mit Kurzhanteln", kind: "kraft", muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps",
    pattern: "knie", stress: ["deep_knee"], tracking: "weight_reps", alternatives: ["bp", "gs"],
    hint: "Gewicht einer Hantel eintragen",
    help: {
      geraet: "Zwei Kurzhanteln. Eingetragen wird das Gewicht einer Hantel, Wiederholungen je Bein.",
      ausfuehrung: [
        "Großer Schritt nach vorne, hintere Ferse angehoben, Hanteln neben dem Körper.",
        "Senkrecht nach unten gehen, bis das hintere Knie knapp über dem Boden ist.",
        "Über die ganze vordere Fußsohle hochdrücken.",
        "Alle Wiederholungen auf einer Seite, dann wechseln.",
      ],
      schulter: "Hanteln hängen locker neben dem Körper, Schultern unten. Reicht die Griffkraft nicht, leichter wählen oder ohne Hanteln.",
      fehler: ["Vorderes Knie fällt nach innen", "Oberkörper kippt nach vorne", "Zu kurzer Schritt"],
    },
  },
  {
    key: "pp", name: "Pallof Press am Kabel", kind: "kraft", muscles: ["bauch"], primary: "bauch",
    pattern: "rumpf", stress: [], tracking: "weight_reps", alternatives: ["plk", "bd"],
    hint: "Seitlich zum Kabel, nicht mitdrehen",
    help: {
      geraet: "Kabelzug mit Einhandgriff auf Brusthöhe.",
      ausfuehrung: [
        "Seitlich zum Kabel stehen, Griff mit beiden Händen vor der Brust.",
        "Bauch anspannen, Griff gerade nach vorne drücken.",
        "2 Sekunden halten, ohne dass der Oberkörper zum Kabel dreht.",
        "Zurück zur Brust; alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Arme bleiben auf Brusthöhe, leichtes Gewicht; nicht über Schulterhöhe drücken.",
      fehler: ["Oberkörper dreht zum Kabel", "Hohlkreuz", "Zu schwer"],
    },
  },
  {
    key: "db", name: "Dead Bug, Arme bleiben oben", kind: "kraft", muscles: ["bauch"], primary: "bauch",
    pattern: "rumpf", stress: [], tracking: "bodyweight", alternatives: ["bd", "plk"],
    hint: "Nur die Beine bewegen",
    help: {
      geraet: "Matte. Eigengewicht, Wiederholungen je Seite.",
      ausfuehrung: [
        "Auf den Rücken legen, Arme senkrecht nach oben, Hüfte und Knie im rechten Winkel.",
        "Unteren Rücken sanft in die Matte drücken.",
        "Ein Bein langsam strecken und knapp über dem Boden halten.",
        "Zurück, Seite wechseln.",
      ],
      schulter: "Die Arme zeigen senkrecht nach oben und bleiben dort; nicht über den Kopf absenken.",
      fehler: ["Rücken hebt von der Matte ab", "Zu schnell", "Luft anhalten"],
    },
  },
  {
    // „Knapp unter Schulterhöhe“ ist eine vorsichtige Setzung: Griffe auf Schulterhöhe hießen 90° Abspreizen.
    key: "rf", name: "Reverse Fly an der Maschine", kind: "kraft", muscles: ["ruecken_oben", "schultern"], primary: "ruecken_oben",
    pattern: "schulterpflege", stress: [], tracking: "weight_reps", alternatives: ["pa", "fp"],
    hint: "Arme nur bis zur Körperlinie öffnen",
    help: {
      geraet: "Reverse-Fly- bzw. Butterfly-Maschine, mit der Brust zum Polster sitzen, Griffe knapp unter Schulterhöhe.",
      ausfuehrung: [
        "Sitz so einstellen, dass die Griffe knapp unter Schulterhöhe sind.",
        "Arme leicht gebeugt seitlich nach hinten führen.",
        "Schulterblätter zusammenführen, kurz halten.",
        "Langsam zurück.",
      ],
      schulter: "Leichtes Gewicht. Nur bis zur Körperlinie öffnen, nicht dahinter; Griffe nicht auf oder über Schulterhöhe.",
      fehler: ["Schultern ziehen hoch", "Mit Schwung", "Zu weit nach hinten"],
    },
  },
];

migrate((app) => {
  const ex = app.findCollectionByNameOrId("exercises");
  for (const e of NEW) {
    const r = new Record(ex);
    r.set("key", e.key); r.set("name", e.name); r.set("kind", e.kind); r.set("hint", e.hint);
    r.set("muscles", e.muscles); r.set("tracking", e.tracking);
    r.set("pattern", e.pattern); r.set("primary", e.primary); r.set("stress", e.stress);
    r.set("help", { ...e.help, alternativen: [] });
    r.set("alternatives", e.alternatives);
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
});
