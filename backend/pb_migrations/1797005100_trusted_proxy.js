/// <reference path="../pb_data/types.d.ts" />

// Echte Client-IP hinter Caddy: Von außen erreicht den Container nur Caddy (Docker-Netz `web`), ohne
// diese Einstellung ist `RealIP()` immer die IP des Caddy-Containers (ein gemeinsames Rate-Limit für alle).
// Caddy setzt `X-Forwarded-For` auf die gesehene Client-IP bzw. hängt sie hinten an (eingehende Werte
// ignoriert es ohne `trusted_proxies`); deshalb gilt der rechte Eintrag (`useLeftmostIP = false`), den ein
// Client mit einer eigenen Liste nicht fälschen kann.
//
// Einziger Ort, der `trustedProxy` setzt (CLAUDE.md). Ein im Dashboard schon gesetzter Wert bleibt; `down`
// leert die Einstellung nur, solange noch genau dieser Wert gilt.

const HEADERS = ["X-Forwarded-For"];

function isOurs(tp) {
  const h = tp.headers || [];
  return h.length === HEADERS.length && h.every((v, i) => v === HEADERS[i]) && !tp.useLeftmostIP;
}

migrate((app) => {
  const s = app.settings();
  if ((s.trustedProxy.headers || []).length > 0) return;
  s.trustedProxy.headers = HEADERS;
  s.trustedProxy.useLeftmostIP = false;
  app.save(s);
}, (app) => {
  const s = app.settings();
  if (!isOurs(s.trustedProxy)) return;
  s.trustedProxy.headers = [];
  app.save(s);
});
