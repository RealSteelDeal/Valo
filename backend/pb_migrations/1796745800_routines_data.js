/// <reference path="../pb_data/types.d.ts" />

// Konto-Daten auf Routinen umstellen. Je Nutzer:
// - Eigene Kraft- und Ausdauer-Routine im Format 2 (gk.u.<uid>, mi.u.<uid>): vorhandene Kopien werden
//   umgeschrieben, sonst aus der Standardvorlage angelegt. Phasenwerte werden mit der Phase aufgelöst,
//   die heute gilt. Die globalen Vorlagen gk/mi bleiben im Format 1, damit eine gerade laufende alte
//   Einheit ihre Sätze behält.
// - Block-IDs und Item-IDs bleiben so, wie alte Clients sie berechnen (`${block}-${übung}-${i}`).
// - goal_log aus phase_log und den Phasen der Vorlage, die der alte Client für das Soll nimmt;
//   für die laufende Woche gilt der Wochenplan.
// - notify.plan bekommt je Eintrag `routine` und `optional`.
// - sessions.title = Name der Vorlage.
// down stellt den Stand davor wieder her (legacy). Danach angelegte Routinen bleiben stehen: Sie haben
// feste Zahlen und sind im Format 1 lesbar; `type`, `cardio` und `hold` ignorieren alte Clients.
// Der Montag der laufenden Woche rechnet in der Zeitzone des Nutzers (notify.tz, sonst Europe/Vienna wie
// im Go-Backend), nicht in der Serverzeit: sonst landet ein Lauf am Montag kurz nach Mitternacht in der Vorwoche.
// Vorlagen, deren Blöcke schon im Format 2 sind (nach down → up: `format` fehlt, Blöcke haben `type`),
// werden nicht noch einmal umgewandelt.

const DEFAULT_PLAN = [
  { day: 1, time: "16:00", kind: "kraft" },
  { day: 3, time: "08:00", kind: "ausdauer" },
  { day: 5, time: "16:00", kind: "kraft" },
];
const FIRST_MONDAY = "2000-01-03";
const KINDS = { kraft: "Krafttag", ausdauer: "Ausdauertag" };
const KRAFT_DAYS = 2;

const parse = (s, d) => {
  try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; }
};
const json = (r, f, d) => parse(r.getString(f), d);
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

const DEFAULT_TZ = "Europe/Vienna";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Heutiges Datum (YYYY-MM-DD) in der Zeitzone `tz`; unbekannt → Europe/Vienna (wie Go ParseSettings).
function todayIn(tz) {
  const zone = typeof tz === "string" && tz ? tz : DEFAULT_TZ;
  if (typeof Timezone === "function" && typeof DateTime === "function") {
    // goja (PocketBase) hat kein Intl, aber Go-Zeitzonen; ein unbekannter Name ergibt dort UTC.
    let loc = new Timezone(zone);
    if (zone !== "UTC" && loc.string() === "UTC") loc = new Timezone(DEFAULT_TZ);
    return new DateTime().time().in(loc).format("2006-01-02");
  }
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch (_) {
    return zone === DEFAULT_TZ ? new Date().toISOString().slice(0, 10) : todayIn(DEFAULT_TZ);
  }
}
function mondayOf(day) {
  const p = day.split("-").map(Number);
  const m = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  m.setUTCDate(m.getUTCDate() - ((m.getUTCDay() + 6) % 7));
  return m.toISOString().slice(0, 10);
}

function phaseLog(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter((e) => isObj(e) && typeof e.phase === "string" && e.phase !== "" && DATE.test(e.from))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

// Wie Go PhaseAt: Phase, die am Montag `monday` galt; vor dem ersten Wechsel "a".
function phaseAt(log, monday) {
  let phase = "a";
  for (const e of log) if (e.from <= monday) phase = e.phase;
  return phase;
}

function resolveValue(v, phase) {
  if (typeof v !== "string" || v.indexOf("phase.") !== 0) return v;
  const m = /^phase\.([a-z_]+)(?:\*(\d+(?:\.\d+)?))?$/.exec(v);
  if (!m || !phase || !(m[1] in phase)) return null;
  return Number(phase[m[1]]) * (m[2] ? Number(m[2]) : 1);
}

const phaseOf = (phases, key) => (phases || []).find((p) => p.key === key) || (phases || [])[0] || null;

function randomId(prefix, n) {
  const abc = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = prefix;
  for (let i = 0; i < n; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

// Fehlende oder doppelte Block-IDs ergänzen; vorhandene bleiben, weil alte Clients daran hängen.
function assignBlockIds(blocks) {
  const seen = {};
  for (const b of blocks) {
    if (!b.id || seen[b.id]) {
      let id;
      do { id = randomId("b", 5); } while (seen[id]);
      b.id = id;
    }
    seen[b.id] = true;
  }
  return blocks;
}

const BLOCK_TYPES = ["cardio", "sets", "check", "stretch"];
// Schon Format 2 (Routine aus der Zeit nach dem Deployment, deren `format` ein down entfernt hat).
const isRoutineBlocks = (blocks) => Array.isArray(blocks) && blocks.length > 0
  && blocks.every((b) => isObj(b) && BLOCK_TYPES.indexOf(b.type) >= 0);

// Format 1 → Format 2. exKinds: Übungs-Key → kind; kind der Vorlage bestimmt, was weglassbar ist.
function convert(blocks, phase, exKinds, kind) {
  const out = (Array.isArray(blocks) ? blocks : []).map((b) => {
    const items = (b.items || []).map((it, i) => ({
      it,
      id: it.id || `${b.id}-${it.exercise}-${i}`,
      seconds: resolveValue(it.seconds, phase),
    }));
    const timers = items.filter((x) => x.seconds);
    const minutes = Number(resolveValue(b.minutes, phase)) || 0;
    const base = {
      id: b.id,
      name: b.name || "",
      hint: b.hint || "",
      optional: kind === "ausdauer" && (b.id === "warm" || b.id === "prep"),
    };
    if (timers.length) {
      const seconds = timers.reduce((a, x) => a + x.seconds, 0);
      return {
        ...base,
        type: "cardio",
        minutes: Math.max(1, Math.round(seconds / 60)),
        cardio: { role: b.id === "warm" ? "warm" : "main", zone2: b.id !== "warm", activity: "", watts: 0, speed_kmh: 0, incline_pct: 0 },
        items: timers.map((x) => ({ id: x.id, exercise: x.it.exercise, seconds: x.seconds })),
      };
    }
    const check = items.length > 0 && items.every((x) => (exKinds[x.it.exercise] || "kraft") !== "kraft");
    return {
      ...base,
      type: check ? "check" : "sets",
      minutes,
      items: items.map(({ it, id }) => {
        const o = { id, exercise: it.exercise };
        if (!check && it.group) o.group = it.group;
        o.sets = resolveValue(it.sets, phase) || 1;
        o.reps = it.reps || "";
        if (!check && it.rest) o.rest = it.rest;
        return o;
      }),
    };
  });
  return assignBlockIds(out);
}

const zone2Minutes = (blocks) => (blocks || [])
  .filter((b) => b.type === "cardio" && b.cardio && b.cardio.zone2)
  .reduce((a, b) => a + (b.items || []).reduce((s, it) => s + (Number(it.seconds) || 0) / 60, 0), 0);

const validEntry = (e) => isObj(e) && Number.isInteger(e.day) && e.day >= 0 && e.day <= 6
  && typeof e.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time) && Object.prototype.hasOwnProperty.call(KINDS, e.kind);
const isDefaultPlan = (plan) => plan.length === DEFAULT_PLAN.length && plan.every((e, i) => isObj(e)
  && Object.keys(e).length === 3 && e.day === DEFAULT_PLAN[i].day && e.time === DEFAULT_PLAN[i].time && e.kind === DEFAULT_PLAN[i].kind);
const isOptional = (e) => (typeof e.optional === "boolean" ? e.optional : e.kind === "ausdauer");

// Soll aus dem Wochenplan: zählt nur Einträge, die nicht Bonus sind. routines: id → { kind, blocks }.
function goalFromPlan(plan, routines, byKind) {
  let kraft = 0;
  let zone2 = 0;
  for (const e of plan) {
    if (!validEntry(e) || isOptional(e)) continue;
    const r = routines[e.routine] || byKind[e.kind];
    if (!r) continue;
    if (r.kind === "kraft") kraft++;
    zone2 += zone2Minutes(r.blocks);
  }
  return { kraft, zone2: Math.round(zone2) };
}

function goalAt(log, monday) {
  let g = null;
  for (const e of log) if (e.from <= monday) g = e;
  return g;
}
const sameGoal = (a, b) => !!a && !!b && a.kraft === b.kraft && a.zone2 === b.zone2;

function withGoal(log, goal, monday) {
  const before = log.filter((e) => e.from < monday);
  return sameGoal(goalAt(before, monday), goal) ? before : [...before, { from: monday, kraft: goal.kraft, zone2: goal.zone2 }];
}

migrate((app) => {
  const exKinds = {};
  for (const e of app.findAllRecords("exercises")) exKinds[e.getString("key")] = e.getString("kind");
  const templates = app.findAllRecords("templates");
  const global = {};
  for (const t of templates) if (!t.getString("user")) global[t.getString("key")] = t;
  const tplCol = app.findCollectionByNameOrId("templates");

  for (const u of app.findAllRecords("users")) {
    const uid = u.id;
    const n = json(u, "notify", {});
    const notify = isObj(n) ? n : {};
    const monday = mondayOf(todayIn(notify.tz));
    const log = phaseLog(json(u, "phase_log", []));
    const cur = phaseAt(log, monday);
    const own = templates.filter((t) => t.getString("user") === uid);
    const byKind = {};
    const converted = {};
    let kraftPhases = null;

    for (const t of own) {
      if (t.getInt("format") === 2) continue;
      const blocks = json(t, "blocks", []);
      if (isRoutineBlocks(blocks)) {
        t.set("format", 2);
        app.save(t);
        continue;
      }
      const phases = json(t, "phases", []);
      if (t.getString("key") === `gk.u.${uid}` && Array.isArray(phases) && phases.length) kraftPhases = phases;
      converted[t.id] = convert(blocks, phaseOf(phases, cur), exKinds, t.getString("kind"));
      t.set("legacy", { blocks });
      t.set("blocks", converted[t.id]);
      t.set("format", 2);
      app.save(t);
    }

    for (const base of ["gk", "mi"]) {
      const src = global[base];
      if (!src) continue;
      const key = `${base}.u.${uid}`;
      let r = own.find((t) => t.getString("key") === key);
      if (!r) {
        const phases = json(src, "phases", []);
        r = new Record(tplCol);
        r.set("key", key);
        r.set("name", src.getString("name"));
        r.set("kind", src.getString("kind"));
        r.set("sort", src.getInt("sort"));
        r.set("user", uid);
        r.set("phases", phases);
        converted[key] = convert(json(src, "blocks", []), phaseOf(phases, cur), exKinds, src.getString("kind"));
        r.set("blocks", converted[key]);
        r.set("format", 2);
        r.set("legacy", { created: true });
        app.save(r);
      }
      byKind[r.getString("kind")] = { id: r.id, kind: r.getString("kind"), blocks: converted[r.id] || converted[key] || json(r, "blocks", []) };
    }

    const routines = {};
    for (const k of Object.keys(byKind)) routines[byKind[k].id] = byKind[k];

    const plan = (Array.isArray(notify.plan) ? notify.plan : DEFAULT_PLAN).map((e) => {
      if (!validEntry(e)) return e;
      const out = { ...e };
      if (out.routine === undefined && byKind[e.kind]) out.routine = byKind[e.kind].id;
      if (out.optional === undefined) out.optional = e.kind === "ausdauer";
      return out;
    });
    u.set("notify", { ...notify, plan });

    const existing = json(u, "goal_log", []);
    if (!Array.isArray(existing) || !existing.length) {
      // Quelle wie das alte Client-Soll: eigene Kraft-Kopie mit Phasen, sonst die Standardvorlage.
      const phases = kraftPhases || (global.gk ? json(global.gk, "phases", []) : []);
      const cm = (p) => { const x = phaseOf(phases, p); return x ? KRAFT_DAYS * Number(x.cardio_min) || 0 : 0; };
      let goals = [{ from: FIRST_MONDAY, kraft: KRAFT_DAYS, zone2: cm("a") }];
      for (const e of log) {
        const g = { from: e.from, kraft: KRAFT_DAYS, zone2: cm(e.phase) };
        goals = goals.filter((x) => x.from !== e.from);
        const prev = goalAt(goals, e.from);
        if (!sameGoal(prev, g)) goals.push(g);
        goals.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
      }
      const g = goalFromPlan(plan, routines, byKind);
      if (!sameGoal(goalAt(goals, monday), g)) goals = withGoal(goals, g, monday);
      u.set("goal_log", goals);
    }
    app.save(u);
  }

  const names = {};
  for (const t of app.findAllRecords("templates")) names[t.id] = t.getString("name");
  for (const s of app.findAllRecords("sessions")) {
    if (s.getString("title")) continue;
    s.set("title", names[s.getString("template")] || KINDS[s.getString("kind")] || "Krafttag");
    app.save(s);
  }
}, (app) => {
  for (const t of app.findAllRecords("templates")) {
    const legacy = json(t, "legacy", null);
    if (!isObj(legacy)) continue;
    if (legacy.created) {
      app.delete(t);
    } else if (Array.isArray(legacy.blocks)) {
      t.set("blocks", legacy.blocks);
      t.set("format", 0);
      t.set("legacy", null);
      app.save(t);
    }
  }

  for (const u of app.findAllRecords("users")) {
    const n = json(u, "notify", null);
    if (isObj(n) && Array.isArray(n.plan)) {
      const plan = n.plan.map((e) => {
        if (!isObj(e)) return e;
        const out = { ...e };
        delete out.routine;
        delete out.optional;
        return out;
      });
      const rest = Object.keys(n).filter((k) => k !== "plan");
      // Nur der Standardplan, den up ergänzt hat (die App schreibt immer auch tz): wieder leer.
      u.set("notify", !rest.length && isDefaultPlan(plan) ? null : { ...n, plan });
    }
    u.set("goal_log", null);
    app.save(u);
  }

  for (const s of app.findAllRecords("sessions")) {
    if (!s.getString("title")) continue;
    s.set("title", "");
    app.save(s);
  }
});
