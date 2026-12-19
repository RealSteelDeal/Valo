/// <reference path="../pb_data/types.d.ts" />

// Landkarte 19. 12. 2026 (offene Punkte): In Hinweis- und Hilfetexten globaler Übungen steht zwischen Zahl und Einheit
// ein geschütztes Leerzeichen („0\u00a0kg“, „3–5\u00a0s“, „2\u00a0Sekunden“, „60–70\u00a0%“), wie in allen Texten der App;
// so bricht die Zeile nie zwischen Zahl und Einheit um. Nur globale Übungen (user = ''), nur `hint` und die Texte in
// `help`, nur wenn der Text noch wörtlich dem erwarteten Stand entspricht (sonst bleibt er). Format und übrige Felder
// bleiben; alte Clients lesen denselben Text mit anderem Leerzeichen. down setzt genau diese Texte zurück, wenn sie
// noch unverändert sind. Ausgelassen: „1 × 15“ und „1,5 × schulterbreit“ (Faktor, keine Einheit).

// [Übung, alter Text]; der neue Text ersetzt darin das Leerzeichen zwischen Ziffer und Einheit
const TEXTS = [
  ["ar", "Kontrolliert zurück, 15 Wiederholungen je Seite."],
  ["bd", "2 Sekunden halten, zurück, Seite wechseln."],
  ["eg_ausfall_r", "Schritt nach hinten; ohne Hanteln 0 kg; Wdh je Bein"],
  ["eg_ausfall_r", "Freie Fläche. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg."],
  ["eg_ausfall_s", "Freie Fläche. Optional eine Kurzhantel vor der Brust (Gewicht eintragen), sonst 0 kg."],
  ["eg_ausfall_v", "Ohne Hanteln 0 kg; mit Kurzhanteln Gewicht einer Hantel; Wdh je Bein"],
  ["eg_ausfall_v", "Platz für einen großen Schritt. Optional zwei Kurzhanteln oder Kettlebells (Gewicht einer Hantel), sonst 0 kg."],
  ["eg_bulgar", "Hinterer Fuß erhöht; ohne Hanteln 0 kg; Wdh je Bein"],
  ["eg_bulgar", "Bank, stabiler Stuhl an der Wand oder Stufe. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg."],
  ["eg_klimm_neg", "Oben starten, 3–5 s langsam ablassen"],
  ["eg_klimm_neg", "In 3–5 Sekunden langsam ablassen, bis die Arme fast gestreckt sind."],
  ["eg_rdl1", "Standbein leicht gebeugt, Hüfte nach hinten; ohne Hantel 0 kg"],
  ["eg_rdl1", "Freie Fläche, zum Festhalten eine Wand. Optional eine Kurzhantel oder Kettlebell (Gewicht eintragen), sonst 0 kg."],
  ["eg_stepup", "Stabiler Kasten, Bank, Stuhl an der Wand oder Treppenstufe. Optional zwei Kurzhanteln (Gewicht einer Hantel), sonst 0 kg."],
  ["eg_twist", "Ohne Zusatzgewicht 0 kg eintragen"],
  ["eg_waden1", "Auf einer Stufe, festhalten; ohne Hantel 0 kg"],
  ["eg_waden1", "Stufe oder Treppe zum Festhalten. Optional eine Kurzhantel (Gewicht eintragen), sonst 0 kg."],
  ["gb", "Ohne Zusatzgewicht 0 kg eintragen"],
  ["gb", "Matte. Zusatzgewicht als Scheibe oder Kurzhantel auf der Hüfte; ohne Gewicht 0 kg eintragen."],
  ["lh_bank", "Flachbank mit Ablage und Langhantel (meist 20 kg). Bei schweren Sätzen mit Sicherheitsablagen oder Partner. Scheiben: im Sheet „Verlauf und Notiz“ unter „Mit Scheiben beladen“ einrichten."],
  ["pp", "2 Sekunden halten, ohne dass der Oberkörper zum Kabel dreht."],
  ["sz_curl", "SZ-Stange (Leergewicht meist 7–12 kg). Gesamtgewicht eintragen; im Scheibenrechner das Leergewicht anpassen."],
  ["warm", "Alle 2–3 Minuten etwas steigern, bis du warm bist und leicht schwitzt."],
  ["z2", "Puls grob 60–70 % der maximalen Herzfrequenz (Faustregel)."],
];

const NBSP = (s) => s.replace(/(\d) (kg|s|%|Minuten|Sekunden|Wiederholungen)(?![\wäöüß])/g, "$1\u00a0$2");

const parse = (s, d) => {
  try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; }
};

/** Ersetzt in einem Wert (Text, Liste, Objekt) jeden Text, der genau `from` ist, durch `to`; meldet, ob etwas geändert wurde. */
function swapIn(v, from, to) {
  if (Array.isArray(v)) {
    let hit = false;
    for (let i = 0; i < v.length; i++) {
      if (v[i] === from) { v[i] = to; hit = true; } else if (v[i] && typeof v[i] === "object" && swapIn(v[i], from, to)) hit = true;
    }
    return hit;
  }
  let hit = false;
  for (const k of Object.keys(v)) {
    if (v[k] === from) { v[k] = to; hit = true; } else if (v[k] && typeof v[k] === "object" && swapIn(v[k], from, to)) hit = true;
  }
  return hit;
}

function run(app, down) {
  const byKey = {};
  for (const [key, old] of TEXTS) (byKey[key] = byKey[key] || []).push(down ? [NBSP(old), old] : [old, NBSP(old)]);
  for (const key of Object.keys(byKey)) {
    let r;
    try {
      r = app.findFirstRecordByFilter("exercises", "key = {:key} && user = ''", { key });
    } catch (_) {
      continue;
    }
    let changed = false;
    const help = parse(r.getString("help"), null);
    for (const [from, to] of byKey[key]) {
      if (r.getString("hint") === from) { r.set("hint", to); changed = true; }
      if (help && typeof help === "object" && swapIn(help, from, to)) changed = true;
    }
    if (!changed) continue;
    if (help) r.set("help", help);
    app.saveNoValidate(r);
  }
}

migrate((app) => run(app, false), (app) => run(app, true));
