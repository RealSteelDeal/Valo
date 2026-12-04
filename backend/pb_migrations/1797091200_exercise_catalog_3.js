/// <reference path="../pb_data/types.d.ts" />

// Katalog 3: Lang- und Kurzhantel, Standards an Kabel und Maschine, Training zuhause mit und ohne
// Ausrüstung (94 Übungen), dazu das Feld `gear` (benötigte Ausrüstung) für alle globalen Übungen außer
// warm/z2. Übungsauswahl, Hilfetexte, Muster, Hauptmuskeln, Belastungen und Ausrüstung sind allgemeines
// Trainingswissen bzw. Setzung, nicht fachlich geprüft.
//
// gear: Liste = alles davon nötig, ein Eintrag als Liste = eines davon, [] = ohne Gerät (Boden, Wand,
// Stuhl, Treppe und Tisch zählen nicht). Fehlt das Feld (eigene Übungen, warm/z2), gilt die Übung als
// machbar. Keys der Ausrüstung wie web/src/lib/gear.js.
//
// Nur additiv: keine Änderung an Vorlagen, Routinen, Konten oder an Name, Hilfe und `alternatives`
// bestehender Übungen (die Reihenfolge von „Gerät besetzt?“ ändert sich nicht still). Übungen mit
// einer Belastung unter „Meiden“ der Schulterregel beginnen `help.schulter` mit dem neutralen Satz,
// damit auch alte Clients ohne Tag-Auswertung ihn zeigen.

// Ausrüstung der 38 bisherigen Übungen.
const OLD_GEAR = {
  kabel: ["ar", "pa", "fp", "lzk", "ru", "bi", "tr", "bpk", "tpe", "pp"],
  maschine: ["bp", "lz", "br", "bst", "kz", "rmb", "bim", "trm", "rsm", "hy", "bbm", "wh", "rf"],
  kh_oder_kt: ["gs", "kr"],
  kurzhantel: ["kc", "ssk"],
  ohne: ["lse", "bd", "plk", "db", "gb", "dh_hb", "dh_bb", "dh_wa", "dh_ge"],
};
const OLD_VALUE = {
  kabel: ["kabel"],
  maschine: ["maschine"],
  kh_oder_kt: [["kurzhantel", "kettlebell"]],
  kurzhantel: ["kurzhantel"],
  ohne: [],
};

const NEW = [
  {
    key: "lh_bank", name: "Bankdrücken (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["wide_press"],
    gear: ["langhantel", "bank", "rack"], alternatives: ["kh_bank", "br"],
    hint: "Gesamtgewicht inkl. Stange; Stange zur unteren Brust",
    help: {
      geraet: "Flachbank mit Ablage und Langhantel (meist 20 kg). Bei schweren Sätzen mit Sicherheitsablagen oder Partner. Scheiben: im Sheet „Verlauf und Notiz“ unter „Mit Scheiben beladen“ einrichten.",
      ausfuehrung: [
        "Hinlegen, Augen unter der Stange, Füße fest am Boden.",
        "Griff etwa 1,5 × schulterbreit, Schulterblätter zusammen und nach unten.",
        "Stange kontrolliert zur unteren Brust senken, Ellbogen etwa 45–70° vom Körper.",
        "Nach oben drücken, das Gesäß bleibt auf der Bank.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Zieht es vorne in der Schulter, enger greifen oder Brustpresse wählen.",
      fehler: ["Stange prallt von der Brust ab", "Ellbogen 90° abgespreizt", "Gesäß hebt ab"],
    },
  },
  {
    key: "lh_schraeg", name: "Schrägbankdrücken (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["wide_press", "overhead"],
    gear: ["langhantel", "bank", "rack"], alternatives: ["kh_schraeg", "br"],
    hint: "Bank etwa 30°, Stange zur oberen Brust",
    help: {
      geraet: "Schrägbank mit Ablage (30–45°), Langhantel.",
      ausfuehrung: [
        "Lehne auf etwa 30° stellen.",
        "Griff etwa 1,5 × schulterbreit, Schulterblätter zurück.",
        "Stange zur oberen Brust senken.",
        "Hochdrücken, bis die Stange über den Schultern steht.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Je steiler die Bank, desto näher am Drücken über Kopf.",
      fehler: ["Bank zu steil", "Hohlkreuz", "Ellbogen weit abgespreizt"],
    },
  },
  {
    key: "lh_eng", name: "Enges Bankdrücken (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["trizeps", "brust", "schultern"], primary: "trizeps", pattern: "druck_h", stress: [],
    gear: ["langhantel", "bank", "rack"], alternatives: ["lse", "trm"],
    hint: "Griff schulterbreit, Ellbogen nah am Körper",
    help: {
      geraet: "Flachbank mit Ablage, Langhantel oder SZ-Stange.",
      ausfuehrung: [
        "Griff etwa schulterbreit, nicht enger.",
        "Stange zur unteren Brust senken, Ellbogen bleiben nah am Körper.",
        "Hochdrücken, Handgelenke gerade.",
      ],
      schulter: "Nur so tief, wie es ohne Ziehen vorne in der Schulter geht.",
      fehler: ["Zu eng gegriffen, Handgelenke knicken", "Ellbogen gehen nach außen", "Stange prallt ab"],
    },
  },
  {
    key: "lh_kniebeuge", name: "Kniebeuge (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["axial_load", "deep_knee", "abd_er"],
    gear: ["langhantel", "rack"], alternatives: ["bp", "gs"],
    hint: "Stange auf dem oberen Rücken, nicht auf dem Nacken",
    help: {
      geraet: "Kniebeugenständer (Rack) mit Sicherheitsablagen, Langhantel. Gesamtgewicht eintragen.",
      ausfuehrung: [
        "Stange auf den oberen Rücken legen, Füße etwa schulterbreit, Zehen leicht nach außen.",
        "Bauch anspannen, Brust aufrecht, Hüfte nach hinten-unten.",
        "So tief gehen, wie der Rücken gerade bleibt; Knie zeigen in Richtung der Zehen.",
        "Über die ganze Fußsohle hochdrücken.",
      ],
      schulter: "Die Hände halten die Stange mit abgespreizten, außenrotierten Armen. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Breiter greifen hilft oft; sonst Goblet-Squat oder Beinpresse.",
      fehler: ["Knie fallen nach innen", "Fersen heben ab", "Rücken rundet unten"],
    },
  },
  {
    key: "lh_front", name: "Frontkniebeuge (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["axial_load", "deep_knee", "overhead"],
    gear: ["langhantel", "rack"], alternatives: ["gs", "bp"],
    hint: "Stange vorne auf den Schultern, Ellbogen hoch",
    help: {
      geraet: "Rack mit Sicherheitsablagen, Langhantel.",
      ausfuehrung: [
        "Stange vorne auf die Schultern legen, Ellbogen nach vorne-oben.",
        "Oberkörper aufrecht, Bauch fest.",
        "Senkrecht nach unten gehen, die Knie dürfen über die Zehen.",
        "Hochdrücken, Ellbogen bleiben oben.",
      ],
      schulter: "Die Ellbogen stehen vorne hoch, der Arm kommt über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären. Zieht es in Handgelenk oder Schulter, die Arme vor der Brust kreuzen (Kreuzgriff); die Stange liegt auf den Schultern, die Hände halten sie nur.",
      fehler: ["Ellbogen sinken, Stange rollt nach vorne", "Rücken rundet", "Zu schwer begonnen"],
    },
  },
  {
    key: "lh_kreuz", name: "Kreuzheben (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["gesaess", "ruecken_unten", "beinbeuger"], primary: "gesaess", pattern: "huefte", stress: ["loaded_flexion", "axial_load"],
    gear: ["langhantel"], alternatives: ["lh_hipthrust", "gb"],
    hint: "Vom Boden, Rücken gerade, Stange nah am Körper",
    help: {
      geraet: "Langhantel mit Scheiben, Plattform oder freie Fläche.",
      ausfuehrung: [
        "Füße hüftbreit, Stange über der Fußmitte.",
        "Hüfte nach hinten, Stange schulterbreit greifen, Rücken gerade, Brust raus.",
        "Stange nah an den Beinen hochziehen, bis Hüfte und Knie gestreckt sind.",
        "Ablegen: erst Hüfte nach hinten, dann Knie beugen.",
      ],
      schulter: "Arme hängen gestreckt, Schultern bleiben unten. Nicht mit den Armen ziehen.",
      fehler: ["Rücken rundet", "Stange entfernt sich vom Körper", "Oben ins Hohlkreuz lehnen"],
    },
  },
  {
    key: "lh_rdl", name: "Rumänisches Kreuzheben (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["beinbeuger", "ruecken_unten", "gesaess"], primary: "beinbeuger", pattern: "huefte", stress: ["loaded_flexion"],
    gear: ["langhantel"], alternatives: ["kh_rdl", "bbm"],
    hint: "Knie leicht gebeugt, Hüfte nach hinten",
    help: {
      geraet: "Langhantel, Start im Stehen (aus dem Rack).",
      ausfuehrung: [
        "Aufrecht stehen, Stange schulterbreit vor den Oberschenkeln.",
        "Knie leicht beugen und so lassen.",
        "Hüfte nach hinten schieben, Stange an den Beinen entlang bis knapp unter die Knie.",
        "Mit dem Gesäß zurück in den Stand.",
      ],
      schulter: "Arme hängen, Schultern unten.",
      fehler: ["Rücken rundet", "Knie beugen immer weiter, es wird eine Kniebeuge", "Stange weit vom Körper"],
    },
  },
  {
    key: "lh_goodm", name: "Good Morning (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["beinbeuger", "ruecken_unten", "gesaess"], primary: "beinbeuger", pattern: "huefte", stress: ["axial_load", "loaded_flexion", "abd_er"],
    gear: ["langhantel", "rack"], alternatives: ["kh_rdl", "hy"],
    hint: "Leicht beginnen, Stange auf dem oberen Rücken",
    help: {
      geraet: "Rack, Langhantel.",
      ausfuehrung: [
        "Stange wie bei der Kniebeuge auf den oberen Rücken legen.",
        "Knie leicht beugen.",
        "Hüfte nach hinten schieben, den geraden Oberkörper nach vorne neigen, bis hinten im Oberschenkel Spannung kommt.",
        "Mit dem Gesäß aufrichten.",
      ],
      schulter: "Die Stange wird wie bei der Kniebeuge gehalten. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.",
      fehler: ["Rücken rundet", "Zu tief", "Zu schwer"],
    },
  },
  {
    key: "lh_rudern", name: "Rudern vorgebeugt (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["ruecken_oben", "ruecken_lat", "bizeps"], primary: "ruecken_oben", pattern: "zug_h", stress: ["loaded_flexion"],
    gear: [["langhantel", "sz"]], alternatives: ["ru", "kh_rudern_sb"],
    hint: "Oberkörper etwa 45° vor, Stange zum Bauch",
    help: {
      geraet: "Langhantel oder SZ-Stange.",
      ausfuehrung: [
        "Knie leicht beugen, den geraden Oberkörper etwa 45° nach vorne neigen.",
        "Stange schulterbreit greifen, Arme hängen.",
        "Stange zum Bauchnabel ziehen, Schulterblätter zusammen.",
        "Langsam ablassen, der Oberkörper bleibt ruhig.",
      ],
      schulter: "Ellbogen nah am Körper führen, nicht weit abspreizen.",
      fehler: ["Mit Schwung aufrichten", "Rücken rundet", "Schultern ziehen zu den Ohren"],
    },
  },
  {
    key: "lh_schulter", name: "Schulterdrücken stehend (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern", "trizeps"], primary: "schultern", pattern: "druck_v", stress: ["overhead_press", "overhead", "axial_load"],
    gear: ["langhantel", "rack"], alternatives: ["ma_schulter", "kh_seit"],
    hint: "Drücken über Kopf, Stange vor dem Kopf",
    help: {
      geraet: "Rack, Langhantel.",
      ausfuehrung: [
        "Stange auf Höhe der Schlüsselbeine, Griff knapp schulterbreit.",
        "Bauch und Gesäß anspannen.",
        "Stange senkrecht über den Kopf drücken, den Kopf kurz zurücknehmen.",
        "Kontrolliert zurück zu den Schlüsselbeinen.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nie hinter den Nacken.",
      fehler: ["Hohlkreuz", "Schwung aus den Beinen", "Stange vor dem Körper statt über dem Kopf"],
    },
  },
  {
    key: "lh_curl", name: "Bizeps-Curls (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bizeps"], primary: "bizeps", pattern: "arm", stress: [],
    gear: ["langhantel"], alternatives: ["kc", "bi"],
    hint: "Ellbogen am Körper, ohne Schwung",
    help: {
      geraet: "Langhantel, leicht beginnen.",
      ausfuehrung: [
        "Aufrecht stehen, Stange schulterbreit im Untergriff.",
        "Ellbogen am Körper, Unterarme hochbeugen.",
        "Oben kurz halten.",
        "Langsam ablassen, bis die Arme fast gestreckt sind.",
      ],
      schulter: "Ellbogen bleiben unten, Schultern ruhig.",
      fehler: ["Schwung aus dem Rücken", "Ellbogen wandern nach vorne", "Zu schnell ablassen"],
    },
  },
  {
    key: "lh_hipthrust", name: "Hip Thrust (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["gesaess", "beinbeuger"], primary: "gesaess", pattern: "huefte", stress: [],
    gear: ["langhantel", "bank"], alternatives: ["gb", "hy"],
    hint: "Schultern auf der Bank, Polster um die Stange",
    help: {
      geraet: "Flachbank, Langhantel mit Polster.",
      ausfuehrung: [
        "Oberen Rücken an die Bankkante legen, Stange über der Hüfte, Füße hüftbreit.",
        "Gesäß anspannen und die Hüfte heben, bis Schultern, Hüfte und Knie eine Linie bilden.",
        "Oben 1 Sekunde halten, Kinn leicht zur Brust.",
        "Langsam absenken.",
      ],
      schulter: "Die Hände halten die Stange nur fest.",
      fehler: ["Hohlkreuz oben", "Füße zu weit vorn", "Knie fallen nach innen"],
    },
  },
  {
    key: "lh_ausfall", name: "Ausfallschritte (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["axial_load", "deep_knee", "abd_er"],
    gear: ["langhantel", "rack"], alternatives: ["eg_ausfall_v", "ssk"],
    hint: "Stange auf dem oberen Rücken, Wdh je Bein",
    help: {
      geraet: "Rack, Langhantel, Platz für einen großen Schritt.",
      ausfuehrung: [
        "Stange wie bei der Kniebeuge auf den oberen Rücken legen.",
        "Großer Schritt nach vorne, beide Knie beugen, bis das hintere knapp über dem Boden ist.",
        "Über die vordere Ferse zurück in den Stand.",
        "Alle Wiederholungen einer Seite, dann wechseln.",
      ],
      schulter: "Die Stange wird wie bei der Kniebeuge gehalten. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären oder Kurzhanteln nehmen.",
      fehler: ["Vorderes Knie fällt nach innen", "Zu kurzer Schritt", "Oberkörper kippt"],
    },
  },
  {
    key: "lh_landmine", name: "Landmine-Drücken einarmig (Langhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern", "brust", "trizeps"], primary: "schultern", pattern: "druck_v", stress: ["overhead_press", "overhead"],
    gear: ["langhantel"], alternatives: ["bpk", "kb_seit"],
    hint: "Drücken über Kopf, schräg nach vorne-oben; nur die Scheiben eintragen",
    help: {
      geraet: "Langhantel mit einem Ende in einer Landmine-Halterung oder Ecke. Eingetragen wird nur das Gewicht der Scheiben (Scheibenrechner: Leergewicht 0, eine Seite).",
      ausfuehrung: [
        "Schrittstellung, das Stangenende in einer Hand vor der Schulter.",
        "Schräg nach vorne-oben drücken, bis der Arm fast gestreckt ist.",
        "Langsam zurück zur Schulter.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Der Weg geht schräg statt senkrecht über Kopf, der Arm kommt aber über Schulterhöhe.",
      fehler: ["Rumpf dreht mit", "Hohlkreuz", "Schulter zieht zum Ohr"],
    },
  },
  {
    key: "sz_curl", name: "Bizeps-Curls (SZ-Stange)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bizeps"], primary: "bizeps", pattern: "arm", stress: [],
    gear: ["sz"], alternatives: ["lh_curl", "kc"],
    hint: "Schräger Griff schont die Handgelenke",
    help: {
      geraet: "SZ-Stange (Leergewicht meist 7–12 kg). Gesamtgewicht eintragen; im Scheibenrechner das Leergewicht anpassen.",
      ausfuehrung: [
        "Aufrecht stehen, SZ-Stange an den schrägen Griffstellen.",
        "Ellbogen am Körper, Unterarme hochbeugen.",
        "Oben kurz halten, langsam ablassen.",
      ],
      schulter: "Ellbogen bleiben unten, Schultern ruhig.",
      fehler: ["Schwung aus dem Rücken", "Ellbogen wandern nach vorne", "Handgelenke knicken ab"],
    },
  },
  {
    key: "sz_scott", name: "Scott-Curls (SZ-Stange)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bizeps"], primary: "bizeps", pattern: "arm", stress: [],
    gear: ["sz", "maschine"], alternatives: ["bim", "sz_curl"],
    hint: "Oberarme flach auf dem Pult",
    help: {
      geraet: "Scott-Pult (Preacher-Bank), SZ-Stange.",
      ausfuehrung: [
        "Sitz so einstellen, dass die Achseln an der Pultkante liegen.",
        "Oberarme ganz auflegen.",
        "Stange hochbeugen, oben kurz halten.",
        "Langsam ablassen, unten nicht ganz durchstrecken.",
      ],
      schulter: "Schultern locker, nicht nach vorne fallen lassen.",
      fehler: ["Gesäß hebt ab", "Unten fallen lassen", "Schwung"],
    },
  },
  {
    key: "sz_french", name: "French Press liegend (SZ-Stange)", kind: "kraft", tracking: "weight_reps",
    muscles: ["trizeps"], primary: "trizeps", pattern: "arm", stress: ["overhead"],
    gear: ["sz", "bank"], alternatives: ["tr", "trm"],
    hint: "Oberarme ruhig, Stange zur Stirn",
    help: {
      geraet: "Flachbank, SZ-Stange.",
      ausfuehrung: [
        "Hinlegen, Stange mit gestreckten Armen über der Brust.",
        "Oberarme leicht Richtung Kopf neigen und dort halten.",
        "Nur die Ellbogen beugen, Stange zur Stirn.",
        "Strecken, ohne die Ellbogen nach außen zu drehen.",
      ],
      schulter: "Die Oberarme stehen etwa senkrecht oder leicht über Kopf. Bei einer Schulter-Einschränkung vorher klären; Trizepsdrücken am Kabel ist die schonendere Wahl.",
      fehler: ["Ellbogen gehen auseinander", "Oberarme bewegen mit", "Zu schwer"],
    },
  },
  {
    key: "kh_bank", name: "Bankdrücken (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["deep_chest_stretch"],
    gear: ["kurzhantel", "bank"], alternatives: ["br", "bpk"],
    hint: "Gewicht einer Hantel eintragen",
    help: {
      geraet: "Flachbank, zwei Kurzhanteln. Eingetragen wird das Gewicht einer Hantel.",
      ausfuehrung: [
        "Mit den Hanteln auf den Oberschenkeln setzen und zurücklegen.",
        "Hanteln über der Brust, Handflächen zu den Füßen oder leicht zueinander.",
        "Senken, bis die Ellbogen etwa auf Höhe der Bank sind.",
        "Hochdrücken, oben nicht zusammenschlagen.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Hanteln erlauben mehr Tiefe als eine Stange: nicht tiefer als die Bank.",
      fehler: ["Zu tief", "Ellbogen 90° abgespreizt", "Hanteln unkontrolliert ablegen"],
    },
  },
  {
    key: "kh_schraeg", name: "Schrägbankdrücken (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["deep_chest_stretch", "overhead"],
    gear: ["kurzhantel", "bank"], alternatives: ["br", "bpk"],
    hint: "Bank etwa 30°, Gewicht einer Hantel",
    help: {
      geraet: "Schrägbank, zwei Kurzhanteln.",
      ausfuehrung: [
        "Lehne auf etwa 30°.",
        "Hanteln über der oberen Brust, Handflächen leicht zueinander.",
        "Senken, bis die Ellbogen etwa auf Höhe der Lehne sind.",
        "Hochdrücken.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nicht tiefer als die Lehne; je steiler die Bank, desto näher am Drücken über Kopf.",
      fehler: ["Zu tief", "Bank zu steil", "Hohlkreuz"],
    },
  },
  {
    key: "kh_fly", name: "Fliegende (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust"], primary: "brust", pattern: "arm", stress: ["deep_chest_stretch", "abd_er"],
    gear: ["kurzhantel", "bank"], alternatives: ["ma_butterfly", "bpk"],
    hint: "Arme leicht gebeugt, nur bis zur Körperlinie",
    help: {
      geraet: "Flachbank, zwei leichte Kurzhanteln.",
      ausfuehrung: [
        "Hanteln über der Brust, Ellbogen leicht gebeugt.",
        "Arme im Bogen seitlich senken, bis die Ellbogen auf Höhe der Körperlinie sind.",
        "Im selben Bogen zurück, die Brust zieht die Arme zusammen.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nicht unter die Körperlinie sinken lassen.",
      fehler: ["Zu tief", "Arme gestreckt", "Zu schwer, es wird ein Drücken"],
    },
  },
  {
    key: "kh_schulter", name: "Schulterdrücken sitzend (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern", "trizeps"], primary: "schultern", pattern: "druck_v", stress: ["overhead_press", "overhead", "abd_er"],
    gear: ["kurzhantel"], alternatives: ["ma_schulter", "kh_seit"],
    hint: "Drücken über Kopf, Lehne fast senkrecht",
    help: {
      geraet: "Bank mit fast senkrechter Lehne oder stabiler Stuhl mit Lehne, zwei Kurzhanteln. Gewicht einer Hantel eintragen.",
      ausfuehrung: [
        "Aufrecht sitzen, Rücken an der Lehne.",
        "Hanteln auf Schulterhöhe, Ellbogen leicht vor dem Körper.",
        "Über den Kopf drücken, ohne die Hanteln zusammenzuschlagen.",
        "Langsam zurück auf Schulterhöhe.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.",
      fehler: ["Hohlkreuz", "Ellbogen weit hinter dem Körper", "Zu tief ablassen"],
    },
  },
  {
    key: "kh_seit", name: "Seitheben (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern"], primary: "schultern", pattern: "arm", stress: [],
    gear: ["kurzhantel"], alternatives: ["kb_seit", "rf"],
    hint: "Nur bis knapp unter Schulterhöhe",
    help: {
      geraet: "Zwei leichte Kurzhanteln.",
      ausfuehrung: [
        "Leicht vorgeneigt stehen, Hanteln neben dem Körper.",
        "Arme mit leicht gebeugten Ellbogen seitlich heben, bis knapp unter Schulterhöhe.",
        "Handrücken zeigt nach oben, Daumen nicht nach oben drehen.",
        "Langsam ablassen.",
      ],
      schulter: "Nicht über Schulterhöhe heben, leichtes Gewicht.",
      fehler: ["Schwung aus dem Rumpf", "Schultern ziehen hoch", "Zu schwer"],
    },
  },
  {
    key: "kh_front", name: "Frontheben (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern"], primary: "schultern", pattern: "arm", stress: [],
    gear: ["kurzhantel"], alternatives: ["kh_seit", "kb_seit"],
    hint: "Nur bis Schulterhöhe, abwechselnd",
    help: {
      geraet: "Zwei leichte Kurzhanteln.",
      ausfuehrung: [
        "Aufrecht stehen, Hanteln vor den Oberschenkeln.",
        "Einen Arm gestreckt nach vorne heben, bis knapp unter Schulterhöhe.",
        "Langsam ablassen, dann der andere Arm.",
      ],
      schulter: "Nicht über Schulterhöhe heben.",
      fehler: ["Schwung aus dem Rücken", "Über Schulterhöhe", "Zu schwer"],
    },
  },
  {
    key: "kh_revfly", name: "Reverse Fly auf der Schrägbank (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["ruecken_oben", "schultern"], primary: "ruecken_oben", pattern: "schulterpflege", stress: [],
    gear: ["kurzhantel", "bank"], alternatives: ["rf", "pa"],
    hint: "Brust auf der Lehne, Arme bis zur Körperlinie",
    help: {
      geraet: "Schrägbank (etwa 30°), zwei leichte Kurzhanteln.",
      ausfuehrung: [
        "Mit der Brust auf die Lehne legen, Arme hängen.",
        "Arme leicht gebeugt seitlich heben, Schulterblätter zusammen.",
        "Kurz halten, langsam ablassen.",
      ],
      schulter: "Nur bis zur Körperlinie, nicht dahinter; leichtes Gewicht.",
      fehler: ["Schultern ziehen hoch", "Schwung", "Zu weit nach hinten"],
    },
  },
  {
    key: "kh_rudern_sb", name: "Rudern auf der Schrägbank (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["ruecken_oben", "ruecken_lat", "bizeps"], primary: "ruecken_oben", pattern: "zug_h", stress: [],
    gear: ["kurzhantel", "bank"], alternatives: ["rmb", "kr"],
    hint: "Brust auf der Lehne, Gewicht einer Hantel",
    help: {
      geraet: "Schrägbank (etwa 30°), zwei Kurzhanteln.",
      ausfuehrung: [
        "Mit der Brust auf die Lehne legen, Arme hängen.",
        "Hanteln Richtung Hüfte ziehen, Schulterblätter zuerst.",
        "Kurz halten, langsam ablassen.",
      ],
      schulter: "Ellbogen nah am Körper führen.",
      fehler: ["Brust hebt von der Lehne ab", "Schultern ziehen hoch", "Schwung"],
    },
  },
  {
    key: "kh_hammer", name: "Hammer-Curls (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bizeps"], primary: "bizeps", pattern: "arm", stress: [],
    gear: ["kurzhantel"], alternatives: ["kc", "bi"],
    hint: "Daumen oben, Ellbogen am Körper",
    help: {
      geraet: "Zwei Kurzhanteln. Gewicht einer Hantel eintragen.",
      ausfuehrung: [
        "Aufrecht stehen, Handflächen zeigen zueinander.",
        "Ellbogen am Körper, Unterarme hochbeugen.",
        "Oben kurz halten, langsam ablassen.",
      ],
      schulter: "Schultern ruhig, Ellbogen bleiben unten.",
      fehler: ["Schwung", "Ellbogen wandern nach vorne", "Handgelenk knickt ab"],
    },
  },
  {
    key: "kh_konz", name: "Konzentrations-Curls (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bizeps"], primary: "bizeps", pattern: "arm", stress: [],
    gear: ["kurzhantel"], alternatives: ["kc", "bim"],
    hint: "Ellbogen innen am Oberschenkel",
    help: {
      geraet: "Bank oder Stuhl, eine Kurzhantel.",
      ausfuehrung: [
        "Sitzen, Ellbogen innen am Oberschenkel abstützen.",
        "Hantel langsam hochbeugen, oben kurz halten.",
        "Langsam ablassen; alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Schulter locker, nicht mitdrehen.",
      fehler: ["Oberkörper hilft mit", "Unten fallen lassen", "Ellbogen rutscht weg"],
    },
  },
  {
    key: "kh_kickback", name: "Trizeps-Kickback (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["trizeps"], primary: "trizeps", pattern: "arm", stress: ["hand_support"],
    gear: ["kurzhantel"], alternatives: ["tpe", "tr"],
    hint: "Oberarm parallel zum Boden, nur strecken",
    help: {
      geraet: "Bank oder stabiler Stuhl zum Abstützen, eine Kurzhantel.",
      ausfuehrung: [
        "Eine Hand und ein Knie auf der Bank, Rücken gerade.",
        "Oberarm neben dem Körper, etwa parallel zum Boden.",
        "Unterarm nach hinten strecken, kurz halten.",
        "Langsam zurück; Seite wechseln.",
      ],
      schulter: "Oberarm nicht über die Körperlinie nach hinten ziehen.",
      fehler: ["Oberarm sinkt ab", "Schwung", "Rücken rundet"],
    },
  },
  {
    key: "kh_trizeps_ok", name: "Trizepsstrecken über dem Kopf (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["trizeps"], primary: "trizeps", pattern: "arm", stress: ["overhead"],
    gear: ["kurzhantel"], alternatives: ["tr", "trm"],
    hint: "Ellbogen zeigen nach vorne-oben",
    help: {
      geraet: "Eine Kurzhantel, mit beiden Händen gehalten; Bank mit Lehne oder stabiler Stuhl mit Lehne.",
      ausfuehrung: [
        "Aufrecht sitzen, Hantel mit beiden Händen über dem Kopf.",
        "Nur die Ellbogen beugen, Hantel hinter den Kopf senken.",
        "Wieder strecken, Oberarme bleiben ruhig.",
      ],
      schulter: "Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären; Trizepsdrücken am Kabel ist die schonendere Wahl.",
      fehler: ["Ellbogen gehen weit auseinander", "Hohlkreuz", "Zu tief"],
    },
  },
  {
    key: "kh_rdl", name: "Rumänisches Kreuzheben (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["beinbeuger", "ruecken_unten", "gesaess"], primary: "beinbeuger", pattern: "huefte", stress: ["loaded_flexion"],
    gear: [["kurzhantel", "kettlebell"]], alternatives: ["bbm", "gb"],
    hint: "Hanteln an den Beinen entlang, Hüfte nach hinten",
    help: {
      geraet: "Zwei Kurzhanteln oder Kettlebells. Gewicht einer Hantel eintragen.",
      ausfuehrung: [
        "Aufrecht stehen, Hanteln vor den Oberschenkeln, Knie leicht gebeugt.",
        "Hüfte nach hinten schieben, Hanteln an den Beinen entlang bis knapp unter die Knie.",
        "Rücken bleibt gerade.",
        "Mit dem Gesäß zurück in den Stand.",
      ],
      schulter: "Arme hängen, Schultern unten.",
      fehler: ["Rücken rundet", "Knie beugen immer weiter", "Hanteln weit vom Körper"],
    },
  },
  {
    key: "kh_shrug", name: "Shrugs (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["ruecken_oben"], primary: "ruecken_oben", pattern: "arm", stress: [],
    gear: ["kurzhantel"], alternatives: ["kh_farmer", "fp"],
    hint: "Schultern gerade nach oben, nicht kreisen",
    help: {
      geraet: "Zwei Kurzhanteln. Gewicht einer Hantel eintragen.",
      ausfuehrung: [
        "Aufrecht stehen, Hanteln neben dem Körper.",
        "Schultern gerade Richtung Ohren ziehen, kurz halten.",
        "Langsam ablassen.",
      ],
      schulter: "Nicht mit den Schultern kreisen, Arme bleiben locker.",
      fehler: ["Kreisen", "Ellbogen beugen", "Kopf nach vorne schieben"],
    },
  },
  {
    key: "kh_farmer", name: "Farmer's Walk", kind: "kraft", tracking: "time",
    muscles: ["bauch", "ruecken_oben"], primary: "bauch", pattern: "rumpf", stress: ["axial_load", "loaded_flexion"],
    gear: [["kurzhantel", "kettlebell"]], alternatives: ["pp", "plk"],
    hint: "Sekunden gehen; Zusatzgewicht = je Hand",
    help: {
      geraet: "Zwei schwere Kurzhanteln oder Kettlebells, freie Gehstrecke. Erfasst wird die Zeit, als Zusatzgewicht das Gewicht je Hand.",
      ausfuehrung: [
        "Hanteln mit geradem Rücken aufnehmen.",
        "Aufrecht und mit kurzen Schritten gehen, Bauch fest.",
        "Vor dem Ablegen anhalten, Hanteln mit geradem Rücken abstellen.",
      ],
      schulter: "Schultern unten und zurück, nicht hängen lassen.",
      fehler: ["Rücken rundet beim Aufnehmen", "Oberkörper kippt zur Seite", "Zu lange Schritte"],
    },
  },
  {
    key: "kh_boden", name: "Bodendrücken (Kurzhantel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: [],
    gear: ["kurzhantel"], alternatives: ["kh_bank", "eg_liegestuetz"],
    hint: "Auf dem Boden liegend, ohne Bank; Gewicht einer Hantel",
    help: {
      geraet: "Matte, zwei Kurzhanteln. Eingetragen wird das Gewicht einer Hantel. Braucht keine Hantelbank.",
      ausfuehrung: [
        "Rückenlage, Knie aufgestellt, Hanteln mit gestreckten Armen über der Brust.",
        "Senken, bis die Oberarme den Boden leicht berühren, Ellbogen etwa 45° vom Körper.",
        "Kurz ablegen, ohne abzuprallen, dann hochdrücken.",
      ],
      schulter: "Der Boden begrenzt die Tiefe, die Ellbogen kommen nicht hinter die Körperlinie.",
      fehler: ["Ellbogen schlagen auf", "Ellbogen 90° abgespreizt", "Hanteln unkontrolliert ablegen"],
    },
  },
  {
    key: "kb_crossover", name: "Crossover (Kabel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust"], primary: "brust", pattern: "arm", stress: ["deep_chest_stretch", "abd_er"],
    gear: ["kabel"], alternatives: ["ma_butterfly", "bpk"],
    hint: "Rollen auf Schulterhöhe, nur bis zur Körperlinie",
    help: {
      geraet: "Kabelturm mit zwei Rollen auf etwa Schulterhöhe, Einhandgriffe.",
      ausfuehrung: [
        "Mittig stehen, Schrittstellung, Griffe in beiden Händen.",
        "Arme leicht gebeugt im Bogen vor der Brust zusammenführen.",
        "Kurz halten, langsam zurück, bis die Ellbogen auf Höhe der Körperlinie sind.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Die Arme nicht hinter die Körperlinie ziehen lassen.",
      fehler: ["Zu weit zurück", "Arme gestreckt", "Oberkörper pendelt"],
    },
  },
  {
    key: "kb_seit", name: "Seitheben einarmig (Kabel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern"], primary: "schultern", pattern: "arm", stress: [],
    gear: ["kabel"], alternatives: ["kh_seit", "rf"],
    hint: "Rolle unten, nur bis knapp unter Schulterhöhe",
    help: {
      geraet: "Kabelzug mit Einhandgriff, Rolle unten.",
      ausfuehrung: [
        "Seitlich zum Kabel stehen, Griff in der entfernten Hand.",
        "Arm leicht gebeugt seitlich heben, bis knapp unter Schulterhöhe.",
        "Langsam zurück; alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Nicht über Schulterhöhe heben, leichtes Gewicht.",
      fehler: ["Oberkörper neigt sich weg", "Schulter zieht hoch", "Schwung"],
    },
  },
  {
    key: "kb_armzug", name: "Latzug mit gestreckten Armen (Kabel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["ruecken_lat"], primary: "ruecken_lat", pattern: "arm", stress: ["overhead"],
    gear: ["kabel"], alternatives: ["lzk", "lz"],
    hint: "Arme fast gestreckt, Stange zu den Oberschenkeln",
    help: {
      geraet: "Kabelzug mit Stange oder Seil, Rolle oben.",
      ausfuehrung: [
        "Einen Schritt vom Kabel weg, leicht vorgeneigt, Arme fast gestreckt vor dem Kopf.",
        "Stange im Bogen zu den Oberschenkeln ziehen, Schulterblätter nach unten.",
        "Langsam zurück, bis die Arme auf Kopfhöhe sind.",
      ],
      schulter: "Start mit Armen über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären; nicht weiter als bis Kopfhöhe zurück.",
      fehler: ["Ellbogen beugen, es wird ein Trizepsdrücken", "Hohlkreuz", "Zu weit zurück"],
    },
  },
  {
    key: "kb_crunch", name: "Crunch kniend (Kabel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: ["loaded_flexion", "overhead"],
    gear: ["kabel"], alternatives: ["ma_bauch", "db"],
    hint: "Rumpf einrollen, Hüfte bleibt ruhig",
    help: {
      geraet: "Kabelzug mit Seil, Rolle oben.",
      ausfuehrung: [
        "Vor dem Kabel knien, Seilenden neben dem Kopf.",
        "Rumpf nach unten einrollen, als ob die Ellbogen zu den Knien wollen.",
        "Langsam aufrollen, die Hüfte bewegt sich kaum.",
      ],
      schulter: "Die Hände bleiben am Kopf; nicht mit den Armen ziehen.",
      fehler: ["Aus der Hüfte statt aus dem Rumpf", "Mit den Armen ziehen", "Zu schwer"],
    },
  },
  {
    key: "kb_kickback", name: "Gesäß-Kickback (Kabel)", kind: "kraft", tracking: "weight_reps",
    muscles: ["gesaess", "beinbeuger"], primary: "gesaess", pattern: "bein_iso", stress: [],
    gear: ["kabel"], alternatives: ["gb", "lh_hipthrust"],
    hint: "Fußmanschette, Bein nach hinten, kein Hohlkreuz",
    help: {
      geraet: "Kabelzug mit Fußmanschette, Rolle unten.",
      ausfuehrung: [
        "Vor dem Kabel stehen, mit beiden Händen festhalten, leicht vorgeneigt.",
        "Bein mit leicht gebeugtem Knie nach hinten führen, Gesäß anspannen.",
        "Kurz halten, langsam zurück; alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Hände halten sich nur fest.",
      fehler: ["Hohlkreuz", "Schwung", "Oberkörper dreht mit"],
    },
  },
  {
    key: "ma_butterfly", name: "Butterfly (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust"], primary: "brust", pattern: "arm", stress: ["deep_chest_stretch", "abd_er"],
    gear: ["maschine"], alternatives: ["br", "bpk"],
    hint: "Griffe nicht hinter die Körperlinie",
    help: {
      geraet: "Butterfly-Maschine (Pec-Deck), Sitz so, dass die Griffe auf Brusthöhe sind.",
      ausfuehrung: [
        "Rücken an die Lehne, Griffe auf Brusthöhe.",
        "Arme im Bogen vor der Brust zusammenführen.",
        "Kurz halten, langsam zurück bis zur Körperlinie.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Startposition so einstellen, dass die Arme nicht hinter die Körperlinie gezogen werden.",
      fehler: ["Startposition zu weit hinten", "Schultern nach vorne", "Schwung"],
    },
  },
  {
    key: "ma_schulter", name: "Schulterpresse (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["schultern", "trizeps"], primary: "schultern", pattern: "druck_v", stress: ["overhead_press", "overhead", "abd_er"],
    gear: ["maschine"], alternatives: ["kh_schulter", "kh_seit"],
    hint: "Drücken über Kopf, Griffe auf Schulterhöhe",
    help: {
      geraet: "Schulterpresse-Maschine.",
      ausfuehrung: [
        "Sitz so einstellen, dass die Griffe auf Schulterhöhe sind.",
        "Rücken an die Lehne, Bauch fest.",
        "Griffe nach oben drücken, ohne die Ellbogen ganz durchzudrücken.",
        "Langsam zurück auf Schulterhöhe.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.",
      fehler: ["Hohlkreuz", "Zu tief ablassen", "Schultern ziehen hoch"],
    },
  },
  {
    key: "ma_hack", name: "Hackenschmidt-Kniebeuge (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["axial_load", "deep_knee"],
    gear: ["maschine"], alternatives: ["bp", "gs"],
    hint: "Rücken am Polster, Füße mittig",
    help: {
      geraet: "Hackenschmidt-Maschine mit Schulterpolstern.",
      ausfuehrung: [
        "Rücken ans Polster, Schultern unter die Polster, Füße hüftbreit mittig.",
        "Sicherung lösen, Knie beugen, bis etwa 90° oder so tief, wie das Becken am Polster bleibt.",
        "Über die ganze Fußsohle hochdrücken, oben nicht durchstrecken.",
      ],
      schulter: "Griffe nur locker halten.",
      fehler: ["Becken löst sich vom Polster", "Knie fallen nach innen", "Fersen heben ab"],
    },
  },
  {
    key: "ma_beinb_l", name: "Beinbeuger liegend (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["beinbeuger"], primary: "beinbeuger", pattern: "bein_iso", stress: [],
    gear: ["maschine"], alternatives: ["bbm", "gb"],
    hint: "Becken bleibt auf dem Polster",
    help: {
      geraet: "Beinbeuger-Maschine im Liegen (Leg Curl), Polster über den Fersen.",
      ausfuehrung: [
        "Bauchlage, Knie knapp über der Polsterkante, Drehachse auf Kniehöhe.",
        "Unterschenkel zum Gesäß beugen, kurz halten.",
        "Langsam zurück, Knie nicht ganz durchstrecken.",
      ],
      schulter: "Griffe nur locker halten.",
      fehler: ["Becken hebt ab", "Schwung", "Zu schnell zurück"],
    },
  },
  {
    key: "ma_abd", name: "Abduktion (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["gesaess"], primary: "gesaess", pattern: "bein_iso", stress: [],
    gear: ["maschine"], alternatives: ["kb_kickback", "gb"],
    hint: "Langsam öffnen und schließen",
    help: {
      geraet: "Abduktoren-Maschine, Polster außen an den Knien.",
      ausfuehrung: [
        "Aufrecht sitzen, Rücken an der Lehne.",
        "Beine gegen die Polster nach außen öffnen, kurz halten.",
        "Langsam zurück, die Gewichte nicht aufschlagen lassen.",
      ],
      schulter: "Griffe nur locker halten.",
      fehler: ["Schwung", "Oberkörper lehnt sich vor", "Zu schnell zurück"],
    },
  },
  {
    key: "ma_waden_st", name: "Wadenheben stehend (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["waden"], primary: "waden", pattern: "bein_iso", stress: ["axial_load"],
    gear: ["maschine"], alternatives: ["wh", "ma_waden_si"],
    hint: "Schulterpolster, Knie fast gestreckt",
    help: {
      geraet: "Wadenmaschine im Stehen mit Schulterpolstern.",
      ausfuehrung: [
        "Schultern unter die Polster, Fußballen auf die Kante.",
        "Knie fast gestreckt, so hoch wie möglich auf die Fußballen.",
        "Oben kurz halten, langsam tief absenken.",
      ],
      schulter: "Last liegt auf den Schultern; ohne das die Wadenmaschine sitzend oder die Beinpresse nehmen.",
      fehler: ["Federn", "Knie beugen mit", "Zu kleiner Weg"],
    },
  },
  {
    key: "ma_waden_si", name: "Wadenheben sitzend (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["waden"], primary: "waden", pattern: "bein_iso", stress: [],
    gear: ["maschine"], alternatives: ["wh", "eg_waden1"],
    hint: "Polster auf den Oberschenkeln",
    help: {
      geraet: "Wadenmaschine im Sitzen.",
      ausfuehrung: [
        "Fußballen auf die Kante, Polster auf die Oberschenkel nahe den Knien.",
        "Fersen so hoch wie möglich heben, kurz halten.",
        "Langsam tief absenken.",
      ],
      schulter: "Keine Last auf den Schultern.",
      fehler: ["Federn", "Zu kleiner Weg", "Zu schnell"],
    },
  },
  {
    key: "ma_mp_kb", name: "Kniebeuge (Multipresse)", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["axial_load", "deep_knee", "abd_er"],
    gear: ["maschine"], alternatives: ["bp", "ma_hack"],
    hint: "Stange auf dem oberen Rücken, Sicherung einstellen",
    help: {
      geraet: "Multipresse (Smith Machine). Die Stange hat je nach Gerät ein anderes Leergewicht; im Scheibenrechner anpassen.",
      ausfuehrung: [
        "Stange auf den oberen Rücken, Füße etwas vor der Stange, schulterbreit.",
        "Sicherungshaken einstellen, Stange aushaken.",
        "Hüfte und Knie beugen, so tief, wie der Rücken gerade bleibt.",
        "Hochdrücken, oben einhaken.",
      ],
      schulter: "Gehalten wird wie bei der Kniebeuge mit Langhantel. Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.",
      fehler: ["Füße zu weit hinten", "Knie fallen nach innen", "Fersen heben ab"],
    },
  },
  {
    key: "ma_mp_bank", name: "Bankdrücken (Multipresse)", kind: "kraft", tracking: "weight_reps",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["wide_press"],
    gear: ["maschine"], alternatives: ["br", "bpk"],
    hint: "Sicherung auf Brusthöhe einstellen",
    help: {
      geraet: "Multipresse mit Flachbank. Leergewicht der Stange je nach Gerät.",
      ausfuehrung: [
        "Bank so stellen, dass die Stange über der unteren Brust läuft.",
        "Griff etwa 1,5 × schulterbreit, Schulterblätter zurück.",
        "Stange kontrolliert zur Brust senken.",
        "Hochdrücken, oben einhaken.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Zieht es, enger greifen oder Brustpresse wählen.",
      fehler: ["Bank falsch unter der Stange", "Ellbogen 90° abgespreizt", "Gesäß hebt ab"],
    },
  },
  {
    key: "ma_dips", name: "Dips (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["trizeps", "brust", "schultern"], primary: "trizeps", pattern: "druck_v", stress: ["dips", "deep_chest_stretch"],
    gear: ["maschine"], alternatives: ["trm", "tr"],
    hint: "Ellbogen nach hinten, nicht zu tief",
    help: {
      geraet: "Dip-Maschine (sitzend, Griffe neben dem Körper).",
      ausfuehrung: [
        "Aufrecht sitzen, Griffe neben der Hüfte.",
        "Griffe nach unten drücken, bis die Arme fast gestreckt sind.",
        "Langsam zurück, nur so weit, wie es ohne Ziehen vorne in der Schulter geht.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Für den Trizeps sind Trizeps-Maschine oder Pushdown die schonendere Wahl.",
      fehler: ["Zu tief zurück", "Schultern ziehen hoch", "Oberkörper kippt nach vorne"],
    },
  },
  {
    key: "ma_bauch", name: "Crunch (Maschine)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: ["loaded_flexion"],
    gear: ["maschine"], alternatives: ["kb_crunch", "plk"],
    hint: "Rumpf einrollen, nicht ziehen",
    help: {
      geraet: "Bauchmaschine (Crunch-Maschine).",
      ausfuehrung: [
        "Sitz und Polster einstellen, Füße fest.",
        "Rumpf nach vorne einrollen, kurz halten.",
        "Langsam zurück, Spannung halten.",
      ],
      schulter: "Griffe nur halten, nicht mit den Armen ziehen.",
      fehler: ["Mit den Armen ziehen", "Schwung", "Zu schwer"],
    },
  },
  {
    key: "eg_dips", name: "Dips (Barren)", kind: "kraft", tracking: "bodyweight",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_v", stress: ["dips", "deep_chest_stretch", "hand_support"],
    gear: ["barren"], alternatives: ["br", "trm"],
    hint: "Nur so tief, wie es ohne Ziehen geht",
    help: {
      geraet: "Barren oder Dip-Station. Eigengewicht.",
      ausfuehrung: [
        "Im Stütz auf dem Barren, Arme gestreckt, Schultern unten.",
        "Ellbogen nach hinten beugen, Oberkörper leicht nach vorne.",
        "Senken, bis die Oberarme etwa waagrecht sind.",
        "Hochdrücken.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Nicht tiefer als waagrechte Oberarme.",
      fehler: ["Zu tief", "Schultern ziehen zu den Ohren", "Schwung mit den Beinen"],
    },
  },
  {
    key: "eg_bankdips", name: "Dips an Bank oder Stuhl", kind: "kraft", tracking: "bodyweight",
    muscles: ["trizeps", "brust", "schultern"], primary: "trizeps", pattern: "druck_v", stress: ["dips", "deep_chest_stretch", "hand_support"],
    gear: [], alternatives: ["trm", "ba_trizeps"],
    hint: "Hände hinter dir auf der Kante, nicht zu tief",
    help: {
      geraet: "Flachbank oder stabiler Stuhl (an der Wand). Eigengewicht.",
      ausfuehrung: [
        "Hände schulterbreit hinter dir auf die Bankkante, Beine angewinkelt.",
        "Ellbogen nach hinten beugen, Gesäß nah an der Bank.",
        "Senken, bis die Oberarme etwa waagrecht sind.",
        "Hochdrücken.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Die Schulter wird hier stark nach hinten gedehnt.",
      fehler: ["Zu tief", "Ellbogen gehen nach außen", "Gesäß weit von der Bank"],
    },
  },
  {
    key: "eg_klimmzug", name: "Klimmzüge", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_lat", "bizeps"], primary: "ruecken_lat", pattern: "zug_v", stress: ["overhead"],
    gear: ["stange"], alternatives: ["kz", "lz"],
    hint: "Schulterbreit, Brust zur Stange",
    help: {
      geraet: "Klimmzugstange (auch für den Türrahmen: nur nach Herstellerangabe montiert, vorher mit den Füßen am Boden belasten). Eigengewicht; ohne genug Kraft negative Klimmzüge, Latzug mit Band oder unterstützte Klimmzüge.",
      ausfuehrung: [
        "Stange schulterbreit greifen (Ober- oder Untergriff), Arme gestreckt.",
        "Schulterblätter nach unten ziehen.",
        "Hochziehen, bis das Kinn über der Stange ist.",
        "Langsam ablassen, bis die Arme fast gestreckt sind.",
      ],
      schulter: "Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären. Nur vor dem Kopf, nie in den Nacken.",
      fehler: ["Schwung mit den Beinen", "Halbe Wiederholungen", "Schultern hängen unten durch"],
    },
  },
  {
    key: "eg_liegestuetz", name: "Liegestütz", kind: "kraft", tracking: "bodyweight",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["hand_support"],
    gear: [], alternatives: ["lse", "br"],
    hint: "Körper gerade, Ellbogen etwa 45°",
    help: {
      geraet: "Boden. Eigengewicht; zu schwer: auf den Knien oder erhöht an Bank oder Tisch.",
      ausfuehrung: [
        "Hände etwas weiter als schulterbreit, Körper in einer Linie.",
        "Ellbogen etwa 45° vom Körper beugen, Brust knapp über den Boden.",
        "Hochdrücken, Bauch fest.",
      ],
      schulter: "Ellbogen nicht 90° abspreizen.",
      fehler: ["Hüfte hängt durch", "Ellbogen weit abgespreizt", "Halbe Wiederholungen"],
    },
  },
  {
    key: "eg_rudern", name: "Rudern unter der Stange", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_oben", "ruecken_lat", "bizeps"], primary: "ruecken_oben", pattern: "zug_h", stress: [],
    gear: [["rack", "maschine"]], alternatives: ["ru", "rmb"],
    hint: "Körper gerade, Brust zur Stange",
    help: {
      geraet: "Stange im Rack bzw. in der Multipresse (etwa hüfthoch), auch Ringe oder Schlingentrainer. Eigengewicht; je flacher der Körper, desto schwerer. Zuhause ohne Stange: Rudern unter dem Tisch.",
      ausfuehrung: [
        "Unter die Stange legen, schulterbreit greifen, Fersen am Boden.",
        "Körper in einer Linie, Bauch fest.",
        "Brust zur Stange ziehen, Schulterblätter zusammen.",
        "Langsam ablassen.",
      ],
      schulter: "Ellbogen nah am Körper führen.",
      fehler: ["Hüfte hängt durch", "Kinn statt Brust zur Stange", "Schultern ziehen hoch"],
    },
  },
  {
    key: "eg_beinheben", name: "Beinheben hängend", kind: "kraft", tracking: "bodyweight",
    muscles: ["bauch", "hueftbeuger"], primary: "bauch", pattern: "rumpf", stress: ["overhead", "loaded_flexion"],
    gear: [["stange", "barren"]], alternatives: ["db", "plk"],
    hint: "Ohne Schwung, Becken einrollen",
    help: {
      geraet: "Klimmzugstange oder Dip-Station mit Armpolstern.",
      ausfuehrung: [
        "An die Stange hängen, Schultern aktiv nach unten.",
        "Knie bzw. gestreckte Beine nach oben heben, das Becken rollt ein.",
        "Langsam ablassen, ohne zu schwingen.",
      ],
      schulter: "Hängen bedeutet Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären; Dead Bug ist die schonende Wahl.",
      fehler: ["Schwung", "Nur die Beine heben, Becken bleibt", "Schultern hängen durch"],
    },
  },
  {
    key: "eg_crunch", name: "Crunch am Boden", kind: "kraft", tracking: "bodyweight",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: ["loaded_flexion"],
    gear: [], alternatives: ["db", "plk"],
    hint: "Schultern leicht anheben, Nacken locker",
    help: {
      geraet: "Matte. Eigengewicht.",
      ausfuehrung: [
        "Rückenlage, Füße aufgestellt, Hände an den Schläfen oder vor der Brust.",
        "Schultern einrollend vom Boden heben, unterer Rücken bleibt am Boden.",
        "Kurz halten, langsam ablegen.",
      ],
      schulter: "Hände nicht hinter dem Kopf verschränken und ziehen.",
      fehler: ["Am Kopf ziehen", "Schwung", "Zu hoch aufrichten"],
    },
  },
  {
    key: "eg_seitstuetz", name: "Seitstütz", kind: "kraft", tracking: "time",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: ["hand_support"],
    gear: [], alternatives: ["plk", "pp"],
    hint: "Ellbogen unter der Schulter, Sekunden je Seite",
    help: {
      geraet: "Matte. Erfasst wird die Zeit je Seite.",
      ausfuehrung: [
        "Seitlage, Ellbogen unter der Schulter, Beine gestreckt.",
        "Hüfte heben, bis der Körper eine Linie bildet.",
        "Halten, ruhig atmen; dann Seite wechseln.",
      ],
      schulter: "Schulter aktiv weg vom Ohr. Drückt es im Schultergelenk, mit Knien am Boden beginnen.",
      fehler: ["Hüfte sinkt ab", "Schulter fällt zum Ohr", "Luft anhalten"],
    },
  },
  {
    key: "eg_twist", name: "Russian Twist", kind: "kraft", tracking: "weight_reps",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: ["loaded_flexion"],
    gear: [], alternatives: ["pp", "db"],
    hint: "Ohne Zusatzgewicht 0 kg eintragen",
    help: {
      geraet: "Matte, optional Hantelscheibe oder Kurzhantel.",
      ausfuehrung: [
        "Sitzen, Knie gebeugt, Oberkörper mit geradem Rücken leicht zurückgelehnt.",
        "Hände bzw. Gewicht vor der Brust.",
        "Oberkörper abwechselnd nach links und rechts drehen.",
      ],
      schulter: "Gewicht nah am Körper halten.",
      fehler: ["Rücken rundet", "Nur die Arme bewegen", "Zu schnell"],
    },
  },
  {
    key: "eg_ausfall_v", name: "Ausfallschritte vorwärts", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["eg_ausfall_r", "ssk"],
    hint: "Ohne Hanteln 0 kg; mit Kurzhanteln Gewicht einer Hantel; Wdh je Bein",
    help: {
      geraet: "Platz für einen großen Schritt. Optional zwei Kurzhanteln oder Kettlebells (Gewicht einer Hantel), sonst 0 kg.",
      ausfuehrung: [
        "Aufrecht stehen, Hände an der Hüfte oder Hanteln neben dem Körper.",
        "Großer Schritt nach vorne, beide Knie beugen, bis das hintere knapp über dem Boden ist.",
        "Über die vordere Ferse zurück in den Stand.",
        "Alle Wiederholungen einer Seite, dann wechseln.",
      ],
      schulter: "Hanteln hängen locker, Schultern unten.",
      fehler: ["Vorderes Knie fällt nach innen", "Zu kurzer Schritt", "Oberkörper kippt"],
    },
  },
  {
    key: "eg_bulgar", name: "Bulgarian Split Squat", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["eg_ausfall_r", "ssk"],
    hint: "Hinterer Fuß erhöht; ohne Hanteln 0 kg; Wdh je Bein",
    help: {
      geraet: "Bank, stabiler Stuhl an der Wand oder Stufe. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg.",
      ausfuehrung: [
        "Hinteren Fußrücken auf die Erhöhung legen, vorderer Fuß gut einen Schritt davor.",
        "Senkrecht nach unten gehen, bis das vordere Knie etwa 90° gebeugt ist.",
        "Über die ganze vordere Fußsohle hochdrücken.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Hanteln hängen locker. Ohne Hanteln beginnen, wenn das Gleichgewicht fehlt.",
      fehler: ["Vorderer Fuß zu nah an der Erhöhung", "Knie fällt nach innen", "Oberkörper kippt"],
    },
  },
  {
    key: "eg_stepup", name: "Step-ups", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["eg_ausfall_r", "ssk"],
    hint: "Stufe etwa kniehoch oder niedriger; Wdh je Bein",
    help: {
      geraet: "Stabiler Kasten, Bank, Stuhl an der Wand oder Treppenstufe. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg.",
      ausfuehrung: [
        "Einen Fuß ganz auf die Stufe stellen.",
        "Über diesen Fuß hochdrücken, ohne mit dem hinteren Bein abzuspringen.",
        "Kontrolliert zurück, das Arbeitsbein bleibt oben.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Hanteln hängen locker, Schultern unten. Wer sich festhalten will, nimmt die Treppe mit Geländer und keine Hanteln.",
      fehler: ["Abspringen vom hinteren Bein", "Knie fällt nach innen", "Stufe zu hoch"],
    },
  },
  {
    key: "eg_waden1", name: "Wadenheben einbeinig", kind: "kraft", tracking: "weight_reps",
    muscles: ["waden"], primary: "waden", pattern: "bein_iso", stress: [],
    gear: [], alternatives: ["wh", "ma_waden_si"],
    hint: "Auf einer Stufe, festhalten; ohne Hantel 0 kg",
    help: {
      geraet: "Stufe oder Treppe zum Festhalten. Optional eine Kurzhantel (Gewicht eintragen), sonst 0 kg.",
      ausfuehrung: [
        "Fußballen auf die Kante, Ferse frei, mit der freien Hand festhalten.",
        "Langsam so hoch wie möglich auf den Fußballen, oben kurz halten.",
        "Langsam absenken, bis die Ferse leicht unter die Kante sinkt.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Keine Last auf den Schultern.",
      fehler: ["Federn statt ruhig", "Knie beugen mit", "Zu kleiner Weg"],
    },
  },
  {
    key: "eg_kniebeuge", name: "Kniebeuge (Eigengewicht)", kind: "kraft", tracking: "bodyweight",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["gs", "eg_wandsitz"],
    hint: "Hüfte nach hinten-unten, Fersen am Boden",
    help: {
      geraet: "Freie Fläche. Eigengewicht; mit Gewicht ist der Goblet-Squat die passende Übung.",
      ausfuehrung: [
        "Füße etwa schulterbreit, Zehen leicht nach außen, Arme nach vorne.",
        "Hüfte nach hinten-unten, Brust aufrecht.",
        "So tief gehen, wie der Rücken gerade bleibt und die Fersen am Boden sind.",
        "Über die ganze Fußsohle hochdrücken.",
      ],
      schulter: "Arme bleiben vor dem Körper, nicht über Kopf.",
      fehler: ["Knie fallen nach innen", "Fersen heben ab", "Rücken rundet unten"],
    },
  },
  {
    key: "eg_ausfall_r", name: "Ausfallschritte rückwärts", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["eg_stepup", "ssk"],
    hint: "Schritt nach hinten; ohne Hanteln 0 kg; Wdh je Bein",
    help: {
      geraet: "Freie Fläche. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg.",
      ausfuehrung: [
        "Aufrecht stehen, Gewicht auf einem Bein.",
        "Mit dem anderen Bein einen großen Schritt nach hinten, beide Knie beugen, bis das hintere knapp über dem Boden ist.",
        "Über die vordere Ferse zurück in den Stand.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Hanteln hängen locker; ohne Hanteln die Hände an die Hüfte.",
      fehler: ["Vorderes Knie fällt nach innen", "Oberkörper kippt nach vorne", "Hinteres Knie schlägt auf"],
    },
  },
  {
    key: "eg_ausfall_s", name: "Seitliche Ausfallschritte", kind: "kraft", tracking: "weight_reps",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["eg_kniebeuge", "ma_abd"],
    hint: "Schritt zur Seite, das andere Bein bleibt gestreckt; Wdh je Seite",
    help: {
      geraet: "Freie Fläche. Optional eine Kurzhantel vor der Brust (Gewicht eintragen), sonst 0 kg.",
      ausfuehrung: [
        "Füße hüftbreit, Hände bzw. Hantel vor der Brust.",
        "Großer Schritt zur Seite, Hüfte nach hinten, das Knie über dem Fuß beugen; das andere Bein bleibt gestreckt.",
        "Über die Ferse zurück in den Stand.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Hantel nah am Körper halten.",
      fehler: ["Knie fällt nach innen", "Ferse hebt ab", "Rücken rundet"],
    },
  },
  {
    key: "eg_wandsitz", name: "Wandsitzen", kind: "kraft", tracking: "time",
    muscles: ["quadrizeps", "gesaess"], primary: "quadrizeps", pattern: "knie", stress: ["deep_knee"],
    gear: [], alternatives: ["eg_kniebeuge", "bp"],
    hint: "Rücken an der Wand, Knie etwa 90°; Sekunden",
    help: {
      geraet: "Glatte Wand. Erfasst wird die Haltezeit; Zusatzgewicht optional auf den Oberschenkeln.",
      ausfuehrung: [
        "Rücken an die Wand, Füße etwa einen Schritt vor der Wand, hüftbreit.",
        "An der Wand hinabgleiten, bis die Knie etwa 90° gebeugt sind (anfangs höher bleiben).",
        "Halten, ruhig atmen.",
        "Mit den Beinen wieder hochschieben.",
      ],
      schulter: "Hände auf den Oberschenkeln oder locker neben dem Körper.",
      fehler: ["Füße zu nah an der Wand", "Knie fallen nach innen", "Luft anhalten"],
    },
  },
  {
    key: "eg_bridge1", name: "Hüftheben einbeinig", kind: "kraft", tracking: "bodyweight",
    muscles: ["gesaess", "beinbeuger"], primary: "gesaess", pattern: "huefte", stress: [],
    gear: [], alternatives: ["gb", "hy"],
    hint: "Ein Fuß am Boden, Becken bleibt gerade; Wdh je Seite",
    help: {
      geraet: "Matte. Eigengewicht.",
      ausfuehrung: [
        "Rückenlage, ein Fuß nah am Gesäß, das andere Bein angezogen oder gestreckt.",
        "Über die Ferse des Standbeins die Hüfte heben, bis Schulter, Hüfte und Knie eine Linie bilden.",
        "Oben kurz halten, langsam ablegen.",
        "Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Arme liegen neben dem Körper.",
      fehler: ["Becken kippt zur Seite", "Hohlkreuz oben", "Schwung"],
    },
  },
  {
    key: "eg_rdl1", name: "Kreuzheben einbeinig", kind: "kraft", tracking: "weight_reps",
    muscles: ["beinbeuger", "ruecken_unten", "gesaess"], primary: "beinbeuger", pattern: "huefte", stress: ["loaded_flexion"],
    gear: [], alternatives: ["eg_bridge1", "kh_rdl"],
    hint: "Standbein leicht gebeugt, Hüfte nach hinten; ohne Hantel 0 kg",
    help: {
      geraet: "Freie Fläche, zum Festhalten eine Wand. Optional eine Kurzhantel oder Kettlebell (Gewicht eintragen), sonst 0 kg.",
      ausfuehrung: [
        "Auf einem Bein stehen, Knie leicht gebeugt.",
        "Oberkörper mit geradem Rücken nach vorne neigen, das freie Bein geht gestreckt nach hinten.",
        "So weit, bis hinten im Oberschenkel Spannung kommt; die Hüfte bleibt waagrecht.",
        "Mit dem Gesäß aufrichten. Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Hantel hängt locker, Schultern unten.",
      fehler: ["Rücken rundet", "Hüfte dreht auf", "Standbein streckt durch"],
    },
  },
  {
    key: "eg_nordic", name: "Nordic Curl", kind: "kraft", tracking: "bodyweight",
    muscles: ["beinbeuger"], primary: "beinbeuger", pattern: "bein_iso", stress: ["hand_support", "deep_knee"],
    gear: [], alternatives: ["eg_bridge1", "bbm"],
    hint: "Fersen fixiert, so langsam wie möglich nach vorne ablassen",
    help: {
      geraet: "Weiche Unterlage unter den Knien, Fersen fest fixiert (Partner, Sprossenwand oder ein schweres Möbel, das sich nicht anheben lässt; vorher prüfen, dass es nicht rutscht oder kippt). Eigengewicht. Sehr anstrengend: anfangs nur das Ablassen.",
      ausfuehrung: [
        "Knien, Fersen fixiert, Körper von den Knien bis zum Kopf gerade.",
        "So langsam wie möglich nach vorne ablassen.",
        "Mit den Händen abfangen und leicht wegdrücken.",
        "Mit den Beinbeugern zurückziehen, anfangs mit Hilfe der Hände.",
      ],
      schulter: "Beim Abfangen die Ellbogen leicht gebeugt lassen.",
      fehler: ["Hüfte knickt ein", "Fallen lassen statt bremsen", "Fixierung rutscht"],
    },
  },
  {
    key: "eg_ls_knie", name: "Liegestütz auf den Knien", kind: "kraft", tracking: "bodyweight",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["hand_support"],
    gear: [], alternatives: ["lse", "br"],
    hint: "Körper von den Knien bis zum Kopf gerade",
    help: {
      geraet: "Matte. Eigengewicht; noch leichter: erhöht an Tisch oder Wand.",
      ausfuehrung: [
        "Hände etwas weiter als schulterbreit, Knie am Boden, Körper in einer Linie.",
        "Ellbogen etwa 45° vom Körper beugen, Brust knapp über den Boden.",
        "Hochdrücken, Bauch fest.",
      ],
      schulter: "Ellbogen nicht 90° abspreizen. Drückt es im Handgelenk, auf Fäusten oder Griffen stützen.",
      fehler: ["Hüfte knickt ein", "Ellbogen weit abgespreizt", "Halbe Wiederholungen"],
    },
  },
  {
    key: "eg_ls_ab", name: "Liegestütz mit erhöhten Füßen", kind: "kraft", tracking: "bodyweight",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: ["overhead", "hand_support"],
    gear: [], alternatives: ["eg_liegestuetz", "ba_druck"],
    hint: "Füße auf Stuhl oder Bank, schwerer als am Boden",
    help: {
      geraet: "Stabiler Stuhl, Bank oder Stufe. Eigengewicht.",
      ausfuehrung: [
        "Füße auf die Erhöhung, Hände etwas weiter als schulterbreit am Boden.",
        "Körper in einer Linie, Bauch fest.",
        "Ellbogen etwa 45° beugen, Brust Richtung Boden.",
        "Hochdrücken.",
      ],
      schulter: "Durch die Schräge steht der Arm über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären.",
      fehler: ["Hüfte hängt durch", "Kopf hängt nach unten", "Zu hohe Erhöhung zu Beginn"],
    },
  },
  {
    key: "eg_pike", name: "Pike Push-up", kind: "kraft", tracking: "bodyweight",
    muscles: ["schultern", "trizeps"], primary: "schultern", pattern: "druck_v", stress: ["overhead_press", "overhead", "hand_support"],
    gear: [], alternatives: ["ba_seit", "eg_liegestuetz"],
    hint: "Drücken über Kopf mit Eigengewicht, Hüfte hoch",
    help: {
      geraet: "Matte. Eigengewicht; schwerer mit erhöhten Füßen.",
      ausfuehrung: [
        "Hände schulterbreit am Boden, Hüfte hoch, der Körper bildet ein umgedrehtes V.",
        "Ellbogen beugen, den Kopf vor den Händen Richtung Boden senken.",
        "Zurück hochdrücken.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Ellbogen zeigen schräg nach hinten, nicht zur Seite.",
      fehler: ["Ellbogen gehen weit nach außen", "Kopf landet hinter den Händen", "Rücken rundet stark"],
    },
  },
  {
    key: "eg_trizeps", name: "Trizepsstrecken an der Tischkante", kind: "kraft", tracking: "bodyweight",
    muscles: ["trizeps"], primary: "trizeps", pattern: "arm", stress: ["overhead", "hand_support"],
    gear: [], alternatives: ["ba_trizeps", "tr"],
    hint: "Hände an der Kante, nur die Ellbogen beugen",
    help: {
      geraet: "Schwerer, stabiler Tisch, dessen Beine bis an die Kante reichen (keine überstehende Platte, sonst kippt er), oder Bank an der Wand; vorher mit halber Last prüfen. Eigengewicht; je flacher der Körper, desto schwerer.",
      ausfuehrung: [
        "Hände schulterbreit an die Kante, Körper schräg und gerade, Füße einen Schritt zurück.",
        "Nur die Ellbogen beugen, der Kopf kommt unter die Kante.",
        "Über die Ellbogen zurück in die Streckung drücken.",
      ],
      schulter: "Am Ende stehen die Arme über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären; Trizepsdrücken mit Band ist die schonendere Wahl.",
      fehler: ["Hüfte knickt ein", "Ellbogen gehen auseinander", "Tisch rutscht oder kippt"],
    },
  },
  {
    key: "eg_tischrudern", name: "Rudern unter dem Tisch", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_oben", "ruecken_lat", "bizeps"], primary: "ruecken_oben", pattern: "zug_h", stress: [],
    gear: [], alternatives: ["ba_rudern", "eg_rudern"],
    hint: "Nur an einem schweren, stabilen Tisch",
    help: {
      geraet: "Sehr stabiler, schwerer Tisch, unter den man sich legen kann; vorher prüfen, dass er nicht kippt oder rutscht. Eigengewicht; Knie gebeugt ist leichter.",
      ausfuehrung: [
        "Unter den Tisch legen, Kante schulterbreit greifen, Fersen am Boden.",
        "Körper gerade, Bauch fest.",
        "Brust zur Kante ziehen, Schulterblätter zusammen.",
        "Langsam ablassen.",
      ],
      schulter: "Ellbogen nah am Körper führen. Bewegt sich der Tisch, sofort aufhören und Rudern mit Band nehmen.",
      fehler: ["Hüfte hängt durch", "Ziehen mit Schwung", "Tisch zu leicht"],
    },
  },
  {
    key: "eg_klimm_neg", name: "Negative Klimmzüge", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_lat", "bizeps"], primary: "ruecken_lat", pattern: "zug_v", stress: ["overhead"],
    gear: ["stange"], alternatives: ["ba_latzug", "kz"],
    hint: "Oben starten, 3–5 s langsam ablassen",
    help: {
      geraet: "Klimmzugstange (Türrahmen-Stange nur nach Herstellerangabe montiert), stabiler Stuhl ohne Rollen oder Stufe zum Hochsteigen. Eigengewicht. Gezählt wird jedes Ablassen.",
      ausfuehrung: [
        "Mit Hilfe des Stuhls in die obere Position, Kinn über der Stange.",
        "Schulterblätter nach unten ziehen.",
        "In 3–5 Sekunden langsam ablassen, bis die Arme fast gestreckt sind.",
        "Absteigen und wieder hochsteigen.",
      ],
      schulter: "Arme über Kopf. Bei einer Schulter-Einschränkung vorher klären. Unten nicht ins Hängen fallen lassen.",
      fehler: ["Fallen lassen statt bremsen", "Schultern hängen unten durch", "Vom Stuhl springen"],
    },
  },
  {
    key: "eg_superman", name: "Superman (Rückenstrecken am Boden)", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_unten", "gesaess"], primary: "ruecken_unten", pattern: "rumpf", stress: [],
    gear: [], alternatives: ["bd", "hy"],
    hint: "Arme neben dem Körper, Brust und Beine leicht heben",
    help: {
      geraet: "Matte. Eigengewicht.",
      ausfuehrung: [
        "Bauchlage, Arme neben dem Körper, Stirn knapp über dem Boden.",
        "Brust und Beine leicht vom Boden heben, Blick zum Boden.",
        "Kurz halten, langsam ablegen.",
      ],
      schulter: "Die Arme bleiben neben dem Körper. Die Variante mit nach vorne gestreckten Armen geht über Schulterhöhe.",
      fehler: ["Kopf in den Nacken", "Zu hoch, starkes Hohlkreuz", "Schwung"],
    },
  },
  {
    key: "eg_hollow", name: "Hollow Hold", kind: "kraft", tracking: "time",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: ["loaded_flexion"],
    gear: [], alternatives: ["db", "plk"],
    hint: "Unterer Rücken bleibt am Boden; Sekunden",
    help: {
      geraet: "Matte. Erfasst wird die Haltezeit.",
      ausfuehrung: [
        "Rückenlage, den unteren Rücken an den Boden drücken.",
        "Schultern und Beine leicht anheben, Arme zeigen Richtung Füße.",
        "Halten, ruhig atmen. Leichter: Knie angewinkelt.",
      ],
      schulter: "Arme bleiben neben dem Körper. Die schwerere Variante mit Armen über dem Kopf bei einer Schulter-Einschränkung vorher klären.",
      fehler: ["Rücken löst sich vom Boden", "Nacken verspannt", "Luft anhalten"],
    },
  },
  {
    key: "eg_radcrunch", name: "Fahrrad-Crunch", kind: "kraft", tracking: "bodyweight",
    muscles: ["bauch", "hueftbeuger"], primary: "bauch", pattern: "rumpf", stress: ["loaded_flexion"],
    gear: [], alternatives: ["db", "eg_crunch"],
    hint: "Ellbogen zum gegenüberliegenden Knie, ruhiges Tempo; Wdh je Seite",
    help: {
      geraet: "Matte. Eigengewicht.",
      ausfuehrung: [
        "Rückenlage, Hände an den Schläfen, Schultern leicht abgehoben.",
        "Ein Knie zur Brust ziehen, das andere Bein streckt sich.",
        "Oberkörper zum angezogenen Knie drehen.",
        "Seite wechseln.",
      ],
      schulter: "Nicht am Kopf ziehen.",
      fehler: ["Am Kopf ziehen", "Zu schnell", "Unterer Rücken hebt ab"],
    },
  },
  {
    key: "eg_mountain", name: "Mountain Climber", kind: "kraft", tracking: "time",
    muscles: ["bauch", "schultern", "hueftbeuger"], primary: "bauch", pattern: "rumpf", stress: ["hand_support"],
    gear: [], alternatives: ["plk", "db"],
    hint: "Im Liegestütz Knie abwechselnd zur Brust; Sekunden",
    help: {
      geraet: "Matte. Erfasst wird die Zeit.",
      ausfuehrung: [
        "Liegestütz-Position, Hände unter den Schultern.",
        "Abwechselnd ein Knie Richtung Brust ziehen, die Hüfte bleibt tief.",
        "Gleichmäßig atmen. Leichter: langsam, ohne Hüpfen, Hände erhöht.",
      ],
      schulter: "Schultern über den Händen halten. Drückt es im Handgelenk, Hände erhöht abstützen.",
      fehler: ["Hüfte zu hoch", "Hüfte hängt durch", "Zu schnell und unsauber"],
    },
  },
  {
    key: "eg_burpee", name: "Burpee", kind: "kraft", tracking: "bodyweight",
    muscles: ["ganzkoerper"], primary: "ganzkoerper", pattern: "", stress: ["impact", "hand_support", "deep_knee"],
    gear: [], alternatives: ["eg_kniebeuge", "eg_mountain"],
    hint: "Hocke, Stütz, zurück, Strecksprung; leichter ohne Sprung",
    help: {
      geraet: "Freie Fläche, Matte. Eigengewicht.",
      ausfuehrung: [
        "Aus dem Stand in die Hocke, Hände auf den Boden.",
        "Füße nach hinten in die Liegestütz-Position.",
        "Füße zurück zu den Händen.",
        "Aufrichten mit kleinem Sprung. Leichter: Schritte statt Springen, am Ende ohne Sprung.",
      ],
      schulter: "Hände schulterbreit unter den Schultern.",
      fehler: ["Hüfte hängt in der Stützposition durch", "Hart landen", "Rücken rundet beim Aufrichten"],
    },
  },
  {
    key: "eg_hampelmann", name: "Hampelmann", kind: "kraft", tracking: "time",
    muscles: ["ganzkoerper"], primary: "ganzkoerper", pattern: "", stress: ["impact", "overhead"],
    gear: [], alternatives: ["eg_stepup", "eg_mountain"],
    hint: "Sekunden; leiser und ohne Sprung: Beine abwechselnd zur Seite",
    help: {
      geraet: "Freie Fläche, feste Schuhe. Erfasst wird die Zeit.",
      ausfuehrung: [
        "Aufrecht stehen, Arme neben dem Körper.",
        "Mit einem kleinen Sprung die Beine grätschen und die Arme seitlich über den Kopf führen.",
        "Zurückspringen. Ohne Sprung: abwechselnd ein Bein zur Seite setzen.",
      ],
      schulter: "Die Arme gehen über den Kopf. Bei einer Schulter-Einschränkung vorher klären oder die Arme nur bis Schulterhöhe heben.",
      fehler: ["Hart auf den Fersen landen", "Knie fallen nach innen", "Schultern ziehen hoch"],
    },
  },
  {
    key: "kt_swing", name: "Swing (Kettlebell)", kind: "kraft", tracking: "weight_reps",
    muscles: ["gesaess", "ruecken_unten", "beinbeuger"], primary: "gesaess", pattern: "huefte", stress: ["loaded_flexion"],
    gear: ["kettlebell"], alternatives: ["gb", "kh_rdl"],
    hint: "Kraft aus der Hüfte, die Arme sind nur Seile",
    help: {
      geraet: "Kettlebell, freie Fläche nach vorne. Eingetragen wird das Gewicht der Kettlebell.",
      ausfuehrung: [
        "Füße etwas weiter als hüftbreit, Kettlebell vor den Füßen.",
        "Mit geradem Rücken greifen und zwischen die Beine zurückschwingen.",
        "Hüfte kräftig strecken, die Kettlebell schwingt bis etwa Brusthöhe.",
        "Zurückschwingen lassen, Hüfte nach hinten.",
      ],
      schulter: "Arme locker, nicht über Brusthöhe ziehen.",
      fehler: ["Aus den Knien statt aus der Hüfte", "Rücken rundet", "Mit den Armen hochheben"],
    },
  },
  {
    key: "kt_getup", name: "Turkish Get-up (Kettlebell)", kind: "kraft", tracking: "weight_reps",
    muscles: ["bauch", "schultern", "gesaess"], primary: "bauch", pattern: "rumpf", stress: ["overhead_press", "overhead", "axial_load", "hand_support", "deep_knee"],
    gear: ["kettlebell"], alternatives: ["plk", "eg_seitstuetz"],
    hint: "Last über Kopf gehalten (wie Drücken über Kopf); leicht beginnen; Wdh je Seite",
    help: {
      geraet: "Leichte Kettlebell (zum Üben ohne Gewicht), Matte, Platz zum Aufstehen.",
      ausfuehrung: [
        "Rückenlage, Kettlebell mit gestrecktem Arm über der Schulter, Blick zur Kugel.",
        "Über Ellbogen und Hand der anderen Seite zum Sitzen kommen.",
        "Hüfte heben, Bein nach hinten durchfädeln, in den Kniestand.",
        "Aufstehen; denselben Weg zurück, dann Seite wechseln.",
      ],
      schulter: "Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären. Der Arm hält die Kettlebell die ganze Zeit gestreckt über Kopf, die andere Hand stützt. Erst ohne Gewicht üben.",
      fehler: ["Zu schwer begonnen", "Blick verliert die Kettlebell", "Arm knickt ein"],
    },
  },
  {
    key: "ba_ar", name: "Außenrotation (Band)", kind: "schulter", tracking: "bodyweight",
    muscles: ["rotatoren"], primary: "rotatoren", pattern: "schulterpflege", stress: [],
    gear: ["band"], alternatives: ["ar", "ba_pa"],
    hint: "Ellbogen am Körper, Unterarm nach außen drehen",
    help: {
      geraet: "Leichtes Band, auf Ellbogenhöhe befestigt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Seitlich zur Befestigung stehen, Band in der entfernten Hand, Ellbogen 90° gebeugt am Körper.",
        "Unterarm nach außen drehen, der Ellbogen bleibt am Körper.",
        "Langsam zurück. Alle Wiederholungen, dann Seite wechseln.",
      ],
      schulter: "Nur so weit drehen, wie es ohne Ziehen geht.",
      fehler: ["Ellbogen löst sich vom Körper", "Oberkörper dreht mit", "Zu starkes Band"],
    },
  },
  {
    key: "ba_pa", name: "Pull-Aparts (Band)", kind: "schulter", tracking: "bodyweight",
    muscles: ["ruecken_oben", "schultern"], primary: "ruecken_oben", pattern: "schulterpflege", stress: [],
    gear: ["band"], alternatives: ["pa", "ba_fp"],
    hint: "Arme fast gestreckt auf Brusthöhe, Band auseinanderziehen",
    help: {
      geraet: "Leichtes Band. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Band schulterbreit vor der Brust, Arme fast gestreckt.",
        "Band auseinanderziehen, bis es die Brust berührt, Schulterblätter zusammen.",
        "Langsam zurück.",
      ],
      schulter: "Nur auf Brusthöhe, Schultern unten.",
      fehler: ["Schultern ziehen hoch", "Hohlkreuz", "Zu schnell zurück"],
    },
  },
  {
    key: "ba_fp", name: "Face Pulls (Band)", kind: "schulter", tracking: "bodyweight",
    muscles: ["ruecken_oben", "schultern", "rotatoren"], primary: "ruecken_oben", pattern: "schulterpflege", stress: ["abd_er"],
    gear: ["band"], alternatives: ["fp", "ba_pa"],
    hint: "Band auf Stirnhöhe, Hände zum Gesicht",
    help: {
      geraet: "Band, auf Stirnhöhe befestigt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Band mit beiden Händen, Arme gestreckt nach vorne.",
        "Band zum Gesicht ziehen, Ellbogen hoch und nach außen, Hände drehen nach hinten.",
        "Kurz halten, langsam zurück.",
      ],
      schulter: "Der Arm ist seitlich angehoben und außenrotiert. Bei einer Schulter-Einschränkung vorher klären.",
      fehler: ["Ellbogen sinken ab", "Schwung aus dem Rumpf", "Zu starkes Band"],
    },
  },
  {
    key: "ba_rudern", name: "Rudern (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_oben", "ruecken_lat", "bizeps"], primary: "ruecken_oben", pattern: "zug_h", stress: [],
    gear: ["band"], alternatives: ["ru", "eg_tischrudern"],
    hint: "Band auf Bauchhöhe, Ellbogen nach hinten",
    help: {
      geraet: "Band, auf Bauchhöhe befestigt oder im Sitzen um die Füße gelegt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Aufrecht sitzen oder stehen, Arme gestreckt.",
        "Hände zum Bauch ziehen, Schulterblätter zusammen.",
        "Kurz halten, langsam zurück.",
      ],
      schulter: "Ellbogen nah am Körper führen.",
      fehler: ["Mit dem Rücken nach hinten lehnen", "Schultern ziehen hoch", "Band schnalzt zurück"],
    },
  },
  {
    key: "ba_druck", name: "Brustdrücken (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["brust", "schultern", "trizeps"], primary: "brust", pattern: "druck_h", stress: [],
    gear: ["band"], alternatives: ["bpk", "eg_ls_knie"],
    hint: "Band hinter dem Rücken oder an der Tür, nach vorne drücken",
    help: {
      geraet: "Band mit Griffen, hinter dem Rücken geführt oder auf Brusthöhe befestigt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Schrittstellung, Griffe auf Brusthöhe neben der Brust.",
        "Nach vorne drücken, bis die Arme fast gestreckt sind.",
        "Langsam zurück, bis die Hände neben der Brust sind.",
      ],
      schulter: "Ellbogen etwa 45° vom Körper, nicht hinter die Körperlinie.",
      fehler: ["Ellbogen weit abgespreizt", "Hohlkreuz", "Zu weit zurück"],
    },
  },
  {
    key: "ba_seit", name: "Seitheben (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["schultern"], primary: "schultern", pattern: "arm", stress: [],
    gear: ["band"], alternatives: ["kh_seit", "kb_seit"],
    hint: "Fuß auf dem Band, nur bis knapp unter Schulterhöhe",
    help: {
      geraet: "Leichtes Band unter einem Fuß. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Auf das Band stellen, Enden in den Händen.",
        "Arme leicht gebeugt seitlich heben, bis knapp unter Schulterhöhe.",
        "Langsam ablassen.",
      ],
      schulter: "Nicht über Schulterhöhe heben.",
      fehler: ["Schultern ziehen hoch", "Schwung", "Zu starkes Band"],
    },
  },
  {
    key: "ba_latzug", name: "Latzug (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["ruecken_lat", "bizeps"], primary: "ruecken_lat", pattern: "zug_v", stress: ["overhead"],
    gear: ["band"], alternatives: ["lzk", "eg_klimm_neg"],
    hint: "Band oben befestigt, kniend zur Brust ziehen",
    help: {
      geraet: "Band, oben an der Tür oder an der Klimmzugstange befestigt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Vor der Befestigung knien, Arme schräg nach oben gestreckt.",
        "Ellbogen nach unten an die Seiten des Brustkorbs ziehen.",
        "Langsam zurück.",
      ],
      schulter: "Start mit Armen über Schulterhöhe. Bei einer Schulter-Einschränkung vorher klären.",
      fehler: ["Mit dem Oberkörper nach hinten lehnen", "Schultern ziehen hoch", "Zu schnell zurück"],
    },
  },
  {
    key: "ba_pallof", name: "Pallof Press (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["bauch"], primary: "bauch", pattern: "rumpf", stress: [],
    gear: ["band"], alternatives: ["pp", "plk"],
    hint: "Seitlich zur Befestigung, der Rumpf dreht nicht mit; Wdh je Seite",
    help: {
      geraet: "Band, auf Brusthöhe befestigt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Seitlich stehen, Band mit beiden Händen vor der Brust.",
        "Arme nach vorne strecken, der Rumpf hält gegen den Zug.",
        "Kurz halten, zurück. Dann Seite wechseln.",
      ],
      schulter: "Arme nur auf Brusthöhe.",
      fehler: ["Rumpf dreht mit", "Hohlkreuz", "Abstand zur Befestigung zu klein"],
    },
  },
  {
    key: "ba_curl", name: "Bizeps-Curls (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["bizeps"], primary: "bizeps", pattern: "arm", stress: [],
    gear: ["band"], alternatives: ["bi", "kc"],
    hint: "Füße auf dem Band, Ellbogen am Körper",
    help: {
      geraet: "Band unter den Füßen. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Auf das Band stellen, Enden im Untergriff.",
        "Ellbogen am Körper, Unterarme hochbeugen.",
        "Oben kurz halten, langsam ablassen.",
      ],
      schulter: "Ellbogen bleiben unten, Schultern ruhig.",
      fehler: ["Schwung", "Ellbogen wandern nach vorne", "Band schnalzt zurück"],
    },
  },
  {
    key: "ba_trizeps", name: "Trizepsdrücken (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["trizeps"], primary: "trizeps", pattern: "arm", stress: [],
    gear: ["band"], alternatives: ["tr", "tpe"],
    hint: "Band oben befestigt, nach unten strecken",
    help: {
      geraet: "Band, oben an der Tür oder an der Stange befestigt. An der Tür nur mit Türanker an einer geschlossenen Tür, die abgeschlossen ist oder zur anderen Seite aufgeht. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Vor die Befestigung stellen, Ellbogen am Körper.",
        "Unterarme nach unten strecken.",
        "Langsam zurück, die Ellbogen bleiben am Körper.",
      ],
      schulter: "Ellbogen am Körper, Schultern unten.",
      fehler: ["Ellbogen wandern nach vorne", "Oberkörper drückt mit", "Zu schnell zurück"],
    },
  },
  {
    key: "ba_monster", name: "Monster Walk (Band)", kind: "kraft", tracking: "bodyweight",
    muscles: ["gesaess"], primary: "gesaess", pattern: "bein_iso", stress: [],
    gear: ["band"], alternatives: ["ma_abd", "eg_bridge1"],
    hint: "Miniband um die Beine, kleine Schritte zur Seite; Schritte je Seite",
    help: {
      geraet: "Miniband (Schlaufe) über den Knien oder um die Knöchel. Erfasst werden nur die Wiederholungen; geht die obere Grenze leicht, ein stärkeres Band nehmen. Band vor jedem Training auf Risse prüfen.",
      ausfuehrung: [
        "Leicht in die Knie, Füße hüftbreit, Band gespannt.",
        "Kleine Schritte zur Seite, das Band bleibt gespannt.",
        "Gleich viele Schritte zurück.",
      ],
      schulter: "Hände an der Hüfte.",
      fehler: ["Knie fallen nach innen", "Oberkörper schaukelt", "Band wird locker"],
    },
  },
];

migrate((app) => {
  const ex = app.findCollectionByNameOrId("exercises");
  ex.fields.add(new JSONField({ name: "gear", maxSize: 1000 }));
  app.save(ex);

  for (const [group, keys] of Object.entries(OLD_GEAR)) {
    for (const key of keys) {
      let r;
      try { r = app.findFirstRecordByFilter("exercises", "key = {:key} && user = ''", { key }); } catch (_) { continue; }
      r.set("gear", OLD_VALUE[group]);
      app.save(r);
    }
  }

  for (const e of NEW) {
    try {
      app.findFirstRecordByData("exercises", "key", e.key);
      continue; // schon vorhanden
    } catch (_) {}
    const r = new Record(ex);
    r.set("key", e.key); r.set("name", e.name); r.set("kind", e.kind); r.set("hint", e.hint);
    r.set("muscles", e.muscles); r.set("tracking", e.tracking);
    r.set("pattern", e.pattern); r.set("primary", e.primary); r.set("stress", e.stress);
    r.set("gear", e.gear);
    r.set("help", { ...e.help, alternativen: [] });
    r.set("alternatives", e.alternatives);
    r.set("archived", false);
    app.save(r);
  }
}, (app) => {
  for (const e of NEW) {
    let r;
    try { r = app.findFirstRecordByFilter("exercises", "key = {:key} && user = ''", { key: e.key }); } catch (_) { continue; }
    let used = false;
    try {
      app.findFirstRecordByFilter("set_logs", "exercise = {:id}", { id: r.id });
      used = true;
    } catch (_) {}
    if (!used) {
      try {
        app.findFirstRecordByFilter("templates", "blocks ~ {:k}", { k: '"' + e.key + '"' });
        used = true;
      } catch (_) {}
    }
    if (!used) {
      try {
        app.delete(r);
        continue;
      } catch (_) {}
    }
    // In Routinen oder Einheiten benutzt: nur ausblenden.
    r.set("archived", true);
    app.save(r);
  }
  const ex = app.findCollectionByNameOrId("exercises");
  ex.fields.removeByName("gear");
  app.save(ex);
});
